import { getStore } from "@/lib/store"; import { session } from "@/lib/session"; import { buildPack } from "@/lib/pack";
export async function POST(req: Request) {
  const s = await session(); if (!s) return new Response("Unauthorized", { status: 401 });
  const mo = String((await req.formData()).get("mo") ?? ""); if (mo && !/^\d{4}-\d{2}$/.test(mo)) return new Response("Bad month", { status: 400 });
  const p = await buildPack(getStore(s.businessId), s.businessId, mo, new URL(req.url).origin);
  return new Response(p.zip as BodyInit, { headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${p.name}"` } });
}
