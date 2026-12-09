import type { ReactNode, Ref } from "react";
import Logo from "@/components/Logo";

// Shared pieces for the sign-in and account pages, in the site's own look.

export const inputClass =
  "h-11 w-full rounded-xl border border-iris-400/20 bg-ink/60 px-3.5 text-[15px] text-cream placeholder:text-fog outline-none transition focus:border-iris-400 focus:ring-4 focus:ring-iris-500/15";
export const primaryButton =
  "inline-flex h-11 items-center justify-center rounded-xl bg-[#175da3] hover:bg-[#144f8c] px-5 font-display text-[15px] font-semibold text-white shadow-[0_7px_18px_rgba(35,134,231,0.25)] transition hover:-translate-y-px disabled:translate-y-0 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris-300";
export const secondaryButton =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-iris-400/20 bg-ink-700/60 px-5 text-[14px] font-semibold text-cream transition hover:border-iris-400/45 hover:bg-iris-500/10 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris-300";

export function Notice({ tone, children }: { tone: "error" | "info" | "success"; children: ReactNode }) {
  const tones = {
    error: "border-rose-400/30 bg-rose-500/10 text-rose-700",
    info: "border-iris-400/25 bg-iris-500/10 text-[#14518f]",
    success: "border-emerald-400/30 bg-emerald-500/10 text-emerald-700",
  };
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-3.5 py-2.5 text-[13.5px] leading-snug ${tones[tone]}`}>
      {children}
    </p>
  );
}

/** A centered card for the sign-in and password pages. */
export function AuthCard({ title, subtitle, titleRef, children }: {
  title: string; subtitle?: string; titleRef?: Ref<HTMLHeadingElement>; children: ReactNode;
}) {
  return (
    <main className="relative flex min-h-screen items-center justify-center px-4 py-8 sm:py-16">
      <div className="ring-grad glass w-full max-w-[420px] rounded-3xl px-5 py-8 sm:px-9">
        <a href="/" className="flex justify-center" aria-label="Propel home">
          <Logo size={40} />
        </a>
        <h1 ref={titleRef} tabIndex={titleRef ? -1 : undefined} className="mt-6 text-center font-display text-2xl font-bold tracking-tight text-cream focus:outline-none">{title}</h1>
        {subtitle && <p className="mt-1.5 text-center text-sm leading-relaxed text-mist">{subtitle}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </main>
  );
}
