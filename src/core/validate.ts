/**
 * Deterministic bill checks — plain code, no AI.
 * Every failure carries a short human-readable reason for the owner (shown in amber).
 */
import type { Check, Extraction } from "./types.ts";

const A = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** State codes used in GSTIN positions 1–2 (01–38, plus 97 / 99 for special). */
export const VALID_STATES = new Set(
  [...Array(38)].map((_, i) => String(i + 1).padStart(2, "0")).concat(["97", "99"])
);

/** Official-style GSTIN check digit over the first 14 characters. */
export function gstinChecksum(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const p = A.indexOf(first14[i]!) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(p / 36) + (p % 36);
  }
  return A[(36 - (sum % 36)) % 36]!;
}

/**
 * Build a structurally valid GSTIN from a 2-digit state code and a 10-char PAN-style body.
 * Used only for tests and synthetic seeds — never for real companies.
 */
export function makeGstin(stateCode: string, pan10: string, entity = "1"): string {
  const state = stateCode.padStart(2, "0");
  const pan = pan10.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10).padEnd(10, "A");
  const body = `${state}${pan}${entity}Z`;
  return body + gstinChecksum(body);
}

export function checkGstin(g: string | null): Check {
  if (!g) return { id: "gstin", ok: true }; // unregistered vendors allowed
  const s = g.trim().toUpperCase();
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(s)) {
    return { id: "gstin", ok: false, reason: "The GST number is not in the right format." };
  }
  if (!VALID_STATES.has(s.slice(0, 2))) {
    return { id: "gstin", ok: false, reason: "The GST number starts with an unknown state code." };
  }
  if (gstinChecksum(s.slice(0, 14)) !== s[14]) {
    return { id: "gstin", ok: false, reason: "The GST number does not pass its check digit." };
  }
  return { id: "gstin", ok: true };
}

/** Taxable + CGST + SGST + IGST must equal total (tolerance in rupees). */
export function checkArithmetic(e: Extraction, tol = 1): Check {
  if (e.total == null || e.taxable == null) {
    return { id: "arithmetic", ok: false, reason: "Taxable amount or total is missing." };
  }
  const sum = e.taxable + e.cgst + e.sgst + e.igst;
  if (Math.abs(sum - e.total) <= tol) return { id: "arithmetic", ok: true };
  return {
    id: "arithmetic",
    ok: false,
    reason: `Amount and taxes add up to ₹${sum.toFixed(2)}, but the total says ₹${e.total.toFixed(2)}.`,
  };
}

/**
 * Intra-state bills use CGST+SGST (roughly equal) with IGST ≈ 0.
 * Inter-state bills use IGST with CGST and SGST ≈ 0.
 * Mixing both is a red flag. Optional buyerState (2-digit) compares to supplier GSTIN state.
 */
export function checkTaxSplit(e: Extraction, buyerState?: string | null, tol = 1): Check {
  const c = e.cgst ?? 0;
  const s = e.sgst ?? 0;
  const i = e.igst ?? 0;
  const hasLocal = c + s > tol;
  const hasIgst = i > tol;

  if (hasLocal && hasIgst) {
    return {
      id: "tax_split",
      ok: false,
      reason: "This bill shows both state GST and inter-state GST. That usually means a reading error.",
    };
  }

  if (hasLocal && Math.abs(c - s) > Math.max(tol, 0.05 * Math.max(c, s, 1))) {
    return {
      id: "tax_split",
      ok: false,
      reason: `CGST (₹${c.toFixed(2)}) and SGST (₹${s.toFixed(2)}) should be about the same on a local bill.`,
    };
  }

  if (buyerState && e.gstin && e.gstin.length >= 2) {
    const supplierState = e.gstin.trim().slice(0, 2);
    const buyer = buyerState.padStart(2, "0");
    if (VALID_STATES.has(supplierState) && VALID_STATES.has(buyer)) {
      const sameState = supplierState === buyer;
      if (sameState && hasIgst && !hasLocal) {
        return {
          id: "tax_split",
          ok: false,
          reason: "Supplier and buyer are in the same state, but the bill only has inter-state GST.",
        };
      }
      if (!sameState && hasLocal && !hasIgst) {
        return {
          id: "tax_split",
          ok: false,
          reason: "Supplier and buyer are in different states, but the bill only has state GST.",
        };
      }
    }
  }

  return { id: "tax_split", ok: true };
}

export function financialYear(ref: Date): { start: string; end: string } {
  const y = ref.getUTCMonth() >= 3 ? ref.getUTCFullYear() : ref.getUTCFullYear() - 1;
  return { start: `${y}-04-01`, end: `${y + 1}-03-31` };
}

export function checkDate(date: string | null, today: Date): Check {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date + "T00:00:00Z"))) {
    return { id: "date", ok: false, hard: true, reason: "The bill date could not be read." };
  }
  const fy = financialYear(today);
  const todayIso = today.toISOString().slice(0, 10);
  if (date > todayIso) {
    return { id: "date", ok: false, reason: "The bill date is in the future." };
  }
  if (date < fy.start || date > fy.end) {
    return {
      id: "date",
      ok: false,
      reason: `The bill date is outside this financial year (${fy.start} to ${fy.end}).`,
    };
  }
  return { id: "date", ok: true };
}

export function checkDuplicate(
  e: Extraction,
  seen: (vendor: string, inv: string) => boolean
): Check {
  if (!e.vendor || !e.invoiceNo) return { id: "duplicate", ok: true };
  return seen(e.vendor.trim().toLowerCase(), e.invoiceNo.trim().toLowerCase())
    ? { id: "duplicate", ok: false, reason: "This looks like a bill you already sent." }
    : { id: "duplicate", ok: true };
}

export function checkAmountRange(total: number | null, min = 1, max = 10_000_000): Check {
  if (total == null) return { id: "amount", ok: false, hard: true, reason: "The total could not be read." };
  if (total >= min && total <= max) return { id: "amount", ok: true };
  return { id: "amount", ok: false, reason: "The amount looks unusually small or large." };
}

export function checkVendor(e: Extraction): Check {
  if (e.vendor && e.vendor.trim()) return { id: "vendor", ok: true };
  return { id: "vendor", ok: false, hard: true, reason: "The vendor name could not be read." };
}

export interface RunChecksOpts {
  today: Date;
  seen: (vendor: string, inv: string) => boolean;
  buyerState?: string | null;
}

/** Run every deterministic check and return them in a stable order. */
export function runChecks(e: Extraction, o: RunChecksOpts): Check[] {
  return [
    checkVendor(e),
    checkGstin(e.gstin),
    checkArithmetic(e),
    checkTaxSplit(e, o.buyerState),
    checkDate(e.date, o.today),
    checkDuplicate(e, o.seen),
    checkAmountRange(e.total),
  ];
}
