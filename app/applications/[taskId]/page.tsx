import { PortalHeader } from "@/components/account/PortalHeader";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ApplicationBadge, ApplicationDate, ApplicationWorkTime } from "@/components/account/ApplicationViews";
import { Notice, secondaryButton } from "@/components/account/ui";
import { getApplication, isApplicationId, readVerificationActivity, type ApplicationDetail, type VerificationActivity } from "@/lib/applications";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Application details",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

const panel = "mt-4 rounded-3xl border border-ink-600 bg-white p-5 sm:p-7";
const panelHeading = "font-display text-lg font-semibold text-cream";
const verificationLabels: Record<VerificationActivity["action"], string> = {
  email_checked: "Checked Gmail for a verification message",
  email_check_failed: "Couldn’t check Gmail",
  verification_code_retrieved: "Retrieved a verification code from Gmail",
  email_code_entered: "Entered the verification code",
  email_link_opened: "Opened a verification link from Gmail",
};

function Answers({ items }: { items: ApplicationDetail["questions"] }) {
  return (
    <dl className="divide-y divide-ink-600">
      {items.map(({ id, label, answer }) => (
        <div key={id} className="py-3">
          <dt className="break-words text-sm font-medium text-cream">{label}</dt>
          <dd className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-mist">
            {answer === null ? "No answer recorded" : answer || "Left blank"}
          </dd>
        </div>
      ))}
    </dl>
  );
}

async function Verification({ supabase, userId, application }: {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  application: ApplicationDetail;
}) {
  const events = await readVerificationActivity(supabase, userId, application.taskId).catch(() => null);
  const activity = [...(events ?? []), ...application.verification].sort((a, b) => a.at - b.at);
  const unique = new Map(activity.map(entry => [entry.action, entry]));
  if (!unique.size && events !== null) return null;

  return (
    <section aria-labelledby="application-verification" className={panel}>
      <h2 id="application-verification" className={panelHeading}>Verification</h2>
      {unique.size ? (
        <ol className="mt-3 divide-y divide-ink-600">
          {[...unique.values()].sort((a, b) => a.at - b.at).map(({ action, at }) => (
            <li key={action} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5 text-sm">
              <span className="text-cream">{verificationLabels[action]}</span>
              <span className="text-xs text-mist"><ApplicationDate value={at} /></span>
            </li>
          ))}
        </ol>
      ) : <p className="mt-2 text-sm text-mist">Verification activity is temporarily unavailable.</p>}
    </section>
  );
}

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
    <main className="relative mx-auto max-w-5xl px-4 pb-16 pt-5 sm:px-6 sm:pt-7">
      <PortalHeader email={user.email} current="applications" />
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
            <section aria-labelledby="application-email" className={panel}>
              <h2 id="application-email" className={panelHeading}>Application email</h2>
              <dl className="mt-4 grid gap-4 text-sm">
                {application.email.to && <div><dt className="text-xs font-semibold text-mist">To</dt><dd className="mt-1 break-all text-cream">{application.email.to}</dd></div>}
                {application.email.subject && <div><dt className="text-xs font-semibold text-mist">Subject</dt><dd className="mt-1 break-words text-cream">{application.email.subject}</dd></div>}
              </dl>
              {application.sentMessage && (
                <div className="mt-4 border-t border-ink-600 pt-4">
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-cream">{application.sentMessage.body}</p>
                  {application.sentMessage.attachments.length > 0 && (
                    <p className="mt-4 break-words text-sm text-mist">Attachments {application.sentMessage.attachments.join(", ")}</p>
                  )}
                </div>
              )}
              {!application.sentMessage && application.email.threadId && (
                <p className="mt-4 text-sm text-mist">Open the original message in Gmail to read the email Propel sent.</p>
              )}
              {application.email.threadId && (
                <a href={`https://mail.google.com/mail/#all/${application.email.threadId}`} target="_blank" rel="noopener noreferrer" className={`mt-6 ${secondaryButton}`}>
                  Open in Gmail ↗
                </a>
              )}
            </section>
          )}

          {(!application.email || application.questions.length > 0 || application.fields.length > 0) && (
            <section aria-labelledby="application-answers" className={panel}>
              <h2 id="application-answers" className={panelHeading}>Questions and answers</h2>
              {!application.hasFormSnapshot && !application.email && (
                <p className="mt-2 text-sm text-mist">
                  {application.fields.length || application.questions.length ? "Only part of this form was saved to your application history."
                    : "The form answers for this application weren’t saved to your history."}
                </p>
              )}
              {application.fields.length > 0 && (
                <div className="mt-3">
                  <h3 className="text-sm font-semibold text-mist">Form answers on the job site</h3>
                  <Answers items={application.fields} />
                </div>
              )}
              {application.questions.length > 0 && (
                <div className="mt-3">
                  <h3 className="text-sm font-semibold text-mist">Questions Propel asked you</h3>
                  <Answers items={application.questions} />
                </div>
              )}
            </section>
          )}

          <Suspense>
            <Verification supabase={supabase} userId={user.id} application={application} />
          </Suspense>
        </>
      )}
    </main>
  );
}
