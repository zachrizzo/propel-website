import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApplicationBadge, ApplicationDate, ApplicationHeader } from "@/components/account/ApplicationViews";
import { inputClass, Notice, primaryButton, secondaryButton } from "@/components/account/ui";
import { listApplications, type Application, type ApplicationGroup } from "@/lib/applications";
import { site } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Your applications",
  description: "Your Propel application history and status.",
  alternates: { canonical: "/applications" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

type Filters = { status: ApplicationGroup | "all"; channel: "all" | "email"; q: string; page: number };
type SearchParams = Record<string, string | string[] | undefined>;
const PAGE_SIZE = 25;
const statuses: { value: Filters["status"]; label: string }[] = [
  { value: "all", label: "All applications" },
  { value: "attention", label: "Needs you" },
  { value: "active", label: "In progress" },
  { value: "submitted", label: "Submitted" },
  { value: "ended", label: "Other outcomes" },
];

function getFilters(query: SearchParams): Filters {
  return {
    status: statuses.find(({ value }) => value === query.status)?.value ?? "all",
    channel: query.channel === "email" ? "email" : "all",
    q: typeof query.q === "string" ? query.q.trim().slice(0, 100) : "",
    page: typeof query.page === "string" && /^[1-9]\d{0,5}$/.test(query.page) ? Number(query.page) : 1,
  };
}

function historyUrl({ status, channel, q, page }: Filters): string {
  const query = new URLSearchParams();
  if (channel === "email") query.set("channel", channel);
  if (status !== "all") query.set("status", status);
  if (q) query.set("q", q);
  if (page > 1) query.set("page", String(page));
  const search = query.toString();
  return search ? `/applications?${search}` : "/applications";
}

function Dashboard({ applications, filters }: { applications: Application[]; filters: Filters }) {
  const query = filters.q.toLowerCase();
  const matches = applications.filter((application) =>
    (filters.channel === "all" || application.email) &&
    (!query || `${application.role} ${application.company} ${application.url} ${application.email?.to ?? ""}`.toLowerCase().includes(query)),
  );
  const counts = { all: matches.length, attention: 0, active: 0, submitted: 0, ended: 0 };
  for (const application of matches) counts[application.group]++;
  const filtered = filters.status === "all" ? matches : matches.filter((application) => application.group === filters.status);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const start = (page - 1) * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  const clean = { ...filters, page: 1 };

  return (
    <>
      <nav aria-label="Filter by status" className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-3">
        {statuses.map(({ value, label }) => {
          const active = value === filters.status;
          return (
            <Link
              key={value}
              href={historyUrl({ ...clean, status: value })}
              aria-current={active ? "true" : undefined}
              className={`rounded-2xl border p-3.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-iris-700 sm:p-4 ${active ? "border-iris-500/45 bg-iris-500/10" : "border-ink-600 bg-white hover:border-iris-500/40"}`}
            >
              <span className="block text-xs font-semibold text-mist">{label}</span>
              <span className="mt-1 block font-display text-2xl font-bold tabular-nums text-cream">{counts[value]}</span>
            </Link>
          );
        })}
      </nav>

      <section aria-label="Application history" className="mt-6 overflow-hidden rounded-3xl border border-ink-600 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink-600 px-4 py-4 sm:px-6">
          <nav aria-label="Filter by submission method" className="flex items-center gap-2 text-sm font-semibold">
            {([["all", "All methods"], ["email", "Email only"]] as const).map(([channel, label]) => (
              <Link
                key={channel}
                href={historyUrl({ ...clean, channel, status: "all" })}
                aria-current={filters.channel === channel ? "true" : undefined}
                className={`rounded-full px-3 py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-iris-700 ${filters.channel === channel ? "bg-iris-500/10 text-iris-700" : "text-mist hover:bg-ink-700"}`}
              >
                {label}
              </Link>
            ))}
          </nav>
          <form action="/applications" className="flex w-full min-w-0 gap-2 sm:w-auto" role="search" aria-label="Search applications">
            {filters.channel === "email" && <input type="hidden" name="channel" value="email" />}
            {filters.status !== "all" && <input type="hidden" name="status" value={filters.status} />}
            <label htmlFor="application-search" className="sr-only">Search by job title or company</label>
            <input key={filters.q} id="application-search" name="q" type="search" defaultValue={filters.q} placeholder="Job title or company" maxLength={100} className={`${inputClass} min-w-0 sm:w-52`} />
            <button type="submit" className={`shrink-0 ${secondaryButton}`}>Search</button>
          </form>
        </div>
        {visible.length ? (
          <ul className="divide-y divide-ink-600">
            {visible.map((application) => (
              <li key={application.taskId}>
                <Link
                  href={`/applications/${encodeURIComponent(application.taskId)}`}
                  prefetch={false}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-4 transition hover:bg-ink-700/50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-iris-700 sm:px-6"
                >
                  <div className="min-w-0">
                    <p className="break-words font-display text-base font-semibold text-cream">{application.role}</p>
                    <p className="mt-0.5 break-words text-sm text-mist">
                      {application.company}
                      {application.company && application.createdAt ? " · " : ""}
                      <ApplicationDate value={application.createdAt} />
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <ApplicationBadge application={application} />
                    <span aria-hidden="true" className="hidden text-lg text-iris-700 sm:inline">›</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="px-5 py-10 text-center">
            <h2 className="font-display text-lg font-semibold text-cream">
              {filters.channel === "email" && !filters.q && filters.status === "all" ? "No emailed applications yet" : "No matching applications"}
            </h2>
            <Link href="/applications" className="mt-2 inline-block text-sm font-semibold text-iris-700 underline underline-offset-4">Show all applications</Link>
          </div>
        )}
        {pageCount > 1 && (
          <nav aria-label="Application pages" className="flex flex-wrap items-center justify-between gap-3 border-t border-ink-600 px-4 py-4 text-sm sm:px-6">
            <span className="text-mist">{start + 1}–{start + visible.length} of {filtered.length}</span>
            <div className="flex gap-3">
              {page > 1 && <Link href={historyUrl({ ...filters, page: page - 1 })} className={secondaryButton}>Previous</Link>}
              {page < pageCount && <Link href={historyUrl({ ...filters, page: page + 1 })} className={secondaryButton}>Next</Link>}
            </div>
          </nav>
        )}
      </section>
    </>
  );
}

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const filters = getFilters(await searchParams);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?${new URLSearchParams({ next: historyUrl(filters) })}`);

  let applications: Application[] | null = null;
  try {
    applications = await listApplications(supabase, user.id);
  } catch {
    // Keep a service error separate from an empty history.
  }

  return (
    <main className="relative mx-auto max-w-5xl px-4 pb-16 pt-7 sm:px-6">
      <ApplicationHeader email={user.email} />
      <h1 className="mt-10 font-display text-3xl font-bold tracking-tight text-cream sm:text-4xl">Your applications</h1>
      {applications === null ? (
        <div className="mt-6"><Notice tone="error">We couldn&rsquo;t load your applications. <a href={historyUrl(filters)} className="underline">Try again</a>.</Notice></div>
      ) : applications.length === 0 ? (
        <section className="mt-7 rounded-3xl border border-ink-600 bg-white p-6 sm:p-8">
          <h2 className="font-display text-xl font-semibold text-cream">No applications yet</h2>
          <p className="mt-2 text-sm leading-relaxed text-mist">Open Propel in Chrome on a job posting to start an application.</p>
          <a href={site.downloads.chrome} className={`mt-5 ${primaryButton}`}>Get Propel for Chrome</a>
        </section>
      ) : <Dashboard applications={applications} filters={filters} />}
    </main>
  );
}
