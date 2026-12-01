import Link from "next/link";
import { readFileSync, readdirSync } from "node:fs";
import { joinWaitlist } from "./waitlist-action";
import { BUSINESS_TYPES } from "@/lib/waitlist";
import { PLANS, PRICING_STATUS } from "@/config/pricing";
import WhatsAppMockup from "@/components/WhatsAppMockup";
import SamplePackTable, { type SampleRow } from "@/components/SamplePackTable";

const WA = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
const MAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

const MSG: Record<string, string> = {
  ok: "Thank you. We have your details.",
  bad: "Please check your name and a 10-digit mobile number.",
  slow: "Too many tries. Please try again later.",
};

const STEPS = [
  ["Send", "Take a photo of the bill, forward a PDF, or say it in a voice note on WhatsApp."],
  ["Read", "Bahi reads the bill and fills in vendor, GST number, date and amounts."],
  ["Check", "Plain checks catch wrong GST numbers, wrong totals and repeated bills. Clear bills are saved. Doubtful ones wait for you."],
  ["Confirm", "You tap Yes or Fix on a short message. At month-end, one tap sends your accountant the pack."],
];

const FAQ: [string, string][] = [
  [
    "Do I need to install anything?",
    "No. You send bills on WhatsApp. There is also a simple web page if someone on your team manages the records.",
  ],
  [
    "Does it file my GST?",
    "No. Bahi prepares your records for your accountant. It does not file returns or give tax advice.",
  ],
  [
    "Is my data safe?",
    "Each bill file is encrypted at rest (AES-256-GCM). Data for one business is stored separately from another. Image links expire and are signed. You can ask us to delete your data; that removes the files and the related rows. Before any real customer bills are collected, the checklist in docs/DPDP_REVIEW.md must be completed with counsel under India’s DPDP Act. WhatsApp message handling follows Meta’s Business Platform rules once the live number is connected.",
  ],
  [
    "Which languages?",
    "The product is built for Hindi, English and Hinglish first: bill photos in those languages, voice notes transcribed for those languages, and web UI strings in English and Hindi. Other Indian languages can be added later through the same translation and speech adapters. The demo you see here uses English UI and sample bills labelled as demo data.",
  ],
];

export default function Landing({ searchParams }: { searchParams: Promise<{ w?: string }> }) {
  return <Page searchParams={searchParams} />;
}

async function Page({ searchParams }: { searchParams: Promise<{ w?: string }> }) {
  const w = (await searchParams).w;

  const files = readdirSync("seed/bills")
    .filter((f) => f.endsWith(".json"))
    .sort()
    .slice(0, 4);

  const sample: SampleRow[] = files.map((f) => {
    const id = f.replace(".json", "");
    const data = JSON.parse(readFileSync("seed/bills/" + f, "utf8"));
    const t = data.truth;
    return {
      id,
      date: t.date,
      vendor: t.vendor,
      gstin: t.gstin,
      invoiceNo: t.invoiceNo,
      total: t.total,
      taxable: t.taxable,
      cgst: t.cgst,
      sgst: t.sgst,
      igst: t.igst,
      category: t.category,
      image: `/demo/${id}.png`,
    };
  });

  const cta = WA ? `https://wa.me/${WA}` : "#waitlist";

  return (
    <div>
      <header className="relative z-20 border-b border-line bg-canvas">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <span className="text-lg font-semibold">Bahi</span>
          <div className="flex items-center gap-2">
            <a href="#how" className="btn btn-secondary hidden sm:inline-flex">
              How it works
            </a>
            <a href="#pricing" className="btn btn-secondary hidden sm:inline-flex">
              Pricing
            </a>
            <Link href="/login" className="btn btn-primary">
              Log in
            </Link>
          </div>
        </div>
      </header>

      {/* Hero: copy + WhatsApp phone mockup */}
      <section className="relative w-full overflow-hidden border-b border-line">
        <img
          src="/hero.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
          aria-hidden
        />
        <div className="absolute inset-0 bg-[#1F2937]/60" aria-hidden />
        <div className="relative z-10 mx-auto grid max-w-5xl items-center gap-8 px-4 py-12 lg:grid-cols-2 lg:py-16">
          <div className="space-y-5 rounded-md bg-canvas p-6 sm:p-8">
            <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">
              Send the bill. Your books are done.
            </h1>
            <p className="text-lg text-slate">
              Photograph a bill on WhatsApp. Bahi reads it, checks it with plain code, and prepares your accountant&apos;s
              month-end pack. It prepares records only. It does not file GST.
            </p>
            <div className="flex flex-wrap gap-3">
              <a href={cta} className="btn btn-primary">
                {WA ? "Try it on WhatsApp" : "Join the waitlist"}
              </a>
              <Link href="/login" className="btn btn-secondary">
                Open the web app
              </Link>
            </div>
            <p className="text-sm text-slate">
              Live WhatsApp number is not public yet. Use the waitlist or log in to the web demo with sample data.
            </p>
          </div>
          <div className="flex justify-center">
            <WhatsAppMockup />
          </div>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-5xl px-4 py-14">
        <h2 className="mb-6 text-2xl font-semibold">How it works</h2>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([h, p], i) => (
            <li key={h} className="rounded-md border border-line bg-white p-5">
              <div className="mb-1 text-sm text-slate">Step {i + 1}</div>
              <div className="text-lg font-semibold">{h}</div>
              <p className="mt-2 text-slate">{p}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-14">
        <h2 className="mb-2 text-2xl font-semibold">What your accountant receives</h2>
        <p className="mb-4 text-slate">
          An Excel file and a CSV with every entry, vendor totals and a tax summary, plus the original bill images. Each
          line links back to its bill. Click Open bill to see the original image beside the extracted fields.
        </p>
        <figure>
          <SamplePackTable rows={sample} />
          <figcaption className="mt-2 text-sm text-slate">
            Demo data · fictional sample bills · not real customer data
          </figcaption>
        </figure>
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-14">
        <h2 className="mb-4 text-2xl font-semibold">Questions</h2>
        <div className="divide-y divide-line rounded-md border border-line bg-white">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group p-4">
              <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 font-semibold">
                <span>{q}</span>
                <span className="text-slate group-open:hidden" aria-hidden>
                  +
                </span>
                <span className="hidden text-slate group-open:inline" aria-hidden>
                  −
                </span>
              </summary>
              <p className="mt-2 text-slate">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-5xl px-4 pb-14">
        <h2 className="mb-1 text-2xl font-semibold">Pricing</h2>
        <p className="mb-4 text-amber">{PRICING_STATUS}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {PLANS.map((p) => (
            <div key={p.name} className="rounded-md border border-line bg-white p-5">
              <div className="font-semibold">{p.name}</div>
              <div className="mt-1 text-xl font-semibold">{p.price}</div>
              <div className="text-slate">{p.note}</div>
              <ul className="mt-3 space-y-1 text-slate">
                {p.items.map((i) => (
                  <li key={i}>· {i}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section id="waitlist" className="mx-auto max-w-5xl px-4 pb-14">
        <h2 className="mb-4 text-2xl font-semibold">Join the waitlist</h2>
        <form action={joinWaitlist} className="max-w-md space-y-4">
          <label className="block">
            Your name
            <input
              name="name"
              required
              autoComplete="name"
              className="mt-1 block min-h-12 w-full rounded-md border border-line bg-white px-3"
            />
          </label>
          <label className="block">
            Mobile number
            <input
              name="phone"
              required
              inputMode="tel"
              autoComplete="tel"
              className="mt-1 block min-h-12 w-full rounded-md border border-line bg-white px-3"
            />
          </label>
          <label className="block">
            Type of business
            <select
              name="businessType"
              required
              className="mt-1 block min-h-12 w-full rounded-md border border-line bg-white px-3"
            >
              {BUSINESS_TYPES.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </label>
          <p className="text-sm text-slate">We use these details only to contact you about Bahi.</p>
          <button type="submit" className="btn btn-primary btn-block">
            Join the waitlist
          </button>
          {w && (
            <p role={w === "ok" ? "status" : "alert"} className={w === "ok" ? "" : "text-err"}>
              {MSG[w]}
            </p>
          )}
        </form>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-slate">
          <div className="space-y-1 text-sm">
            {MAIL ? (
              <p>
                Contact:{" "}
                <a className="underline" href={`mailto:${MAIL}`}>
                  {MAIL}
                </a>
              </p>
            ) : (
              <p>
                Contact: use the waitlist form above. A public support email will be published when the live WhatsApp
                number is ready.
              </p>
            )}
            <p className="text-slate">Bahi prepares records only. It does not file GST or give tax advice.</p>
          </div>
          <Link href="/privacy" className="btn btn-secondary">
            Privacy
          </Link>
        </div>
      </footer>
    </div>
  );
}
