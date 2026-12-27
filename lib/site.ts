// Central config for the Propel marketing site.
// Primary/canonical domain. The legacy propel-website-pi.vercel.app alias stays
// live (it's the privacy URL published in the Chrome Web Store listing).
export const siteUrl = "https://propeljobagent.com";

const releaseBase = "https://github.com/zachrizzo/propel-releases/releases/latest/download";

export const releaseDownloads = {
  mac: {
    label: "Mac",
    candidates: [`${releaseBase}/Propel.dmg`, `${releaseBase}/Pilot.dmg`],
    unavailableTitle: "Mac download is temporarily unavailable",
    unavailableMessage:
      "The Mac installer is being refreshed. Please try again shortly or contact us and we will send the latest link.",
  },
  windows: {
    label: "Windows",
    candidates: [`${releaseBase}/Propel-Setup.exe`, `${releaseBase}/Pilot-Setup.exe`],
    unavailableTitle: "Windows download is temporarily unavailable",
    unavailableMessage:
      "The Windows installer is being refreshed. Please try again shortly or contact us and we will send the latest link.",
  },
} as const;

export const site = {
  name: "Propel",
  productName: "Propel Job Agent",
  title: "AI Job Application Assistant for Chrome | Propel",
  description: "Propel fills out multi-step job applications in Chrome, attaches your resume and reuses saved answers. Choose your jobs and review the forms before sending.",
  // The public custom domain is the canonical SEO identity for the site.
  url: siteUrl,
  // Website-owned download routes. They never send users directly to GitHub
  // unless a public installer asset is confirmed to exist.
  downloads: {
    mac: `${siteUrl}/download/mac`,
    windows: `${siteUrl}/download/windows`,
    chrome: "https://chromewebstore.google.com/detail/propel-job-agent/imggbmnonbcnkfmdghfedfadijfjdfkj",
  },
  downloadAvailability: {
    mac: true,
    windows: false,
  },
  social: {
    // Public releases repo (source is private).
    github: "https://github.com/zachrizzo/propel-releases",
  },
  email: "zachcilwa@gmail.com",
  faq: [
    {
      q: "How is Propel different from browser autofill?",
      a: "Chrome can remember your name and address. Propel also reads the employer’s questions, uses your saved answers, attaches your resume, and moves between pages of the application. When it needs more information, it asks you in the side panel.",
    },
    {
      q: "Can I review an application before it’s submitted?",
      a: "Yes. Check the sending setting before starting. In Chrome Web Store version 2.7.9, turn off Auto-submit in Settings to review and submit the form yourself. In the new panel preview, Review before sending starts on for new profiles. You can ask for changes and review the updated draft.",
    },
    {
      q: "Which job sites can I use with Propel?",
      a: "Start from a job on LinkedIn, Indeed, or an employer’s careers page. The application might open in a separate hiring system such as Workday or Greenhouse. Forms vary, and some sign-ins, verification checks, or fields need your help.",
    },
    {
      q: "Can I apply to several jobs at once?",
      a: "The new side panel preview accepts up to 50 job links at a time, one per line. You choose the openings. The limit is per batch, and your monthly plan is separate. If you don’t see Job links, start from an individual posting in Chrome.",
    },
    {
      q: "What happens if Propel can’t confirm a submission?",
      a: "In the new dashboard, Unconfirmed means the employer’s response was unclear. Check the employer’s site or your email before you try again. Already applied means the employer reported a previous application. Neither counts as a new submission in your history.",
    },
    {
      q: "What information does Propel use?",
      a: "Propel uses your resume, profile, saved answers, and the job application page. Relevant content may go to AI providers to help fill the form. You can edit your profile and remove saved answers in your account.",
    },
    {
      q: "Is Propel free?",
      a: "Propel has a free plan. Paid plans give you more applications each month.",
    },
  ],
} as const;
