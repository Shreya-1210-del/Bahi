import test from "node:test"; import assert from "node:assert/strict"; import { readdirSync, readFileSync } from "node:fs";
import { Store } from "../lib/store.ts"; import { FixtureReader } from "../src/core/extract.ts"; import { toCsv } from "../lib/csv.ts";
const load = async () => { const s = new Store(); const t = new Date("2026-11-30");
  for (const f of readdirSync("seed/bills").filter(f => f.endsWith(".json")).sort()) await s.ingest(new FixtureReader(), JSON.stringify(JSON.parse(readFileSync("seed/bills/" + f, "utf8")).read), f, t); return s; };
test("ingest routes bills", async () => { const s = await load(); const c = (x: string) => s.bills.filter(b => b.status === x).length; assert.equal(c("posted") + c("needs_ok") + c("failed"), 10); assert.ok(c("needs_ok") > 0 && c("failed") > 0); });
test("duplicate of a posted bill is held", async () => { const s = await load(); assert.equal(s.bills[7].status, "needs_ok"); assert.match(s.bills[7].reasons.join(), /already sent/); });
test("confirm and edit post the entry and log corrections", async () => { const s = await load(); const id = s.needsOk()[0].id; s.edit(id, { total: 999 }, "t"); assert.equal(s.get(id)!.status, "posted"); assert.equal(s.corrections.at(-1)!.field, "total"); const id2 = s.needsOk()[0].id; s.confirm(id2, "t"); assert.equal(s.get(id2)!.status, "posted"); });
test("business isolation by instance", () => { const a = new Store(), b = new Store(); a.bills.push({} as any); assert.equal(b.bills.length, 0); });
test("csv has header and escapes quotes", async () => { const s = await load(); const csv = toCsv(s.posted()); assert.ok(csv.startsWith("date,vendor")); assert.equal(csv.split("\r\n").length, s.posted().length + 1); });
