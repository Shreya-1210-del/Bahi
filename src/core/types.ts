export type Conf = Record<string, number>;
export interface Extraction {
  vendor: string | null; gstin: string | null; invoiceNo: string | null;
  date: string | null; // ISO yyyy-mm-dd
  taxable: number | null; cgst: number; sgst: number; igst: number; total: number | null;
  category: string | null; confidence: Conf; direction?: "money_in" | "money_out";
}
export interface Check { id: string; ok: boolean; hard?: boolean; reason?: string }
export type Status = "posted" | "needs_ok" | "failed";
export interface Decision { status: Status; checks: Check[]; reasons: string[] }
/** One adapter interface so the vision model can be swapped. */
export interface BillReader { name: string; read(file: Uint8Array | string): Promise<Extraction>; readText?(text: string): Promise<Extraction> }
