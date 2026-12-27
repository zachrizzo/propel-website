# Propel search and landing page review

Reviewed December 27, 2026. This covers the public website, the Chrome Web Store listing, and the local redesign. It does not measure future rankings, citations, installs, or conversion lift.

## What someone should understand in ten seconds

Propel helps someone who has picked a job get through the application in Chrome. The repeated work includes uploading a resume, copying job history, and answering familiar questions on several pages. The applicant decides which jobs to pursue and can choose to review each application.

[Simplify](https://simplify.jobs/copilot) already markets form filling, application tracking, and automation. [Teal](https://www.tealhq.com/tools/job-tracker) emphasizes organizing the search. “AI autofill” alone gives a visitor little reason to choose Propel. The landing page shows something a job seeker can evaluate immediately. A saved notice period can answer a differently worded availability question. When a form requires a specific date, the user may still need to supply it. The comparison guide scopes browser autofill to [Chrome’s saved contact information](https://support.google.com/chrome/answer/142893).

The free allowance sits beside the install link. A visitor can watch the 39-second demonstration before installing. The page avoids time-saved estimates, success rates, ratings, and placement guarantees without data.

## Match intent to one useful page

| What the visitor wants to know | Page | Proof and next action |
| --- | --- | --- |
| Can an AI assistant fill out my job applications in Chrome? | [Homepage](https://propeljobagent.com/) | Example form, demo, free allowance and install link |
| What does a job application agent do beyond filling my name? | [Comparison](https://propeljobagent.com/job-application-agent) | Five tasks compared, plus questions that deserve manual review |
| How do I auto-apply and still check the form before sending? | [Setup guide](https://propeljobagent.com/how-to-auto-apply-to-jobs) | Submission preferences, application steps and confirmation checks |
| How many applications are free? What counts? | [Pricing](https://propeljobagent.com/pricing) | Catalog-backed tiers, extra applications and counting rules |
| What happens to my resume and answers? | [Privacy](https://propeljobagent.com/privacy) | Data handling, controls and contact information |

These are search intents inferred from product behavior and public results. No keyword volume or ranking estimates were used.

## Search and AI discovery

- [Google’s AI search guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) emphasizes original, useful content and pages eligible for indexing and snippets. The main explanation, example, prices and FAQ are present in the initial HTML. The [plain-text overview](https://propeljobagent.com/llms.txt) is a secondary reference. Google does not require it for AI search.
- [Google’s title guidance](https://developers.google.com/search/docs/appearance/title-link) and [snippet guidance](https://developers.google.com/search/docs/appearance/snippet) informed the distinct titles, descriptions and headings. The sitemap drops the old blanket October date under [Google’s last-modification guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap).
- The homepage identifies the software, organization and official install destination. Pricing uses the public Supabase catalog. The FAQ and how-to data come from the visible copy. [Google’s software app guidance](https://developers.google.com/search/docs/appearance/structured-data/software-app) calls for real review or rating data for that rich result. The store listing had no ratings at review time. No review markup was added.
- The [OpenAI crawler guide](https://developers.openai.com/api/docs/bots), [Anthropic crawler guide](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler) and [Perplexity crawler guide](https://docs.perplexity.ai/docs/resources/perplexity-crawlers) identify the search agents. The public pages allow OAI-SearchBot, Claude-SearchBot, PerplexityBot, Bingbot and Googlebot. Account access still requires authentication. The public sitemap excludes private, callback and campaign routes.
- [Bing’s guidance on AI citations](https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview/) supports organized answers and evidence. The guide uses a comparison table and the FAQ names specific controls and limitations.

## Release differences

The [Chrome Web Store listing](https://chromewebstore.google.com/detail/propel-job-agent/imggbmnonbcnkfmdghfedfadijfjdfkj) described version 2.7.9 with automatic submission enabled by default. The newer extension in the adjacent project defaults to review for new profiles. The site identifies the newer panel as a preview and distinguishes the settings in the guide and FAQ. Confirm the distributed version, installation requirements, usage accounting, privacy disclosures, and dashboard connectivity before publishing. Keep those statements aligned when the extension ships.

## What to measure after publication

1. Check the five canonical pages and sitemap in Google Search Console and Bing Webmaster Tools. Inspect actual indexing and crawler access through the production host. A local user-agent check cannot verify production firewall behavior.
2. Compare two consecutive 28-day windows by page, device and query. Separate searches for Propel by name from general job application searches. Look at impressions, clicks, and click-through rate alongside Web Store acquisition data.
3. Review Bing AI Performance for cited URLs and queries. Check referral traffic from AI platforms separately. An impression, citation, visit and extension install are different events.
4. Use the questions in the table above for a repeatable spot check. Record the product version, date, cited URL, accuracy of the answer, and any stale claims about submission settings or pricing. Do not treat one chat response as a ranking measurement.
