import type { SpeechToText } from "../whatsapp/handler.ts";
/** OpenAI-compatible /audio/transcriptions endpoint. Provider, URL and model all come from env. */
export class HttpStt implements SpeechToText {
  async transcribe(bytes: Uint8Array, mime: string) {
    const f = new FormData(); f.append("file", new Blob([bytes], { type: mime }), "voice.ogg"); f.append("model", process.env.BAHI_STT_MODEL ?? "");
    const r = await fetch(process.env.BAHI_STT_URL ?? "", { method: "POST", headers: { Authorization: `Bearer ${process.env.BAHI_STT_KEY}` }, body: f });
    if (!r.ok) throw new Error("stt " + r.status); return String(((await r.json()) as any).text ?? "");
  }
}
