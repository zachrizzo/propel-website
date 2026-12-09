import { NextResponse } from "next/server";
import { extensionAuthReturnScript } from "@/lib/extension-auth-return.mjs";

export function GET() {
  return new NextResponse(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Return to Propel</title>
<style>
  body{margin:0;padding:24px;min-height:100svh;box-sizing:border-box;display:grid;place-items:center;background:#f7f9fb;color:#0e1622;font:16px/1.55 system-ui,sans-serif}
  main{max-width:420px;width:100%;box-sizing:border-box;padding:24px;border:1px solid #d5e2ef;border-radius:18px;background:#fff}
  img{display:block;margin-bottom:14px}
  h1{margin:0;font-size:1.5rem;line-height:1.25}
  p{margin:12px 0 0}
  #expired{color:#8c1c27}
  a{color:#14518f}
</style>
<main>
  <img src="/propel-logo.png" alt="" width="36" height="36">
  <h1>Return to the Propel side panel</h1>
  <p>Open the Propel extension in Chrome to finish signing in. If you just confirmed your email, select <strong>I’ve confirmed my email</strong> in the panel.</p>
  <p id="expired" role="alert" hidden>This email link may have expired. Request a new one in the side panel.</p>
  <p><a href="/login">Sign in on the Propel website</a></p>
</main>
<script>${extensionAuthReturnScript}</script>
</html>`, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
