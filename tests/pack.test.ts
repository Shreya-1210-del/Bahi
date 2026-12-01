import test from "node:test"; import assert from "node:assert/strict"; import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from "node:fs"; import { tmpdir } from "node:os"; import { join } from "node:path"; import { spawnSync } from "node:child_process";
process.env.BAHI_STORAGE_DIR = mkdtempSync(join(tmpdir(), "bahi-")); process.env.BAHI_FILE_KEY = "k1"; process.env.BAHI_URL_SECRET = "s1";
import { put, get, signedUrl, verifyUrl, deleteBusiness } from "../lib/storage.ts"; import { Store } from "../lib/store.ts"; import { FixtureReader } from "../src/core/extract.ts"; import { buildPack } from "../lib/pack.ts";
const py = (code: string, file: string) => spawnSync("python3", ["-c", code, file], { encoding: "utf8" });
test("files are encrypted at rest, round-trip, and tampering is detected", async () => {
  const secret = Buffer.from("PRIVATE BILL TEXT 12400"); const id = await put("biz-a", secret, "image/png");
  const raw = readFileSync(join(process.env.BAHI_STORAGE_DIR!, "biz-a", id + ".enc")); assert.ok(!raw.includes(secret)); assert.equal(Buffer.from((await get("biz-a", id))!.bytes).toString(), secret.toString());
  raw[40] ^= 1; writeFileSync(join(process.env.BAHI_STORAGE_DIR!, "biz-a", id + ".enc"), raw); await assert.rejects(get("biz-a", id));
});
test("business isolation and signed links", async () => {
  const id = await put("biz-a", Buffer.from("x"), "image/png"); assert.equal(await get("biz-b", id), null);
  const now = 1_000_000, u = new URL("http://x" + signedUrl("biz-a", id, 60, now)), sig = u.searchParams.get("sig")!, exp = Number(u.searchParams.get("exp"));
  assert.ok(verifyUrl("biz-a", id, exp, sig, now)); assert.ok(!verifyUrl("biz-b", id, exp, sig, now)); assert.ok(!verifyUrl("biz-a", id, exp, sig, now + 61_000)); assert.ok(!verifyUrl("biz-a", id, exp + 1, sig, now));
});
test("delete removes the files from disk", async () => { await put("biz-del", Buffer.from("x"), "image/png"); await deleteBusiness("biz-del"); assert.ok(!readdirSync(process.env.BAHI_STORAGE_DIR!).includes("biz-del")); });
test("pack: valid ZIP and XLSX, clickable bill links, images included", async () => {
  const s = new Store(), t = new Date("2026-11-30"); const png = Buffer.from("89504e470d0a1a0a", "hex");
  for (const n of ["01", "02", "03"]) { const j = JSON.parse(readFileSync(`seed/bills/bill_${n}.json`, "utf8")); const fid = await put("biz-p", png, "image/png"); await s.ingest(new FixtureReader(), JSON.stringify(j.read), `b${n}`, t, { id: fid, mime: "image/png" }); }
  const p = await buildPack(s, "biz-p", "", "https://bahi.example"); const zp = join(process.env.BAHI_STORAGE_DIR!, "pack.zip"); writeFileSync(zp, p.zip);
  const r = py(`import sys,zipfile,io,openpyxl
z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; n=z.namelist(); print(len(n), sum(x.startswith('bills/') for x in n))
wb=openpyxl.load_workbook(io.BytesIO(z.read('bahi-all.xlsx'))); print(wb.sheetnames); ws=wb['Entries']; print(ws.max_row, ws['A1'].value, ws['L2'].value[:60]); print(wb['Tax summary']['A6'].value)`, zp);
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /^5 3/); assert.match(r.stdout, /Entries.*Vendor totals.*Tax summary/); assert.match(r.stdout, /4 Date =HYPERLINK\("https:\/\/bahi\.example\/api\/files\//); assert.match(r.stdout, /Total/);
});
