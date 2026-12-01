import { login } from "../actions";
import { getT } from "@/lib/i18n";
import Link from "next/link";

export default async function Login({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const t = await getT();
  const e = (await searchParams).e;
  return (
    <div className="mx-auto mt-10 max-w-md px-4">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-lg font-semibold">Bahi</h1>
        <Link href="/" className="btn btn-secondary" style={{ minHeight: "2.5rem", padding: "0 0.75rem" }}>
          Back
        </Link>
      </div>
      <form action={login} className="space-y-4 rounded-md border border-line bg-white p-5">
        <label className="block">
          {t("phone")}
          <input name="phone" inputMode="tel" required className="mt-1 block min-h-12 w-full rounded-md border border-line bg-white px-3" />
        </label>
        <label className="block">
          {t("code")}
          <input name="code" inputMode="numeric" required className="mt-1 block min-h-12 w-full rounded-md border border-line bg-white px-3" />
        </label>
        {e && (
          <p role="alert" className="text-err">
            The phone number or code is not right.
          </p>
        )}
        <button type="submit" className="btn btn-primary btn-block">
          {t("login")}
        </button>
        <p className="text-sm text-slate">{t("consent")}</p>
      </form>
    </div>
  );
}
