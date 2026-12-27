import { formatPrice, getCatalog } from "@/lib/plans";
import { site } from "@/lib/site";

export const revalidate = 3600;

export async function GET() {
  const catalog = await getCatalog();
  const plans = catalog.tiers
    .map((plan) => `- ${plan.name}: ${plan.kind === "free" ? "free" : `${formatPrice(plan)}/mo`}, ${plan.monthlyApplications} applications a month`)
    .join("\n");
  const body = `# ${site.productName}

> ${site.description}

## How Propel works

You choose the job posting and start Propel in the Chrome side panel. It can
follow multi-page forms, reuse saved answers to differently worded questions,
and ask for missing details. You may need to complete sign-in or verification.

## Monthly plans

${plans}${catalog.extra ? `\n- Extra applications cost ${formatPrice(catalog.extra)} each.` : ""}

An application counts once Propel starts filling in the form.

## Official pages

- [Propel](${site.url}/)
- [Application agent compared with browser autofill](${site.url}/job-application-agent)
- [Setup and submission settings](${site.url}/how-to-auto-apply-to-jobs)
- [Pricing and usage](${site.url}/pricing)
- [Privacy policy](${site.url}/privacy)
- [Chrome Web Store](${site.downloads.chrome})

## Questions about Propel

${site.faq.map(f => `### ${f.q}\n\n${f.a}`).join("\n\n")}
`;

  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}
