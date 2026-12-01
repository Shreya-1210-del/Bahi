/**
 * Evaluation runner.
 * Synthetic folder: seed/demo/reads (or seed/bills fixtures).
 * Real folder: images + matching .truth.json — real column only when you supply permissioned bills.
 *
 * Usage:
 *   node scripts/eval.ts seed/demo/reads
 *   node scripts/eval.ts /path/to/real-bills
 *
 * Never hardcodes accuracy. Computes from this run.
 */
import { readdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { FixtureReader } from "../src/core/extract.ts";
import { ModelReader } from "../src/adapters/vision.ts";
import { route } from "../src/core/route.ts";
import type { BillReader, Extraction } from "../src/core/types.ts";

type Truth = Partial<Extraction> & { vendor?: string; gstin?: string; invoiceNo?: string; date?: string; total?: number };

const dir = process.argv[2] ?? "seed/demo/reads";
const names = existsSync(dir) ? readdirSync(dir).sort() : [];

const media = names.filter(
  (f) => /\.(jpe?g|png|pdf)$/i.test(f) && existsSync(`${dir}/${f.replace(/\.[^.]+$/, "")}.truth.json`)
);
const isRealMedia = media.length > 0;
const reader: BillReader = isRealMedia && process.env.BAHI_VISION_KEY ? new ModelReader() : new FixtureReader();

type Item = { file: string | Uint8Array; truth: Truth; label: string };

const items: Item[] = isRealMedia
  ? media.map((f) => ({
      file: new Uint8Array(readFileSync(`${dir}/${f}`)),
      truth: JSON.parse(readFileSync(`${dir}/${f.replace(/\.[^.]+$/, "")}.truth.json`, "utf8")),
      label: f,
    }))
  : names
      .filter((f) => f.endsWith(".json"))
      .map((f) => {
        const j = JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
        const truth: Truth = j.truth ?? {
          vendor: j.read?.vendor,
          gstin: j.gstin,
          // For seed/demo/reads: truth is in seed/demo/truth/
        };
        let t = truth;
        const tid = f;
        const truthPath = `seed/demo/truth/${tid}`;
        if (existsSync(truthPath)) t = JSON.parse(readFileSync(truthPath, "utf8"));
        else if (j.read && !j.truth) {
          // prefer sibling truth file
          const alt = `seed/demo/truth/${f}`;
          if (existsSync(alt)) t = JSON.parse(readFileSync(alt, "utf8"));
        }
        return {
          file: JSON.stringify(j.read ?? j),
          truth: t,
          label: f,
        };
      });

const F = ["vendor", "gstin", "invoiceNo", "date", "total"] as const;
const hit: Record<string, number> = Object.fromEntries(F.map((f) => [f, 0]));
const cnt: Record<string, number> = { ...hit };
let posted = 0,
  needs = 0,
  failed = 0,
  wrongPosted = 0,
  errors = 0,
  ms = 0;
const seen = new Set<string>();
const norm = (v: unknown) =>
  v == null || v === "" ? null : typeof v === "string" ? v.trim().toLowerCase() : typeof v === "number" ? Math.round(v * 100) / 100 : v;

for (const it of items) {
  const t0 = performance.now();
  let e: Extraction;
  try {
    e = await reader.read(it.file as any);
  } catch {
    errors++;
    failed++;
    ms += performance.now() - t0;
    for (const k of F) cnt[k]++;
    continue;
  }
  const d = route(e, {
    today: new Date(process.env.EVAL_TODAY ?? "2026-11-30T12:00:00Z"),
    seen: (v, i) => seen.has(v + "|" + i),
  });
  ms += performance.now() - t0;
  if (d.status === "posted" && e.vendor && e.invoiceNo) seen.add(e.vendor.toLowerCase() + "|" + e.invoiceNo.toLowerCase());
  for (const k of F) {
    cnt[k]++;
    const tv = (it.truth as any)[k];
    if (tv != null && norm((e as any)[k]) === norm(tv)) hit[k]++;
    else if (tv == null) cnt[k]--; // no ground truth for field
  }
  if (d.status === "posted") {
    posted++;
    if (it.truth.total != null && norm(e.total) !== norm(it.truth.total)) wrongPosted++;
  } else if (d.status === "needs_ok") needs++;
  else failed++;
}

const n = items.length;
const pct = (a: number, b: number) => (b ? ((100 * a) / b).toFixed(1) + "%" : "—");
const kind = isRealMedia && process.env.BAHI_VISION_KEY ? "real" : "synthetic";

const report = {
  runAt: new Date().toISOString(),
  folder: dir,
  kind,
  label:
    kind === "synthetic"
      ? "Synthetic / fixture run — not real-world accuracy"
      : "Real bills (permissioned) — measured this run",
  reader: reader.name,
  bills: n,
  readErrors: errors,
  fieldAccuracy: Object.fromEntries(
    F.map((k) => [k, { correct: hit[k], n: cnt[k], pct: pct(hit[k], cnt[k]) }])
  ),
  postedWithoutTap: { n: posted, pct: pct(posted, n) },
  needsOk: { n: needs, pct: pct(needs, n) },
  failed: { n: failed, pct: pct(failed, n) },
  wrongTotalPosted: wrongPosted,
  secondsPerBill: n ? ms / n / 1000 : 0,
  note:
    kind === "synthetic"
      ? "Real-bill column stays empty until permissioned bills are uploaded and BAHI_VISION_* is set."
      : "Figures computed from this run only.",
};

console.log("\n=== Bahi evaluation ===");
console.log(`Kind:     ${report.kind} (${report.label})`);
console.log(`Reader:   ${report.reader}`);
console.log(`Bills:    ${n}   Read errors: ${errors}\n`);
console.log("Field".padEnd(14) + "Synthetic accuracy".padEnd(22) + "Real accuracy");
for (const k of F) {
  const syn = kind === "synthetic" ? `${pct(hit[k], cnt[k])} (${hit[k]}/${cnt[k]})` : "—";
  const real = kind === "real" ? `${pct(hit[k], cnt[k])} (${hit[k]}/${cnt[k]})` : "— (no real set)";
  console.log(k.padEnd(14) + syn.padEnd(22) + real);
}
console.log(`\nPosted without a tap  ${pct(posted, n)} (${posted}/${n})`);
console.log(`Needs your OK         ${pct(needs, n)} (${needs}/${n})`);
console.log(`Failed (resend)       ${pct(failed, n)} (${failed}/${n})`);
console.log(`Wrong total posted    ${wrongPosted}`);
console.log(`Seconds per bill      ${report.secondsPerBill.toFixed(kind === "real" ? 2 : 4)}`);
console.log(`\n${report.note}`);

writeFileSync("seed/demo/last_eval.json", JSON.stringify(report, null, 2));
console.log("\nWrote seed/demo/last_eval.json");
