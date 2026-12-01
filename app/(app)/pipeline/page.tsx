import Link from "next/link";
import { getT } from "@/lib/i18n";
import { getStore } from "@/lib/store";
import { session } from "@/lib/session";
import { ensureDemo } from "@/lib/demo";
import { inr } from "@/lib/fmt";

export default async function Pipeline({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const t = await getT();
  const s = (await session())!;
  await ensureDemo(s.businessId);
  const st = getStore(s.businessId);
  const { id } = await searchParams;
  const rows = [...st.bills].reverse().slice(0, 40);
  const selected = (id && st.get(id)) || rows[0] || null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold">Live pipeline</h1>
        <p className="text-sm text-slate">
          Received → extracted fields → each check → routing. Demo data when BAHI_DEMO=1.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-md border border-line bg-white">
          <div className="border-b border-line p-3 font-semibold">Recent bills</div>
          <ul className="max-h-[28rem] divide-y divide-line overflow-auto">
            {rows.map((b) => (
              <li key={b.id}>
                <Link
                  href={`/pipeline?id=${b.id}`}
                  className={`block p-3 hover:bg-canvas ${selected?.id === b.id ? "bg-canvas" : ""}`}
                >
                  <div className="flex justify-between gap-2">
                    <span className="truncate font-semibold">{b.ext.vendor ?? "—"}</span>
                    <StatusPill status={b.status} />
                  </div>
                  <div className="text-sm text-slate">
                    {b.ext.date} · {inr(b.ext.total)}
                  </div>
                </Link>
              </li>
            ))}
            {rows.length === 0 && <li className="p-4 text-slate">No bills yet.</li>}
          </ul>
        </div>

        <div className="space-y-3">
          {!selected ? (
            <p className="text-slate">Select a bill.</p>
          ) : (
            <>
              <Section title="1. Received">
                <p className="text-sm">
                  File: <span className="font-semibold">{selected.fileName}</span>
                </p>
                <p className="text-sm text-slate">{selected.createdAt}</p>
              </Section>

              <Section title="2. Extracted JSON">
                <pre className="overflow-x-auto rounded border border-line bg-canvas p-3 text-xs">
                  {JSON.stringify(selected.rawRead ?? selected.ext, null, 2)}
                </pre>
                {selected.learningApplied?.length ? (
                  <p className="mt-2 text-sm text-slate">
                    Vendor learning applied:{" "}
                    {selected.learningApplied.map((a) => `${a.from} → ${a.to}`).join("; ")}
                  </p>
                ) : null}
              </Section>

              <Section title="3. Checks">
                <ul className="space-y-1">
                  {(selected.checks ?? []).map((c) => (
                    <li key={c.id} className="flex items-start gap-2 text-sm">
                      <span className={c.ok ? "font-semibold text-teal" : "font-semibold text-amber"}>
                        {c.ok ? "Pass" : "Fail"}
                      </span>
                      <span>
                        <span className="font-semibold">{c.id}</span>
                        {!c.ok && c.reason ? <span className="text-amber"> — {c.reason}</span> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              </Section>

              <Section title="4. Routing">
                <StatusPill status={selected.status} />
                {selected.reasons.length > 0 && (
                  <ul className="mt-2 list-inside list-disc text-sm text-amber">
                    {selected.reasons.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                )}
                <p className="mt-2 text-sm text-slate">
                  {selected.status === "posted" && "Posted automatically — no owner tap needed."}
                  {selected.status === "needs_ok" && "Held for one-tap confirmation."}
                  {selected.status === "failed" && "Ask for a clearer photo or re-send."}
                </p>
              </Section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-line bg-white p-4">
      <h2 className="mb-2 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function StatusPill({ status }: { status: string }) {
  const cls =
    status === "posted"
      ? "bg-teal text-white"
      : status === "needs_ok"
        ? "bg-amber text-white"
        : "bg-err text-white";
  return <span className={`rounded px-2 py-0.5 text-xs font-semibold ${cls}`}>{status}</span>;
}
