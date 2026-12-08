import Link from "next/link";
import Logo from "@/components/Logo";
import { SignOut } from "@/components/account/AccountActions";
import { formatApplicationDate, type Application } from "@/lib/applications";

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
        <span className="hidden max-w-60 truncate text-sm text-mist sm:block">{email}</span>
        <SignOut />
      </div>
    </header>
  );
}

export function ApplicationBadge({ application }: { application: Application }) {
  return (
    <span className={`inline-flex w-fit rounded-full border px-2.5 py-1 text-xs font-semibold ${badgeColors[application.group]}`}>
      {application.status}
    </span>
  );
}

export function ApplicationDate({ value }: { value: number }) {
  const date = formatApplicationDate(value);
  return date ? <time dateTime={date.iso}>{date.label}</time> : null;
}
