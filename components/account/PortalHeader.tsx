import Link from "next/link";
import Logo from "@/components/Logo";
import { SignOut } from "@/components/account/AccountActions";

const tabs = [
  { key: "applications", href: "/applications", label: "Applications", icon: "M5 6h14v14H5zM9 6V4h6v2M5 11h14M10 11v2h4v-2" },
  { key: "answers", href: "/account/saved-answers", label: "Saved answers", icon: "M7 4h10a2 2 0 0 1 2 2v15l-7-4-7 4V6a2 2 0 0 1 2-2Z" },
  { key: "account", href: "/account", label: "Account", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21v-1a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v1" },
] as const;

export function PortalHeader({ email, current }: { email?: string; current: typeof tabs[number]["key"] }) {
  const initial = Array.from(email?.trim() || "P")[0]?.toUpperCase() ?? "P";
  return (
    <header className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 rounded-2xl border border-ink-600 bg-white px-3.5 py-3 shadow-sm md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:px-5">
      <Link href="/" aria-label="Propel home" className="col-start-1 row-start-1 justify-self-start rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-iris-700">
        <Logo size={30} />
      </Link>
      <nav aria-label="Propel workspace" className="col-span-2 row-start-2 grid grid-cols-3 items-center gap-1 rounded-xl bg-ink-700/80 p-1 md:col-span-1 md:col-start-2 md:row-start-1 md:flex">
        {tabs.map(tab => {
          const active = current === tab.key;
          return (
            <Link key={tab.key} href={tab.href} aria-current={active ? "page" : undefined}
              className={`flex min-h-10 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-[12px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-iris-700 min-[420px]:text-sm md:px-3.5 ${active ? "bg-white text-iris-700 shadow-sm" : "text-mist hover:bg-white/75 hover:text-cream"}`}>
              <svg aria-hidden="true" className="hidden h-4 w-4 shrink-0 min-[420px]:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={tab.icon} /></svg>
              {tab.label}
            </Link>
          );
        })}
      </nav>
      <div className="col-start-2 row-start-1 flex min-w-0 items-center justify-end gap-2 md:col-start-3 md:gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#e9f3ff] text-xs font-bold text-iris-700" aria-hidden="true">{initial}</span>
        {email ? <span title={email} className="hidden min-w-0 max-w-36 truncate text-xs font-medium text-mist lg:block">{email}</span> : null}
        <div className="shrink-0 pl-1"><SignOut /></div>
      </div>
    </header>
  );
}
