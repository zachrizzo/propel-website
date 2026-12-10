import Aurora from "@/components/Aurora";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import Reveal from "@/components/Reveal";
import { site } from "@/lib/site";
import { jsonLd } from "@/lib/json-ld";
import { publicPageMetadata } from "@/lib/seo";

const PATH = "/how-to-auto-apply-to-jobs";

export const metadata = publicPageMetadata({
  title: "How to Auto-Apply to Jobs on Any Website",
  description: "Learn how to use Propel Job Agent in Chrome: add the extension, save your profile, choose a resume and, if you like, review each application before submission.",
  path: PATH,
  article: true,
});

const SECTIONS = [
  {
    h: "What “auto-apply” actually means",
    p: [
      "Auto-applying means letting a tool complete the repetitive parts of an application: contact details, work history, links, resume uploads, and familiar screening questions, all from information you have already provided. The goal is to remove repeated typing while you still choose the role, and can review what will be submitted by turning off auto-submit.",
    ],
  },
  {
    h: "1. Save your application profile",
    p: [
      "Sign in to your Propel account and save your contact details, work history, links, and preferred answers. Choose the resume file you want to attach to an application.",
    ],
  },
  {
    h: "2. Connect the application in Chrome",
    p: [
      "Add Propel Job Agent from the Chrome Web Store and sign in with your Propel account. The extension adds a side panel to Chrome; open it on the job you want to apply to.",
    ],
  },
  {
    h: "3. Open a role you want to apply for",
    p: [
      "Start from LinkedIn, Indeed, a company career site or an applicant tracking system and open the actual application. Propel works in your Chrome tab and aims to work on every website where you apply. Some sites and flows are still rough, and we are improving them; when Propel can't finish a flow, it hands the page back to you.",
    ],
  },
  {
    h: "4. Let Propel handle the repeat work",
    p: [
      "Propel reads the live form, fills your saved details, attaches requested materials, reuses saved answers when they match, and moves through the steps of the form. It also keeps a record of the application so you do not have to rebuild your own tracker.",
    ],
  },
  {
    h: "5. Auto-submit, or review first",
    p: [
      "Auto-submit is on by default: once the form is filled, Propel presses the final submit. To check the employer, role, selected resume, contact details, and screening answers before anything is sent, turn auto-submit off in Settings and submit each application yourself. If a required answer is unknown, or email or login verification, 2FA or CAPTCHA, or an unsupported control appears, take over in the browser and continue when the page is ready.",
    ],
  },
];

const howToJsonLd = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  "@id": `${site.url}${PATH}#howto`,
  name: "How to auto-apply to jobs on LinkedIn, Indeed, career sites and applicant tracking systems with Propel",
  description:
    "Save your profile once, then let Propel fill applications on the sites where you apply, or turn off auto-submit to review each application first.",
  url: `${site.url}${PATH}`,
  step: SECTIONS.slice(1).map((section, index) => ({
    "@type": "HowToStep",
    position: index + 1,
    name: section.h.replace(/^\d+\.\s*/, ""),
    text: section.p.join(" "),
  })),
};

export default function Guide() {
  return (
    <main className="relative">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(howToJsonLd) }}
      />
      <Nav />
      <article className="relative px-5 pb-24 pt-32 sm:pt-36">
        <Aurora />
        <div className="mx-auto max-w-3xl">
          <Reveal immediate>
            <p className="font-mono text-[11px] uppercase tracking-widest text-ember-400">Guide</p>
          </Reveal>
          <Reveal delay={0.06} immediate>
            <h1 className="mt-4 font-display text-4xl font-extrabold leading-tight tracking-tight text-cream sm:text-5xl balance">
              How to auto-apply to <span className="text-gradient">jobs anywhere you apply</span>
            </h1>
          </Reveal>
          <Reveal delay={0.12} immediate>
            <p className="mt-5 text-lg leading-relaxed text-mist">
              Save your profile once, and Propel fills applications in your Chrome tab on LinkedIn, Indeed, company career sites and applicant tracking systems. Choose whether Propel submits or you review and submit each one.
            </p>
          </Reveal>

          <div className="mt-12 space-y-10">
            {SECTIONS.map((s, i) => (
              <Reveal key={s.h} delay={i * 0.04}>
                <section>
                  <h2 className="font-display text-2xl font-bold tracking-tight text-cream">{s.h}</h2>
                  {s.p.map((para, j) => (
                    <p key={j} className="mt-3 text-[15px] leading-relaxed text-mist">
                      {para}
                    </p>
                  ))}
                </section>
              </Reveal>
            ))}
          </div>

          <Reveal>
            <div className="ring-grad glass mt-14 rounded-2xl px-7 py-9 text-center">
              <h2 className="font-display text-2xl font-bold text-cream">Make the next application easier</h2>
              <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-mist">
                Propel Job Agent is live on the Chrome Web Store. Save your profile, and turn off auto-submit if you want to review each application before it is submitted.
              </p>
              <p className="mt-6 text-[14px] text-fog">
                <a href={site.downloads.chrome} className="text-iris-300 underline-offset-4 hover:underline">
                  Add Propel Job Agent to Chrome
                </a>
                , or read what to expect from a{" "}
                <a href="/job-application-agent" className="text-iris-300 underline-offset-4 hover:underline">
                  job application agent
                </a>
                .
              </p>
            </div>
          </Reveal>
        </div>
      </article>
      <Footer />
    </main>
  );
}
