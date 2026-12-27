"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { inputClass, primaryButton, secondaryButton } from "@/components/account/ui";
import { saveAnswer } from "./actions";

type Answer = { question: string; answer: string; updated_at: string };

function Actions({ adding }: { adding: boolean }) {
  const { pending } = useFormStatus();
  const [confirm, setConfirm] = useState(false);
  return <div className="flex flex-wrap items-center gap-3">
    {confirm ? <>
      <button className={secondaryButton} type="button" disabled={pending} onClick={() => setConfirm(false)}>Cancel</button>
      <button key="confirm" type="submit" formNoValidate disabled={pending} name="intent" value="remove" className="font-semibold text-rose-700">Confirm removal</button>
    </> : <>
      <button key="save" type="submit" disabled={pending} name="intent" value={adding ? "add" : "edit"} className={primaryButton}>
        {pending ? "Saving…" : adding ? "Save answer" : "Save changes"}
      </button>
      {!adding && <button key="remove" type="button" className="p-2 text-sm font-semibold text-rose-700" onClick={() => setConfirm(true)}>Remove</button>}
    </>}
  </div>;
}

function Editor({ item }: { item?: Answer }) {
  return <form action={saveAnswer} className="mt-4 grid gap-3 text-sm font-medium">
    {item ? <>
      <input type="hidden" name="question" value={JSON.stringify(item.question)}/>
      <input type="hidden" name="updated_at" value={item.updated_at}/>
    </> : <label>Question<input name="question" className={inputClass + " mt-1"} required maxLength={512}/></label>}
    <label>Answer<textarea name="answer" defaultValue={item?.answer} rows={3} required maxLength={8000}
      className="mt-1 block w-full rounded-xl border border-[#b6c6d9] p-3 text-base font-normal"/></label>
    <Actions adding={!item}/>
  </form>;
}

export function Library({ answers }: { answers: Answer[] }) {
  const [search, setSearch] = useState("");
  const term = search.toLowerCase().trim();
  const matches = answers.filter(row => [row.question, row.answer].some(s => s.toLowerCase().includes(term)));
  return <div className="grid gap-4">
    <details className="portal-card p-4">
      <summary className="cursor-pointer list-none font-semibold text-iris-700">＋ Add answer</summary>
      <Editor/>
    </details>
    {answers.length > 0 && <input type="search" value={search} onChange={e => setSearch(e.target.value)}
      className={inputClass} placeholder="Search saved answers" aria-label="Search saved answers"/>}
    <div className="portal-card divide-y divide-ink-600">
      {!matches.length && <p role="status" className="p-7 text-center text-mist">{term ? "No matching answers." : "No saved answers yet."}</p>}
      {matches.map(item => <details key={item.question + item.updated_at} className="group p-5">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
          <span className="min-w-0 break-words">
            <strong className="font-semibold text-cream">{item.question}</strong>
            <span className="mt-1 line-clamp-2 text-sm text-mist group-open:hidden">{item.answer}</span>
          </span>
          <span className="text-sm font-semibold text-iris-700"><span className="group-open:hidden">Edit</span><span className="hidden group-open:inline">Close</span></span>
        </summary>
        <Editor item={item}/>
      </details>)}
    </div>
  </div>;
}
