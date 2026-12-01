import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Logo from "@/components/Logo";
import { SignOut } from "@/components/account/AccountActions";
import { Notice, primaryButton } from "@/components/account/ui";
import { listApplications, type Application } from "@/lib/applications";
import { site } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Your applications",
  description: "The job applications Propel has worked on for you.",
  alternates: { canonical: "/applications" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const TONE: Record<Application["tone"], string> = {
  done: "border-emerald-600/30 bg-emerald-500/10 text-emerald-700",
  active: "border-iris-500/25 bg-iris-500/10 text-iris-700",
  attention: "border-amber-500/35 bg-amber-500/10 text-amber-700",
  ended: "border-ink-600 bg-ink-700/60 text-mist",
};

function formatDate(createdAt: number): string {
  if (!createdAt) return "";
  const date = new Date(createdAt);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

function summary(applications: Application[]): string {
  const count = (tone: Application["tone"]) => applications.filter((a) => a.tone === tone).length;
  const parts = [`${applications.length} ${applications.length === 1 ? "application" : "applications"}`];
  if (count("done")) parts.push(`${count("done")} submitted`);
  if (count("active")) parts.push(`${count("active")} in progress`);
  if (count("attention")) parts.push(`${count("attention")} needing your attention`);
  return parts.join(" · ");
}

export default async function ApplicationsPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=/applications");

  let applications: Application[] | null = null;
  try {
    applications = await listApplications();
  } catch {
    applications = null;
  }

  return (
    <main className="relative mx-auto max-w-4xl px-5 pb-20 pt-8">
      <header className="flex items-center justify-between gap-4">
        <a href="/" aria-label="Propel home"><Logo /></a>
        <div className="flex items-center gap-4">
          <a href="/account" className="text-[13.5px] font-medium text-iris-700 underline-offset-4 hover:underline">Account</a>
          <span className="hidden max-w-[180px] truncate text-[13.5px] text-mist sm:block sm:max-w-[240px]">{auth.user.email}</span>
          <SignOut />
        </div>
      </header>

      <p className="mt-14 font-mono text-[12px] uppercase tracking-[0.18em] text-iris-400">Applications</p>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-cream">Your applications</h1>
      <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-mist">
        Every application Propel has worked on for you, synced from the extension. An application counts once
        Propel starts filling in its form.
      </p>

      {applications === null ? (
        <div className="mt-8">
          <Notice tone="error">We couldn&rsquo;t load your applications just now. Refresh the page, or email {site.email} if it keeps happening.</Notice>
        </div>
      ) : applications.length === 0 ? (
        <section className="ring-grad glass mt-8 rounded-3xl p-6 sm:p-8">
          <h2 className="font-display text-xl font-semibold text-cream">No applications yet</h2>
          <p className="mt-2 max-w-xl text-[14.5px] leading-relaxed text-mist">
            When you apply to a job with the Propel extension, the application shows up here with its status.
            Open the extension on a job posting to start your first one.
          </p>
          <div className="mt-6">
            <a href={site.downloads.chrome} className={primaryButton}>Get Propel for Chrome</a>
          </div>
        </section>
      ) : (
        <>
          <p className="mt-5 text-[14px] text-fog">{summary(applications)}</p>
          <section className="ring-grad glass mt-5 overflow-hidden rounded-3xl">
            <ul className="divide-y divide-iris-400/10">
              {applications.map((application) => {
                const date = formatDate(application.createdAt);
                return (
                  <li key={application.taskId} className="flex items-center justify-between gap-4 px-6 py-4 sm:px-8">
                    <div className="min-w-0">
                      {application.url ? (
                        <a
                          href={application.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block truncate font-display text-[16px] font-semibold text-cream underline-offset-4 hover:underline"
                        >
                          {application.role}
                        </a>
                      ) : (
                        <p className="truncate font-display text-[16px] font-semibold text-cream">{application.role}</p>
                      )}
                      <p className="mt-0.5 truncate text-[13.5px] text-mist">
                        {[application.company, date].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold ${TONE[application.tone]}`}>
                      {application.status}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
          <p className="mt-6 text-[13px] text-fog">
            A status changes here as the extension works. Applications that need you continue in the extension,
            in the browser where they started.
          </p>
        </>
      )}
    </main>
  );
}
