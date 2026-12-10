import { gunzipSync } from "node:zlib";
import { after } from "next/server";
import { recordedManualSubmission } from "./manual-submission";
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
 * List projections carry only summaries. The signed-in detail route also
 * reads the recorded questions, answers and selected activity for one job.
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
type JournalTask = { taskId: string; row: Row; effects: unknown[]; tables?: Row; review?: unknown[]; formAtReview?: Row | null };

type ApplicationQuestion = { id: string; label: string; answer: string | null };
type VerificationAction = "email_checked" | "email_check_failed" | "verification_code_retrieved" | "email_code_entered" | "email_link_opened";
export type VerificationActivity = { action: VerificationAction; at: number };
export type ApplicationDetail = Application & {
  questions: ApplicationQuestion[];
  fields: ApplicationQuestion[];
  hasFormSnapshot: boolean;
  sentMessage: { body: string; attachments: string[] } | null;
  verification: VerificationActivity[];
};
const CURRENT_PREFIX = "journal_task:";
const LEGACY_PREFIX = "journal:tasks:";
const INDEX_PAGE_SIZE = 1000;
const PROJECTION_INDEX_PAGE_SIZE = 150;
const PAYLOAD_BATCH_SIZE = 35;
const PAYLOAD_CONCURRENCY = 6;
const SUMMARY_CACHE_SIZE = 3000;
const SUMMARY_MAX_BYTES = 8192;
// Change for incompatible mapping updates. Older summaries can gain optional fields in place.
const SUMMARY_VERSION = 2;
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
    const review = Array.isArray(body?.applicationReview) ? body.applicationReview : [];
    const formAtReview = parseJson(body?.formAtReview);
    return row?.task_id === taskId ? { taskId, row, effects, ...(tables && { tables }), review, formAtReview } : null;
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
  const cacheKey = (id: string, hash: string) => `${SUMMARY_VERSION}/${userId}/${id}/${hash}`;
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
        const application = task ? applicationFromTask(task) : null;
        const resolved = task && application ? await recoverManualSubmission(supabase, userId, task, application) : null;
        const summary = task ? { taskId: task.taskId, application: resolved?.application ?? application } : null;
        result.set(record.record_id, summary);
        // Task and event segments can sync separately. Don't cache the older label before the terminal event arrives.
        if (resolved?.cacheable !== false && Buffer.byteLength(JSON.stringify(summary)) <= SUMMARY_MAX_BYTES) {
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

function tableRows(table: unknown): Row[] {
  if (!Array.isArray(table)) return [];
  return table.flatMap(item => {
    const row = parseJson(item);
    return row ? [row] : [];
  });
}

function isAuthenticationLabel(label: string) {
  return /\b(?:password|passcode|passphrase|otp|totp|mfa|pin|security question|recovery answer|one[- ]time code|verification code|security code)\b/i.test(label)
    || /\b(?:authentication|login|sign[- ]?in|confirmation|access|recovery)\s+code\b|^(?:enter |confirm |re.?enter )?code[?! .:]*$/i.test(label);
}

function questionsFor(task: JournalTask): ApplicationQuestion[] {
  const values = new Map(tableRows(task.tables?.answer_values)
    .filter(row => typeof row.value === "string")
    .map(row => [text(row.answer_id), text(row.value)]));
  const answers = tableRows(task.tables?.answers).flatMap(row => {
    const answer = parseJson(row.record_json);
    return answer?.taskId === task.taskId && row.task_id === task.taskId
      && row.answer_id === answer.answerId && row.question_id === answer.questionId ? [answer] : [];
  }).sort((a, b) => time(b.createdAt) - time(a.createdAt) || text(b.answerId).localeCompare(text(a.answerId)));
  const byQuestion = new Map<string, Row>();
  for (const answer of answers) {
    const key = `${text(answer.questionId)}:${time(answer.boundRevision)}`;
    if (!byQuestion.has(key)) byQuestion.set(key, answer);
  }
  return tableRows(task.tables?.questions).flatMap(row => {
    const question = parseJson(row.record_json);
    if (!question || question.taskId !== task.taskId || row.task_id !== task.taskId || row.question_id !== question.questionId ||
        question.status === "withdrawn" || !["professional", "contact", "protected"].includes(text(question.sensitivity))) return [];
    const id = text(question.questionId);
    const label = text(question.prompt).trim().slice(0, 2000);
    const answer = byQuestion.get(`${id}:${time(question.askedAtRevision)}`);
    const value = answer && answer.sensitivity === question.sensitivity ? values.get(text(answer.answerId)) : undefined;
    return id && label && !isAuthenticationLabel(label) ? [{ id, label, answer: value?.slice(0, 8000) ?? null, at: time(question.createdAt) }] : [];
  }).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id))
    .map(({ id, label, answer }) => ({ id, label, answer }));
}

function previouslyRecordedFields(task: JournalTask, effects: Map<string, Row>) {
  const checks = new Map(tableRows(task.tables?.verifications).map(row => [text(row.effect_id), parseJson(row.result_json)]));
  const confirmed = (effect: Row, label: string, value: string) => {
    if (!label || !value || isAuthenticationLabel(label) || /\[redacted\]|mailcode_/i.test(value)) return [];
    const check = checks.get(text(effect.effectId));
    const readback = parseJson(check?.readback);
    if (check?.effectId !== effect.effectId || check?.status !== "confirmed" || !readback ||
        !(readback.value === value && readback.valueTruncated === false ||
          Array.isArray(readback.selected) && readback.selected.length === 1 && readback.selected[0] === value)) return [];
    const document = text(readback.documentId), control = text(readback.controlId);
    if (!document || !control) return [];
    return [{ id: `${document}:${control}`, label, answer: value, at: time(effect.updatedAt) }];
  };

  // Earlier builds kept exact predicates and readbacks for some inputs. Only reconstruct
  // ordinary profile fields from those records, which can also contain site sign-in inputs.
  const profileLabel = /^(?:(?:legal|preferred) )?(?:first(?:\/given)? name|given name|middle (?:name|initial)|last(?:\/family)? name|family name|surname|full name|e-?mail(?: address)?|(?:mobile |primary )?phone(?: number)?|street address|address line [12]|city|state(?:\/province)?|province|country|(?:zip|postal|zip\/postal) code|linkedin(?: profile| url)?|github(?: profile| url)?|portfolio(?: url)?)[\s:*]*$/i;
  const fromRecovery = tableRows(task.tables?.compatibility_recovery).flatMap(row => {
    const effect = effects.get(text(row.effect_id));
    const recipe = parseJson(row.record_json);
    const intent = parseJson(effect?.intent);
    const predicate = parseJson(recipe?.predicate);
    if (!effect || intent?.fieldInput !== true || !["fill", "select_option"].includes(text(intent.operation)) ||
        row.task_id !== task.taskId || recipe?.taskId !== task.taskId || recipe.effectId !== effect.effectId ||
        recipe.bindingDigest !== effect.bindingDigest || predicate?.kind !== "control") return [];
    const label = text(predicate.name).trim();
    return profileLabel.test(label) ? confirmed(effect, label, text(predicate.value)) : [];
  });

  const ledgerRow = tableRows(task.tables?.task_ledgers).find(row => row.task_id === task.taskId);
  const ledger = parseJson(ledgerRow?.ledger_json);
  if (ledger?.kind !== "general-browser.v2") return fromRecovery;
  const steps = tableRows(parseJson(ledger.scratch)?.freeSteps);
  const byBinding = new Map([...effects.values()].map(effect => [text(effect.bindingDigest), effect]));
  const fromNotes = steps.flatMap(step => {
    const binding = text(step.bindingDigest);
    const effect = binding ? byBinding.get(binding) : undefined;
    const intent = parseJson(effect?.intent);
    if (!effect || intent?.fieldInput !== true || !["fill", "select"].includes(text(step.action))) return [];
    return confirmed(effect, text(step.control).trim().slice(0, 512), text(step.value));
  });
  return [...fromRecovery, ...fromNotes].sort((a, b) => a.at - b.at);
}

function applicationDetail(task: JournalTask): ApplicationDetail | null {
  const application = applicationFromTask(task);
  if (!application) return null;
  const effects = new Map<string, Row>();
  for (const row of tableRows(task.effects)) {
    const effect = parseJson(row.record_json);
    if (effect?.taskId === task.taskId && effect.status === "confirmed" && row.effect_id === effect.effectId) {
      effects.set(text(effect.effectId), effect);
    }
  }
  const fields = new Map(previouslyRecordedFields(task, effects).map(field => [field.id, field]));
  const verification: VerificationActivity[] = [];
  let hasFormSnapshot = false;
  let sentMessage: ApplicationDetail["sentMessage"] = null;
  const recordField = (detail: Row, at: number) => {
    const document = text(detail.documentId), control = text(detail.controlId);
    const label = text(detail.label).trim().slice(0, 512);
    if (!document || !control || !label || isAuthenticationLabel(label) || typeof detail.value !== "string") return false;
    const id = `${document}:${control}`;
    if (at >= (fields.get(id)?.at ?? 0)) fields.set(id, { id, label, answer: detail.value.slice(0, 8000), at });
    return true;
  };
  const recordForm = (detail: Row) => {
    const at = time(detail.at);
    if (!at || detail.kind !== "form") return;
    for (const field of tableRows(detail.fields).slice(0, 160)) {
      if (recordField(field, at)) hasFormSnapshot = true;
    }
  };
  for (const entry of tableRows(task.review).slice(-300)) {
    const effect = effects.get(text(entry.effectId));
    const detail = parseJson(entry.detail);
    if (!effect || !detail) continue;
    const intent = parseJson(effect.intent);
    const at = time(effect.updatedAt) || time(effect.createdAt);
    if (detail.kind === "field" && intent?.fieldInput === true) recordField(detail, at);
    if (detail.kind === "form" && (intent?.operation === "click" || intent?.operation === "press_key")) recordForm(detail);
    if (detail.kind === "verification" &&
        ((detail.action === "email_code_entered" && intent?.operation === "fill") ||
          (detail.action === "email_link_opened" && intent?.operation === "navigate"))) {
      verification.push({ action: detail.action, at });
    }
    if (detail.kind === "email" && intent?.operation === "send_email" && effect.reasonCode === "email_application_sent" &&
        (time(effect.createdAt) || application.updatedAt) === application.email?.sentAt &&
        text(detail.messageId) && parseJson(effect.evidenceRefs)?.messageId === detail.messageId && typeof detail.body === "string") {
      const attachments = Array.isArray(detail.attachments)
        ? detail.attachments.slice(0, 8).flatMap(value => typeof value === "string" ? [value.slice(0, 255)] : [])
        : [];
      sentMessage = { body: detail.body.slice(0, 3000), attachments };
    }
  }
  if (task.formAtReview) recordForm(task.formAtReview);
  return { ...application, questions: questionsFor(task), fields: [...fields.values()].sort((a, b) => a.at - b.at)
    .map(({ id, label, answer }) => ({ id, label, answer })), hasFormSnapshot, sentMessage, verification };
}

export async function readVerificationActivity(supabase: JournalClient, userId: string, taskId: string): Promise<VerificationActivity[]> {
  const prefix = `journal_events:${taskId}:`;
  const { data, error } = await journalRecords(supabase, userId, "record_id,payload")
    .gte("record_id", prefix).lt("record_id", `journal_events:${taskId};`).order("record_id").limit(64);
  if (error) throw error;
  const activity: VerificationActivity[] = [];
  for (const record of data ?? []) {
    const payload = parseJson(record.payload);
    if (!record.record_id.startsWith(prefix) || payload?.taskId !== taskId || payload.format !== "propel.journal.v2" ||
        payload.type !== "events" || payload.encoding !== "gzip-base64" || typeof payload.data !== "string") continue;
    try {
      const body = parseJson(gunzipSync(Buffer.from(payload.data, "base64"), { maxOutputLength: 8 * 1024 * 1024 }).toString("utf-8"));
      if (!Array.isArray(body?.events)) continue;
      for (const row of body.events) {
        if (!Array.isArray(row) || row[1] !== taskId) continue;
        const event = parseJson(row[3]);
        const action = event?.reasonCode;
        if (event?.taskId === taskId && (action === "email_checked" || action === "email_check_failed" || action === "verification_code_retrieved")) {
          activity.push({ action, at: time(event.timestamp) });
        }
      }
    } catch { /* A malformed event segment does not hide the rest of the application. */ }
  }
  return activity;
}

/** Old builds resumed the browser instead of recording “Submitted by you” in the task row.
 * Only generic completed rows can take this fallback. Read a small tail of the same account's journal,
 * and only trust the explicit panel control, never arbitrary page or model text. */
async function recoverManualSubmission<T extends Application>(supabase: JournalClient, userId: string, task: JournalTask,
  application: T): Promise<{ application: T; cacheable: boolean }> {
  if (application.status !== "Marked complete" || task.row.reason_code !== "free_agent_completed" ||
      !application.updatedAt || !hasReceiptCriterion(parseJson(task.row.context_json) ?? {})) return { application, cacheable: true };
  const prefix = `journal_events:${task.taskId}:`;
  const { data, error } = await journalRecords(supabase, userId, "record_id,payload")
    .gte("record_id", prefix).lt("record_id", `journal_events:${task.taskId};`)
    .order("updated_at", { ascending: false }).order("record_id", { ascending: false }).limit(6);
  if (error) return { application, cacheable: false };
  const { submittedAt, terminalSeen } = recordedManualSubmission(
    (data ?? []).filter(row => row.record_id.startsWith(prefix)).map(row => row.payload),
    task.taskId, application.createdAt, application.updatedAt);
  if (submittedAt == null) return { application, cacheable: terminalSeen };
  return { application: { ...application, status: "Submitted by you", group: "submitted",
    summary: "You told Propel this application went through.", submittedAt }, cacheable: true };
}

export async function getApplication(supabase: JournalClient, userId: string, taskId: string): Promise<ApplicationDetail | null> {
  if (!isApplicationId(taskId)) return null;
  const current = await journalRecords(supabase, userId, "record_id,payload").eq("record_id", CURRENT_PREFIX + taskId).maybeSingle();
  if (current.error) throw current.error;
  const task = current.data && readTask(current.data, true);
  if (task) {
    const detail = applicationDetail(task);
    return detail ? (await recoverManualSubmission(supabase, userId, task, detail)).application : null;
  }

  const legacy = await journalRecords(supabase, userId, "record_id,payload").like("record_id", LEGACY_PREFIX + "%")
    .eq("payload->row->>task_id", taskId).limit(1).maybeSingle();
  if (legacy.error) throw legacy.error;
  const olderTask = legacy.data && readTask(legacy.data, false);
  return olderTask?.taskId === taskId ? applicationDetail(olderTask) : null;
}

export function formatApplicationDate(value: number) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return null;
  return {
    iso: date.toISOString(),
    label: date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }),
  };
}
