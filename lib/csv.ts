import type { BillRow } from "./store.ts";
const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
export const COLS = ["date", "vendor", "gstin", "invoice_no", "taxable", "cgst", "sgst", "igst", "total", "category", "direction", "source_file", "bill_link"];
export function toCsv(rows: BillRow[], link: (b: BillRow) => string = () => ""): string {
  return [COLS.join(","), ...rows.map(b => [b.ext.date, b.ext.vendor, b.ext.gstin, b.ext.invoiceNo, b.ext.taxable, b.ext.cgst, b.ext.sgst, b.ext.igst, b.ext.total, b.ext.category, b.ext.direction ?? "money_out", b.fileName, link(b)].map(q).join(","))].join("\r\n");
}
