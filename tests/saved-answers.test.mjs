import test from "node:test";
import assert from "node:assert/strict";
import { addRecord, clean, controlRecord, digest, displayQuestion, isCredentialQuestion, newestAnswers, readAnswers } from "../lib/saved-answers.ts";

import { comparableAnswer } from "../lib/saved-answer-text.mjs";

test("compare saved answer text as the editor and form submission see it", () => {
  assert.equal(comparableAnswer("  first\r\nsecond\r\n "), comparableAnswer("first\nsecond"));
  assert.notEqual(comparableAnswer("first\nsecond"), comparableAnswer("first second"));
  assert.equal(comparableAnswer("  "), "");
});

const row = (write, revision = 1) => ({ record_id: write.id, kind: write.kind, deleted: write.deleted, payload: write.payload, revision });

test("new portal answers use the extension's existing saved-information record and receipt format", () => {
  const write = addRecord("Which city?", "Montréal", 100);
  const { source, entry } = write.payload;
  assert.equal(write.id, "source:" + entry.id);
  assert.equal(write.expected_revision, 0);
  assert.equal(source.receipt.addedUnder, "saved_information");
  assert.equal(source.sensitivity, "explicit_only");
  assert.deepEqual(entry.sourceReceipt, { sourceId: "saved_information:" + entry.id, revision: 1, digest: digest("Montréal") });
  assert.equal(write.content_hash, digest({ kind: "source", payload: write.payload, deleted: false }));
  assert.equal(readAnswers([row(write)])[0].value, "Montréal");
  assert.equal(clean("  test\u0000  "), "test");
  assert.equal(isCredentialQuestion("Your password reset code"), true);
  assert.equal(displayQuestion("linkedin_profile_url"), "LinkedIn profile URL");
});

test("edit uses compare-and-swap and preserves the original scope unless explicitly changed", () => {
  const write = addRecord("Desired salary?", "$110,000");
  const entry = write.payload.entry;
  entry.resourceUrl = "https://example.test/job";
  const a = readAnswers([row(write, 3)])[0];
  assert.equal(a.scope, "page");
  const first = controlRecord(a, { value: "$120,000" });
  assert.equal(first.expected_revision, 0);
  const edited = readAnswers([row(write, 3), row(first, 7)])[0];
  assert.equal(edited.scope, "page");
  assert.equal(edited.value, "$120,000");
  const second = controlRecord(edited, { value: "$130,000", reuse: "account" });
  assert.equal(second.expected_revision, 7);
  assert.equal(second.payload.revision, 3);
  assert.equal(second.payload.verifiedValue, "$130,000");
  assert.equal(readAnswers([row(write, 3), row(second, 8)])[0].scope, "account");
});

test("the same scoped statement groups together; stopping ignores hidden credentials and retains the source", () => {
  const old = addRecord("Which city?", "Vancouver", 100);
  const fresh = addRecord("which  city?", "Orlando", 200);
  const site = addRecord("Which city?", "Phoenix", 300);
  site.payload.entry.resourceUrl = "https://example.test/job";
  const secret = addRecord("Password", "fictional", 400);
  const files = [row(old), row(fresh), row(site), row(secret)];
  const all = readAnswers(files);
  assert.deepEqual(newestAnswers(all).map(a => a.value), ["Phoenix", "Orlando"]);
  const copies = all.filter(a => a.key === all.find(a => a.value === "Orlando").key);
  assert.equal(copies.length, 2);
  const controls = copies.map(a => row(controlRecord(a, { stop: true })));
  assert.ok(controls.every(r => r.payload.forgotten && !r.deleted));
  assert.deepEqual(readAnswers([...files, ...controls]).map(a => a.value), ["Phoenix"]);
});
