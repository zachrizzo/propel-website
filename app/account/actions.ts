"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { fields, writeProfile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";

export async function saveProfile(form: FormData) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login?next=/account");
  const { data, error } = await db.from("profiles").select("details").eq("user_id", user.id).maybeSingle();
  if (error) redirect("/account?profile=unavailable#profile");
  const details = { ...data?.details };
  for (const [name] of fields) {
    const value = form.get(name);
    if (typeof value !== "string" || value.length > 300) redirect("/account?profile=invalid#profile");
    if (value.trim()) details[name] = value.trim();
    else delete details[name];
  }
  const review = form.get("review");
  if (review !== "yes" && review !== "no") redirect("/account?profile=invalid#profile");
  const result = await writeProfile(db, user.id, String(form.get("revision") ?? ""), { details, ask_first: review === "yes" });
  revalidatePath("/account");
  redirect("/account?profile=" + (result.error ?? "saved") + "#profile");
}
