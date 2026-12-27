import type { SupabaseClient } from "@supabase/supabase-js";

export const fields = [
  ["firstName", "First name"], ["lastName", "Last name"], ["headline", "Job title"],
  ["email", "Email"], ["phone", "Phone"], ["address", "Address"], ["country", "Country"],
  ["linkedin", "LinkedIn"], ["website", "Website"],
] as const;

type ProfileChange = { details: Record<string, string>; ask_first: boolean } |
  { resume_name: string | null; resume_text: string | null };

// Update only the edited fields. A new profile may have been created in the extension since the form opened.
export async function writeProfile(db: SupabaseClient, userId: string, revision: string, change: ProfileChange) {
  const values = { ...change, updated_at: new Date().toISOString() };
  const table = db.from("profiles");
  const operation = revision ? table.update(values).eq("user_id", userId).eq("updated_at", revision)
    : table.insert({ user_id: userId, ...values });
  const { data, error } = await operation.select("updated_at").maybeSingle();
  if (error && error.code !== "23505") return { error: "unavailable" as const };
  if (!data) return { error: "changed" as const };
  return { revision: data.updated_at as string };
}
