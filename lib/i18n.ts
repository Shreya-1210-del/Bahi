import { cookies } from "next/headers";
import en from "../locales/en.json" with { type: "json" };
import hi from "../locales/hi.json" with { type: "json" };
const L: Record<string, Record<string, string>> = { en, hi };
export async function getT() { const l = (await cookies()).get("lang")?.value ?? "en"; return (k: string) => (L[l] ?? en)[k] ?? en[k as keyof typeof en] ?? k; }
