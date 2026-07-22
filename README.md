# Busiquip Digital Transformation Survey

A branded survey form (`public/index.html`) with a small backend
(`server.js`) that saves every completed response — as a PDF plus its
details — directly on the server. No email is involved. You view and
download responses anytime from a private, password-protected `/admin`
page.

## How it works

- A company fills out the form.
- On submit, the browser builds a branded PDF of their answers and
  **downloads it automatically** to their device.
- The same PDF is uploaded to `/submit-survey` on your server, which saves
  it under `data/pdfs/` along with an entry (company, respondent, email,
  phone, timestamp) in `data/responses.json`.
- You open `/admin` (password-protected), see every submission in a table,
  and download any individual PDF — or export everything as a CSV.

## Setup (one-time)

1. Install [Node.js](https://nodejs.org) if you don't already have it.
2. Open this folder in VS Code, then open a terminal (``Ctrl+` ``) and run:
   ```
   npm install
   ```
3. Copy `.env.example` to a new file named `.env`:
   ```
   cp .env.example .env
   ```
4. Open `.env` and set a real admin password:
   ```
   ADMIN_PASSWORD=choose-a-strong-password-here
   ```
   Never commit `.env` to git — it's already excluded via `.gitignore`.
5. Start the app:
   ```
   npm start
   ```
6. Open **http://localhost:3000** — that's the survey.
7. Open **http://localhost:3000/admin** — your browser will prompt for a
   username (anything works) and password (whatever you set as
   `ADMIN_PASSWORD`). That's your dashboard of every response, with
   download links and a CSV export button.

## Deploying so others can fill it in from anywhere

Three deployment paths are already configured in this folder — pick
whichever host you prefer. In all cases, set `ADMIN_PASSWORD` in the host's
environment variable dashboard, not in a committed `.env` file.

### Option A — Render (`render.yaml`)
1. Push this folder to a GitHub repo.
2. In Render: **New → Blueprint**, point it at the repo. It reads
   `render.yaml` automatically.
3. Render will prompt you for `ADMIN_PASSWORD` — set it there, not in git.
4. Deploy. Your survey is live at the `.onrender.com` URL Render gives you,
   and `/admin` on that same URL is your dashboard.

### Option B — Railway (`railway.json` / `Procfile`)
1. Push this folder to a GitHub repo.
2. In Railway: **New Project → Deploy from GitHub repo**, select it.
3. Add `ADMIN_PASSWORD` under the service's **Variables** tab.
4. Railway assigns a public URL under **Settings → Networking**.

### Option C — Any container host (`Dockerfile`)
Works on Fly.io, DigitalOcean App Platform, a company VPS, AWS/GCP/Azure, etc.
```
docker build -t busiquip-survey .
docker run -p 3000:3000 \
  -e ADMIN_PASSWORD=choose-a-strong-password-here \
  busiquip-survey
```

## ⚠️ Important: persistent storage on free hosting tiers

Render's (and many other hosts') **free** web service plans do **not**
include a persistent disk. That means files written to `data/` can be wiped
whenever the service restarts or redeploys — you'd lose stored responses.

To keep responses safely:
- **Best option**: attach a persistent disk to your service (Render, Railway,
  and most hosts offer this as a small paid add-on) and point `DATA_DIR` at
  that mounted volume.
- **Lighter option**: periodically export everything from `/admin` (the
  "Export CSV" button, plus downloading individual PDFs) before any redeploy,
  so you always have an off-server backup.
- For anything mission-critical, consider swapping the JSON-file storage in
  `server.js` for a real database (e.g. Postgres, which Render/Railway both
  offer as an add-on) — ask if you'd like help wiring that up.
