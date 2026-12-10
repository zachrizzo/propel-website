// Shared record wire format: Propel extension's durable memory and agent_put_record RPC.
import { createHash, randomUUID } from "node:crypto";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type ObjectJson = { [key: string]: Json };
export type MemoryRow = { record_id: string; kind: string; payload: ObjectJson; deleted: boolean; revision: number };
export type Answer = { id: string; question: string; value: string; key: string; sourceRevision: number; revision: number;
  control?: MemoryRow; sourceUrl?: string; scope: "account" | "page" | "site"; conflict: boolean; answeredAt: number };
const object = (v: Json | undefined): ObjectJson => v && typeof v === "object" && !Array.isArray(v) ? v : {};
const str = (v: Json | undefined): string => typeof v === "string" ? v : "";
const number = (v: Json | undefined): number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : 0;
const idPattern = /^[a-zA-Z0-9_.:-]{1,128}$/;
export const questionKey = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
const acronyms: Record<string, string> = { url: "URL", id: "ID", us: "US", usa: "USA", uk: "UK", gpa: "GPA", zip: "ZIP", linkedin: "LinkedIn" };
export function displayQuestion(value: string): string {
  if (!/^[a-z0-9]+(?:_[a-z0-9]+)+$/i.test(value)) return value;
  const spaced = value.toLowerCase().split("_").map(word => acronyms[word] ?? word).join(" ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
export const clean = (s: string) => s.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "�").replaceAll("\u0000", "").trim();
export const isCredentialQuestion = (s: string) =>
  /\b(?:password|passcode|security (?:question|answer|code)|recovery (?:key|code|answer)|(?:one[ -]time|verification|authentication|2fa|mfa|otp) (?:code|password|token)|social security (?:number|no)|ssn|api key)\b/i.test(questionKey(s));
function safeUrl(s: string) {
  try { const u = new URL(s); return /^https?:$/.test(u.protocol) && !u.username && !u.password ? s : undefined; } catch { return undefined; }
}
function canonical(value: Json): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map(k => JSON.stringify(k) + ":" + canonical(value[k])).join(",")}}`;
  return JSON.stringify(value);
}
export const digest = (v: Json) => "sha256:" + createHash("sha256").update(canonical(v)).digest("hex");

export function readAnswers(rows: MemoryRow[]): Answer[] {
  const controls = new Map(rows.filter(r => r.kind === "memory_control").map(r => [r.record_id, r]));
  const conflicts = new Set(rows.filter(r => r.kind === "conflict" && !r.deleted && r.payload.status === "unresolved")
    .map(r => str(r.payload.recordId).replace(/^(source|control):/, "")));
  return rows.flatMap(row => {
    if (row.kind !== "source" || row.deleted) return [];
    const e = object(row.payload.entry), id = str(e.id), question = str(e.question);
    if (e.kind !== "saved_answer" || !idPattern.test(id) || row.record_id !== "source:" + id ||
        e.sensitivity === "secret" || !question || isCredentialQuestion(question) || typeof e.value !== "string") return [];
    const control = controls.get("control:" + id), c = control?.payload ?? {};
    if (control?.deleted || c.forgotten === true || (control && c.sourceId !== id)) return [];
    const from = object(e.rememberedFrom);
    const modelScope = str(c.canonicalScope || e.canonicalScope);
    const employer = str(c.employerKey || e.employerKey);
    const explicitPage = safeUrl(str(e.resourceUrl));
    const learnedPage = safeUrl(str(from.pageUrl));
    const origins = Array.isArray(e.approvedOrigins) ? e.approvedOrigins.filter((x): x is string => typeof x === "string").sort() : [];
    const onlyPage = c.reuse === "account" ? undefined : c.reuse === "resource" ? safeUrl(str(c.resourceUrl)) :
      explicitPage ?? (modelScope === "posting_specific" || from.scope === "page" ? learnedPage : undefined);
    const onlyEmployer = c.reuse !== "account" && c.reuse !== "resource" && modelScope === "employer_specific" && employer;
    const effectiveOrigins = c.reuse === "account" || (modelScope === "reusable_profile" && !explicitPage) ? ["*"] : origins;
    const key = JSON.stringify([questionKey(question), onlyEmployer ? ["employer", employer] :
      onlyPage ? ["page", onlyPage] : ["origins", effectiveOrigins]]);
    const scope = onlyPage ? "page" : onlyEmployer || !effectiveOrigins.includes("*") ? "site" : "account";
    return [{ id, key, question, value: typeof c.value === "string" ? c.value : e.value,
      revision: Math.max(number(e.revision), number(c.revision)), sourceRevision: row.revision, control,
      scope, sourceUrl: onlyPage ?? safeUrl(str(c.resourceUrl)) ?? explicitPage ?? learnedPage,
      conflict: conflicts.has(id), answeredAt: number(e.answeredAt) } satisfies Answer];
  }).sort((a, b) => b.answeredAt - a.answeredAt || b.revision - a.revision || a.id.localeCompare(b.id));
}
export const newestAnswers = (answers: Answer[]) =>
  [...new Map(answers.slice().reverse().map(answer => [answer.key, answer])).values()].reverse();

export function writeRecord(id: string, kind: string, payload: ObjectJson, revision = 0) {
  return { id, kind, payload, deleted: false, expected_revision: revision, content_hash: digest({ kind, payload, deleted: false }) };
}
export function addRecord(question: string, value: string, at = Date.now()) {
  const id = "added_" + randomUUID().replaceAll("-", "");
  const source = { id, revision: 1, kind: "user_statement", text: value, label: question, scope: { kind: "account" },
    sensitivity: "explicit_only", createdAt: at, receipt: { addedUnder: "saved_information" } };
  // Treat an unclassified question conservatively until the extension has its own context.
  const entry = { id, kind: "saved_answer", revision: 1, question, value, answeredAt: at, sensitivity: "protected",
    approvedOrigins: ["*"], sourceReceipt: { sourceId: "saved_information:" + id, revision: 1, digest: digest(value) } };
  return writeRecord("source:" + id, "source", { source, entry });
}
export function controlRecord(answer: Answer, input: { stop: true } | { value: string; reuse?: "account" | "resource" }) {
  const prior = answer.control?.payload ?? {};
  if ("stop" in input) return writeRecord("control:" + answer.id, "memory_control", { ...prior, sourceId: answer.id, forgotten: true }, answer.control?.revision);
  if (input.reuse === "resource" && !answer.sourceUrl) throw new Error("missing_scope");
  return writeRecord("control:" + answer.id, "memory_control", { ...prior, sourceId: answer.id, id: answer.id,
    revision: answer.revision + 1, value: input.value, verified: true, verifiedValue: input.value,
    ...(answer.sourceUrl ? { resourceUrl: answer.sourceUrl } : {}), ...(input.reuse ? { reuse: input.reuse } : {}) }, answer.control?.revision);
}
