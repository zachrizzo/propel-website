import type { ReactNode } from "react";
import { ApplicationImpact } from "@/components/account/ApplicationImpact";
import { ApplicationHeader } from "@/components/account/ApplicationViews";
import { dashboardSession } from "./session";

export default async function ApplicationsLayout({ children }: { children: ReactNode }) {
  const { user } = await dashboardSession();
  if (!user) return children;

  return (
    <main className="applications-dashboard relative mx-auto max-w-5xl px-4 pb-16 pt-7 sm:px-6">
      <ApplicationHeader email={user.email} />
      <h1 className="mt-10 font-display text-3xl font-bold tracking-tight text-cream sm:text-4xl">Your applications</h1>
      <ApplicationImpact />
      {children}
    </main>
  );
}
