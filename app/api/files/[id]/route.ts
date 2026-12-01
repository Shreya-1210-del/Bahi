import { get, verifyUrl } from "@/lib/storage";
const SERVE = ["image/jpeg", "image/png", "image/webp", "application/pdf", "audio/ogg", "audio/mpeg", "audio/mp4"]; // never serve anything else
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = new URL(req.url), { id } = await params, b = u.searchParams.get("b") ?? "", exp = Number(u.searchParams.get("exp")), sig = u.searchParams.get("sig") ?? "";
  if (!/^[\w-]+$/.test(b) || !verifyUrl(b, id, exp, sig)) return new Response("Link expired or not valid", { status: 403 });
  const f = await get(b, id); if (!f || !SERVE.includes(f.mime)) return new Response("Not found", { status: 404 });
  return new Response(f.bytes as BodyInit, { headers: { "content-type": f.mime, "x-content-type-options": "nosniff", "cache-control": "private, max-age=300", "content-disposition": "inline" } });
}
