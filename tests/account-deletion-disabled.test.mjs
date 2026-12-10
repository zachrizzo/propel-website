import assert from "node:assert/strict";
import test from "node:test";
import { retiredAccountDeletion } from "../supabase/functions/delete-account/handler.ts";

test("old account deletion requests return support instructions without deleting anything", async () => {
  const response = retiredAccountDeletion(new Request("https://fixture.test/delete-account", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ confirm: "delete my account" }),
  }));
  assert.equal(response.status, 410);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const result = await response.json();
  assert.equal(result.error, "self_service_deletion_disabled");
  assert.equal(result.support, "https://propeljobagent.com/account#account-support");
  assert.equal(retiredAccountDeletion(new Request("https://fixture.test/delete-account", { method: "OPTIONS" })).status, 204);
});
