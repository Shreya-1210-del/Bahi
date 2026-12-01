export interface Incoming { id: string; from: string; type: "text" | "image" | "document" | "audio" | "button" | "other"; text?: string; mediaId?: string; mime?: string; buttonId?: string }
export function parseWebhook(raw: string): Incoming[] {
  let j: any; try { j = JSON.parse(raw); } catch { return []; }
  const out: Incoming[] = [];
  for (const en of Array.isArray(j?.entry) ? j.entry : []) for (const ch of Array.isArray(en?.changes) ? en.changes : [])
    for (const m of Array.isArray(ch?.value?.messages) ? ch.value.messages : []) {
      if (typeof m?.id !== "string" || !/^\d{8,15}$/.test(String(m?.from))) continue;
      const base = { id: m.id, from: String(m.from) };
      if (m.type === "text") out.push({ ...base, type: "text", text: String(m.text?.body ?? "").slice(0, 1000) });
      else if (m.type === "image" || m.type === "document" || m.type === "audio") out.push({ ...base, type: m.type, mediaId: m[m.type]?.id, mime: m[m.type]?.mime_type });
      else if (m.type === "interactive" && m.interactive?.button_reply?.id) out.push({ ...base, type: "button", buttonId: String(m.interactive.button_reply.id) });
      else out.push({ ...base, type: "other" });
    }
  return out;
}
/** "12 hazaar", "12,400", "₹2.5 lakh" -> number. Deterministic, no AI. */
export function parseFix(text: string): { amount?: number; vendor?: string } {
  const t = text.replace(/,/g, ""); const m = t.match(/(\d+(?:\.\d+)?)\s*(hazaar|hazar|hajar|thousand|lakh|lac|k\b|हज़ार|हजार|लाख)?/i);
  const mult = (u?: string) => !u ? 1 : /^(lakh|lac|लाख)$/i.test(u) ? 1e5 : 1e3;
  if (!m) { const v = text.trim(); return v && v.length <= 80 ? { vendor: v } : {}; }
  const vendor = t.slice(0, m.index).replace(/(₹|rs\.?|rupees|ko|to|from|se)\s*$/i, "").trim();
  return { amount: Math.round(parseFloat(m[1]) * mult(m[2]) * 100) / 100, vendor: vendor || undefined };
}
