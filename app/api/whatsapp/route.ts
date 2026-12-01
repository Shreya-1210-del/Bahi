import { processWebhook } from "@/src/whatsapp/webhook"; import { realDeps } from "@/src/whatsapp/deps"; import { allow } from "@/lib/ratelimit";
export async function GET(req: Request) { // Meta's one-time verification handshake
  const u = new URL(req.url);
  return u.searchParams.get("hub.mode") === "subscribe" && u.searchParams.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN && process.env.WHATSAPP_VERIFY_TOKEN
    ? new Response(u.searchParams.get("hub.challenge") ?? "") : new Response("Forbidden", { status: 403 });
}
export async function POST(req: Request) {
  if (!allow("wa:" + (req.headers.get("x-forwarded-for") ?? "x"), 600, 60_000)) return new Response("Slow down", { status: 429 });
  const raw = await req.text(); if (raw.length > 1_000_000) return new Response("Too large", { status: 413 });
  return new Response("ok", { status: processWebhook(raw, req.headers.get("x-hub-signature-256"), process.env.WHATSAPP_APP_SECRET, realDeps()).status });
}
