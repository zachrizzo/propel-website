"use client";

import { useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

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

export function SaveAnswer({ className, children, existing = false }: { className: string; children: ReactNode; existing?: boolean }) {
  const { pending } = useFormStatus();
  return <button className={className} type="submit" disabled={pending}
    {...(existing ? { name: "intent", value: "save" } : {})}>{pending ? "Saving…" : children}</button>;
}
