import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PortalHeader } from "@/components/account/PortalHeader";
import { BuyExtraApplications, ChoosePlan, ManageBilling } from "@/components/account/AccountActions";
import { Upload } from "./resume/Upload";
import { ProfileForm } from "./ProfileForm";
import { billing } from "@/lib/billing";
import { Notice } from "@/components/account/ui";
import { price, type Entitlement, type Plan } from "@/lib/account";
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
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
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
  const { includedAttempts: cap, usedAttempts: used, extraCredits: extra } = entitlement;
  const percent = cap && used !== null ? Math.min(100, Math.round(used / cap * 100)) : 0;
  return <div className="mt-5 space-y-3 text-sm text-mist">
    {used !== null ? <p><strong className="text-xl text-cream">{used}</strong> {cap !== null && "of " + cap} applications used</p> :
      <p>{cap === null ? "Unlimited applications" : cap + " applications a month"}. No usage recorded for this period.</p>}
    {cap !== null && cap > 0 && used !== null && (
      <progress aria-label="Applications used" className="plan-progress h-2 w-full overflow-hidden rounded-full" value={percent} max={100}/>
    )}
    {resets && !entitlement.cancelAtPeriodEnd && <p>Current period ends {resets}</p>}
    {extra > 0 && <p><strong>{extra}</strong> extra {extra === 1 ? "application" : "applications"} available</p>}
  </div>;
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ password?: string; from?: string; resume?: string; profile?: string }> }) {
  const query = await searchParams;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=/account");

  const [{ entitlement, plans }, profile, sites] = await Promise.all([
    billing(supabase, auth.user.id),
    supabase.from("profiles").select("details,ask_first,resume_name,updated_at").eq("user_id", auth.user.id).maybeSingle(),
    supabase.from("site_accounts").select("site,username").eq("user_id", auth.user.id).order("site"),
  ]);
  const revision = profile.data?.updated_at ?? "";
  // A live subscription changes plan in the Stripe portal, so nobody ends up paying for two.
  const subscribed = Boolean(entitlement?.hasSubscription);
  // A delayed renewal update can leave the previous period marked active.
  const stale = subscribed && !!entitlement?.currentPeriodEnd && Date.parse(entitlement.currentPeriodEnd) <= Date.now();
  const subscriptionPlans = stale ? [] : plans.filter((plan) => plan.billingKind === "subscription");
  const extraPlan = entitlement && !stale ? plans.find((plan) => plan.billingKind === "prepaid_credit") : undefined;
  const ending = subscribed && !stale && entitlement?.cancelAtPeriodEnd === true;
  const switchable = subscribed && entitlement?.subscriptionStatus === "active" && !ending;
  const ends = formatDate(entitlement?.currentPeriodEnd ?? null);
  const status = stale ? null : ending ? ENDING : STATUS[entitlement?.subscriptionStatus ?? "none"];

  return (
    <main className="relative mx-auto max-w-5xl px-4 pb-20 pt-5 sm:px-6 sm:pt-7">
      <PortalHeader email={auth.user.email} current="account" />
      <div className="my-8 grid gap-4 sm:my-10 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div>
          <h1 className="font-display text-4xl font-bold tracking-tight text-cream sm:text-4xl">Your account</h1>
          <p className="mt-2 text-sm leading-relaxed text-mist sm:text-base">Manage the profile, resume, and plan you use with Propel.</p>
        </div>
        {auth.user.email ? <p className="break-all rounded-xl border border-ink-600 bg-white px-4 py-2.5 text-sm font-medium text-mist sm:max-w-xs lg:hidden">{auth.user.email}</p> : null}
      </div>

      {query.password === "updated" ? <div className="mt-6"><Notice tone="success">{query.from === "extension" ? "Password updated. Return to the Propel side panel." : "Your password was updated."}</Notice></div> : null}

      <div className="grid gap-4 lg:grid-cols-2">
      <section aria-labelledby="plan-section-title" className="portal-card relative overflow-hidden bg-gradient-to-br from-white to-[#e5f1ff] p-5 sm:p-6">
        <img src="/flight.svg" alt="" className="pointer-events-none absolute bottom-0 right-0 w-3/4"/>
        <div className="relative pb-16">
        <h2 id="plan-section-title" className="mb-4 text-xl font-bold tracking-tight text-cream">Plan and usage</h2>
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
            {stale ? (
              <div className="mt-5">
                <Notice tone="info">
                  The last recorded billing period ended {ends}. Current usage is unavailable.{" "}
                  {entitlement.hasStripeCustomer ? "Open Manage billing to check your plan." : `Contact ${site.email} to check your plan.`}
                </Notice>
              </div>
            ) : <Usage entitlement={entitlement} />}
          </>
        ) : (
          <Notice tone="error">We couldn&rsquo;t load your plan just now. Refresh the page, or email {site.email} if it keeps happening.</Notice>
        )}
        </div>
      </section>
      <section id="resume" className="portal-card p-5 sm:p-6">
        <h2 className="mb-3 text-xl font-bold tracking-tight text-cream">Your resume</h2>
        {query.resume === "saved" && <Notice tone="success">Resume saved. The extension loads your new resume at the next sign-in.</Notice>}
        {profile.error ? <Notice tone="error">Couldn’t read your resume. Refresh to try again.</Notice> :
          <Upload name={profile.data?.resume_name} revision={revision}/>}
      </section>
      </div>

      <section id="profile" className="portal-card mt-5 p-5 sm:p-6">
        <h2 className="mb-4 text-xl font-bold tracking-tight text-cream">Application profile</h2>
        {profile.error ? <Notice tone="error">Couldn’t read your profile. Refresh to try again.</Notice> :
          <ProfileForm key={revision} details={profile.data?.details ?? {}} askFirst={profile.data?.ask_first ?? true} revision={revision} notice={query.profile}/>}
      </section>

      {sites.error ? <Notice tone="error">Couldn’t read your job site accounts.</Notice> :
        sites.data.length > 0 && <details className="portal-card mt-5 p-5 sm:p-6">
          <summary className="cursor-pointer text-lg font-semibold text-cream">Job site accounts ({sites.data.length})</summary>
          <p className="my-3 text-sm text-mist">Manage passwords in the Propel extension on your computer.</p>
          <ul className="divide-y divide-ink-600">
            {sites.data.map(({ site, username }) => <li key={site} className="flex flex-wrap justify-between gap-2 break-all py-2 text-sm"><strong>{site}</strong>{username}</li>)}
          </ul>
        </details>}

      {entitlement && subscriptionPlans.length ? (
        <section id="plans" className="mt-12">
          <h2 className="font-display text-2xl font-bold text-cream">{subscribed ? "Change plan" : "Explore plans"}</h2>
          <p className="mt-1.5 text-[14px] text-mist">
            An application counts once Propel starts filling in its form. Skipped and mismatched jobs are free, and so is one that stops before Propel enters anything.
          </p>
          {subscribed ? <p className="mt-2 text-[13px] text-mist">
            Stripe shows the change before you confirm. Upgrades charge a prorated difference now and raise this period&rsquo;s total application limit. Used applications still count. Downgrades take effect at renewal, with your current limit until then and no immediate refund.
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

      <section aria-labelledby="account-support" className="mt-12 border-t border-ink-600 pt-6">
        <a href="/account/password" className="mb-5 inline-block text-sm font-semibold text-iris-700">Change password</a>
        <h2 id="account-support" className="font-display text-lg font-semibold text-cream">Account support</h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mist">
          For billing questions or to request account deletion,{" "}
          <a href={`mailto:${site.email}`} className="font-semibold text-iris-700 underline underline-offset-4">email Propel support</a>.
          For deletion requests, write from the address on your Propel account.
        </p>
      </section>
    </main>
  );
}
