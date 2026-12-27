import type { ReactNode } from "react";
import { PortalHeader } from "@/components/account/PortalHeader";
import { dashboardSession } from "./session";

export default async function ApplicationsLayout({ children }: { children: ReactNode }) {
  const { user } = await dashboardSession();
  if (!user) return children;

  return (
    <main className="applications-dashboard relative mx-auto max-w-5xl px-4 pb-16 pt-5 sm:px-6 sm:pt-7">
      <PortalHeader email={user.email} current="applications" />
      <div className="relative mb-5 mt-8 sm:mt-10">
        <img src="/flight.svg" alt="" className="absolute -top-4 right-0 hidden w-72 lg:block"/>
        <h1 className="font-display text-3xl font-bold tracking-tight text-cream sm:text-4xl">Your applications</h1>
        <p className="mt-2 max-w-xl text-sm text-mist">See what Propel submitted, what needs your input, and what happened along the way.</p>
      </div>
      {children}
    </main>
  );
}
