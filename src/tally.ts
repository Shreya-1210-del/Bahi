/**
 * Optional TallyPrime importable XML (isolated module).
 * Only use if interviews ask for it. Output is a simple voucher XML
 * that many Tally users can import via Tally.ERP 9 / TallyPrime XML import.
 * This is not a full Tally integration and is marked optional in the project plan.
 */
import type { BillRow } from "../lib/store.ts";

function esc(s: string | null | undefined): string {
  return (s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Build a minimal Tally XML for purchase vouchers from posted bills. */
export function makeTallyXml(rows: BillRow[], companyName = "My Company"): string {
  const vouchers = rows
    .filter((b) => b.status === "posted")
    .map((b) => {
      const e = b.ext;
      const date = (e.date ?? "20260401").replace(/-/g, "");
      const amount = (e.total ?? 0).toFixed(2);
      const taxable = (e.taxable ?? 0).toFixed(2);
      return `
  <VOUCHER VCHTYPE="Purchase" ACTION="Create">
    <DATE>${date}</DATE>
    <NARRATION>Bahi import: ${esc(e.invoiceNo)} ${esc(e.vendor)}</NARRATION>
    <VOUCHERTYPENAME>Purchase</VOUCHERTYPENAME>
    <PARTYLEDGERNAME>${esc(e.vendor)}</PARTYLEDGERNAME>
    <ALLLEDGERENTRIES.LIST>
      <LEDGERNAME>${esc(e.vendor)}</LEDGERNAME>
      <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE>
      <AMOUNT>-${amount}</AMOUNT>
    </ALLLEDGERENTRIES.LIST>
    <ALLLEDGERENTRIES.LIST>
      <LEDGERNAME>Purchase Account</LEDGERNAME>
      <ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE>
      <AMOUNT>${taxable}</AMOUNT>
    </ALLLEDGERENTRIES.LIST>
  </VOUCHER>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${esc(companyName)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
        <TALLYMESSAGE xmlns:UDF="TallyUDF">${vouchers}
        </TALLYMESSAGE>
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>
`;
}
