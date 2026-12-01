import Link from "next/link";
import { getT } from "@/lib/i18n";
import { getStore } from "@/lib/store";
import { session } from "@/lib/session";
import { inr } from "@/lib/fmt";

export default async function Books({ searchParams }: { searchParams: Promise<{ q?: string; mo?: string }> }) {
  const t = await getT();
  const { q, mo } = await searchParams;
  const st = getStore((await session())!.businessId);
  const rows = st.posted(mo || undefined, q);
  const months = [...new Set(st.bills.map((b) => b.ext.date?.slice(0, 7)).filter(Boolean))] as string[];

  return (
    <div className="space-y-4">
      <form className="flex flex-col gap-2 sm:flex-row">
        <input
          name="q"
          defaultValue={q}
          placeholder={t("search")}
          className="min-h-12 flex-1 rounded-md border border-line bg-white px-3"
        />
        <select name="mo" defaultValue={mo} className="min-h-12 rounded-md border border-line bg-white px-3">
          <option value="">{t("allMonths")}</option>
          {months.sort().map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <button type="submit" className="btn btn-secondary">
          {t("search")}
        </button>
      </form>

      {rows.length === 0 ? (
        <p className="rounded-md border border-line bg-white p-4 text-slate">{t("noBills")}</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-line bg-white">
          <table className="w-full text-left">
            <thead className="text-slate">
              <tr>
                <th className="p-3">{t("date")}</th>
                <th className="p-3">{t("vendor")}</th>
                <th className="p-3 text-right">{t("total")}</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id} className="border-t border-line">
                  <td className="p-3">{b.ext.date}</td>
                  <td className="p-3">{b.ext.vendor}</td>
                  <td className="p-3 text-right">{inr(b.ext.total)}</td>
                  <td className="p-3 text-right">
                    <Link href={`/books/${b.id}`} className="btn btn-secondary" style={{ minHeight: "2.5rem", padding: "0 0.75rem" }}>
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
