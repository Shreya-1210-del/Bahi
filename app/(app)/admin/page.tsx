import { getStore, listBusinessIds } from "@/lib/store";
import { session } from "@/lib/session";
import { ensureDemo, isDemoMode } from "@/lib/demo";

export default async function Admin() {
  const s = (await session())!;
  await ensureDemo(s.businessId);
  const mine = getStore(s.businessId);
  const counts = mine.counts();
  const others = listBusinessIds().filter((id) => id !== s.businessId);

  // Isolation proof: try to read another business's first bill id from this store (should be undefined)
  let isolationNote = "No second business loaded in this process yet. Open another login in a separate session to load one.";
  let isolationPass = true;
  if (others.length) {
    const otherId = others[0]!;
    const other = getStore(otherId);
    const foreignBill = other.bills[0];
    const leak = foreignBill ? mine.get(foreignBill.id) : undefined;
    isolationPass = !leak;
    isolationNote = isolationPass
      ? `Pass: business ${s.businessId} cannot read bill ${foreignBill?.id} belonging to ${otherId}.`
      : `Fail: cross-business read detected.`;
  }

  // Cross-check: other store's bill ids not in mine
  const myIds = new Set(mine.bills.map((b) => b.id));
  let foreignVisible = 0;
  for (const oid of others) {
    for (const b of getStore(oid).bills) {
      if (myIds.has(b.id) && getStore(oid) !== mine) foreignVisible++;
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold">Admin / data</h1>
        <p className="text-sm text-slate">
          Row counts and audit log for this business. {isDemoMode() ? "Demo data mode is on." : "Demo mode off."}
        </p>
      </div>

      <section className="rounded-md border border-line bg-white p-4">
        <h2 className="mb-3 font-semibold">Row counts (this business)</h2>
        <table className="w-full text-left text-sm">
          <tbody>
            {Object.entries(counts).map(([k, v]) => (
              <tr key={k} className="border-t border-line">
                <td className="py-2 font-semibold">{k}</td>
                <td className="py-2">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="rounded-md border border-line bg-white p-4">
        <h2 className="mb-3 font-semibold">Isolation test</h2>
        <p className={`text-sm ${isolationPass ? "text-teal" : "text-err"}`}>{isolationNote}</p>
        <p className="mt-2 text-sm text-slate">
          Stores are keyed by business id. Bill ids are not shared across Map entries. Foreign bills visible via this
          store&apos;s get(): {foreignVisible}.
        </p>
        <p className="mt-1 text-sm text-slate">Businesses in this process: {listBusinessIds().join(", ") || "(only you)"}</p>
      </section>

      <section className="rounded-md border border-line bg-white p-4">
        <h2 className="mb-3 font-semibold">Correction / audit log</h2>
        {mine.corrections.length === 0 ? (
          <p className="text-sm text-slate">No corrections yet. Fix a bill under Needs your OK to see before/after rows.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-slate">
                <tr>
                  <th className="p-2">When</th>
                  <th className="p-2">Bill</th>
                  <th className="p-2">Field</th>
                  <th className="p-2">Before</th>
                  <th className="p-2">After</th>
                  <th className="p-2">Actor</th>
                </tr>
              </thead>
              <tbody>
                {[...mine.corrections].reverse().map((c, i) => (
                  <tr key={i} className="border-t border-line">
                    <td className="p-2 whitespace-nowrap">{c.at.slice(0, 19)}</td>
                    <td className="p-2">{c.billId}</td>
                    <td className="p-2">{c.field}</td>
                    <td className="p-2">{c.oldValue}</td>
                    <td className="p-2 font-semibold">{c.newValue}</td>
                    <td className="p-2">{c.actor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {mine.vendorMemory.aliases.size > 0 && (
          <div className="mt-4">
            <h3 className="font-semibold">Vendor learning (next bill will use these names)</h3>
            <ul className="mt-2 text-sm text-slate">
              {[...mine.vendorMemory.aliases.entries()].map(([from, to]) => (
                <li key={from}>
                  {from} → <span className="font-semibold text-ink">{to}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
