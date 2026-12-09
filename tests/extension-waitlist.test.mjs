import assert from "node:assert/strict";
import test from "node:test";

globalThis.Deno = { serve() {} };
const { retiredSignup } = await import("../supabase/functions/extension-waitlist/index.ts");
delete globalThis.Deno;

const url = "https://project.example.invalid/functions/v1/extension-waitlist";

test("the retired endpoint never accepts a new signup", async () => {
  const origin = "https://propeljobagent.com";
  const preflight = retiredSignup(new Request(url, { method: "OPTIONS", headers: { Origin: origin } }));
  assert.equal(preflight.status, 204);
  const result = retiredSignup(new Request(url, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ email: "applicant@example.test", website: "" }),
  }));
  assert.equal(result.status, 410);
  assert.equal(result.headers.get("Access-Control-Allow-Origin"), origin);
  assert.deepEqual(await result.json(), { code: "retired" });
});
