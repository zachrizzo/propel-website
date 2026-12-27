import type { SupabaseClient } from "@supabase/supabase-js";
import { LIVE_SUBSCRIPTION, PLAN_COLUMNS, toPlan, type Entitlement } from "./account";

export async function billing(db: SupabaseClient, userId: string) {
  const today = new Date().toISOString().slice(0, 10);
  const [catalog, subscription, usage, credits, customer] = await Promise.all([
    db.from("plans").select(PLAN_COLUMNS).eq("active", true).order("sort_order"),
    db.from("subscriptions").select("plan_key,status,cancel_at_period_end,current_period_end")
      .eq("user_id", userId).in("status", [...LIVE_SUBSCRIPTION]).order("updated_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("billing_period_usage").select("plan_key,included_attempts,used_attempts,period_end")
      .eq("user_id", userId).lte("period_start", today).gt("period_end", today)
      .order("period_start", { ascending: false }).limit(1).maybeSingle(),
    db.from("extra_credit_purchases").select("attempts_remaining")
      .eq("user_id", userId).eq("status", "paid").gt("attempts_remaining", 0),
    db.from("stripe_customers").select("user_id").eq("user_id", userId).maybeSingle(),
  ]);
  // Never offer a second checkout when an account read failed.
  const plans = (catalog.data ?? []).map(toPlan);
  const sub = subscription.data;
  const plan = plans.find(p => p.planKey === (sub?.plan_key ?? "free"));
  if (!plan || [catalog, subscription, usage, credits, customer].some(result => result.error)) {
    return { plans, entitlement: null };
  }
  const period = usage.data?.plan_key === plan.planKey ? usage.data : null;
  const cap = period?.included_attempts ?? plan.monthlyAttemptCap;
  const entitlement: Entitlement = {
    planKey: plan.planKey,
    displayName: plan.displayName,
    subscriptionStatus: sub?.status ?? "none",
    cancelAtPeriodEnd: sub?.cancel_at_period_end === true,
    includedAttempts: cap !== null && cap < 0 ? null : cap,
    usedAttempts: period?.used_attempts ?? null,
    extraCredits: (credits.data ?? []).reduce((n, row) => n + row.attempts_remaining, 0),
    currentPeriodEnd: sub?.current_period_end ?? period?.period_end ?? null,
    hasStripeCustomer: Boolean(customer.data),
    hasSubscription: Boolean(sub),
  };
  return { plans, entitlement };
}
