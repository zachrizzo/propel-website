import { gunzipSync } from "node:zlib";
import { after } from "next/server";
import type { createClient } from "@/lib/supabase/server";

/**
 * The signed-in user's job applications, read from their extension journal.
 *
 * The extension syncs one journal per task (one application attempt) into the
 * agent_records table with kind "journal"; row-level security limits reads to
 * the account owner. Two journal formats exist:
 *
 * - Current (journal format v2, record id "journal_task:<taskId>"): the record
 *   payload is { format: "propel.journal.v2", type: "task", state, encoding:
 *   "gzip-base64", data }, where data decodes to { tables } and tables.tasks[0]
 *   is the task row (state, reason_code, created_at, context_json).
 * - Legacy (extensions 2.4.0 to 2.4.2, record id "journal:tasks:<digest>"): one
 *   record per journal row; the payload is { table: "tasks", row } with the
 *   same task row shape.
 *
 * The site renders a summary of the task and its submission evidence. It
 * never sends the task journal, stored answers or model traces to the page.
 */

export type ApplicationGroup = "submitted" | "active" | "attention" | "ended";

export interface Application {
  taskId: string;
  role: string;
  company: string;
  status: string;
  group: ApplicationGroup;
  url: string;
  createdAt: number;
  updatedAt: number;
  submittedAt: number;
  activeTimeMs?: number | null;
  summary: string;
  email: { sentAt: number; to: string; subject: string; threadId: string } | null;
}

type JournalClient = Awaited<ReturnType<typeof createClient>>;
type Row = Record<string, unknown>;
type JournalTask = { taskId: string; row: Row; effects: unknown[] };
const CURRENT_PREFIX = "journal_task:";
const LEGACY_PREFIX = "journal:tasks:";
const INDEX_PAGE_SIZE = 1000;
const PROJECTION_INDEX_PAGE_SIZE = 150;
const PAYLOAD_BATCH_SIZE = 35;
const PAYLOAD_CONCURRENCY = 6;
const SUMMARY_CACHE_SIZE = 3000;
const SUMMARY_MAX_BYTES = 8192;
// Change for incompatible mapping updates. Older summaries can gain optional fields in place.
const SUMMARY_VERSION = 1;
const SUMMARY_WRITE_BATCH = 120;

type JournalRef = { id: string; hash: string; activity: number; state?: string; summary?: Summary };
const ATTENTION_STATES = new Set(["waiting_user", "needs_review", "paused", "waiting_browser", "waiting_service"]);
const ACTIVE_STATES = new Set(["ready", "running", "reconciling"]);
type Candidate = { current?: JournalRef; legacy?: JournalRef; activity: number };
type Summary = { taskId: string; application: Application | null } | null;
type Projection = { record_id: string; content_hash: string; summary: Summary };

// A fresh, owner-scoped index read decides which revisions may be reused.
const summaries = new Map<string, Summary>();

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function time(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function parseJson(value: unknown): Row | null {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Row;
  if (typeof value !== "string") return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Row) : null;
  } catch {
    return null;
  }
}

function isRecordedTime(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

/** The job a task is for, as its goal pins it: the text after "Pinned page: ". */
function pinnedTitle(goal: string): string {
  return /\nPinned page: (.+)/.exec(goal)?.[1]?.trim() ?? "";
}

function postingUrl(value: unknown): string {
  try {
    const url = new URL(text(value));
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

function siteOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** The panel's title cleanup: drop a leading unread count and a trailing site name. */
function cleanTitle(title: string, url: string): string {
  const text = title.replace(/^\(\d+\+?\)\s*/, "").trim();
  const site = siteOf(url).toLowerCase();
  const names = [site.replace(/[^a-z0-9]/g, ""), ...site.split(".")].filter(Boolean);
  return text
    .replace(/\s+[|·•–—-]\s+([^|·•–—]+)$/, (whole, last: string) =>
      names.includes(last.toLowerCase().replace(/[^a-z0-9]/g, "")) ? "" : whole,
    )
    .trim();
}

/**
 * Split a posting title into role and company. The extension pins titles as
 * "Role · Company"; LinkedIn titles read "Company hiring Role in Place" and
 * Indeed titles read "Role - Company - Place". Anything else keeps the whole
 * title as the role and falls back to the job site's name.
 */
function splitRoleCompany(title: string, url: string): { role: string; company: string } {
  if (!title) return { role: "Job application", company: siteOf(url) };
  const titled = /^(.+?) (?:·|@|at) (.+)$/.exec(title);
  if (titled) return { role: titled[1].trim(), company: titled[2].trim() };
  const hiring = /^(.+?) hiring (.+?)(?: in .+)?$/.exec(title);
  if (hiring) return { role: hiring[2].trim(), company: hiring[1].trim() };
  const dashed = title.split(" - ");
  if (dashed.length >= 2) return { role: dashed[0].trim(), company: dashed[1].trim() };
  return { role: title, company: siteOf(url) };
}

function hasReceiptCriterion(context: Row): boolean {
  const criteria = context.completionCriteria;
  if (!Array.isArray(criteria)) return false;
  return criteria.some((value) => {
    if (typeof value !== "string" || !value.startsWith("browser_state:")) return false;
    const criterion = parseJson(value.slice("browser_state:".length));
    return criterion?.kind === "text" && (
      (criterion.match === "submission_receipt" && criterion.text === "application") ||
      (context.policyVersion === "development.ui.v1" && criterion.match === undefined && criterion.text === "Application submitted")
    );
  });
}

function statusOf(state: string, reason: string, confirmedOnSite: boolean, sentByEmail: boolean): Pick<Application, "status" | "group" | "summary"> {
  if (sentByEmail) {
    return { status: "Sent by email", group: "submitted", summary: "Gmail accepted the application email." };
  }
  if (reason === "application_already_applied") {
    return { status: "Already applied", group: "ended", summary: "Propel found an earlier application for this job." };
  }
  if (reason === "job_closed") {
    return { status: "Job closed", group: "ended", summary: "The posting is no longer accepting applications." };
  }
  switch (state) {
    case "completed":
      if (reason === "sent_per_person") return { status: "Submitted by you", group: "submitted", summary: "You told Propel this application went through." };
      if (confirmedOnSite) return { status: "Submitted", group: "submitted", summary: "The job site confirmed the submission." };
      return { status: "Marked complete", group: "ended", summary: "Propel marked this attempt complete." };
    case "ready":
    case "running":
    case "reconciling":
      return { status: "In progress", group: "active", summary: "Propel is working on this application in Chrome." };
    case "waiting_user":
      return { status: "Needs answers", group: "attention", summary: "Open the extension to answer the application’s questions." };
    case "needs_review":
      if (reason === "ready_for_user_submission") return { status: "Ready to submit", group: "attention", summary: "Review the form in Chrome and submit it when you’re ready." };
      if (reason === "application_refused") return { status: "Not sent", group: "attention", summary: "The job site did not accept the submission. Open the extension to review it." };
      if (/login|captcha|mfa|verification/.test(reason)) return { status: "Sign-in or verification needed", group: "attention", summary: "Finish the check on the job site to continue in the extension." };
      return { status: "Needs review", group: "attention", summary: "Open the extension to see what this application needs." };
    case "paused":
      return { status: "Paused", group: "attention", summary: "Resume this application from the extension when you’re ready." };
    case "waiting_browser":
    case "waiting_service":
      return { status: "Waiting to continue", group: "attention", summary: "Open the extension to check whether this application can continue." };
    case "failed":
      return { status: "Did not finish", group: "ended", summary: "Propel stopped before it could finish this application." };
    case "cancelled":
      return { status: "Stopped", group: "ended", summary: "This attempt was stopped." };
    default:
      return { status: "Unknown", group: "ended", summary: "This record has no recognized application status." };
  }
}

function applicationFromTask({ taskId, row, effects }: JournalTask): Application | null {
  const context = parseJson(row.context_json) ?? {};
  const domain = text(context.domain);
  const reason = text(row.reason_code);
  if ((domain && domain !== "applications") || reason === "jobs_queued_from_page") return null;

  const goal = text(context.goal);
  const target = parseJson(context.browserTarget);
  const url = postingUrl(target?.pageUrl);
  const title = cleanTitle(pinnedTitle(goal), url);
  const { role, company } = splitRoleCompany(title, url);
  const updatedAt = time(row.updated_at);
  let email: Application["email"] = null;
  let confirmedClick = false;
  for (const entry of effects) {
    const effect = parseJson(parseJson(entry)?.record_json);
    if (effect?.status !== "confirmed") continue;
    if (effect.reasonCode === "compatibility_click_sent_application" ||
        (effect.reasonCode === "compatibility_final_action_verified" && parseJson(effect.intent)?.finalAction === true)) confirmedClick = true;
    const intent = parseJson(effect.intent);
    if (intent?.operation !== "send_email" || effect.reasonCode !== "email_application_sent") continue;
    const refs = parseJson(effect.evidenceRefs);
    const sentAt = time(effect.createdAt) || updatedAt;
    if (!email || sentAt > email.sentAt) {
      const threadId = text(refs?.threadId);
      email = {
        sentAt,
        to: text(intent.targetRef).replace(/^mailto:/i, ""),
        subject: text(refs?.subject),
        threadId: /^[A-Za-z0-9_-]{1,128}$/.test(threadId) ? threadId : "",
      };
    }
  }
  const state = text(row.state);
  const confirmedOnSite = confirmedClick || reason === "application_continued_verified" ||
    (reason === "goal_verified" && hasReceiptCriterion(context));
  const status = statusOf(state, reason, confirmedOnSite, Boolean(email));
  const activeTimeMs = parseJson(row.totals_json)?.activeTimeMs;
  return {
    taskId,
    role,
    company,
    url,
    createdAt: time(row.created_at),
    updatedAt,
    submittedAt: status.group === "submitted" ? email?.sentAt || updatedAt : 0,
    activeTimeMs: isRecordedTime(activeTimeMs) ? activeTimeMs : null,
    ...status,
    email,
  };
}

/** Decode a v2 journal task record's gzip body and read its one task row. */
function taskRowFromV2(payload: Row): JournalTask | null {
  if (payload.format !== "propel.journal.v2" || payload.type !== "task") return null;
  if (payload.encoding !== "gzip-base64" || typeof payload.data !== "string") return null;
  const taskId = text(payload.taskId);
  if (!isApplicationId(taskId)) return null;
  try {
    const decoded = gunzipSync(Buffer.from(payload.data, "base64"), { maxOutputLength: 64 * 1024 * 1024 });
    const body = parseJson(decoded.toString("utf-8"));
    const tables = parseJson(body?.tables);
    const tasks = tables?.tasks;
    if (!Array.isArray(tasks) || tasks.length !== 1) return null;
    const row = parseJson(tasks[0]);
    const effects = Array.isArray(tables?.effects) ? tables.effects : [];
    return row?.task_id === taskId ? { taskId, row, effects } : null;
  } catch {
    return null;
  }
}

function taskRowFromV1(payload: Row): JournalTask | null {
  if (payload.table !== "tasks") return null;
  const row = parseJson(payload.row);
  const taskId = text(row?.task_id);
  return row && isApplicationId(taskId) ? { taskId, row, effects: [] } : null;
}

export function isApplicationId(taskId: string): boolean {
  return /^[A-Za-z0-9_.:-]{1,128}$/.test(taskId) && taskId !== "." && taskId !== "..";
}

function journalRecords<Columns extends string>(supabase: JournalClient, userId: string, columns: Columns, count?: "exact") {
  return supabase.from("agent_records")
    .select(columns, { count })
    .eq("user_id", userId)
    .eq("kind", "journal")
    .eq("deleted", false);
}

function readTask(record: { record_id: string; payload: unknown }, current: boolean): JournalTask | null {
  const payload = parseJson(record.payload);
  if (!payload) return null;
  const task = current ? taskRowFromV2(payload) : taskRowFromV1(payload);
  return current && record.record_id !== CURRENT_PREFIX + task?.taskId ? null : task;
}

type IndexRow = {
  record_id: string;
  content_hash: string;
  cached?: boolean;
  summary?: unknown;
  activity: string | null;
  created?: string | null;
  state?: string | null;
  task_id?: string | null;
};

function decodeProjection(value: unknown, taskId: string): Summary | undefined {
  if (value === null) return null;
  const record = parseJson(value);
  if (record?.taskId !== taskId) return undefined;
  if (record.application === null) return { taskId, application: null };
  const app = parseJson(record.application);
  if (!app || app.taskId !== taskId ||
      !["role", "company", "status", "url", "summary"].every(key => typeof app[key] === "string") ||
      !["createdAt", "updatedAt", "submittedAt"].every(key => typeof app[key] === "number" && Number.isFinite(app[key])) ||
      !["submitted", "active", "attention", "ended"].some(group => app.group === group)) return undefined;
  if (app.activeTimeMs !== undefined && app.activeTimeMs !== null && !isRecordedTime(app.activeTimeMs)) return undefined;
  if (app.email !== null) {
    const email = parseJson(app.email);
    if (!email || typeof email.sentAt !== "number" || !["to", "subject", "threadId"].every(key => typeof email[key] === "string"))
      return undefined;
  }
  return { taskId, application: app as unknown as Application };
}

function addIndexRow(index: Map<string, JournalRef>, row: IndexRow, current: boolean) {
  const taskId = current ? row.record_id.slice(CURRENT_PREFIX.length) : row.task_id ?? "";
  if (!isApplicationId(taskId) || index.has(taskId)) return;
  const summary = row.cached ? decodeProjection(row.summary, taskId) : undefined;
  const activity = summary !== undefined
    ? summary?.application ? lastApplicationActivity(summary.application) : 0
    : time(row.activity) || (current ? Infinity : time(row.created));
  index.set(taskId, { id: row.record_id, hash: row.content_hash, activity, state: row.state || undefined, summary });
}

async function projectionIndex(supabase: JournalClient) {
  const current = new Map<string, JournalRef>();
  const legacy = new Map<string, JournalRef>();
  let afterId = "";
  for (;;) {
    const { data, error } = await supabase.rpc("application_history_index", {
      p_after: afterId, p_limit: PROJECTION_INDEX_PAGE_SIZE, p_version: SUMMARY_VERSION,
    });
    if (error) {
      if (error.code === "PGRST202" || error.code === "42883" || error.code === "57014") return null;
      throw error;
    }
    if (!Array.isArray(data)) throw new Error("Invalid application history index response");
    const rows: IndexRow[] = data;
    for (const row of rows) {
      if (row.record_id.startsWith(CURRENT_PREFIX)) addIndexRow(current, row, true);
      else if (row.record_id.startsWith(LEGACY_PREFIX)) addIndexRow(legacy, row, false);
    }
    if (rows.length < PROJECTION_INDEX_PAGE_SIZE) return { current, legacy };
    afterId = rows[rows.length - 1].record_id;
  }
}

async function journalIndex(supabase: JournalClient, userId: string, current: boolean) {
  const prefix = current ? CURRENT_PREFIX : LEGACY_PREFIX;
  const columns = current
    ? "record_id,content_hash,activity:payload->>updatedAt,state:payload->>state"
    : "record_id,content_hash,activity:payload->row->>updated_at,created:payload->row->>created_at,state:payload->row->>state,task_id:payload->row->>task_id";
  const index = new Map<string, JournalRef>();
  let afterId = "";
  for (;;) {
    const query = journalRecords(supabase, userId, columns, "exact").like("record_id", prefix + "%")
      .order("record_id").limit(INDEX_PAGE_SIZE);
    const { data, error, count } = await (afterId ? query.gt("record_id", afterId) : query)
      .overrideTypes<IndexRow[], { merge: false }>();
    if (error) throw error;
    for (const row of data ?? []) if (row.record_id.startsWith(prefix)) addIndexRow(index, row, current);
    if (!data?.length || (count === null ? data.length < INDEX_PAGE_SIZE : data.length >= count)) return index;
    afterId = data[data.length - 1].record_id;
  }
}

async function writeProjections(supabase: JournalClient, writes: Map<string, Projection>) {
  const items = [...writes.values()];
  for (let start = 0; start < items.length; start += SUMMARY_WRITE_BATCH) {
    const { error } = await supabase.rpc("store_application_history_projections", {
      p_rows: items.slice(start, start + SUMMARY_WRITE_BATCH), p_version: SUMMARY_VERSION,
    });
    if (error) throw error;
  }
}

type PayloadRow = { record_id: string; content_hash: string; payload: unknown };

async function readSummaries(supabase: JournalClient, userId: string, refs: JournalRef[], writes?: Map<string, Projection>) {
  const result = new Map<string, Summary>();
  const missing: JournalRef[] = [];
  const cacheKey = (id: string, hash: string) => `${userId}/${id}/${hash}`;
  for (const ref of refs) {
    // Older summaries still narrow the search. Only selected journals need to be decoded again to add time.
    const application = ref.summary?.application;
    if (ref.summary !== undefined && (!application || application.activeTimeMs !== undefined)) {
      result.set(ref.id, ref.summary);
      continue;
    }
    const key = cacheKey(ref.id, ref.hash);
    const cached = summaries.get(key);
    if (cached === undefined) {
      missing.push(ref);
      continue;
    }
    summaries.delete(key);
    summaries.set(key, cached);
    result.set(ref.id, cached);
    writes?.set(ref.id, { record_id: ref.id, content_hash: ref.hash, summary: cached });
  }

  const batches: JournalRef[][] = [];
  for (let start = 0; start < missing.length; start += PAYLOAD_BATCH_SIZE) {
    batches.push(missing.slice(start, start + PAYLOAD_BATCH_SIZE));
  }
  for (let start = 0; start < batches.length; start += PAYLOAD_CONCURRENCY) {
    await Promise.all(batches.slice(start, start + PAYLOAD_CONCURRENCY).map(async (batch) => {
      const { data, error } = await journalRecords(supabase, userId, "record_id,content_hash,payload")
        .in("record_id", batch.map((ref) => ref.id)).overrideTypes<PayloadRow[], { merge: false }>();
      if (error) throw error;
      for (const record of data ?? []) {
        const task = readTask(record, record.record_id.startsWith(CURRENT_PREFIX));
        const summary = task ? { taskId: task.taskId, application: applicationFromTask(task) } : null;
        result.set(record.record_id, summary);
        if (Buffer.byteLength(JSON.stringify(summary)) <= SUMMARY_MAX_BYTES) {
          writes?.set(record.record_id, { record_id: record.record_id, content_hash: record.content_hash, summary });
          summaries.set(cacheKey(record.record_id, record.content_hash), summary);
          if (summaries.size > SUMMARY_CACHE_SIZE) summaries.delete(summaries.keys().next().value!);
        }
      }
    }));
  }
  return result;
}

export function lastApplicationActivity(application: Application): number {
  return application.updatedAt || application.createdAt;
}

function byRecentActivity(a: Application, b: Application) {
  return lastApplicationActivity(b) - lastApplicationActivity(a) || a.taskId.localeCompare(b.taskId);
}

/** Read enough bodies to answer the requested page from all possible matching journals. */
export async function listApplications(supabase: JournalClient, userId: string, options: {
  through?: number;
  since?: number;
  group: ApplicationGroup | "all";
  matches: (application: Application) => boolean;
}) {
  const { through, since, group, matches } = options;
  const projected = await projectionIndex(supabase);
  const [current, legacy] = projected ? [projected.current, projected.legacy] : await Promise.all([
    journalIndex(supabase, userId, true),
    journalIndex(supabase, userId, false),
  ]);
  const hasHistory = current.size > 0 || legacy.size > 0;
  const writes = projected ? new Map<string, Projection>() : undefined;
  if (writes) {
    after(() => writeProjections(supabase, writes).catch(() => {
      // The journal remains authoritative when a rebuildable projection could not be written.
    }));
  }
  const candidates: Candidate[] = [];
  // Receipts or a terminal reason can move these states into another group, but cannot
  // move a different state into Attention or Active. Always check the journal body.
  const states = group === "attention" ? ATTENTION_STATES : group === "active" ? ACTIVE_STATES : null;
  const mayMatch = (ref: JournalRef) => {
    if (since !== undefined && ref.activity < since) return false;
    if (ref.summary !== undefined) return Boolean(ref.summary?.application && matches(ref.summary.application));
    return !states || !ref.state || states.has(ref.state);
  };
  for (const [taskId, ref] of current) {
    const older = legacy.get(taskId);
    if (mayMatch(ref) || (older && mayMatch(older))) {
      candidates.push({ current: ref, legacy: older, activity: Math.max(ref.activity, older?.activity ?? 0) });
    }
    legacy.delete(taskId);
  }
  for (const ref of legacy.values()) {
    if (mayMatch(ref)) candidates.push({ legacy: ref, activity: ref.activity });
  }
  candidates.sort((a, b) => b.activity - a.activity);

  const applications: Application[] = [];
  const largestBatch = PAYLOAD_BATCH_SIZE * PAYLOAD_CONCURRENCY;
  let batchSize = Math.min(largestBatch, Math.max(PAYLOAD_BATCH_SIZE, through ?? largestBatch));
  for (let start = 0; start < candidates.length;) {
    const batch = candidates.slice(start, start + batchSize);
    const refs = batch.flatMap(({ current, legacy }) => [current, legacy].filter((ref) => ref !== undefined));
    const loaded = await readSummaries(supabase, userId, refs, writes);
    for (const { current, legacy } of batch) {
      const summary = (current && loaded.get(current.id)) ?? (legacy && loaded.get(legacy.id));
      if (summary?.application && matches(summary.application)) applications.push(summary.application);
    }
    start += batch.length;
    const next = candidates[start];
    if (next && through !== undefined && applications.length >= through) {
      applications.sort(byRecentActivity);
      if (lastApplicationActivity(applications[through - 1]) > next.activity) {
        return { applications: applications.slice(0, through), complete: false, hasHistory };
      }
    }
    batchSize = Math.min(batchSize * 2, largestBatch);
  }
  return { applications: applications.sort(byRecentActivity), complete: true, hasHistory };
}

export async function getApplication(supabase: JournalClient, userId: string, taskId: string): Promise<Application | null> {
  if (!isApplicationId(taskId)) return null;
  const current = await journalRecords(supabase, userId, "record_id,payload").eq("record_id", CURRENT_PREFIX + taskId).maybeSingle();
  if (current.error) throw current.error;
  const task = current.data && readTask(current.data, true);
  if (task) return applicationFromTask(task);

  const legacy = await journalRecords(supabase, userId, "record_id,payload").like("record_id", LEGACY_PREFIX + "%")
    .eq("payload->row->>task_id", taskId).limit(1).maybeSingle();
  if (legacy.error) throw legacy.error;
  const olderTask = legacy.data && readTask(legacy.data, false);
  return olderTask?.taskId === taskId ? applicationFromTask(olderTask) : null;
}

export function formatApplicationDate(value: number) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return null;
  return {
    iso: date.toISOString(),
    label: date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }),
  };
}
