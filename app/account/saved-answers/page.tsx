import { redirect } from "next/navigation";
import { PortalHeader } from "@/components/account/PortalHeader";
import { Notice } from "@/components/account/ui";
import { createClient } from "@/lib/supabase/server";
import { isCredentialQuestion } from "@/lib/saved-answers";
import { Library } from "./controls";

export const metadata = { title: "Saved answers", robots: { index: false, follow: false } };
const notices = {
  saved: "Answer saved. The extension panel may show the previous list until your next sign-in.",
  removed: "Answer removed. The extension panel may show the previous list until your next sign-in.",
  changed: "This answer changed elsewhere. Review it before trying again.",
  error: "Couldn’t save your change. Try again.", duplicate: "This question already has an answer. Edit it below.",
  invalid: "Enter a question and an answer. Keep credentials and security codes out of saved answers.",
};

export default async function SavedAnswers({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const { notice } = await searchParams;
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect("/login?next=/account/saved-answers");
  const answers = [];
  let failed = false;
  for (let start = 0; ; start += 500) {
    const { data, error } = await db.from("answers").select("question,answer,updated_at")
      .eq("user_id", user.id).order("updated_at", { ascending: false }).order("question").range(start, start + 499);
    if (error) { failed = true; break; }
    answers.push(...data.filter(row => !isCredentialQuestion(row.question)));
    if (data.length < 500) break;
  }
  return <main className="mx-auto max-w-5xl space-y-5 px-4 pb-16 pt-5 sm:px-6 sm:pt-7">
    <PortalHeader email={user.email} current="answers" />
    <div className="pt-4">
      <h1 className="text-4xl font-bold tracking-tight text-cream">Saved answers</h1>
      <p className="mt-2 text-sm text-mist">Manage the answers Propel can reuse on future applications.</p>
    </div>
    {notice && Object.hasOwn(notices, notice) && <Notice tone={["saved","removed"].includes(notice) ? "success" : "error"}>{notices[notice as keyof typeof notices]}</Notice>}
    {failed ? <Notice tone="error">Couldn’t read your answers. Refresh to try again.</Notice> : <Library key={notice} answers={answers}/>}
  </main>;
}
