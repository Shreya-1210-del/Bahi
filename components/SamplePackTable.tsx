"use client";

import { useState } from "react";
import { inr } from "@/lib/fmt";

export type SampleRow = {
  id: string;
  date: string;
  vendor: string;
  gstin: string;
  invoiceNo?: string;
  total: number;
  taxable?: number;
  cgst?: number;
  sgst?: number;
  igst?: number;
  category?: string;
  image: string;
};

export default function SamplePackTable({ rows }: { rows: SampleRow[] }) {
  const [open, setOpen] = useState<SampleRow | null>(null);

  return (
    <div>
      <div className="overflow-x-auto rounded-md border border-line bg-white">
        <table className="w-full text-left">
          <thead className="text-slate">
            <tr>
              <th className="p-3">Date</th>
              <th className="p-3">Vendor</th>
              <th className="p-3">GSTIN</th>
              <th className="p-3 text-right">Total</th>
              <th className="p-3">Bill</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.id} className="border-t border-line">
                <td className="p-3">{b.date}</td>
                <td className="p-3">{b.vendor}</td>
                <td className="p-3">{b.gstin}</td>
                <td className="p-3 text-right">{inr(b.total)}</td>
                <td className="p-3">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ minHeight: "2.25rem", padding: "0 0.75rem", fontSize: "0.875rem" }}
                    onClick={() => setOpen(b)}
                  >
                    Open bill
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Bill detail"
          onClick={() => setOpen(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-3xl overflow-auto rounded-md border border-line bg-canvas p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="font-semibold">{open.vendor}</h3>
              <button type="button" className="btn btn-secondary" onClick={() => setOpen(null)}>
                Close
              </button>
            </div>
            <p className="mb-3 text-sm text-slate">Demo data · fictional sample bill</p>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-md border border-line bg-white p-2">
                <img
                  src={open.image}
                  alt={`Original bill from ${open.vendor}`}
                  className="h-auto w-full object-contain"
                />
              </div>
              <dl className="space-y-2 rounded-md border border-line bg-white p-4 text-sm">
                <div><dt className="text-slate">Vendor</dt><dd className="font-semibold">{open.vendor}</dd></div>
                <div><dt className="text-slate">GSTIN</dt><dd>{open.gstin}</dd></div>
                <div><dt className="text-slate">Invoice no</dt><dd>{open.invoiceNo ?? "—"}</dd></div>
                <div><dt className="text-slate">Date</dt><dd>{open.date}</dd></div>
                <div><dt className="text-slate">Taxable</dt><dd>{open.taxable != null ? inr(open.taxable) : "—"}</dd></div>
                <div><dt className="text-slate">CGST / SGST / IGST</dt><dd>{inr(open.cgst ?? 0)} / {inr(open.sgst ?? 0)} / {inr(open.igst ?? 0)}</dd></div>
                <div><dt className="text-slate">Total</dt><dd className="font-semibold">{inr(open.total)}</dd></div>
                <div><dt className="text-slate">Category</dt><dd>{open.category ?? "—"}</dd></div>
              </dl>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
