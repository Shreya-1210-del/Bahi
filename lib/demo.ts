/**
 * Demo data loader. Labelled synthetic only — never presented as real traction.
 * BAHI_DEMO=1 loads the large seed (3 businesses). Falls back to 10 seed/bills fixtures.
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { Store, getStore, resetAllStores } from "./store.ts";
import { FixtureReader } from "../src/core/extract.ts";
import { put } from "./storage.ts";

const loaded = new Set<string>();

export function isDemoMode() {
  return process.env.BAHI_DEMO === "1";
}

export async function ensureDemo(businessId: string) {
  if (!isDemoMode() || loaded.has(businessId)) return;
  loaded.add(businessId);

  const demoDir = "seed/demo/reads";
  if (existsSync(demoDir)) {
    const files = readdirSync(demoDir).filter((f) => f.endsWith(".json")).sort();
    // Map login business to one of the three demo businesses by hash
    const demoBiz =
      businessId.includes("sharma") || businessId.endsWith("0") || businessId.endsWith("1") || businessId.endsWith("2")
        ? "demo-sharma"
        : businessId.endsWith("3") || businessId.endsWith("4") || businessId.endsWith("5")
          ? "demo-mehta"
          : businessId.endsWith("6") || businessId.endsWith("7") || businessId.endsWith("8")
            ? "demo-rao"
            : "demo-sharma";

    const s = getStore(businessId);
    const reader = new FixtureReader();
    for (const f of files) {
      const j = JSON.parse(readFileSync(join(demoDir, f), "utf8"));
      if (j.businessId !== demoBiz) continue;
      const today = new Date(j.read.date ? j.read.date + "T12:00:00Z" : "2026-11-30T12:00:00Z");
      // Prefer existing sample PNG if any for visual demos
      let file: { id: string; mime: string } | undefined;
      const pngCandidates = ["seed/bills/bill_01.png", "seed/bills/bill_02.png", "seed/bills/bill_03.png"];
      const png = pngCandidates[Math.floor(Math.abs(hash(f)) % pngCandidates.length)]!;
      if (existsSync(png)) {
        file = { id: await put(businessId, readFileSync(png), "image/png"), mime: "image/png" };
      }
      await s.ingest(reader, JSON.stringify(j.read), f, today, file);
    }
    return;
  }

  // Fallback: original 10 fixtures
  const s: Store = getStore(businessId);
  for (const f of readdirSync("seed/bills").filter((x) => x.endsWith(".json")).sort()) {
    const png = "seed/bills/" + f.replace(".json", ".png");
    const file = existsSync(png)
      ? { id: await put(businessId, readFileSync(png), "image/png"), mime: "image/png" }
      : undefined;
    await s.ingest(
      new FixtureReader(),
      JSON.stringify(JSON.parse(readFileSync("seed/bills/" + f, "utf8")).read),
      f.replace(".json", ".png"),
      new Date("2026-11-30"),
      file
    );
  }
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

export function clearDemoFlag() {
  loaded.clear();
}

export async function resetDemo(businessId: string) {
  getStore(businessId).purge();
  loaded.delete(businessId);
  await ensureDemo(businessId);
}

export function resetEverything() {
  resetAllStores();
  loaded.clear();
}
