import type { BillRow, Store } from "./store.ts"; import { toCsv } from "./csv.ts"; import { get, signedUrl } from "./storage.ts"; import { makeXlsx, type Cell } from "../src/xlsx.ts"; import { makeZip, type ZipEntry } from "../src/zip.ts"; import { makeTallyXml } from "../src/tally.ts";
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf", "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a" };
const slug = (s: string | null) => (s ?? "bill").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "bill";
const r2 = (n: number) => Math.round(n * 100) / 100;
const LINK_TTL = Number(process.env.BAHI_PACK_LINK_DAYS ?? 90) * 86400;
/** One ZIP: Excel (entries, vendor totals, tax summary), CSV, original bills, and optional Tally XML. Every row links to its bill. */
export async function buildPack(store: Store, businessId: string, month: string, origin = ""): Promise<{ name: string; zip: Uint8Array; count: number }> {
  const rows = store.posted(month || undefined).sort((a, b) => (a.ext.date ?? "").localeCompare(b.ext.date ?? ""));
  const link = (b: BillRow) => b.file ? origin + signedUrl(businessId, b.file.id, LINK_TTL) : "";
  const images: ZipEntry[] = [];
  for (const b of rows) if (b.file) { const f = await get(businessId, b.file.id); if (f) images.push({ name: `bills/${b.ext.date}_${slug(b.ext.vendor)}_${b.file.id.slice(0, 8)}.${EXT[f.mime] ?? "bin"}`, data: f.bytes }); }
  const e = (b: BillRow) => b.ext;
  const entries: Cell[][] = [["Date", "Vendor", "GSTIN", "Invoice no", "Taxable", "CGST", "SGST", "IGST", "Total", "Category", "Direction", "Original bill"],
    ...rows.map(b => [e(b).date, e(b).vendor, e(b).gstin, e(b).invoiceNo, e(b).taxable, e(b).cgst, e(b).sgst, e(b).igst, e(b).total, e(b).category, e(b).direction ?? "money_out", link(b) ? { link: link(b), text: "Open bill" } : null])];
  const by = new Map<string, { gstin: string; n: number; tx: number; tax: number; tot: number }>();
  for (const b of rows) { const k = e(b).vendor ?? "Unknown", v = by.get(k) ?? { gstin: e(b).gstin ?? "", n: 0, tx: 0, tax: 0, tot: 0 }; v.n++; v.tx += e(b).taxable ?? 0; v.tax += e(b).cgst + e(b).sgst + e(b).igst; v.tot += e(b).total ?? 0; by.set(k, v); }
  const vendors: Cell[][] = [["Vendor", "GSTIN", "Bills", "Taxable", "Tax", "Total"], ...[...by].map(([k, v]) => [k, v.gstin, v.n, r2(v.tx), r2(v.tax), r2(v.tot)] as Cell[])];
  const sum = (f: (b: BillRow) => number) => r2(rows.reduce((s, b) => s + f(b), 0));
  const tax: Cell[][] = [["Item", "Amount"], ["Taxable value", sum(b => e(b).taxable ?? 0)], ["CGST", sum(b => e(b).cgst)], ["SGST", sum(b => e(b).sgst)], ["IGST", sum(b => e(b).igst)], ["Total", sum(b => e(b).total ?? 0)], [null, null], ["Prepared from the owner’s bills for review by their accountant. This is not a GST return.", null]];
  const xlsx = makeXlsx([{ name: "Entries", rows: entries, widths: [12, 28, 18, 14, 12, 10, 10, 10, 12, 16, 12, 14] }, { name: "Vendor totals", rows: vendors, widths: [28, 18, 8, 12, 12, 12] }, { name: "Tax summary", rows: tax, widths: [28, 14] }]);
  const base = `bahi-${month || "all"}`;
  const entriesZip: ZipEntry[] = [
    { name: base + ".xlsx", data: xlsx },
    { name: base + ".csv", data: new TextEncoder().encode("\uFEFF" + toCsv(rows, link)) },
    ...images,
  ];
  if (process.env.BAHI_TALLY === "1") {
    entriesZip.push({ name: base + "-tally.xml", data: new TextEncoder().encode(makeTallyXml(rows)) });
  }
  return { name: base + ".zip", count: rows.length, zip: makeZip(entriesZip) };
}
