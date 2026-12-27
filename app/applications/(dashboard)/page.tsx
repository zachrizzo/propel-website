import Link from "next/link";
import { redirect } from "next/navigation";
import { ApplicationFilters, ApplicationLink, ApplicationSearch } from "@/components/account/ApplicationNavigation";
import { ApplicationBadge, ApplicationDate } from "@/components/account/ApplicationViews";
import { inputClass, Notice, secondaryButton } from "@/components/account/ui";
import { groups, listApplications, pageSize, posting, type Group } from "@/lib/applications";
import { dashboardSession } from "./session";

export const metadata = { title: "Your applications", robots: { index: false, follow: false } };

const labels: Record<Group, string> = {
  submitted: "Submitted", attention: "Needs you", active: "In progress", ended: "Other outcomes", all: "All",
};

export default async function Applications({ searchParams }: { searchParams: Promise<{ status?: string; page?: string; q?: string }> }) {
  const { supabase, user } = await dashboardSession();
  if (!user) redirect("/login?next=/applications");
  const query = await searchParams;
  const status = typeof query.status === "string" && Object.hasOwn(groups, query.status) ? query.status as Group : "submitted";
  const q = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const page = typeof query.page === "string" && /^[1-9]\d{0,5}$/.test(query.page) ? Number(query.page) : 1;
  function url(group: Group, index = 1) {
    const params = new URLSearchParams({ status: group });
    if (q) params.set("q", q);
    if (index > 1) params.set("page", String(index));
    return "/applications?" + params;
  }
  const { data, error, count } = await listApplications(supabase, user.id, status, q, page);
  const tabs = (Object.keys(labels) as Group[]).map(group => ({ href: url(group), label: labels[group] }));
  return (
    <>
      <ApplicationSearch buttonClass={secondaryButton}>
        <input type="hidden" name="status" value={status} />
        <input type="search" key={q} defaultValue={q} name="q" placeholder="Search by title or website" aria-label="Search by title or website" maxLength={100} className={inputClass + " min-w-0"} />
      </ApplicationSearch>
      <ApplicationFilters tabs={tabs} activeHref={url(status)} />
      <section className="portal-card mt-5 divide-y divide-ink-600 overflow-hidden" data-applications-view>
        {error ? <Notice tone="error">Couldn’t load your applications. Refresh to try again.</Notice> :
          !data.length ? <div className="p-9 text-center">
            <p className="font-semibold text-cream">{q ? "No matching applications" : "No applications in this view"}</p>
            {q || status !== "all" || page !== 1 ? <Link className="mt-2 block text-sm text-iris-700" href="/applications?status=all">View all applications</Link>
              : <p className="mt-2 text-sm text-mist">Start an application in the Propel extension to see it here.</p>}
          </div> :
          data.map(job => <ApplicationLink key={job.id} href={"/applications/" + job.id + "?from=" + encodeURIComponent(url(status, page))}
            loadingLabel="Opening application" className="grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-3 hover:bg-ink sm:grid-cols-[1fr_150px_125px_16px] sm:px-6">
            <span className="min-w-0">
              <strong className="block break-words font-semibold tracking-tight text-cream">{job.title || "Untitled application"}</strong>
              <span className="block truncate text-sm text-mist">{posting(job.url)?.hostname}</span>
              <span className="text-xs text-fog sm:hidden"><ApplicationDate iso={job.created_at}/></span>
            </span>
            <ApplicationBadge status={job.status}/>
            <span className="hidden text-sm text-mist sm:block"><ApplicationDate iso={job.created_at}/></span>
            <span className="hidden text-xl text-fog sm:block" aria-hidden>›</span>
          </ApplicationLink>)}
      </section>
      {count !== null && count > pageSize && <nav className="mt-5 flex items-center justify-center gap-4 text-sm" aria-label="Pages">
        {page > 1 && <Link href={url(status, page-1)} className={secondaryButton}>Previous</Link>}
        {count} applications
        {count > page * pageSize && <Link href={url(status, page+1)} className={secondaryButton}>Next</Link>}
      </nav>}
    </>
  );
}
