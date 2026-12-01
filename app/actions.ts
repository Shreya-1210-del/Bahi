"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getStore } from "@/lib/store";
import { getReader } from "@/lib/reader";
import { session } from "@/lib/session";
import { cookies } from "next/headers";
import { put } from "@/lib/storage";
import { ensureDemo, isDemoMode, resetDemo } from "@/lib/demo";

const MAX = 10 * 1024 * 1024,
  OK = ["image/jpeg", "image/png", "application/pdf"];

async function biz() {
  const s = await session();
  if (!s) redirect("/login");
  return s;
}

export async function login(f: FormData) {
  const phone = String(f.get("phone") ?? "").replace(/\D/g, ""),
    code = String(f.get("code") ?? "");
  if (phone.length < 10 || code !== (process.env.BAHI_DEV_OTP ?? "123456")) redirect("/login?e=1");
  (await cookies()).set("phone", phone, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  redirect("/home");
}

export async function addBill(f: FormData) {
  const s = await biz();
  const file = f.get("bill") as File | null;
  if (!file || !file.size) redirect("/home?m=none");
  if (file.size > MAX || (!OK.includes(file.type) && !file.name.endsWith(".json"))) redirect("/home?m=type");
  let reader;
  try {
    reader = getReader();
  } catch {
    redirect("/home?m=noreader");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const stored = OK.includes(file.type) ? { id: await put(s.businessId, bytes, file.type), mime: file.type } : undefined;
  await getStore(s.businessId).ingest(reader, bytes, file.name, new Date(), stored);
  revalidatePath("/home");
  revalidatePath("/pipeline");
  redirect("/home?m=added");
}

export async function confirmBill(f: FormData) {
  const s = await biz();
  getStore(s.businessId).confirm(String(f.get("id")), s.phone);
  revalidatePath("/home");
  revalidatePath("/pipeline");
  revalidatePath("/admin");
}

export async function editBill(f: FormData) {
  const s = await biz();
  const total = parseFloat(String(f.get("total") ?? ""));
  getStore(s.businessId).edit(
    String(f.get("id")),
    {
      vendor: String(f.get("vendor") ?? "").trim() || undefined,
      total: isNaN(total) ? undefined : total,
      gstin: String(f.get("gstin") ?? "").trim() || undefined,
    },
    s.phone
  );
  revalidatePath("/home");
  revalidatePath("/pipeline");
  revalidatePath("/admin");
  redirect("/home");
}

export async function setLang(f: FormData) {
  (await cookies()).set("lang", f.get("lang") === "hi" ? "hi" : "en", { sameSite: "lax" });
  revalidatePath("/", "layout");
}

export async function resetDemoAction() {
  const s = await biz();
  if (!isDemoMode()) redirect("/home");
  await resetDemo(s.businessId);
  revalidatePath("/home");
  revalidatePath("/books");
  revalidatePath("/pipeline");
  revalidatePath("/admin");
  redirect("/home?m=reset");
}
