import type { BillRow } from "../../lib/store.ts";
export type Lang = "en" | "hi";
const inr = (n: number | null) => n == null ? "—" : "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const day = (iso: string | null) => iso ? new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "—";
const T = {
  en: { consent: "Before you send your first bill: Bahi stores your bills to prepare your records. You can ask me to delete everything at any time. Do you agree?", agree: "I agree", no: "No", welcome: "Thank you. Send me a photo or PDF of a bill, or say it in a voice note.",
    saved: "Saved.", check: "Correct?", incl: "incl. GST", yes: "Yes", fix: "Fix", fixAsk: "Send the right amount or vendor name, as text or a voice note.", fixBad: "I could not find an amount or name. Please try again.", fixDone: "Updated and saved.",
    unreadable: "I could not read this bill. Please send a clearer photo with the whole bill in view.", unsupported: "I can read photos (JPG, PNG), PDFs and voice notes. Please send one of those.", tooBig: "That file is too large. Please send one under 10 MB.",
    stopped: "Okay, I will not message you again. Send START any time to turn me back on.", started: "Welcome back.", deleteAsk: "This will permanently delete all your bills and records. Continue?", deleteYes: "Delete everything", keep: "Keep", deleted: "Done. Your bills and records are deleted.", kept: "Okay, nothing was deleted.",
    consentFirst: "Please answer the question above before sending bills.", langSet: "Language set to English.", acctNo: "Sending the month-end pack to your accountant is not available yet.", week: "This week", in: "Money in", out: "Money out", none: "No bills this week." },
  hi: { consent: "पहला बिल भेजने से पहले: Bahi आपके रिकॉर्ड बनाने के लिए बिल सँभालकर रखता है। आप कभी भी सब कुछ हटाने को कह सकते हैं। क्या आप सहमत हैं?", agree: "मैं सहमत हूँ", no: "नहीं", welcome: "धन्यवाद। बिल की फ़ोटो या PDF भेजें, या वॉइस नोट में बोलें।",
    saved: "सेव हो गया।", check: "सही है?", incl: "GST सहित", yes: "हाँ", fix: "बदलें", fixAsk: "सही रकम या नाम भेजें, लिखकर या वॉइस नोट में।", fixBad: "रकम या नाम नहीं मिला। कृपया फिर भेजें।", fixDone: "बदलकर सेव कर दिया।",
    unreadable: "यह बिल पढ़ नहीं पाया। कृपया पूरा बिल दिखाती हुई साफ़ फ़ोटो भेजें।", unsupported: "मैं फ़ोटो (JPG, PNG), PDF और वॉइस नोट पढ़ सकता हूँ। कृपया इनमें से कुछ भेजें।", tooBig: "फ़ाइल बहुत बड़ी है। 10 MB से छोटी भेजें।",
    stopped: "ठीक है, अब मैसेज नहीं भेजूँगा। फिर शुरू करने के लिए START लिखें।", started: "वापस स्वागत है।", deleteAsk: "इससे आपके सारे बिल और रिकॉर्ड हमेशा के लिए हट जाएँगे। आगे बढ़ें?", deleteYes: "सब हटाएँ", keep: "रहने दें", deleted: "हो गया। आपके बिल और रिकॉर्ड हटा दिए गए।", kept: "ठीक है, कुछ नहीं हटाया।",
    consentFirst: "बिल भेजने से पहले ऊपर के सवाल का जवाब दें।", langSet: "भाषा हिंदी कर दी गई।", acctNo: "अकाउंटेंट को महीने का पैक भेजना अभी उपलब्ध नहीं है।", week: "इस हफ़्ते", in: "आमदनी", out: "खर्च", none: "इस हफ़्ते कोई बिल नहीं।" },
};
export const tr = (l: Lang, k: keyof typeof T.en) => T[l][k];
export function billLine(b: BillRow, l: Lang) {
  const e = b.ext, tax = e.cgst + e.sgst + e.igst > 0;
  return `${e.vendor ?? "—"}, ${inr(e.total)}${tax ? " " + tr(l, "incl") : ""}, ${day(e.date)}.`;
}
export function weeklySummary(rows: BillRow[], l: Lang, now: Date) {
  const from = new Date(now.getTime() - 7 * 864e5).toISOString().slice(0, 10);
  const r = rows.filter(b => b.status === "posted" && (b.ext.date ?? "") >= from);
  if (!r.length) return `${tr(l, "week")}: ${tr(l, "none")}`;
  const s = (d: string) => r.filter(b => (b.ext.direction ?? "money_out") === d).reduce((x, b) => x + (b.ext.total ?? 0), 0);
  return `${tr(l, "week")}\n${tr(l, "in")}: ${inr(s("money_in"))}\n${tr(l, "out")}: ${inr(s("money_out"))}`;
}
