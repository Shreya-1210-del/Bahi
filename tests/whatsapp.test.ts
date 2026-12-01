import test from "node:test"; import assert from "node:assert/strict"; import { createHmac } from "node:crypto"; import { readFileSync } from "node:fs";
import { processWebhook } from "../src/whatsapp/webhook.ts"; import { queue } from "../src/queue.ts"; import { getStore } from "../lib/store.ts";
import { FixtureReader } from "../src/core/extract.ts"; import { parseFix } from "../src/whatsapp/parse.ts"; import { parseModelJson } from "../src/core/schema.ts"; import { weeklySummary } from "../src/whatsapp/messages.ts";
const SECRET = "shh"; const sign = (r: string) => "sha256=" + createHmac("sha256", SECRET).update(r).digest("hex");
const bill = (n: string) => readFileSync(`seed/bills/bill_${n}.json`, "utf8");
const sent: any[] = []; let media: Buffer = Buffer.from(""); let mime = "image/jpeg"; let transcript = ""; let seq = 0;
const reader = new FixtureReader(); reader.readText = async () => ({ vendor: "Gupta Steel", gstin: null, invoiceNo: null, date: "2026-11-29", taxable: 12000, cgst: 0, sgst: 0, igst: 0, total: 12000, category: null, confidence: { vendor: .7, date: .9, total: .7 }, direction: "money_out" });
const deps = { reader, now: () => new Date("2026-11-30"), stt: { transcribe: async () => transcript },
  wa: { sendText: async (to: string, text: string) => { sent.push({ to, text }); }, sendButtons: async (to: string, text: string, buttons: any) => { sent.push({ to, text, buttons }); }, downloadMedia: async () => ({ bytes: new Uint8Array(media), mime }) } };
const hook = async (from: string, msg: object, id = `wamid.${++seq}${"0".repeat(8)}`) => {
  const raw = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ id, from, ...msg }] } }] }] });
  const r = processWebhook(raw, sign(raw), SECRET, deps); await queue.drain(); return r.status;
};
const text = (b: string) => ({ type: "text", text: { body: b } }), btn = (id: string) => ({ type: "interactive", interactive: { button_reply: { id } } });
const img = (n: string) => { media = Buffer.from(JSON.stringify(JSON.parse(bill(n)).read)); mime = "image/jpeg"; return { type: "image", image: { id: "m1", mime_type: "image/jpeg" } }; };
const last = (to: string) => sent.filter(s => s.to === to).at(-1);
const onboard = async (p: string) => { await hook(p, text("hi")); await hook(p, btn("agree")); };

test("bad signature is rejected and nothing runs", async () => { const before = sent.length; const raw = JSON.stringify({ entry: [] }); assert.equal(processWebhook(raw, "sha256=00", SECRET, deps).status, 401); assert.equal(processWebhook(raw, null, SECRET, deps).status, 401); assert.equal(sent.length, before); });
test("consent comes first; a bill before consent is not read", async () => {
  const p = "919000000001"; await hook(p, text("hi")); assert.match(last(p).text, /Do you agree/); await hook(p, img("01")); assert.equal(getStore("demo-" + p).bills.length, 0);
  await hook(p, btn("agree")); assert.match(last(p).text, /Send me a photo/);
});
test("full path: webhook -> clear bill is posted; retried message handled once", async () => {
  const p = "919000000002"; await onboard(p); const msg = img("01");
  assert.equal(await hook(p, msg, "wamid.RETRY00000"), 200); await hook(p, msg, "wamid.RETRY00000");
  const s = getStore("demo-" + p); assert.equal(s.bills.length, 1); assert.equal(s.bills[0].status, "posted"); assert.match(last(p).text, /Saved\. Gupta Steel/);
});
test("doubtful bill -> Yes posts it", async () => {
  const p = "919000000003"; await onboard(p); await hook(p, img("05")); const m = last(p); assert.equal(m.buttons.length, 2);
  await hook(p, btn(m.buttons[0].id)); assert.equal(getStore("demo-" + p).bills[0].status, "posted");
});
test("Fix by text corrects the amount and writes the correction log", async () => {
  const p = "919000000004"; await onboard(p); await hook(p, img("06")); const id = last(p).buttons[1].id; await hook(p, btn(id)); assert.match(last(p).text, /right amount/);
  await hook(p, text("2,360")); const s = getStore("demo-" + p); assert.equal(s.bills[0].ext.total, 2360); assert.equal(s.bills[0].status, "posted"); assert.ok(s.corrections.some(c => c.field === "total" && c.newValue === "2360"));
});
test("duplicate is held and explained", async () => { const p = "919000000005"; await onboard(p); await hook(p, img("01")); await hook(p, img("08")); assert.match(last(p).text, /already sent/); assert.equal(getStore("demo-" + p).bills[1].status, "needs_ok"); });
test("unreadable bill asks for a clearer photo; unsupported type is refused", async () => {
  const p = "919000000006"; await onboard(p); await hook(p, img("10")); assert.match(last(p).text, /clearer photo/);
  await hook(p, { type: "video" }); assert.match(last(p).text, /JPG, PNG/); mime = "video/mp4"; await hook(p, { type: "document", document: { id: "x", mime_type: "video/mp4" } }); assert.match(last(p).text, /JPG, PNG/);
});
test("voice note -> transcript -> held for one tap; Fix by voice", async () => {
  const p = "919000000007"; await onboard(p); transcript = "Gupta Steel ko 12 hazaar diye"; media = Buffer.from("x");
  await hook(p, { type: "audio", audio: { id: "a1", mime_type: "audio/ogg" } }); assert.match(last(p).text, /Gupta Steel, ₹12,000/);
  await hook(p, btn(last(p).buttons[1].id)); transcript = "14 hazaar"; await hook(p, { type: "audio", audio: { id: "a2", mime_type: "audio/ogg" } }); assert.equal(getStore("demo-" + p).bills[0].ext.total, 14000);
});
test("language switch, opt-out and delete-my-data", async () => {
  const p = "919000000008"; await onboard(p); await hook(p, text("hindi")); assert.match(last(p).text, /हिंदी/); await hook(p, text("english"));
  await hook(p, img("01")); assert.equal(getStore("demo-" + p).bills.length, 1);
  await hook(p, text("delete my data")); assert.equal(last(p).buttons.length, 2); await hook(p, btn("del:yes")); assert.equal(getStore("demo-" + p).bills.length, 0);
  const q = "919000000009"; await onboard(q); await hook(q, text("STOP")); const n = sent.length; await hook(q, img("01")); assert.equal(sent.length, n);
});
test("fix parsing", () => { assert.deepEqual(parseFix("12,400"), { amount: 12400, vendor: undefined }); assert.deepEqual(parseFix("Gupta Steel ko 12 hazaar diye"), { amount: 12000, vendor: "Gupta Steel" }); assert.deepEqual(parseFix("Mehta Packaging"), { vendor: "Mehta Packaging" }); assert.equal(parseFix("2.5 lakh").amount, 250000); });
test("model JSON is validated strictly", () => {
  const ok = '```json\n{"vendor":"A","gstin":null,"invoiceNo":"1","date":"2026-11-01","taxable":100,"cgst":9,"sgst":9,"igst":0,"total":118,"category":null,"confidence":{"total":0.9}}\n```';
  assert.equal(parseModelJson(ok).total, 118); for (const bad of ["not json", '{"date":"1 Nov"}', '{"total":"118"}', '{"confidence":{"total":2}}']) assert.throws(() => parseModelJson(bad));
});
test("weekly summary is plain text from this week's posted bills", async () => {
  const s = getStore("demo-919000000002"); const t = weeklySummary(s.bills, "en", new Date("2026-11-30")); assert.match(t, /Money out: ₹12,399.99/); assert.ok(!t.includes("\n\n"));
});
