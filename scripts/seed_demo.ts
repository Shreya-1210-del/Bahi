/**
 * Generate synthetic demo data for Bahi.
 * 3 fictional businesses, ~15 vendors, ~150 bills over 6 months.
 * ~10% deliberate faults. Ground truth stored separately under seed/demo/truth/.
 * No real company names or real GSTINs.
 *
 * Run: node scripts/seed_demo.ts
 */
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { makeGstin } from "../src/core/validate.ts";
import type { Extraction } from "../src/core/types.ts";

const OUT = "seed/demo";
const TODAY = new Date("2026-11-30T12:00:00Z");

const BUSINESSES = [
  { id: "demo-sharma", name: "Sharma Hardware (demo)", state: "27", buyerState: "27" },
  { id: "demo-mehta", name: "Mehta Packaging Co (demo)", state: "24", buyerState: "24" },
  { id: "demo-rao", name: "Rao Textile Agency (demo)", state: "36", buyerState: "36" },
];

const VENDORS = [
  { name: "North Steel Depot", pan: "NSTLD1234A", state: "27", category: "Raw material" },
  { name: "West Paper Mills", pan: "WPMLL5678B", state: "24", category: "Packaging" },
  { name: "South Yarn House", pan: "SYHSE9012C", state: "36", category: "Raw material" },
  { name: "Eastern Bolts", pan: "EBOLT3456D", state: "19", category: "Hardware" },
  { name: "Central Inks Ltd", pan: "CINKS7890E", state: "09", category: "Supplies" },
  { name: "Coastal Boards", pan: "CBOAR2345F", state: "32", category: "Packaging" },
  { name: "Hilltop Dyes", pan: "HDYES6789G", state: "06", category: "Supplies" },
  { name: "Plainfield Tools", pan: "PTOOL0123H", state: "07", category: "Hardware" },
  { name: "Riverbend Cloth", pan: "RCLOT4567J", state: "33", category: "Raw material" },
  { name: "Metro Fasteners", pan: "MFAST8901K", state: "29", category: "Hardware" },
  { name: "Oakleaf Prints", pan: "OPRNT2345L", state: "27", category: "Supplies" },
  { name: "Silverwire Co", pan: "SWIRE6789M", state: "24", category: "Raw material" },
  { name: "Greenfield Bags", pan: "GBAGS0123N", state: "36", category: "Packaging" },
  { name: "Bluepeak Adhesives", pan: "BADHS4567P", state: "09", category: "Supplies" },
  { name: "Stonepath Lumber", pan: "SLUMB8901Q", state: "23", category: "Raw material" },
].map((v) => ({ ...v, gstin: makeGstin(v.state, v.pan) }));

type Fault = "none" | "bad_gstin" | "total_mismatch" | "duplicate" | "wrong_year" | "mixed_tax";

function rnd(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function isoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

function addMonths(base: Date, m: number) {
  const d = new Date(base);
  d.setUTCMonth(d.getUTCMonth() + m);
  return d;
}

function makeBill(
  r: () => number,
  vendor: (typeof VENDORS)[0],
  buyerState: string,
  inv: string,
  date: string,
  fault: Fault
): { truth: Extraction & { fault: Fault }; read: Extraction } {
  const taxable = Math.round((500 + r() * 49000) * 100) / 100;
  const rate = 0.18;
  const sameState = vendor.state === buyerState;
  let cgst = 0,
    sgst = 0,
    igst = 0;
  if (sameState) {
    cgst = Math.round(((taxable * rate) / 2) * 100) / 100;
    sgst = cgst;
  } else {
    igst = Math.round(taxable * rate * 100) / 100;
  }
  let total = Math.round((taxable + cgst + sgst + igst) * 100) / 100;

  const truth: Extraction & { fault: Fault } = {
    vendor: vendor.name,
    gstin: vendor.gstin,
    invoiceNo: inv,
    date,
    taxable,
    cgst,
    sgst,
    igst,
    total,
    category: vendor.category,
    confidence: { vendor: 0.96, gstin: 0.95, date: 0.97, total: 0.98 },
    direction: "money_out",
    fault: "none",
  };

  // Read starts as truth, then faults are injected into the "model output"
  const read: Extraction = { ...truth, confidence: { ...truth.confidence } };
  delete (read as any).fault;

  if (fault === "bad_gstin") {
    read.gstin = vendor.gstin.slice(0, 14) + (vendor.gstin[14] === "0" ? "1" : "0");
    read.confidence.gstin = 0.7;
    truth.fault = fault;
  } else if (fault === "total_mismatch") {
    read.total = Math.round((total + 50 + r() * 200) * 100) / 100;
    read.confidence.total = 0.8;
    truth.fault = fault;
  } else if (fault === "wrong_year") {
    read.date = "2024-06-15";
    read.confidence.date = 0.75;
    truth.fault = fault;
  } else if (fault === "mixed_tax") {
    read.cgst = Math.round(taxable * 0.09 * 100) / 100;
    read.sgst = read.cgst;
    read.igst = Math.round(taxable * 0.18 * 100) / 100;
    read.confidence.total = 0.7;
    truth.fault = fault;
  } else if (fault === "duplicate") {
    truth.fault = fault;
    // duplicate handled by reusing invoice number in generator
  }

  // Messy vendor OCR sometimes
  if (r() < 0.08 && fault === "none") {
    read.vendor = vendor.name.toUpperCase().replace(" ", "  ");
    read.confidence.vendor = 0.82;
  }

  return { truth, read };
}

function main() {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(join(OUT, "truth"), { recursive: true });
  mkdirSync(join(OUT, "reads"), { recursive: true });

  const r = rnd(42);
  const FAULTS: Fault[] = ["bad_gstin", "total_mismatch", "wrong_year", "mixed_tax", "duplicate"];
  let billSeq = 0;
  const manifest: any[] = [];
  const usedInv = new Map<string, string>(); // vendor|inv for intentional dups

  for (const biz of BUSINESSES) {
    const nBills = 48 + Math.floor(r() * 8); // ~50 per business → ~150 total
    for (let i = 0; i < nBills; i++) {
      const vendor = VENDORS[Math.floor(r() * VENDORS.length)]!;
      const monthOffset = -Math.floor(r() * 6); // last 6 months
      const day = 1 + Math.floor(r() * 27);
      const d = addMonths(TODAY, monthOffset);
      d.setUTCDate(day);
      if (d > TODAY) d.setUTCDate(TODAY.getUTCDate() - 1);
      const date = isoDate(d);

      let fault: Fault = "none";
      if (r() < 0.1) fault = FAULTS[Math.floor(r() * FAULTS.length)]!;

      let inv = `D-${biz.state}-${1000 + billSeq}`;
      if (fault === "duplicate") {
        const prev = [...usedInv.entries()].find(([k]) => k.startsWith(vendor.name.toLowerCase()));
        if (prev) inv = prev[1];
        else fault = "total_mismatch"; // no prior inv yet
      }

      const { truth, read } = makeBill(r, vendor, biz.buyerState, inv, date, fault);
      usedInv.set(vendor.name.toLowerCase() + "|" + inv, inv);

      const id = `bill_${String(++billSeq).padStart(4, "0")}`;
      writeFileSync(join(OUT, "truth", `${id}.json`), JSON.stringify({ businessId: biz.id, ...truth }, null, 2));
      writeFileSync(
        join(OUT, "reads", `${id}.json`),
        JSON.stringify({ businessId: biz.id, businessName: biz.name, read, truthFault: truth.fault }, null, 2)
      );
      manifest.push({
        id,
        businessId: biz.id,
        vendor: truth.vendor,
        date: truth.date,
        fault: truth.fault,
        total: truth.total,
      });
    }
  }

  writeFileSync(
    join(OUT, "manifest.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        label: "Demo data · synthetic · not real customer data",
        businesses: BUSINESSES,
        vendors: VENDORS.map((v) => ({ name: v.name, gstin: v.gstin, state: v.state })),
        billCount: manifest.length,
        faultCount: manifest.filter((m) => m.fault !== "none").length,
        faultRate: manifest.filter((m) => m.fault !== "none").length / manifest.length,
        bills: manifest,
      },
      null,
      2
    )
  );

  console.log(
    JSON.stringify(
      {
        label: "Demo data · synthetic",
        businesses: BUSINESSES.length,
        vendors: VENDORS.length,
        bills: manifest.length,
        faults: manifest.filter((m) => m.fault !== "none").length,
        out: OUT,
      },
      null,
      2
    )
  );
}

main();
