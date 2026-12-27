"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { fields } from "@/lib/profile";
import { inputClass, Notice, primaryButton } from "@/components/account/ui";
import { saveProfile } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return <button disabled={pending} className={primaryButton + " justify-self-start"}>{pending ? "Saving…" : "Save profile"}</button>;
}

const notices = {
  saved: "Profile saved. The extension loads your changes at the next sign-in. Check the review setting in the extension before applying.",
  changed: "Your profile changed elsewhere. Check the latest details and try again.",
  unavailable: "Couldn’t save your profile. Try again.",
  invalid: "Check your details and try again.",
};

export function ProfileForm({ details, askFirst, revision, notice }: {
  details: Record<string, string>; askFirst: boolean; revision: string; notice?: string;
}) {
  const [review, setReview] = useState(askFirst);
  return <form className="grid gap-5" action={saveProfile}>
    {notice && Object.hasOwn(notices, notice) && <Notice tone={notice === "saved" ? "success" : "error"}>{notices[notice as keyof typeof notices]}</Notice>}
    <input type="hidden" name="revision" value={revision}/>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {fields.map(([name, label]) => <label key={name} className="text-sm font-semibold">
        {label}
        <input name={name} className={inputClass + " mt-1.5 font-normal"} defaultValue={details[name] ?? ""} maxLength={300}
          type={name === "email" ? "email" : name === "phone" ? "tel" : "text"}/>
      </label>)}
    </div>
    <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-ink-600 pt-4 text-sm font-semibold">
      Review before sending
      <input type="checkbox" checked={review} onChange={e => setReview(e.target.checked)} role="switch" className="review-switch"/>
    </label>
    <input type="hidden" name="review" value={review ? "yes" : "no"}/>
    {!review && <Notice tone="info">Auto-send is on. Propel can send applications without waiting for your approval.</Notice>}
    <Submit/>
  </form>;
}
