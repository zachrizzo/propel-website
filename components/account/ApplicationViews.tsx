import Link from "next/link";
import Logo from "@/components/Logo";
import { SignOut } from "@/components/account/AccountActions";
import { formatApplicationTime } from "@/lib/application-time";
import { formatApplicationDate, type Application } from "@/lib/applications";
import { ActivityDate } from "./ActivityDate";

const badgeColors: Record<Application["group"], string> = {
  submitted: "border-emerald-600/25 bg-emerald-500/10 text-emerald-800",
  active: "border-iris-500/25 bg-iris-500/10 text-iris-700",
  attention: "border-amber-600/25 bg-amber-500/10 text-amber-800",
  ended: "border-ink-600 bg-ink-700/60 text-mist",
};

export function ApplicationHeader({ email }: { email: string | undefined }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <Link href="/" aria-label="Propel home"><Logo /></Link>
      <div className="flex items-center gap-4">
        <Link href="/account" className="text-sm font-medium text-iris-700 underline-offset-4 hover:underline">Account</Link>
        <Link href="/account/saved-answers" className="text-sm font-medium text-iris-700 underline-offset-4 hover:underline">Saved answers</Link>
        <span className="hidden max-w-60 truncate text-sm text-mist sm:block">{email}</span>
        <SignOut />
      </div>
    </header>
  );
}

export function ApplicationBadge({ application }: { application: Application }) {
  const color = application.email ? "border-violet-600/20 bg-violet-500/10 text-violet-800"
    : application.status === "Ready to submit" ? badgeColors.active
    : application.status === "Marked complete" ? badgeColors.submitted
    : badgeColors[application.group];
  return (
    <span className={`inline-flex w-fit rounded-full border px-2.5 py-1 text-xs font-semibold ${color}`}>
      {application.status}
    </span>
  );
}

export function ApplicationDate({ value, activity = false }: { value: number; activity?: boolean }) {
  const date = formatApplicationDate(value);
  if (!date) return null;
  return activity ? <ActivityDate iso={date.iso} label={date.label} /> : <time dateTime={date.iso}>{date.label}</time>;
}

export function ApplicationWorkTime({ value }: { value?: number | null }) {
  return value == null
    ? <span title="Time not recorded" aria-label="Time not recorded">—</span>
    : <span className="tabular-nums">{formatApplicationTime(value)}</span>;
}
