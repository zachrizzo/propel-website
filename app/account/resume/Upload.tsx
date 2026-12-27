"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Notice, primaryButton } from "@/components/account/ui";
import { replaceResume } from "./actions";

const notices = {
  invalid: "Choose a readable PDF, DOCX or TXT file up to 10 MB.",
  changed: "Your profile changed elsewhere. Check the latest details, then try again.",
  unavailable: "Couldn’t save your resume. Refresh and try again.",
  check: "The upload didn’t finish. Check your resume before applying again.",
};

export function Upload({ name, revision }: { name?: string; revision: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("resume");
    if (!(file instanceof File) || !file.size || file.size > 10 * 1024 * 1024 || !/\.(pdf|docx|txt)$/i.test(file.name)) {
      setError(notices.invalid);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const db = createClient();
      const { data: { user } } = await db.auth.getUser();
      if (!user) throw Error();
      const id = crypto.randomUUID();
      const { error } = await db.storage.from("resumes").upload(user.id + "/pending-" + id, file, { contentType: "application/octet-stream" });
      if (error) throw error;
      const result = await replaceResume(id, file.name, revision);
      if (result === "saved") window.location.assign("/account?resume=saved#resume");
      else setError(notices[result]);
    } catch {
      setError(notices.unavailable);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="mt-3 grid gap-3" onSubmit={upload}>
      <p className="min-w-0 break-words rounded-xl bg-ink p-3 text-sm font-medium text-mist">{name ?? "No resume uploaded yet."}</p>
      {error && <Notice tone="error">{error}</Notice>}
      <input aria-label="Choose a resume file" name="resume" type="file" accept=".pdf,.docx,.txt" required disabled={busy}
        className="w-full min-w-0 text-sm text-mist file:mr-3 file:rounded-lg file:border-0 file:bg-[#eaf3ff] file:px-3 file:py-2 file:font-semibold file:text-iris-700" />
      <p className="text-[13px] text-mist">PDF, DOCX or TXT up to 10 MB</p>
      <button type="submit" disabled={busy} className={primaryButton + " w-fit"}>{busy ? "Uploading…" : name ? "Change resume" : "Upload resume"}</button>
    </form>
  );
}
