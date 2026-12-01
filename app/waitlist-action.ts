"use server";
import { redirect } from "next/navigation"; import { headers } from "next/headers";
import { validateWaitlist, waitlist } from "@/lib/waitlist"; import { allow } from "@/lib/ratelimit";
export async function joinWaitlist(f: FormData) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (!allow("wl:" + ip)) redirect("/?w=slow#waitlist");
  const v = validateWaitlist({ name: f.get("name"), phone: f.get("phone"), businessType: f.get("businessType") });
  if (!v.ok) redirect("/?w=bad#waitlist");
  waitlist().push({ ...v.value, at: new Date().toISOString() });
  redirect("/?w=ok#waitlist");
}
