import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PortalHeader } from "@/components/account/PortalHeader";
import { BuyExtraApplications, ChoosePlan, DeleteAccount, ManageBilling } from "@/components/account/AccountActions";
import { replaceResume } from "./resume/actions";
import { DEFAULT_RESUME_RECORD } from "@/lib/resume-records";
import { Notice, primaryButton } from "@/components/account/ui";
import { LIVE_SUBSCRIPTION, PLAN_COLUMNS, price, toEntitlement, toPlan, type Entitlement, type Plan } from "@/lib/account";
import { site } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Your account",
  description: "Your Propel plan, usage and billing.",
  alternates: { canonical: "/account" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const STATUS: Record<string, { label: string; className: string }> = {
  active: { label: "Active", className: "border-emerald-400/30 bg-emerald-500/10 text-emerald-700" },
  trialing: { label: "Trial", className: "border-iris-400/30 bg-iris-500/10 text-iris-300" },
  past_due: { label: "Payment due", className: "border-amber-400/35 bg-amber-500/10 text-amber-700" },
};

const ENDING = { label: "Ending", className: "border-amber-400/35 bg-amber-500/10 text-amber-700" };

function formatDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  // Billing periods start and end at midnight UTC.
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
}

/** A catalog description that only restates the monthly cap adds nothing to the cap line. */
function extraDescription(plan: Plan): string | null {
  return plan.description && !/attempts per month/i.test(plan.description) ? plan.description : null;
}

function capText(plan: Plan): string {
  return plan.monthlyAttemptCap === null ? "Uncapped applications" : `${plan.monthlyAttemptCap} applications a month`;
}

function Usage({ entitlement }: { entitlement: Entitlement }) {
  const resets = formatDate(entitlement.currentPeriodEnd);
  if (entitlement.includedAttempts === null) {
    return <p className="mt-5 text-[15px] text-mist">Uncapped applications on this plan.</p>;
  }
  const used = Math.min(entitlement.usedAttempts, entitlement.includedAttempts);
  const percent = entitlement.includedAttempts ? Math.round((used / entitlement.includedAttempts) * 100) : 100;
  return (
    <div className="mt-5">
      <div className="flex items-baseline justify-between gap-4 text-[14px]">
        <span className="text-cream">
          <strong className="font-display text-[22px] font-bold">{entitlement.usedAttempts}</strong>
          <span className="text-mist"> of {entitlement.includedAttempts} applications used</span>
        </span>
        {resets ? <span className="text-[13px] text-fog">Resets {resets}</span> : null}
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink-600" role="progressbar" aria-valuenow={used} aria-valuemin={0} aria-valuemax={entitlement.includedAttempts} aria-label="Applications used this period">
        <div className={`h-full rounded-full ${percent >= 100 ? "bg-amber-400" : "bg-gradient-to-r from-iris-600 to-iris-400"}`} style={{ width: `${percent}%` }} />
      </div>
      {entitlement.extraCredits > 0 ? (
        <p className="mt-3 text-[13.5px] text-mist">
          Plus <strong className="text-cream">{entitlement.extraCredits}</strong> extra {entitlement.extraCredits === 1 ? "application" : "applications"} for when these run out.
        </p>
      ) : null}
      {!entitlement.canApply ? (
        <div className="mt-4">
          <Notice tone="info">You&rsquo;ve used this period&rsquo;s applications. Upgrade or <a className="underline underline-offset-4" href="#extra-applications">buy extra applications</a> to keep going.</Notice>
        </div>
      ) : null}
    </div>
  );
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ password?: string; from?: string; resume?: string }> }) {
  const query = await searchParams;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=/account");

  const [entitlementResult, resumeSelection, plansResult] = await Promise.all([
    supabase.rpc("get_entitlement"),
    supabase.from("agent_records").select("payload,deleted,revision").eq("user_id", auth.user.id).eq("record_id", DEFAULT_RESUME_RECORD).maybeSingle(),
    supabase.from("plans").select(PLAN_COLUMNS).eq("active", true).eq("byo_ai", false).order("sort_order"),
  ]);
  const artifactId = resumeSelection.data?.deleted ? null : resumeSelection.data?.payload?.artifactId;
  const resumeDocument = typeof artifactId === "string" && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(artifactId)
    ? await supabase.from("agent_records").select("payload").eq("user_id", auth.user.id)
        .eq("record_id", "document:" + artifactId).eq("deleted", false).maybeSingle() : null;
  const resumeName = typeof resumeDocument?.data?.payload?.name === "string" && resumeDocument.data.payload.reuseDisabled !== true
    ? resumeDocument.data.payload.name : null;
  const resumeNotices: Record<string, string> = {
    saved: "Resume saved. It will sync to the extension with the same account. Applications already in progress keep their original file.",
    invalid: "Choose a PDF, Word, or text file between 1 byte and 256 KB.",
    changed: "Your resume changed elsewhere. Check the current file and try again.",
    unavailable: "We couldn’t save the resume. Refresh and try again.",
  };
  const resumeNotice = query.resume && Object.hasOwn(resumeNotices, query.resume) ? resumeNotices[query.resume] : null;
  const entitlement = entitlementResult.error ? null : toEntitlement(entitlementResult.data);
  const plans = (plansResult.data ?? []).map(toPlan);
  const subscriptionPlans = plans.filter((plan) => plan.billingKind === "subscription");
  const extraPlan = entitlement ? plans.find((plan) => plan.billingKind === "prepaid_credit") : undefined;
  // A live subscription changes plan in the Stripe portal, so nobody ends up paying for two.
  const subscribed = Boolean(entitlement && entitlement.hasSubscription && LIVE_SUBSCRIPTION.has(entitlement.subscriptionStatus));
  const ending = subscribed && entitlement?.cancelAtPeriodEnd === true;
  const switchable = subscribed && entitlement?.subscriptionStatus === "active" && !ending;
  const ends = formatDate(entitlement?.currentPeriodEnd ?? null);
  const status = ending ? ENDING : STATUS[entitlement?.subscriptionStatus ?? "none"];

  return (
    <main className="relative mx-auto max-w-5xl px-4 pb-20 pt-5 sm:px-6 sm:pt-7">
      <PortalHeader email={auth.user.email} current="account" />
      <div className="my-8 grid gap-4 sm:my-10 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-iris-700">Workspace settings</p>
          <h1 className="font-display text-4xl font-bold tracking-tight text-cream sm:text-5xl">Your account</h1>
          <p className="mt-2 text-sm leading-relaxed text-mist sm:text-base">Manage your plan, resume, and billing in one place.</p>
        </div>
        {auth.user.email ? <p className="break-all rounded-xl border border-ink-600 bg-white px-4 py-2.5 text-sm font-medium text-mist sm:max-w-xs lg:hidden">{auth.user.email}</p> : null}
      </div>

      {query.password === "updated" ? <div className="mt-6"><Notice tone="success">{query.from === "extension" ? "Password updated. Open the Propel side panel and sign in with your new password." : "Your password was updated."}</Notice></div> : null}

      <div className="grid gap-4 lg:grid-cols-2">
      <section aria-labelledby="plan-section-title" className="rounded-2xl border border-ink-600 bg-gradient-to-br from-white to-[#edf5ff] p-5 shadow-sm sm:p-6">
        <h2 id="plan-section-title" className="mb-4 text-xs font-bold uppercase tracking-[0.12em] text-iris-700">Plan and usage</h2>
        {entitlement ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <h3 className="font-display text-3xl font-bold text-cream">{entitlement.displayName}</h3>
                {status ? <span className={`rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${status.className}`}>{status.label}</span> : null}
              </div>
              {entitlement.hasStripeCustomer ? <ManageBilling /> : null}
            </div>
            {entitlement.subscriptionStatus === "past_due" ? (
              <div className="mt-5">
                <Notice tone="error">Your last payment didn&rsquo;t go through. Open Manage billing to update your payment method and keep your plan.</Notice>
              </div>
            ) : null}
            {ending ? (
              <div className="mt-5">
                <Notice tone="info">Your {entitlement.displayName} plan is cancelled and ends{ends ? ` ${ends}` : " at the end of this period"}. Open Manage billing to keep it.</Notice>
              </div>
            ) : null}
            <Usage entitlement={entitlement} />
          </>
        ) : (
          <Notice tone="error">We couldn&rsquo;t load your plan just now. Refresh the page, or email {site.email} if it keeps happening.</Notice>
        )}
      </section>

      <section id="resume" aria-labelledby="resume-title" className="scroll-mt-8 rounded-2xl border border-ink-600 bg-white p-5 shadow-sm sm:p-6">
        <h2 id="resume-title" className="font-display text-xl font-bold text-cream">Your resume</h2>
        {resumeSelection.error || resumeDocument?.error ? <Notice tone="error">We couldn’t read your resume settings. Refresh and try again.</Notice> : (
          <form action={replaceResume} className="mt-3 grid gap-3">
            <input type="hidden" name="revision" value={resumeSelection.data?.revision ?? 0} />
            <div className="flex min-w-0 items-center gap-3 rounded-xl border border-ink-600 bg-ink px-3 py-2.5">
              <svg aria-hidden="true" className="h-5 w-5 shrink-0 text-iris-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 13h6M9 17h6" /></svg>
              <p className="min-w-0 break-words text-sm font-medium text-mist">{resumeName ?? "No resume uploaded yet."}</p>
            </div>
            {resumeNotice ? <Notice tone={query.resume === "saved" ? "success" : "error"}>{resumeNotice}</Notice> : null}
            <label htmlFor="resume-file" className="text-sm font-semibold text-cream">Choose a resume file</label>
            <input id="resume-file" name="resume" type="file" accept=".pdf,.doc,.docx,.txt" aria-describedby="resume-help" required className="w-full min-w-0 rounded-xl border border-ink-600 bg-white p-2 text-sm text-mist file:mr-3 file:rounded-lg file:border-0 file:bg-[#e9f3ff] file:px-3 file:py-2 file:text-sm file:font-semibold file:text-iris-700 hover:file:bg-[#dbeaff] focus-visible:outline focus-visible:outline-2 focus-visible:outline-iris-700" />
            <p id="resume-help" className="text-[13px] text-fog">PDF, Word, or text. Up to 256 KB.</p>
            <button type="submit" className={`${primaryButton} w-fit`}>
              {resumeName ? "Change resume" : "Upload resume"}
            </button>
          </form>
        )}
      </section>

      </div>

      {entitlement && subscriptionPlans.length ? (
        <section className="mt-12">
          <h2 className="font-display text-2xl font-bold text-cream">{subscribed ? "Change plan" : "Explore plans"}</h2>
          <p className="mt-1.5 text-[14px] text-mist">
            An application counts once Propel starts filling in its form. Skipped and mismatched jobs are free, and so is one that stops before Propel enters anything.
          </p>
          {subscribed ? <p className="mt-2 text-[13px] text-mist">
            Stripe shows the change before you confirm. Upgrades charge a prorated difference now and raise this period&rsquo;s total application limit; used applications still count. Downgrades take effect at renewal, with your current limit until then and no immediate refund.
          </p> : null}
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {subscriptionPlans.map((plan) => {
              const current = plan.planKey === entitlement?.planKey;
              return (
                <div key={plan.planKey} className={`flex flex-col rounded-2xl border p-5 ${current ? "border-iris-400/50 bg-iris-500/10" : "border-iris-400/15 bg-ink-800/70"}`}>
                  <h3 className="font-display text-[17px] font-semibold text-cream">{plan.displayName}</h3>
                  <p className="mt-2 text-cream">
                    <span className="font-display text-3xl font-bold">{price(plan)}</span>
                    {plan.interval ? <span className="text-[14px] text-fog"> / {plan.interval}</span> : null}
                  </p>
                  <p className="mt-2 text-[13.5px] font-medium text-iris-300">{capText(plan)}</p>
                  {extraDescription(plan) ? <p className="mt-1.5 flex-1 text-[13px] leading-relaxed text-fog">{extraDescription(plan)}</p> : <div className="flex-1" />}
                  <div className="mt-5">
                    <ChoosePlan planKey={plan.planKey} name={plan.displayName} current={current} viaPortal={subscribed} switchable={switchable} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {extraPlan ? (
        <section id="extra-applications" className="mt-12 flex scroll-mt-8 flex-col gap-5 rounded-2xl border border-iris-400/15 bg-ink-800/70 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-cream">Extra applications</h2>
            <p className="mt-1 text-[14px] text-mist">
              {price(extraPlan)} each, used after your plan&rsquo;s applications run out.
            </p>
          </div>
          <BuyExtraApplications planKey={extraPlan.planKey} amountCents={extraPlan.amountCents} currency={extraPlan.currency} />
        </section>
      ) : null}

      <section className="mt-12 border-t border-iris-400/15 pt-6">
        <h2 className="font-display text-lg font-semibold text-cream">Account management</h2>
        <details className="mt-3 rounded-2xl border border-rose-400/15 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-cream">Delete your account</summary>
          <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-mist">
            This cancels your subscription immediately and permanently deletes your profile, saved answers, application
            history and any unused applications from your Propel account. It can&rsquo;t be undone. Files saved in the
            Propel extension stay on this device until you remove the extension from Chrome.
          </p>
          <DeleteAccount />
        </details>
      </section>

      <p className="mt-12 text-[13px] text-fog">
        Questions about billing? Email <a className="text-iris-300 underline-offset-4 hover:underline" href={`mailto:${site.email}`}>{site.email}</a>.
      </p>
    </main>
  );
}
