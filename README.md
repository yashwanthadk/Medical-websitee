# Medical Report Analyzer (Prototype)

A calm, plain-language educational web app that helps adults understand the terminology printed in their own blood reports. It is **not** a diagnostic tool, triage tool, or replacement for a qualified healthcare professional.

- **Blood report:** Full workflow (Consent → Upload → Editable Review → Plain-language Explanation, Review Flags, Questions for Your Doctor, Print/PDF & Text Export).
- **X-ray:** Printed report text mode (Step 1 text-only read → Editable Review → Step 2 plain-language explanation of printed measurements and written report text). Keeps the badge **"AI interpretation of images: not yet enabled."** and never interprets the X-ray picture itself.
- **ECG:** Printed report text mode (reads printed measurements such as HR, PR, QRS, QT, QTc and written report text only). Keeps the badge **"AI interpretation of images: not yet enabled."** and never interprets the waveform itself.

## How to Run Locally

```bash
npm install
npm run dev
```

The app runs at `http://localhost:3000`.

To build for production preview:

```bash
npm run build
npm start
```

## How to Add Your Gemini API Key

1. Copy `.env.example` to `.env` (or configure secrets in your hosting environment).
2. Set:

```env
GEMINI_API_KEY="your-real-gemini-api-key"
```

3. Restart the dev server (`npm run dev`).

The key is read **only on the server** inside `server.ts` (`/api/extract` and `/api/explain`). It is never exposed to the browser bundle.

## What Mock Mode Does

If `GEMINI_API_KEY` is missing or left as the placeholder `"MY_GEMINI_API_KEY"`, the app automatically runs in **Mock Mode**:

- Uploading any valid PDF, JPG, or PNG blood report (or clicking **"Try sample blood report"**) returns a realistic sample blood panel with:
  - Within-range and outside-range results
  - A low-confidence row requiring manual review/confirmation
  - A missing unit and missing reference range (shown as **"Not found"** and **"Cannot determine from this report."**)
  - An unreadable section flag
- Explanations, doctor questions, and review flags dynamically adapt to any edits you make on the Review screen.

## Connecting Supabase (Auth + Postgres Database)

To save accounts, consent records, reports, and feedback in your Supabase project:

1. Add these environment variables in your host's **Settings > Secrets** panel (or local `.env`):

```env
VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="sb_publishable_YOUR_KEY"
```

2. Open your Supabase Dashboard → **SQL Editor** and run `/supabase/schema.sql` once. This creates `public.consents`, `public.reports`, and `public.feedback` with Row Level Security (RLS) so each signed-in user can only read, write, update, and delete their own records.
3. Restart the app. Signed-in users automatically sync all data to Supabase, while Guest Mode stays local to the browser.

## Production Steps Still Required Before Real Use

This repository is a prototype demonstration. Before serving real patients or clinical documents, you must add:

1. **Server-side authentication:** Replace the client-side prototype auth module (`src/lib/auth.ts`) with a secure server-side auth provider (such as Supabase Auth or a dedicated FastAPI auth service) using HTTP-only secure session cookies or short-lived tokens.
2. **Password hashing & credential protection:** Hash passwords strictly on the server with a slow adaptive algorithm (Argon2id or bcrypt). Never store passwords or credential verifiers in `localStorage`.
3. **MFA for reviewer accounts:** Enforce multi-factor authentication (MFA) and strict role-based access control (RBAC) for all clinician/reviewer queue accounts.
4. **Email verification:** Require email ownership verification before activating accounts or displaying saved clinical documents.
5. **Password reset by email:** Implement time-limited, single-use password reset links delivered by email.
6. **Privacy notice reviewed by counsel:** Have legal counsel review and approve the privacy notice, terms of use, and informed consent wording for the jurisdictions you serve.
7. **Retention and deletion policy:** Replace browser `localStorage` with encrypted-at-rest cloud storage, publish a clear data retention schedule, and provide auditable permanent deletion workflows for reports and accounts.
8. **Hardened server-side AI & compliance:** Add authentication, rate limiting, malware scanning on uploads, clinical validation (including error-rate benchmarking before enabling image/waveform interpretation), and regulatory compliance review (HIPAA, GDPR, FDA SaMD / MDR, and provider BAAs).
