"use client";

import { useEffect, useState } from "react";
import { formatApplicationTime } from "@/lib/application-time";

type Impact = { days: number; confirmed: number; submittedByYou: number; activeTimeMs: number | null };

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

  return (
    <section className="mt-5 rounded-2xl border border-ink-600 bg-white px-4 py-3.5 sm:px-5" aria-label="Your application impact" aria-busy={impact === undefined}>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 className="text-sm font-semibold text-cream">Your impact</h2>
        {impact && <p className="text-xs text-mist">Last {impact.days} days</p>}
      </div>
      <dl className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <dt className="text-sm text-mist">Total submitted</dt>
          <dd className="font-display text-xl font-semibold tabular-nums text-cream">{impact ? (impact.confirmed + impact.submittedByYou).toLocaleString() : "—"}</dd>
        </div>
        <div>
          <dt className="text-sm text-mist">Submitted by you</dt>
          <dd className="font-display text-xl font-semibold tabular-nums text-cream">{impact?.submittedByYou.toLocaleString() ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-sm text-mist">Submitted by Propel</dt>
          <dd className="font-display text-xl font-semibold tabular-nums text-cream">{impact?.confirmed.toLocaleString() ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-sm text-mist" title="Recorded work on applications active in this period">Propel work time</dt>
          <dd className="font-display text-xl font-semibold tabular-nums text-cream">
            {impact?.activeTimeMs == null ? "—" : formatApplicationTime(impact.activeTimeMs)}
          </dd>
        </div>
      </dl>
      {impact === null && <p className="mt-2 text-xs text-mist" role="status">Impact totals are temporarily unavailable.</p>}
    </section>
  );
}
