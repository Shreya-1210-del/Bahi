import Tabs from "@/components/Tabs";
import { getT } from "@/lib/i18n";
import { setLang, resetDemoAction } from "@/app/actions";
import { isDemoMode } from "@/lib/demo";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  const demo = isDemoMode();
  return (
    <div className="mx-auto max-w-3xl px-4 pb-16">
      {demo && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber bg-[#FDF8F0] px-3 py-2 text-sm">
          <span className="font-semibold text-amber">Demo data</span>
          <span className="text-slate">Synthetic bills only — not real customers or traction.</span>
          <form action={resetDemoAction}>
            <button type="submit" className="btn btn-secondary" style={{ minHeight: "2.25rem", padding: "0 0.75rem", fontSize: "0.875rem" }}>
              Reset demo
            </button>
          </form>
        </div>
      )}
      <header className="flex items-center justify-between py-4">
        <span className="text-lg font-semibold">Bahi</span>
        <form action={setLang} className="flex gap-2">
          <button type="submit" name="lang" value="en" className="btn btn-secondary" style={{ minHeight: "2.5rem", padding: "0 0.75rem" }}>
            English
          </button>
          <button type="submit" name="lang" value="hi" className="btn btn-secondary" style={{ minHeight: "2.5rem", padding: "0 0.75rem" }}>
            हिंदी
          </button>
        </form>
      </header>
      <Tabs
        labels={{
          "/home": t("home"),
          "/books": t("books"),
          "/month-end": t("monthEnd"),
          "/pipeline": "Pipeline",
          "/admin": "Admin",
        }}
      />
      <main className="pt-6">{children}</main>
    </div>
  );
}
