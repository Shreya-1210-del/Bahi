// In-memory repository, one instance per business. Same method surface a Postgres repo will implement.
import { route } from "../src/core/route.ts";
import { runChecks } from "../src/core/validate.ts";
import type { BillReader, Check, Extraction, Status } from "../src/core/types.ts";

export interface BillRow {
  id: string;
  status: Status;
  ext: Extraction;
  reasons: string[];
  checks: Check[];
  fileName: string;
  createdAt: string;
  file?: { id: string; mime: string };
  rawRead?: Extraction;
  learningApplied?: { field: string; from: string; to: string }[];
}

export interface Correction {
  billId: string;
  field: string;
  oldValue: string;
  newValue: string;
  actor: string;
  at: string;
}

export interface VendorMemory {
  /** OCR / messy name → preferred display name */
  aliases: Map<string, string>;
}

export class Store {
  bills: BillRow[] = [];
  corrections: Correction[] = [];
  vendorMemory: VendorMemory = { aliases: new Map() };
  private n = 0;
  private seen = (v: string, i: string) =>
    this.bills.some(
      (b) =>
        b.status === "posted" &&
        b.ext.vendor?.trim().toLowerCase() === v &&
        b.ext.invoiceNo?.trim().toLowerCase() === i
    );

  /** Apply vendor-level learning from prior corrections before routing. */
  applyLearning(ext: Extraction): { ext: Extraction; applied: { field: string; from: string; to: string }[] } {
    const applied: { field: string; from: string; to: string }[] = [];
    const e = { ...ext, confidence: { ...ext.confidence } };
    if (e.vendor) {
      const key = e.vendor.trim().toLowerCase();
      const preferred = this.vendorMemory.aliases.get(key);
      if (preferred && preferred !== e.vendor) {
        applied.push({ field: "vendor", from: e.vendor, to: preferred });
        e.vendor = preferred;
      }
    }
    return { ext: e, applied };
  }

  async ingest(
    reader: BillReader,
    file: string | Uint8Array,
    fileName: string,
    today = new Date(),
    stored?: { id: string; mime: string }
  ): Promise<BillRow> {
    return this.ingestWith(() => reader.read(file), fileName, today, stored);
  }

  async ingestWith(
    read: () => Promise<Extraction>,
    fileName: string,
    today = new Date(),
    file?: { id: string; mime: string }
  ): Promise<BillRow> {
    let row: BillRow;
    try {
      const raw = await read();
      const { ext, applied } = this.applyLearning(raw);
      const d = route(ext, { today, seen: this.seen });
      row = {
        id: `b${++this.n}`,
        status: d.status,
        ext,
        reasons: d.reasons,
        checks: d.checks,
        fileName,
        createdAt: today.toISOString(),
        file,
        rawRead: raw,
        learningApplied: applied.length ? applied : undefined,
      };
    } catch {
      const empty: Extraction = {
        vendor: null,
        gstin: null,
        invoiceNo: null,
        date: null,
        taxable: null,
        cgst: 0,
        sgst: 0,
        igst: 0,
        total: null,
        category: null,
        confidence: {},
      };
      row = {
        id: `b${++this.n}`,
        status: "failed",
        ext: empty,
        reasons: ["The bill could not be read."],
        checks: runChecks(empty, { today, seen: this.seen }),
        fileName,
        createdAt: today.toISOString(),
        file,
      };
    }
    this.bills.push(row);
    return row;
  }

  get(id: string) {
    return this.bills.find((b) => b.id === id);
  }

  needsOk() {
    return this.bills.filter((b) => b.status === "needs_ok");
  }

  confirm(id: string, actor: string) {
    const b = this.get(id);
    if (b && b.status === "needs_ok") {
      b.status = "posted";
      this.corrections.push({
        billId: id,
        field: "status",
        oldValue: "needs_ok",
        newValue: "posted",
        actor,
        at: new Date().toISOString(),
      });
    }
  }

  edit(id: string, patch: { vendor?: string; total?: number; gstin?: string }, actor: string) {
    const b = this.get(id);
    if (!b) return;
    for (const [f, v] of Object.entries(patch) as [string, unknown][]) {
      if (v == null || v === "") continue;
      if (f === "total" && !(Number(v) > 0)) continue;
      const oldValue = String((b.ext as any)[f] ?? "");
      const newValue = String(v);
      this.corrections.push({
        billId: id,
        field: f,
        oldValue,
        newValue,
        actor,
        at: new Date().toISOString(),
      });
      (b.ext as any)[f] = f === "total" ? Number(v) : v;
      // Vendor-level learning: map old OCR name → corrected name
      if (f === "vendor" && oldValue && newValue && oldValue.toLowerCase() !== newValue.toLowerCase()) {
        this.vendorMemory.aliases.set(oldValue.trim().toLowerCase(), newValue.trim());
      }
    }
    b.status = "posted";
    b.reasons = [];
  }

  posted(month?: string, q?: string) {
    return this.bills.filter(
      (b) =>
        b.status === "posted" &&
        (!month || b.ext.date?.startsWith(month)) &&
        (!q || (b.ext.vendor ?? "").toLowerCase().includes(q.toLowerCase()))
    );
  }

  purge() {
    this.bills = [];
    this.corrections = [];
    this.vendorMemory.aliases.clear();
    this.n = 0;
  }

  summary(month: string) {
    const p = this.posted(month);
    const sum = (d: string) =>
      p.filter((b) => (b.ext.direction ?? "money_out") === d).reduce((x, b) => x + (b.ext.total ?? 0), 0);
    return {
      moneyIn: p.some((b) => b.ext.direction === "money_in") ? sum("money_in") : null,
      moneyOut: sum("money_out"),
    };
  }

  counts() {
    return {
      bills: this.bills.length,
      posted: this.bills.filter((b) => b.status === "posted").length,
      needs_ok: this.bills.filter((b) => b.status === "needs_ok").length,
      failed: this.bills.filter((b) => b.status === "failed").length,
      corrections: this.corrections.length,
      vendorAliases: this.vendorMemory.aliases.size,
    };
  }
}

const g = globalThis as any;
g.__stores ??= new Map<string, Store>();

export const getStore = (businessId: string): Store =>
  g.__stores.get(businessId) ?? g.__stores.set(businessId, new Store()).get(businessId);

export function listBusinessIds(): string[] {
  return [...g.__stores.keys()];
}

export function resetAllStores() {
  for (const s of g.__stores.values()) s.purge();
  g.__stores.clear();
}
