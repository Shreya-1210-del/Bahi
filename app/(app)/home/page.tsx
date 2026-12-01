import { addBill, confirmBill } from "@/app/actions";
import Link from "next/link";
import { getT } from "@/lib/i18n";
import { getStore } from "@/lib/store";
import { session } from "@/lib/session";
import { inr, month } from "@/lib/fmt";
import { signedUrl } from "@/lib/storage";
import { ensureDemo } from "@/lib/demo";

const MSG: Record<string, string> = {
  none: "Choose a file first.",
  type: "Please send a photo (JPG, PNG) or a PDF under 10 MB.",
  noreader: "Bill reading is not switched on yet.",
  added: "Bill received.", reset: "Demo data reloaded.",
};

export default async function Home({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const t = await getT();
  const s = (await session())!;
  await ensureDemo(s.businessId);
  const st = getStore(s.businessId);
  const rows = st.needsOk();
  const sum = st.summary(month());
  const m = (await searchParams).m;

  return (
    <div className="space-y-8">
      {/* Feature actions on top */}
      <section aria-label="Quick actions">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <a href="#add-bill" className="btn btn-primary btn-block">
            {t("addBill")}
          </a>
          <Link href="/books" className="btn btn-secondary btn-block">
            {t("books")}
          </Link>
          <Link href="/month-end" className="btn btn-secondary btn-block">
            {t("monthEnd")}
          </Link>
          <a href="#needs-ok" className={`btn btn-block ${rows.length ? "btn-amber" : "btn-secondary"}`}>
            {t("needsOk")}
            {rows.length > 0 ? ` (${rows.length})` : ""}
          </a>
        </div>
      </section>

      {/* This month summary */}
      <section className="rounded-md border border-line bg-white p-4">
        <h2 className="mb-2 font-semibold">{t("thisMonth")}</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="text-sm text-slate">{t("moneyIn")}</div>
            <div className="text-lg font-semibold">{inr(sum.moneyIn)}</div>
          </div>
          <div>
            <div className="text-sm text-slate">{t("moneyOut")}</div>
            <div className="text-lg font-semibold">{inr(sum.moneyOut)}</div>
          </div>
        </div>
      </section>

      {/* Add a bill */}
      <section id="add-bill" className="scroll-mt-4 space-y-3 rounded-md border border-line bg-white p-4">
        <h2 className="font-semibold">{t("addBill")}</h2>
        <form action={addBill} className="space-y-3">
          <label className="block text-slate">
            Choose a photo or PDF
            <input type="file" name="bill" accept="image/*,application/pdf,.json" className="mt-1" />
          </label>
          <button type="submit" className="btn btn-primary btn-block">
            {t("addBill")}
          </button>
          {m && (
            <p role="status" className="text-slate">
              {MSG[m]}
            </p>
          )}
        </form>
      </section>

      {/* Needs your OK */}
      <section id="needs-ok" className="scroll-mt-4">
        <h2 className="mb-3 font-semibold">
          {t("needsOk")}{" "}
          {rows.length > 0 && <span className="text-amber">({rows.length})</span>}
        </h2>
        {rows.length === 0 ? (
          <p className="rounded-md border border-line bg-white p-4 text-slate">{t("nothingWaiting")}</p>
        ) : (
          <ul className="space-y-3">
            {rows.slice(0, 5).map((b) => (
              <li key={b.id} className="rounded-md border border-line bg-white p-3">
                <div className="flex items-start gap-3">
                  {b.file?.mime.startsWith("image/") ? (
                    <img
                      src={signedUrl(s.businessId, b.file.id)}
                      alt=""
                      width={56}
                      height={56}
                      className="h-14 w-14 shrink-0 rounded border border-line object-cover"
                    />
                  ) : (
                    <div aria-hidden className="h-14 w-14 shrink-0 rounded border border-line bg-canvas" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">
                      {b.ext.vendor ?? "—"} {inr(b.ext.total)}
                    </div>
                    <div className="text-sm text-amber">{b.reasons[0]}</div>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <form action={confirmBill}>
                    <input type="hidden" name="id" value={b.id} />
                    <button type="submit" className="btn btn-primary btn-block">
                      {t("confirm")}
                    </button>
                  </form>
                  <Link href={`/books/${b.id}`} className="btn btn-secondary btn-block">
                    {t("edit")}
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
