// Writes 10 clearly fictional sample bills as fixtures: { kind, truth, read }.
// "read" is an authored stand-in for a model reading, with deliberate flaws.
import { writeFileSync } from "node:fs";
import { gstinChecksum } from "../src/core/validate.ts";
const g = (s: string, pan: string, n: string) => { const f = `${s}${pan}${n}1Z`; return f + gstinChecksum(f); };
const mk = (v: string, gs: string | null, inv: string, date: string, taxable: number, rate: number, cat: string) => {
  const half = Math.round(taxable * rate / 2 * 100) / 100;
  return { vendor: v, gstin: gs, invoiceNo: inv, date, taxable, cgst: half, sgst: half, igst: 0,
    total: Math.round((taxable + half * 2) * 100) / 100, category: cat, confidence: { vendor: .97, gstin: .96, date: .97, total: .98 } };
};
const hi = { vendor: .97, gstin: .96, date: .97, total: .98 };
const B: any[] = [
 ["printed", mk("Gupta Steel (sample)", g("27", "ABCDE1234", "F"), "GS-1001", "2026-11-28", 10508.47, .18, "Raw material"), {}],
 ["printed", mk("Mehta Packaging (sample)", g("24", "PQRST5678", "K"), "MP-220", "2026-11-12", 729.66, .18, "Packaging"), {}],
 ["printed", mk("Sample Hardware Mart", g("07", "LMNOP4321", "A"), "SHM-77", "2026-10-30", 4000, .18, "Stock"), {}],
 ["printed", mk("Demo Textiles", g("33", "UVWXY9876", "B"), "DT-9", "2026-09-05", 25000, .05, "Stock"), {}],
 ["handwritten", mk("Ramesh Stationers (sample)", null, "", "2026-11-20", 3150, 0, "Office"), { confidence: { vendor: .8, gstin: 1, date: .7, total: .75 } }],
 ["blurry", mk("Fictional Paints", g("29", "FGHIJ1111", "C"), "FP-5", "2026-11-02", 1800, .18, "Stock"), { total: 2124.0, confidence: { vendor: .9, gstin: .9, date: .9, total: .5 } }],
 ["printed", mk("Sample Electricals", g("27", "KLMNO2222", "D"), "SE-31", "2026-11-15", 5000, .18, "Repairs"), { gstin: "27KLMNO2222D1Z0" }],
 ["printed", mk("Gupta Steel (sample)", g("27", "ABCDE1234", "F"), "GS-1001", "2026-11-28", 10508.47, .18, "Raw material"), {}],
 ["printed", mk("Demo Transport", g("19", "QRSTU3333", "E"), "DTR-8", "2025-01-10", 900, .05, "Freight"), {}],
 ["blurry", mk("Unreadable", null, "", "", 0, 0, ""), { vendor: null, date: null, total: null, taxable: null, confidence: { vendor: 0, gstin: 0, date: 0, total: 0 } }],
];
B.forEach(([kind, truth, flaw], i) => {
  const read = { ...truth, confidence: hi, ...flaw };
  writeFileSync(`seed/bills/bill_${String(i + 1).padStart(2, "0")}.json`, JSON.stringify({ kind, truth, read }, null, 1));
});
writeFileSync("seed/voice_note_transcript.txt", "Gupta Steel ko 12 hazaar diye\n"); // transcript only; parsing arrives with the speech adapter
console.log("Wrote 10 fixtures + 1 voice transcript");
