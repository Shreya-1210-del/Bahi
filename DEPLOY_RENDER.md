# Deploy Bahi on Render

## Option A — Docker (recommended)

1. Push this `bahi` folder to a GitHub/GitLab repo.
2. In [Render Dashboard](https://dashboard.render.com) → **New** → **Web Service**.
3. Connect the repo. Root directory: leave blank if the repo is only `bahi`, or set to `bahi` if the app is in a subfolder.
4. Settings:
   - **Runtime:** Docker
   - **Instance:** Free (or Starter)
   - **Health check path:** `/`
5. Environment variables (Environment tab):

| Key | Value |
|-----|--------|
| `BAHI_READER` | `fixture` |
| `BAHI_DEMO` | `1` |
| `BAHI_DEV_OTP` | `123456` (change for anything beyond a private demo) |
| `BAHI_FILE_KEY` | long random string (Render can generate) |
| `BAHI_URL_SECRET` | long random string (Render can generate) |
| `BAHI_STORAGE_DIR` | `/app/.storage` |
| `NODE_ENV` | `production` |

6. Deploy. Open `https://<your-service>.onrender.com`.
7. Log in with any 10-digit phone + `BAHI_DEV_OTP`.

### Blueprint
If the repo contains `render.yaml` at the root (copy it next to the Dockerfile), use **New → Blueprint** and apply.

## Option B — Node native (no Docker)

1. **Build command:** `npm install && npm run build`
2. **Start command:** `npm start`
3. Same env vars as above; set `BAHI_STORAGE_DIR=/tmp/bahi-storage`.
4. Node version: `22` (set in Render → Environment → Node Version, or add `engines` in package.json).

## Notes for the hackathon demo

- Free tier spins down after idle; first request can take ~30–60s.
- File storage is **ephemeral** — uploads reset on redeploy. Demo seed reloads when `BAHI_DEMO=1`.
- Data is in-memory per instance — fine for demo, not multi-instance production.
- Do not put real customer bills on a public free service without DPDP review.
- WhatsApp webhook URL later: `https://<your-service>.onrender.com/api/whatsapp`

## Local check before push

```bash
docker build -t bahi .
docker run --rm -p 3000:3000 \
  -e BAHI_READER=fixture -e BAHI_DEMO=1 -e BAHI_DEV_OTP=123456 \
  -e BAHI_FILE_KEY=dev-file-key-32chars-minimum-xx \
  -e BAHI_URL_SECRET=dev-url-secret-32chars-minimum-x \
  bahi
```
