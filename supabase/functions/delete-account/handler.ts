/** Former self-service endpoint. Old tabs must not delete an account. No data or billing calls are made here. */
export function retiredAccountDeletion(request: Request): Response {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
  };
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  return Response.json({
    error: "self_service_deletion_disabled",
    message: "To request account deletion, contact Propel support from the email address on your account.",
    support: "https://propeljobagent.com/account#account-support",
  }, { status: 410, headers });
}
