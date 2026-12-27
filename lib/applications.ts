import type { SupabaseClient } from "@supabase/supabase-js";

export const outcomes = {
  sent: ["Submitted", "success"],
  ready: ["Filled, not sent", "waiting"],
  stuck: ["Could not finish", "waiting"],
  unconfirmed: ["Unconfirmed", "waiting"],
  already: ["Already applied", ""],
  queued: ["Queued", "moving"],
  working: ["Applying", "moving"],
  stopped: ["Stopped", ""],
} as const;

export const groups = {
  submitted: ["sent"],
  attention: ["ready", "stuck", "unconfirmed"],
  active: ["working", "queued"],
  ended: ["already", "stopped"],
  all: [],
} as const;
export type Group = keyof typeof groups;
export const pageSize = 25;

export function posting(url: string) {
  try {
    const link = new URL(url);
    if (["https:", "http:"].includes(link.protocol) && !link.username && !link.password) return link;
  } catch { /* A saved application may have no usable link. */ }
  return null;
}

export function listApplications(db: SupabaseClient, user: string, group: Group, search: string, page: number) {
  let query = db.from("applications").select("id,title,url,status,created_at", { count: "exact" })
    .eq("user_id", user);
  if (group !== "all") query = query.in("status", groups[group]);
  if (search) {
    // Quote the whole filter operand, including commas and parentheses in job titles.
    const term = JSON.stringify("%" + search.replaceAll("*", "%").replace(/[\\%_]/g, "\\$&") + "%");
    query = query.or("title.ilike." + term + ",url.ilike." + term);
  }
  return query.order("created_at", { ascending: false }).order("id")
    .range((page - 1) * pageSize, page * pageSize - 1);
}
