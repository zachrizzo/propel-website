import { createHash } from "node:crypto";

export const DEFAULT_RESUME_RECORD = "setting:default_document";
export const MAX_RESUME_BYTES = 256 * 1024;
const formats: Record<string, { type: string; signature?: string }> = {
  pdf: { type: "application/pdf", signature: "255044462d" },
  docx: { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", signature: "504b" },
  doc: { type: "application/msword", signature: "d0cf11e0a1b11ae1" },
  txt: { type: "text/plain" },
};

export function resumeRecord(name: string, bytes: Buffer) {
  if (!name.trim() || name.length > 255 || /[/\\\u0000-\u001f\u007f]/u.test(name) || !bytes.length || bytes.length > MAX_RESUME_BYTES) return null;
  const extension = name.split(".").at(-1)?.toLowerCase() ?? "";
  const format = Object.hasOwn(formats, extension) ? formats[extension] : undefined;
  if (!format || (format.signature && !bytes.subarray(0, format.signature.length / 2).equals(Buffer.from(format.signature, "hex")))) return null;
  if (format.type === "text/plain") {
    try { if (!new TextDecoder("utf-8", { fatal: true }).decode(bytes).trim() || bytes.includes(0)) return null; }
    catch { return null; }
  }
  // Same identity and object key the Chrome extension calculates for this original.
  const hash = createHash("sha256").update(bytes).digest("hex");
  const artifactId = "resume_" + createHash("sha256").update(name + hash).digest("hex").slice(0, 40);
  return { hash, artifactId, payload: {
    artifactId, name, mediaType: format.type, digest: "sha256:" + hash, origins: ["*"], purpose: "resume", reuseDisabled: false,
    // The extension extracts text in its isolated parser; the server never parses user document contents.
    extraction: { status: "unreadable", sections: [], parserVersion: "portal-pending.v1" },
  } };
}
