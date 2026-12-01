import type { WhatsAppClient } from "../whatsapp/handler.ts";
const V = process.env.WHATSAPP_API_VERSION ?? "v21.0";
export class CloudApiClient implements WhatsAppClient {
  private h = { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" };
  private async post(body: object) { const r = await fetch(`https://graph.facebook.com/${V}/${process.env.WHATSAPP_PHONE_ID}/messages`, { method: "POST", headers: this.h, body: JSON.stringify({ messaging_product: "whatsapp", ...body }) }); if (!r.ok) throw new Error("send failed " + r.status); }
  sendText(to: string, text: string) { return this.post({ to, type: "text", text: { body: text } }); }
  sendButtons(to: string, text: string, buttons: { id: string; title: string }[]) {
    return this.post({ to, type: "interactive", interactive: { type: "button", body: { text }, action: { buttons: buttons.map(b => ({ type: "reply", reply: b })) } } });
  }
  async downloadMedia(id: string) {
    const meta = await (await fetch(`https://graph.facebook.com/${V}/${id}`, { headers: this.h })).json() as any;
    const r = await fetch(meta.url, { headers: { Authorization: this.h.Authorization } }); if (!r.ok) throw new Error("media failed");
    return { bytes: new Uint8Array(await r.arrayBuffer()), mime: meta.mime_type as string };
  }
}
