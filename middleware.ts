import { NextResponse, type NextRequest } from "next/server";
const PUBLIC = ["/", "/login", "/privacy"];
export function middleware(r: NextRequest) {
  const p = r.nextUrl.pathname;
  if (PUBLIC.includes(p) || p.includes(".") || r.cookies.get("phone")) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", r.url));
}
export const config = { matcher: ["/((?!_next).*)"] };
