import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ApplicationBadge, ApplicationDate, ApplicationHeader, ApplicationWorkTime } from "@/components/account/ApplicationViews";
import { Notice, secondaryButton } from "@/components/account/ui";
import { getApplication, isApplicationId } from "@/lib/applications";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Application details",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function ApplicationPage({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = await params;
  if (!isApplicationId(taskId)) notFound();
  const path = `/applications/${encodeURIComponent(taskId)}`;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?${new URLSearchParams({ next: path })}`);

  const application = await getApplication(supabase, user.id, taskId).catch(() => undefined);
  if (application === null) notFound();

  return (
    <main className="relative mx-auto max-w-4xl px-4 pb-16 pt-7 sm:px-6">
      <ApplicationHeader email={user.email} />
      <Link href="/applications" className="mt-9 inline-block text-sm font-semibold text-iris-700 underline-offset-4 hover:underline">← Your applications</Link>
      {application === undefined ? (
        <div className="mt-6"><Notice tone="error">We couldn&rsquo;t load this application. <a href={path} className="underline">Try again</a>.</Notice></div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h1 className="break-words font-display text-3xl font-bold tracking-tight text-cream sm:text-4xl">{application.role}</h1>
              {application.company && <p className="mt-2 text-base text-mist">{application.company}</p>}
            </div>
            <ApplicationBadge application={application} />
          </div>

          <section aria-labelledby="application-status" className="mt-6 rounded-3xl border border-ink-600 bg-white p-5 sm:p-7">
            <h2 id="application-status" className="font-display text-lg font-semibold text-cream">Application status</h2>
            <p className="mt-2 text-sm leading-relaxed text-mist">{application.summary}</p>
            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-ink-600 pt-5 sm:grid-cols-3">
              {([
                ["Started", application.createdAt],
                ["Last updated", application.updatedAt],
                ["Submitted", application.submittedAt],
              ] as const).filter(([, value]) => value > 0).map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-semibold text-mist">{label}</dt>
                  <dd className="mt-1 text-sm font-medium text-cream"><ApplicationDate value={value} /></dd>
                </div>
              ))}
              <div>
                <dt className="text-xs font-semibold text-mist">Propel work time</dt>
                <dd className="mt-1 text-sm font-medium text-cream"><ApplicationWorkTime value={application.activeTimeMs} /></dd>
              </div>
            </dl>
            {application.url && (
              <a href={application.url} target="_blank" rel="noopener noreferrer" className={`mt-6 ${secondaryButton}`}>
                Open job posting ↗
              </a>
            )}
          </section>

          {application.email && (
            <section aria-labelledby="application-email" className="mt-4 rounded-3xl border border-ink-600 bg-white p-5 sm:p-7">
              <h2 id="application-email" className="font-display text-lg font-semibold text-cream">Application email</h2>
              <dl className="mt-4 grid gap-4 text-sm">
                {application.email.to && <div><dt className="text-xs font-semibold text-mist">To</dt><dd className="mt-1 break-all text-cream">{application.email.to}</dd></div>}
                {application.email.subject && <div><dt className="text-xs font-semibold text-mist">Subject</dt><dd className="mt-1 break-words text-cream">{application.email.subject}</dd></div>}
              </dl>
              {application.email.threadId && (
                <a href={`https://mail.google.com/mail/#all/${application.email.threadId}`} target="_blank" rel="noopener noreferrer" className={`mt-6 ${secondaryButton}`}>
                  Open in Gmail ↗
                </a>
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}
