import { cookies } from "next/headers";
export async function session() { const p = (await cookies()).get("phone")?.value; return p ? { phone: p, businessId: "demo-" + p } : null; }
