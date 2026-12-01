import type { Extraction } from "./types.ts";
const S = (v: unknown) => v === null || v === undefined ? null : typeof v === "string" ? v : (() => { throw new Error("bad string"); })();
const N = (v: unknown, nullable: boolean) => { if (v == null) { if (nullable) return null; return 0; } if (typeof v !== "number" || !isFinite(v) || v < 0) throw new Error("bad number"); return v; };
/** Strict validation of a model's JSON reply. Anything off throws, and the bill is marked failed rather than guessed. */
export function parseModelJson(raw: string): Extraction {
  const j = JSON.parse(raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, ""));
  if (typeof j !== "object" || !j) throw new Error("not an object");
  const date = S(j.date); if (date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("bad date");
  const conf: Record<string, number> = {};
  for (const [k, v] of Object.entries(j.confidence ?? {})) { if (typeof v !== "number" || v < 0 || v > 1) throw new Error("bad confidence"); conf[k] = v; }
  const dir = j.direction === "money_in" || j.direction === "money_out" ? j.direction : undefined;
  return { vendor: S(j.vendor), gstin: S(j.gstin), invoiceNo: S(j.invoiceNo), date, taxable: N(j.taxable, true), cgst: N(j.cgst, false) as number, sgst: N(j.sgst, false) as number, igst: N(j.igst, false) as number, total: N(j.total, true), category: S(j.category), confidence: conf, direction: dir };
}
