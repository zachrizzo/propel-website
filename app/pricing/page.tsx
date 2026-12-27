import type { Metadata } from "next";
import Aurora from "@/components/Aurora";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import Pricing from "@/components/Pricing";
import Reveal from "@/components/Reveal";
import { formatPrice, getCatalog } from "@/lib/plans";
import { site } from "@/lib/site";
import { jsonLd } from "@/lib/json-ld";
import { publicPageMetadata } from "@/lib/seo";

const PATH = "/pricing";
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const catalog = await getCatalog();
  const free = catalog.tiers.find((plan) => plan.kind === "free");
  const paid = catalog.tiers.filter((plan) => plan.kind === "subscription");
  const cheapest = paid[0];
  const description = [
    "Compare Propel plans. Start with a",
    free?.monthlyApplications ? `free plan with ${free.monthlyApplications} applications a month.` : "free plan.",
    cheapest ? `Paid plans from ${formatPrice(cheapest)}/mo.` : "",
    "See what counts toward your monthly limit.",
  ].filter(Boolean).join(" ");
  return publicPageMetadata({ title: "Pricing and monthly application limits", description, path: PATH });
}

export default async function PricingPage() {
  const catalog = await getCatalog();
  const structured = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        "@id": `${site.url}${PATH}#product`,
        name: "Propel account plans",
        description: "Current Propel account plans for Propel Job Agent, live on the Chrome Web Store.",
        brand: { "@type": "Brand", name: site.name },
        image: `${site.url}/propel-logo.png`,
        offers: catalog.tiers.map((plan) => ({
          "@type": "Offer",
          name: plan.name,
          price: (plan.amountCents / 100).toFixed(2),
          priceCurrency: plan.currency.toUpperCase(),
          description: plan.monthlyApplications === null ? "Uncapped applications" : `${plan.monthlyApplications} applications a month`,
          url: `${site.url}${PATH}`,
          availability: "https://schema.org/InStock",
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Propel", item: site.url },
          { "@type": "ListItem", position: 2, name: "Pricing", item: `${site.url}${PATH}` },
        ],
      },
    ],
  };
  return (
    <main className="relative overflow-x-clip">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <Nav />
      <section className="relative px-5 pb-24 pt-36">
        <Aurora />
        <Pricing catalog={catalog} headingLevel="h1" />
      </section>
      <section className="relative px-5 pb-24">
        <div className="mx-auto max-w-3xl">
          <Reveal>
            <h2 className="font-display text-2xl font-semibold text-cream">How billing works</h2>
            <div className="mt-4 space-y-4 text-[15.5px] leading-relaxed text-mist">
              <p>
                Jobs you skip and forms that stop before Propel enters any information don’t use your allowance.
                Once Propel starts filling in a form, it counts even if you decide against sending it.
              </p>
              <p>
                Paid plans renew monthly. You can change or cancel your plan in{" "}
                <a href="/account#plans" className="font-semibold text-iris-700">your account</a>. Stripe handles payments.
              </p>
            </div>
          </Reveal>
        </div>
      </section>
      <Footer />
    </main>
  );
}
