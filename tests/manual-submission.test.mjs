import assert from "node:assert/strict";
import test from "node:test";
import { gzipSync } from "node:zlib";
import { recordedManualSubmission } from "../lib/manual-submission.ts";

const taskId = "task_fixture", start = 1000, complete = 6000;
const event = (sequence, stage, reasonCode, refs, { at = 2000, status = "ok", owner = taskId } = {}) =>
  [sequence, owner, stage, JSON.stringify({ taskId: owner, reasonCode, status, refs }), at];
const snapshot = (events, owner = taskId) => ({ taskId: owner, format: "propel.journal.v2", type: "events", encoding: "gzip-base64",
  data: gzipSync(JSON.stringify({ events })).toString("base64") });
const control = (sequence, overrides) => event(sequence, "S01_control_request", "panel_submitted_by_person",
  { fromState: "needs_review", fromReasonCode: "ready_for_user_submission", toState: "reconciling", command: "resume" }, overrides);
const terminal = event(10, "S12_checkpoint", "free_agent_completed", { toState: "completed" }, { at: complete });

test("a legacy explicit submission is recovered across separate journal chunks", () => {
  assert.deepEqual(recordedManualSubmission([snapshot([terminal]), snapshot([control(4)])], taskId, start, complete),
    { submittedAt: 2000, terminalSeen: true });
});

test("an AI completion, rejected click, wrong task, or future click is not a submission", () => {
  assert.deepEqual(recordedManualSubmission([snapshot([terminal]), snapshot([control(1, { status: "rejected" }),
    control(2, { owner: "other_task" }), control(3, { at: complete + 1 })]), snapshot([control(4)], "other_task")], taskId, start, complete),
    { submittedAt: null, terminalSeen: true });
});

test("confirmation of not sending takes precedence over an earlier click", () => {
  const notSent = event(9, "S01_control_request", "panel_confirmed_not_sent", { command: "resume" }, { at: 5000 });
  assert.deepEqual(recordedManualSubmission([snapshot([control(4), notSent, terminal])], taskId, start, complete),
    { submittedAt: null, terminalSeen: true });
});

test("the completion event can be written a moment after the task updates", () => {
  const terminalAfterRow = event(10, "S12_checkpoint", "free_agent_completed", { toState: "completed" }, { at: complete + 1 });
  assert.deepEqual(recordedManualSubmission([snapshot([control(4), terminalAfterRow])], taskId, start, complete),
    { submittedAt: 2000, terminalSeen: true });
});
