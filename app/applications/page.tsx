import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ApplicationImpact } from "@/components/account/ApplicationImpact";
import { ApplicationLink, ApplicationSearch } from "@/components/account/ApplicationNavigation";
import { ApplicationBadge, ApplicationDate, ApplicationHeader } from "@/components/account/ApplicationViews";
import { inputClass, Notice, primaryButton, secondaryButton } from "@/components/account/ui";
import { lastApplicationActivity, listApplications, type Application, type ApplicationGroup } from "@/lib/applications";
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
const statuses = { all: "All", attention: "Needs you", active: "In progress", submitted: "Submitted", ended: "Other outcomes" };

function getFilters(query: SearchParams): Filters {
  return {
    status: typeof query.status === "string" && Object.hasOwn(statuses, query.status) ? query.status as Filters["status"] : "all",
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

function ApplicationFilters({ filters }: { filters: Filters }) {
  const clean = { ...filters, page: 1 };
  const segments: Array<{ label: string; status: Filters["status"]; channel: Filters["channel"] }> = [
    { label: "All", status: "all", channel: "all" },
    { label: "Needs you", status: "attention", channel: "all" },
    { label: "Submitted", status: "submitted", channel: "all" },
    { label: "Email", status: "all", channel: "email" },
  ];
  if (filters.status === "active" || filters.status === "ended") {
    segments.push({ label: statuses[filters.status], status: filters.status, channel: "all" });
  }

  return (
    <>
      <ApplicationSearch buttonClass={secondaryButton}>
        {filters.channel === "email" && <input type="hidden" name="channel" value="email" />}
        {filters.status !== "all" && <input type="hidden" name="status" value={filters.status} />}
        <label htmlFor="application-search" className="sr-only">Search by job or company</label>
        <div className="relative min-w-0 flex-1">
          <svg className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-fog" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
          <input key={filters.q} id="application-search" name="q" type="search" defaultValue={filters.q} placeholder="Search by job or company" maxLength={100} className={`${inputClass} bg-white pl-10`} />
        </div>
      </ApplicationSearch>

      <nav aria-label="Filter applications" className="mt-4 flex w-fit max-w-full flex-wrap overflow-hidden rounded-xl border border-ink-600 bg-white text-sm font-semibold">
        {segments.map(({ label, status, channel }) => {
          const active = filters.channel === "email" ? channel === "email" : channel === "all" && status === filters.status;
          return (
            <ApplicationLink
              key={label}
              href={historyUrl({ ...clean, status, channel })}
              selected={active}
              scroll={false}
              label={label}
              loadingLabel="Loading applications"
              className={`border-r border-ink-600 px-3.5 py-2.5 last:border-r-0 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-iris-700 sm:px-5 ${active ? "bg-iris-500/15 text-iris-700" : "text-mist hover:bg-ink-700"}`}
            >
              {label}
            </ApplicationLink>
          );
        })}
      </nav>
    </>
  );
}

function Dashboard({ applications, filters, complete }: { applications: Application[]; filters: Filters; complete: boolean }) {
  const pageCount = Math.max(1, Math.ceil(applications.length / PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);
  const start = (page - 1) * PAGE_SIZE;
  const visible = applications.slice(start, start + PAGE_SIZE);
  const rowGrid = "sm:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(6.5rem,.65fr)_1rem]";

  return (
    <>
      <section aria-label="Application history" className="mt-5 overflow-hidden rounded-2xl border border-ink-600 bg-white">
        {visible.length ? (
          <>
            <div aria-hidden="true" className={`hidden gap-x-4 border-b border-ink-600 bg-ink-700/70 px-5 py-3 text-sm font-semibold text-mist sm:grid ${rowGrid}`}>
              <span>Application</span><span>Status</span><span>Last activity ↓</span>
            </div>
            <ul className="divide-y divide-ink-600">
              {visible.map((application) => (
                <li key={application.taskId}>
                  <ApplicationLink
                    href={`/applications/${encodeURIComponent(application.taskId)}`}
                    loadingLabel="Opening application details"
                    className={`grid grid-cols-[minmax(0,1fr)_auto_1rem] items-center gap-x-3 gap-y-2 px-4 py-3.5 transition hover:bg-ink-700/50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-iris-700 sm:gap-x-4 sm:px-5 ${rowGrid}`}
                  >
                    <div className="col-span-2 min-w-0 sm:col-span-1">
                      <p className="break-words font-display text-base font-semibold text-cream">{application.role}</p>
                      {application.company && <p className="mt-0.5 break-words text-sm text-mist">{application.company}</p>}
                    </div>
                    <div className="col-start-1 row-start-2 min-w-0 sm:col-start-auto sm:row-start-auto">
                      <ApplicationBadge application={application} />
                    </div>
                    <div className="col-start-2 row-start-2 text-sm text-mist sm:col-start-auto sm:row-start-auto">
                      <span className="sr-only">Last activity </span><ApplicationDate value={lastApplicationActivity(application)} activity />
                    </div>
                    <span aria-hidden="true" className="col-start-3 row-start-1 row-span-2 text-center text-lg text-iris-700 sm:col-start-auto sm:row-span-1 sm:row-start-auto">›</span>
                  </ApplicationLink>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <div className="px-5 py-10 text-center">
            <h2 className="font-display text-lg font-semibold text-cream">
              {filters.channel === "email" && !filters.q && filters.status === "all" ? "No emailed applications yet" : "No matching applications"}
            </h2>
            <Link href="/applications" prefetch={false} className="mt-2 inline-block text-sm font-semibold text-iris-700 underline underline-offset-4">Show all applications</Link>
          </div>
        )}
      </section>
      {applications.length > 0 && (
        <nav aria-label="Application pages" className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1 text-sm">
          <span className="text-mist">{start + 1}–{start + visible.length}{complete ? ` of ${applications.length}` : ""}</span>
          <div className="flex gap-3">
            {page > 1 && <ApplicationLink href={historyUrl({ ...filters, page: page - 1 })} label="Previous" loadingLabel="Loading previous page" className={secondaryButton}>Previous</ApplicationLink>}
            {page < pageCount && <ApplicationLink href={historyUrl({ ...filters, page: page + 1 })} label="Next" loadingLabel="Loading next page" className={primaryButton}>Next</ApplicationLink>}
          </div>
        </nav>
      )}
    </>
  );
}

async function ApplicationHistory({ supabase, userId, filters }: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  filters: Filters;
}) {
  const query = filters.q.toLowerCase();
  const unfiltered = !query && filters.status === "all" && filters.channel === "all";
  let history: Awaited<ReturnType<typeof listApplications>> | null = null;
  try {
    history = await listApplications(supabase, userId, {
      through: filters.page * PAGE_SIZE + 1,
      group: filters.status,
      matches: (application) =>
        (filters.channel === "all" || Boolean(application.email)) &&
        (filters.status === "all" || filters.status === application.group) &&
        (!query || `${application.role} ${application.company} ${application.url} ${application.email?.to ?? ""}`.toLowerCase().includes(query)),
    });
  } catch {
    // Keep a service error separate from an empty history.
  }

  if (history === null) {
    return <div className="mt-6"><Notice tone="error">We couldn&rsquo;t load your applications. <a href={historyUrl(filters)} className="underline">Try again</a>.</Notice></div>;
  }
  if (!history.hasHistory || (unfiltered && history.applications.length === 0)) {
    return (
        <section className="mt-7 rounded-3xl border border-ink-600 bg-white p-6 sm:p-8">
          <h2 className="font-display text-xl font-semibold text-cream">No applications yet</h2>
          <p className="mt-2 text-sm leading-relaxed text-mist">Open Propel in Chrome on a job posting to start an application.</p>
          <a href={site.downloads.chrome} className={`mt-5 ${primaryButton}`}>Get Propel for Chrome</a>
        </section>
    );
  }
  return (
    <>
      {unfiltered && filters.page === 1 && <ApplicationImpact />}
      <Dashboard {...history} filters={filters} />
    </>
  );
}

export default async function ApplicationsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const filters = getFilters(await searchParams);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?${new URLSearchParams({ next: historyUrl(filters) })}`);

  return (
    <main className="relative mx-auto max-w-5xl px-4 pb-16 pt-7 sm:px-6">
      <ApplicationHeader email={user.email} />
      <h1 className="mt-10 font-display text-3xl font-bold tracking-tight text-cream sm:text-4xl">Your applications</h1>
      <ApplicationFilters filters={filters} />
      <Suspense key={historyUrl(filters)} fallback={
        <div className="mt-5 overflow-hidden rounded-2xl border border-ink-600 bg-white" aria-busy="true">
          <p className="border-b border-ink-600 px-4 py-3 text-sm text-mist sm:px-5" role="status">Loading applications…</p>
          <div aria-hidden="true" className="divide-y divide-ink-600">
            {[0, 1, 2].map(row => <div key={row} className="flex h-[3.625rem] items-center justify-between gap-4 px-4 sm:px-5">
              <span className="h-3 w-2/5 animate-pulse rounded bg-ink-600 motion-reduce:animate-none" />
              <span className="h-3 w-1/6 animate-pulse rounded bg-ink-600 motion-reduce:animate-none" />
            </div>)}
          </div>
        </div>
      }>
        <ApplicationHistory supabase={supabase} userId={user.id} filters={filters} />
      </Suspense>
    </main>
  );
}
