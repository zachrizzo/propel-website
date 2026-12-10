import { lastApplicationActivity, listApplications } from "@/lib/applications";
import { createClient } from "@/lib/supabase/server";

const DAYS = 30;
const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in to view your impact" }, { status: 401, headers });

  const until = Date.now();
  const since = until - DAYS * 86_400_000;
  const inPeriod = (value: number) => value >= since && value <= until;
  try {
    const { applications } = await listApplications(supabase, user.id, {
      group: "all",
      since,
      matches: (item) => inPeriod(lastApplicationActivity(item)) || inPeriod(item.submittedAt),
    });
    let confirmed = 0;
    let submittedByYou = 0;
    let activeTimeMs: number | null = null;
    for (const application of applications) {
      if (application.group === "submitted" && inPeriod(application.submittedAt)) {
        if (application.status === "Submitted by you") submittedByYou++;
        else if (application.status === "Submitted" || application.status === "Sent by email") confirmed++;
      }
      if (inPeriod(lastApplicationActivity(application)) && application.activeTimeMs != null) {
        activeTimeMs = (activeTimeMs ?? 0) + application.activeTimeMs;
      }
    }
    return Response.json({ days: DAYS, confirmed, submittedByYou, activeTimeMs }, { headers });
  } catch {
    return Response.json({ error: "Application impact is unavailable" }, { status: 503, headers });
  }
}
