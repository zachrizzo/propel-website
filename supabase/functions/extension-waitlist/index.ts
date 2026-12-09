declare const Deno: { serve(handler: (request: Request) => Response): void };

const siteOrigins = new Set(["https://propeljobagent.com", "https://www.propeljobagent.com"]);

export function retiredSignup(request: Request): Response {
  const origin = request.headers.get("Origin");
  const headers = {
    "Cache-Control": "no-store",
    "Vary": "Origin",
    ...(origin && siteOrigins.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "apikey, content-type",
  };
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  return Response.json({ code: "retired" }, { status: 410, headers });
}

Deno.serve(retiredSignup);
