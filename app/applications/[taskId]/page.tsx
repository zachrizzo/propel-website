import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ApplicationBadge, ApplicationDate } from "@/components/account/ApplicationViews";
import { PortalHeader } from "@/components/account/PortalHeader";
import { Notice, secondaryButton } from "@/components/account/ui";
import { posting } from "@/lib/applications";
import { safeNext } from "@/lib/supabase/config";
import { dashboardSession } from "../(dashboard)/session";

export const metadata = { title: "Application details", robots: { index: false, follow: false } };

export default async function Detail({ params, searchParams }: {
  params: Promise<{ taskId: string }>; searchParams: Promise<{ from?: string }>;
}) {
  const { taskId } = await params;
  const { supabase, user } = await dashboardSession();
  if (!/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(taskId)) notFound();
  if (!user) redirect("/login?next=/applications/" + taskId);
  const { from } = await searchParams;
  const back = typeof from === "string" && from.startsWith("/applications?") ? safeNext(from, "/applications") : "/applications";
  const { data: job, error } = await supabase.from("applications")
    .select("title,url,status,summary,open,steps,created_at,updated_at").eq("user_id", user.id).eq("id", taskId).maybeSingle();
  if (!job && !error) notFound();
  const link = posting(job?.url);
  const questions = Array.isArray(job?.open) ? job.open.filter((item: unknown) => typeof item === "string") as string[] : [];
  return (
    <main className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-7">
      <PortalHeader current="applications" email={user.email}/>
      <Link href={back} className="my-7 inline-flex text-sm font-semibold text-iris-700">← Applications</Link>
      {error || !job ? <Notice tone="error">Couldn’t load this application. Refresh to try again.</Notice> :
        <article className="portal-card space-y-5 break-words p-6 sm:p-8">
          <ApplicationBadge status={job.status}/>
          <h1 className="text-3xl font-bold tracking-tight text-cream">{job.title || "Untitled application"}</h1>
          <p className="text-sm text-mist">Started <ApplicationDate iso={job.created_at}/> · Updated <ApplicationDate iso={job.updated_at}/> · {job.steps} {job.steps === 1 ? "step" : "steps"}</p>
          {job.summary && <p className="whitespace-pre-wrap leading-relaxed">{job.summary}</p>}
          {questions.length > 0 && <section className="rounded-xl bg-[#fff3dc] p-4 text-[#804802]">
            <h2 className="font-semibold">Open questions</h2>
            <ul className="my-2 list-disc pl-5">{questions.map((question, i) => <li key={i}>{question}</li>)}</ul>
            <p className="text-sm">Open Propel in Chrome to continue.</p>
          </section>}
          {link && <a className={secondaryButton} href={link.href} target="_blank" rel="noreferrer">View job ↗</a>}
        </article>}
    </main>
  );
}
