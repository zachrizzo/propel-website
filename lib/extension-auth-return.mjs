import { createHash } from "node:crypto";

// The Google code stays in the query for the extension's own PKCE exchange.
// Remove the fragment used by email signup after reading its outcome.
export const extensionAuthReturnScript = `
function finishEmail() {
  const fragment = new URLSearchParams(location.hash.slice(1));
  const params = new URLSearchParams(location.search);
  const expired = fragment.get("error_code") === "otp_expired" || params.get("error_code") === "otp_expired";
  if (fragment.get("type") === "signup" || expired) {
    history.replaceState(null, "", location.pathname + location.search);
    if (expired) document.getElementById("expired").hidden = false;
  }
}
finishEmail();
window.addEventListener("hashchange", finishEmail);
`;

const hash = createHash("sha256").update(extensionAuthReturnScript).digest("base64");
export const extensionAuthReturnCsp = `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`;
