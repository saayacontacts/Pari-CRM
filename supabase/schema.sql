-- ============================================================================
-- PARI COLLECTION CRM — Free Supabase PostgreSQL Schema
-- Run this once in your Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Customers Table
CREATE TABLE IF NOT EXISTS public.customers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  city TEXT NOT NULL DEFAULT '',
  birthday TEXT NOT NULL DEFAULT '',
  favorite_category TEXT NOT NULL DEFAULT 'Ethnic & Festive Wear',
  whatsapp_opt_in BOOLEAN NOT NULL DEFAULT TRUE,
  segment TEXT NOT NULL DEFAULT 'New' CHECK (segment IN ('New', 'Repeat', 'VIP')),
  total_spent INTEGER NOT NULL DEFAULT 0,
  visit_count INTEGER NOT NULL DEFAULT 0,
  last_visit_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Campaigns Table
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

-- 3. Coupons Table (Pre-assigned rewards + atomic single-use redemption)
CREATE TABLE IF NOT EXISTS public.coupons (
  code TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL DEFAULT '',
  reward_id TEXT NOT NULL,
  reward_title TEXT NOT NULL,
  short_label TEXT NOT NULL,
  min_spend INTEGER NOT NULL DEFAULT 499,
  issued_at DATE NOT NULL DEFAULT CURRENT_DATE,
  expiry_date DATE NOT NULL,
  scratched BOOLEAN NOT NULL DEFAULT FALSE,
  scratched_at TIMESTAMPTZ,
  redeemed BOOLEAN NOT NULL DEFAULT FALSE,
  redeemed_at TIMESTAMPTZ,
  redeemed_by TEXT,
  bill_amount INTEGER,
  campaign_id TEXT NOT NULL DEFAULT 'CMP-QR-CLUB',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coupons_customer_id ON public.coupons (customer_id);
CREATE INDEX IF NOT EXISTS idx_coupons_expiry_date ON public.coupons (expiry_date);

-- 4. Purchases Table
CREATE TABLE IF NOT EXISTS public.purchases (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  amount INTEGER NOT NULL,
  items_summary TEXT NOT NULL DEFAULT 'Store Purchase',
  coupon_code TEXT,
  discount_applied INTEGER NOT NULL DEFAULT 0,
  recorded_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Store Settings & First-Run Admin Hash (Single Row id = 1)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  shop_name TEXT NOT NULL DEFAULT 'PARI COLLECTION',
  shop_tagline TEXT NOT NULL DEFAULT 'Your Style, Your Elegance.',
  whatsapp_shop_number TEXT NOT NULL DEFAULT '918574171107',
  contact_number TEXT NOT NULL DEFAULT '',
  business_email TEXT NOT NULL DEFAULT '',
  store_address TEXT NOT NULL DEFAULT 'Pari Collection Shop, Lateef Market, Nai Bazar, Khairabad (261131), District Sitapur (UP) INDIA.',
  opening_hours TEXT NOT NULL DEFAULT '09 AM to 08 PM',
  footer_logo_url TEXT NOT NULL DEFAULT '',
  footer_description TEXT NOT NULL DEFAULT 'Discover beautiful women''s fashion at Pari Collection. Explore elegant collections, exciting promotional offers and exclusive customer rewards. Visit our store and make every occasion special.',
  facebook_url TEXT NOT NULL DEFAULT '',
  instagram_url TEXT NOT NULL DEFAULT '',
  youtube_url TEXT NOT NULL DEFAULT '',
  footer_style TEXT NOT NULL DEFAULT 'wine' CHECK (footer_style IN ('wine', 'charcoal', 'plum')),
  footer_promo_text TEXT NOT NULL DEFAULT 'Get exclusive offers, new arrivals and exciting rewards directly on WhatsApp.',
  default_expiry_days INTEGER NOT NULL DEFAULT 14,
  scratch_threshold INTEGER NOT NULL DEFAULT 40,
  admin_password_hash TEXT,
  cashier_password_hash TEXT
);

-- Ensure columns exist if store_settings was created in an earlier schema version
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS shop_tagline TEXT NOT NULL DEFAULT 'Your Style, Your Elegance.';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS contact_number TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS business_email TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS opening_hours TEXT NOT NULL DEFAULT '09 AM to 08 PM';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS footer_logo_url TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS footer_description TEXT NOT NULL DEFAULT 'Discover beautiful women''s fashion at Pari Collection. Explore elegant collections, exciting promotional offers and exclusive customer rewards. Visit our store and make every occasion special.';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS facebook_url TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS instagram_url TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS youtube_url TEXT NOT NULL DEFAULT '';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS footer_style TEXT NOT NULL DEFAULT 'wine';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS footer_promo_text TEXT NOT NULL DEFAULT 'Get exclusive offers, new arrivals and exciting rewards directly on WhatsApp.';
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS cashier_password_hash TEXT;

-- 6. Audit Logs Table
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Row Level Security (Lock down direct browser access; server uses service_role)
-- ============================================================================
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- Atomic Monthly Sequence Tables & ID Generators (Asia/Kolkata)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.customer_sequences (
  year_month TEXT PRIMARY KEY,
  last_number INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.scratch_card_sequences (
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

CREATE OR REPLACE FUNCTION public.generate_pari_scratch_card_code(p_ts TIMESTAMPTZ DEFAULT NOW())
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

  INSERT INTO public.scratch_card_sequences (year_month, last_number, updated_at)
  VALUES (v_ym, 1, NOW())
  ON CONFLICT (year_month)
  DO UPDATE SET
    last_number = public.scratch_card_sequences.last_number + 1,
    updated_at = NOW()
  RETURNING last_number INTO v_next;

  RETURN 'PARISC-' || v_ym || '-' || lpad(v_next::TEXT, 6, '0');
END;
$$;

-- ============================================================================
-- Initial Store Seed Data (Idempotent)
-- ============================================================================
INSERT INTO public.store_settings (id, shop_name, shop_tagline, whatsapp_shop_number, store_address, opening_hours, default_expiry_days, scratch_threshold)
VALUES (
  1,
  'PARI COLLECTION',
  'Women''s Ethnic, Bridal & Festive Wear Store',
  '918574171107',
  'Pari Collection Shop, Lateef Market, Nai Bazar, Khairabad (261131), District Sitapur (UP) INDIA.',
  '09 AM to 08 PM',
  14,
  40
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.campaigns (id, name, channel, default_reward_id, expiry_days, active, issued_count, redeemed_count)
VALUES
  ('CMP-QR-CLUB', 'In-Store Counter Prime Membership', 'QR Counter', 'off100', 14, TRUE, 1, 0),
  ('CMP-FESTIVE', 'Festive Silk & Kurti WhatsApp Drop', 'WhatsApp', 'off150', 15, TRUE, 1, 0)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.customers (id, name, phone, city, favorite_category, whatsapp_opt_in, segment, total_spent, visit_count)
VALUES
  ('PARI-202612-000001', 'Ananya Sharma', '9820112233', 'Jaipur', 'Silk Sarees', TRUE, 'VIP', 6450, 3),
  ('PARI-202612-000002', 'Meera Nair', '9811223344', 'Delhi', 'Festive Kurtis', TRUE, 'Repeat', 2890, 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.customer_sequences (year_month, last_number, updated_at)
VALUES ('202612', 2, NOW())
ON CONFLICT (year_month) DO UPDATE SET last_number = GREATEST(public.customer_sequences.last_number, 2);

INSERT INTO public.coupons (code, customer_id, customer_name, customer_phone, reward_id, reward_title, short_label, min_spend, issued_at, expiry_date, scratched, redeemed, campaign_id)
VALUES
  ('PARI-502481', 'PARI-202612-000001', 'Ananya Sharma', '9820112233', 'off150', '₹150 OFF on shopping above ₹1499', '₹150 OFF', 1499, CURRENT_DATE, CURRENT_DATE + INTERVAL '14 days', FALSE, FALSE, 'CMP-FESTIVE'),
  ('PARI-819304', 'PARI-202612-000002', 'Meera Nair', '9811223344', 'special_gift', 'Special Gift on shopping above ₹999', 'Special Gift', 999, CURRENT_DATE, CURRENT_DATE + INTERVAL '12 days', TRUE, FALSE, 'CMP-QR-CLUB')
ON CONFLICT (code) DO NOTHING;

-- ============================================================================
-- Customer Portal Extension (Profiles, Scratch Cards, Redemptions, Notifications & RLS)
-- ============================================================================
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

ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS email TEXT DEFAULT '';
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS whatsapp_verified BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS gender TEXT NOT NULL DEFAULT '';
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS privacy_accepted BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS privacy_accepted_at TIMESTAMPTZ;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS registration_source TEXT NOT NULL DEFAULT 'website_registration';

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

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.generate_pari_qr_token()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT replace(replace(replace(encode(gen_random_bytes(24), 'base64'), '+', '-'), '/', '_'), '=', '');
$$;

CREATE TABLE IF NOT EXISTS public.scratch_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id TEXT NOT NULL,
  scratch_card_code TEXT NOT NULL UNIQUE,
  qr_token TEXT NOT NULL UNIQUE DEFAULT public.generate_pari_qr_token(),
  reward_id TEXT NOT NULL,
  reward_type TEXT NOT NULL DEFAULT 'flat' CHECK (reward_type IN ('flat', 'percent', 'gift', 'next_discount')),
  reward_value TEXT NOT NULL,
  reward_title TEXT NOT NULL,
  min_purchase INTEGER NOT NULL DEFAULT 499,
  max_discount INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Available' CHECK (status IN ('Available', 'Scratched', 'Redeemed', 'Expired')),
  issue_date DATE NOT NULL DEFAULT ((NOW() AT TIME ZONE 'Asia/Kolkata')::DATE),
  expiry_date DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '14 days'),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  scratched_at TIMESTAMPTZ,
  redeemed_at TIMESTAMPTZ,
  redeemed_by TEXT,
  redemption_transaction_id TEXT UNIQUE,
  campaign_id TEXT DEFAULT 'CMP-QR-CLUB'
);

ALTER TABLE public.scratch_cards ADD COLUMN IF NOT EXISTS qr_token TEXT;
UPDATE public.scratch_cards SET qr_token = public.generate_pari_qr_token() WHERE qr_token IS NULL OR btrim(qr_token) = '';
ALTER TABLE public.scratch_cards ALTER COLUMN qr_token SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_scratch_cards_customer_id ON public.scratch_cards (customer_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_scratch_cards_code_upper ON public.scratch_cards (UPPER(scratch_card_code));
CREATE UNIQUE INDEX IF NOT EXISTS idx_scratch_cards_qr_token ON public.scratch_cards (qr_token);

CREATE TABLE IF NOT EXISTS public.staff_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_key TEXT NOT NULL UNIQUE,
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'admin', 'cashier', 'customer')),
  display_name TEXT NOT NULL,
  passcode_hash TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.staff_roles (user_key, role, display_name, active)
VALUES
  ('super_admin', 'super_admin', 'Store Super Admin', TRUE),
  ('admin', 'admin', 'Store Admin', TRUE),
  ('cashier', 'cashier', 'Counter Cashier', TRUE)
ON CONFLICT (user_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.newsletter_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL UNIQUE,
  consent_given BOOLEAN NOT NULL DEFAULT TRUE,
  consent_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  unsubscribed BOOLEAN NOT NULL DEFAULT FALSE,
  unsubscribed_at TIMESTAMPTZ,
  source TEXT NOT NULL DEFAULT 'footer',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.scratch_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id TEXT NOT NULL UNIQUE,
  scratch_card_id UUID NOT NULL UNIQUE REFERENCES public.scratch_cards(id) ON DELETE RESTRICT,
  scratch_card_code TEXT NOT NULL UNIQUE,
  customer_id TEXT NOT NULL,
  redeemed_by_admin_id TEXT NOT NULL,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reward_value TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_scratch_redemptions_customer_id ON public.scratch_redemptions (customer_id, redeemed_at DESC);

ALTER TABLE public.purchases ADD COLUMN IF NOT EXISTS invoice_number TEXT;
ALTER TABLE public.purchases ADD COLUMN IF NOT EXISTS purchase_amount INTEGER;
ALTER TABLE public.purchases ADD COLUMN IF NOT EXISTS discount_amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.purchases ADD COLUMN IF NOT EXISTS final_amount INTEGER;
ALTER TABLE public.purchases ADD COLUMN IF NOT EXISTS rewards_earned TEXT NOT NULL DEFAULT '';
ALTER TABLE public.purchases ADD COLUMN IF NOT EXISTS purchase_date TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'offer' CHECK (category IN ('coupon', 'scratch_card', 'expiry', 'offer', 'purchase', 'reward')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_customer_id ON public.notifications (customer_id, created_at DESC);

ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Festival';
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS start_date DATE NOT NULL DEFAULT CURRENT_DATE;
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS expiry_date DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '14 days');
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'Active';
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS allow_duplicate_claim BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS target_segment TEXT NOT NULL DEFAULT 'ALL';
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS discount_type TEXT NOT NULL DEFAULT 'flat';
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS discount_value INTEGER NOT NULL DEFAULT 100;
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS minimum_purchase INTEGER NOT NULL DEFAULT 999;
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS maximum_discount INTEGER NOT NULL DEFAULT 150;
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS terms TEXT NOT NULL DEFAULT 'Valid at Pari Collection offline store only. Cannot be combined with other clearance offers.';

-- Safe Migration for Legacy Customer IDs to PARI-YYYYMM-000001 (Preserves All Linked Records)
DO $$
DECLARE
  rec RECORD;
  v_new_id TEXT;
BEGIN
  INSERT INTO public.customer_sequences (year_month, last_number, updated_at)
  SELECT
    substring(id FROM '^PARI-(\d{6})-\d{6}$'),
    MAX(substring(id FROM '^PARI-\d{6}-(\d{6})$')::INTEGER),
    NOW()
  FROM public.customers
  WHERE id ~ '^PARI-\d{6}-\d{6}$'
  GROUP BY 1
  ON CONFLICT (year_month)
  DO UPDATE SET
    last_number = GREATEST(public.customer_sequences.last_number, EXCLUDED.last_number),
    updated_at = NOW();

  FOR rec IN
    SELECT id, created_at
    FROM public.customers
    WHERE id !~ '^PARI-\d{6}-\d{6}$'
    ORDER BY created_at ASC, id ASC
  LOOP
    v_new_id := public.generate_pari_customer_id(COALESCE(rec.created_at, NOW()));

    UPDATE public.customers SET id = v_new_id WHERE id = rec.id;
    UPDATE public.profiles SET customer_id = v_new_id WHERE customer_id = rec.id;
    UPDATE public.coupons SET customer_id = v_new_id WHERE customer_id = rec.id;
    UPDATE public.scratch_cards SET customer_id = v_new_id WHERE customer_id = rec.id;
    UPDATE public.purchases SET customer_id = v_new_id WHERE customer_id = rec.id;
    UPDATE public.notifications SET customer_id = v_new_id WHERE customer_id = rec.id;
  END LOOP;
END;
$$;

-- Auto-assign PARI-YYYYMM-000001 on direct customer inserts if omitted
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

-- Atomic Customer Scratch RPC
CREATE OR REPLACE FUNCTION public.rpc_scratch_card(p_code TEXT, p_customer_id TEXT)
RETURNS public.scratch_cards
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_card public.scratch_cards%ROWTYPE;
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE;
BEGIN
  SELECT * INTO v_card FROM public.scratch_cards WHERE UPPER(scratch_card_code) = UPPER(btrim(p_code)) FOR UPDATE;
  IF NOT FOUND OR v_card.customer_id <> p_customer_id THEN
    RAISE EXCEPTION 'Scratch card not found for your account.';
  END IF;
  IF v_card.status = 'Available' AND v_card.expiry_date < v_today THEN
    UPDATE public.scratch_cards SET status = 'Expired' WHERE id = v_card.id RETURNING * INTO v_card;
    RAISE EXCEPTION 'This scratch card has expired.';
  END IF;
  IF v_card.status = 'Expired' THEN
    RAISE EXCEPTION 'This scratch card has expired.';
  END IF;
  IF v_card.status = 'Available' THEN
    UPDATE public.scratch_cards
    SET status = 'Scratched', scratched_at = COALESCE(scratched_at, NOW())
    WHERE id = v_card.id RETURNING * INTO v_card;

    INSERT INTO public.notifications (id, customer_id, title, message, category, is_read)
    VALUES (
      'NTF-' || extract(epoch FROM clock_timestamp())::BIGINT::TEXT || '-' || floor(random() * 900 + 100)::TEXT,
      v_card.customer_id, 'Reward Earned',
      'You unlocked ' || v_card.reward_value || ' (' || v_card.reward_title || ') on card ' || v_card.scratch_card_code || '!',
      'reward', FALSE
    );
  END IF;
  RETURN v_card;
END;
$$;

-- Atomic Read-Only Verification RPC (Supports qr_token OR scratch_card_code)
CREATE OR REPLACE FUNCTION public.rpc_verify_scratch_card(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_card public.scratch_cards%ROWTYPE;
  v_customer public.customers%ROWTYPE;
  v_redemption public.scratch_redemptions%ROWTYPE;
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE;
  v_raw TEXT := btrim(COALESCE(p_code, ''));
  v_upper TEXT := UPPER(v_raw);
  v_masked_phone TEXT;
BEGIN
  IF v_raw = '' THEN
    RETURN jsonb_build_object('status', 'INVALID', 'message', 'INVALID CARD: Unknown or tampered card.', 'card', NULL, 'customer', NULL, 'redemption', NULL);
  END IF;
  SELECT * INTO v_card FROM public.scratch_cards WHERE qr_token = v_raw OR UPPER(scratch_card_code) = v_upper LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'INVALID', 'message', 'INVALID CARD: Unknown or tampered card.', 'card', NULL, 'customer', NULL, 'redemption', NULL);
  END IF;
  SELECT * INTO v_customer FROM public.customers WHERE id = v_card.customer_id LIMIT 1;
  SELECT * INTO v_redemption FROM public.scratch_redemptions WHERE scratch_card_id = v_card.id LIMIT 1;
  v_masked_phone := CASE
    WHEN v_customer.phone IS NOT NULL AND length(v_customer.phone) >= 4
      THEN repeat('*', GREATEST(length(v_customer.phone) - 4, 2)) || right(v_customer.phone, 4)
    ELSE '******'
  END;
  IF v_card.status = 'Redeemed' OR v_redemption.id IS NOT NULL THEN
    RETURN jsonb_build_object('status', 'ALREADY_REDEEMED', 'message', 'ALREADY REDEEMED: This card was previously used.', 'card', to_jsonb(v_card), 'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_masked_phone), 'redemption', to_jsonb(v_redemption));
  END IF;
  IF v_card.status = 'Expired' OR v_card.expiry_date < v_today THEN
    RETURN jsonb_build_object('status', 'EXPIRED', 'message', 'EXPIRED CARD: Redemption period has ended.', 'card', to_jsonb(v_card), 'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_masked_phone), 'redemption', NULL);
  END IF;
  RETURN jsonb_build_object('status', 'VALID', 'message', 'VALID SCRATCH CARD', 'card', to_jsonb(v_card), 'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_masked_phone), 'redemption', NULL);
END;
$$;

-- Atomic Cashier/Admin Redemption RPC (Supports qr_token OR scratch_card_code + Role Verification)
DROP FUNCTION IF EXISTS public.rpc_redeem_scratch_card(TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.rpc_redeem_scratch_card(p_code TEXT, p_admin_id TEXT, p_notes TEXT DEFAULT '', p_role TEXT DEFAULT 'cashier')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_card public.scratch_cards%ROWTYPE;
  v_customer public.customers%ROWTYPE;
  v_redemption public.scratch_redemptions%ROWTYPE;
  v_role_row public.staff_roles%ROWTYPE;
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE;
  v_now TIMESTAMPTZ := NOW();
  v_txn_id TEXT;
  v_raw TEXT := btrim(COALESCE(p_code, ''));
  v_upper TEXT := UPPER(v_raw);
  v_actor TEXT := COALESCE(NULLIF(btrim(p_admin_id), ''), 'Store Staff');
  v_role TEXT := lower(btrim(COALESCE(p_role, '')));
  v_masked_phone TEXT;
BEGIN
  IF v_role NOT IN ('super_admin', 'admin', 'cashier') THEN
    RETURN jsonb_build_object('ok', FALSE, 'status', 'UNAUTHORIZED', 'message', 'UNAUTHORIZED: Cashier does not have permission.', 'card', NULL, 'customer', NULL, 'redemption', NULL);
  END IF;
  SELECT * INTO v_role_row FROM public.staff_roles WHERE role = v_role AND active = TRUE LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'status', 'UNAUTHORIZED', 'message', 'UNAUTHORIZED: Cashier does not have permission.', 'card', NULL, 'customer', NULL, 'redemption', NULL);
  END IF;

  SELECT * INTO v_card FROM public.scratch_cards WHERE qr_token = v_raw OR UPPER(scratch_card_code) = v_upper FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', FALSE, 'status', 'INVALID', 'message', 'INVALID CARD: Unknown or tampered card.', 'card', NULL, 'customer', NULL, 'redemption', NULL);
  END IF;
  SELECT * INTO v_customer FROM public.customers WHERE id = v_card.customer_id LIMIT 1;
  SELECT * INTO v_redemption FROM public.scratch_redemptions WHERE scratch_card_id = v_card.id LIMIT 1;
  v_masked_phone := CASE
    WHEN v_customer.phone IS NOT NULL AND length(v_customer.phone) >= 4
      THEN repeat('*', GREATEST(length(v_customer.phone) - 4, 2)) || right(v_customer.phone, 4)
    ELSE '******'
  END;
  IF v_card.status = 'Redeemed' OR v_redemption.id IS NOT NULL THEN
    RETURN jsonb_build_object('ok', FALSE, 'status', 'ALREADY_REDEEMED', 'message', 'ALREADY REDEEMED: This card was previously used.', 'card', to_jsonb(v_card), 'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_masked_phone), 'redemption', to_jsonb(v_redemption));
  END IF;
  IF v_card.status = 'Expired' OR v_card.expiry_date < v_today THEN
    IF v_card.status <> 'Expired' THEN
      UPDATE public.scratch_cards SET status = 'Expired' WHERE id = v_card.id RETURNING * INTO v_card;
    END IF;
    RETURN jsonb_build_object('ok', FALSE, 'status', 'EXPIRED', 'message', 'EXPIRED CARD: Redemption period has ended.', 'card', to_jsonb(v_card), 'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_masked_phone), 'redemption', NULL);
  END IF;

  v_txn_id := 'TXN-' || to_char(v_now AT TIME ZONE 'Asia/Kolkata', 'YYYYMMDD-HH24MISS') || '-' || upper(substr(replace(gen_random_uuid()::TEXT, '-', ''), 1, 6));
  INSERT INTO public.scratch_redemptions (transaction_id, scratch_card_id, scratch_card_code, customer_id, redeemed_by_admin_id, redeemed_at, reward_value, notes)
  VALUES (v_txn_id, v_card.id, v_card.scratch_card_code, v_card.customer_id, v_actor, v_now, v_card.reward_value, COALESCE(p_notes, ''))
  RETURNING * INTO v_redemption;

  UPDATE public.scratch_cards
  SET status = 'Redeemed', scratched_at = COALESCE(scratched_at, v_now), redeemed_at = v_now, redeemed_by = v_actor, redemption_transaction_id = v_txn_id
  WHERE id = v_card.id RETURNING * INTO v_card;

  INSERT INTO public.notifications (id, customer_id, title, message, category, is_read)
  VALUES ('NTF-' || extract(epoch FROM clock_timestamp())::BIGINT::TEXT || '-' || floor(random() * 900 + 100)::TEXT,
          v_card.customer_id, 'Reward Earned & Redeemed',
          'Scratch card ' || v_card.scratch_card_code || ' (' || v_card.reward_value || ') redeemed! Transaction ID: ' || v_txn_id,
          'reward', FALSE);

  RETURN jsonb_build_object('ok', TRUE, 'status', 'REDEEMED', 'message', 'REDEMPTION SUCCESSFUL', 'card', to_jsonb(v_card), 'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_masked_phone), 'redemption', to_jsonb(v_redemption));
END;
$$;

CREATE OR REPLACE FUNCTION public.current_customer_id()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT customer_id
  FROM public.profiles
  WHERE auth_user_id = auth.uid() AND is_blocked = FALSE
  LIMIT 1;
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scratch_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scratch_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scratch_card_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Customers read own profile" ON public.profiles;
CREATE POLICY "Customers read own profile" ON public.profiles FOR SELECT TO authenticated USING (auth_user_id = auth.uid());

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

DROP POLICY IF EXISTS "Customers read own coupons" ON public.coupons;
CREATE POLICY "Customers read own coupons" ON public.coupons FOR SELECT TO authenticated USING (customer_id = public.current_customer_id());

DROP POLICY IF EXISTS "Customers read own scratch cards" ON public.scratch_cards;
CREATE POLICY "Customers read own scratch cards" ON public.scratch_cards FOR SELECT TO authenticated USING (customer_id = public.current_customer_id());

DROP POLICY IF EXISTS "Customers read own scratch redemptions" ON public.scratch_redemptions;
CREATE POLICY "Customers read own scratch redemptions" ON public.scratch_redemptions FOR SELECT TO authenticated USING (customer_id = public.current_customer_id());

DROP POLICY IF EXISTS "Customers read own purchases" ON public.purchases;
CREATE POLICY "Customers read own purchases" ON public.purchases FOR SELECT TO authenticated USING (customer_id = public.current_customer_id());

DROP POLICY IF EXISTS "Customers read own notifications" ON public.notifications;
CREATE POLICY "Customers read own notifications" ON public.notifications FOR SELECT TO authenticated USING (customer_id = public.current_customer_id());

DROP POLICY IF EXISTS "Customers mark own notifications read" ON public.notifications;
CREATE POLICY "Customers mark own notifications read" ON public.notifications FOR UPDATE TO authenticated USING (customer_id = public.current_customer_id()) WITH CHECK (customer_id = public.current_customer_id());

DROP POLICY IF EXISTS "Authenticated users read active campaigns" ON public.campaigns;
CREATE POLICY "Authenticated users read active campaigns" ON public.campaigns FOR SELECT TO authenticated USING (active = TRUE);

REVOKE ALL ON FUNCTION public.generate_pari_qr_token() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_pari_customer_id(TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_pari_scratch_card_code(TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rpc_scratch_card(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rpc_verify_scratch_card(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rpc_redeem_scratch_card(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.generate_pari_qr_token() TO service_role;
GRANT EXECUTE ON FUNCTION public.generate_pari_customer_id(TIMESTAMPTZ) TO service_role;
GRANT EXECUTE ON FUNCTION public.generate_pari_scratch_card_code(TIMESTAMPTZ) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_scratch_card(TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_verify_scratch_card(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_redeem_scratch_card(TEXT, TEXT, TEXT, TEXT) TO service_role;

-- Ensure service_role has explicit table, sequence, and routine permissions (required if default schema grants were restricted)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- Ensure authenticated users have table-level privileges governed by the RLS policies above
GRANT SELECT ON public.profiles, public.coupons, public.scratch_cards, public.scratch_redemptions, public.purchases, public.notifications, public.campaigns TO authenticated;
GRANT UPDATE ON public.profiles, public.notifications TO authenticated;

-- Refresh PostgREST schema cache immediately after schema creation/migration
NOTIFY pgrst, 'reload schema';



