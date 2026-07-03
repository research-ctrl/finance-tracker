# Financial Tracker

A low-footprint web app for tracking project cash. Supports **multiple projects**
(55m RoRo-LCT is the first), with three parts:

1. **Dashboard** — charts of outstanding cash, paid-so-far, by category and by month.
2. **Tracker + Vendors** — a category → vendor → line-item hierarchy, fully editable,
   with an **edit-history log** of every change and **payment tracking**: record part
   payments against a line item and the outstanding balance draws down from the principal.
3. **Report viewer** — upload HTML documents (e.g. Pandoc output) and view them in-app on
   desktop or mobile widths.

Built with **Vite + React + TypeScript + Tailwind CSS + Recharts**, backed by **Supabase**
(Postgres + Auth + Storage). Deploys to **Vercel** as a static site.

> Without Supabase env vars it runs in **Local demo mode** (bundled data in the browser,
> no login). With them, it uses the live database and requires an admin login.

---

## Status

- **Database is provisioned** (Supabase project `bctiobongwsqlgflrcmh`): tables, projects,
  payments, the audit-log trigger, single-admin auth (see below), authenticated-only RLS,
  and the public `reports` storage bucket — all loaded, with the 55m RoRo-LCT data.
- **Remaining step:** add the Supabase **anon public** key (Settings → API) to `.env` and to
  Vercel. Until then the app runs in Local demo mode.

```env
VITE_SUPABASE_URL=https://bctiobongwsqlgflrcmh.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key   # <-- add this
VITE_REPORTS_BUCKET=reports
```

## Authentication (single admin)

- On first visit the app shows a **one-time Setup screen** to create the admin account.
- A database trigger **auto-confirms** that first account (no email verification needed) and
  **rejects any further sign-ups** — there is only ever one admin.
- Passwords are hashed (bcrypt) and sessions are JWTs, both handled by Supabase Auth.
- After setup, everyone signs in on the Login screen.

## Local development

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the built dist/ locally
```

## Database migration

Credentials live in `.env` (gitignored). To (re)apply schema + seed — ⚠️ **`seed.sql`
truncates and reloads the tracker data**:

```bash
npm run db:push
```

`schema.sql` is idempotent; `scripts/push-db.mjs` connects via the IPv4 session pooler and
never prints the password.

## Deploy to Vercel

1. Push to GitHub.
2. Vercel → New Project → import. Preset **Vite** (Build `npm run build`, Output `dist`).
3. Add env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_REPORTS_BUCKET`.
   Do **not** add the `PG*` vars (local migration only).
4. Deploy. First load → Setup screen → create the admin.

---

## Data notes

- Bar colours: **Paid** = orange, **Outstanding** = teal, **Milestone (no cash)** = grey,
  **Commitment only** = violet; partly-paid items read as **Partly paid** (amber).
- Each line item has a **principal** (`amount_inr`); **payments** draw it down, and
  *outstanding = principal − payments*. The dashboard's "Future cash needed" sums outstanding.
- Numbers imported verbatim from the sheet; 55m RoRo-LCT outstanding total = **₹2,43,59,596.60**
  (with ₹20,28,420 recorded as already paid).
