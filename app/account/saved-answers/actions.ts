"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { clean, isCredentialQuestion } from "@/lib/saved-answers";

const path = "/account/saved-answers";
const go = (notice: string): never => redirect(path + "?notice=" + notice);

export async function saveAnswer(form: FormData) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login?next=" + path);
  const action = form.get("intent");
  const updated = form.get("updated_at");
  const answer = clean(String(form.get("answer") ?? ""));
  let question = String(form.get("question") ?? "");
  if (action === "add") question = clean(question);
  else {
    // Hidden inputs can normalize newlines. Preserve the exact composite key from the database.
    try { question = JSON.parse(question); } catch { go("invalid"); }
    if (!updated || typeof updated !== "string" || (action !== "edit" && action !== "remove")) go("invalid");
  }
  if (!question || typeof question !== "string" || isCredentialQuestion(question) ||
      (action === "add" && question.length > 512) || (action !== "remove" && (!answer || answer.length > 8000))) go("invalid");

  const table = db.from("answers");
  if (action === "add") {
    const { error } = await table.insert({ user_id: user.id, question, answer });
    if (error) go(error.code === "23505" ? "duplicate" : "error");
  } else {
    const mutation = action === "remove" ? table.delete() : table.update({ answer, updated_at: new Date().toISOString() });
    const { data, error } = await mutation.eq("user_id", user.id).eq("question", question)
      .eq("updated_at", updated).select("updated_at").maybeSingle();
    if (error) go("error");
    if (!data) go("changed");
  }
  revalidatePath(path);
  go(action === "remove" ? "removed" : "saved");
}
