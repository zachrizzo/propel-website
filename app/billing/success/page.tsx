import type { Metadata } from "next";
import Logo from "@/components/Logo";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Checkout complete",
  description: "Your Propel purchase went through and is on your account.",
  alternates: { canonical: "/billing/success" },
  // A post-checkout landing page has no business in search results.
  robots: { index: false, follow: false },
};

export default function BillingSuccess() {
  return (
    <main className="relative mx-auto max-w-3xl px-5 py-16">
      <a href="/" className="inline-block">
        <Logo />
      </a>

      <p className="mt-12 font-mono text-[12px] uppercase tracking-[0.18em] text-ember-400">
        Checkout complete
      </p>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-cream sm:text-5xl">
        Thanks for your purchase
      </h1>

      <p className="mt-8 text-[15px] leading-relaxed text-mist">
        Your new plan or extra applications reach your Propel account within a few seconds of
        payment. Your receipt is on its way by email.
      </p>

      <section className="mt-9">
        <h2 className="font-display text-xl font-semibold text-cream">Back to applying</h2>
        <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-mist">
          <p>
            Open <a href="/account" className="font-semibold text-iris-700">your account</a> to see your current plan and balance.
          </p>
        </div>
      </section>

      <section className="mt-9">
        <h2 className="font-display text-xl font-semibold text-cream">If you still see your old balance</h2>
        <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-mist">
          <p>
            Purchases usually arrive within a few seconds of payment. Reload your account page to
            pull the change through.
          </p>
        </div>
      </section>

      <section className="mt-9">
        <h2 className="font-display text-xl font-semibold text-cream">Managing your plan</h2>
        <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-mist">
          <p>
            Change or cancel your plan anytime from <strong className="text-cream">your account</strong>.
          </p>
        </div>
      </section>

      <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-3">
        <a
          href="/account"
          className="rounded-lg bg-iris-500 px-5 py-2.5 text-[15px] font-medium text-cream transition-colors hover:bg-iris-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris-300"
        >
          Go to your account
        </a>
        <a
          href={`mailto:${site.email}`}
          className="text-[15px] text-mist underline-offset-4 transition-colors hover:text-cream hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris-300"
        >
          Something look wrong? Email us
        </a>
      </div>
    </main>
  );
}
