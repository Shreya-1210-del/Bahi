// Encrypted file storage (AES-256-GCM) with per-business folders and signed, expiring URLs.
// Local-disk driver. An S3 / Azure Blob driver would implement the same four functions.
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomUUID, timingSafeEqual, createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs"; import { join } from "node:path";
let warned = false;
function secret(name: string): Buffer {
  const v = process.env[name];
  if (v) return createHash("sha256").update(v).digest();
  if (process.env.NODE_ENV === "production") throw new Error(`${name} must be set`);
  if (!warned) { warned = true; console.warn("DEV ONLY: using insecure default keys. Set BAHI_FILE_KEY and BAHI_URL_SECRET."); }
  return createHash("sha256").update("dev-only-" + name).digest();
}
const dir = (b: string) => { if (!/^[\w-]+$/.test(b)) throw new Error("bad business id"); return join(process.env.BAHI_STORAGE_DIR ?? "./.storage", b); };
const okId = (id: string) => /^[0-9a-f-]{36}$/.test(id);
export async function put(businessId: string, bytes: Uint8Array, mime: string): Promise<string> {
  const id = randomUUID(), iv = randomBytes(12), c = createCipheriv("aes-256-gcm", secret("BAHI_FILE_KEY"), iv);
  const enc = Buffer.concat([c.update(bytes), c.final()]); mkdirSync(dir(businessId), { recursive: true });
  writeFileSync(join(dir(businessId), id + ".enc"), Buffer.concat([iv, c.getAuthTag(), enc])); writeFileSync(join(dir(businessId), id + ".mime"), mime); return id;
}
export async function get(businessId: string, id: string): Promise<{ bytes: Uint8Array; mime: string } | null> {
  if (!okId(id)) return null; const p = join(dir(businessId), id + ".enc"); if (!existsSync(p)) return null;
  const raw = readFileSync(p); const d = createDecipheriv("aes-256-gcm", secret("BAHI_FILE_KEY"), raw.subarray(0, 12)); d.setAuthTag(raw.subarray(12, 28));
  return { bytes: new Uint8Array(Buffer.concat([d.update(raw.subarray(28)), d.final()])), mime: readFileSync(join(dir(businessId), id + ".mime"), "utf8") };
}
export async function deleteBusiness(businessId: string) { rmSync(dir(businessId), { recursive: true, force: true }); }
const mac = (b: string, id: string, exp: number) => createHmac("sha256", secret("BAHI_URL_SECRET")).update(`${b}|${id}|${exp}`).digest("hex");
export function signedUrl(businessId: string, id: string, ttlSeconds = 900, now = Date.now()): string {
  const exp = Math.floor(now / 1000) + ttlSeconds; return `/api/files/${id}?b=${encodeURIComponent(businessId)}&exp=${exp}&sig=${mac(businessId, id, exp)}`;
}
export function verifyUrl(businessId: string, id: string, exp: number, sig: string, now = Date.now()): boolean {
  if (!(exp * 1000 > now)) return false; const a = Buffer.from(sig, "hex"), b = Buffer.from(mac(businessId, id, exp), "hex"); return a.length === b.length && timingSafeEqual(a, b);
}
