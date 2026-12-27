import { inflateRawSync } from "node:zlib";
import { extractLinks, extractText, getDocumentProxy } from "unpdf";

// Keep Word text and embedded links consistent with the extension's résumé reader.
/** One file inside a zip. */
function unzip(zip: Buffer, wanted: string) {
  const end = zip.lastIndexOf('PK\x05\x06', undefined, 'latin1')
  if (end < 0) throw Error('This Word file could not be opened.')
  let at = zip.readUInt32LE(end + 16)
  for (let left = zip.readUInt16LE(end + 10); left--; ) {
    const [method, size, name, extra, comment, start] = [zip.readUInt16LE(at + 10), zip.readUInt32LE(at + 20), zip.readUInt16LE(at + 28), zip.readUInt16LE(at + 30), zip.readUInt16LE(at + 32), zip.readUInt32LE(at + 42)]
    if (zip.toString('utf8', at + 46, at + 46 + name) === wanted) {
      const data = start + 30 + zip.readUInt16LE(start + 26) + zip.readUInt16LE(start + 28)
      const file = zip.subarray(data, data + size)
      return (method ? inflateRawSync(file, { maxOutputLength: 10 * 1024 * 1024 }) : file).toString('utf8')
    }
    at += 46 + name + extra + comment
  }
  return ''
}
const symbols: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const plain = (xml: string) => xml.replace(/&(\w+);/g, (all, name) => symbols[name] ?? all).replace(/&#(x?)([\da-f]+);/gi, (_, hex, n) => String.fromCodePoint(parseInt(n, hex ? 16 : 10)))

function word(file: Buffer) {
  const text = unzip(file, 'word/document.xml')
    .replace(/<w:(?:tab|br)\b[^>]*>/g, ' ')
    .replace(/<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, '')
  const links = [...unzip(file, 'word/_rels/document.xml.rels').matchAll(/Target="((?:https?|mailto):[^"]+)"/g)].map(([, link]) => link!)
  return { text: plain(text), links: links.map(plain) }
}

async function pdf(file: Buffer) {
  const doc = await getDocumentProxy(new Uint8Array(file));
  try {
    const { text } = await extractText(doc, { mergePages: true });
    const { links } = await extractLinks(doc);
    return { text, links: links.flat() };
  } finally {
    await doc.loadingTask.destroy();
  }
}

export const MAX_RESUME_BYTES = 10 * 1024 * 1024;

export async function resumeText(name: string, file: Buffer) {
  if (!file.length || file.length > MAX_RESUME_BYTES || !name.trim() || name.length > 255 ||
      /[/\\\u0000-\u001f\u007f]/u.test(name)) throw Error("Invalid resume");
  let result;
  if (/\.pdf$/i.test(name) && file.subarray(0, 5).toString() === "%PDF-") result = await pdf(file);
  else if (/\.docx$/i.test(name) && file.subarray(0, 2).toString() === "PK") result = word(file);
  else if (/\.txt$/i.test(name)) result = { text: new TextDecoder("utf-8", { fatal: true }).decode(file), links: [] };
  else throw Error("Unsupported format");
  const { text, links } = result;
  if (!text.trim() || text.includes("\0")) throw Error("Unreadable resume");
  const hidden = [...new Set(links)].filter((link) => !text.includes(link.replace(/^(https?:\/\/|mailto:)(www\.)?/, '').replace(/\/$/, '')))
  return [text.trim(), ...(hidden.length ? ['Links in the résumé:', ...hidden] : [])].join('\n')
}
