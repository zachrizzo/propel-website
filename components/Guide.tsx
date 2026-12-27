import Nav from "./Nav";
import Footer from "./Footer";
import { site } from "@/lib/site";
import { jsonLd } from "@/lib/json-ld";

export function Guide({ path, title, intro, steps, howTo = false, children }: {
  path: string; title: string; intro: string; steps: readonly (readonly [string, string])[];
  howTo?: boolean; children?: React.ReactNode;
}) {
  const url = site.url + path;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": howTo ? "HowTo" : "Article", url, name: title, description: intro,
        author: { "@type": "Organization", name: site.name, url: site.url },
        ...(howTo ? {
          step: steps.map(([name, text], index) => ({ "@type": "HowToStep", name, text, position: index + 1 })),
        } : { headline: title, articleSection: steps.map(([heading]) => heading) }),
      },
      {
        "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: site.name, item: site.url },
          { "@type": "ListItem", position: 2, name: title, item: url },
        ],
      },
    ],
  };
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(schema) }}/>
      <Nav/>
      <article className="mx-auto max-w-3xl px-5 pb-20 pt-32 text-mist sm:pt-40">
        <a className="font-semibold text-iris-700" href="/">← Propel</a>
        <h1 className="my-5 text-4xl font-bold leading-tight tracking-tight text-cream sm:text-5xl">{title}</h1>
        <p className="mb-10 text-lg leading-relaxed">{intro}</p>
        {children}
        {steps.map(([name, text], i) => (
          <section key={name} className="my-9">
            <h2 className="mb-2 text-2xl font-semibold tracking-tight text-cream">{howTo && (i + 1) + ". "}{name}</h2>
            <p className="leading-relaxed">{text}</p>
          </section>
        ))}
        <div className="flex flex-wrap items-center gap-6 border-t border-ink-600 pt-8">
          <a href={site.downloads.chrome} className="action inline-flex">Add to Chrome</a>
          <a className="font-semibold text-iris-700" href={howTo ? "/job-application-agent" : "/how-to-auto-apply-to-jobs"}>
            {howTo ? "Compare with browser autofill" : "Set up your first application"} →
          </a>
        </div>
      </article>
      <Footer/>
    </main>
  );
}
