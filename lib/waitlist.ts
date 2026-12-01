export const BUSINESS_TYPES = ["Shop or trader", "Service or workshop", "Online seller or freelancer", "Accountant"] as const;
export interface WaitlistEntry { name: string; phone: string; businessType: string; at: string }
export function validateWaitlist(f: { name?: unknown; phone?: unknown; businessType?: unknown }): { ok: true; value: Omit<WaitlistEntry, "at"> } | { ok: false } {
  const name = String(f.name ?? "").trim().slice(0, 80), digits = String(f.phone ?? "").replace(/[\s\-+]/g, "");
  const phone = digits.replace(/^(91|0)(?=\d{10}$)/, ""), bt = String(f.businessType ?? "");
  if (name.length < 2 || !/^[6-9]\d{9}$/.test(phone) || !(BUSINESS_TYPES as readonly string[]).includes(bt)) return { ok: false };
  return { ok: true, value: { name, phone, businessType: bt } };
}
const g = globalThis as any; g.__waitlist ??= [] as WaitlistEntry[]; // in memory until Phase 4 database wiring
export const waitlist = (): WaitlistEntry[] => g.__waitlist;
