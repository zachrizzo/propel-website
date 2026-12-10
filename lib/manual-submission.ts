import { gunzipSync } from "node:zlib";

type RecordLike = Record<string, unknown>;
function object(value: unknown): RecordLike | undefined {
  try {
    const data: unknown = typeof value === "string" ? JSON.parse(value) : value;
    if (data && typeof data === "object" && !Array.isArray(data)) return data as RecordLike;
  } catch { /* An invalid row is not evidence. */ }
}

/** Recover the owner's explicit old “I've submitted it” confirmation. A model's generic
 * completion, wording in a job page, or an earlier/rejected action is not confirmation. */
export function recordedManualSubmission(payloads: unknown[], taskId: string, startedAt: number, completedAt: number) {
  let latest: { seq: number; at: number; submitted: boolean } | undefined;
  let terminalSeen = false;
  for (const item of payloads) {
    const payload = object(item);
    if (payload?.taskId !== taskId || payload?.format !== "propel.journal.v2" ||
        payload.type !== "events" || payload.encoding !== "gzip-base64" || typeof payload.data !== "string") continue;
    try {
      const events = object(gunzipSync(Buffer.from(payload.data, "base64"), { maxOutputLength: 8 * 1024 * 1024 }).toString("utf8"))?.events;
      if (!Array.isArray(events)) continue;
      for (const row of events) {
        if (!Array.isArray(row) || row[1] !== taskId || !Number.isSafeInteger(row[0]) ||
            typeof row[4] !== "number" || row[4] < startedAt || row[4] > completedAt + 250) continue;
        const event = object(row[3]), ref = object(event?.refs);
        if (event?.taskId !== taskId || event.status !== "ok") continue;
        // The terminal event may be stamped just after the task row is updated.
        if (row[2] === "S12_checkpoint" && event.reasonCode === "free_agent_completed" && ref?.toState === "completed") terminalSeen = true;
        if (row[4] > completedAt || row[2] !== "S01_control_request" || ref?.command !== "resume" ||
            !["panel_submitted_by_person", "panel_confirmed_not_sent"].includes(String(event.reasonCode)) ||
            (latest && latest.seq >= row[0])) continue;
        const submitted = event.reasonCode === "panel_submitted_by_person" && ref.fromState === "needs_review" &&
          ref.fromReasonCode === "ready_for_user_submission" && ref.toState === "reconciling";
        latest = { seq: row[0], at: row[4], submitted };
      }
    } catch { /* A malformed segment does not hide other evidence. */ }
  }
  return { submittedAt: latest?.submitted ? latest.at : null, terminalSeen };
}
