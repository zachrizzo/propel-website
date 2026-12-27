import { createServer } from "node:http";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// Local-only Supabase stand-in. Reject unknown columns and unscoped user requests.
export async function portalFixture() {
  const id = randomUUID();
  const now = new Date().toISOString();
  const user = { id, email: "jordan@example.test", role: "authenticated", aud: "authenticated", app_metadata: {}, user_metadata: {}, created_at: now };
  const session = { user, token_type: "bearer", access_token: "fixture-access", refresh_token: "fixture-refresh", expires_in: 3600 };
  const tables = {
    profiles: [{ user_id: id, details: { firstName: "Jordan", lastName: "Davis", email: user.email, headline: "Product Designer", country: "United States", address: "Phoenix, AZ" }, ask_first: true, resume_name: "Jordan Davis.pdf", resume_text: "Jordan Davis", updated_at: now }],
    answers: [{ user_id: id, question: "When could you start?", answer: "Two weeks after an offer", updated_at: now }],
    site_accounts: [{ user_id: id, site: "example.test", username: user.email }],
    applications: ["sent","sent","ready","sent","unconfirmed","already","queued","working","stuck","stopped"].map((status,index) => ({
      id: randomUUID(), user_id: id, title: ["Product Designer · Stripe","Senior Product Designer · Figma","Product Designer · Notion","Design Engineer · Linear","Design Lead · Asana","UX Designer · Adobe","UI Designer · Ramp","Design Lead · Mercury","Product Designer · Webflow","Design Engineer · Framer"][index],
      url: "https://jobs.example.test/" + index, status, steps: 8, summary: "Application details saved.",
      open: status === "ready" ? ["Are you available for a phone interview?"] : [],
      created_at: new Date(Date.parse(now)-index*86400000).toISOString(), updated_at: now,
    })),
    plans: ["Free","Starter","Pro","Power","Extra"].map((display_name, i) => ({
      display_name, plan_key: i === 4 ? "extra_attempt" : display_name.toLowerCase(),
      active: true, billing_kind: i === 4 ? "prepaid_credit" : i ? "subscription" : "free",
      description: "", monthly_attempt_cap: [10,150,250,350,null][i], amount_cents: [0,1900,3900,7900,75][i],
      sort_order: i, interval: "month", currency: "usd",
    })),
    stripe_customers: [{ user_id: id }],
    subscriptions: [{ user_id: id, plan_key: "pro", status: "active", cancel_at_period_end: false, current_period_end: "2030-01-01", updated_at: now }],
    billing_period_usage: [{ user_id: id, plan_key: "pro", period_start: "2020-01-01", period_end: "2030-01-01", included_attempts: 250, used_attempts: 34 }],
    extra_credit_purchases: [{ user_id: id, status: "paid", attempts_remaining: 8 }, { user_id: id, status: "pending", attempts_remaining: 12 }],
  };
  const columns = Object.fromEntries(Object.entries(tables).map(([name, rows]) => [name, Object.keys(rows[0])]));
  const files = new Map([[id + "/resume", Buffer.from("Original file")]]);
  const state = { user, tables, files, errors: [], calls: [], failUpload: false };
  const server = createServer(async (req,res) => {
    const url = new URL(req.url,"http://localhost");
    const path = url.pathname;
    const params = url.searchParams;
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", req.headers["access-control-request-headers"] || "*");
    res.setHeader("Access-Control-Allow-Methods", "POST,GET,PATCH,DELETE,PUT,OPTIONS");
    const reply = (value, status=200) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(value));
    };
    try {
      if (req.method === "OPTIONS") return reply({});
      const buffers = [];
      for await (const data of req) buffers.push(data);
      const bytes = Buffer.concat(buffers);
      const body = req.headers["content-type"]?.includes("json") && bytes.length ? JSON.parse(bytes) : {};
      if (path === "/auth/v1/otp") return reply({});
      if (["/auth/v1/token","/auth/v1/verify"].includes(path)) return reply(session);
      if (path !== "/rest/v1/plans") assert.equal(req.headers.authorization, "Bearer " + session.access_token, path);
      if (path === "/auth/v1/user") return reply(user);
      if (path === "/auth/v1/logout") return reply({});
      if (path.startsWith("/functions/v1/")) {
        state.calls.push({ path, body });
        return reply({ error: "billing_catalog_mismatch" }, 400);
      }
      if (path.startsWith("/storage/v1/object/")) {
        if (req.method === "DELETE") {
          for (const key of body.prefixes) files.delete(key);
          return reply([]);
        }
        const key = path.replace(/^\/storage\/v1\/object\/(authenticated\/)?resumes\//, "");
        assert.ok(key.startsWith(id + "/"));
        if (req.method === "GET") {
          if (!files.has(key)) return reply({},404);
          return res.end(files.get(key));
        }
        if (state.failUpload && key.endsWith("/resume")) return reply({ message: "failed" }, 400);
        const data = req.headers["content-type"]?.includes("multipart") ?
          Buffer.from(await (await new Response(bytes,{ headers: req.headers }).formData()).get("").arrayBuffer()) : bytes;
        files.set(key, data);
        return reply({ Key: key });
      }
      const table = path.replace("/rest/v1/","");
      assert.ok(Object.hasOwn(tables,table), path);
      const select = params.get("select")?.split(",") ?? [];
      for (const field of [...select, ...Object.keys(body)]) assert.ok(columns[table].includes(field), table+"."+field);
      if (table !== "plans") assert.equal(req.method === "POST" ? body.user_id : params.get("user_id"), req.method === "POST" ? id : "eq."+id);
      let rows = [...tables[table]];
      for (const [field,filter] of params) {
        if (["order","select","offset","limit"].includes(field)) continue;
        if (field === "or") {
          const term = filter.split("%")[1].toLowerCase();
          rows = rows.filter(r => (r.title + r.url).toLowerCase().includes(term));
          continue;
        }
        assert.ok(columns[table].includes(field), field);
        const op = filter.slice(0, filter.indexOf("."));
        const v = filter.slice(op.length+1);
        rows = rows.filter(r => op === "eq" ? String(r[field]) === v : op === "in" ? v.slice(1,-1).split(",").includes(r[field])
          : op === "lte" ? r[field] <= v : op === "gt" ? r[field] > v : false);
      }
      if (req.method === "POST") {
        if (table === "answers" && rows.some(row => row.question === body.question)) return reply({ code:"23505" },409);
        const row = { updated_at: new Date().toISOString(), ...body };
        tables[table].push(row);
        rows = [row];
      }
      if (req.method === "PATCH") rows.forEach(row => Object.assign(row,body));
      if (req.method === "DELETE") tables[table] = tables[table].filter(row => !rows.includes(row));
      const total = rows.length;
      rows = rows.slice(Number(params.get("offset") || 0)).slice(0,Number(params.get("limit") || 1000));
      res.setHeader("Content-Range","0-" + Math.max(rows.length-1,0) + "/" + total);
      const result = rows.map(row => Object.fromEntries(select.map(field => [field,row[field]])));
      return reply(req.headers.accept?.includes("object") ? result[0] ?? null : result);
    } catch (error) {
      state.errors.push(error.message);
      console.error(path, error.message);
      reply({ message: error.message }, 500);
    }
  });
  await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
  return { ...state, state, origin: "http://127.0.0.1:" + server.address().port, close: () => server.close() };
}
