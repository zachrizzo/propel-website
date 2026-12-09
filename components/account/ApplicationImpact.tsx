"use client";

import { useEffect, useState } from "react";

type Impact = { days: number; confirmed: number; minutesPerApplication: number; estimatedMinutes: number };

function duration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  if (!hours) return `${remaining} min`;
  return remaining ? `${hours} hr ${remaining} min` : `${hours} hr`;
}

export function ApplicationImpact() {
  const [impact, setImpact] = useState<Impact | null>();
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/applications/impact", { signal: controller.signal });
        if (!response.ok) throw new Error("Impact unavailable");
        setImpact(await response.json() as Impact);
      } catch {
        if (!controller.signal.aborted) setImpact(null);
      }
    }
    // Give the first results and navigation a chance to paint before asking for totals.
    const timer = window.setTimeout(load, 350);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  if (impact === null) return null;
  return (
    <section className="mt-5 rounded-2xl border border-ink-600 bg-white px-4 py-3.5 sm:px-5" aria-label="Your application impact" aria-busy={impact === undefined}>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 className="text-sm font-semibold text-cream">Your impact</h2>
        {impact && <p className="text-xs text-mist">Last {impact.days} days</p>}
      </div>
      {!impact ? <p className="mt-2 text-sm text-mist" role="status">Calculating your impact…</p> : (
        <>
          <dl className="mt-2 grid grid-cols-2 gap-3">
            <div><dt className="text-sm text-mist">Estimated time saved</dt><dd className="font-display text-xl font-semibold text-cream">{duration(impact.estimatedMinutes)}</dd></div>
            <div><dt className="text-sm text-mist">Submitted by Propel</dt><dd className="font-display text-xl font-semibold text-cream">{impact.confirmed.toLocaleString()}</dd></div>
          </dl>
          <p className="mt-2 text-xs leading-relaxed text-mist">Estimate uses {impact.minutesPerApplication} minutes of manual work per confirmed submission.</p>
        </>
      )}
    </section>
  );
}
