"use client";

import Link, { useLinkStatus } from "next/link";
import { useRouter } from "next/navigation";
import { useTransition, type FormEvent, type ReactNode } from "react";

function PendingLink({ label }: { label: string }) {
  const { pending } = useLinkStatus();
  return (
    <>
      <span aria-hidden="true" className={pending ? "absolute inset-x-2 bottom-0.5 h-0.5 animate-pulse rounded bg-iris-500 motion-reduce:animate-none" : ""} />
      <span role="status" className="sr-only">{pending ? label : ""}</span>
    </>
  );
}

export function ApplicationLink({ href, label, loadingLabel, className, selected, scroll, children }: {
  href: string; label?: string; loadingLabel: string; className: string; selected?: boolean; scroll?: boolean; children: ReactNode;
}) {
  return (
    <Link href={href} prefetch={false} className={`relative ${className}`} aria-label={label}
      aria-current={selected ? "true" : undefined} scroll={scroll}>
      {children}
      <PendingLink label={loadingLabel} />
    </Link>
  );
}

export function ApplicationSearch({ children, buttonClass }: { children: ReactNode; buttonClass: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = new URLSearchParams();
    for (const [name, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim()) query.set(name, value.trim());
    }
    const search = query.toString();
    startTransition(() => router.push(search ? `/applications?${search}` : "/applications", { scroll: false }));
  }
  return (
    <form action="/applications" onSubmit={search} className="mt-6 flex w-full min-w-0 gap-2"
      role="search" aria-label="Search applications" aria-busy={pending}>
      {children}
      <button type="submit" aria-label="Search" disabled={pending} className={`shrink-0 ${buttonClass}`}>{pending ? "Searching…" : "Search"}</button>
      <span role="status" className="sr-only">{pending ? "Searching applications" : ""}</span>
    </form>
  );
}
