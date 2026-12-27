"use server";

import { revalidatePath } from "next/cache";
import { writeProfile } from "@/lib/profile";
import { resumeText } from "@/lib/resume-records";
import { createClient } from "@/lib/supabase/server";

// The browser stages the original in private storage to avoid passing a 10 MB
// document through the host's request body limit. Never accept a path from it.
export async function replaceResume(upload: string, name: string, revision: string) {
  if (typeof upload !== "string" || !/^[a-f\d-]{36}$/i.test(upload) ||
      typeof name !== "string" || typeof revision !== "string") return "invalid";
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return "unavailable";
  const storage = db.storage.from("resumes");
  const temp = user.id + "/pending-" + upload;
  try {
    const { data: old, error } = await db.from("profiles").select("resume_name,resume_text,updated_at")
      .eq("user_id", user.id).maybeSingle();
    if (error) return "unavailable";
    if ((old?.updated_at ?? "") !== revision) return "changed";
    const { data, error: readError } = await storage.download(temp);
    if (readError || !data) return "unavailable";
    const file = Buffer.from(await data.arrayBuffer());
    let text;
    try { text = await resumeText(name, file); } catch { return "invalid"; }
    const saved = await writeProfile(db, user.id, revision, { resume_name: name, resume_text: text });
    if (saved.error) return saved.error;
    const uploaded = await storage.upload(user.id + "/resume", file, { contentType: "application/octet-stream", upsert: true });
    if (uploaded.error) {
      // Restore the prior selection only if another client hasn't edited the profile.
      const restored = await writeProfile(db, user.id, saved.revision, {
        resume_name: old?.resume_name ?? null, resume_text: old?.resume_text ?? null,
      });
      return restored.error ? "check" : "unavailable";
    }
    return "saved";
  } finally {
    await storage.remove([temp]);
    revalidatePath("/account");
  }
}
