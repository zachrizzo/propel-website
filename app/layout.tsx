import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import CampaignAttribution from "@/components/CampaignAttribution";
import SiteAnalytics from "@/components/SiteAnalytics";
import { site } from "@/lib/site";
import "./globals.css";
import { jsonLd } from "@/lib/json-ld";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

const body = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  applicationName: site.name,
  title: {
    default: "Propel Job Agent: AI Job Application Agent for Chrome",
    template: `%s · ${site.productName}`,
  },
  description: site.description,
  keywords: [
    "AI job application agent",
    "job application agent",
    "LinkedIn Easy Apply automation",
    "Indeed application automation",
    "company career site applications",
    "applicant tracking system automation",
    "Workday application automation",
    "multi-step job application automation",
    "auto apply to jobs",
    "job application autofill",
    "browser job application agent",
    "Propel Job Agent",
  ],
  referrer: "origin-when-cross-origin",
  authors: [{ name: "Propel" }],
  creator: "Propel",
  publisher: "Propel",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: site.url,
    title: "Propel Job Agent | Job Applications in Chrome",
    description: site.description,
    siteName: site.name,
    locale: "en_US",
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Propel Job Agent: job applications in Chrome",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Propel Job Agent | Job Applications in Chrome",
    description: site.description,
    images: ["/opengraph-image"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: [
      { url: "/icon-128.png", sizes: "128x128", type: "image/png" },
      { url: "/propel-logo.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icon-128.png",
  },
  category: "technology",
  other: {
    "apple-mobile-web-app-title": site.name,
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

function siteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${site.url}/#website`,
        name: site.productName,
        alternateName: site.name,
        url: site.url,
        description: site.description,
        inLanguage: "en-US",
        publisher: { "@id": `${site.url}/#org` },
      },
      {
        "@type": "Organization",
        "@id": `${site.url}/#org`,
        name: site.name,
        url: site.url,
        logo: `${site.url}/propel-logo.png`,
        description: site.description,
        sameAs: [site.social.github],
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${site.url}/#extension`,
        name: "Propel Job Agent",
        applicationCategory: "BrowserApplication",
        operatingSystem: "Chrome",
        url: site.url,
        downloadUrl: site.downloads.chrome,
        installUrl: site.downloads.chrome,
        description:
          "Propel Job Agent prepares job applications in Chrome from your saved profile and answers, on LinkedIn, Indeed, company career sites and applicant tracking systems. Auto-submit is on by default and can be turned off to review each application yourself.",
        publisher: { "@id": `${site.url}/#org` },
      },
    ],
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body className="grain font-sans antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(siteJsonLd()) }}
        />
        {children}
        <CampaignAttribution />
        <SiteAnalytics />
      </body>
    </html>
  );
}
