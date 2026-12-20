import crypto from 'node:crypto';
import type {
  AdminAuthStatus,
  AdminDashboardData,
  AdminKPIs,
  AuditLog,
  Campaign,
  CampaignCategory,
  Coupon,
  CouponDiscountType,
  Customer,
  CustomerNotification,
  CustomerPortalData,
  CustomerProfile,
  CustomerSegment,
  FooterStyle,
  NewsletterSubscription,
  NotificationCategory,
  PublicConfig,
  Purchase,
  RewardId,
  ScratchCard,
  ScratchCardStatus,
  ScratchRedemption,
  ScratchVerifyResult,
  StaffRole,
  StoreSettings,
} from '../src/types.ts';
import {
  REWARD_TIERS,
  constantTimeEquals,
  createCustomerSessionToken,
  createSessionToken,
  generateQrToken,
  getRewardById,
  hashPassword,
  isEnvPasswordConfigured,
  pickWeightedReward,
  sanitizePublicUrl,
  todayISO,
  verifyPasswordHash,
} from './store.ts';
import { findRotatingOfferByCode } from '../src/data/rotatingOffers.ts';

function getValidatedSupabaseConfig(): { baseUrl: string; serviceKey: string } | null {
  const projectId = process.env.SUPABASE_PROJECT_ID?.trim();
  const rawUrl =
    process.env.SUPABASE_URL?.trim() ||
    (projectId && /^[a-z0-9-]+$/i.test(projectId) ? `https://${projectId}.supabase.co` : '');
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!rawUrl || !serviceKey) return null;

  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname.endsWith('.supabase.co') && !parsed.hostname.endsWith('.supabase.in')) {
      return null;
    }
    return {
      baseUrl: parsed.origin,
      serviceKey,
    };
  } catch {
    return null;
  }
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getValidatedSupabaseConfig());
}

function isPublishableOrAnonKey(key: string): boolean {
  if (key.startsWith('sb_publishable_')) return true;
  if (key.startsWith('eyJ')) {
    try {
      const parts = key.split('.');
      if (parts[1]) {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as { role?: string };
        return payload.role === 'anon' || payload.role === 'authenticated';
      }
    } catch {
      return false;
    }
  }
  return false;
}

async function sbRequest<T>(
  pathWithQuery: string,
  options: {
    method?: string;
    body?: unknown;
    prefer?: string;
  } = {}
): Promise<T> {
  const cfg = getValidatedSupabaseConfig();
  if (!cfg) {
    throw new Error('Supabase credentials are not configured.');
  }

  const headers: Record<string, string> = {
    apikey: cfg.serviceKey,
    'Content-Type': 'application/json',
  };
  // Legacy JWT keys (eyJ...) require Authorization: Bearer; opaque sb_secret_/sb_publishable_ keys must only use apikey
  if (cfg.serviceKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${cfg.serviceKey}`;
  }
  if (options.prefer) {
    headers.Prefer = options.prefer;
  }

  const response = await fetch(`${cfg.baseUrl}/rest/v1/${pathWithQuery}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(10000),
  });

  const text = await response.text();
  const parsed = text ? (JSON.parse(text) as unknown) : null;
  if (!response.ok) {
    const rawMsg =
      parsed && typeof parsed === 'object' && 'message' in parsed
        ? String((parsed as { message: unknown }).message)
        : '';
    if (/permission denied for (table|schema|sequence)/i.test(rawMsg)) {
      const hint = isPublishableOrAnonKey(cfg.serviceKey)
        ? 'Your backend is currently using a public/anon key instead of SUPABASE_SERVICE_ROLE_KEY (sb_secret_... or service_role JWT).'
        : 'Verify SUPABASE_SERVICE_ROLE_KEY is the secret/service_role key and run supabase/schema.sql in Supabase SQL Editor to grant table permissions.';
      throw new Error(`${rawMsg} — ${hint}`);
    }
    throw new Error(rawMsg || `Supabase request failed (${response.status})`);
  }
  return parsed as T;
}

async function sbAuthRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    userBearerToken?: string;
  } = {}
): Promise<T> {
  const cfg = getValidatedSupabaseConfig();
  if (!cfg) {
    throw new Error('Supabase credentials are not configured.');
  }

  const headers: Record<string, string> = {
    apikey: cfg.serviceKey,
    'Content-Type': 'application/json',
  };
  if (options.userBearerToken) {
    headers.Authorization = `Bearer ${options.userBearerToken}`;
  } else if (cfg.serviceKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${cfg.serviceKey}`;
  }

  const response = await fetch(`${cfg.baseUrl}/auth/v1/${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(10000),
  });

  const text = await response.text();
  const parsed = text ? (JSON.parse(text) as unknown) : null;
  if (!response.ok) {
    const obj = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    const msg = String(obj.msg || obj.error_description || obj.message || obj.error || '');
    throw new Error(msg || `Supabase Auth failed (${response.status})`);
  }
  return parsed as T;
}

function isSchemaCacheMissingError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /schema cache|PGRST20\d|Could not find the (table|function|column)|does not exist/i.test(msg);
}

async function sbRequestSafe<T>(
  pathWithQuery: string,
  fallback: T,
  options: {
    method?: string;
    body?: unknown;
    prefer?: string;
  } = {}
): Promise<T> {
  try {
    return await sbRequest<T>(pathWithQuery, options);
  } catch (err) {
    if (isSchemaCacheMissingError(err)) return fallback;
    throw err;
  }
}

function stripKeys<T extends Record<string, unknown>>(obj: T, keysToStrip: string[]): Record<string, unknown> {
  const clone: Record<string, unknown> = { ...obj };
  for (const k of keysToStrip) {
    delete clone[k];
  }
  return clone;
}

const CUSTOMER_EXTENDED_COLS = [
  'email',
  'whatsapp_verified',
  'is_blocked',
  'gender',
  'privacy_accepted',
  'privacy_accepted_at',
  'registration_source',
];
const COUPON_EXTENDED_COLS = [
  'id',
  'coupon_code',
  'title',
  'discount_type',
  'discount_value',
  'minimum_purchase',
  'maximum_discount',
  'issue_date',
  'status',
  'terms',
];
const PURCHASE_EXTENDED_COLS = [
  'invoice_number',
  'purchase_amount',
  'final_amount',
  'discount_amount',
  'rewards_earned',
];
const CAMPAIGN_EXTENDED_COLS = [
  'title',
  'description',
  'category',
  'discount_type',
  'discount_value',
  'minimum_purchase',
  'maximum_discount',
  'start_date',
  'expiry_date',
  'status',
  'allow_duplicate_claim',
  'target_segment',
];

async function insertCustomerSafe(body: Record<string, unknown>): Promise<DbCustomerRow[]> {
  try {
    return await sbRequest<DbCustomerRow[]>('customers', {
      method: 'POST',
      prefer: 'return=representation',
      body,
    });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    return sbRequest<DbCustomerRow[]>('customers', {
      method: 'POST',
      prefer: 'return=representation',
      body: stripKeys(body, CUSTOMER_EXTENDED_COLS),
    });
  }
}

async function patchCustomerSafe(filterQuery: string, patch: Record<string, unknown>): Promise<DbCustomerRow[]> {
  if (Object.keys(patch).length === 0) return [];
  try {
    return await sbRequest<DbCustomerRow[]>(filterQuery, {
      method: 'PATCH',
      prefer: 'return=representation',
      body: patch,
    });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    const stripped = stripKeys(patch, CUSTOMER_EXTENDED_COLS);
    if (Object.keys(stripped).length === 0) return [];
    return sbRequest<DbCustomerRow[]>(filterQuery, {
      method: 'PATCH',
      prefer: 'return=representation',
      body: stripped,
    });
  }
}

async function findCustomerByEmailSafe(email: string): Promise<DbCustomerRow | undefined> {
  if (!email) return undefined;
  const rows = await sbRequestSafe<DbCustomerRow[]>(
    `customers?email=eq.${encodeURIComponent(email)}&limit=1`,
    []
  );
  return rows[0];
}

async function fetchActiveCustomersSafe(): Promise<DbCustomerRow[]> {
  try {
    return await sbRequest<DbCustomerRow[]>('customers?is_blocked=eq.false&order=created_at.desc');
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    return sbRequest<DbCustomerRow[]>('customers?order=created_at.desc');
  }
}

async function insertCouponSafe(
  body: Record<string, unknown> | Array<Record<string, unknown>>
): Promise<DbCouponRow[]> {
  try {
    return await sbRequest<DbCouponRow[]>('coupons', {
      method: 'POST',
      prefer: 'return=representation',
      body,
    });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    const fallbackBody = Array.isArray(body)
      ? body.map((r) => stripKeys(r, COUPON_EXTENDED_COLS))
      : stripKeys(body, COUPON_EXTENDED_COLS);
    return sbRequest<DbCouponRow[]>('coupons', {
      method: 'POST',
      prefer: 'return=representation',
      body: fallbackBody,
    });
  }
}

async function patchCouponSafe(filterQuery: string, patch: Record<string, unknown>): Promise<DbCouponRow[]> {
  try {
    return await sbRequest<DbCouponRow[]>(filterQuery, {
      method: 'PATCH',
      prefer: 'return=representation',
      body: patch,
    });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    const stripped = stripKeys(patch, COUPON_EXTENDED_COLS);
    if (Object.keys(stripped).length === 0) return [];
    return sbRequest<DbCouponRow[]>(filterQuery, {
      method: 'PATCH',
      prefer: 'return=representation',
      body: stripped,
    });
  }
}

async function insertPurchaseSafe(body: Record<string, unknown>): Promise<DbPurchaseRow[]> {
  try {
    return await sbRequest<DbPurchaseRow[]>('purchases', {
      method: 'POST',
      prefer: 'return=representation',
      body,
    });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    return sbRequest<DbPurchaseRow[]>('purchases', {
      method: 'POST',
      prefer: 'return=representation',
      body: stripKeys(body, PURCHASE_EXTENDED_COLS),
    });
  }
}

async function insertCampaignSafe(body: Record<string, unknown>): Promise<DbCampaignRow[]> {
  try {
    return await sbRequest<DbCampaignRow[]>('campaigns', {
      method: 'POST',
      prefer: 'return=representation',
      body,
    });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    return sbRequest<DbCampaignRow[]>('campaigns', {
      method: 'POST',
      prefer: 'return=representation',
      body: stripKeys(body, CAMPAIGN_EXTENDED_COLS),
    });
  }
}

async function patchCampaignSafe(filterQuery: string, patch: Record<string, unknown>): Promise<DbCampaignRow[]> {
  try {
    return await sbRequest<DbCampaignRow[]>(filterQuery, {
      method: 'PATCH',
      prefer: 'return=representation',
      body: patch,
    });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    return sbRequest<DbCampaignRow[]>(filterQuery, {
      method: 'PATCH',
      prefer: 'return=representation',
      body: stripKeys(patch, CAMPAIGN_EXTENDED_COLS),
    });
  }
}

function getKolkataYearMonth(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value || String(new Date().getFullYear());
  const m = parts.find((p) => p.type === 'month')?.value || String(new Date().getMonth() + 1).padStart(2, '0');
  return `${y}${m}`;
}

function computeSegment(visitCount: number, totalSpent: number): CustomerSegment {
  if (totalSpent >= 5000 || visitCount >= 3) return 'VIP';
  if (visitCount >= 2 || totalSpent >= 2000) return 'Repeat';
  return 'New';
}

async function sbGenerateCustomerId(): Promise<string> {
  try {
    return await sbRequest<string>('rpc/generate_pari_customer_id', {
      method: 'POST',
      body: {},
    });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    const ym = getKolkataYearMonth();
    const rows = await sbRequestSafe<Array<{ id: string }>>(
      `customers?select=id&id=like.${encodeURIComponent(`PARI-${ym}-*`)}&order=id.desc&limit=50`,
      []
    );
    let maxNum = 0;
    const re = new RegExp(`^PARI-${ym}-(\\d{6})$`);
    for (const r of rows) {
      const m = re.exec(r.id || '');
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
    return `PARI-${ym}-${String(maxNum + 1).padStart(6, '0')}`;
  }
}

async function sbGenerateScratchCardCode(): Promise<string> {
  try {
    return await sbRequest<string>('rpc/generate_pari_scratch_card_code', {
      method: 'POST',
      body: {},
    });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    const ym = getKolkataYearMonth();
    return `PARISC-${ym}-${crypto.randomInt(100000, 999999)}`;
  }
}

/* --------------------------------------------------------------------------
   Row Mappers (snake_case DB <-> camelCase App Types)
   -------------------------------------------------------------------------- */
interface DbCustomerRow {
  id: string;
  name: string;
  phone: string;
  email?: string;
  city: string;
  birthday: string;
  favorite_category: string;
  gender?: string;
  whatsapp_opt_in: boolean;
  whatsapp_verified?: boolean;
  privacy_accepted?: boolean;
  privacy_accepted_at?: string | null;
  registration_source?: string;
  is_blocked?: boolean;
  segment: CustomerSegment;
  total_spent: number;
  visit_count: number;
  last_visit_at: string;
  created_at: string;
}

interface DbProfileRow {
  id: string;
  auth_user_id: string | null;
  customer_id: string;
  full_name: string;
  whatsapp_number: string;
  email: string;
  membership_level: CustomerSegment;
  is_blocked: boolean;
  whatsapp_verified: boolean;
  created_at: string;
}

interface DbCouponRow {
  id?: string;
  code: string;
  coupon_code?: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  reward_id: RewardId;
  reward_title: string;
  title?: string;
  short_label: string;
  discount_type?: CouponDiscountType;
  discount_value?: number;
  min_spend: number;
  maximum_discount?: number;
  issued_at: string;
  expiry_date: string;
  status?: 'Active' | 'Used' | 'Expired';
  terms?: string;
  scratched: boolean;
  scratched_at: string | null;
  redeemed: boolean;
  redeemed_at: string | null;
  redeemed_by: string | null;
  bill_amount: number | null;
  campaign_id: string;
}

interface DbScratchCardRow {
  id: string;
  customer_id: string;
  scratch_card_code: string;
  qr_token?: string;
  reward_id: RewardId;
  reward_type: CouponDiscountType;
  reward_value: string;
  reward_title: string;
  min_purchase: number;
  max_discount: number;
  status: ScratchCardStatus;
  issue_date?: string | null;
  expiry_date: string;
  issued_at: string;
  scratched_at: string | null;
  redeemed_at: string | null;
  redeemed_by: string | null;
  redemption_transaction_id?: string | null;
  campaign_id: string | null;
}

interface DbRedemptionRow {
  id: string;
  transaction_id: string;
  scratch_card_id: string;
  scratch_card_code: string;
  customer_id: string;
  redeemed_by_admin_id: string;
  redeemed_at: string;
  reward_value: string;
  notes: string;
}

interface DbPurchaseRow {
  id: string;
  customer_id: string;
  customer_name: string;
  customer_phone: string;
  invoice_number?: string;
  purchase_amount?: number;
  amount: number;
  items_summary: string;
  coupon_code: string | null;
  discount_applied: number;
  rewards_earned?: string;
  recorded_by: string;
  created_at: string;
}

interface DbCampaignRow {
  id: string;
  name: string;
  title?: string;
  description?: string;
  category?: CampaignCategory;
  channel: 'WhatsApp' | 'QR Counter' | 'In-Store';
  default_reward_id: RewardId;
  discount_type?: CouponDiscountType;
  discount_value?: number;
  minimum_purchase?: number;
  maximum_discount?: number;
  terms?: string;
  start_date?: string;
  expiry_date?: string;
  expiry_days: number;
  active: boolean;
  status?: 'Active' | 'Paused' | 'Expired';
  allow_duplicate_claim?: boolean;
  target_segment?: 'ALL' | CustomerSegment;
  issued_count: number;
  redeemed_count: number;
  created_at: string;
}

interface DbNotificationRow {
  id: string;
  customer_id: string;
  title: string;
  message: string;
  category: NotificationCategory;
  is_read: boolean;
  created_at: string;
}

interface DbSettingsRow {
  id: number;
  shop_name: string;
  shop_tagline: string;
  whatsapp_shop_number: string;
  contact_number?: string;
  business_email?: string;
  store_address: string;
  opening_hours?: string;
  footer_logo_url?: string;
  footer_description?: string;
  facebook_url?: string;
  instagram_url?: string;
  youtube_url?: string;
  footer_style?: FooterStyle;
  footer_promo_text?: string;
  default_expiry_days: number;
  scratch_threshold: number;
  admin_password_hash: string | null;
  cashier_password_hash?: string | null;
}

interface DbNewsletterRow {
  id: string;
  customer_name: string;
  whatsapp_number: string;
  consent_given: boolean;
  consent_timestamp: string;
  unsubscribed: boolean;
  unsubscribed_at: string | null;
  source: string;
}

interface DbStaffRoleRow {
  id: string;
  user_key: string;
  role: 'super_admin' | 'admin' | 'cashier' | 'customer';
  display_name: string;
  passcode_hash: string | null;
  active: boolean;
}

interface DbAuditRow {
  id: string;
  actor: string;
  action: string;
  target: string;
  details: string;
  created_at: string;
}

function mapCustomer(r: DbCustomerRow): Customer {
  return {
    id: r.id,
    name: r.name,
    phone: r.phone,
    email: r.email || '',
    city: r.city || '',
    birthday: r.birthday || '',
    favoriteCategory: r.favorite_category || 'Ethnic & Festive Wear',
    whatsappOptIn: Boolean(r.whatsapp_opt_in),
    whatsappVerified: r.whatsapp_verified !== false,
    isBlocked: Boolean(r.is_blocked),
    segment: r.segment || 'New',
    totalSpent: Number(r.total_spent || 0),
    visitCount: Number(r.visit_count || 0),
    lastVisitAt: r.last_visit_at,
    createdAt: r.created_at,
  };
}

function mapCoupon(r: DbCouponRow): Coupon {
  const tier = getRewardById(r.reward_id);
  const today = todayISO(0);
  const computedStatus = r.redeemed ? 'Used' : r.expiry_date < today ? 'Expired' : 'Active';
  return {
    id: r.id || r.code,
    code: r.code,
    couponCode: r.coupon_code || r.code,
    customerId: r.customer_id,
    customerName: r.customer_name,
    customerPhone: r.customer_phone || '',
    rewardId: r.reward_id,
    rewardTitle: r.reward_title,
    title: r.title || r.reward_title,
    shortLabel: r.short_label,
    discountType: r.discount_type || tier.discountType || 'flat',
    discountValue: Number(r.discount_value ?? tier.discountValue ?? 100),
    minSpend: Number(r.min_spend),
    maximumDiscount: Number(r.maximum_discount ?? tier.maxDiscount ?? r.min_spend),
    issuedAt: r.issued_at,
    expiryDate: r.expiry_date,
    status: computedStatus,
    terms:
      r.terms ||
      `Valid at Pari Collection offline store on minimum purchase of ₹${r.min_spend}. Single-use per bill.`,
    scratched: Boolean(r.scratched),
    scratchedAt: r.scratched_at,
    redeemed: Boolean(r.redeemed),
    redeemedAt: r.redeemed_at,
    redeemedBy: r.redeemed_by,
    billAmount: r.bill_amount !== null ? Number(r.bill_amount) : null,
    campaignId: r.campaign_id || 'CMP-QR-CLUB',
  };
}

function mapScratchCard(r: DbScratchCardRow, customerName?: string): ScratchCard {
  const today = todayISO(0);
  return {
    id: r.id,
    customerId: r.customer_id,
    customerName,
    scratchCardCode: r.scratch_card_code,
    qrToken: r.qr_token || '',
    rewardId: r.reward_id,
    rewardType: r.reward_type,
    rewardValue: r.reward_value,
    rewardTitle: r.reward_title,
    minPurchase: Number(r.min_purchase),
    maxDiscount: Number(r.max_discount || 0),
    status: r.status === 'Available' && r.expiry_date < today ? 'Expired' : r.status,
    issueDate: r.issue_date || r.issued_at.slice(0, 10),
    expiryDate: r.expiry_date,
    issuedAt: r.issued_at,
    scratchedAt: r.scratched_at,
    redeemedAt: r.redeemed_at,
    redeemedBy: r.redeemed_by,
    redemptionTransactionId: r.redemption_transaction_id || null,
    campaignId: r.campaign_id || 'CMP-QR-CLUB',
  };
}

function mapRedemption(r: DbRedemptionRow, customerName?: string): ScratchRedemption {
  return {
    id: r.id,
    transactionId: r.transaction_id,
    scratchCardId: r.scratch_card_id,
    scratchCardCode: r.scratch_card_code,
    customerId: r.customer_id,
    customerName,
    redeemedByAdminId: r.redeemed_by_admin_id,
    redeemedAt: r.redeemed_at,
    rewardValue: r.reward_value,
    notes: r.notes || '',
  };
}

function mapPurchase(r: DbPurchaseRow): Purchase {
  const amt = Number(r.amount);
  const disc = Number(r.discount_applied || 0);
  return {
    id: r.id,
    customerId: r.customer_id,
    customerName: r.customer_name,
    customerPhone: r.customer_phone,
    invoiceNumber: r.invoice_number || r.id,
    purchaseAmount: Number(r.purchase_amount ?? amt + disc),
    amount: amt,
    itemsSummary: r.items_summary,
    couponCode: r.coupon_code,
    discountApplied: disc,
    rewardsEarned: r.rewards_earned || (disc > 0 ? `₹${disc} Saved` : 'Prime Visit'),
    recordedBy: r.recorded_by,
    createdAt: r.created_at,
  };
}

function mapCampaign(r: DbCampaignRow): Campaign {
  return {
    id: r.id,
    name: r.name,
    title: r.title || r.name,
    description: r.description || '',
    category: r.category || 'Festival',
    channel: r.channel,
    defaultRewardId: r.default_reward_id,
    discountType: r.discount_type || 'flat',
    discountValue: Number(r.discount_value ?? 100),
    minimumPurchase: Number(r.minimum_purchase ?? 999),
    maximumDiscount: Number(r.maximum_discount ?? 150),
    terms: r.terms || 'Valid at Pari Collection offline store only.',
    startDate: r.start_date || r.created_at.slice(0, 10),
    expiryDate: r.expiry_date || todayISO(Number(r.expiry_days || 14)),
    expiryDays: Number(r.expiry_days),
    active: Boolean(r.active),
    status: r.status || (r.active ? 'Active' : 'Paused'),
    allowDuplicateClaim: Boolean(r.allow_duplicate_claim),
    targetSegment: r.target_segment || 'ALL',
    issuedCount: Number(r.issued_count || 0),
    redeemedCount: Number(r.redeemed_count || 0),
    createdAt: r.created_at,
  };
}

function mapNotification(r: DbNotificationRow): CustomerNotification {
  return {
    id: r.id,
    customerId: r.customer_id,
    title: r.title,
    message: r.message,
    category: r.category,
    isRead: Boolean(r.is_read),
    createdAt: r.created_at,
  };
}

function mapSettings(r?: DbSettingsRow): StoreSettings {
  return {
    shopName: r?.shop_name || 'PARI COLLECTION',
    shopTagline: r?.shop_tagline || 'Your Style, Your Elegance.',
    whatsappShopNumber:
      r?.whatsapp_shop_number || (process.env.WHATSAPP_SHOP_NUMBER || '918574171107').replace(/\D/g, ''),
    contactNumber: r?.contact_number || '',
    businessEmail: r?.business_email || '',
    storeAddress: r?.store_address || 'Pari Collection Shop, Lateef Market, Nai Bazar, Khairabad (261131), District Sitapur (UP) INDIA.',
    openingHours: r?.opening_hours || '09 AM to 08 PM',
    footerLogoUrl: r?.footer_logo_url || '',
    footerDescription:
      r?.footer_description ||
      "Discover beautiful women's fashion at Pari Collection. Explore elegant collections, exciting promotional offers and exclusive customer rewards. Visit our store and make every occasion special.",
    facebookUrl: r?.facebook_url || '',
    instagramUrl: r?.instagram_url || '',
    youtubeUrl: r?.youtube_url || '',
    footerStyle: r?.footer_style || 'wine',
    footerPromoText:
      r?.footer_promo_text ||
      'Get exclusive offers, new arrivals and exciting rewards directly on WhatsApp.',
    defaultExpiryDays: Number(r?.default_expiry_days || 14),
    scratchThreshold: Number(r?.scratch_threshold || 40),
    gasConfigured: Boolean(process.env.GAS_WEB_APP_URL?.trim()),
    databaseMode: 'supabase',
  };
}

function mapNewsletter(r: DbNewsletterRow): NewsletterSubscription {
  return {
    id: r.id,
    customerName: r.customer_name,
    whatsappNumber: r.whatsapp_number,
    consentGiven: Boolean(r.consent_given),
    consentTimestamp: r.consent_timestamp,
    unsubscribed: Boolean(r.unsubscribed),
    unsubscribedAt: r.unsubscribed_at,
    source: r.source || 'footer',
  };
}

function mapAudit(r: DbAuditRow): AuditLog {
  return {
    id: r.id,
    actor: r.actor,
    action: r.action,
    target: r.target,
    details: r.details,
    createdAt: r.created_at,
  };
}

async function appendAudit(actor: string, action: string, target: string, details: string): Promise<void> {
  await sbRequestSafe('audit_logs', null, {
    method: 'POST',
    body: {
      id: `LOG-${Date.now()}-${crypto.randomInt(100, 999)}`,
      actor,
      action,
      target,
      details,
    },
  });
}

async function getSettingsRow(): Promise<DbSettingsRow | undefined> {
  const rows = await sbRequestSafe<DbSettingsRow[]>('store_settings?id=eq.1&limit=1', []);
  return rows[0];
}

/* --------------------------------------------------------------------------
   Public & Auth Operations
   -------------------------------------------------------------------------- */
export async function sbGetPublicConfig(): Promise<PublicConfig> {
  const [settingsRow, campaigns, customers] = await Promise.all([
    getSettingsRow(),
    sbRequestSafe<DbCampaignRow[]>('campaigns?active=eq.true&order=created_at.desc', []),
    sbRequestSafe<Array<{ id: string }>>('customers?select=id', []),
  ]);
  const settings = mapSettings(settingsRow);
  const today = todayISO(0);
  const activeOffers = campaigns
    .map(mapCampaign)
    .filter((c) => c.active && (!c.expiryDate || c.expiryDate >= today));

  return {
    shopName: settings.shopName,
    shopTagline: settings.shopTagline,
    storeAddress: settings.storeAddress,
    whatsappShopNumber: settings.whatsappShopNumber,
    contactNumber: settings.contactNumber || '',
    businessEmail: settings.businessEmail || '',
    openingHours: settings.openingHours || '09 AM to 08 PM',
    footerLogoUrl: settings.footerLogoUrl || '',
    footerDescription:
      settings.footerDescription ||
      "Discover beautiful women's fashion at Pari Collection. Explore elegant collections, exciting promotional offers and exclusive customer rewards. Visit our store and make every occasion special.",
    facebookUrl: settings.facebookUrl || '',
    instagramUrl: settings.instagramUrl || '',
    youtubeUrl: settings.youtubeUrl || '',
    footerStyle: settings.footerStyle || 'wine',
    footerPromoText:
      settings.footerPromoText ||
      'Get exclusive offers, new arrivals and exciting rewards directly on WhatsApp.',
    rewardTiers: REWARD_TIERS,
    clubMemberCount: customers.length,
    activeCampaignName: activeOffers[0]?.name || campaigns[0]?.name || 'Lucky Shopping Scratch Card',
    activeOffers,
  };
}

export async function sbRegisterClubCustomer(input: {
  name: string;
  phone: string;
  city?: string;
  birthday?: string;
  gender?: string;
  favoriteCategory?: string;
  password?: string;
  whatsappOptIn: boolean;
  privacyAccepted?: boolean;
  registrationSource?: string;
}): Promise<{
  customer: Customer;
  coupon: Coupon;
  isReturning: boolean;
  token: string;
  profile: CustomerProfile;
}> {
  const cleanName = input.name.trim();
  const cleanPhone = input.phone.replace(/\D/g, '');
  const cleanPassword = (input.password || '').trim();
  if (cleanName.length < 2) throw new Error('Please enter your full name.');
  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    throw new Error('Please enter a valid 10-digit Indian mobile number.');
  }
  if (cleanPassword.length > 0 && cleanPassword.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const nowIso = new Date().toISOString();
  const genderValue = input.gender?.trim() || input.favoriteCategory?.trim() || 'Female';
  const privacyAccepted = input.privacyAccepted !== false;
  const registrationSource = input.registrationSource?.trim() || 'website_registration';

  const existingRows = await sbRequest<DbCustomerRow[]>(
    `customers?phone=eq.${encodeURIComponent(cleanPhone)}&limit=1`
  );
  let customerRow: DbCustomerRow;
  let isReturning = false;

  if (existingRows[0]) {
    if (existingRows[0].is_blocked) {
      throw new Error('Your account has been deactivated by store administration. Contact store support.');
    }
    const existingProfiles = await sbRequestSafe<DbProfileRow[]>(
      `profiles?customer_id=eq.${encodeURIComponent(existingRows[0].id)}&limit=1`,
      []
    );
    if (existingProfiles[0]?.is_blocked) {
      throw new Error('Your account has been deactivated by store administration. Contact store support.');
    }
    if (existingProfiles[0]?.auth_user_id) {
      throw new Error('An account with this WhatsApp number already exists. Please sign in.');
    }

    isReturning = true;
    const updated = await patchCustomerSafe(`customers?id=eq.${encodeURIComponent(existingRows[0].id)}`, {
      name: cleanName,
      city: input.city?.trim() || existingRows[0].city,
      birthday: input.birthday?.trim() || existingRows[0].birthday,
      favorite_category: input.favoriteCategory?.trim() || genderValue || existingRows[0].favorite_category,
      gender: genderValue || existingRows[0].gender || '',
      whatsapp_opt_in: Boolean(input.whatsappOptIn),
      privacy_accepted: privacyAccepted,
      privacy_accepted_at: privacyAccepted ? nowIso : existingRows[0].privacy_accepted_at || null,
      registration_source: existingRows[0].registration_source || registrationSource,
      last_visit_at: nowIso,
    });
    customerRow = updated[0] || existingRows[0];
  } else {
    const newId = await sbGenerateCustomerId();
    const inserted = await insertCustomerSafe({
      id: newId,
      name: cleanName,
      phone: cleanPhone,
      city: input.city?.trim() || '',
      birthday: input.birthday?.trim() || '',
      favorite_category: input.favoriteCategory?.trim() || genderValue,
      gender: genderValue,
      whatsapp_opt_in: Boolean(input.whatsappOptIn),
      privacy_accepted: privacyAccepted,
      privacy_accepted_at: privacyAccepted ? nowIso : null,
      registration_source: registrationSource,
      segment: 'New',
      total_spent: 0,
      visit_count: 0,
    });
    customerRow = inserted[0];
  }

  // If password provided, create Supabase Auth account so member can sign in next time
  let authUserId: string | null = null;
  let sessionToken = '';
  if (cleanPassword) {
    const authEmail = customerRow.email?.trim() || `${cleanPhone}@member.paricollection.local`;
    try {
      const created = await sbAuthRequest<{ id?: string; user?: { id: string } }>('admin/users', {
        method: 'POST',
        body: {
          email: authEmail,
          password: cleanPassword,
          email_confirm: true,
          user_metadata: {
            full_name: cleanName,
            whatsapp_number: cleanPhone,
            customer_id: customerRow.id,
            membership_level: customerRow.segment || 'New',
          },
        },
      });
      authUserId = created.id || created.user?.id || null;
    } catch {
      // Fallback to public signup if admin API unavailable
      const signed = await sbAuthRequest<{ user?: { id: string }; access_token?: string }>('signup', {
        method: 'POST',
        body: {
          email: authEmail,
          password: cleanPassword,
          data: {
            full_name: cleanName,
            whatsapp_number: cleanPhone,
            customer_id: customerRow.id,
            membership_level: customerRow.segment || 'New',
          },
        },
      }).catch(() => null);
      authUserId = signed?.user?.id || null;
      if (signed?.access_token) sessionToken = signed.access_token;
    }

    if (authUserId && !sessionToken) {
      const tokenRes = await sbAuthRequest<{ access_token?: string }>('token?grant_type=password', {
        method: 'POST',
        body: { email: authEmail, password: cleanPassword },
      }).catch(() => null);
      if (tokenRes?.access_token) sessionToken = tokenRes.access_token;
    }
  }

  if (!sessionToken) {
    sessionToken = createCustomerSessionToken(customerRow.id);
  }

  // Keep public.profiles synced with registered member (safe if table not yet migrated)
  const profileRow = await ensureProfileForCustomer(customerRow, authUserId, customerRow.email || '', {
    full_name: customerRow.name,
    whatsapp_number: customerRow.phone,
    membership_level: customerRow.segment || 'New',
  });
  const profile = mapProfile(profileRow, customerRow);

  // Record WhatsApp opt-in consent in newsletter_subscriptions when checked
  if (input.whatsappOptIn) {
    const existingSub = await sbRequestSafe<Array<{ id: string }>>(
      `newsletter_subscriptions?whatsapp_number=eq.${encodeURIComponent(cleanPhone)}&limit=1`,
      []
    );
    if (existingSub[0]) {
      await sbRequestSafe(`newsletter_subscriptions?id=eq.${encodeURIComponent(existingSub[0].id)}`, null, {
        method: 'PATCH',
        body: {
          customer_name: cleanName,
          consent_given: true,
          consent_timestamp: nowIso,
          unsubscribed: false,
          unsubscribed_at: null,
          updated_at: nowIso,
        },
      });
    } else {
      await sbRequestSafe('newsletter_subscriptions', null, {
        method: 'POST',
        body: {
          customer_name: cleanName,
          whatsapp_number: cleanPhone,
          consent_given: true,
          consent_timestamp: nowIso,
          unsubscribed: false,
          source: 'registration',
        },
      });
    }
  }

  const today = todayISO(0);
  const openCoupons = await sbRequest<DbCouponRow[]>(
    `coupons?customer_id=eq.${encodeURIComponent(customerRow.id)}&redeemed=eq.false&expiry_date=gte.${today}&limit=1`
  );
  if (openCoupons[0]) {
    return {
      customer: mapCustomer(customerRow),
      coupon: mapCoupon(openCoupons[0]),
      isReturning,
      token: sessionToken,
      profile,
    };
  }

  const [settingsRow, activeCampaigns] = await Promise.all([
    getSettingsRow(),
    sbRequestSafe<DbCampaignRow[]>('campaigns?active=eq.true&limit=1', []),
  ]);
  const settings = mapSettings(settingsRow);
  const activeCamp = activeCampaigns[0];
  const reward = pickWeightedReward();
  const expiryDays = activeCamp?.expiry_days || settings.defaultExpiryDays || 14;
  const code = `PARI-${crypto.randomInt(100000, 999999)}`;

  const createdCoupon = await insertCouponSafe({
    code,
    coupon_code: code,
    customer_id: customerRow.id,
    customer_name: customerRow.name,
    customer_phone: customerRow.phone,
    reward_id: reward.id,
    reward_title: reward.title,
    title: reward.title,
    short_label: reward.shortLabel,
    discount_type: reward.discountType || 'flat',
    discount_value: reward.discountValue ?? 100,
    min_spend: reward.minSpend,
    minimum_purchase: reward.minSpend,
    maximum_discount: reward.maxDiscount ?? 150,
    issued_at: today,
    issue_date: today,
    expiry_date: todayISO(expiryDays),
    status: 'Active',
    scratched: false,
    redeemed: false,
    campaign_id: activeCamp?.id || 'CMP-QR-CLUB',
  });

  if (activeCamp) {
    await sbRequestSafe(`campaigns?id=eq.${encodeURIComponent(activeCamp.id)}`, null, {
      method: 'PATCH',
      body: { issued_count: Number(activeCamp.issued_count || 0) + 1 },
    });
  }

  await appendAudit(
    'Prime Membership Signup',
    isReturning ? 'MEMBER_UPDATED' : 'MEMBER_REGISTERED',
    customerRow.id,
    `${cleanName} (${cleanPhone}) registered with coupon ${code} (${reward.shortLabel})`
  );

  return {
    customer: mapCustomer(customerRow),
    coupon: mapCoupon(createdCoupon[0]),
    isReturning,
    token: sessionToken,
    profile,
  };
}

export async function sbGetPublicCardByCode(
  code: string
): Promise<{ coupon: Coupon; settings: StoreSettings } | null> {
  const normalized = code.trim().toUpperCase();
  const [couponRows, settingsRow, scratchRows] = await Promise.all([
    sbRequest<DbCouponRow[]>(`coupons?code=eq.${encodeURIComponent(normalized)}&limit=1`),
    getSettingsRow(),
    sbRequestSafe<DbScratchCardRow[]>(
      `scratch_cards?scratch_card_code=eq.${encodeURIComponent(normalized)}&limit=1`,
      []
    ),
  ]);
  if (!couponRows[0]) return null;
  const mappedCoupon = mapCoupon(couponRows[0]);
  return {
    coupon: scratchRows[0]?.qr_token ? { ...mappedCoupon, qrToken: scratchRows[0].qr_token } : mappedCoupon,
    settings: mapSettings(settingsRow),
  };
}

export async function sbMarkCardScratched(code: string): Promise<Coupon> {
  const normalized = code.trim().toUpperCase();
  const updated = await sbRequest<DbCouponRow[]>(
    `coupons?code=eq.${encodeURIComponent(normalized)}&scratched=eq.false`,
    {
      method: 'PATCH',
      prefer: 'return=representation',
      body: {
        scratched: true,
        scratched_at: new Date().toISOString(),
      },
    }
  );

  if (updated[0]) {
    await appendAudit(
      updated[0].customer_name,
      'CARD_SCRATCHED',
      updated[0].code,
      `Customer revealed pre-assigned reward: ${updated[0].short_label}`
    );
    return mapCoupon(updated[0]);
  }

  const existing = await sbRequest<DbCouponRow[]>(
    `coupons?code=eq.${encodeURIComponent(normalized)}&limit=1`
  );
  if (!existing[0]) throw new Error('Coupon code not found.');
  return mapCoupon(existing[0]);
}

export async function sbGetAdminAuthStatus(
  session: { actor: string; role: StaffRole } | null
): Promise<AdminAuthStatus> {
  const envConfigured = isEnvPasswordConfigured();
  const settingsRow = await getSettingsRow();
  const setupRequired = !envConfigured && !settingsRow?.admin_password_hash;
  const cashierConfigured =
    Boolean(process.env.CASHIER_PASSWORD?.trim()) || Boolean(settingsRow?.cashier_password_hash);
  return {
    authenticated: Boolean(session),
    setupRequired,
    envPasswordConfigured: envConfigured,
    cashierConfigured,
    actor: session?.actor || null,
    role: session?.role || null,
  };
}

export async function sbClaimInitialAdminPassword(
  password: string
): Promise<{ token: string; actor: string; role: StaffRole }> {
  if (isEnvPasswordConfigured()) {
    throw new Error('Admin password is already configured via environment secrets.');
  }
  if (password.trim().length < 6) {
    throw new Error('Choose a password with at least 6 characters.');
  }

  const hash = hashPassword(password);
  const updated = await sbRequest<DbSettingsRow[]>(
    'store_settings?id=eq.1&admin_password_hash=is.null',
    {
      method: 'PATCH',
      prefer: 'return=representation',
      body: { admin_password_hash: hash },
    }
  );

  if (!updated[0]) {
    throw new Error('Admin password has already been claimed.');
  }

  await sbRequest('staff_roles?user_key=eq.admin', {
    method: 'PATCH',
    body: { passcode_hash: hash, active: true, updated_at: new Date().toISOString() },
  }).catch(() => undefined);

  await appendAudit('Store Owner', 'ADMIN_PASSWORD_CLAIMED', 'Admin Auth', 'Claimed initial owner password');
  return { token: createSessionToken('Store Owner', 'admin'), actor: 'Store Owner', role: 'admin' };
}

export async function sbAuthenticateAdminPassword(
  password: string,
  requestedRole: StaffRole = 'admin'
): Promise<{ token: string; actor: string; role: StaffRole } | null> {
  const roleRows = await sbRequest<DbStaffRoleRow[]>(
    `staff_roles?role=eq.${encodeURIComponent(requestedRole)}&limit=1`
  ).catch(() => [] as DbStaffRoleRow[]);

  if (roleRows[0] && !roleRows[0].active) {
    return null;
  }

  if (requestedRole === 'cashier') {
    const envCashier = process.env.CASHIER_PASSWORD?.trim();
    if (envCashier && constantTimeEquals(password, envCashier)) {
      return { token: createSessionToken('Store Cashier', 'cashier'), actor: 'Store Cashier', role: 'cashier' };
    }
    const staffHash = roleRows[0]?.passcode_hash;
    if (staffHash && verifyPasswordHash(password, staffHash)) {
      return {
        token: createSessionToken(roleRows[0].display_name || 'Store Cashier', 'cashier'),
        actor: roleRows[0].display_name || 'Store Cashier',
        role: 'cashier',
      };
    }
    const settingsRow = await getSettingsRow();
    if (settingsRow?.cashier_password_hash && verifyPasswordHash(password, settingsRow.cashier_password_hash)) {
      return { token: createSessionToken('Store Cashier', 'cashier'), actor: 'Store Cashier', role: 'cashier' };
    }
    return null;
  }

  if (requestedRole === 'super_admin') {
    const envSuper = process.env.SUPER_ADMIN_PASSWORD?.trim() || process.env.ADMIN_PASSWORD?.trim();
    if (envSuper) {
      return constantTimeEquals(password, envSuper)
        ? { token: createSessionToken('Super Admin', 'super_admin'), actor: 'Super Admin', role: 'super_admin' }
        : null;
    }
    if (roleRows[0]?.passcode_hash) {
      return verifyPasswordHash(password, roleRows[0].passcode_hash)
        ? {
            token: createSessionToken(roleRows[0].display_name || 'Super Admin', 'super_admin'),
            actor: roleRows[0].display_name || 'Super Admin',
            role: 'super_admin',
          }
        : null;
    }
    const settingsRow = await getSettingsRow();
    if (settingsRow?.admin_password_hash && verifyPasswordHash(password, settingsRow.admin_password_hash)) {
      return { token: createSessionToken('Super Admin', 'super_admin'), actor: 'Super Admin', role: 'super_admin' };
    }
    return null;
  }

  const envPass = process.env.ADMIN_PASSWORD?.trim();
  if (envPass) {
    return constantTimeEquals(password, envPass)
      ? { token: createSessionToken('Store Admin', 'admin'), actor: 'Store Admin', role: 'admin' }
      : null;
  }
  if (roleRows[0]?.passcode_hash && verifyPasswordHash(password, roleRows[0].passcode_hash)) {
    return {
      token: createSessionToken(roleRows[0].display_name || 'Store Owner', 'admin'),
      actor: roleRows[0].display_name || 'Store Owner',
      role: 'admin',
    };
  }
  const settingsRow = await getSettingsRow();
  if (!settingsRow?.admin_password_hash) return null;
  return verifyPasswordHash(password, settingsRow.admin_password_hash)
    ? { token: createSessionToken('Store Owner', 'admin'), actor: 'Store Owner', role: 'admin' }
    : null;
}

export async function sbAdminSetCashierPassword(password: string, actor: string): Promise<void> {
  if (password.trim().length < 6) {
    throw new Error('Cashier passcode must be at least 6 characters.');
  }
  const newHash = hashPassword(password);
  await sbRequest<DbSettingsRow[]>('store_settings?id=eq.1', {
    method: 'PATCH',
    prefer: 'return=representation',
    body: { cashier_password_hash: newHash },
  });
  await sbRequest('staff_roles?user_key=eq.cashier', {
    method: 'PATCH',
    body: { passcode_hash: newHash, active: true, updated_at: new Date().toISOString() },
  }).catch(() => undefined);
  await appendAudit(actor, 'CASHIER_PASSWORD_UPDATED', 'Cashier Auth', 'Updated store cashier counter passcode');
}

/* --------------------------------------------------------------------------
   Admin Dashboard & Mutations
   -------------------------------------------------------------------------- */
export async function sbGetAdminDashboardData(): Promise<AdminDashboardData> {
  const [
    customerRows,
    couponRows,
    scratchRows,
    redemptionRows,
    purchaseRows,
    campaignRows,
    notificationRows,
    newsletterRows,
    settingsRow,
    auditRows,
  ] = await Promise.all([
    sbRequestSafe<DbCustomerRow[]>('customers?order=created_at.desc', []),
    sbRequestSafe<DbCouponRow[]>('coupons?order=created_at.desc', []),
    sbRequestSafe<DbScratchCardRow[]>('scratch_cards?order=issued_at.desc', []),
    sbRequestSafe<DbRedemptionRow[]>('scratch_redemptions?order=redeemed_at.desc', []),
    sbRequestSafe<DbPurchaseRow[]>('purchases?order=created_at.desc', []),
    sbRequestSafe<DbCampaignRow[]>('campaigns?order=created_at.desc', []),
    sbRequestSafe<DbNotificationRow[]>('notifications?order=created_at.desc&limit=120', []),
    sbRequestSafe<DbNewsletterRow[]>('newsletter_subscriptions?order=created_at.desc', []),
    getSettingsRow(),
    sbRequestSafe<DbAuditRow[]>('audit_logs?order=created_at.desc&limit=80', []),
  ]);

  const customers = customerRows.map(mapCustomer);
  const custNameMap = new Map(customers.map((c) => [c.id, c.name]));
  const coupons = couponRows.map(mapCoupon);
  const scratchCards = scratchRows.map((r) => mapScratchCard(r, custNameMap.get(r.customer_id)));
  const redemptions = redemptionRows.map((r) => mapRedemption(r, custNameMap.get(r.customer_id)));
  const purchases = purchaseRows.map(mapPurchase);
  const campaigns = campaignRows.map(mapCampaign);
  const notifications = notificationRows.map(mapNotification);
  const newsletterSubscribers = newsletterRows.map(mapNewsletter);
  const settings = mapSettings(settingsRow);
  const auditLogs = auditRows.map(mapAudit);

  const totalRevenue = purchases.reduce((sum, p) => sum + p.amount, 0);
  const couponsIssued = coupons.length;
  const couponsRedeemed = coupons.filter((c) => c.redeemed).length;

  const kpis: AdminKPIs = {
    totalCustomers: customers.length,
    whatsappOptInCount: customers.filter((c) => c.whatsappOptIn).length,
    repeatCustomers: customers.filter((c) => c.visitCount >= 2).length,
    totalRevenue,
    avgOrderValue: purchases.length > 0 ? Math.round(totalRevenue / purchases.length) : 0,
    couponsIssued,
    couponsScratched: coupons.filter((c) => c.scratched).length,
    couponsRedeemed,
    redemptionRate: couponsIssued > 0 ? Math.round((couponsRedeemed / couponsIssued) * 100) : 0,
  };

  return {
    kpis,
    customers,
    coupons,
    scratchCards,
    redemptions,
    purchases,
    campaigns,
    notifications,
    newsletterSubscribers,
    settings,
    auditLogs,
  };
}

export async function sbGetStaffRedemptions(): Promise<{ redemptions: ScratchRedemption[]; settings: StoreSettings }> {
  const [redemptionRows, customerRows, settingsRow] = await Promise.all([
    sbRequest<DbRedemptionRow[]>('scratch_redemptions?order=redeemed_at.desc').catch(() => [] as DbRedemptionRow[]),
    sbRequest<Array<{ id: string; name: string }>>('customers?select=id,name').catch(() => []),
    getSettingsRow(),
  ]);
  const custNameMap = new Map(customerRows.map((c) => [c.id, c.name]));
  return {
    redemptions: redemptionRows.map((r) => mapRedemption(r, custNameMap.get(r.customer_id))),
    settings: mapSettings(settingsRow),
  };
}

async function sbPushNotification(
  customerId: string,
  title: string,
  message: string,
  category: NotificationCategory
): Promise<void> {
  await sbRequest('notifications', {
    method: 'POST',
    body: {
      id: `NTF-${Date.now()}-${crypto.randomInt(100, 999)}`,
      customer_id: customerId,
      title,
      message,
      category,
      is_read: false,
    },
  }).catch(() => undefined);
}

export async function sbAdminIssueCoupon(input: {
  customerName: string;
  customerPhone?: string;
  customerId?: string;
  rewardId: RewardId;
  title?: string;
  discountType?: CouponDiscountType;
  discountValue?: number;
  minSpend?: number;
  maximumDiscount?: number;
  terms?: string;
  expiryDate?: string;
  campaignId?: string;
  actor: string;
}): Promise<Coupon> {
  const reward = getRewardById(input.rewardId);
  const cleanPhone = (input.customerPhone || '').replace(/\D/g, '');
  let cleanName = input.customerName.trim() || 'Store Guest';

  let customerId = input.customerId?.trim() || 'GUEST';
  if (customerId !== 'GUEST') {
    const foundById = await sbRequest<DbCustomerRow[]>(
      `customers?id=eq.${encodeURIComponent(customerId)}&limit=1`
    );
    if (foundById[0]) cleanName = foundById[0].name;
  } else if (cleanPhone.length === 10) {
    const found = await sbRequest<DbCustomerRow[]>(
      `customers?phone=eq.${encodeURIComponent(cleanPhone)}&limit=1`
    );
    if (found[0]) {
      customerId = found[0].id;
    } else {
      const newCustomerId = await sbGenerateCustomerId();
      const inserted = await insertCustomerSafe({
        id: newCustomerId,
        name: cleanName,
        phone: cleanPhone,
        whatsapp_opt_in: true,
        segment: 'New',
      });
      customerId = inserted[0].id;
    }
  }

  const settings = mapSettings(await getSettingsRow());
  const expiry = input.expiryDate?.trim() || todayISO(settings.defaultExpiryDays || 14);
  const campaignId = input.campaignId || 'CMP-FESTIVE';
  const code = `PARI-${crypto.randomInt(100000, 999999)}`;
  const minSpend = typeof input.minSpend === 'number' && input.minSpend >= 0 ? input.minSpend : reward.minSpend;
  const maxDiscount =
    typeof input.maximumDiscount === 'number' && input.maximumDiscount >= 0
      ? input.maximumDiscount
      : reward.maxDiscount ?? 150;

  const insertedCoupon = await insertCouponSafe({
    code,
    coupon_code: code,
    customer_id: customerId,
    customer_name: cleanName,
    customer_phone: cleanPhone,
    reward_id: reward.id,
    reward_title: input.title?.trim() || reward.title,
    title: input.title?.trim() || reward.title,
    short_label: reward.shortLabel,
    discount_type: input.discountType || reward.discountType || 'flat',
    discount_value: input.discountValue ?? reward.discountValue ?? 100,
    min_spend: minSpend,
    minimum_purchase: minSpend,
    maximum_discount: maxDiscount,
    issued_at: todayISO(0),
    issue_date: todayISO(0),
    expiry_date: expiry,
    status: 'Active',
    terms:
      input.terms?.trim() ||
      `Valid at Pari Collection offline store on minimum purchase of ₹${minSpend}. Single-use per bill.`,
    scratched: false,
    redeemed: false,
    campaign_id: campaignId,
  });

  if (customerId !== 'GUEST') {
    await sbPushNotification(
      customerId,
      'New Coupon Received',
      `Coupon ${code} (${reward.shortLabel}) has been added to your account, valid until ${expiry}.`,
      'coupon'
    );
  }

  await appendAudit(input.actor, 'COUPON_ISSUED', code, `Issued ${reward.shortLabel} to ${cleanName}`);
  return mapCoupon(insertedCoupon[0]);
}

export async function sbAdminIssueScratchCard(input: {
  customerId: string;
  rewardId: RewardId | 'random';
  expiryDate?: string;
  campaignId?: string;
  actor: string;
}): Promise<ScratchCard> {
  const custRows = await sbRequest<DbCustomerRow[]>(
    `customers?id=eq.${encodeURIComponent(input.customerId)}&limit=1`
  );
  if (!custRows[0]) throw new Error('Customer not found.');
  const customer = custRows[0];

  const settings = mapSettings(await getSettingsRow());
  const reward = input.rewardId === 'random' ? pickWeightedReward() : getRewardById(input.rewardId);
  const expiry =
    input.expiryDate?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(input.expiryDate.trim())
      ? input.expiryDate.trim()
      : todayISO(settings.defaultExpiryDays || 14);
  const code = await sbGenerateScratchCardCode();

  const inserted = await sbRequest<DbScratchCardRow[]>('scratch_cards', {
    method: 'POST',
    prefer: 'return=representation',
    body: {
      id: crypto.randomUUID(),
      customer_id: customer.id,
      scratch_card_code: code,
      qr_token: generateQrToken(),
      reward_id: reward.id,
      reward_type: reward.discountType || 'flat',
      reward_value: reward.shortLabel,
      reward_title: reward.title,
      min_purchase: reward.minSpend,
      max_discount: reward.maxDiscount ?? 150,
      status: 'Available',
      issue_date: todayISO(0),
      expiry_date: expiry,
      campaign_id: input.campaignId || 'CMP-QR-CLUB',
    },
  });

  await sbPushNotification(
    customer.id,
    'New Scratch Card Available',
    `You received a new Lucky Scratch Card (${code})! Open Scratch Cards before ${expiry} to reveal your reward.`,
    'scratch_card'
  );
  await appendAudit(
    input.actor,
    'SCRATCH_CARD_ISSUED',
    code,
    `Pre-assigned ${reward.shortLabel} scratch card to ${customer.name} (${customer.id})`
  );
  return mapScratchCard(inserted[0], customer.name);
}

export async function sbAdminBulkIssueScratchCards(input: {
  customerIds?: string[];
  targetSegment?: 'ALL' | CustomerSegment;
  rewardId: RewardId | 'random';
  expiryDate?: string;
  campaignId?: string;
  actor: string;
}): Promise<{ issued: ScratchCard[] }> {
  const [settingsRow, customerRows] = await Promise.all([
    getSettingsRow(),
    fetchActiveCustomersSafe(),
  ]);
  const settings = mapSettings(settingsRow);
  const expiry =
    input.expiryDate?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(input.expiryDate.trim())
      ? input.expiryDate.trim()
      : todayISO(settings.defaultExpiryDays || 14);

  const selectedIds =
    Array.isArray(input.customerIds) && input.customerIds.length > 0
      ? new Set(input.customerIds.map((id) => id.trim()))
      : null;

  const targets = customerRows.filter((c) => {
    if (c.is_blocked) return false;
    if (selectedIds) return selectedIds.has(c.id);
    if (input.targetSegment && input.targetSegment !== 'ALL') return c.segment === input.targetSegment;
    return true;
  });

  if (targets.length === 0) {
    throw new Error('No eligible active customers found for scratch card assignment.');
  }

  const today = todayISO(0);
  const rowsToInsert: Array<Record<string, unknown>> = [];
  const custNameMap = new Map<string, string>();
  for (const cust of targets) {
    custNameMap.set(cust.id, cust.name);
    const reward = input.rewardId === 'random' ? pickWeightedReward() : getRewardById(input.rewardId);
    const code = await sbGenerateScratchCardCode();
    rowsToInsert.push({
      id: crypto.randomUUID(),
      customer_id: cust.id,
      scratch_card_code: code,
      qr_token: generateQrToken(),
      reward_id: reward.id,
      reward_type: reward.discountType || 'flat',
      reward_value: reward.shortLabel,
      reward_title: reward.title,
      min_purchase: reward.minSpend,
      max_discount: reward.maxDiscount ?? 150,
      status: 'Available',
      issue_date: today,
      expiry_date: expiry,
      campaign_id: input.campaignId || 'CMP-QR-CLUB',
    });
  }

  const inserted = await sbRequest<DbScratchCardRow[]>('scratch_cards', {
    method: 'POST',
    prefer: 'return=representation',
    body: rowsToInsert,
  });

  await sbRequest('notifications', {
    method: 'POST',
    body: inserted.map((c) => ({
      id: `NTF-${Date.now()}-${crypto.randomInt(100, 999)}`,
      customer_id: c.customer_id,
      title: 'New Scratch Card Available',
      message: `You received a new Lucky Scratch Card (${c.scratch_card_code})! Open Scratch Cards before ${expiry} to reveal your reward.`,
      category: 'scratch_card',
      is_read: false,
    })),
  }).catch(() => undefined);

  await appendAudit(
    input.actor,
    'SCRATCH_CARDS_BULK_ISSUED',
    `${inserted.length} cards`,
    `Bulk assigned ${input.rewardId === 'random' ? 'weighted random' : input.rewardId} scratch cards (exp ${expiry})`
  );

  return { issued: inserted.map((r) => mapScratchCard(r, custNameMap.get(r.customer_id))) };
}

interface RawVerifyRpcResult {
  ok?: boolean;
  status: 'VALID' | 'ALREADY_REDEEMED' | 'EXPIRED' | 'INVALID' | 'REDEEMED' | 'UNAUTHORIZED';
  message: string;
  card: DbScratchCardRow | null;
  customer: { id: string; name: string; phone: string } | null;
  redemption: DbRedemptionRow | null;
}

function mapVerifyRpc(raw: RawVerifyRpcResult): ScratchVerifyResult {
  const custName = raw.customer?.name;
  return {
    ok: raw.ok,
    status: raw.status,
    message: raw.message,
    card: raw.card ? mapScratchCard(raw.card, custName) : null,
    customer: raw.customer || null,
    redemption: raw.redemption ? mapRedemption(raw.redemption, custName) : null,
  };
}

function maskCustomerPhone(phone?: string | null): string {
  const p = String(phone || '');
  if (p.length >= 4) return '*'.repeat(Math.max(p.length - 4, 2)) + p.slice(-4);
  return '******';
}

function buildRedemptionTxnId(): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((x) => x.type === t)?.value || '00';
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `TXN-${get('year')}${get('month')}${get('day')}-${get('hour')}${get('minute')}${get('second')}-${rand}`;
}

function mapCouponToScratchCard(cp: DbCouponRow): ScratchCard {
  const expired = cp.expiry_date < todayISO(0);
  return {
    id: cp.code,
    customerId: cp.customer_id,
    customerName: cp.customer_name,
    scratchCardCode: cp.code,
    qrToken: cp.code,
    rewardId: cp.reward_id as RewardId,
    rewardType: (cp.discount_type as CouponDiscountType) || 'flat',
    rewardValue: cp.short_label,
    rewardTitle: cp.reward_title,
    minPurchase: cp.min_spend,
    maxDiscount: cp.maximum_discount || 0,
    status: cp.redeemed ? 'Redeemed' : expired ? 'Expired' : cp.scratched ? 'Scratched' : 'Available',
    issuedAt: cp.issued_at,
    expiryDate: cp.expiry_date,
    scratchedAt: cp.scratched_at,
    redeemedAt: cp.redeemed_at,
    redeemedBy: cp.redeemed_by,
  };
}

async function findScratchCardRow(rawCode: string): Promise<DbScratchCardRow | null> {
  const byToken = await sbRequestSafe<DbScratchCardRow[]>(
    `scratch_cards?qr_token=eq.${encodeURIComponent(rawCode)}&limit=1`,
    []
  );
  if (byToken[0]) return byToken[0];
  const byCode = await sbRequestSafe<DbScratchCardRow[]>(
    `scratch_cards?scratch_card_code=eq.${encodeURIComponent(rawCode.toUpperCase())}&limit=1`,
    []
  );
  return byCode[0] || null;
}

async function patchScratchCardSafe(
  filterQuery: string,
  patch: Record<string, unknown>
): Promise<DbScratchCardRow[]> {
  try {
    return await sbRequest<DbScratchCardRow[]>(`scratch_cards?${filterQuery}`, {
      method: 'PATCH',
      prefer: 'return=representation',
      body: patch,
    });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    return sbRequest<DbScratchCardRow[]>(`scratch_cards?${filterQuery}`, {
      method: 'PATCH',
      prefer: 'return=representation',
      body: stripKeys(patch, ['redemption_transaction_id']),
    });
  }
}

async function verifyScratchCardViaTables(rawCode: string): Promise<ScratchVerifyResult | null> {
  const sc = await findScratchCardRow(rawCode);
  if (!sc) return null;
  const [custRows, redRows] = await Promise.all([
    sbRequestSafe<DbCustomerRow[]>(`customers?id=eq.${encodeURIComponent(sc.customer_id)}&limit=1`, []),
    sbRequestSafe<DbRedemptionRow[]>(`scratch_redemptions?scratch_card_id=eq.${encodeURIComponent(sc.id)}&limit=1`, []),
  ]);
  const cust = custRows[0] || null;
  const red = redRows[0] || null;
  const customer = cust
    ? { id: cust.id, name: cust.name, phone: maskCustomerPhone(cust.phone) }
    : { id: sc.customer_id, name: 'Valued Member', phone: '******' };
  const today = todayISO(0);
  if (sc.status === 'Redeemed' || red) {
    return {
      status: 'ALREADY_REDEEMED',
      message: 'ALREADY REDEEMED: This card was previously used.',
      card: mapScratchCard(sc, customer.name),
      customer,
      redemption: red ? mapRedemption(red, customer.name) : null,
    };
  }
  if (sc.status === 'Expired' || (sc.expiry_date && sc.expiry_date < today)) {
    return {
      status: 'EXPIRED',
      message: 'EXPIRED CARD: Redemption period has ended.',
      card: mapScratchCard({ ...sc, status: 'Expired' }, customer.name),
      customer,
      redemption: null,
    };
  }
  return {
    status: 'VALID',
    message: 'VALID SCRATCH CARD',
    card: mapScratchCard(sc, customer.name),
    customer,
    redemption: null,
  };
}

export async function sbAdminVerifyScratchCard(codeOrToken: string): Promise<ScratchVerifyResult> {
  const rawCode = codeOrToken.trim();
  if (!rawCode) {
    return {
      status: 'INVALID',
      message: 'INVALID CARD: Unknown or tampered card.',
      card: null,
      customer: null,
      redemption: null,
    };
  }
  let mapped: ScratchVerifyResult | null = null;
  try {
    const raw = await sbRequest<RawVerifyRpcResult>('rpc/rpc_verify_scratch_card', {
      method: 'POST',
      body: { p_code: rawCode },
    });
    mapped = mapVerifyRpc(raw);
    if (mapped.status !== 'INVALID') return mapped;
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    const tableVerified = await verifyScratchCardViaTables(rawCode);
    if (tableVerified) return tableVerified;
  }

  const normalized = rawCode.toUpperCase();
  const couponRows = await sbRequestSafe<DbCouponRow[]>(
    `coupons?code=eq.${encodeURIComponent(normalized)}&limit=1`,
    []
  );
  const cp = couponRows[0];
  if (cp) {
    const expired = cp.expiry_date < todayISO(0);
    const mappedCard = mapCouponToScratchCard(cp);
    const customer = { id: cp.customer_id, name: cp.customer_name, phone: maskCustomerPhone(cp.customer_phone) };
    if (cp.redeemed) {
      return { status: 'ALREADY_REDEEMED', message: 'ALREADY REDEEMED: This card was previously used.', card: mappedCard, customer, redemption: null };
    }
    if (expired) {
      return { status: 'EXPIRED', message: 'EXPIRED CARD: Redemption period has ended.', card: mappedCard, customer, redemption: null };
    }
    return { status: 'VALID', message: 'VALID SCRATCH CARD', card: mappedCard, customer, redemption: null };
  }

  const rotatingOffer = findRotatingOfferByCode(normalized);
  if (rotatingOffer) {
    return {
      status: 'VALID',
      message: 'VALID STORE OFFER QR (Big-Sale Promo — Verify min. bill before applying)',
      card: {
        id: rotatingOffer.code,
        customerId: 'OFFER-POOL',
        customerName: 'Pari Collection Shopper',
        scratchCardCode: rotatingOffer.code,
        qrToken: rotatingOffer.code,
        rewardId: rotatingOffer.rewardId,
        rewardType: rotatingOffer.discountType,
        rewardValue: rotatingOffer.shortLabel,
        rewardTitle: rotatingOffer.rewardTitle,
        minPurchase: rotatingOffer.minSpend,
        maxDiscount: rotatingOffer.maxDiscount || 0,
        status: 'Scratched',
        issuedAt: todayISO(0),
        expiryDate: todayISO(30),
        scratchedAt: new Date().toISOString(),
        redeemedAt: null,
        campaignId: 'BIG-SALE-ROTATING-10',
      },
      customer: { id: 'OFFER-POOL', name: 'All Store Shoppers', phone: 'Promo Offer' },
      redemption: null,
    };
  }

  return (
    mapped || {
      status: 'INVALID',
      message: 'INVALID CARD: Unknown or tampered card.',
      card: null,
      customer: null,
      redemption: null,
    }
  );
}

export async function sbAdminRedeemScratchCard(input: {
  code: string;
  actor: string;
  role?: StaffRole | string;
  notes?: string;
}): Promise<ScratchVerifyResult> {
  const rawCode = input.code.trim();
  const actor = input.actor.trim() || 'Store Staff';
  const role = String(input.role || 'cashier').toLowerCase().trim();
  const notes = (input.notes || '').trim();
  if (!rawCode) {
    return {
      ok: false,
      status: 'INVALID',
      message: 'INVALID CARD: Unknown or tampered card.',
      card: null,
      customer: null,
      redemption: null,
    };
  }
  if (!['super_admin', 'admin', 'cashier'].includes(role)) {
    return {
      ok: false,
      status: 'UNAUTHORIZED',
      message: 'UNAUTHORIZED: Staff member does not have permission.',
      card: null,
      customer: null,
      redemption: null,
    };
  }

  let mappedRpc: ScratchVerifyResult | null = null;
  try {
    const raw = await sbRequest<RawVerifyRpcResult>('rpc/rpc_redeem_scratch_card', {
      method: 'POST',
      body: {
        p_code: rawCode,
        p_admin_id: actor,
        p_notes: notes,
        p_role: role,
      },
    });
    mappedRpc = mapVerifyRpc(raw);
    if (mappedRpc.status !== 'INVALID') return mappedRpc;
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    const roleRows = await sbRequestSafe<Array<{ active?: boolean }> | null>(
      `staff_roles?role=eq.${encodeURIComponent(role)}&limit=1`,
      null
    );
    if (Array.isArray(roleRows) && roleRows[0] && roleRows[0].active === false) {
      return {
        ok: false,
        status: 'UNAUTHORIZED',
        message: 'UNAUTHORIZED: This staff role is currently disabled.',
        card: null,
        customer: null,
        redemption: null,
      };
    }

    const sc = await findScratchCardRow(rawCode);
    if (sc) {
      const [custRows, existingRedRows] = await Promise.all([
        sbRequestSafe<DbCustomerRow[]>(`customers?id=eq.${encodeURIComponent(sc.customer_id)}&limit=1`, []),
        sbRequestSafe<DbRedemptionRow[]>(`scratch_redemptions?scratch_card_id=eq.${encodeURIComponent(sc.id)}&limit=1`, []),
      ]);
      const cust = custRows[0] || null;
      const existingRed = existingRedRows[0] || null;
      const customer = cust
        ? { id: cust.id, name: cust.name, phone: maskCustomerPhone(cust.phone) }
        : { id: sc.customer_id, name: 'Valued Member', phone: '******' };

      if (sc.status === 'Redeemed' || existingRed) {
        return {
          ok: false,
          status: 'ALREADY_REDEEMED',
          message: 'ALREADY REDEEMED: This card was previously used.',
          card: mapScratchCard(sc, customer.name),
          customer,
          redemption: existingRed ? mapRedemption(existingRed, customer.name) : null,
        };
      }

      const today = todayISO(0);
      if (sc.status === 'Expired' || (sc.expiry_date && sc.expiry_date < today)) {
        if (sc.status !== 'Expired') {
          await patchScratchCardSafe(`id=eq.${encodeURIComponent(sc.id)}`, { status: 'Expired' }).catch(() => undefined);
        }
        return {
          ok: false,
          status: 'EXPIRED',
          message: 'EXPIRED CARD: Redemption period has ended.',
          card: mapScratchCard({ ...sc, status: 'Expired' }, customer.name),
          customer,
          redemption: null,
        };
      }

      const nowIso = new Date().toISOString();
      const txnId = buildRedemptionTxnId();
      const patchedRows = await patchScratchCardSafe(
        `id=eq.${encodeURIComponent(sc.id)}&status=neq.Redeemed`,
        {
          status: 'Redeemed',
          scratched_at: sc.scratched_at || nowIso,
          redeemed_at: nowIso,
          redeemed_by: actor,
          redemption_transaction_id: txnId,
        }
      );
      if (!patchedRows[0]) {
        const latestRed = await sbRequestSafe<DbRedemptionRow[]>(
          `scratch_redemptions?scratch_card_id=eq.${encodeURIComponent(sc.id)}&limit=1`,
          []
        );
        return {
          ok: false,
          status: 'ALREADY_REDEEMED',
          message: 'ALREADY REDEEMED: This card was previously used.',
          card: mapScratchCard({ ...sc, status: 'Redeemed' }, customer.name),
          customer,
          redemption: latestRed[0] ? mapRedemption(latestRed[0], customer.name) : null,
        };
      }
      const updatedCard = patchedRows[0];
      const insertedReds = await sbRequestSafe<DbRedemptionRow[]>('scratch_redemptions', [], {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          transaction_id: txnId,
          scratch_card_id: sc.id,
          scratch_card_code: sc.scratch_card_code,
          customer_id: sc.customer_id,
          redeemed_by_admin_id: actor,
          redeemed_at: nowIso,
          reward_value: sc.reward_value,
          notes,
        },
      });
      const redRow: DbRedemptionRow = insertedReds[0] || {
        id: txnId,
        transaction_id: txnId,
        scratch_card_id: sc.id,
        scratch_card_code: sc.scratch_card_code,
        customer_id: sc.customer_id,
        redeemed_by_admin_id: actor,
        redeemed_at: nowIso,
        reward_value: sc.reward_value,
        notes,
      };
      await sbRequestSafe('notifications', null, {
        method: 'POST',
        body: {
          id: `NTF-${Date.now()}-${crypto.randomInt(100, 999)}`,
          customer_id: sc.customer_id,
          title: 'Reward Earned & Redeemed',
          message: `Scratch card ${sc.scratch_card_code} (${sc.reward_value}) redeemed! Transaction ID: ${txnId}`,
          category: 'reward',
          is_read: false,
        },
      }).catch(() => undefined);
      await appendAudit(actor, 'SCRATCH_CARD_REDEEMED', sc.scratch_card_code, `Redeemed ${sc.reward_value} · Transaction ${txnId}`);

      return {
        ok: true,
        status: 'REDEEMED',
        message: 'REDEMPTION SUCCESSFUL',
        card: mapScratchCard(updatedCard, customer.name),
        customer,
        redemption: mapRedemption(redRow, customer.name),
      };
    }
  }

  const normalized = rawCode.toUpperCase();
  const couponRows = await sbRequestSafe<DbCouponRow[]>(
    `coupons?code=eq.${encodeURIComponent(normalized)}&limit=1`,
    []
  );
  const cp = couponRows[0];
  if (cp) {
    const customer = { id: cp.customer_id, name: cp.customer_name, phone: maskCustomerPhone(cp.customer_phone) };
    if (cp.redeemed) {
      return {
        ok: false,
        status: 'ALREADY_REDEEMED',
        message: 'ALREADY REDEEMED: This card was previously used.',
        card: mapCouponToScratchCard(cp),
        customer,
        redemption: null,
      };
    }
    if (cp.expiry_date < todayISO(0)) {
      return {
        ok: false,
        status: 'EXPIRED',
        message: 'EXPIRED CARD: Redemption period has ended.',
        card: mapCouponToScratchCard(cp),
        customer,
        redemption: null,
      };
    }
    const nowIso = new Date().toISOString();
    const patchedCoupons = await patchCouponSafe(
      `coupons?code=eq.${encodeURIComponent(normalized)}&redeemed=eq.false`,
      {
        redeemed: true,
        scratched: true,
        scratched_at: cp.scratched_at || nowIso,
        redeemed_at: nowIso,
        redeemed_by: actor,
        status: 'Redeemed',
      }
    );
    if (!patchedCoupons[0]) {
      return {
        ok: false,
        status: 'ALREADY_REDEEMED',
        message: 'ALREADY REDEEMED: This card was previously used.',
        card: mapCouponToScratchCard({ ...cp, redeemed: true }),
        customer,
        redemption: null,
      };
    }
    const updatedCp = patchedCoupons[0];
    const txnId = buildRedemptionTxnId();
    await sbRequestSafe('notifications', null, {
      method: 'POST',
      body: {
        id: `NTF-${Date.now()}-${crypto.randomInt(100, 999)}`,
        customer_id: cp.customer_id,
        title: 'Reward Earned & Redeemed',
        message: `Coupon ${cp.code} (${cp.short_label}) redeemed! Transaction ID: ${txnId}`,
        category: 'reward',
        is_read: false,
      },
    }).catch(() => undefined);
    await appendAudit(actor, 'SCRATCH_CARD_REDEEMED', cp.code, `Redeemed coupon ${cp.short_label} · Transaction ${txnId}`);
    return {
      ok: true,
      status: 'REDEEMED',
      message: 'REDEMPTION SUCCESSFUL',
      card: mapCouponToScratchCard(updatedCp),
      customer,
      redemption: {
        id: txnId,
        transactionId: txnId,
        scratchCardId: cp.code,
        scratchCardCode: cp.code,
        customerId: cp.customer_id,
        customerName: cp.customer_name,
        redeemedByAdminId: actor,
        redeemedAt: nowIso,
        rewardValue: cp.short_label,
        notes,
      },
    };
  }

  const rotatingOffer = findRotatingOfferByCode(normalized);
  if (rotatingOffer) {
    const nowIso = new Date().toISOString();
    const txnId = buildRedemptionTxnId();
    await appendAudit(actor, 'PROMO_OFFER_APPLIED', normalized, `Applied ${rotatingOffer.shortLabel} promo (${notes || 'Counter bill verified'}) · Ref ${txnId}`);
    return {
      ok: true,
      status: 'REDEEMED',
      message: 'PROMO OFFER APPLIED',
      card: {
        id: rotatingOffer.code,
        customerId: 'OFFER-POOL',
        customerName: 'Pari Collection Shopper',
        scratchCardCode: rotatingOffer.code,
        qrToken: rotatingOffer.code,
        rewardId: rotatingOffer.rewardId,
        rewardType: rotatingOffer.discountType,
        rewardValue: rotatingOffer.shortLabel,
        rewardTitle: rotatingOffer.rewardTitle,
        minPurchase: rotatingOffer.minSpend,
        maxDiscount: rotatingOffer.maxDiscount || 0,
        status: 'Redeemed',
        issuedAt: todayISO(0),
        expiryDate: todayISO(30),
        scratchedAt: nowIso,
        redeemedAt: nowIso,
        redeemedBy: actor,
        redemptionTransactionId: txnId,
        campaignId: 'BIG-SALE-ROTATING-10',
      },
      customer: { id: 'OFFER-POOL', name: 'All Store Shoppers', phone: 'Promo Offer' },
      redemption: {
        id: txnId,
        transactionId: txnId,
        scratchCardId: rotatingOffer.code,
        scratchCardCode: rotatingOffer.code,
        customerId: 'OFFER-POOL',
        customerName: 'All Store Shoppers',
        redeemedByAdminId: actor,
        redeemedAt: nowIso,
        rewardValue: rotatingOffer.shortLabel,
        notes,
      },
    };
  }

  return (
    mappedRpc || {
      ok: false,
      status: 'INVALID',
      message: 'INVALID CARD: Unknown or tampered card.',
      card: null,
      customer: null,
      redemption: null,
    }
  );
}

export async function sbVerifyCustomerCardToken(
  token: string,
  customerId: string
): Promise<{ card: ScratchCard; redemption: ScratchRedemption | null }> {
  const raw = token.trim();
  const cardRows = await sbRequest<DbScratchCardRow[]>(
    `scratch_cards?qr_token=eq.${encodeURIComponent(raw)}&limit=1`
  );
  const sc = cardRows[0];
  if (!sc) {
    throw new Error('INVALID CARD: Scratch card QR link not found.');
  }
  if (sc.customer_id !== customerId) {
    const err = new Error('UNAUTHORIZED: This scratch card belongs to another customer.');
    (err as Error & { statusCode?: number }).statusCode = 403;
    throw err;
  }
  const redRows = await sbRequest<DbRedemptionRow[]>(
    `scratch_redemptions?scratch_card_id=eq.${encodeURIComponent(sc.id)}&limit=1`
  ).catch(() => [] as DbRedemptionRow[]);
  return {
    card: mapScratchCard(sc),
    redemption: redRows[0] ? mapRedemption(redRows[0]) : null,
  };
}

export async function sbAdminSetCustomerBlocked(
  customerId: string,
  isBlocked: boolean,
  actor: string
): Promise<Customer> {
  const updated = await patchCustomerSafe(`customers?id=eq.${encodeURIComponent(customerId)}`, {
    is_blocked: Boolean(isBlocked),
  });
  let customerRow = updated[0];
  if (!customerRow) {
    const existing = await sbRequest<DbCustomerRow[]>(`customers?id=eq.${encodeURIComponent(customerId)}&limit=1`);
    if (!existing[0]) throw new Error('Customer not found.');
    customerRow = existing[0];
  }
  await sbRequestSafe(`profiles?customer_id=eq.${encodeURIComponent(customerId)}`, null, {
    method: 'PATCH',
    body: { is_blocked: Boolean(isBlocked) },
  });

  await appendAudit(
    actor,
    isBlocked ? 'CUSTOMER_BLOCKED' : 'CUSTOMER_ACTIVATED',
    customerId,
    `${customerRow.name} marked ${isBlocked ? 'Blocked' : 'Active'}`
  );
  return mapCustomer(customerRow);
}

export async function sbAdminBulkIssueCoupons(input: {
  customerIds: string[];
  rewardId: RewardId | 'random';
  expiryDate?: string;
  campaignId?: string;
  skipIfActive?: boolean;
  actor: string;
}): Promise<{ issued: Coupon[]; skippedCount: number }> {
  const uniqueIds = Array.from(new Set(input.customerIds.map((id) => String(id).trim()).filter(Boolean))).slice(0, 500);
  if (uniqueIds.length === 0) {
    throw new Error('Select at least one customer.');
  }

  const [settingsRow, customerRows, openCouponRows] = await Promise.all([
    getSettingsRow(),
    sbRequest<DbCustomerRow[]>('customers?order=created_at.desc'),
    input.skipIfActive
      ? sbRequest<Array<{ customer_id: string }>>(`coupons?select=customer_id&redeemed=eq.false&expiry_date=gte.${todayISO(0)}`)
      : Promise.resolve([]),
  ]);

  const settings = mapSettings(settingsRow);
  const today = todayISO(0);
  const expiry =
    input.expiryDate?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(input.expiryDate.trim())
      ? input.expiryDate.trim()
      : todayISO(settings.defaultExpiryDays || 14);
  const campaignId = input.campaignId?.trim() || 'CMP-FESTIVE';

  const customerMap = new Map(customerRows.map((c) => [c.id, c]));
  const activeCustomerSet = new Set(openCouponRows.map((r) => r.customer_id));

  const rowsToInsert: Array<Record<string, unknown>> = [];
  let skippedCount = 0;
  const usedCodes = new Set<string>();

  for (const custId of uniqueIds) {
    const cust = customerMap.get(custId);
    if (!cust) {
      skippedCount += 1;
      continue;
    }
    if (input.skipIfActive && activeCustomerSet.has(cust.id)) {
      skippedCount += 1;
      continue;
    }

    const reward = input.rewardId === 'random' ? pickWeightedReward() : getRewardById(input.rewardId);
    let code = '';
    do {
      code = `PARI-${crypto.randomInt(100000, 999999)}`;
    } while (usedCodes.has(code));
    usedCodes.add(code);

    rowsToInsert.push({
      code,
      coupon_code: code,
      customer_id: cust.id,
      customer_name: cust.name,
      customer_phone: cust.phone,
      reward_id: reward.id,
      reward_title: reward.title,
      title: reward.title,
      short_label: reward.shortLabel,
      discount_type: reward.discountType || 'flat',
      discount_value: reward.discountValue ?? 100,
      min_spend: reward.minSpend,
      minimum_purchase: reward.minSpend,
      maximum_discount: reward.maxDiscount ?? 150,
      issued_at: today,
      issue_date: today,
      expiry_date: expiry,
      status: 'Active',
      scratched: false,
      redeemed: false,
      campaign_id: campaignId,
    });
  }

  if (rowsToInsert.length === 0) {
    return { issued: [], skippedCount };
  }

  const inserted = await insertCouponSafe(rowsToInsert);

  await sbRequest('notifications', {
    method: 'POST',
    body: inserted.map((c) => ({
      id: `NTF-${Date.now()}-${crypto.randomInt(100, 999)}`,
      customer_id: c.customer_id,
      title: 'New Coupon Received',
      message: `You received a new coupon ${c.code} (${c.short_label}), valid until ${expiry}.`,
      category: 'coupon',
      is_read: false,
    })),
  }).catch(() => undefined);

  await appendAudit(
    input.actor,
    'COUPON_BULK_ISSUED',
    `${inserted.length} cards`,
    `Bulk pre-assigned ${input.rewardId === 'random' ? 'weighted random' : input.rewardId} cards (exp ${expiry})`
  );

  return { issued: inserted.map(mapCoupon), skippedCount };
}

export async function sbAdminVerifyAndRedeemCoupon(input: {
  code: string;
  staffName: string;
  billAmount?: number;
  confirmRedeem: boolean;
  actor: string;
}): Promise<{ status: 'valid' | 'redeemed' | 'expired' | 'not_found'; coupon: Coupon | null; message: string }> {
  const normalized = input.code.trim().toUpperCase();
  const rows = await sbRequest<DbCouponRow[]>(`coupons?code=eq.${encodeURIComponent(normalized)}&limit=1`);
  const row = rows[0];

  if (!row) {
    // Also check scratch_cards so PARI-SC-XXXXXX cards can be redeemed at billing
    const scRows = await sbRequest<DbScratchCardRow[]>(
      `scratch_cards?scratch_card_code=eq.${encodeURIComponent(normalized)}&limit=1`
    ).catch(() => [] as DbScratchCardRow[]);
    const sc = scRows[0];
    if (!sc) {
      return { status: 'not_found', coupon: null, message: `Coupon ${normalized} not found.` };
    }

    const custRows = await sbRequest<DbCustomerRow[]>(
      `customers?id=eq.${encodeURIComponent(sc.customer_id)}&limit=1`
    );
    const cust = custRows[0];
    const asCoupon: Coupon = {
      code: sc.scratch_card_code,
      couponCode: sc.scratch_card_code,
      customerId: sc.customer_id,
      customerName: cust?.name || 'Club Member',
      customerPhone: cust?.phone || '',
      rewardId: sc.reward_id,
      rewardTitle: sc.reward_title,
      title: sc.reward_title,
      shortLabel: sc.reward_value,
      minSpend: Number(sc.min_purchase || 499),
      maximumDiscount: Number(sc.max_discount || 150),
      issuedAt: sc.issued_at.slice(0, 10),
      expiryDate: sc.expiry_date,
      status: sc.status === 'Redeemed' ? 'Used' : sc.expiry_date < todayISO(0) ? 'Expired' : 'Active',
      scratched: sc.status !== 'Available',
      scratchedAt: sc.scratched_at,
      redeemed: sc.status === 'Redeemed',
      redeemedAt: sc.redeemed_at,
      redeemedBy: sc.redeemed_by || null,
      billAmount: null,
      campaignId: sc.campaign_id || 'CMP-QR-CLUB',
    };

    if (sc.status === 'Redeemed') {
      return {
        status: 'redeemed',
        coupon: asCoupon,
        message: `Scratch card already redeemed on ${sc.redeemed_at} by ${sc.redeemed_by || 'Staff'}.`,
      };
    }
    if (sc.expiry_date < todayISO(0)) {
      return { status: 'expired', coupon: asCoupon, message: `Scratch card expired on ${sc.expiry_date}.` };
    }
    if (!input.confirmRedeem) {
      return { status: 'valid', coupon: asCoupon, message: 'Valid customer scratch card ready for redemption.' };
    }

    const bill = Number(input.billAmount ?? asCoupon.minSpend);
    if (Number.isNaN(bill) || bill < asCoupon.minSpend) {
      throw new Error(`Minimum shopping amount for ${sc.scratch_card_code} is ₹${asCoupon.minSpend}.`);
    }

    const staff = input.staffName.trim() || input.actor;
    const nowIso = new Date().toISOString();
    const updatedSc = await sbRequest<DbScratchCardRow[]>(
      `scratch_cards?scratch_card_code=eq.${encodeURIComponent(normalized)}&status=neq.Redeemed`,
      {
        method: 'PATCH',
        prefer: 'return=representation',
        body: {
          status: 'Redeemed',
          scratched_at: sc.scratched_at || nowIso,
          redeemed_at: nowIso,
          redeemed_by: staff,
        },
      }
    );
    if (!updatedSc[0]) throw new Error('Scratch card was already redeemed.');

    if (cust) {
      const visits = Number(cust.visit_count || 0) + 1;
      const spent = Number(cust.total_spent || 0) + bill;
      await sbRequest(`customers?id=eq.${encodeURIComponent(cust.id)}`, {
        method: 'PATCH',
        body: {
          visit_count: visits,
          total_spent: spent,
          last_visit_at: nowIso,
          segment: computeSegment(visits, spent),
        },
      });
    }

    await sbPushNotification(
      sc.customer_id,
      'Reward Earned & Redeemed',
      `Your scratch card ${sc.scratch_card_code} (${sc.reward_value}) was redeemed on a ₹${bill} purchase.`,
      'reward'
    );
    await appendAudit(staff, 'SCRATCH_CARD_REDEEMED', sc.scratch_card_code, `Redeemed ${sc.reward_value} on bill ₹${bill}`);
    return {
      status: 'redeemed',
      coupon: { ...asCoupon, status: 'Used', redeemed: true, redeemedAt: nowIso, redeemedBy: staff, billAmount: bill },
      message: `Scratch card ${sc.scratch_card_code} verified and marked redeemed.`,
    };
  }

  const coupon = mapCoupon(row);
  if (coupon.redeemed) {
    return {
      status: 'redeemed',
      coupon,
      message: `Already redeemed on ${coupon.redeemedAt} by ${coupon.redeemedBy || 'Staff'}. Duplicate redemption blocked.`,
    };
  }
  if (coupon.expiryDate < todayISO(0)) {
    return { status: 'expired', coupon, message: `Coupon expired on ${coupon.expiryDate}.` };
  }

  if (!input.confirmRedeem) {
    return { status: 'valid', coupon, message: 'Valid offline store coupon ready for redemption.' };
  }

  const bill = Number(input.billAmount ?? coupon.minSpend);
  if (Number.isNaN(bill) || bill < coupon.minSpend) {
    throw new Error(`Minimum shopping amount for ${coupon.code} is ₹${coupon.minSpend}.`);
  }

  const staff = input.staffName.trim() || input.actor;
  const nowIso = new Date().toISOString();

  // Atomic single-use lock: only updates if redeemed=false in PostgreSQL
  const updatedRows = await patchCouponSafe(
    `coupons?code=eq.${encodeURIComponent(normalized)}&redeemed=eq.false`,
    {
      scratched: true,
      scratched_at: coupon.scratchedAt || nowIso,
      redeemed: true,
      status: 'Used',
      redeemed_at: nowIso,
      redeemed_by: staff,
      bill_amount: bill,
    }
  );

  if (!updatedRows[0]) {
    throw new Error('Coupon was already redeemed concurrently.');
  }

  const updatedCoupon = mapCoupon(updatedRows[0]);

  if (coupon.customerId && coupon.customerId !== 'GUEST') {
    const custRows = await sbRequest<DbCustomerRow[]>(
      `customers?id=eq.${encodeURIComponent(coupon.customerId)}&limit=1`
    );
    if (custRows[0]) {
      const visits = Number(custRows[0].visit_count || 0) + 1;
      const spent = Number(custRows[0].total_spent || 0) + bill;
      await sbRequest(`customers?id=eq.${encodeURIComponent(custRows[0].id)}`, {
        method: 'PATCH',
        body: {
          visit_count: visits,
          total_spent: spent,
          last_visit_at: nowIso,
          segment: computeSegment(visits, spent),
        },
      });
    }
    await sbPushNotification(
      coupon.customerId,
      'Reward Earned',
      `Coupon ${coupon.code} (${coupon.shortLabel}) redeemed on your ₹${bill} store bill.`,
      'reward'
    );
  }

  await appendAudit(staff, 'COUPON_REDEEMED', coupon.code, `Redeemed ${coupon.shortLabel} on bill ₹${bill}`);
  return {
    status: 'redeemed',
    coupon: updatedCoupon,
    message: `Coupon ${coupon.code} verified and marked redeemed.`,
  };
}

export async function sbAdminUpdateCoupon(input: {
  code: string;
  expiryDate?: string;
  customerName?: string;
  rewardId?: RewardId;
  actor: string;
}): Promise<Coupon> {
  const normalized = input.code.trim().toUpperCase();
  const rows = await sbRequest<DbCouponRow[]>(`coupons?code=eq.${encodeURIComponent(normalized)}&limit=1`);
  if (!rows[0]) throw new Error('Coupon not found.');

  const patch: Record<string, unknown> = {};
  if (input.expiryDate?.trim()) patch.expiry_date = input.expiryDate.trim();
  if (input.customerName?.trim()) patch.customer_name = input.customerName.trim();
  if (input.rewardId && !rows[0].scratched && !rows[0].redeemed) {
    const reward = getRewardById(input.rewardId);
    patch.reward_id = reward.id;
    patch.reward_title = reward.title;
    patch.title = reward.title;
    patch.short_label = reward.shortLabel;
    patch.min_spend = reward.minSpend;
    patch.minimum_purchase = reward.minSpend;
  }

  const updated = await patchCouponSafe(
    `coupons?code=eq.${encodeURIComponent(normalized)}`,
    patch
  );
  await appendAudit(input.actor, 'COUPON_UPDATED', normalized, `Updated coupon record`);
  return mapCoupon(updated[0]);
}

export async function sbAdminRecordPurchase(input: {
  customerPhone: string;
  customerName?: string;
  amount: number;
  invoiceNumber?: string;
  itemsSummary: string;
  couponCode?: string;
  rewardsEarned?: string;
  staffName: string;
}): Promise<Purchase> {
  const cleanPhone = input.customerPhone.replace(/\D/g, '');
  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    throw new Error('Enter a valid 10-digit customer mobile number.');
  }
  const amount = Number(input.amount);
  if (Number.isNaN(amount) || amount <= 0) {
    throw new Error('Enter a valid purchase amount.');
  }

  const foundCustomers = await sbRequest<DbCustomerRow[]>(
    `customers?phone=eq.${encodeURIComponent(cleanPhone)}&limit=1`
  );
  let customerRow = foundCustomers[0];
  if (!customerRow) {
    const newCustomerId = await sbGenerateCustomerId();
    const created = await insertCustomerSafe({
      id: newCustomerId,
      name: input.customerName?.trim() || 'Walk-in Customer',
      phone: cleanPhone,
      whatsapp_opt_in: true,
      segment: 'New',
    });
    customerRow = created[0];
  }

  let appliedCode: string | null = null;
  let discountApplied = 0;

  if (input.couponCode && input.couponCode.trim().length > 0) {
    const codeNorm = input.couponCode.trim().toUpperCase();
    const couponRows = await sbRequest<DbCouponRow[]>(`coupons?code=eq.${encodeURIComponent(codeNorm)}&limit=1`);
    const cp = couponRows[0];
    if (!cp) throw new Error(`Coupon ${codeNorm} not found.`);
    if (cp.redeemed) throw new Error(`Coupon ${codeNorm} was already redeemed.`);
    if (cp.expiry_date < todayISO(0)) throw new Error(`Coupon ${codeNorm} is expired.`);
    if (amount < cp.min_spend) throw new Error(`Coupon ${codeNorm} requires minimum bill ₹${cp.min_spend}.`);

    const nowIso = new Date().toISOString();
    const locked = await patchCouponSafe(
      `coupons?code=eq.${encodeURIComponent(codeNorm)}&redeemed=eq.false`,
      {
        scratched: true,
        scratched_at: cp.scratched_at || nowIso,
        redeemed: true,
        status: 'Used',
        redeemed_at: nowIso,
        redeemed_by: input.staffName.trim() || 'Billing Counter',
        bill_amount: amount,
      }
    );
    if (!locked[0]) throw new Error(`Coupon ${codeNorm} was already redeemed.`);

    appliedCode = cp.code;
    if (cp.reward_id === 'off50') discountApplied = 50;
    else if (cp.reward_id === 'off100' || cp.reward_id === 'next_coupon') discountApplied = 100;
    else if (cp.reward_id === 'off150') discountApplied = 150;
    else if (cp.reward_id === 'pct5') {
      discountApplied = Math.min(Math.round(amount * 0.05), Number(cp.maximum_discount || 200));
    } else if (cp.reward_id === 'pct10') {
      discountApplied = Math.min(Math.round(amount * 0.1), Number(cp.maximum_discount || 350));
    }
  }

  const netPaid = Math.max(0, amount - discountApplied);
  const newVisits = Number(customerRow.visit_count || 0) + 1;
  const newSpent = Number(customerRow.total_spent || 0) + netPaid;

  await sbRequest(`customers?id=eq.${encodeURIComponent(customerRow.id)}`, {
    method: 'PATCH',
    body: {
      visit_count: newVisits,
      total_spent: newSpent,
      last_visit_at: new Date().toISOString(),
      segment: computeSegment(newVisits, newSpent),
    },
  });

  const purchaseId = `PUR-${Date.now().toString().slice(-6)}`;
  const invoiceNumber = input.invoiceNumber?.trim() || `INV-${purchaseId.replace('PUR-', '')}`;
  const rewardsEarned =
    input.rewardsEarned?.trim() ||
    (discountApplied > 0 ? `₹${discountApplied} Coupon Savings` : 'Prime Loyalty Visit');
  const itemsSummary = input.itemsSummary.trim() || 'Store Purchase';

  const insertedPurchase = await insertPurchaseSafe({
    id: purchaseId,
    customer_id: customerRow.id,
    customer_name: customerRow.name,
    customer_phone: customerRow.phone,
    invoice_number: invoiceNumber,
    purchase_amount: amount,
    amount: netPaid,
    final_amount: netPaid,
    items_summary: itemsSummary,
    coupon_code: appliedCode,
    discount_applied: discountApplied,
    discount_amount: discountApplied,
    rewards_earned: rewardsEarned,
    recorded_by: input.staffName.trim() || 'Billing Counter',
  });

  await sbPushNotification(
    customerRow.id,
    'Purchase Recorded',
    `Invoice ${invoiceNumber}: ₹${netPaid} recorded for ${itemsSummary}.`,
    'purchase'
  );

  await appendAudit(
    input.staffName.trim() || 'Billing Counter',
    'PURCHASE_RECORDED',
    purchaseId,
    `₹${netPaid} by ${customerRow.name}${appliedCode ? ` (redeemed ${appliedCode})` : ''}`
  );
  return mapPurchase(insertedPurchase[0]);
}

export async function sbAdminCreateCampaign(input: {
  name: string;
  title?: string;
  description?: string;
  category?: CampaignCategory;
  channel: 'WhatsApp' | 'QR Counter' | 'In-Store';
  defaultRewardId: RewardId;
  expiryDays: number;
  allowDuplicateClaim?: boolean;
  targetSegment?: 'ALL' | CustomerSegment;
  notifyCustomers?: boolean;
  actor: string;
}): Promise<Campaign> {
  const id = `CMP-${Date.now().toString().slice(-5)}`;
  const reward = getRewardById(input.defaultRewardId);
  const days = Math.max(1, Math.min(90, Number(input.expiryDays) || 14));
  const title = input.title?.trim() || input.name.trim();
  const description = input.description?.trim() || reward.note;

  const inserted = await insertCampaignSafe({
    id,
    name: input.name.trim(),
    title,
    description,
    category: input.category || 'Festival',
    channel: input.channel,
    default_reward_id: input.defaultRewardId,
    discount_type: reward.discountType || 'flat',
    discount_value: reward.discountValue ?? 100,
    minimum_purchase: reward.minSpend,
    maximum_discount: reward.maxDiscount ?? 150,
    start_date: todayISO(0),
    expiry_date: todayISO(days),
    expiry_days: days,
    active: true,
    status: 'Active',
    allow_duplicate_claim: Boolean(input.allowDuplicateClaim),
    target_segment: input.targetSegment || 'ALL',
  });

  if (input.notifyCustomers !== false) {
    const custRows = await fetchActiveCustomersSafe();
    const targets = custRows.filter(
      (c) => !c.is_blocked && (!input.targetSegment || input.targetSegment === 'ALL' || c.segment === input.targetSegment)
    );
    if (targets.length > 0) {
      await sbRequest('notifications', {
        method: 'POST',
        body: targets.map((c) => ({
          id: `NTF-${Date.now()}-${crypto.randomInt(100, 999)}`,
          customer_id: c.id,
          title: 'New Promotional Offer',
          message: `${title}: ${description}`,
          category: 'offer',
          is_read: false,
        })),
      }).catch(() => undefined);
    }
  }

  await appendAudit(input.actor, 'CAMPAIGN_CREATED', id, `${input.name.trim()} (${input.channel})`);
  return mapCampaign(inserted[0]);
}

export async function sbAdminToggleCampaign(id: string, actor: string): Promise<Campaign> {
  const rows = await sbRequest<DbCampaignRow[]>(`campaigns?id=eq.${encodeURIComponent(id)}&limit=1`);
  if (!rows[0]) throw new Error('Campaign not found.');
  const nextActive = !rows[0].active;
  const updated = await patchCampaignSafe(
    `campaigns?id=eq.${encodeURIComponent(id)}`,
    { active: nextActive, status: nextActive ? 'Active' : 'Paused' }
  );
  await appendAudit(actor, 'CAMPAIGN_TOGGLED', id, `Set active=${String(nextActive)}`);
  return mapCampaign(updated[0]);
}

export async function sbAdminUpdateSettings(
  input: Partial<StoreSettings>,
  actor: string
): Promise<StoreSettings> {
  const patch: Record<string, unknown> = {};
  if (input.shopName?.trim()) patch.shop_name = input.shopName.trim();
  if (input.shopTagline !== undefined) patch.shop_tagline = input.shopTagline.trim();
  if (input.whatsappShopNumber !== undefined) {
    const cleanWa = input.whatsappShopNumber.replace(/\D/g, '');
    if (cleanWa) patch.whatsapp_shop_number = cleanWa;
  }
  if (input.contactNumber !== undefined) patch.contact_number = input.contactNumber.trim();
  if (input.businessEmail !== undefined) {
    const cleanEmail = input.businessEmail.trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid business email address.');
    }
    patch.business_email = cleanEmail;
  }
  if (input.storeAddress !== undefined) patch.store_address = input.storeAddress.trim();
  if (input.openingHours !== undefined) patch.opening_hours = input.openingHours.trim();
  if (input.footerLogoUrl !== undefined) {
    const rawLogo = input.footerLogoUrl.trim();
    const safeLogo = sanitizePublicUrl(rawLogo, true);
    if (rawLogo && !safeLogo) {
      throw new Error('Footer logo URL must use https://, http://, or a relative / path.');
    }
    patch.footer_logo_url = safeLogo;
  }
  if (input.footerDescription !== undefined) patch.footer_description = input.footerDescription.trim();
  if (input.facebookUrl !== undefined) {
    const rawUrl = input.facebookUrl.trim();
    const safeUrl = sanitizePublicUrl(rawUrl);
    if (rawUrl && !safeUrl) throw new Error('Facebook URL must start with https:// or http://.');
    patch.facebook_url = safeUrl;
  }
  if (input.instagramUrl !== undefined) {
    const rawUrl = input.instagramUrl.trim();
    const safeUrl = sanitizePublicUrl(rawUrl);
    if (rawUrl && !safeUrl) throw new Error('Instagram URL must start with https:// or http://.');
    patch.instagram_url = safeUrl;
  }
  if (input.youtubeUrl !== undefined) {
    const rawUrl = input.youtubeUrl.trim();
    const safeUrl = sanitizePublicUrl(rawUrl);
    if (rawUrl && !safeUrl) throw new Error('YouTube URL must start with https:// or http://.');
    patch.youtube_url = safeUrl;
  }
  if (input.footerStyle && (['wine', 'charcoal', 'plum'] as FooterStyle[]).includes(input.footerStyle)) {
    patch.footer_style = input.footerStyle;
  }
  if (input.footerPromoText !== undefined) patch.footer_promo_text = input.footerPromoText.trim();
  if (typeof input.defaultExpiryDays === 'number' && input.defaultExpiryDays >= 1) {
    patch.default_expiry_days = Math.min(90, input.defaultExpiryDays);
  }

  const updated = await sbRequest<DbSettingsRow[]>('store_settings?id=eq.1', {
    method: 'PATCH',
    prefer: 'return=representation',
    body: patch,
  });
  await appendAudit(actor, 'SETTINGS_UPDATED', 'Store Settings', 'Updated store profile & footer settings');
  return mapSettings(updated[0]);
}

export async function sbSubscribeNewsletter(input: {
  customerName: string;
  whatsappNumber: string;
  consentGiven: boolean;
  source?: string;
}): Promise<{ subscription: NewsletterSubscription; message: string }> {
  if (!input.consentGiven) {
    throw new Error('Please check the consent box to receive WhatsApp offers and updates.');
  }
  const cleanName = input.customerName.trim();
  const cleanPhone = input.whatsappNumber.replace(/\D/g, '');
  if (cleanName.length < 2) throw new Error('Please enter your name.');
  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    throw new Error('Please enter a valid 10-digit WhatsApp mobile number.');
  }

  const existing = await sbRequest<DbNewsletterRow[]>(
    `newsletter_subscriptions?whatsapp_number=eq.${encodeURIComponent(cleanPhone)}&limit=1`
  );
  const nowIso = new Date().toISOString();

  if (existing[0] && !existing[0].unsubscribed) {
    throw new Error('This WhatsApp number is already subscribed to Pari Collection updates.');
  }

  let savedRow: DbNewsletterRow;
  if (existing[0]) {
    const patched = await sbRequest<DbNewsletterRow[]>(
      `newsletter_subscriptions?id=eq.${encodeURIComponent(existing[0].id)}`,
      {
        method: 'PATCH',
        prefer: 'return=representation',
        body: {
          customer_name: cleanName,
          consent_given: true,
          consent_timestamp: nowIso,
          unsubscribed: false,
          unsubscribed_at: null,
          source: input.source?.trim() || 'footer',
          updated_at: nowIso,
        },
      }
    );
    savedRow = patched[0];
  } else {
    const inserted = await sbRequest<DbNewsletterRow[]>('newsletter_subscriptions', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        customer_name: cleanName,
        whatsapp_number: cleanPhone,
        consent_given: true,
        consent_timestamp: nowIso,
        unsubscribed: false,
        source: input.source?.trim() || 'footer',
      },
    });
    savedRow = inserted[0];
  }

  await sbRequest(`customers?phone=eq.${encodeURIComponent(cleanPhone)}`, {
    method: 'PATCH',
    body: { whatsapp_opt_in: true },
  }).catch(() => undefined);

  return {
    subscription: mapNewsletter(savedRow),
    message: existing[0]
      ? 'Welcome back! Your WhatsApp subscription has been reactivated.'
      : 'Thank you for subscribing! Exclusive offers will arrive on WhatsApp.',
  };
}

export async function sbUnsubscribeNewsletter(whatsappNumber: string): Promise<{ ok: true; message: string }> {
  const cleanPhone = whatsappNumber.replace(/\D/g, '');
  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    throw new Error('Enter the 10-digit WhatsApp number to unsubscribe.');
  }
  const existing = await sbRequest<DbNewsletterRow[]>(
    `newsletter_subscriptions?whatsapp_number=eq.${encodeURIComponent(cleanPhone)}&limit=1`
  );
  const nowIso = new Date().toISOString();
  if (existing[0]) {
    await sbRequest(`newsletter_subscriptions?id=eq.${encodeURIComponent(existing[0].id)}`, {
      method: 'PATCH',
      body: { unsubscribed: true, unsubscribed_at: nowIso, updated_at: nowIso },
    });
  } else {
    await sbRequest('newsletter_subscriptions', {
      method: 'POST',
      body: {
        customer_name: 'Unsubscribed Guest',
        whatsapp_number: cleanPhone,
        consent_given: false,
        consent_timestamp: nowIso,
        unsubscribed: true,
        unsubscribed_at: nowIso,
        source: 'footer',
      },
    });
  }
  await sbRequest(`customers?phone=eq.${encodeURIComponent(cleanPhone)}`, {
    method: 'PATCH',
    body: { whatsapp_opt_in: false },
  }).catch(() => undefined);
  return {
    ok: true,
    message: 'You have been unsubscribed from Pari Collection promotional WhatsApp updates.',
  };
}

export async function sbRecordPublicEnquiry(input: {
  name: string;
  phone?: string;
  email?: string;
  message: string;
}): Promise<{ ok: true; referenceId: string; message: string }> {
  const cleanName = input.name.trim();
  const cleanPhone = (input.phone || '').replace(/\D/g, '');
  const cleanEmail = (input.email || '').trim();
  const cleanMessage = input.message.trim();

  if (cleanName.length < 2) {
    throw new Error('Please enter your name (at least 2 characters).');
  }
  if (cleanPhone && !/^[6-9]\d{9}$/.test(cleanPhone)) {
    throw new Error('Please enter a valid 10-digit Indian mobile number, or leave it blank.');
  }
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (cleanMessage.length < 5) {
    throw new Error('Please enter a short message or enquiry (at least 5 characters).');
  }

  const referenceId = `ENQ-${Date.now()}`;
  const contactSummary = [cleanPhone ? `+91 ${cleanPhone}` : '', cleanEmail].filter(Boolean).join(' · ') || 'Web Contact Form';
  await appendAudit(cleanName, 'CONTACT_ENQUIRY', contactSummary, cleanMessage);
  return {
    ok: true,
    referenceId,
    message: 'Thank you! Your enquiry has been received by the Pari Collection desk.',
  };
}

/* --------------------------------------------------------------------------
   Customer Portal & Supabase Auth (Live Supabase PostgreSQL + GoTrue)
   -------------------------------------------------------------------------- */
function mapProfile(r: DbProfileRow, customer?: DbCustomerRow): CustomerProfile {
  return {
    id: r.id,
    customerId: r.customer_id,
    fullName: r.full_name || customer?.name || 'Prime Member',
    whatsappNumber: r.whatsapp_number || customer?.phone || '',
    email: r.email || customer?.email || '',
    membershipLevel: r.membership_level || customer?.segment || 'New',
    isBlocked: Boolean(r.is_blocked || customer?.is_blocked),
    whatsappVerified: r.whatsapp_verified !== false,
    city: customer?.city || '',
    birthday: customer?.birthday || '',
    createdAt: r.created_at,
  };
}

export function sbGetGoogleOAuthUrl(redirectTo: string): string {
  const cfg = getValidatedSupabaseConfig();
  if (!cfg) throw new Error('Supabase credentials are not configured.');
  return `${cfg.baseUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`;
}

function buildSyntheticProfileRow(
  customer: DbCustomerRow,
  authUserId: string | null,
  email: string,
  meta?: { full_name?: string; name?: string; whatsapp_number?: string; membership_level?: string }
): DbProfileRow {
  return {
    id: customer.id,
    auth_user_id: authUserId,
    customer_id: customer.id,
    full_name: customer.name || meta?.full_name || meta?.name || 'Prime Member',
    whatsapp_number: customer.phone || meta?.whatsapp_number || '',
    email: email || customer.email || '',
    membership_level:
      (meta?.membership_level as CustomerSegment | undefined) || customer.segment || 'New',
    is_blocked: Boolean(customer.is_blocked),
    whatsapp_verified: customer.whatsapp_verified !== false,
    created_at: customer.created_at || new Date().toISOString(),
  };
}

async function ensureProfileForCustomer(
  customer: DbCustomerRow,
  authUserId: string | null,
  email: string,
  meta?: { full_name?: string; name?: string; whatsapp_number?: string; membership_level?: string }
): Promise<DbProfileRow> {
  try {
    const existingByCust = await sbRequest<DbProfileRow[]>(
      `profiles?customer_id=eq.${encodeURIComponent(customer.id)}&limit=1`
    );
    if (existingByCust[0]) {
      if (authUserId && !existingByCust[0].auth_user_id) {
        const patched = await sbRequest<DbProfileRow[]>(
          `profiles?id=eq.${encodeURIComponent(existingByCust[0].id)}`,
          {
            method: 'PATCH',
            prefer: 'return=representation',
            body: { auth_user_id: authUserId, email: email || existingByCust[0].email },
          }
        );
        return patched[0] || existingByCust[0];
      }
      return existingByCust[0];
    }

    const inserted = await sbRequest<DbProfileRow[]>('profiles', {
      method: 'POST',
      prefer: 'return=representation',
      body: {
        auth_user_id: authUserId,
        customer_id: customer.id,
        full_name: customer.name,
        whatsapp_number: customer.phone,
        email: email || customer.email || '',
        membership_level: customer.segment || 'New',
        is_blocked: Boolean(customer.is_blocked),
        whatsapp_verified: true,
      },
    });
    return inserted[0] || buildSyntheticProfileRow(customer, authUserId, email, meta);
  } catch (err) {
    if (isSchemaCacheMissingError(err)) {
      return buildSyntheticProfileRow(customer, authUserId, email, meta);
    }
    throw err;
  }
}

export async function sbCustomerRegisterAuth(input: {
  fullName: string;
  whatsappNumber: string;
  email?: string;
  password: string;
}): Promise<{ token: string; profile: CustomerProfile }> {
  const fullName = input.fullName.trim();
  const cleanPhone = input.whatsappNumber.replace(/\D/g, '');
  const cleanEmail = (input.email || '').trim().toLowerCase();
  if (fullName.length < 2) throw new Error('Please enter your full name.');
  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    throw new Error('Please enter a valid 10-digit Indian WhatsApp mobile number.');
  }
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (input.password.trim().length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const authEmail = cleanEmail || `${cleanPhone}@member.paricollection.local`;
  const existingProfiles = await sbRequestSafe<DbProfileRow[]>(
    `profiles?whatsapp_number=eq.${encodeURIComponent(cleanPhone)}&limit=1`,
    []
  );
  if (existingProfiles[0]?.auth_user_id) {
    throw new Error('An account with this WhatsApp number already exists. Please sign in.');
  }

  // Create Supabase Auth user via Admin API (auto-confirmed) or fallback to public signup
  let authUserId: string | null = null;
  let accessToken = '';
  try {
    const created = await sbAuthRequest<{ id?: string; user?: { id: string } }>('admin/users', {
      method: 'POST',
      body: {
        email: authEmail,
        password: input.password,
        email_confirm: true,
        user_metadata: { full_name: fullName, whatsapp_number: cleanPhone },
      },
    });
    authUserId = created.id || created.user?.id || null;
  } catch (adminErr) {
    try {
      const signed = await sbAuthRequest<{
        access_token?: string;
        session?: { access_token?: string };
        user?: { id: string };
      }>('signup', {
        method: 'POST',
        body: {
          email: authEmail,
          password: input.password,
          data: { full_name: fullName, whatsapp_number: cleanPhone },
        },
      });
      authUserId = signed.user?.id || null;
      accessToken = signed.access_token || signed.session?.access_token || '';
    } catch (signupErr) {
      const msg = signupErr instanceof Error ? signupErr.message : String(adminErr);
      if (/already registered|already exists/i.test(msg)) {
        throw new Error('An account with this email or WhatsApp number already exists. Please sign in.');
      }
      throw signupErr;
    }
  }

  const existingCusts = await sbRequest<DbCustomerRow[]>(
    `customers?phone=eq.${encodeURIComponent(cleanPhone)}&limit=1`
  );
  let custRow = existingCusts[0];
  if (custRow) {
    if (custRow.is_blocked) throw new Error('This account has been deactivated. Contact store support.');
    const patched = await patchCustomerSafe(`customers?id=eq.${encodeURIComponent(custRow.id)}`, {
      name: fullName,
      email: cleanEmail || custRow.email || '',
    });
    custRow = patched[0] || { ...custRow, name: fullName, email: cleanEmail || custRow.email || '' };
  } else {
    const newCustomerId = await sbGenerateCustomerId();
    const inserted = await insertCustomerSafe({
      id: newCustomerId,
      name: fullName,
      phone: cleanPhone,
      email: cleanEmail,
      favorite_category: 'Female',
      whatsapp_opt_in: true,
      whatsapp_verified: true,
      segment: 'New',
      is_blocked: false,
    });
    custRow = inserted[0];
  }

  if (!accessToken) {
    try {
      const tokenRes = await sbAuthRequest<{ access_token: string }>('token?grant_type=password', {
        method: 'POST',
        body: { email: authEmail, password: input.password },
      });
      accessToken = tokenRes.access_token;
    } catch (tokenErr) {
      const msg = tokenErr instanceof Error ? tokenErr.message : '';
      if (/confirm/i.test(msg)) {
        throw new Error('Account created! Please confirm your email from your inbox, then sign in.');
      }
      throw tokenErr;
    }
  }

  // Sync Customer ID & profile details into Supabase Auth user_metadata as durable backup
  if (accessToken) {
    await sbAuthRequest('user', {
      method: 'PUT',
      userBearerToken: accessToken,
      body: {
        data: {
          full_name: fullName,
          whatsapp_number: cleanPhone,
          customer_id: custRow.id,
          membership_level: custRow.segment || 'New',
          email: cleanEmail,
        },
      },
    }).catch(() => undefined);
  }

  const profileRow = await ensureProfileForCustomer(custRow, authUserId, cleanEmail, {
    full_name: fullName,
    whatsapp_number: cleanPhone,
    membership_level: custRow.segment || 'New',
  });

  // Welcome pre-assigned scratch card
  const existingCards = await sbRequestSafe<DbScratchCardRow[]>(
    `scratch_cards?customer_id=eq.${encodeURIComponent(custRow.id)}&limit=1`,
    []
  );
  if (!existingCards[0]) {
    await sbAdminIssueScratchCard({
      customerId: custRow.id,
      rewardId: 'random',
      actor: 'Portal Registration',
    }).catch(() => undefined);
  }

  return { token: accessToken, profile: mapProfile(profileRow, custRow) };
}

export async function sbCustomerLoginAuth(input: {
  whatsappNumber?: string;
  identifier?: string;
  password: string;
}): Promise<{ token: string; profile: CustomerProfile }> {
  const raw = (input.whatsappNumber ?? input.identifier ?? '').trim();
  const digits = raw.replace(/\D/g, '');

  if (raw.includes('@') || !/^[6-9]\d{9}$/.test(digits)) {
    throw new Error('Please enter a valid 10-digit WhatsApp number.');
  }

  const profs = await sbRequestSafe<DbProfileRow[]>(
    `profiles?whatsapp_number=eq.${encodeURIComponent(digits)}&limit=1`,
    []
  );
  const custs = !profs[0]
    ? await sbRequestSafe<DbCustomerRow[]>(
        `customers?phone=eq.${encodeURIComponent(digits)}&limit=1`,
        []
      )
    : [];
  const email = profs[0]?.email?.trim() || custs[0]?.email?.trim() || `${digits}@member.paricollection.local`;

  const tokenRes = await sbAuthRequest<{ access_token: string; user: { id: string } }>(
    'token?grant_type=password',
    {
      method: 'POST',
      body: { email, password: input.password },
    }
  );

  const profile = await sbResolveCustomerFromBearer(tokenRes.access_token);
  return { token: tokenRes.access_token, profile };
}

export async function sbResolveCustomerById(customerId: string): Promise<CustomerProfile> {
  const custs = await sbRequest<DbCustomerRow[]>(
    `customers?id=eq.${encodeURIComponent(customerId)}&limit=1`
  );
  const custRow = custs[0];
  if (!custRow) {
    throw new Error('Customer account not found. Please sign in again.');
  }
  const profiles = await sbRequestSafe<DbProfileRow[]>(
    `profiles?customer_id=eq.${encodeURIComponent(custRow.id)}&limit=1`,
    []
  );
  const profileRow =
    profiles[0] ||
    (await ensureProfileForCustomer(custRow, null, custRow.email || '', {
      full_name: custRow.name,
      whatsapp_number: custRow.phone,
      membership_level: custRow.segment || 'New',
    }));
  if (profileRow.is_blocked || custRow.is_blocked) {
    throw new Error('Your account has been deactivated by store administration. Contact store support.');
  }
  return mapProfile(profileRow, custRow);
}

export async function sbResolveCustomerFromBearer(accessToken: string): Promise<CustomerProfile> {
  const user = await sbAuthRequest<{
    id: string;
    email?: string;
    user_metadata?: {
      full_name?: string;
      name?: string;
      whatsapp_number?: string;
      customer_id?: string;
      membership_level?: string;
      email?: string;
    };
  }>('user', { userBearerToken: accessToken });

  const profiles = await sbRequestSafe<DbProfileRow[]>(
    `profiles?auth_user_id=eq.${encodeURIComponent(user.id)}&limit=1`,
    []
  );
  let profileRow = profiles[0];
  let custRow: DbCustomerRow | undefined;

  if (!profileRow) {
    const rawUserEmail = (user.email || '').trim().toLowerCase();
    const userEmail = rawUserEmail.endsWith('@member.paricollection.local')
      ? (user.user_metadata?.email || '').trim().toLowerCase()
      : rawUserEmail;
    const metaCustId = (user.user_metadata?.customer_id || '').trim();
    const metaPhone = (user.user_metadata?.whatsapp_number || '').replace(/\D/g, '');

    if (metaCustId) {
      const byCustId = await sbRequestSafe<DbCustomerRow[]>(
        `customers?id=eq.${encodeURIComponent(metaCustId)}&limit=1`,
        []
      );
      custRow = byCustId[0];
    }
    if (!custRow && userEmail) {
      custRow = await findCustomerByEmailSafe(userEmail);
    }
    if (!custRow && /^[6-9]\d{9}$/.test(metaPhone)) {
      const byPhone = await sbRequestSafe<DbCustomerRow[]>(
        `customers?phone=eq.${encodeURIComponent(metaPhone)}&limit=1`,
        []
      );
      custRow = byPhone[0];
    }
    if (!custRow) {
      const newCustomerId = metaCustId || (await sbGenerateCustomerId());
      const tempPhone = /^[6-9]\d{9}$/.test(metaPhone) ? metaPhone : `9${Date.now().toString().slice(-9)}`;
      const createdCust = await insertCustomerSafe({
        id: newCustomerId,
        name: user.user_metadata?.full_name || user.user_metadata?.name || 'Prime Member',
        phone: tempPhone,
        email: userEmail,
        favorite_category: 'Female',
        whatsapp_opt_in: true,
        whatsapp_verified: false,
        segment: 'New',
      });
      custRow = createdCust[0];
    }
    profileRow = await ensureProfileForCustomer(custRow, user.id, userEmail, user.user_metadata);
  } else {
    const custs = await sbRequestSafe<DbCustomerRow[]>(
      `customers?id=eq.${encodeURIComponent(profileRow.customer_id)}&limit=1`,
      []
    );
    custRow = custs[0];
  }

  if (profileRow.is_blocked || custRow?.is_blocked) {
    throw new Error('Your account has been deactivated by store administration. Contact store support.');
  }

  return mapProfile(profileRow, custRow);
}

export async function sbSendPasswordRecovery(email: string, redirectTo: string): Promise<void> {
  await sbAuthRequest('recover', {
    method: 'POST',
    body: { email: email.trim().toLowerCase(), redirect_to: redirectTo },
  });
}

export async function sbChangeCustomerPassword(userBearerToken: string, newPassword: string): Promise<void> {
  if (newPassword.trim().length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }
  await sbAuthRequest('user', {
    method: 'PUT',
    userBearerToken,
    body: { password: newPassword },
  });
}

export async function sbGetCustomerPortalData(profile: CustomerProfile): Promise<CustomerPortalData> {
  const today = todayISO(0);
  const soonDate = todayISO(3);

  const [couponRows, scratchRows, purchaseRows, campaignRows, notificationRows, settingsRow] =
    await Promise.all([
      sbRequestSafe<DbCouponRow[]>(
        `coupons?customer_id=eq.${encodeURIComponent(profile.customerId)}&order=created_at.desc`,
        []
      ),
      sbRequestSafe<DbScratchCardRow[]>(
        `scratch_cards?customer_id=eq.${encodeURIComponent(profile.customerId)}&order=issued_at.desc`,
        []
      ),
      sbRequestSafe<DbPurchaseRow[]>(
        `purchases?customer_id=eq.${encodeURIComponent(profile.customerId)}&order=created_at.desc`,
        []
      ),
      sbRequestSafe<DbCampaignRow[]>('campaigns?active=eq.true&order=created_at.desc', []),
      sbRequestSafe<DbNotificationRow[]>(
        `notifications?customer_id=eq.${encodeURIComponent(profile.customerId)}&order=created_at.desc`,
        []
      ),
      getSettingsRow(),
    ]);

  const coupons = couponRows.map(mapCoupon);
  const scratchCards = scratchRows.map((r) => mapScratchCard(r, profile.fullName));
  const purchases = purchaseRows.map(mapPurchase);
  const notifications = notificationRows.map(mapNotification);

  const existingMsgs = new Set(notifications.map((n) => n.title + n.message));
  for (const exp of coupons.filter((c) => c.status === 'Active' && c.expiryDate <= soonDate)) {
    const title = 'Coupon Expiring Soon';
    const message = `Coupon ${exp.code} (${exp.shortLabel}) expires on ${exp.expiryDate}. Visit Pari Collection soon!`;
    if (!existingMsgs.has(title + message)) {
      notifications.unshift({
        id: `EXP-${exp.code}`,
        customerId: profile.customerId,
        title,
        message,
        category: 'expiry',
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    }
  }

  const offers = campaignRows
    .map(mapCampaign)
    .filter((cmp) => !cmp.expiryDate || cmp.expiryDate >= today)
    .filter((cmp) => !cmp.targetSegment || cmp.targetSegment === 'ALL' || cmp.targetSegment === profile.membershipLevel)
    .map((cmp) => ({
      ...cmp,
      claimed: coupons.some((cp) => cp.campaignId === cmp.id),
    }));

  const settings = mapSettings(settingsRow);
  const totalRewardsEarned = purchases.reduce((sum, p) => sum + Number(p.discountApplied || 0), 0);

  return {
    profile,
    stats: {
      totalCoupons: coupons.length,
      activeCoupons: coupons.filter((c) => c.status === 'Active').length,
      redeemedCoupons: coupons.filter((c) => c.status === 'Used').length,
      totalRewardsEarned,
      availableScratchCards: scratchCards.filter((s) => s.status === 'Available').length,
    },
    coupons,
    scratchCards,
    purchases,
    offers,
    notifications,
    unreadNotifications: notifications.filter((n) => !n.isRead).length,
    storeSettings: {
      shopName: settings.shopName,
      shopTagline: settings.shopTagline,
      whatsappShopNumber: settings.whatsappShopNumber,
      storeAddress: settings.storeAddress,
    },
  };
}

export async function sbScratchCustomerCard(
  customerId: string,
  scratchCardCode: string
): Promise<ScratchCard> {
  const normalized = scratchCardCode.trim().toUpperCase();
  const row = await sbRequest<DbScratchCardRow>('rpc/rpc_scratch_card', {
    method: 'POST',
    body: {
      p_code: normalized,
      p_customer_id: customerId,
    },
  });
  return mapScratchCard(row);
}

export async function sbClaimCustomerOffer(
  profile: CustomerProfile,
  campaignId: string
): Promise<Coupon> {
  const campRows = await sbRequest<DbCampaignRow[]>(
    `campaigns?id=eq.${encodeURIComponent(campaignId)}&active=eq.true&limit=1`
  );
  if (!campRows[0]) throw new Error('Offer campaign is no longer active.');
  const cmp = mapCampaign(campRows[0]);
  const today = todayISO(0);
  if (cmp.expiryDate && cmp.expiryDate < today) {
    throw new Error('This promotional offer has expired.');
  }

  if (!cmp.allowDuplicateClaim) {
    const existing = await sbRequest<DbCouponRow[]>(
      `coupons?customer_id=eq.${encodeURIComponent(profile.customerId)}&campaign_id=eq.${encodeURIComponent(
        campaignId
      )}&limit=1`
    );
    if (existing[0]) {
      throw new Error('You have already claimed this offer. Check My Coupons!');
    }
  }

  const reward = getRewardById(cmp.defaultRewardId);
  const code = `PARI-${crypto.randomInt(100000, 999999)}`;
  const expiry = cmp.expiryDate || todayISO(cmp.expiryDays || 14);

  const inserted = await insertCouponSafe({
    code,
    coupon_code: code,
    customer_id: profile.customerId,
    customer_name: profile.fullName,
    customer_phone: profile.whatsappNumber,
    reward_id: reward.id,
    reward_title: cmp.title || reward.title,
    title: cmp.title || reward.title,
    short_label: reward.shortLabel,
    discount_type: cmp.discountType || reward.discountType || 'flat',
    discount_value: cmp.discountValue ?? reward.discountValue ?? 100,
    min_spend: cmp.minimumPurchase ?? reward.minSpend,
    minimum_purchase: cmp.minimumPurchase ?? reward.minSpend,
    maximum_discount: cmp.maximumDiscount ?? reward.maxDiscount ?? 150,
    issued_at: today,
    issue_date: today,
    expiry_date: expiry,
    status: 'Active',
    terms: cmp.terms || 'Valid at Pari Collection offline store only.',
    scratched: true,
    scratched_at: new Date().toISOString(),
    redeemed: false,
    campaign_id: cmp.id,
  });

  await sbPushNotification(
    profile.customerId,
    'New Coupon Received',
    `Offer claimed! Coupon ${code} (${reward.shortLabel}) added to My Coupons.`,
    'coupon'
  );
  return mapCoupon(inserted[0]);
}

export async function sbUpdateCustomerProfile(
  profile: CustomerProfile,
  input: { fullName?: string; whatsappNumber?: string; email?: string; birthday?: string; city?: string },
  userBearerToken?: string
): Promise<CustomerProfile> {
  const custPatch: Record<string, unknown> = {};
  const profPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };

  if (input.fullName?.trim()) {
    if (input.fullName.trim().length < 2) throw new Error('Name must be at least 2 characters.');
    custPatch.name = input.fullName.trim();
    profPatch.full_name = input.fullName.trim();
  }
  if (input.whatsappNumber !== undefined) {
    const cleanPhone = input.whatsappNumber.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      throw new Error('Please enter a valid 10-digit Indian WhatsApp mobile number.');
    }
    custPatch.phone = cleanPhone;
    custPatch.whatsapp_verified = true;
    profPatch.whatsapp_number = cleanPhone;
    profPatch.whatsapp_verified = true;
  }
  if (input.email !== undefined) {
    const cleanEmail = input.email.trim().toLowerCase();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    custPatch.email = cleanEmail;
    profPatch.email = cleanEmail;
    if (userBearerToken && cleanEmail) {
      await sbAuthRequest('user', {
        method: 'PUT',
        userBearerToken,
        body: { email: cleanEmail },
      }).catch(() => undefined);
    }
  }
  if (input.birthday !== undefined) custPatch.birthday = input.birthday.trim();
  if (input.city !== undefined) custPatch.city = input.city.trim();

  if (userBearerToken) {
    await sbAuthRequest('user', {
      method: 'PUT',
      userBearerToken,
      body: {
        data: {
          full_name: (profPatch.full_name as string) || profile.fullName,
          whatsapp_number: (profPatch.whatsapp_number as string) || profile.whatsappNumber,
          email: (profPatch.email as string) ?? profile.email,
          customer_id: profile.customerId,
          membership_level: profile.membershipLevel,
        },
      },
    }).catch(() => undefined);
  }

  const [updatedCust, updatedProf] = await Promise.all([
    patchCustomerSafe(`customers?id=eq.${encodeURIComponent(profile.customerId)}`, custPatch),
    sbRequestSafe<DbProfileRow[]>(
      `profiles?customer_id=eq.${encodeURIComponent(profile.customerId)}`,
      [],
      {
        method: 'PATCH',
        prefer: 'return=representation',
        body: profPatch,
      }
    ),
  ]);

  const fallbackProf: DbProfileRow = updatedProf[0] || {
    id: profile.id,
    auth_user_id: null,
    customer_id: profile.customerId,
    full_name: (profPatch.full_name as string) || profile.fullName,
    whatsapp_number: (profPatch.whatsapp_number as string) || profile.whatsappNumber,
    email: (profPatch.email as string) ?? profile.email,
    membership_level: profile.membershipLevel,
    is_blocked: profile.isBlocked,
    whatsapp_verified: profile.whatsappVerified,
    created_at: profile.createdAt,
  };
  const fallbackCust: DbCustomerRow | undefined = updatedCust[0] || {
    id: profile.customerId,
    name: (custPatch.name as string) || profile.fullName,
    phone: (custPatch.phone as string) || profile.whatsappNumber,
    email: (custPatch.email as string) ?? profile.email,
    city: (custPatch.city as string) ?? (profile.city || ''),
    birthday: (custPatch.birthday as string) ?? (profile.birthday || ''),
    favorite_category: 'Female',
    whatsapp_opt_in: true,
    whatsapp_verified: true,
    is_blocked: profile.isBlocked,
    segment: profile.membershipLevel,
    total_spent: 0,
    visit_count: 0,
    last_visit_at: new Date().toISOString(),
    created_at: profile.createdAt,
  };

  return mapProfile(fallbackProf, fallbackCust);
}

export async function sbMarkCustomerNotificationRead(
  customerId: string,
  notificationId: string
): Promise<void> {
  const query =
    notificationId === 'ALL'
      ? `notifications?customer_id=eq.${encodeURIComponent(customerId)}`
      : `notifications?id=eq.${encodeURIComponent(notificationId)}&customer_id=eq.${encodeURIComponent(customerId)}`;
  await sbRequest(query, {
    method: 'PATCH',
    body: { is_read: true },
  });
}
