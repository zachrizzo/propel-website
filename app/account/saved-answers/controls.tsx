"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { comparableAnswer } from "@/lib/saved-answer-text.mjs";
import { changeAnswer } from "./actions";

export const folded = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function AnswerSearch({ entries }: { entries: { id: string; search: string; node: ReactNode }[] }) {
  const [query, setQuery] = useState("");
  const words = folded(query).trim().split(/\s+/).filter(Boolean);
  const shown = entries.filter(entry => words.every(word => folded(entry.search).includes(word)));
  return <>
    <label className="mb-3 grid gap-1 text-sm text-mist">Search saved answers
      <input type="search" className="rounded-lg border border-ink-600 bg-white px-3 py-2 text-cream"
        value={query} onChange={event => setQuery(event.target.value)} />
    </label>
    <section aria-label="Existing answers" className="grid gap-2">
      {shown.length ? shown.map(entry => <div key={entry.id}>{entry.node}</div>) :
        <p role="status" className="rounded-xl border border-ink-600 p-4 text-sm text-mist">No saved answers match your search.</p>}
    </section>
  </>;
}

export function StopUsing({ className }: { className: string }) {
  const [confirm, setConfirm] = useState(false);
  const { pending } = useFormStatus();
  return confirm ? <>
    <button key="confirm" className={className} type="submit" name="intent" value="stop" formNoValidate disabled={pending}>Confirm stop using</button>
    <button className={className} type="button" disabled={pending} onClick={() => setConfirm(false)}>Cancel</button>
  </> : <button key="open" className={className} type="button" disabled={pending}
    onClick={event => { event.preventDefault(); setConfirm(true); }}>Stop using</button>;
}

export function AnswerEditor({ id, sourceRevision, controlRevision, savedValue, savedScopeLabel, canApplyToAll, canLimitToJob, conflict }: {
  id: string; sourceRevision: number; controlRevision: number; savedValue: string; savedScopeLabel: string;
  canApplyToAll: boolean; canLimitToJob: boolean; conflict: boolean;
}) {
  const [value, setValue] = useState(savedValue.replace(/\r\n?/g, "\n"));
  const [reuse, setReuse] = useState("keep");
  const edited = comparableAnswer(value) !== comparableAnswer(savedValue) || reuse !== "keep";
  const field = "w-full rounded-lg border border-ink-600 bg-white px-3 py-2 text-sm text-cream";
  const primary = "rounded-lg bg-iris-700 px-4 py-2 text-sm font-semibold text-white hover:bg-iris-800 disabled:cursor-not-allowed disabled:opacity-50";
  const secondary = "rounded-lg border border-ink-600 px-4 py-2 text-sm font-semibold text-iris-700 hover:bg-ink-700";
  return <form action={changeAnswer} className="mt-3 grid gap-3">
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="sourceRevision" value={sourceRevision} />
    <input type="hidden" name="controlRevision" value={controlRevision} />
    <label className="grid gap-1 text-sm text-mist">Answer
      <textarea className={field} name="value" maxLength={8000} rows={3} value={value} onChange={event => setValue(event.target.value)} required />
    </label>
    <label className="grid gap-1 text-sm text-mist">Use it for
      <select className={field} name="reuse" value={reuse} onChange={event => setReuse(event.target.value)}>
        <option value="keep">Keep current: {savedScopeLabel}</option>
        {canApplyToAll && <option value="account">All applications</option>}
        {canLimitToJob && <option value="resource">Only the job it came from</option>}
      </select>
    </label>
    <div className="flex flex-wrap gap-2">
      <SaveAnswer className={primary} intent="save" disabled={!edited || !comparableAnswer(value)}>Save changes</SaveAnswer>
      {conflict && !edited && <SaveAnswer className={secondary} intent="resolve">Keep this answer</SaveAnswer>}
      <StopUsing className={secondary} />
    </div>
  </form>;
}

export function SaveAnswer({ className, children, intent, disabled }: {
  className: string; children: ReactNode; intent?: "save" | "resolve"; disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return <button className={className} type="submit" disabled={pending || disabled}
    {...(intent ? { name: "intent", value: intent } : {})}>{pending ? "Saving…" : children}</button>;
}
