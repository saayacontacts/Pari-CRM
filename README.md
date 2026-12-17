# PARI COLLECTION CRM — Free Supabase + Netlify Full-Stack App

Full-stack customer acquisition, WhatsApp Click-to-Chat marketing, and offline store coupon CRM for **Pari Collection** (women's fashion boutique).

---

## 100% Free-Tier Stack

- **Database**: Free-tier **Supabase PostgreSQL** (`supabase/schema.sql`), accessed exclusively server-side via `server/supabaseStore.ts` and `netlify/functions/api.mjs` using `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Includes an automatic local JSON fallback (`data/pari-crm-db.json`) during preview before Supabase secrets are added.
- **Hosting**: Free-tier **Netlify** (`netlify.toml` routes `/api/*` to `/.netlify/functions/api/:splat` and `/*` to `/index.html`).
- **WhatsApp**: Zero-cost official `wa.me` Click-to-Chat links (no paid WhatsApp Business API required).

---

## Free Supabase Setup (5 Minutes)

1. Create a free project at [supabase.com](https://supabase.com) (no credit card required).
2. In your Supabase Dashboard, open **SQL Editor → New Query**, paste the contents of `supabase/schema.sql`, and click **Run**.
   - This creates `customers`, `campaigns`, `coupons`, `purchases`, `store_settings`, and `audit_logs` with Row Level Security (RLS) enabled so direct public browser tampering is blocked.
3. Open **Project Settings → API** in Supabase and copy:
   - **Project URL** → `SUPABASE_URL`
   - **service_role secret key** → `SUPABASE_SERVICE_ROLE_KEY` *(keep strictly server-side!)*
4. Add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`, and `WHATSAPP_SHOP_NUMBER` in:
   - AI Studio **Secrets** panel (for live preview here), AND/OR
   - **Netlify Site Settings → Environment Variables** (for free Netlify hosting).

---

## Free Netlify Deployment

1. Push this repository to GitHub/GitLab/Bitbucket.
2. In Netlify, click **Add new site → Import an existing project**.
3. Netlify automatically detects `netlify.toml`:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
   - **Functions directory**: `netlify/functions`
4. Add your environment variables (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`, `WHATSAPP_SHOP_NUMBER`) and deploy!
