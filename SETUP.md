# My Money Manager — Complete Setup & Deployment Guide

## 1. Prerequisites
- Node.js 20+
- A [Supabase](https://supabase.com) account & project
- An [OpenAI](https://platform.openai.com) API key (optional; app includes a real-data rule-based fallback if omitted)
- A [Vercel](https://vercel.com) account for deployment

---

## 2. Supabase Database & Authentication Setup

1. Create a new project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Open **SQL Editor** in your Supabase project, paste the full contents of [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql), and click **Run**.
   - This creates 10 tables (`profiles`, `expenses`, `incomes`, `budgets`, `savings_goals`, `recurring_payments`, `bank_accounts`, `imported_transactions`, `notifications`, `ai_coach_messages`), enables **Row Level Security (RLS)** on all tables, and sets up the `on_auth_user_created` trigger with a default **₹5,000** monthly budget.
3. In **Authentication → Providers**, ensure **Email** is enabled.
4. In **Authentication → URL Configuration**, add your local (`http://localhost:3000/auth/callback`) and production (`https://your-app.vercel.app/auth/callback`) redirect URLs.
5. Copy your **Project URL** and **Anon / Publishable Key** from **Project Settings → API**.

---

## 3. Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Fill in:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key

OPENAI_API_KEY=sk-your-openai-api-key
OPENAI_MODEL=gpt-4o-mini
```

---

## 4. Bank & UPI Integration (India Account Aggregator)

- **Statement Imports (Works immediately):** Go to **Bank Connections** and upload CSV, Excel (`.xlsx` / `.xls`), or digital PDF bank statements. Transactions are hashed (SHA-256) to detect duplicates and auto-categorized.
- **Live Account Aggregator (AA) Sync:** To enable live consent-based bank fetching via an RBI-licensed AA partner (e.g. Setu AA, Finvu, OneMoney), register with the provider and set:
  ```env
  AA_PROVIDER_NAME=Setu AA
  AA_API_BASE_URL=https://fiu-sandbox.setu.co
  AA_CLIENT_ID=your-client-id
  AA_CLIENT_SECRET=your-client-secret
  AA_REDIRECT_URL=https://your-app.vercel.app/bank-connections
  ```
- **Security:** This app never stores UPI PINs, banking passwords, or OTPs.

---

## 5. Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), create an account on `/signup`, and start tracking your ₹5,000 monthly budget.

---

## 6. Deploy to Vercel

1. Push this repository to GitHub.
2. Import the project in [Vercel](https://vercel.com/new).
3. Add all environment variables from `.env.local` in **Vercel → Project Settings → Environment Variables**.
4. Click **Deploy**.
