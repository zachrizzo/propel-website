import { listApplications } from "@/lib/applications";
import { createClient } from "@/lib/supabase/server";

const DAYS = 30;
const MINUTES_PER_APPLICATION = 10;
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to view your impact" }, { status: 401, headers });

  const until = Date.now();
  const since = until - DAYS * 86_400_000;
  try {
    const { applications } = await listApplications(supabase, user.id, {
      group: "submitted",
      since,
      matches: (item) => item.submittedAt >= since && item.submittedAt <= until &&
        (item.status === "Submitted" || item.status === "Sent by email"),
    });
    const confirmed = applications.length;
    return Response.json({ days: DAYS, confirmed, minutesPerApplication: MINUTES_PER_APPLICATION, estimatedMinutes: confirmed * MINUTES_PER_APPLICATION }, { headers });
  } catch {
    return Response.json({ error: "Application impact is unavailable" }, { status: 503, headers });
  }
}
