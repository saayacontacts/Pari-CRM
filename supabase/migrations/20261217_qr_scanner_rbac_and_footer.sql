-- ============================================================================
-- PARI COLLECTION CRM — QR Code Scanner, Staff RBAC & Global Footer Migration
-- Safe & Idempotent: preserves all existing customers, scratch cards, & auth.
-- Run in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Non-Guessable QR Verification Token Generator
CREATE OR REPLACE FUNCTION public.generate_pari_qr_token()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT replace(replace(replace(encode(gen_random_bytes(24), 'base64'), '+', '-'), '/', '_'), '=', '');
$$;

-- 2. Add qr_token Column & Auto-Generator Trigger to scratch_cards
ALTER TABLE public.scratch_cards
  ADD COLUMN IF NOT EXISTS qr_token TEXT;

UPDATE public.scratch_cards
SET qr_token = public.generate_pari_qr_token()
WHERE qr_token IS NULL OR btrim(qr_token) = '';

ALTER TABLE public.scratch_cards
  ALTER COLUMN qr_token SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_scratch_cards_qr_token
  ON public.scratch_cards (qr_token);

CREATE OR REPLACE FUNCTION public.assign_scratch_qr_token_on_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.qr_token IS NULL OR btrim(NEW.qr_token) = '' THEN
    NEW.qr_token := public.generate_pari_qr_token();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_scratch_cards_assign_qr_token ON public.scratch_cards;
CREATE TRIGGER trg_scratch_cards_assign_qr_token
  BEFORE INSERT ON public.scratch_cards
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_scratch_qr_token_on_insert();

-- 3. Protected Staff Roles Table (Super Admin / Admin / Cashier)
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

-- Sync existing hashes from store_settings if already set
UPDATE public.staff_roles sr
SET passcode_hash = ss.admin_password_hash, updated_at = NOW()
FROM public.store_settings ss
WHERE ss.id = 1
  AND sr.user_key = 'admin'
  AND ss.admin_password_hash IS NOT NULL
  AND sr.passcode_hash IS NULL;

UPDATE public.staff_roles sr
SET passcode_hash = ss.cashier_password_hash, updated_at = NOW()
FROM public.store_settings ss
WHERE ss.id = 1
  AND sr.user_key = 'cashier'
  AND ss.cashier_password_hash IS NOT NULL
  AND sr.passcode_hash IS NULL;

-- 4. Store Settings Extension for Dynamic Footer, Contact & Social Configuration
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS footer_logo_url TEXT NOT NULL DEFAULT '';

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS footer_description TEXT NOT NULL DEFAULT 'Discover beautiful women''s fashion at Pari Collection. Explore elegant collections, exciting promotional offers and exclusive customer rewards. Visit our store and make every occasion special.';

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS contact_number TEXT NOT NULL DEFAULT '';

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS business_email TEXT NOT NULL DEFAULT '';

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS opening_hours TEXT NOT NULL DEFAULT '11:00 AM – 9:00 PM (All Days)';

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS facebook_url TEXT NOT NULL DEFAULT '';

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS instagram_url TEXT NOT NULL DEFAULT '';

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS youtube_url TEXT NOT NULL DEFAULT '';

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS footer_style TEXT NOT NULL DEFAULT 'wine';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.store_settings'::regclass
      AND conname = 'store_settings_footer_style_check'
  ) THEN
    ALTER TABLE public.store_settings
      ADD CONSTRAINT store_settings_footer_style_check
      CHECK (footer_style IN ('wine', 'charcoal', 'plum'));
  END IF;
END;
$$;

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS footer_promo_text TEXT NOT NULL DEFAULT 'Get exclusive offers, new arrivals and exciting rewards directly on WhatsApp.';

-- 5. WhatsApp / Newsletter Subscriptions with Explicit Consent & Unsubscribe Support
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

CREATE INDEX IF NOT EXISTS idx_newsletter_active
  ON public.newsletter_subscriptions (unsubscribed, consent_given);

-- 6. Upgrade Verification RPC (Supports qr_token OR scratch_card_code; Read-Only)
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
    RETURN jsonb_build_object(
      'status', 'INVALID',
      'message', 'INVALID CARD: Unknown or tampered card.',
      'card', NULL,
      'customer', NULL,
      'redemption', NULL
    );
  END IF;

  SELECT *
  INTO v_card
  FROM public.scratch_cards
  WHERE qr_token = v_raw OR UPPER(scratch_card_code) = v_upper
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'status', 'INVALID',
      'message', 'INVALID CARD: Unknown or tampered card.',
      'card', NULL,
      'customer', NULL,
      'redemption', NULL
    );
  END IF;

  SELECT * INTO v_customer FROM public.customers WHERE id = v_card.customer_id LIMIT 1;
  SELECT * INTO v_redemption FROM public.scratch_redemptions WHERE scratch_card_id = v_card.id LIMIT 1;

  v_masked_phone := CASE
    WHEN v_customer.phone IS NOT NULL AND length(v_customer.phone) >= 4
      THEN repeat('*', GREATEST(length(v_customer.phone) - 4, 2)) || right(v_customer.phone, 4)
    ELSE '******'
  END;

  IF v_card.status = 'Redeemed' OR v_redemption.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'status', 'ALREADY_REDEEMED',
      'message', 'ALREADY REDEEMED: This card was previously used.',
      'card', to_jsonb(v_card),
      'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_masked_phone),
      'redemption', to_jsonb(v_redemption)
    );
  END IF;

  IF v_card.status = 'Expired' OR v_card.expiry_date < v_today THEN
    RETURN jsonb_build_object(
      'status', 'EXPIRED',
      'message', 'EXPIRED CARD: Redemption period has ended.',
      'card', to_jsonb(v_card),
      'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_masked_phone),
      'redemption', NULL
    );
  END IF;

  RETURN jsonb_build_object(
    'status', 'VALID',
    'message', 'VALID SCRATCH CARD',
    'card', to_jsonb(v_card),
    'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_masked_phone),
    'redemption', NULL
  );
END;
$$;

-- 7. Upgrade Atomic Cashier/Admin Redemption RPC (Supports qr_token OR scratch_card_code + Role Verification)
DROP FUNCTION IF EXISTS public.rpc_redeem_scratch_card(TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.rpc_redeem_scratch_card(
  p_code TEXT,
  p_admin_id TEXT,
  p_notes TEXT DEFAULT '',
  p_role TEXT DEFAULT 'cashier'
)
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
    RETURN jsonb_build_object(
      'ok', FALSE,
      'status', 'UNAUTHORIZED',
      'message', 'UNAUTHORIZED: Cashier does not have permission.',
      'card', NULL,
      'customer', NULL,
      'redemption', NULL
    );
  END IF;

  SELECT * INTO v_role_row
  FROM public.staff_roles
  WHERE role = v_role AND active = TRUE
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'status', 'UNAUTHORIZED',
      'message', 'UNAUTHORIZED: Cashier does not have permission.',
      'card', NULL,
      'customer', NULL,
      'redemption', NULL
    );
  END IF;

  SELECT *
  INTO v_card
  FROM public.scratch_cards
  WHERE qr_token = v_raw OR UPPER(scratch_card_code) = v_upper
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'status', 'INVALID',
      'message', 'INVALID CARD: Unknown or tampered card.',
      'card', NULL,
      'customer', NULL,
      'redemption', NULL
    );
  END IF;

  SELECT * INTO v_customer FROM public.customers WHERE id = v_card.customer_id LIMIT 1;
  SELECT * INTO v_redemption FROM public.scratch_redemptions WHERE scratch_card_id = v_card.id LIMIT 1;

  v_masked_phone := CASE
    WHEN v_customer.phone IS NOT NULL AND length(v_customer.phone) >= 4
      THEN repeat('*', GREATEST(length(v_customer.phone) - 4, 2)) || right(v_customer.phone, 4)
    ELSE '******'
  END;

  IF v_card.status = 'Redeemed' OR v_redemption.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'status', 'ALREADY_REDEEMED',
      'message', 'ALREADY REDEEMED: This card was previously used.',
      'card', to_jsonb(v_card),
      'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_masked_phone),
      'redemption', to_jsonb(v_redemption)
    );
  END IF;

  IF v_card.status = 'Expired' OR v_card.expiry_date < v_today THEN
    IF v_card.status <> 'Expired' THEN
      UPDATE public.scratch_cards SET status = 'Expired' WHERE id = v_card.id RETURNING * INTO v_card;
    END IF;
    RETURN jsonb_build_object(
      'ok', FALSE,
      'status', 'EXPIRED',
      'message', 'EXPIRED CARD: Redemption period has ended.',
      'card', to_jsonb(v_card),
      'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_masked_phone),
      'redemption', NULL
    );
  END IF;

  v_txn_id := 'TXN-' || to_char(v_now AT TIME ZONE 'Asia/Kolkata', 'YYYYMMDD-HH24MISS')
              || '-' || upper(substr(replace(gen_random_uuid()::TEXT, '-', ''), 1, 6));

  INSERT INTO public.scratch_redemptions (
    transaction_id, scratch_card_id, scratch_card_code, customer_id,
    redeemed_by_admin_id, redeemed_at, reward_value, notes
  )
  VALUES (
    v_txn_id, v_card.id, v_card.scratch_card_code, v_card.customer_id,
    v_actor, v_now, v_card.reward_value, COALESCE(p_notes, '')
  )
  RETURNING * INTO v_redemption;

  UPDATE public.scratch_cards
  SET status = 'Redeemed',
      scratched_at = COALESCE(scratched_at, v_now),
      redeemed_at = v_now,
      redeemed_by = v_actor,
      redemption_transaction_id = v_txn_id
  WHERE id = v_card.id
  RETURNING * INTO v_card;

  INSERT INTO public.notifications (id, customer_id, title, message, category, is_read)
  VALUES (
    'NTF-' || extract(epoch FROM clock_timestamp())::BIGINT::TEXT || '-' || floor(random() * 900 + 100)::TEXT,
    v_card.customer_id,
    'Reward Earned & Redeemed',
    'Scratch card ' || v_card.scratch_card_code || ' (' || v_card.reward_value || ') redeemed! Transaction ID: ' || v_txn_id,
    'reward',
    FALSE
  );

  INSERT INTO public.audit_logs (id, actor, action, target, details)
  VALUES (
    'LOG-' || extract(epoch FROM clock_timestamp())::BIGINT::TEXT || '-' || floor(random() * 900 + 100)::TEXT,
    v_actor,
    'SCRATCH_CARD_REDEEMED',
    v_card.scratch_card_code,
    'Redeemed ' || v_card.reward_value || ' · Transaction ' || v_txn_id
  );

  RETURN jsonb_build_object(
    'ok', TRUE,
    'status', 'REDEEMED',
    'message', 'REDEMPTION SUCCESSFUL',
    'card', to_jsonb(v_card),
    'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_masked_phone),
    'redemption', to_jsonb(v_redemption)
  );
END;
$$;

-- 8. Row Level Security & Function Privileges
ALTER TABLE public.staff_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscriptions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON FUNCTION public.generate_pari_qr_token() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rpc_verify_scratch_card(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rpc_redeem_scratch_card(TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.generate_pari_qr_token() TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_verify_scratch_card(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_redeem_scratch_card(TEXT, TEXT, TEXT, TEXT) TO service_role;
