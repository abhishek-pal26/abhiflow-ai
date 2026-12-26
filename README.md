# AbhiFlow AI (`v1.2` — Vercel & Local Ready)

Zero-login, high-security AI workspace for **Office Operations** (Tally Prime, GST logic notes, Excel/Sheets formulas, emails) and **General Working** tasks powered by **Google AI Studio (Gemini API)**.

Zero external npm packages needed — deploys cleanly on **Vercel** in seconds and also runs locally with Node.js 18+.

---

## Option A: Deploy on Vercel via Private GitHub Repo (No software install needed on laptop)

1. Extract `abhiflow-ai-vercel.zip`.
2. Go to [github.com](https://github.com) -> click **New repository** -> name it `abhiflow-ai` -> select **Private** -> click **Create repository**.
3. Click **uploading an existing file** -> drag and drop all files & folders **inside** `abhiflow-ai-vercel/` (`api/`, `public/`, `vercel.json`, `package.json`, `local-server.js`, `.env.example`, `.gitignore`, `README.md`) -> click **Commit changes**.
   - Make sure you **never** upload a `.env` file with your API key.
4. Go to [vercel.com](https://vercel.com) -> **Add New -> Project** -> Import `abhiflow-ai`.
5. Before clicking Deploy, expand **Environment Variables** and add:
   - Key: `GEMINI_API_KEY` | Value: *(your Google AI Studio API key)*
   - Key: `GEMINI_MODEL` | Value: `gemini-2.5-flash`
6. Click **Deploy** — your HTTPS live URL will be ready in ~20 seconds.

---

## Option B: Deploy on Vercel WITHOUT GitHub (Using Vercel CLI)

*(Requires Node.js 18+ on your PC/laptop)*

1. Extract `abhiflow-ai-vercel.zip` and open Command Prompt inside the `abhiflow-ai-vercel` folder.
2. Run:
   ```bash
   npx vercel
   ```
3. Login when prompted and press Enter for the default project prompts.
4. Add your API key in Vercel Dashboard -> Project -> **Settings -> Environment Variables** (`GEMINI_API_KEY`).
5. Push live to production:
   ```bash
   npx vercel --prod
   ```

---

## Option C: Run Locally (Zero `npm install` needed!)

1. Copy `.env.example` to `.env` and paste your `GEMINI_API_KEY`.
2. Run:
   ```bash
   npm start
   ```
3. Open `http://localhost:3000` in Chrome.

---

## Security Notes
- `GEMINI_API_KEY` stays strictly server-side inside `api/chat.js`.
- Security headers (CSP, `nosniff`, `DENY`, `no-referrer`, HSTS) are enforced via `vercel.json`.
- Set a daily spend cap / billing alert in Google AI Studio / Google Cloud Console as an additional safeguard beyond serverless per-instance rate limiting.
