# Bahi

WhatsApp-first bookkeeping assistant for small Indian businesses. A shop owner sends a bill (photo, PDF or voice note). Bahi reads it, checks it with plain code, saves clear bills, asks for one tap on doubtful ones, and prepares a month-end pack for the accountant. It prepares records only. It does not file GST or give tax advice.

Source of truth: `Bahi_Project_Plan.pdf` (attached separately or in docs). Figures marked ASSUMPTION (prices) stay editable in `config/pricing.ts`.

## Status

**Demo / Round-1 ready.** All five phases of the brief are implemented for offline and fixture-driven use:

| Phase | What works |
|-------|------------|
| 1 Core engine | Extraction adapters, deterministic validation (GSTIN, arithmetic, date, duplicate, amount), routing (posted / needs_ok / failed), correction log |
| 2 Web app | Home (Add bill + Needs your OK + month summary), Books (table + detail with original image), Month-end (Create pack), phone + OTP login |
| 3 Landing | Hero, how it works, accountant pack preview, FAQ, pricing from config, waitlist form |
| 4 WhatsApp | Full webhook flow (signature, consent, photo/PDF/voice, Yes/Fix, language, opt-out, delete-my-data), weekly summary text |
| 5 Exports & polish | Excel + CSV + images ZIP with signed links back to originals; optional Tally XML (`BAHI_TALLY=1`); encrypted local storage; seed of 10 fictional bills; unit + integration tests |

**Still external / production-only (adapters ready, keys not required for demo):**

- Live vision model and speech-to-text (set `BAHI_VISION_*` / `BAHI_STT_*`)
- Live WhatsApp Cloud API (set `WHATSAPP_*`)
- Real SMS OTP (currently `BAHI_DEV_OTP`)
- Postgres repository (schema + RLS in `migrations/`; runtime is in-memory per process)
- Durable queue (in-process today; swap for pg-boss / Service Bus)
- S3 / Azure Blob driver (local encrypted disk today; same `put`/`get` interface)
- Sunday digest cron (function exists; schedule outside the app)
- Full accountant multi-business seat UI (role stub present)

Never invents customer numbers, testimonials or live stats. Evaluation script reports measured numbers only.

## Run the demo (no API keys needed)

Needs Node 22+.

```bash
npm install
cp .env.example .env
# Edit .env:
#   BAHI_READER=fixture
#   BAHI_DEMO=1
#   BAHI_FILE_KEY=<long random>
#   BAHI_URL_SECRET=<long random>
#   BAHI_DEV_OTP=123456
npm run dev
# open http://localhost:3000
```

Log in with any 10-digit number and the OTP above. The 10 sample bills load: some posted, some under “Needs your OK”. Confirm or edit one, open a Books row to see the original image, then Month-end → Create pack for the ZIP (Excel, CSV, images, clickable “Open bill” links).

## Commands

- `npm test` — unit + integration (validation, routing, webhook → posted entry, storage, pack, waitlist)
- `npm run eval` — evaluation table on seed bills (routing). For real accuracy put `name.jpg` + `name.truth.json` in a folder and set vision env vars.
- `npm run seed` — rewrite fixture metadata
- `python3 scripts/make_bill_images.py` — redraw sample bill images

## Models and APIs

No model name is hard-coded. Configure in `.env`:

- Bill reading: `BAHI_VISION_MODEL`, `BAHI_VISION_KEY`, optional `BAHI_VISION_URL` (Anthropic Messages style). Adapter: `src/adapters/vision.ts`. Strict JSON schema in `src/core/schema.ts`.
- Speech-to-text (Hindi / English / Hinglish): `BAHI_STT_URL`, `BAHI_STT_MODEL`, `BAHI_STT_KEY`. Adapter: `src/adapters/stt.ts`.
- WhatsApp Business Platform Cloud API: `WHATSAPP_*`. Webhook: `/api/whatsapp`.
- Optional Tally XML in the pack: `BAHI_TALLY=1`.

Record the models you actually use before sharing results.

## Architecture

- `src/core` — pure validation + routing (no AI)
- `src/whatsapp` — webhook, signature, conversation
- `src/adapters` — vision, STT, WhatsApp send (swappable)
- `lib/store.ts` — in-memory repository (same surface a Postgres store will use)
- `lib/storage.ts` — AES-256-GCM files, per-business folders, signed URLs
- `lib/pack.ts` — Excel + CSV + images (+ optional Tally)
- `migrations/` — Postgres schema with row-level security ready

## Design

Strict tokens from the project plan: Canvas `#F6F6F3`, Ink `#1F2937`, Slate `#475569`, Line `#E2E4E8`, Teal `#2F6F6B`, Amber `#B7791F`. Inter / system font, regular + semibold only. No gradients, no heavy shadows, no emoji, no “powered by AI” badges. Plain words: “Needs your OK”.

## Security & privacy

Webhook signature verification, rate limits, input validation, encrypted files at rest, per-business isolation, signed expiring image URLs, correction audit log, delete-on-request that removes rows and files. Complete `docs/DPDP_REVIEW.md` with counsel before any real customer bills. Draft privacy page at `/privacy`.

## Deploy notes

**Azure:** Docker image → ACR → Container Apps / App Service. Azure Database for PostgreSQL (run migrations), Blob Storage (add driver), Key Vault, Meta webhook to `https://…/api/whatsapp`. Replace in-process queue with Service Bus or pg-boss.

**Fly.io / any container:** `fly launch`, volume at `/data/files`, `BAHI_STORAGE_DIR=/data/files`, managed Postgres, secrets via `fly secrets set`.

## Acceptance (demo)

A first-time user can:

1. Send / upload a bill photo (or use the seeded samples),
2. See a correct entry or a one-tap “Needs your OK”,
3. Confirm or fix with a single action,
4. Download a month-end Excel pack that contains a clickable link back to the original bill image,

all in under five minutes with no external help, using only the fixture reader and local storage.


## Demo data & evaluation (hackathon)

```bash
npm run seed          # 3 fictional businesses, ~150 bills, ~10% faults → seed/demo/
npm run eval          # synthetic accuracy table (real column empty until you add permissioned bills)
BAHI_DEMO=1 npm run dev
```

- **Demo data** banner appears when `BAHI_DEMO=1`. **Reset demo** reloads synthetic bills.
- Pipeline tab: received → JSON → each check → route decision.
- Admin tab: row counts, correction audit log, isolation note.
- Correcting a vendor name stores learning for the next matching OCR string.
- Month-end pack: Excel with Open-bill hyperlinks + CSV + images (optional Tally: `BAHI_TALLY=1`).

All accuracy numbers are computed by `npm run eval` for that run only. Synthetic results must not be presented as real-world proof.
