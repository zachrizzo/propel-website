"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_RESUME_RECORD, MAX_RESUME_BYTES, resumeRecord } from "@/lib/resume-records";
import { writeRecord } from "@/lib/saved-answers";
import { writeAnswers } from "@/lib/saved-answers-server";

const page = "/account";
const done = (state: string): never => redirect(page + "?resume=" + state + "#resume");

export async function replaceResume(form: FormData) {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login?next=%2Faccount");
  const file = form.get("resume");
  if (!(file instanceof File) || !file.size || file.size > MAX_RESUME_BYTES) return done("invalid");
  const bytes = Buffer.from(await file.arrayBuffer());
  const entry = resumeRecord(file.name, bytes);
  if (!entry) return done("invalid");

  let state = "saved";
  try {
    const docId = "document:" + entry.artifactId;
    const result = await client.from("agent_records").select("record_id,payload,deleted,revision")
      .eq("user_id", user.id).in("record_id", [DEFAULT_RESUME_RECORD, docId]);
    if (result.error) throw result.error;
    const current = result.data.find(row => row.record_id === DEFAULT_RESUME_RECORD);
    const existing = result.data.find(row => row.record_id === docId);
    const revision = current?.revision ?? 0;
    if (String(revision) !== form.get("revision")) throw Error("stale_resume_form");
    const object = await client.storage.from("agent-documents").upload(user.id + "/" + entry.hash, bytes,
      { upsert: true, contentType: entry.payload.mediaType });
    if (object.error) throw object.error;
    if (!existing || existing.deleted || existing.payload.reuseDisabled === true) {
      // First make the complete private original discoverable; only then change the selected resume.
      const payload = !existing?.deleted && existing?.payload.digest === entry.payload.digest
        ? { ...existing.payload, reuseDisabled: false } : entry.payload;
      await writeAnswers(client, [writeRecord(docId, "document", payload, existing?.revision ?? 0)]);
    }
    await writeAnswers(client, [writeRecord(DEFAULT_RESUME_RECORD, "setting", { artifactId: entry.artifactId }, revision)]);
  } catch (error) {
    state = error instanceof Error && error.message === "stale_resume_form" ? "changed" : "unavailable";
  }
  revalidatePath(page);
  done(state);
}
