import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoginForm from "@/components/account/LoginForm";
import { safeNext } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to Propel to manage your plan and connect the Propel extension.",
  alternates: { canonical: "/login" },
  robots: { index: false, follow: false },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; mode?: string; from?: string }> }) {
  const query = await searchParams;
  const next = safeNext(query.next);
  const { data } = await (await createClient()).auth.getUser();
  const fromExtension = query.from === "extension";
  const mode = query.mode === "signup" || query.mode === "reset" ? query.mode : "signin";
  if (data.user && mode !== "reset") redirect(next);
  return (
    <LoginForm next={next} initialMode={mode} callbackError={query.error ?? null} fromExtension={fromExtension} />
  );
}
