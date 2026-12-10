import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApplicationHeader } from "@/components/account/ApplicationViews";
import { Notice } from "@/components/account/ui";
import { createClient } from "@/lib/supabase/server";
import { displayQuestion, newestAnswers, readAnswers, type Answer } from "@/lib/saved-answers";
import { answerRows } from "@/lib/saved-answers-server";
import { addAnswer, changeAnswer } from "./actions";
import { AnswerSearch, SaveAnswer, StopUsing } from "./controls";

export const metadata: Metadata = { title: "Saved answers", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const messages: Record<string, string> = {
  saved: "Answer saved. The extension will pick up the change when it syncs.",
  stopped: "Propel will stop using this answer after its next sync. It was not deleted.",
  changed: "The update could not be confirmed. Refresh to see the latest answers and try again.",
  invalid: "Enter a valid question and answer. Do not save passwords, security answers, or codes here.",
  duplicate: "An answer for that question already exists. Edit it below.",
};
const field = "w-full rounded-lg border border-ink-600 bg-white px-3 py-2 text-sm text-cream";
const primary = "rounded-lg bg-iris-700 px-4 py-2 text-sm font-semibold text-white hover:bg-iris-800";
const secondary = "rounded-lg border border-ink-600 px-4 py-2 text-sm font-semibold text-iris-700 hover:bg-ink-700";

function AnswerCard({ answer }: { answer: Answer }) {
  const scope = answer.scope === "page" ? "Only the job it came from" : answer.scope === "site" ? "Only its original site" : "All applications";
  return <details className="rounded-xl border border-ink-600 bg-white p-4">
    <summary className="cursor-pointer break-words text-sm font-semibold text-cream">
      {displayQuestion(answer.question)} {answer.conflict && <span className="ml-2 text-amber-700">Review conflict</span>}
    </summary>
    {answer.sourceUrl && <p className="mt-3 text-sm text-mist">Learned on {new URL(answer.sourceUrl).hostname}</p>}
    {answer.conflict && <p className="mt-3 text-sm text-amber-700">This answer changed in two places. Save the correct value to resolve it.</p>}
    <form action={changeAnswer} className="mt-3 grid gap-3">
      <input type="hidden" name="id" value={answer.id} />
      <input type="hidden" name="sourceRevision" value={answer.sourceRevision} />
      <input type="hidden" name="controlRevision" value={answer.control?.revision ?? 0} />
      <label className="grid gap-1 text-sm text-mist">Answer
        <textarea className={field} name="value" maxLength={8000} rows={3} defaultValue={answer.value} required />
      </label>
      <label className="grid gap-1 text-sm text-mist">Use it for
        <select className={field} name="reuse" defaultValue="keep">
          <option value="keep">Keep current: {scope}</option>
          {answer.scope !== "account" && <option value="account">All applications</option>}
          {answer.sourceUrl && answer.scope !== "page" && <option value="resource">Only the job it came from</option>}
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        <SaveAnswer className={primary} existing>Save changes</SaveAnswer>
        <StopUsing className={secondary} />
      </div>
    </form>
  </details>;
}

export default async function SavedAnswers({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const { notice } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=%2Faccount%2Fsaved-answers");

  let answers: Answer[] | null = null;
  try { answers = newestAnswers(readAnswers(await answerRows(supabase, user.id))); } catch { /* Show a retry state, not an empty list. */ }
  return <main className="relative mx-auto max-w-4xl px-4 pb-16 pt-7 sm:px-6">
    <ApplicationHeader email={user.email} />
    <nav className="mt-8 flex gap-4 text-sm font-semibold" aria-label="Propel portal">
      <Link href="/applications" className="text-iris-700 hover:underline">Applications</Link>
      <Link href="/account/saved-answers" aria-current="page" className="text-cream underline underline-offset-4">Saved answers</Link>
    </nav>
    <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-cream">Saved answers</h1>
    <p className="mb-6 mt-2 text-sm text-mist">Manage the answers Propel can reuse on your applications. Changes reach the extension when it syncs.</p>
    {notice && Object.hasOwn(messages, notice) && <div className="mb-4"><Notice tone="info">{messages[notice]}</Notice></div>}
    {answers === null ? <Notice tone="info">Saved answers couldn’t load. Reload the page to try again.</Notice> : <>
      {answers.length ? <AnswerSearch entries={answers.map(answer => ({ id: answer.id,
        search: [displayQuestion(answer.question), answer.question, answer.value, answer.sourceUrl ? new URL(answer.sourceUrl).hostname : ""].join(" "), node: <AnswerCard answer={answer} /> }))} /> :
        <p className="rounded-xl border border-ink-600 p-4 text-sm text-mist">No answers have synced to this account yet.</p>}
      <section className="mt-7 rounded-xl border border-ink-600 bg-white p-4">
        <h2 className="font-display text-lg font-semibold text-cream">Add an answer</h2>
        <p className="my-2 text-sm text-mist">Use a question you expect employers to ask. Don’t enter passwords or verification codes.</p>
        <form action={addAnswer} className="grid gap-3">
          <label className="grid gap-1 text-sm text-mist">Question<input className={field} name="question" required maxLength={512} /></label>
          <label className="grid gap-1 text-sm text-mist">Your answer<textarea className={field} name="value" required rows={3} maxLength={8000} /></label>
          <div><SaveAnswer className={primary}>Save answer</SaveAnswer></div>
        </form>
      </section>
    </>}
  </main>;
}
