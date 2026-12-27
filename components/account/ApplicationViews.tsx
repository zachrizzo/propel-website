import { outcomes } from "@/lib/applications";

export function ApplicationBadge({ status }: { status: string }) {
  const [label, tone] = Object.hasOwn(outcomes, status) ? outcomes[status as keyof typeof outcomes] : ["Unknown", ""];
  return <span className={"status " + tone}>{label}</span>;
}

export function ApplicationDate({ iso }: { iso: string }) {
  return <time dateTime={iso}>{new Date(iso).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" })}</time>;
}
