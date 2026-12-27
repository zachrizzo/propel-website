import Nav from "@/components/Nav";
import HeroFlow from "@/components/HeroFlow";
import DemoSection from "@/components/DemoSection";
import Reveal from "@/components/Reveal";
import Footer from "@/components/Footer";
import Pricing from "@/components/Pricing";
import { formatPrice, getCatalog, type Catalog } from "@/lib/plans";
import { site } from "@/lib/site";
import { jsonLd } from "@/lib/json-ld";

// Prices come from the live plan catalog; the page is rebuilt hourly.
export const revalidate = 3600;

const STEPS = [
  {
    title: "Save your answers once",
    body: "Add your resume, contact details, and answers to common questions like when you can start.",
    icon: "M5 4h14v16H5zM9 4V2h6v2M9 10h6M9 14h4",
  },
  {
    title: "Open a job you want",
    body: "Start Propel in the Chrome side panel. It reads each page, fills in your work history, and attaches your resume.",
    icon: "M9 15l6-6M10 6l2-2a5.66 5.66 0 0 1 8 8l-2 2M14 18l-2 2a5.66 5.66 0 0 1-8-8l2-2",
  },
  {
    title: "Check the details",
    body: "Choose review mode before you start. Answer new questions as they come up, then check the form before it goes to the employer.",
    icon: "M21 12a9 9 0 1 1-5-8M8 11l4 4 9-11",
  },
];

function homepageJsonLd(faq: readonly { q: string; a: string }[], catalog: Catalog) {
  const org = { "@id": site.url + "/#org" };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite", "@id": site.url + "/#website", name: site.productName,
        alternateName: site.name, url: site.url, description: site.description, inLanguage: "en-US", publisher: org,
      },
      {
        "@type": "Organization", ...org, name: site.name, url: site.url,
        logo: site.url + "/propel.svg", sameAs: [site.social.github],
      },
      {
        "@type": "SoftwareApplication", "@id": site.url + "/#extension", name: site.productName,
        applicationCategory: "BrowserApplication", operatingSystem: "Chrome", url: site.url,
        installUrl: site.downloads.chrome, sameAs: [site.downloads.chrome],
        image: site.url + "/opengraph-image", description: site.description, publisher: org,
        featureList: STEPS.map(step => step.body),
        offers: catalog.tiers.map(plan => ({
          "@type": "Offer", name: plan.name, url: site.url + "/pricing",
          price: (plan.amountCents / 100).toFixed(2), priceCurrency: plan.currency.toUpperCase(),
        })),
      },
      {
        "@type": "HowTo", "@id": site.url + "/#how", name: "How to fill out a job application with Propel",
        step: STEPS.map((step, index) => ({ "@type": "HowToStep", position: index + 1, name: step.title, text: step.body })),
      },
      {
        "@type": "FAQPage", "@id": site.url + "/#faq",
        mainEntity: faq.map(item => ({
          "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a },
        })),
      },
    ],
  };
}

/** The FAQ, with the pricing answer written from the live catalog. */
function faqWithPricing(catalog: Catalog) {
  const free = catalog.tiers.find((plan) => plan.kind === "free");
  const paid = catalog.tiers.find((plan) => plan.kind === "subscription");
  const answer = [
    free?.monthlyApplications ? `Yes. The Free plan includes ${free.monthlyApplications} applications a month.` : "Yes. Propel has a Free plan.",
    paid ? `Paid plans start at ${formatPrice(paid)} a month for ${paid.monthlyApplications} applications.` : "",
    "An application counts once Propel starts filling in its form.",
  ].filter(Boolean).join(" ");
  return site.faq
    .map((item) => (item.q === "Is Propel free?" ? { q: item.q, a: answer } : item));
}

export default async function Home() {
  const catalog = await getCatalog();
  const faq = faqWithPricing(catalog);
  const allowance = catalog.tiers.find(plan => plan.kind === "free")?.monthlyApplications;
  return (
    <main id="top" className="relative overflow-x-clip">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(homepageJsonLd(faq, catalog)) }}
      />
      <Nav />
      <section id="extension-only" className="sky">
        <div className="site-wrap hero">
          <div className="hero-copy">
            <h1>Apply to jobs.{" "}<br/><em>Skip the retyping.</em></h1>
            <p>Propel is an AI job application assistant for Chrome. It fills out multi-page forms, attaches your resume, and asks when it needs an answer from you.</p>
            <div className="hero-actions">
              <a className="action inline-flex" href={site.downloads.chrome}>
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <circle cx="12" cy="12" r="11" fill="white"/>
                  <path fill="#ea4335" d="M2.47 6.5A11 11 0 0 1 22 7.4H12A4.6 4.6 0 0 0 8 14.3Z"/>
                  <path fill="#fbbc04" d="M22 7.4A11 11 0 0 1 12 23l4-8.7A4.6 4.6 0 0 0 12 7.4Z"/>
                  <path fill="#34a853" d="M12 23A11 11 0 0 1 2.47 6.5L8 14.3a4.6 4.6 0 0 0 8 0Z"/>
                  <circle cx="12" cy="12" r="4.5" fill="#4285f4" stroke="white" strokeWidth="1.3"/>
                </svg>
                Add to Chrome
              </a>
              <a className="action watch inline-flex" href="#walkthrough">
                <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden><path d="M5 4q0-2 2-1l10 6q1.7 1 0 2L7 17q-2 1-2-1z"/></svg>
                Watch demo
              </a>
            </div>
            <small>{allowance ? allowance + " free applications each month" : "Free to start"} · <a href="#pricing" className="underline underline-offset-4">See plans</a></small>
          </div>
          <HeroFlow />
        </div>
      </section>

      <section id="coverage" className="coverage">
        <div className="site-wrap">
          <p>Where you apply</p>
          <span className="linkedin">Linked<b>in</b></span>
          <span className="indeed">indeed</span>
          <span className="workday">workday</span>
          <span className="greenhouse">greenhouse</span>
          <span className="lever"><i/>lever</span>
          <span className="ashby">Ashby</span>
        </div>
      </section>

      <section className="site-wrap how" id="how">
        <h2>How Propel fills out an application</h2>
        <div className="grid gap-4 md:grid-cols-3" id="features">
          {STEPS.map(step => (
            <article key={step.title} className="portal-card p-6 sm:p-7">
              <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="rounded-xl bg-[#eaf3ff] p-2.5 text-iris-700"><path d={step.icon}/></svg>
              <h3 className="mb-2 mt-5 text-xl font-semibold tracking-tight text-cream">{step.title}</h3>
              <p className="text-[15px] leading-relaxed text-mist">{step.body}</p>
            </article>
          ))}
        </div>
        <p className="mt-7 text-center"><a className="font-semibold text-iris-700" href="/how-to-auto-apply-to-jobs">Set up your first application →</a></p>
      </section>
      <section id="difference" className="bg-white px-5 py-16 md:py-24">
        <div className="mx-auto grid max-w-5xl items-center gap-10 md:grid-cols-2 md:gap-20">
          <div>
            <h2 className="text-3xl font-bold leading-tight tracking-tight text-cream sm:text-4xl">One answer, even when the wording changes.</h2>
            <p className="mt-5 leading-relaxed text-mist">One employer asks about your notice period. Another asks how soon you can start. Propel recognizes when your saved answer fits both questions.</p>
            <p className="mt-4 leading-relaxed text-mist">If a form needs an exact date you haven’t provided, Propel can ask you for it in the side panel.</p>
            <a className="mt-6 inline-block font-semibold text-iris-700" href="/job-application-agent">Compare Propel with browser autofill →</a>
          </div>
          <div className="rounded-3xl border border-[#d7eaff] bg-gradient-to-br from-[#e2f1ff] to-[#efedff] p-5 sm:p-8">
            <p className="mb-3 text-sm font-semibold text-iris-700">Example of a saved answer</p>
            <div className="portal-card p-5">
              <p className="font-semibold text-cream">What’s your notice period?</p>
              <p className="mt-2 text-mist">Two weeks after accepting an offer.</p>
            </div>
            <div aria-hidden className="py-1 text-center text-xl text-iris-700">↓</div>
            <div className="portal-card p-5">
              <p className="font-semibold text-cream">How soon could you start?</p>
              <p className="mt-3 rounded-xl border border-ink-600 px-3 py-2 text-mist">Two weeks after accepting an offer.</p>
              <p className="mt-3 text-sm font-semibold text-emerald-700">✓ Filled from your saved answer</p>
            </div>
          </div>
        </div>
      </section>
      <DemoSection />
      <section id="pricing" className="relative bg-white scroll-mt-20 px-5 py-24">
        <Pricing catalog={catalog} />
      </section>

      <section id="faq" className="relative scroll-mt-20 px-5 py-24">
        <div className="mx-auto max-w-3xl">
          <Reveal>
            <h2 className="mt-4 text-center font-display text-4xl font-bold tracking-tight text-cream sm:text-5xl">
              Questions about Propel
            </h2>
          </Reveal>
          <div className="mt-12 space-y-3">
            {faq.map((item) => (
              <details key={item.q} className="ring-grad glass group rounded-xl px-5 py-1 [&[open]]:bg-ink-700/40">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-display text-[17px] font-medium text-cream">
                  <h3>{item.q}</h3>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-iris-500/15 text-iris-300 transition-transform group-open:rotate-45">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </span>
                </summary>
                <p className="pb-5 pr-8 text-[15px] leading-relaxed text-mist">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="download" className="sky py-24 text-center">
        <h2 className="relative mb-7 text-4xl font-bold tracking-tight text-cream">Have a job in mind?</h2>
        <p className="mx-auto mb-6 max-w-lg px-4 text-mist">Open the posting in Chrome and let Propel fill out your first application.</p>
        <a className="action relative inline-flex" href={site.downloads.chrome}>Add Propel to Chrome</a>
      </section>
      <Footer />
    </main>
  );
}
