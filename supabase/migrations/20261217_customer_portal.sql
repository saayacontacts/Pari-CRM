-- ============================================================================
-- PARI COLLECTION CRM — Customer Portal & RLS Migration
-- Safe to run on an existing Supabase project (preserves all existing records)
-- Run in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Profiles Table (Linked to auth.users & existing customers via customer_id)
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

-- If public.profiles already existed with fewer columns, safely extend it:
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS customer_id TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS whatsapp_number TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS membership_level TEXT NOT NULL DEFAULT 'New';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS whatsapp_verified BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_customer_id ON public.profiles (customer_id);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles (LOWER(email));

-- Safely extend customers table for portal sync
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS email TEXT DEFAULT '';
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS whatsapp_verified BOOLEAN NOT NULL DEFAULT TRUE;

-- 2. Extend existing Coupons Table
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS id UUID DEFAULT gen_random_uuid();
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS coupon_code TEXT;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS discount_type TEXT NOT NULL DEFAULT 'flat';
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS discount_value INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS minimum_purchase INTEGER NOT NULL DEFAULT 499;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS maximum_discount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS issue_date DATE DEFAULT CURRENT_DATE;
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'Active';
ALTER TABLE public.coupons ADD COLUMN IF NOT EXISTS terms TEXT NOT NULL DEFAULT 'Valid at Pari Collection offline boutique only. Single-use per bill.';

-- Backfill new columns on any existing coupons rows without overwriting existing data
UPDATE public.coupons
SET
  coupon_code = COALESCE(coupon_code, code),
  title = COALESCE(title, reward_title),
  minimum_purchase = COALESCE(minimum_purchase, min_spend),
  issue_date = COALESCE(issue_date, issued_at),
  status = CASE
    WHEN redeemed = TRUE THEN 'Used'
    WHEN expiry_date < CURRENT_DATE THEN 'Expired'
    ELSE 'Active'
  END
WHERE coupon_code IS NULL OR title IS NULL;

-- 3. Scratch Cards Table (Server-determined rewards)
CREATE TABLE IF NOT EXISTS public.scratch_cards (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  scratch_card_code TEXT NOT NULL UNIQUE,
  reward_id TEXT NOT NULL,
  reward_type TEXT NOT NULL DEFAULT 'flat' CHECK (reward_type IN ('flat', 'percent', 'gift', 'next_discount')),
  reward_value TEXT NOT NULL,
  reward_title TEXT NOT NULL,
  min_purchase INTEGER NOT NULL DEFAULT 499,
  max_discount INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Available' CHECK (status IN ('Available', 'Scratched', 'Redeemed', 'Expired')),
  expiry_date DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '14 days'),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  scratched_at TIMESTAMPTZ,
  redeemed_at TIMESTAMPTZ,
  redeemed_by TEXT,
  campaign_id TEXT DEFAULT 'CMP-QR-CLUB'
);

CREATE INDEX IF NOT EXISTS idx_scratch_cards_customer_id ON public.scratch_cards (customer_id);

-- 4. Extend existing Purchases Table
ALTER TABLE public.purchases ADD COLUMN IF NOT EXISTS invoice_number TEXT;
ALTER TABLE public.purchases ADD COLUMN IF NOT EXISTS purchase_amount INTEGER;
ALTER TABLE public.purchases ADD COLUMN IF NOT EXISTS discount_amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.purchases ADD COLUMN IF NOT EXISTS final_amount INTEGER;
ALTER TABLE public.purchases ADD COLUMN IF NOT EXISTS rewards_earned TEXT NOT NULL DEFAULT '';
ALTER TABLE public.purchases ADD COLUMN IF NOT EXISTS purchase_date TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE public.purchases
SET
  invoice_number = COALESCE(invoice_number, id),
  purchase_amount = COALESCE(purchase_amount, amount + COALESCE(discount_applied, 0)),
  discount_amount = COALESCE(discount_amount, COALESCE(discount_applied, 0)),
  final_amount = COALESCE(final_amount, amount),
  purchase_date = COALESCE(purchase_date, created_at)
WHERE invoice_number IS NULL OR final_amount IS NULL;

-- 5. Notifications Table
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

-- 6. Extend existing Campaigns Table (Offers & Promotions)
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
ALTER TABLE public.campaigns ADD COLUMN IF NOT EXISTS terms TEXT NOT NULL DEFAULT 'Valid at Pari Collection offline boutique only. Cannot be combined with other clearance offers.';

UPDATE public.campaigns
SET
  title = COALESCE(title, name),
  status = CASE WHEN active = TRUE THEN 'Active' ELSE 'Paused' END
WHERE title IS NULL;

-- ============================================================================
-- Helper Function & Row Level Security (RLS)
-- ============================================================================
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
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scratch_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles: customers can only read and update permitted fields on their own non-blocked profile
DROP POLICY IF EXISTS "Customers read own profile" ON public.profiles;
CREATE POLICY "Customers read own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth_user_id = auth.uid());

DROP POLICY IF EXISTS "Customers update own permitted profile fields" ON public.profiles;
CREATE POLICY "Customers update own permitted profile fields"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth_user_id = auth.uid() AND is_blocked = FALSE)
  WITH CHECK (
    auth_user_id = auth.uid()
    AND is_blocked = FALSE
    AND customer_id = (SELECT p.customer_id FROM public.profiles p WHERE p.auth_user_id = auth.uid())
    AND membership_level = (SELECT p.membership_level FROM public.profiles p WHERE p.auth_user_id = auth.uid())
  );

-- Coupons: customers can only read their own coupons (cannot mutate rewards/status)
DROP POLICY IF EXISTS "Customers read own coupons" ON public.coupons;
CREATE POLICY "Customers read own coupons"
  ON public.coupons FOR SELECT
  TO authenticated
  USING (customer_id = public.current_customer_id());

-- Scratch Cards: customers can only read their own scratch cards (server updates reveal)
DROP POLICY IF EXISTS "Customers read own scratch cards" ON public.scratch_cards;
CREATE POLICY "Customers read own scratch cards"
  ON public.scratch_cards FOR SELECT
  TO authenticated
  USING (customer_id = public.current_customer_id());

-- Purchases: customers can only read their own purchases
DROP POLICY IF EXISTS "Customers read own purchases" ON public.purchases;
CREATE POLICY "Customers read own purchases"
  ON public.purchases FOR SELECT
  TO authenticated
  USING (customer_id = public.current_customer_id());

-- Notifications: customers can read and mark read only their own notifications
DROP POLICY IF EXISTS "Customers read own notifications" ON public.notifications;
CREATE POLICY "Customers read own notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (customer_id = public.current_customer_id());

DROP POLICY IF EXISTS "Customers mark own notifications read" ON public.notifications;
CREATE POLICY "Customers mark own notifications read"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (customer_id = public.current_customer_id())
  WITH CHECK (customer_id = public.current_customer_id());

-- Active Campaigns: authenticated customers can view active promotional offers
DROP POLICY IF EXISTS "Authenticated users read active campaigns" ON public.campaigns;
CREATE POLICY "Authenticated users read active campaigns"
  ON public.campaigns FOR SELECT
  TO authenticated
  USING (active = TRUE);

-- ============================================================================
-- Seed Promotional Offer Campaigns & Sample Scratch Cards (Idempotent)
-- ============================================================================
INSERT INTO public.campaigns (
  id, name, title, description, category, channel, default_reward_id,
  discount_type, discount_value, minimum_purchase, maximum_discount,
  expiry_days, start_date, expiry_date, active, status, allow_duplicate_claim, target_segment
)
VALUES
  (
    'CMP-BIRTHDAY',
    'Birthday Boutique Celebration',
    'Birthday Special — 10% OFF Your Outfit',
    'Celebrate your birthday month with 10% instant boutique savings (up to ₹300) on sarees, suits & lehengas.',
    'Birthday', 'In-Store', 'pct10', 'percent', 10, 999, 300,
    30, CURRENT_DATE, CURRENT_DATE + INTERVAL '30 days', TRUE, 'Active', FALSE, 'ALL'
  ),
  (
    'CMP-VIP-SILK',
    'VIP Silk & Bridal Privilege',
    'VIP Exclusive — ₹150 OFF Above ₹1,499',
    'Reserved for Pari Collection Prime & VIP members on bridal lehengas, Banarasi sarees, and occasion wear.',
    'VIP', 'WhatsApp', 'off150', 'flat', 150, 1499, 150,
    21, CURRENT_DATE, CURRENT_DATE + INTERVAL '21 days', TRUE, 'Active', FALSE, 'ALL'
  ),
  (
    'CMP-LIMITED-5PCT',
    'Weekend Flash 5% Boutique Offer',
    'Limited-Time Weekend 5% Savings',
    'Limited-time 5% discount on festive kurtis, co-ord sets & designer dupattas above ₹799.',
    'Limited-Time', 'QR Counter', 'pct5', 'percent', 5, 799, 200,
    7, CURRENT_DATE, CURRENT_DATE + INTERVAL '7 days', TRUE, 'Active', FALSE, 'ALL'
  )
ON CONFLICT (id) DO NOTHING;
