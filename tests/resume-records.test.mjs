import test from "node:test";
import assert from "node:assert/strict";
import { MAX_RESUME_BYTES, resumeText } from "../lib/resume-records.ts";

test("resumes provide readable profile text instead of an artifact reference", async () => {
  assert.equal(await resumeText("Avery.TXT", Buffer.from("  Avery\nEngineer  ")), "Avery\nEngineer");
  assert.equal(MAX_RESUME_BYTES, 10485760);
});

test("reject oversized, empty, disguised, path-like and unreadable resumes", async () => {
  for (const [name, contents] of [
    ["Too big.txt", Buffer.alloc(MAX_RESUME_BYTES + 1, 42)], ["Empty.txt", ""], ["Disguised.pdf", "not a PDF"],
    ["../Avery.txt", "Fictional"], ["wrong.exe", "Fictional"], ["invalid.txt", [255,255,0]],
    ["Invalid.docx", "PK failure"], ["No text.txt", "  "],
  ]) await assert.rejects(resumeText(name, Buffer.from(contents)));
});
