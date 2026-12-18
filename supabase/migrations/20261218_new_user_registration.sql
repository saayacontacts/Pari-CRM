-- ============================================================================
-- PARI COLLECTION — New User Registration Backend Setup (Supabase PostgreSQL)
-- Run this script once in: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- Safe to run multiple times (idempotent — will NOT delete existing data).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Customers Table (Stores every New Member Registration)
CREATE TABLE IF NOT EXISTS public.customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  birthday TEXT NOT NULL DEFAULT '',
  favorite_category TEXT NOT NULL DEFAULT 'Female',
  gender TEXT NOT NULL DEFAULT 'Female',
  whatsapp_opt_in BOOLEAN NOT NULL DEFAULT TRUE,
  whatsapp_verified BOOLEAN NOT NULL DEFAULT TRUE,
  privacy_accepted BOOLEAN NOT NULL DEFAULT TRUE,
  privacy_accepted_at TIMESTAMPTZ,
  registration_source TEXT NOT NULL DEFAULT 'website_registration',
  segment TEXT NOT NULL DEFAULT 'New' CHECK (segment IN ('New', 'Repeat', 'VIP')),
  is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  total_spent INTEGER NOT NULL DEFAULT 0,
  visit_count INTEGER NOT NULL DEFAULT 0,
  last_visit_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add registration columns safely if public.customers already exists
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS email TEXT DEFAULT '';
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS whatsapp_verified BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS gender TEXT NOT NULL DEFAULT '';
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS privacy_accepted BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS privacy_accepted_at TIMESTAMPTZ;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS registration_source TEXT NOT NULL DEFAULT 'website_registration';

CREATE INDEX IF NOT EXISTS idx_customers_phone ON public.customers (phone);
CREATE INDEX IF NOT EXISTS idx_customers_created_at ON public.customers (created_at DESC);

-- 2. Monthly Customer ID Sequence & Auto-Generator (PARI-YYYYMM-000001)
CREATE TABLE IF NOT EXISTS public.customer_sequences (
  year_month TEXT PRIMARY KEY,
  last_number INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.generate_pari_customer_id(p_ts TIMESTAMPTZ DEFAULT NOW())
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ym TEXT;
  v_next INTEGER;
BEGIN
  v_ym := to_char(COALESCE(p_ts, NOW()) AT TIME ZONE 'Asia/Kolkata', 'YYYYMM');

  INSERT INTO public.customer_sequences (year_month, last_number, updated_at)
  VALUES (v_ym, 1, NOW())
  ON CONFLICT (year_month)
  DO UPDATE SET
    last_number = public.customer_sequences.last_number + 1,
    updated_at = NOW()
  RETURNING last_number INTO v_next;

  RETURN 'PARI-' || v_ym || '-' || lpad(v_next::TEXT, 6, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_customer_id_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.id IS NULL OR btrim(NEW.id) = '' OR NEW.id !~ '^PARI-\d{6}-\d{6}$' THEN
    NEW.id := public.generate_pari_customer_id(COALESCE(NEW.created_at, NOW()));
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_customers_assign_pari_id ON public.customers;
CREATE TRIGGER trg_customers_assign_pari_id
  BEFORE INSERT ON public.customers
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_customer_id_on_insert();

-- 3. Customer Portal Profiles Table (Synced automatically on registration)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_id TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL UNIQUE,
  email TEXT DEFAULT '',
  membership_level TEXT NOT NULL DEFAULT 'New' CHECK (membership_level IN ('New', 'Repeat', 'VIP')),
  is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  whatsapp_verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_customer_id ON public.profiles (customer_id);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles (LOWER(email));

-- 4. Coupons Table (Issued automatically on New Member Registration)
CREATE TABLE IF NOT EXISTS public.coupons (
  code TEXT PRIMARY KEY,
  id UUID DEFAULT gen_random_uuid(),
  coupon_code TEXT,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL DEFAULT '',
  reward_id TEXT NOT NULL,
  reward_title TEXT NOT NULL,
  title TEXT,
  short_label TEXT NOT NULL,
  discount_type TEXT NOT NULL DEFAULT 'flat',
  discount_value INTEGER NOT NULL DEFAULT 0,
  min_spend INTEGER NOT NULL DEFAULT 499,
  minimum_purchase INTEGER NOT NULL DEFAULT 499,
  maximum_discount INTEGER NOT NULL DEFAULT 0,
  issued_at DATE NOT NULL DEFAULT CURRENT_DATE,
  issue_date DATE DEFAULT CURRENT_DATE,
  expiry_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'Active',
  terms TEXT NOT NULL DEFAULT 'Valid at Pari Collection offline store only. Single-use per bill.',
  scratched BOOLEAN NOT NULL DEFAULT FALSE,
  scratched_at TIMESTAMPTZ,
  redeemed BOOLEAN NOT NULL DEFAULT FALSE,
  redeemed_at TIMESTAMPTZ,
  redeemed_by TEXT,
  bill_amount INTEGER,
  campaign_id TEXT NOT NULL DEFAULT 'CMP-QR-CLUB',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS id UUID DEFAULT gen_random_uuid();
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS coupon_code TEXT;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS discount_type TEXT NOT NULL DEFAULT 'flat';
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS discount_value INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS minimum_purchase INTEGER NOT NULL DEFAULT 499;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS maximum_discount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS issue_date DATE DEFAULT CURRENT_DATE;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'Active';
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS terms TEXT NOT NULL DEFAULT 'Valid at Pari Collection offline store only. Single-use per bill.';

CREATE INDEX IF NOT EXISTS idx_coupons_customer_id ON public.coupons (customer_id);
CREATE INDEX IF NOT EXISTS idx_coupons_expiry_date ON public.coupons (expiry_date);

-- 5. WhatsApp Opt-In Subscriptions Table
CREATE TABLE IF NOT EXISTS public.newsletter_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL UNIQUE,
  consent_given BOOLEAN NOT NULL DEFAULT TRUE,
  consent_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  unsubscribed BOOLEAN NOT NULL DEFAULT FALSE,
  unsubscribed_at TIMESTAMPTZ,
  source TEXT NOT NULL DEFAULT 'registration',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Campaigns & Audit Logs (Referenced during registration)
CREATE TABLE IF NOT EXISTS public.campaigns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('WhatsApp', 'QR Counter', 'In-Store')),
  default_reward_id TEXT NOT NULL,
  expiry_days INTEGER NOT NULL DEFAULT 14,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  issued_count INTEGER NOT NULL DEFAULT 0,
  redeemed_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.campaigns (id, name, channel, default_reward_id, expiry_days, active, issued_count, redeemed_count)
VALUES ('CMP-QR-CLUB', 'In-Store Counter Prime Membership', 'QR Counter', 'off100', 14, TRUE, 0, 0)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Row Level Security (Direct browser writes locked; backend uses service_role)
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers read own profile" ON public.profiles;
CREATE POLICY "Customers read own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid());

DROP POLICY IF EXISTS "Customers update own permitted profile fields" ON public.profiles;
CREATE POLICY "Customers update own permitted profile fields"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth_user_id = auth.uid() AND is_blocked = FALSE)
  WITH CHECK (
    auth_user_id = auth.uid()
    AND is_blocked = FALSE
    AND customer_id = (SELECT p.customer_id FROM public.profiles p WHERE p.auth_user_id = auth.uid())
    AND membership_level = (SELECT p.membership_level FROM public.profiles p WHERE p.auth_user_id = auth.uid())
  );

-- 8. Explicit Grants for backend service_role (Prevents "permission denied for table customers")
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON TABLE
  public.customers,
  public.customer_sequences,
  public.profiles,
  public.coupons,
  public.newsletter_subscriptions,
  public.campaigns,
  public.audit_logs
TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;

REVOKE ALL ON FUNCTION public.generate_pari_customer_id(TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_pari_customer_id(TIMESTAMPTZ) TO service_role;

-- 9. Refresh PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';
