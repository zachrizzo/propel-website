import { gunzipSync } from "node:zlib";
import { createClient } from "@/lib/supabase/server";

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
 * A task row's context_json is the task context: goal (whose "Pinned page:"
 * line names the job posting, as the extension panel reads it), and
 * browserTarget.pageUrl (the job URL). Status labels follow the panel's own
 * reading of task state: a completed task is a submitted application (the
 * engine only completes one when the site confirmed the application was sent,
 * the person sent it, or the job turns out to have been applied to already),
 * the waiting and paused states are applications parked on the person, and
 * every task counts as an application the way the extension's history lists it.
 */

export interface Application {
  taskId: string;
  role: string;
  company: string;
  status: string;
  tone: "done" | "active" | "attention" | "ended";
  url: string;
  createdAt: number;
}

type Row = Record<string, unknown>;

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

/** The job a task is for, as its goal pins it: the text after "Pinned page: ". */
function pinnedTitle(goal: string): string {
  return /\nPinned page: (.+)/.exec(goal)?.[1]?.trim() ?? "";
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
  const dotted = title.split(" · ");
  if (dotted.length >= 2) return { role: dotted[0].trim(), company: dotted.slice(1).join(" · ").trim() };
  const hiring = /^(.+?) hiring (.+?)(?: in .+)?$/.exec(title);
  if (hiring) return { role: hiring[2].trim(), company: hiring[1].trim() };
  const dashed = title.split(" - ");
  if (dashed.length >= 2) return { role: dashed[0].trim(), company: dashed[1].trim() };
  return { role: title, company: siteOf(url) };
}

function statusOf(state: string, reasonCode: string): { status: string; tone: Application["tone"] } {
  switch (state) {
    case "completed":
      return reasonCode === "application_already_applied"
        ? { status: "Already applied", tone: "done" }
        : { status: "Submitted", tone: "done" };
    case "ready":
    case "running":
    case "reconciling":
      return { status: "In progress", tone: "active" };
    case "paused":
    case "waiting_user":
    case "waiting_browser":
    case "waiting_service":
    case "needs_review":
      return { status: "Needs your attention", tone: "attention" };
    case "failed":
      return { status: "Did not finish", tone: "ended" };
    case "cancelled":
      return { status: "Cancelled", tone: "ended" };
    default:
      return { status: state ? state.charAt(0).toUpperCase() + state.slice(1).replace(/_/g, " ") : "Unknown", tone: "ended" };
  }
}

function applicationFromTaskRow(taskId: string, row: Row): Application | null {
  const context = parseJson(row.context_json) ?? {};
  const goal = text(context.goal);
  const target = parseJson(context.browserTarget);
  const url = text(target?.pageUrl);
  const title = cleanTitle(pinnedTitle(goal), url);
  const { role, company } = splitRoleCompany(title, url);
  const { status, tone } = statusOf(text(row.state), text(row.reason_code));
  return {
    taskId,
    role,
    company,
    status,
    tone,
    url,
    createdAt: time(row.created_at),
  };
}

/** Decode a v2 journal task record's gzip body and read its one task row. */
function taskRowFromV2(payload: Row): { taskId: string; row: Row } | null {
  if (payload.format !== "propel.journal.v2" || payload.type !== "task") return null;
  if (payload.encoding !== "gzip-base64" || typeof payload.data !== "string") return null;
  const taskId = text(payload.taskId);
  if (!taskId) return null;
  try {
    const decoded = gunzipSync(Buffer.from(payload.data, "base64"), { maxOutputLength: 32 * 1024 * 1024 });
    const body = parseJson(decoded.toString("utf-8"));
    const tables = parseJson(body?.tables);
    const tasks = tables?.tasks;
    if (!Array.isArray(tasks) || !tasks.length) return null;
    const row = parseJson(tasks[0]);
    return row ? { taskId, row } : null;
  } catch {
    return null;
  }
}

function taskRowFromV1(payload: Row): { taskId: string; row: Row } | null {
  if (payload.table !== "tasks") return null;
  const row = parseJson(payload.row);
  const taskId = text(row?.task_id);
  return row && taskId ? { taskId, row } : null;
}

/** Every application in the user's journal, newest first. Throws only when the read itself fails. */
export async function listApplications(): Promise<Application[]> {
  const supabase = await createClient();
  const [current, legacy] = await Promise.all([
    supabase
      .from("agent_records")
      .select("payload")
      .eq("kind", "journal")
      .eq("deleted", false)
      .like("record_id", "journal_task:%"),
    supabase
      .from("agent_records")
      .select("payload")
      .eq("kind", "journal")
      .eq("deleted", false)
      .like("record_id", "journal:tasks:%"),
  ]);
  if (current.error) throw current.error;
  if (legacy.error) throw legacy.error;

  const byTask = new Map<string, Application>();
  // The v2 record is self-contained and current; a legacy row for the same
  // task is the same application in the older format, never a second one.
  for (const record of current.data ?? []) {
    const found = taskRowFromV2(parseJson(record.payload) ?? {});
    const application = found ? applicationFromTaskRow(found.taskId, found.row) : null;
    if (application) byTask.set(application.taskId, application);
  }
  for (const record of legacy.data ?? []) {
    const found = taskRowFromV1(parseJson(record.payload) ?? {});
    if (!found || byTask.has(found.taskId)) continue;
    const application = applicationFromTaskRow(found.taskId, found.row);
    if (application) byTask.set(application.taskId, application);
  }
  return [...byTask.values()].sort((a, b) => b.createdAt - a.createdAt || a.taskId.localeCompare(b.taskId));
}
