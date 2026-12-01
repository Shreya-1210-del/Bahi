import { editBill } from "@/app/actions";
import { getT } from "@/lib/i18n";
import { getStore } from "@/lib/store";
import { session } from "@/lib/session";
import { notFound } from "next/navigation";
import { signedUrl } from "@/lib/storage";

export default async function Entry({ params }: { params: Promise<{ id: string }> }) {
  const t = await getT();
  const s = (await session())!;
  const store = getStore(s.businessId);
  const b = store.get((await params).id);
  if (!b) notFound();
  const url = b.file ? signedUrl(s.businessId, b.file.id) : null;

  return (
    <div className="space-y-4">
      {b.reasons.length > 0 && (
        <div className="rounded-md border border-amber bg-[#FDF8F0] p-3 text-sm text-amber">
          {b.reasons.join(" · ")}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h2 className="mb-2 font-semibold">{t("original")}</h2>
          <div className="flex aspect-[3/4] items-center justify-center rounded-md border border-line bg-white p-3 text-slate">
            {url && b.file!.mime.startsWith("image/") ? (
              <img src={url} alt={t("original")} className="max-h-full max-w-full object-contain" />
            ) : url ? (
              <a className="underline" href={url}>
                {b.fileName}
              </a>
            ) : (
              b.fileName
            )}
          </div>
        </div>
        <form action={editBill} className="space-y-3 rounded-md border border-line bg-white p-4">
          <input type="hidden" name="id" value={b.id} />
          <label className="block">
            {t("vendor")}
            <input
              name="vendor"
              defaultValue={b.ext.vendor ?? ""}
              className="mt-1 block min-h-12 w-full rounded-md border border-line bg-white px-3"
            />
          </label>
          <label className="block">
            {t("total")}
            <input
              name="total"
              inputMode="decimal"
              defaultValue={b.ext.total ?? ""}
              className="mt-1 block min-h-12 w-full rounded-md border border-line bg-white px-3"
            />
          </label>
          <label className="block">
            GSTIN
            <input
              name="gstin"
              defaultValue={b.ext.gstin ?? ""}
              className="mt-1 block min-h-12 w-full rounded-md border border-line bg-white px-3"
            />
          </label>
          <p className="text-sm text-slate">
            {t("date")}: {b.ext.date ?? "—"} · Invoice: {b.ext.invoiceNo || "—"}
          </p>
          <p className="text-sm text-slate">
            Saving a corrected vendor name teaches Bahi for the next bill from the same OCR string.
          </p>
          <button type="submit" className="btn btn-primary btn-block">
            {t("save")}
          </button>
        </form>
      </div>
    </div>
  );
}
