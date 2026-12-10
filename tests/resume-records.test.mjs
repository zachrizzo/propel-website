import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { DEFAULT_RESUME_RECORD, MAX_RESUME_BYTES, resumeRecord } from "../lib/resume-records.ts";

test("website résumé identity and object key match the extension format", () => {
  const bytes = Buffer.from("Fictional résumé");
  const hash = createHash("sha256").update(bytes).digest("hex");
  const name = "Avery.txt";
  const actual = resumeRecord(name, bytes);
  assert.equal(DEFAULT_RESUME_RECORD, "setting:default_document");
  assert.equal(actual.artifactId, "resume_" + createHash("sha256").update(name + hash).digest("hex").slice(0, 40));
  assert.equal(actual.hash, hash);
  assert.deepEqual(actual.payload, { name, artifactId: actual.artifactId, digest: "sha256:" + hash,
    mediaType: "text/plain", origins: ["*"], purpose: "resume", reuseDisabled: false,
    extraction: { status: "unreadable", sections: [], parserVersion: "portal-pending.v1" } });
});

test("résumé uploads reject oversized, empty, disguised, and path-like files", () => {
  assert.equal(resumeRecord("Too big.txt", Buffer.alloc(MAX_RESUME_BYTES + 1, 42)), null);
  assert.equal(resumeRecord("Empty.txt", Buffer.alloc(0)), null);
  assert.equal(resumeRecord("Disguised.pdf", Buffer.from("not a PDF")), null);
  assert.equal(resumeRecord("../Avery.txt", Buffer.from("Fictional")), null);
  assert.equal(resumeRecord("wrong.exe", Buffer.from("Fictional")), null);
  assert.equal(resumeRecord("invalid.txt", Buffer.from([255, 255, 0])), null);
  assert.equal(resumeRecord("Valid.PDF", Buffer.from("%PDF-")).payload.mediaType, "application/pdf");
});
