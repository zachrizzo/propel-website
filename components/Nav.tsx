"use client";

import { useEffect, useState } from "react";
import Logo from "./Logo";
import { site } from "@/lib/site";
import { createClient } from "@/lib/supabase/browser";

const links = [
  ["/#how", "How it works"], ["/#walkthrough", "Demo"], ["/pricing", "Pricing"], ["/#faq", "FAQ"],
];

export default function Nav() {
  const [open, setOpen] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const { data } = createClient().auth.onAuthStateChange((_event, session) => setSignedIn(!!session));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <header className="site-header" onKeyDown={event => { if (event.key === "Escape") setOpen(false); }}>
      <div className="site-wrap flex items-center justify-between gap-3">
        <a href="/" aria-label="Propel home"><Logo size={36} /></a>
        <nav id="site-links" data-open={open} aria-label="Main">
          {links.map(([href, label]) => <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>)}
          <a className="md:hidden" href={site.downloads.chrome}>Add to Chrome</a>
        </nav>
        <div className="flex items-center gap-5">
          <a href={signedIn ? "/applications" : "/login"}>{signedIn ? "Applications" : "Sign in"}</a>
          <a href={site.downloads.chrome} className="action hidden md:inline-flex">Add to Chrome</a>
          <button type="button" className="md:hidden" aria-label="Menu" aria-controls="site-links" aria-expanded={open} onClick={() => setOpen(!open)}>
            <svg width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d={open ? "M5 5l14 14M19 5 5 19" : "M3 7h18M3 16h18"}/></svg>
          </button>
        </div>
      </div>
    </header>
  );
}
