-- ============================================================================
-- PARI COLLECTION CRM — Unique Customer ID & Atomic One-Time Scratch Card Migration
-- Safe & Idempotent: preserves all existing customers, coupons, purchases, and auth users.
-- Run in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. Sequence Tables (Monthly Atomic Counters in Asia/Kolkata Timezone)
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

-- 2. Cashier Role Passcode Support on Store Settings
ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS cashier_password_hash TEXT;

-- 3. Atomic Customer ID Generator: PARI-YYYYMM-000001 (Asia/Kolkata)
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

-- 4. Atomic Scratch Card Code Generator: PARISC-YYYYMM-000001 (Asia/Kolkata)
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

-- 5. Safe Migration for Existing Customers to PARI-YYYYMM-000001 (Preserves All Linked Records)
DO $$
DECLARE
  rec RECORD;
  v_new_id TEXT;
BEGIN
  -- Seed customer_sequences with any already-migrated PARI-YYYYMM-NNNNNN rows first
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

-- Ensure any future direct inserts without a PARI-YYYYMM-NNNNNN ID still receive a valid atomic ID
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

-- 6. Upgrade scratch_cards Schema (UUID PK, issue_date, redemption_transaction_id, PARISC-YYYYMM-NNNNNN)
ALTER TABLE public.scratch_cards
  ADD COLUMN IF NOT EXISTS issue_date DATE NOT NULL DEFAULT ((NOW() AT TIME ZONE 'Asia/Kolkata')::DATE);

ALTER TABLE public.scratch_cards
  ADD COLUMN IF NOT EXISTS redemption_transaction_id TEXT;

UPDATE public.scratch_cards
SET issue_date = COALESCE(issue_date, (issued_at AT TIME ZONE 'Asia/Kolkata')::DATE)
WHERE issue_date IS NULL;

-- Safely convert legacy TEXT id column on scratch_cards to UUID Primary Key if needed
DO $$
DECLARE
  v_col_type TEXT;
  v_pk_name TEXT;
BEGIN
  SELECT data_type INTO v_col_type
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'scratch_cards' AND column_name = 'id';

  IF v_col_type IS NOT NULL AND v_col_type <> 'uuid' THEN
    ALTER TABLE public.scratch_cards ADD COLUMN IF NOT EXISTS id_uuid UUID DEFAULT gen_random_uuid();
    UPDATE public.scratch_cards SET id_uuid = gen_random_uuid() WHERE id_uuid IS NULL;
    ALTER TABLE public.scratch_cards ALTER COLUMN id_uuid SET NOT NULL;

    SELECT conname INTO v_pk_name
    FROM pg_constraint
    WHERE conrelid = 'public.scratch_cards'::regclass AND contype = 'p'
    LIMIT 1;

    IF v_pk_name IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.scratch_cards DROP CONSTRAINT %I', v_pk_name);
    END IF;

    ALTER TABLE public.scratch_cards DROP COLUMN id;
    ALTER TABLE public.scratch_cards RENAME COLUMN id_uuid TO id;
    ALTER TABLE public.scratch_cards ADD PRIMARY KEY (id);
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_scratch_cards_code_upper
  ON public.scratch_cards (UPPER(scratch_card_code));
CREATE UNIQUE INDEX IF NOT EXISTS idx_scratch_cards_txn_id
  ON public.scratch_cards (redemption_transaction_id)
  WHERE redemption_transaction_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_scratch_cards_status_expiry
  ON public.scratch_cards (status, expiry_date);

-- Seed scratch_card_sequences with any PARISC-YYYYMM-NNNNNN rows
DO $$
BEGIN
  INSERT INTO public.scratch_card_sequences (year_month, last_number, updated_at)
  SELECT
    substring(scratch_card_code FROM '^PARISC-(\d{6})-\d{6}$'),
    MAX(substring(scratch_card_code FROM '^PARISC-\d{6}-(\d{6})$')::INTEGER),
    NOW()
  FROM public.scratch_cards
  WHERE scratch_card_code ~ '^PARISC-\d{6}-\d{6}$'
  GROUP BY 1
  ON CONFLICT (year_month)
  DO UPDATE SET
    last_number = GREATEST(public.scratch_card_sequences.last_number, EXCLUDED.last_number),
    updated_at = NOW();
END;
$$;

-- 7. Permanent One-Time Redemption Audit Ledger (DB-enforced UNIQUE scratch_card_id)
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

CREATE INDEX IF NOT EXISTS idx_scratch_redemptions_customer_id
  ON public.scratch_redemptions (customer_id, redeemed_at DESC);
CREATE INDEX IF NOT EXISTS idx_scratch_redemptions_redeemed_at
  ON public.scratch_redemptions (redeemed_at DESC);

-- Backfill scratch_redemptions for any previously redeemed scratch_cards
INSERT INTO public.scratch_redemptions (
  transaction_id, scratch_card_id, scratch_card_code, customer_id, redeemed_by_admin_id, redeemed_at, reward_value, notes
)
SELECT
  COALESCE(sc.redemption_transaction_id, 'TXN-LEGACY-' || upper(substr(replace(sc.id::TEXT, '-', ''), 1, 8))),
  sc.id,
  sc.scratch_card_code,
  sc.customer_id,
  COALESCE(sc.redeemed_by, 'Store Admin'),
  COALESCE(sc.redeemed_at, NOW()),
  sc.reward_value,
  'Migrated legacy redemption record'
FROM public.scratch_cards sc
WHERE sc.status = 'Redeemed'
ON CONFLICT (scratch_card_id) DO NOTHING;

UPDATE public.scratch_cards sc
SET redemption_transaction_id = sr.transaction_id
FROM public.scratch_redemptions sr
WHERE sc.id = sr.scratch_card_id
  AND sc.redemption_transaction_id IS NULL;

-- 8. Atomic Server-Side RPC: Customer Scratches Their Own Card Exactly Once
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
  SELECT *
  INTO v_card
  FROM public.scratch_cards
  WHERE UPPER(scratch_card_code) = UPPER(btrim(p_code))
  FOR UPDATE;

  IF NOT FOUND OR v_card.customer_id <> p_customer_id THEN
    RAISE EXCEPTION 'Scratch card not found for your account.';
  END IF;

  IF v_card.status = 'Available' AND v_card.expiry_date < v_today THEN
    UPDATE public.scratch_cards
    SET status = 'Expired'
    WHERE id = v_card.id
    RETURNING * INTO v_card;
    RAISE EXCEPTION 'This scratch card has expired.';
  END IF;

  IF v_card.status = 'Expired' THEN
    RAISE EXCEPTION 'This scratch card has expired.';
  END IF;

  -- Available -> Scratched once; subsequent calls return immutable card without changing reward
  IF v_card.status = 'Available' THEN
    UPDATE public.scratch_cards
    SET status = 'Scratched',
        scratched_at = COALESCE(scratched_at, NOW())
    WHERE id = v_card.id
    RETURNING * INTO v_card;

    INSERT INTO public.notifications (id, customer_id, title, message, category, is_read)
    VALUES (
      'NTF-' || extract(epoch FROM clock_timestamp())::BIGINT::TEXT || '-' || floor(random() * 900 + 100)::TEXT,
      v_card.customer_id,
      'Reward Earned',
      'You unlocked ' || v_card.reward_value || ' (' || v_card.reward_title || ') on card ' || v_card.scratch_card_code || '!',
      'reward',
      FALSE
    );

    INSERT INTO public.audit_logs (id, actor, action, target, details)
    VALUES (
      'LOG-' || extract(epoch FROM clock_timestamp())::BIGINT::TEXT || '-' || floor(random() * 900 + 100)::TEXT,
      v_card.customer_id,
      'PORTAL_CARD_SCRATCHED',
      v_card.scratch_card_code,
      'Customer revealed pre-assigned reward: ' || v_card.reward_value
    );
  END IF;

  RETURN v_card;
END;
$$;

-- 9. Atomic Read-Only Verification RPC (Check Does NOT Redeem)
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
  v_clean TEXT := UPPER(btrim(COALESCE(p_code, '')));
BEGIN
  SELECT *
  INTO v_card
  FROM public.scratch_cards
  WHERE UPPER(scratch_card_code) = v_clean
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'status', 'INVALID',
      'message', 'INVALID COUPON',
      'card', NULL,
      'customer', NULL,
      'redemption', NULL
    );
  END IF;

  SELECT * INTO v_customer FROM public.customers WHERE id = v_card.customer_id LIMIT 1;
  SELECT * INTO v_redemption FROM public.scratch_redemptions WHERE scratch_card_id = v_card.id LIMIT 1;

  IF v_card.status = 'Redeemed' OR v_redemption.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'status', 'ALREADY_REDEEMED',
      'message', 'ALREADY REDEEMED',
      'card', to_jsonb(v_card),
      'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_customer.phone),
      'redemption', to_jsonb(v_redemption)
    );
  END IF;

  IF v_card.status = 'Expired' OR v_card.expiry_date < v_today THEN
    RETURN jsonb_build_object(
      'status', 'EXPIRED',
      'message', 'EXPIRED',
      'card', to_jsonb(v_card),
      'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_customer.phone),
      'redemption', NULL
    );
  END IF;

  RETURN jsonb_build_object(
    'status', 'VALID',
    'message', 'VALID – READY TO REDEEM',
    'card', to_jsonb(v_card),
    'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_customer.phone),
    'redemption', NULL
  );
END;
$$;

-- 10. Atomic Cashier/Admin Confirmation Redemption RPC (Row-Locked FOR UPDATE + UNIQUE Guard)
CREATE OR REPLACE FUNCTION public.rpc_redeem_scratch_card(
  p_code TEXT,
  p_admin_id TEXT,
  p_notes TEXT DEFAULT ''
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
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE;
  v_now TIMESTAMPTZ := NOW();
  v_txn_id TEXT;
  v_clean TEXT := UPPER(btrim(COALESCE(p_code, '')));
  v_actor TEXT := COALESCE(NULLIF(btrim(p_admin_id), ''), 'Store Staff');
BEGIN
  SELECT *
  INTO v_card
  FROM public.scratch_cards
  WHERE UPPER(scratch_card_code) = v_clean
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'status', 'INVALID',
      'message', 'INVALID COUPON',
      'card', NULL,
      'customer', NULL,
      'redemption', NULL
    );
  END IF;

  SELECT * INTO v_customer FROM public.customers WHERE id = v_card.customer_id LIMIT 1;
  SELECT * INTO v_redemption FROM public.scratch_redemptions WHERE scratch_card_id = v_card.id LIMIT 1;

  IF v_card.status = 'Redeemed' OR v_redemption.id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'status', 'ALREADY_REDEEMED',
      'message', 'ALREADY REDEEMED',
      'card', to_jsonb(v_card),
      'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_customer.phone),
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
      'message', 'EXPIRED',
      'card', to_jsonb(v_card),
      'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_customer.phone),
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
    'message', 'Redeemed successfully',
    'card', to_jsonb(v_card),
    'customer', jsonb_build_object('id', v_customer.id, 'name', v_customer.name, 'phone', v_customer.phone),
    'redemption', to_jsonb(v_redemption)
  );
END;
$$;

-- 11. Hardened Row Level Security & Function Privileges
ALTER TABLE public.customer_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scratch_card_sequences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scratch_redemptions ENABLE ROW LEVEL SECURITY;

-- Customers can read ONLY their own redemption receipts; never insert/update/delete
DROP POLICY IF EXISTS "Customers read own scratch redemptions" ON public.scratch_redemptions;
CREATE POLICY "Customers read own scratch redemptions"
  ON public.scratch_redemptions FOR SELECT
  TO authenticated
  USING (customer_id = public.current_customer_id());

-- Lock down sequence generators and atomic counter RPCs from direct client browser calls
REVOKE ALL ON FUNCTION public.generate_pari_customer_id(TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_pari_scratch_card_code(TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rpc_scratch_card(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rpc_verify_scratch_card(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rpc_redeem_scratch_card(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.generate_pari_customer_id(TIMESTAMPTZ) TO service_role;
GRANT EXECUTE ON FUNCTION public.generate_pari_scratch_card_code(TIMESTAMPTZ) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_scratch_card(TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_verify_scratch_card(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_redeem_scratch_card(TEXT, TEXT, TEXT) TO service_role;
