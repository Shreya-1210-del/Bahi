import { getT } from "@/lib/i18n";
import { month } from "@/lib/fmt";

export default async function MonthEnd() {
  const t = await getT();
  return (
    <form method="post" action="/api/month-end" className="space-y-4 rounded-md border border-line bg-white p-4">
      <h2 className="font-semibold">{t("monthEnd")}</h2>
      <label className="block text-slate">
        Month
        <input type="month" name="mo" defaultValue={month()} className="mt-1 block min-h-12 w-full rounded-md border border-line bg-white px-3" />
      </label>
      <button type="submit" className="btn btn-primary btn-block">
        {t("createPack")}
      </button>
      <p className="text-slate">
        One ZIP with an Excel file, a CSV and the original bills. Every line links back to its bill.
      </p>
    </form>
  );
}
