import type { BillReader, Extraction } from "../core/types.ts"; import { parseModelJson } from "../core/schema.ts";
const PROMPT = `Read this bill. Reply with ONLY a JSON object: {"vendor":string|null,"gstin":string|null,"invoiceNo":string|null,"date":"YYYY-MM-DD"|null,"taxable":number|null,"cgst":number,"sgst":number,"igst":number,"total":number|null,"category":string|null,"direction":"money_in"|"money_out","confidence":{"vendor":0-1,"gstin":0-1,"date":0-1,"total":0-1}}. Use null when unreadable. Never guess. Amounts in rupees.`;
/** Messages-API vision reader. The model name comes from BAHI_VISION_MODEL; nothing is hard-coded. */
export class ModelReader implements BillReader {
  name = `model:${process.env.BAHI_VISION_MODEL}`;
  private async call(content: unknown[]): Promise<Extraction> {
    const r = await fetch(process.env.BAHI_VISION_URL ?? "https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": process.env.BAHI_VISION_KEY ?? "", "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: process.env.BAHI_VISION_MODEL, max_tokens: 1000, messages: [{ role: "user", content }] }) });
    if (!r.ok) throw new Error("model " + r.status);
    return parseModelJson(((await r.json()) as any).content?.find((c: any) => c.type === "text")?.text ?? "");
  }
  async read(file: Uint8Array | string) {
    const bytes = typeof file === "string" ? Buffer.from(file) : Buffer.from(file), pdf = bytes.subarray(0, 4).toString() === "%PDF";
    const mt = pdf ? "application/pdf" : bytes[0] === 0x89 ? "image/png" : "image/jpeg";
    return this.call([{ type: pdf ? "document" : "image", source: { type: "base64", media_type: mt, data: bytes.toString("base64") } }, { type: "text", text: PROMPT }]);
  }
  readText(text: string) { return this.call([{ type: "text", text: `Voice note transcript (Hindi, English or Hinglish): "${text}". It is a spoken payment or receipt. Set taxable and total to the spoken amount. ${PROMPT}` }]); }
}
