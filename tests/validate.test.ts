import test from "node:test";
import assert from "node:assert/strict";
import {
  checkGstin,
  checkArithmetic,
  checkTaxSplit,
  checkDate,
  checkDuplicate,
  checkAmountRange,
  checkVendor,
  gstinChecksum,
  financialYear,
  makeGstin,
  runChecks,
  VALID_STATES,
} from "../src/core/validate.ts";
import { route } from "../src/core/route.ts";
import type { Extraction } from "../src/core/types.ts";

const today = new Date("2026-11-30T12:00:00Z");

function goodGstin(state = "27") {
  return makeGstin(state, "ABCDE1234F");
}

function base(over: Partial<Extraction> = {}): Extraction {
  return {
    vendor: "Sample Traders",
    gstin: goodGstin("27"),
    invoiceNo: "INV-1",
    date: "2026-11-01",
    taxable: 100,
    cgst: 9,
    sgst: 9,
    igst: 0,
    total: 118,
    category: "Stock",
    confidence: { vendor: 1, gstin: 1, date: 1, total: 1 },
    ...over,
  };
}

test("gstinChecksum is stable for a known body", () => {
  const body = "27ABCDE1234F1Z";
  const d = gstinChecksum(body);
  assert.equal(d.length, 1);
  assert.equal(gstinChecksum(body), d);
});

test("makeGstin produces format + checksum + valid state", () => {
  const g = makeGstin("24", "PQRST5678K");
  assert.match(g, /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/);
  assert.ok(checkGstin(g).ok);
  assert.equal(g.slice(0, 2), "24");
});

test("checkGstin: ok, empty allowed, bad format, bad state, bad checksum", () => {
  const g = goodGstin();
  assert.ok(checkGstin(g).ok);
  assert.ok(checkGstin(null).ok);
  assert.ok(checkGstin("").ok);

  const badFormat = checkGstin("27ABC");
  assert.equal(badFormat.ok, false);
  assert.match(badFormat.reason!, /format/i);

  const badState = checkGstin("00" + g.slice(2));
  assert.equal(badState.ok, false);
  assert.match(badState.reason!, /state/i);

  const badSum = g.slice(0, 14) + (g[14] === "0" ? "1" : "0");
  const badCs = checkGstin(badSum);
  assert.equal(badCs.ok, false);
  assert.match(badCs.reason!, /check digit/i);
});

test("VALID_STATES covers 01–38, 97, 99", () => {
  assert.ok(VALID_STATES.has("01"));
  assert.ok(VALID_STATES.has("27"));
  assert.ok(VALID_STATES.has("38"));
  assert.ok(VALID_STATES.has("97"));
  assert.ok(!VALID_STATES.has("00"));
  assert.ok(!VALID_STATES.has("39"));
});

test("checkArithmetic: match, mismatch, missing fields, tolerance", () => {
  assert.ok(checkArithmetic(base()).ok);
  assert.ok(checkArithmetic(base({ total: 118.5 })).ok); // within ₹1

  const bad = checkArithmetic(base({ total: 200 }));
  assert.equal(bad.ok, false);
  assert.match(bad.reason!, /add up/i);

  const missing = checkArithmetic(base({ taxable: null }));
  assert.equal(missing.ok, false);
  assert.match(missing.reason!, /missing/i);
});

test("checkTaxSplit: intra-state ok, inter-state ok, mixed fail, unequal CGST/SGST", () => {
  assert.ok(checkTaxSplit(base()).ok); // 9+9 local
  assert.ok(checkTaxSplit(base({ cgst: 0, sgst: 0, igst: 18, total: 118 })).ok);

  const mixed = checkTaxSplit(base({ cgst: 9, sgst: 9, igst: 18, total: 136 }));
  assert.equal(mixed.ok, false);
  assert.match(mixed.reason!, /both state GST and inter-state/i);

  const unequal = checkTaxSplit(base({ cgst: 9, sgst: 2, igst: 0, total: 111 }));
  assert.equal(unequal.ok, false);
  assert.match(unequal.reason!, /CGST|SGST/i);
});

test("checkTaxSplit with buyer state: same-state vs different-state", () => {
  const local = base({ gstin: goodGstin("27"), cgst: 9, sgst: 9, igst: 0 });
  assert.ok(checkTaxSplit(local, "27").ok);

  const wrongLocal = checkTaxSplit(
    base({ gstin: goodGstin("27"), cgst: 0, sgst: 0, igst: 18, total: 118 }),
    "27"
  );
  assert.equal(wrongLocal.ok, false);
  assert.match(wrongLocal.reason!, /same state/i);

  const inter = base({ gstin: goodGstin("24"), cgst: 0, sgst: 0, igst: 18, total: 118 });
  assert.ok(checkTaxSplit(inter, "27").ok);

  const wrongInter = checkTaxSplit(
    base({ gstin: goodGstin("24"), cgst: 9, sgst: 9, igst: 0 }),
    "27"
  );
  assert.equal(wrongInter.ok, false);
  assert.match(wrongInter.reason!, /different states/i);
});

test("financialYear boundaries", () => {
  assert.deepEqual(financialYear(today), { start: "2026-04-01", end: "2027-03-31" });
  assert.deepEqual(financialYear(new Date("2027-02-01T00:00:00Z")), {
    start: "2026-04-01",
    end: "2027-03-31",
  });
  assert.deepEqual(financialYear(new Date("2026-03-15T00:00:00Z")), {
    start: "2025-04-01",
    end: "2026-03-31",
  });
});

test("checkDate: ok, unreadable hard fail, future, outside FY", () => {
  assert.ok(checkDate("2026-11-01", today).ok);

  const unread = checkDate(null, today);
  assert.equal(unread.ok, false);
  assert.equal(unread.hard, true);

  const future = checkDate("2026-12-15", today);
  assert.equal(future.ok, false);
  assert.match(future.reason!, /future/i);

  const old = checkDate("2026-03-31", today);
  assert.equal(old.ok, false);
  assert.match(old.reason!, /financial year/i);
});

test("checkDuplicate per vendor + invoice", () => {
  assert.ok(checkDuplicate(base(), () => false).ok);
  const dup = checkDuplicate(base(), () => true);
  assert.equal(dup.ok, false);
  assert.match(dup.reason!, /already sent/i);
  assert.ok(checkDuplicate(base({ invoiceNo: null }), () => true).ok);
});

test("checkAmountRange and checkVendor", () => {
  assert.ok(checkAmountRange(500).ok);
  assert.equal(checkAmountRange(0).ok, false);
  assert.equal(checkAmountRange(1e9).ok, false);
  assert.equal(checkAmountRange(null).hard, true);

  assert.ok(checkVendor(base()).ok);
  const v = checkVendor(base({ vendor: null }));
  assert.equal(v.ok, false);
  assert.equal(v.hard, true);
});

test("runChecks returns ordered list with human reasons on failure", () => {
  const checks = runChecks(
    base({ total: 999, date: "2024-01-01", gstin: "27BAD" }),
    { today, seen: () => false }
  );
  assert.ok(checks.length >= 6);
  const failed = checks.filter((c) => !c.ok);
  assert.ok(failed.length >= 2);
  for (const c of failed) {
    assert.ok(c.reason && c.reason.length > 5);
  }
});

test("route: posted / needs_ok / failed never silent", () => {
  const o = { today, seen: () => false };
  assert.equal(route(base(), o).status, "posted");

  const lowConf = route(base({ confidence: { vendor: 1, gstin: 1, date: 1, total: 0.4 } }), o);
  assert.equal(lowConf.status, "needs_ok");
  assert.ok(lowConf.reasons.some((r) => /hard to read/i.test(r)));

  const arith = route(base({ total: 500 }), o);
  assert.equal(arith.status, "needs_ok");
  assert.ok(arith.reasons[0]);

  const hard = route(base({ total: null }), o);
  assert.equal(hard.status, "failed");

  const dup = route(base(), { today, seen: () => true });
  assert.equal(dup.status, "needs_ok");
  assert.match(dup.reasons.join(" "), /already sent/i);
});
