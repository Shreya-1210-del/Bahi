import { getStore } from "../../lib/store.ts";
import type { BillReader } from "../core/types.ts";
import type { Incoming } from "./parse.ts"; import { parseFix } from "./parse.ts";
import { put, deleteBusiness } from "../../lib/storage.ts";
import { billLine, tr, type Lang } from "./messages.ts";
export interface WhatsAppClient {
  sendText(to: string, text: string): Promise<void>;
  sendButtons(to: string, text: string, buttons: { id: string; title: string }[]): Promise<void>;
  downloadMedia(id: string): Promise<{ bytes: Uint8Array; mime: string }>;
}
export interface SpeechToText { transcribe(bytes: Uint8Array, mime: string): Promise<string> }
export interface Deps { wa: WhatsAppClient; reader: BillReader; stt: SpeechToText; now?: () => Date }
interface Conv { lang: Lang; consent: boolean; optedOut: boolean; fixing: string | null; businessId: string }
const g = globalThis as any; g.__conv ??= new Map<string, Conv>(); g.__seen ??= new Set<string>(); g.__mlog ??= [];
const conv = (p: string): Conv => g.__conv.get(p) ?? g.__conv.set(p, { lang: "en", consent: false, optedOut: false, fixing: null, businessId: "demo-" + p }).get(p);
export const messageLog = (): { id: string; dir: string; kind: string }[] => g.__mlog;
const IMG = ["image/jpeg", "image/png", "image/webp"], MAX = 10 * 1024 * 1024;
const is = (t: string | undefined, re: RegExp) => !!t && re.test(t.trim());

export async function handle(m: Incoming, d: Deps) {
  if (g.__seen.has(m.id)) return; g.__seen.add(m.id); g.__mlog.push({ id: m.id, dir: "in", kind: m.type }); // WhatsApp retries; handle each message once
  const c = conv(m.from), L = c.lang, say = (k: Parameters<typeof tr>[1]) => d.wa.sendText(m.from, tr(c.lang, k));
  const btns = (text: string, b: [string, string][]) => d.wa.sendButtons(m.from, text, b.map(([id, title]) => ({ id, title: title.slice(0, 20) })));
  const store = getStore(c.businessId); const now = d.now?.() ?? new Date();
  if (m.type === "text") {
    if (is(m.text, /^(stop|unsubscribe|रोकें)$/i)) { c.optedOut = true; return say("stopped"); }
    if (is(m.text, /^(start|शुरू)$/i)) { c.optedOut = false; return say("started"); }
  }
  if (c.optedOut) return;
  if (m.type === "text" && is(m.text, /^(hindi|हिंदी|हिन्दी)$/i)) { c.lang = "hi"; return say("langSet"); }
  if (m.type === "text" && is(m.text, /^english$/i)) { c.lang = "en"; return say("langSet"); }
  if (!c.consent) {
    if (m.buttonId === "agree") { c.consent = true; return say("welcome"); }
    return btns(tr(L, "consent"), [["agree", tr(L, "agree")], ["decline", tr(L, "no")]]);
  }
  if (m.type === "text" && is(m.text, /^(delete my data|delete|मेरा डेटा हटाएँ)$/i)) return btns(tr(L, "deleteAsk"), [["del:yes", tr(L, "deleteYes")], ["del:no", tr(L, "keep")]]);
  if (m.buttonId === "del:yes") { store.purge(); await deleteBusiness(c.businessId); g.__conv.delete(m.from); return d.wa.sendText(m.from, tr(L, "deleted")); }
  if (m.buttonId === "del:no") return say("kept");
  if (m.type === "text" && is(m.text, /accountant|अकाउंटेंट/i)) return say("acctNo"); // pack sending arrives with exports
  const row = (id: string) => store.get(id);
  if (m.buttonId?.startsWith("yes:")) { const id = m.buttonId.slice(4); store.confirm(id, m.from); const b = row(id); return b && d.wa.sendText(m.from, `${tr(L, "saved")} ${billLine(b, L)}`); }
  if (m.buttonId?.startsWith("fix:")) { c.fixing = m.buttonId.slice(4); return say("fixAsk"); }
  const reply = async (id: string) => {
    const b = row(id)!;
    if (b.status === "failed") return say("unreadable");
    if (b.status === "posted") return btns(`${tr(L, "saved")} ${billLine(b, L)}`, [[`fix:${id}`, tr(L, "fix")]]);
    return btns(`${billLine(b, L)} ${tr(L, "check")}${b.reasons[0] ? "\n" + b.reasons[0] : ""}`, [[`yes:${id}`, tr(L, "yes")], [`fix:${id}`, tr(L, "fix")]]);
  };
  const textOf = async () => m.type === "text" ? m.text ?? "" : (async () => { const a = await d.wa.downloadMedia(m.mediaId!); return d.stt.transcribe(a.bytes, a.mime); })();
  if (c.fixing && (m.type === "text" || m.type === "audio")) {
    const f = parseFix(await textOf()); if (f.amount == null && !f.vendor) return say("fixBad");
    store.edit(c.fixing, { vendor: f.vendor, total: f.amount }, m.from); const b = row(c.fixing); c.fixing = null;
    return b && d.wa.sendText(m.from, `${tr(L, "fixDone")} ${billLine(b, L)}`);
  }
  if (m.type === "image" || m.type === "document") {
    const a = await d.wa.downloadMedia(m.mediaId!), mime = a.mime || m.mime || "";
    if (!IMG.includes(mime) && mime !== "application/pdf") return say("unsupported");
    if (a.bytes.length > MAX) return say("tooBig");
    const file = { id: await put(c.businessId, a.bytes, mime), mime };
    const b = await store.ingest(d.reader, a.bytes, `wa-${m.id}`, now, file); return reply(b.id);
  }
  if (m.type === "audio") {
    if (!d.reader.readText) return say("unsupported");
    const a = await d.wa.downloadMedia(m.mediaId!), text = await d.stt.transcribe(a.bytes, a.mime), rt = d.reader.readText.bind(d.reader);
    const file = { id: await put(c.businessId, a.bytes, a.mime), mime: a.mime };
    const b = await store.ingestWith(() => rt(text), `wa-${m.id}`, now, file); return reply(b.id);
  }
  return say("unsupported");
}
