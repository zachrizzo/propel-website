"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { addRecord, clean, controlRecord, isCredentialQuestion, readAnswers, questionKey, writeRecord } from "@/lib/saved-answers";
import { comparableAnswer } from "@/lib/saved-answer-text.mjs";
import { answerRows, writeAnswers } from "@/lib/saved-answers-server";

const path = "/account/saved-answers";
async function session() {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login?next=" + encodeURIComponent(path));
  return { client, user };
}
const text = (f: FormData, k: string) => typeof f.get(k) === "string" ? clean(String(f.get(k))) : "";
const go = (notice: string): never => redirect(path + "?notice=" + notice);
export async function addAnswer(form: FormData) {
  const { client, user } = await session();
  const question = text(form, "question"), value = text(form, "value");
  if (!question || question.length > 512 || !value || value.length > 8000 || isCredentialQuestion(question)) go("invalid");
  let result = "saved";
  try {
    const existing = readAnswers(await answerRows(client, user.id));
    if (existing.some(answer => answer.scope === "account" && questionKey(answer.question) === questionKey(question))) result = "duplicate";
    else await writeAnswers(client, [addRecord(question, value)]);
  } catch { result = "changed"; }
  revalidatePath(path); go(result);
}

export async function changeAnswer(form: FormData) {
  const { client, user } = await session();
  const id = text(form, "id"), action = text(form, "intent"), value = text(form, "value"), scope = text(form, "reuse");
  if (!id || !["save", "stop", "resolve"].includes(action) || (action === "save" && (!value || value.length > 8000)) ||
      !["", "keep", "account", "resource"].includes(scope)) go("invalid");
  let result = action === "stop" ? "stopped" : "saved";
  try {
    const records = await answerRows(client, user.id), all = readAnswers(records);
    const target = all.find(answer => answer.id === id);
    if (!target || String(target.sourceRevision) !== text(form, "sourceRevision") ||
        String(target.control?.revision ?? 0) !== text(form, "controlRevision")) throw new Error("stale_form");
    const reuse = scope === "account" && target.scope !== "account" ? "account" :
      scope === "resource" && target.scope !== "page" ? "resource" : undefined;
    if (action === "resolve" && !target.conflict) result = "unchanged";
    else if (action === "save" && !reuse && comparableAnswer(value) === comparableAnswer(target.value)) result = "unchanged";
    else {
      const affected = action === "stop" ? all.filter(a => a.key === target.key) : [target];
      const writes = affected.map(answer => controlRecord(answer, action === "stop" ? { stop: true } : action === "resolve" ? { value: answer.value } : { value, reuse }));
      const related = new Set(affected.flatMap(a => ["source:" + a.id, "control:" + a.id]));
      await writeAnswers(client, writes);
      await writeAnswers(client, records.filter(r => r.kind === "conflict" && !r.deleted && r.payload.status === "unresolved" &&
        typeof r.payload.recordId === "string" && related.has(r.payload.recordId))
        .map(r => writeRecord(r.record_id, r.kind, { ...r.payload, status: "resolved" }, r.revision)));
    }
  } catch { result = "changed"; }
  revalidatePath(path); go(result);
}
