import crypto from 'node:crypto';

const REWARD_TIERS = [
  {
    id: 'off50',
    shortLabel: '₹50 OFF',
    shortLabelHi: '₹50 की छूट',
    title: '₹50 OFF on shopping above ₹499',
    titleHi: '₹499 से अधिक की खरीदारी पर ₹50 की छूट',
    minSpend: 499,
    maxDiscount: 50,
    discountType: 'flat',
    discountValue: 50,
    weight: 30,
    note: 'Instant discount on daily kurtis, dupattas, and accessories',
    noteHi: 'दैनिक कुर्ती, दुपट्टा और एक्सेसरीज़ पर तुरंत छूट',
  },
  {
    id: 'off100',
    shortLabel: '₹100 OFF',
    shortLabelHi: '₹100 की छूट',
    title: '₹100 OFF on shopping above ₹999',
    titleHi: '₹999 से अधिक की खरीदारी पर ₹100 की छूट',
    minSpend: 999,
    maxDiscount: 100,
    discountType: 'flat',
    discountValue: 100,
    weight: 22,
    note: 'Valid across silk sarees, festive sets, and ethnic wear',
    noteHi: 'सिल्क साड़ी, फेस्टिव सेट और एथनिक वियर पर मान्य',
  },
  {
    id: 'off150',
    shortLabel: '₹150 OFF',
    shortLabelHi: '₹150 की छूट',
    title: '₹150 OFF on shopping above ₹1499',
    titleHi: '₹1499 से अधिक की खरीदारी पर ₹150 की छूट',
    minSpend: 1499,
    maxDiscount: 150,
    discountType: 'flat',
    discountValue: 150,
    weight: 10,
    note: 'Store savings on designer lehengas and occasion wear',
    noteHi: 'डिज़ाइनर लहंगे और ऑकेज़न वियर पर विशेष बचत',
  },
  {
    id: 'pct5',
    shortLabel: '5% OFF',
    shortLabelHi: '5% की छूट',
    title: '5% OFF on shopping above ₹799',
    titleHi: '₹799 से अधिक की खरीदारी पर 5% की छूट',
    minSpend: 799,
    maxDiscount: 200,
    discountType: 'percent',
    discountValue: 5,
    weight: 12,
    note: 'Flat 5% store discount up to ₹200 on ethnic & festive wear',
    noteHi: 'एथनिक और फेस्टिव वियर पर ₹200 तक 5% की छूट',
  },
  {
    id: 'pct10',
    shortLabel: '10% OFF',
    shortLabelHi: '10% की छूट',
    title: '10% OFF on shopping above ₹1499',
    titleHi: '₹1499 से अधिक की खरीदारी पर 10% की छूट',
    minSpend: 1499,
    maxDiscount: 350,
    discountType: 'percent',
    discountValue: 10,
    weight: 8,
    note: '10% VIP savings up to ₹350 on sarees, suits & bridal wear',
    noteHi: 'साड़ी, सूट और ब्राइडल वियर पर ₹350 तक 10% की छूट',
  },
  {
    id: 'special_gift',
    shortLabel: 'Special Gift',
    shortLabelHi: 'स्पेशल गिफ्ट',
    title: 'Special Gift on shopping above ₹999',
    titleHi: '₹999 से अधिक की खरीदारी पर स्पेशल गिफ्ट',
    minSpend: 999,
    maxDiscount: 150,
    discountType: 'gift',
    discountValue: 0,
    weight: 10,
    note: 'Complimentary handcrafted potli or festive bangle set at checkout',
    noteHi: 'काउंटर पर मुफ्त हैंडक्राफ्टेड पोटली या बैंगल सेट',
  },
  {
    id: 'next_coupon',
    shortLabel: 'Next Purchase Discount',
    shortLabelHi: 'अगली विज़िट छूट',
    title: 'Next Purchase Discount on shopping above ₹799',
    titleHi: '₹799 से अधिक की अगली खरीदारी पर छूट',
    minSpend: 799,
    maxDiscount: 100,
    discountType: 'next_discount',
    discountValue: 100,
    weight: 8,
    note: 'Enjoy ₹100 OFF on your next store visit above ₹799',
    noteHi: '₹799 से अधिक की अगली विज़िट पर ₹100 की छूट पाएं',
  },
];

function getRewardById(id) {
  return REWARD_TIERS.find((r) => r.id === id) || REWARD_TIERS[1];
}

function pickWeightedReward() {
  const total = REWARD_TIERS.reduce((sum, r) => sum + r.weight, 0);
  let roll = crypto.randomInt(0, total);
  for (const tier of REWARD_TIERS) {
    if (roll < tier.weight) return tier;
    roll -= tier.weight;
  }
  return REWARD_TIERS[0];
}

function getKolkataDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value || String(date.getFullYear());
  const month = parts.find((p) => p.type === 'month')?.value || String(date.getMonth() + 1).padStart(2, '0');
  const day = parts.find((p) => p.type === 'day')?.value || String(date.getDate()).padStart(2, '0');
  return { year, month, day, isoDate: `${year}-${month}-${day}` };
}

function todayISO(offsetDays = 0) {
  return getKolkataDateParts(new Date(Date.now() + offsetDays * 86400000)).isoDate;
}

function isSchemaCacheMissingError(err) {
  const msg = err instanceof Error ? err.message : String(err || '');
  return /schema cache|PGRST20\d|Could not find the (table|function|column)|does not exist/i.test(msg);
}

function stripKeys(obj, keysToStrip) {
  const clone = { ...obj };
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

async function generateCustomerId() {
  try {
    return await sbRequest('rpc/generate_pari_customer_id', { method: 'POST', body: {} });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    const { year, month } = getKolkataDateParts();
    const ym = `${year}${month}`;
    const rows = await sbRequestSafe(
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

async function generateScratchCardCode() {
  try {
    return await sbRequest('rpc/generate_pari_scratch_card_code', { method: 'POST', body: {} });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    const { year, month } = getKolkataDateParts();
    return `PARISC-${year}${month}-${crypto.randomInt(100000, 999999)}`;
  }
}

function getSupabaseConfig() {
  const projectId = (process.env.SUPABASE_PROJECT_ID || '').trim();
  const rawUrl =
    (process.env.SUPABASE_URL || '').trim() ||
    (projectId && /^[a-z0-9-]+$/i.test(projectId) ? `https://${projectId}.supabase.co` : '');
  const serviceKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();
  if (!rawUrl || !serviceKey) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname.endsWith('.supabase.co') && !parsed.hostname.endsWith('.supabase.in')) {
      return null;
    }
    return { baseUrl: parsed.origin, serviceKey };
  } catch {
    return null;
  }
}

function isPublishableOrAnonKey(key) {
  if (key.startsWith('sb_publishable_')) return true;
  if (key.startsWith('eyJ')) {
    try {
      const parts = key.split('.');
      if (parts[1]) {
        const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
        return payload.role === 'anon' || payload.role === 'authenticated';
      }
    } catch {
      return false;
    }
  }
  return false;
}

async function sbRequest(pathWithQuery, options = {}) {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error('Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Netlify Environment Variables.');
  }
  const headers = {
    apikey: cfg.serviceKey,
    'Content-Type': 'application/json',
  };
  if (cfg.serviceKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${cfg.serviceKey}`;
  }
  if (options.prefer) headers.Prefer = options.prefer;

  const res = await fetch(`${cfg.baseUrl}/rest/v1/${pathWithQuery}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  const text = await res.text();
  const parsed = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const rawMsg = parsed?.message || '';
    if (/permission denied for (table|schema|sequence)/i.test(rawMsg)) {
      const hint = isPublishableOrAnonKey(cfg.serviceKey)
        ? 'Netlify is using a public/anon key instead of SUPABASE_SERVICE_ROLE_KEY (sb_secret_... or service_role JWT).'
        : 'Verify SUPABASE_SERVICE_ROLE_KEY is your secret/service_role key and run supabase/schema.sql in Supabase SQL Editor.';
      throw new Error(`${rawMsg} — ${hint}`);
    }
    throw new Error(rawMsg || `Supabase error (${res.status})`);
  }
  return parsed;
}

async function sbRequestSafe(pathWithQuery, fallback, options = {}) {
  try {
    return await sbRequest(pathWithQuery, options);
  } catch (err) {
    if (isSchemaCacheMissingError(err)) return fallback;
    throw err;
  }
}

async function insertCustomerSafe(body) {
  try {
    return await sbRequest('customers', { method: 'POST', prefer: 'return=representation', body });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    return sbRequest('customers', {
      method: 'POST',
      prefer: 'return=representation',
      body: stripKeys(body, CUSTOMER_EXTENDED_COLS),
    });
  }
}

async function patchCustomerSafe(filterQuery, patch) {
  if (Object.keys(patch).length === 0) return [];
  try {
    return await sbRequest(filterQuery, { method: 'PATCH', prefer: 'return=representation', body: patch });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    const stripped = stripKeys(patch, CUSTOMER_EXTENDED_COLS);
    if (Object.keys(stripped).length === 0) return [];
    return sbRequest(filterQuery, { method: 'PATCH', prefer: 'return=representation', body: stripped });
  }
}

async function findCustomerByEmailSafe(email) {
  if (!email) return undefined;
  const rows = await sbRequestSafe(`customers?email=eq.${encodeURIComponent(email)}&limit=1`, []);
  return rows[0];
}

async function fetchActiveCustomersSafe() {
  try {
    return await sbRequest('customers?is_blocked=eq.false&order=created_at.desc');
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    return sbRequest('customers?order=created_at.desc');
  }
}

async function insertCouponSafe(body) {
  try {
    return await sbRequest('coupons', { method: 'POST', prefer: 'return=representation', body });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    const fallbackBody = Array.isArray(body)
      ? body.map((r) => stripKeys(r, COUPON_EXTENDED_COLS))
      : stripKeys(body, COUPON_EXTENDED_COLS);
    return sbRequest('coupons', { method: 'POST', prefer: 'return=representation', body: fallbackBody });
  }
}

async function patchCouponSafe(filterQuery, patch) {
  try {
    return await sbRequest(filterQuery, { method: 'PATCH', prefer: 'return=representation', body: patch });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    const stripped = stripKeys(patch, COUPON_EXTENDED_COLS);
    if (Object.keys(stripped).length === 0) return [];
    return sbRequest(filterQuery, { method: 'PATCH', prefer: 'return=representation', body: stripped });
  }
}

async function insertPurchaseSafe(body) {
  try {
    return await sbRequest('purchases', { method: 'POST', prefer: 'return=representation', body });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    return sbRequest('purchases', {
      method: 'POST',
      prefer: 'return=representation',
      body: stripKeys(body, PURCHASE_EXTENDED_COLS),
    });
  }
}

async function insertCampaignSafe(body) {
  try {
    return await sbRequest('campaigns', { method: 'POST', prefer: 'return=representation', body });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    return sbRequest('campaigns', {
      method: 'POST',
      prefer: 'return=representation',
      body: stripKeys(body, CAMPAIGN_EXTENDED_COLS),
    });
  }
}

async function patchCampaignSafe(filterQuery, patch) {
  try {
    return await sbRequest(filterQuery, { method: 'PATCH', prefer: 'return=representation', body: patch });
  } catch (err) {
    if (!isSchemaCacheMissingError(err)) throw err;
    return sbRequest(filterQuery, {
      method: 'PATCH',
      prefer: 'return=representation',
      body: stripKeys(patch, CAMPAIGN_EXTENDED_COLS),
    });
  }
}

async function sbAuthRequest(pathWithQuery, options = {}) {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error('Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Netlify Environment Variables.');
  }
  const headers = {
    apikey: cfg.serviceKey,
    'Content-Type': 'application/json',
  };
  if (options.userBearerToken) {
    headers.Authorization = `Bearer ${options.userBearerToken}`;
  } else if (cfg.serviceKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${cfg.serviceKey}`;
  }

  const res = await fetch(`${cfg.baseUrl}/auth/v1/${pathWithQuery}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  const text = await res.text();
  const parsed = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const msg = parsed?.msg || parsed?.error_description || parsed?.message || `Auth error (${res.status})`;
    throw new Error(msg);
  }
  return parsed;
}

const SESSION_KEY = (process.env.SESSION_SECRET || '').trim()
  ? Buffer.from(process.env.SESSION_SECRET.trim(), 'utf8')
  : crypto.randomBytes(32);

function constantTimeEquals(a, b) {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password, storedHash) {
  const [salt, origHex] = String(storedHash || '').split(':');
  if (!salt || !origHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const orig = Buffer.from(origHex, 'hex');
  if (derived.length !== orig.length) return false;
  return crypto.timingSafeEqual(derived, orig);
}

function createToken(actor, role = 'admin') {
  const payload = { actor, role, iat: Date.now(), exp: Date.now() + 12 * 3600 * 1000 };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_KEY).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_KEY).update(encoded).digest('base64url');
  if (!constantTimeEquals(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp || !parsed.actor) return null;
    const role = parsed.role === 'cashier' ? 'cashier' : parsed.role === 'super_admin' ? 'super_admin' : 'admin';
    return { actor: parsed.actor, role };
  } catch {
    return null;
  }
}

function createCustomerToken(customerId) {
  const payload = { customerId, scope: 'customer', iat: Date.now(), exp: Date.now() + 7 * 24 * 3600 * 1000 };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_KEY).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyCustomerToken(token) {
  const [encoded, sig] = String(token || '').split('.');
  if (!encoded || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_KEY).update(encoded).digest('base64url');
  if (!constantTimeEquals(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (parsed.scope !== 'customer' || !parsed.exp || Date.now() > parsed.exp || !parsed.customerId) {
      return null;
    }
    return { customerId: String(parsed.customerId) };
  } catch {
    return null;
  }
}

function generateQrToken() {
  return crypto.randomBytes(24).toString('base64url');
}

function sanitizePublicUrl(value, allowRelative = false) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';
  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    return '';
  } catch {
    return '';
  }
}

function jsonResponse(statusCode, data) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  };
}

function getSafeSiteOrigin(event) {
  const envOrigin = (process.env.CUSTOMER_PORTAL_REDIRECT_URL || process.env.APP_URL || '').trim();
  if (envOrigin && /^https?:\/\//i.test(envOrigin)) {
    try {
      return new URL(envOrigin).origin;
    } catch {
      // ignore
    }
  }
  const proto = event.headers['x-forwarded-proto'] || 'https';
  const host = event.headers.host || 'paricollection.netlify.app';
  return `${proto}://${host}`;
}

function mapCustomer(r) {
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
    segment: r.segment || 'New',
    isBlocked: Boolean(r.is_blocked),
    totalSpent: Number(r.total_spent || 0),
    visitCount: Number(r.visit_count || 0),
    lastVisitAt: r.last_visit_at,
    createdAt: r.created_at,
  };
}

function mapCoupon(r) {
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
    minSpend: Number(r.minimum_purchase ?? r.min_spend ?? tier.minSpend),
    maximumDiscount: Number(r.maximum_discount ?? tier.maxDiscount ?? 150),
    issuedAt: r.issue_date || r.issued_at,
    expiryDate: r.expiry_date,
    status: r.status || computedStatus,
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

function mapScratchCard(r, customerName) {
  const today = todayISO(0);
  const status = r.status === 'Available' && r.expiry_date < today ? 'Expired' : r.status;
  return {
    id: r.id,
    customerId: r.customer_id,
    customerName,
    scratchCardCode: r.scratch_card_code,
    qrToken: r.qr_token || '',
    rewardId: r.reward_id,
    rewardType: r.reward_type || 'flat',
    rewardValue: r.reward_value,
    rewardTitle: r.reward_title,
    minPurchase: Number(r.min_purchase || 499),
    maxDiscount: Number(r.max_discount || 150),
    status,
    issueDate: r.issue_date || (r.issued_at ? r.issued_at.slice(0, 10) : today),
    expiryDate: r.expiry_date,
    issuedAt: r.issued_at,
    scratchedAt: r.scratched_at,
    redeemedAt: r.redeemed_at,
    redeemedBy: r.redeemed_by,
    redemptionTransactionId: r.redemption_transaction_id || null,
    campaignId: r.campaign_id || 'CMP-QR-CLUB',
  };
}

function mapRedemption(r, customerName) {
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

function mapNotification(r) {
  return {
    id: r.id,
    customerId: r.customer_id,
    title: r.title,
    message: r.message,
    category: r.category || 'offer',
    isRead: Boolean(r.is_read),
    createdAt: r.created_at,
  };
}

function mapProfile(r, customer) {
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

function mapCampaign(r) {
  const tier = getRewardById(r.default_reward_id);
  return {
    id: r.id,
    name: r.name,
    title: r.title || r.name,
    description: r.description || tier.note,
    category: r.category || 'Festival',
    channel: r.channel,
    defaultRewardId: r.default_reward_id,
    discountType: r.discount_type || tier.discountType || 'flat',
    discountValue: Number(r.discount_value ?? tier.discountValue ?? 100),
    minimumPurchase: Number(r.minimum_purchase ?? tier.minSpend),
    maximumDiscount: Number(r.maximum_discount ?? tier.maxDiscount ?? 150),
    terms: r.terms || `Valid at Pari Collection offline store on orders above ₹${tier.minSpend}.`,
    startDate: r.start_date || todayISO(0),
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

function mapPurchase(r) {
  const discount = Number(r.discount_amount ?? r.discount_applied ?? 0);
  const net = Number(r.final_amount ?? r.amount ?? 0);
  return {
    id: r.id,
    customerId: r.customer_id,
    customerName: r.customer_name,
    customerPhone: r.customer_phone,
    invoiceNumber: r.invoice_number || r.id,
    purchaseAmount: Number(r.purchase_amount ?? net + discount),
    amount: net,
    itemsSummary: r.items_summary,
    couponCode: r.coupon_code,
    discountApplied: discount,
    rewardsEarned: r.rewards_earned || (discount > 0 ? `₹${discount} Saved` : 'Prime Visit'),
    recordedBy: r.recorded_by,
    createdAt: r.created_at,
  };
}

function mapSettings(r) {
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
    gasConfigured: Boolean((process.env.GAS_WEB_APP_URL || '').trim()),
    databaseMode: 'supabase',
  };
}

function mapNewsletter(r) {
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

function computeSegment(visits, spent) {
  if (spent >= 5000 || visits >= 3) return 'VIP';
  if (visits >= 2 || spent >= 2000) return 'Repeat';
  return 'New';
}

async function pushNotification(customerId, title, message, category) {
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

function buildSyntheticProfileRow(customer, authUserId, email, meta) {
  return {
    id: customer.id,
    auth_user_id: authUserId,
    customer_id: customer.id,
    full_name: customer.name || meta?.full_name || meta?.name || 'Prime Member',
    whatsapp_number: customer.phone || meta?.whatsapp_number || '',
    email: email || customer.email || '',
    membership_level: meta?.membership_level || customer.segment || 'New',
    is_blocked: Boolean(customer.is_blocked),
    whatsapp_verified: customer.whatsapp_verified !== false,
    created_at: customer.created_at || new Date().toISOString(),
  };
}

async function ensureProfileForCustomer(customer, authUserId, email, meta) {
  try {
    const existing = await sbRequest(`profiles?customer_id=eq.${encodeURIComponent(customer.id)}&limit=1`);
    if (existing[0]) {
      if (authUserId && !existing[0].auth_user_id) {
        const patched = await sbRequest(`profiles?id=eq.${encodeURIComponent(existing[0].id)}`, {
          method: 'PATCH',
          prefer: 'return=representation',
          body: { auth_user_id: authUserId, email: email || existing[0].email },
        });
        return patched[0] || existing[0];
      }
      return existing[0];
    }
    const inserted = await sbRequest('profiles', {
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

async function resolveCustomerFromBearer(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Please sign in to your Customer Account.');
  }
  const token = authHeader.slice(7).trim();
  const signedCustomer = verifyCustomerToken(token);
  if (signedCustomer) {
    const custs = await sbRequest(`customers?id=eq.${encodeURIComponent(signedCustomer.customerId)}&limit=1`);
    const custRow = custs[0];
    if (!custRow) {
      throw new Error('Customer account not found. Please sign in again.');
    }
    const profiles = await sbRequestSafe(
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
    return { token, profile: mapProfile(profileRow, custRow) };
  }

  const user = await sbAuthRequest('user', { userBearerToken: token });
  const profiles = await sbRequestSafe(`profiles?auth_user_id=eq.${encodeURIComponent(user.id)}&limit=1`, []);
  let profileRow = profiles[0];
  let custRow;

  if (!profileRow) {
    const rawUserEmail = (user.email || '').trim().toLowerCase();
    const userEmail = rawUserEmail.endsWith('@member.paricollection.local')
      ? (user.user_metadata?.email || '').trim().toLowerCase()
      : rawUserEmail;
    const metaCustId = (user.user_metadata?.customer_id || '').trim();
    const metaPhone = (user.user_metadata?.whatsapp_number || '').replace(/\D/g, '');

    if (metaCustId) {
      const byCustId = await sbRequestSafe(`customers?id=eq.${encodeURIComponent(metaCustId)}&limit=1`, []);
      custRow = byCustId[0];
    }
    if (!custRow && userEmail) {
      custRow = await findCustomerByEmailSafe(userEmail);
    }
    if (!custRow && /^[6-9]\d{9}$/.test(metaPhone)) {
      const byPhone = await sbRequestSafe(`customers?phone=eq.${encodeURIComponent(metaPhone)}&limit=1`, []);
      custRow = byPhone[0];
    }
    if (!custRow) {
      const newCustomerId = metaCustId || (await generateCustomerId());
      const tempPhone = /^[6-9]\d{9}$/.test(metaPhone) ? metaPhone : `9${Date.now().toString().slice(-9)}`;
      const created = await insertCustomerSafe({
        id: newCustomerId,
        name: user.user_metadata?.full_name || user.user_metadata?.name || 'Prime Member',
        phone: tempPhone,
        email: userEmail,
        favorite_category: 'Female',
        whatsapp_opt_in: true,
        whatsapp_verified: false,
        segment: 'New',
      });
      custRow = created[0];
    }
    profileRow = await ensureProfileForCustomer(custRow, user.id, userEmail, user.user_metadata);
  } else {
    const custs = await sbRequestSafe(`customers?id=eq.${encodeURIComponent(profileRow.customer_id)}&limit=1`, []);
    custRow = custs[0];
  }

  if (profileRow.is_blocked || custRow?.is_blocked) {
    throw new Error('Your account has been deactivated by store administration. Contact store support.');
  }
  return { token, profile: mapProfile(profileRow, custRow) };
}

export async function handler(event) {
  const route = (event.path || '').replace(/^\/\.netlify\/functions\/api/, '').replace(/^\/api/, '') || '/';
  const method = event.httpMethod || 'GET';
  const body = event.body ? JSON.parse(event.body) : {};
  const authHeader = event.headers.authorization || event.headers.Authorization;

  try {
    if (route === '/health' && method === 'GET') {
      return jsonResponse(200, {
        ok: true,
        mode: getSupabaseConfig() ? 'supabase' : 'unconfigured',
        shopName: 'PARI COLLECTION',
        whatsappShopNumber: (process.env.WHATSAPP_SHOP_NUMBER || '918574171107').replace(/\D/g, ''),
      });
    }

    if (route === '/public/config' && method === 'GET') {
      const [settingsRows, campaigns, customers] = await Promise.all([
        sbRequestSafe('store_settings?id=eq.1&limit=1', []),
        sbRequestSafe('campaigns?active=eq.true&order=created_at.desc', []),
        sbRequestSafe('customers?select=id', []),
      ]);
      const s = mapSettings(settingsRows[0]);
      const today = todayISO(0);
      const activeOffers = campaigns
        .map(mapCampaign)
        .filter((c) => c.active && (!c.expiryDate || c.expiryDate >= today));

      return jsonResponse(200, {
        shopName: s.shopName,
        shopTagline: s.shopTagline,
        storeAddress: s.storeAddress,
        whatsappShopNumber: s.whatsappShopNumber,
        contactNumber: s.contactNumber,
        businessEmail: s.businessEmail,
        openingHours: s.openingHours,
        footerLogoUrl: s.footerLogoUrl,
        footerDescription: s.footerDescription,
        facebookUrl: s.facebookUrl,
        instagramUrl: s.instagramUrl,
        youtubeUrl: s.youtubeUrl,
        footerStyle: s.footerStyle,
        footerPromoText: s.footerPromoText,
        rewardTiers: REWARD_TIERS,
        clubMemberCount: customers.length,
        activeCampaignName: activeOffers[0]?.name || campaigns[0]?.name || 'Lucky Shopping Scratch Card',
        activeOffers,
      });
    }

    if (route === '/public/newsletter/subscribe' && method === 'POST') {
      if (!body.consentGiven) {
        return jsonResponse(400, { error: 'Please check the consent box to receive WhatsApp offers and updates.' });
      }
      const cleanName = String(body.customerName || '').trim();
      const cleanPhone = String(body.whatsappNumber || '').replace(/\D/g, '');
      if (cleanName.length < 2) return jsonResponse(400, { error: 'Please enter your name.' });
      if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
        return jsonResponse(400, { error: 'Please enter a valid 10-digit WhatsApp mobile number.' });
      }
      const existing = await sbRequest(`newsletter_subscriptions?whatsapp_number=eq.${encodeURIComponent(cleanPhone)}&limit=1`);
      if (existing[0] && !existing[0].unsubscribed) {
        return jsonResponse(409, { error: 'This WhatsApp number is already subscribed to Pari Collection updates.' });
      }
      const nowIso = new Date().toISOString();
      let saved;
      if (existing[0]) {
        const patched = await sbRequest(`newsletter_subscriptions?id=eq.${encodeURIComponent(existing[0].id)}`, {
          method: 'PATCH',
          prefer: 'return=representation',
          body: {
            customer_name: cleanName,
            consent_given: true,
            consent_timestamp: nowIso,
            unsubscribed: false,
            unsubscribed_at: null,
            source: String(body.source || 'footer'),
            updated_at: nowIso,
          },
        });
        saved = patched[0];
      } else {
        const inserted = await sbRequest('newsletter_subscriptions', {
          method: 'POST',
          prefer: 'return=representation',
          body: {
            customer_name: cleanName,
            whatsapp_number: cleanPhone,
            consent_given: true,
            consent_timestamp: nowIso,
            unsubscribed: false,
            source: String(body.source || 'footer'),
          },
        });
        saved = inserted[0];
      }
      await sbRequest(`customers?phone=eq.${encodeURIComponent(cleanPhone)}`, {
        method: 'PATCH',
        body: { whatsapp_opt_in: true },
      }).catch(() => undefined);
      return jsonResponse(201, {
        subscription: mapNewsletter(saved),
        message: existing[0]
          ? 'Welcome back! Your WhatsApp subscription has been reactivated.'
          : 'Thank you for subscribing! Exclusive offers will arrive on WhatsApp.',
      });
    }

    if (route === '/public/newsletter/unsubscribe' && method === 'POST') {
      const cleanPhone = String(body.whatsappNumber || '').replace(/\D/g, '');
      if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
        return jsonResponse(400, { error: 'Enter the 10-digit WhatsApp number to unsubscribe.' });
      }
      const existing = await sbRequest(`newsletter_subscriptions?whatsapp_number=eq.${encodeURIComponent(cleanPhone)}&limit=1`);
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
      return jsonResponse(200, {
        ok: true,
        message: 'You have been unsubscribed from Pari Collection promotional WhatsApp updates.',
      });
    }

    if (route === '/public/enquiry' && method === 'POST') {
      const cleanName = String(body.name || '').trim();
      const cleanPhone = String(body.phone || '').replace(/\D/g, '');
      const cleanEmail = String(body.email || '').trim();
      const cleanMessage = String(body.message || '').trim();

      if (cleanName.length < 2) {
        return jsonResponse(400, { error: 'Please enter your name (at least 2 characters).' });
      }
      if (cleanPhone && !/^[6-9]\d{9}$/.test(cleanPhone)) {
        return jsonResponse(400, { error: 'Please enter a valid 10-digit Indian mobile number, or leave it blank.' });
      }
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return jsonResponse(400, { error: 'Please enter a valid email address.' });
      }
      if (cleanMessage.length < 5) {
        return jsonResponse(400, { error: 'Please enter a short message or enquiry (at least 5 characters).' });
      }

      const referenceId = `ENQ-${Date.now()}`;
      const contactSummary =
        [cleanPhone ? `+91 ${cleanPhone}` : '', cleanEmail].filter(Boolean).join(' · ') || 'Web Contact Form';
      await appendAudit(cleanName, 'CONTACT_ENQUIRY', contactSummary, cleanMessage);
      return jsonResponse(201, {
        ok: true,
        referenceId,
        message: 'Thank you! Your enquiry has been received by the Pari Collection desk.',
      });
    }

    if (route === '/public/register' && method === 'POST') {
      const cleanName = String(body.name || '').trim();
      const cleanPhone = String(body.phone || '').replace(/\D/g, '');
      const cleanPassword = String(body.password || '').trim();
      if (cleanName.length < 2) return jsonResponse(400, { error: 'Please enter your full name.' });
      if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
        return jsonResponse(400, { error: 'Please enter a valid 10-digit Indian mobile number.' });
      }
      if (cleanPassword.length > 0 && cleanPassword.length < 6) {
        return jsonResponse(400, { error: 'Password must be at least 6 characters.' });
      }

      const nowIso = new Date().toISOString();
      const genderValue = String(body.gender || body.favoriteCategory || 'Female').trim();
      const cityValue = String(body.city || '').trim();
      const birthdayValue = String(body.birthday || '').trim();
      const whatsappOptIn = body.whatsappOptIn !== false;
      const privacyAccepted = body.privacyAccepted !== false;
      const registrationSource = String(body.registrationSource || 'website_registration').trim();

      const existing = await sbRequest(`customers?phone=eq.${encodeURIComponent(cleanPhone)}&limit=1`);
      let custRow = existing[0];
      const isReturning = Boolean(custRow);
      if (custRow) {
        if (custRow.is_blocked) {
          return jsonResponse(403, {
            error: 'Your account has been deactivated by store administration. Contact store support.',
          });
        }
        const existingProfiles = await sbRequestSafe(
          `profiles?customer_id=eq.${encodeURIComponent(custRow.id)}&limit=1`,
          []
        );
        if (existingProfiles[0]?.is_blocked) {
          return jsonResponse(403, {
            error: 'Your account has been deactivated by store administration. Contact store support.',
          });
        }
        if (existingProfiles[0]?.auth_user_id) {
          return jsonResponse(409, {
            error: 'An account with this WhatsApp number already exists. Please sign in.',
          });
        }

        const updated = await patchCustomerSafe(`customers?id=eq.${encodeURIComponent(custRow.id)}`, {
          name: cleanName,
          city: cityValue || custRow.city,
          birthday: birthdayValue || custRow.birthday,
          favorite_category: String(body.favoriteCategory || genderValue || custRow.favorite_category).trim(),
          gender: genderValue || custRow.gender || '',
          whatsapp_opt_in: whatsappOptIn,
          privacy_accepted: privacyAccepted,
          privacy_accepted_at: privacyAccepted ? nowIso : custRow.privacy_accepted_at || null,
          registration_source: custRow.registration_source || registrationSource,
          last_visit_at: nowIso,
        });
        custRow = updated[0] || custRow;
      } else {
        const newCustomerId = await generateCustomerId();
        const inserted = await insertCustomerSafe({
          id: newCustomerId,
          name: cleanName,
          phone: cleanPhone,
          city: cityValue,
          birthday: birthdayValue,
          favorite_category: String(body.favoriteCategory || genderValue).trim(),
          gender: genderValue,
          whatsapp_opt_in: whatsappOptIn,
          privacy_accepted: privacyAccepted,
          privacy_accepted_at: privacyAccepted ? nowIso : null,
          registration_source: registrationSource,
          segment: 'New',
        });
        custRow = inserted[0];
      }

      let authUserId = null;
      let sessionToken = '';
      if (cleanPassword) {
        const authEmail = custRow.email?.trim() || `${cleanPhone}@member.paricollection.local`;
        try {
          const created = await sbAuthRequest('admin/users', {
            method: 'POST',
            body: {
              email: authEmail,
              password: cleanPassword,
              email_confirm: true,
              user_metadata: {
                full_name: cleanName,
                whatsapp_number: cleanPhone,
                customer_id: custRow.id,
                membership_level: custRow.segment || 'New',
              },
            },
          });
          authUserId = created?.id || created?.user?.id || null;
        } catch {
          const signed = await sbAuthRequest('signup', {
            method: 'POST',
            body: {
              email: authEmail,
              password: cleanPassword,
              data: {
                full_name: cleanName,
                whatsapp_number: cleanPhone,
                customer_id: custRow.id,
                membership_level: custRow.segment || 'New',
              },
            },
          }).catch(() => null);
          authUserId = signed?.user?.id || null;
          if (signed?.access_token) sessionToken = signed.access_token;
        }
        if (authUserId && !sessionToken) {
          const tokenRes = await sbAuthRequest('token?grant_type=password', {
            method: 'POST',
            body: { email: authEmail, password: cleanPassword },
          }).catch(() => null);
          if (tokenRes?.access_token) sessionToken = tokenRes.access_token;
        }
      }

      if (!sessionToken) {
        sessionToken = createCustomerToken(custRow.id);
      }

      const profileRow = await ensureProfileForCustomer(custRow, authUserId, custRow.email || '', {
        full_name: custRow.name,
        whatsapp_number: custRow.phone,
        membership_level: custRow.segment || 'New',
      });
      const profile = mapProfile(profileRow, custRow);

      if (whatsappOptIn) {
        const existingSub = await sbRequestSafe(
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
      const open = await sbRequest(
        `coupons?customer_id=eq.${encodeURIComponent(custRow.id)}&redeemed=eq.false&expiry_date=gte.${today}&limit=1`
      );
      if (open[0]) {
        return jsonResponse(201, {
          customer: mapCustomer(custRow),
          coupon: mapCoupon(open[0]),
          isReturning,
          token: sessionToken,
          profile,
        });
      }

      const reward = pickWeightedReward();
      const code = `PARI-${crypto.randomInt(100000, 999999)}`;
      const created = await insertCouponSafe({
        code,
        coupon_code: code,
        customer_id: custRow.id,
        customer_name: custRow.name,
        customer_phone: custRow.phone,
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
        expiry_date: todayISO(14),
        status: 'Active',
        scratched: false,
        redeemed: false,
        campaign_id: 'CMP-QR-CLUB',
      });
      await appendAudit(
        'Prime Membership Signup',
        isReturning ? 'MEMBER_UPDATED' : 'MEMBER_REGISTERED',
        custRow.id,
        `${cleanName} (${cleanPhone}) registered with coupon ${code} (${reward.shortLabel})`
      );
      return jsonResponse(201, {
        customer: mapCustomer(custRow),
        coupon: mapCoupon(created[0]),
        isReturning,
        token: sessionToken,
        profile,
      });
    }

    if (route.startsWith('/public/card/') && method === 'GET') {
      const code = decodeURIComponent(route.replace('/public/card/', '')).trim().toUpperCase();
      const [rows, settingsRows, scratchRows] = await Promise.all([
        sbRequest(`coupons?code=eq.${encodeURIComponent(code)}&limit=1`),
        sbRequestSafe('store_settings?id=eq.1&limit=1', []),
        sbRequestSafe(`scratch_cards?scratch_card_code=eq.${encodeURIComponent(code)}&limit=1`, []),
      ]);
      if (!rows[0]) return jsonResponse(404, { error: 'Scratch card coupon not found.' });
      const mappedCoupon = mapCoupon(rows[0]);
      return jsonResponse(200, {
        coupon: scratchRows[0]?.qr_token ? { ...mappedCoupon, qrToken: scratchRows[0].qr_token } : mappedCoupon,
        settings: mapSettings(settingsRows[0]),
      });
    }

    if (route.startsWith('/public/card/') && route.endsWith('/scratch') && method === 'POST') {
      const code = decodeURIComponent(route.replace('/public/card/', '').replace('/scratch', ''))
        .trim()
        .toUpperCase();
      const updated = await sbRequest(`coupons?code=eq.${encodeURIComponent(code)}&scratched=eq.false`, {
        method: 'PATCH',
        prefer: 'return=representation',
        body: { scratched: true, scratched_at: new Date().toISOString() },
      });
      if (updated[0]) return jsonResponse(200, { coupon: mapCoupon(updated[0]) });
      const existing = await sbRequest(`coupons?code=eq.${encodeURIComponent(code)}&limit=1`);
      if (!existing[0]) return jsonResponse(404, { error: 'Coupon not found.' });
      return jsonResponse(200, { coupon: mapCoupon(existing[0]) });
    }

    /* ----------------------------------------------------------------------
       Customer Portal Authentication & Data Routes
       ---------------------------------------------------------------------- */
    if (route === '/customer/auth/google-url' && method === 'GET') {
      const cfg = getSupabaseConfig();
      if (!cfg) return jsonResponse(200, { enabled: false, url: null });
      const redirectTo = `${getSafeSiteOrigin(event)}/account`;
      return jsonResponse(200, {
        enabled: true,
        url: `${cfg.baseUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`,
      });
    }

    if (route === '/customer/auth/register' && method === 'POST') {
      const fullName = String(body.fullName || '').trim();
      const cleanPhone = String(body.whatsappNumber || '').replace(/\D/g, '');
      const cleanEmail = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (fullName.length < 2) return jsonResponse(400, { error: 'Please enter your full name.' });
      if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
        return jsonResponse(400, { error: 'Please enter a valid 10-digit Indian WhatsApp mobile number.' });
      }
      if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return jsonResponse(400, { error: 'Please enter a valid email address.' });
      }
      if (password.trim().length < 6) {
        return jsonResponse(400, { error: 'Password must be at least 6 characters.' });
      }

      const authEmail = cleanEmail || `${cleanPhone}@member.paricollection.local`;
      const existingProf = await sbRequestSafe(
        `profiles?whatsapp_number=eq.${encodeURIComponent(cleanPhone)}&limit=1`,
        []
      );
      if (existingProf[0]?.auth_user_id) {
        return jsonResponse(400, { error: 'An account with this WhatsApp number already exists. Please sign in.' });
      }

      let authUserId = null;
      let accessToken = '';
      try {
        const createdUser = await sbAuthRequest('admin/users', {
          method: 'POST',
          body: {
            email: authEmail,
            password,
            email_confirm: true,
            user_metadata: { full_name: fullName, whatsapp_number: cleanPhone },
          },
        });
        authUserId = createdUser.id || createdUser.user?.id || null;
      } catch (adminErr) {
        try {
          const signed = await sbAuthRequest('signup', {
            method: 'POST',
            body: {
              email: authEmail,
              password,
              data: { full_name: fullName, whatsapp_number: cleanPhone },
            },
          });
          authUserId = signed.user?.id || null;
          accessToken = signed.access_token || signed.session?.access_token || '';
        } catch (signupErr) {
          const msg = signupErr instanceof Error ? signupErr.message : String(adminErr);
          if (/already registered|already exists/i.test(msg)) {
            return jsonResponse(400, {
              error: 'An account with this email or WhatsApp number already exists. Please sign in.',
            });
          }
          throw signupErr;
        }
      }

      const existingCust = await sbRequest(`customers?phone=eq.${encodeURIComponent(cleanPhone)}&limit=1`);
      let custRow = existingCust[0];
      if (custRow) {
        if (custRow.is_blocked) {
          return jsonResponse(403, { error: 'This account has been deactivated. Contact store support.' });
        }
        const patched = await patchCustomerSafe(`customers?id=eq.${encodeURIComponent(custRow.id)}`, {
          name: fullName,
          email: cleanEmail || custRow.email || '',
        });
        custRow = patched[0] || { ...custRow, name: fullName, email: cleanEmail || custRow.email || '' };
      } else {
        const newCustomerId = await generateCustomerId();
        const inserted = await insertCustomerSafe({
          id: newCustomerId,
          name: fullName,
          phone: cleanPhone,
          email: cleanEmail,
          favorite_category: 'Female',
          whatsapp_opt_in: true,
          whatsapp_verified: true,
          segment: 'New',
        });
        custRow = inserted[0];
      }

      if (!accessToken) {
        try {
          const tokenRes = await sbAuthRequest('token?grant_type=password', {
            method: 'POST',
            body: { email: authEmail, password },
          });
          accessToken = tokenRes.access_token;
        } catch (tokenErr) {
          const msg = tokenErr instanceof Error ? tokenErr.message : '';
          if (/confirm/i.test(msg)) {
            return jsonResponse(400, {
              error: 'Account created! Please confirm your email from your inbox, then sign in.',
            });
          }
          throw tokenErr;
        }
      }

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

      const profRow = await ensureProfileForCustomer(custRow, authUserId, cleanEmail, {
        full_name: fullName,
        whatsapp_number: cleanPhone,
        membership_level: custRow.segment || 'New',
      });
      const existingSc = await sbRequestSafe(
        `scratch_cards?customer_id=eq.${encodeURIComponent(custRow.id)}&limit=1`,
        []
      );
      if (!existingSc[0]) {
        const reward = pickWeightedReward();
        const code = await generateScratchCardCode();
        await sbRequest('scratch_cards', {
          method: 'POST',
          body: {
            id: crypto.randomUUID(),
            customer_id: custRow.id,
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
            expiry_date: todayISO(14),
            campaign_id: 'CMP-QR-CLUB',
          },
        }).catch(() => undefined);
        await pushNotification(
          custRow.id,
          'New Scratch Card Available',
          `Welcome to Pari Collection! Your first Lucky Scratch Card (${code}) is ready to reveal.`,
          'scratch_card'
        );
      }

      return jsonResponse(201, { token: accessToken, profile: mapProfile(profRow, custRow) });
    }

    if (route === '/customer/auth/login' && method === 'POST') {
      const raw = String(body.whatsappNumber ?? body.identifier ?? '').trim();
      const digits = raw.replace(/\D/g, '');
      if (raw.includes('@') || !/^[6-9]\d{9}$/.test(digits)) {
        return jsonResponse(400, { error: 'Please enter a valid 10-digit WhatsApp number.' });
      }
      const profs = await sbRequestSafe(`profiles?whatsapp_number=eq.${encodeURIComponent(digits)}&limit=1`, []);
      const custs = !profs[0]
        ? await sbRequestSafe(`customers?phone=eq.${encodeURIComponent(digits)}&limit=1`, [])
        : [];
      const email = profs[0]?.email?.trim() || custs[0]?.email?.trim() || `${digits}@member.paricollection.local`;
      const tokenRes = await sbAuthRequest('token?grant_type=password', {
        method: 'POST',
        body: { email, password: String(body.password || '') },
      });
      const resolved = await resolveCustomerFromBearer(`Bearer ${tokenRes.access_token}`);
      return jsonResponse(200, { token: tokenRes.access_token, profile: resolved.profile });
    }

    if (route === '/customer/auth/forgot-password' && method === 'POST') {
      const digits = String(body.whatsappNumber || '').replace(/\D/g, '');
      if (!/^[6-9]\d{9}$/.test(digits)) {
        return jsonResponse(400, { error: 'Enter your registered 10-digit WhatsApp number.' });
      }
      return jsonResponse(400, {
        error:
          'For account security, please contact Pari Collection store desk on WhatsApp to reset the password linked to your number.',
      });
    }

    if (route === '/customer/auth/session' && method === 'GET') {
      const resolved = await resolveCustomerFromBearer(authHeader);
      return jsonResponse(200, { profile: resolved.profile });
    }

    if (route === '/customer/auth/change-password' && method === 'POST') {
      const resolved = await resolveCustomerFromBearer(authHeader);
      const newPassword = String(body.newPassword || '');
      if (newPassword.trim().length < 6) {
        return jsonResponse(400, { error: 'New password must be at least 6 characters.' });
      }
      await sbAuthRequest('user', {
        method: 'PUT',
        userBearerToken: resolved.token,
        body: { password: newPassword },
      });
      return jsonResponse(200, { ok: true, message: 'Password updated successfully.' });
    }

    if (route === '/customer/portal' && method === 'GET') {
      const { profile } = await resolveCustomerFromBearer(authHeader);
      const today = todayISO(0);
      const soonDate = todayISO(3);
      const [couponRows, scratchRows, purchaseRows, campaignRows, notificationRows, settingsRows] =
        await Promise.all([
          sbRequestSafe(`coupons?customer_id=eq.${encodeURIComponent(profile.customerId)}&order=created_at.desc`, []),
          sbRequestSafe(`scratch_cards?customer_id=eq.${encodeURIComponent(profile.customerId)}&order=issued_at.desc`, []),
          sbRequestSafe(`purchases?customer_id=eq.${encodeURIComponent(profile.customerId)}&order=created_at.desc`, []),
          sbRequestSafe('campaigns?active=eq.true&order=created_at.desc', []),
          sbRequestSafe(`notifications?customer_id=eq.${encodeURIComponent(profile.customerId)}&order=created_at.desc`, []),
          sbRequestSafe('store_settings?id=eq.1&limit=1', []),
        ]);

      const coupons = couponRows.map(mapCoupon);
      const scratchCards = scratchRows.map(mapScratchCard);
      const purchases = purchaseRows.map(mapPurchase);
      const notifications = notificationRows.map(mapNotification);

      const seen = new Set(notifications.map((n) => n.title + n.message));
      for (const exp of coupons.filter((c) => c.status === 'Active' && c.expiryDate <= soonDate)) {
        const title = 'Coupon Expiring Soon';
        const message = `Coupon ${exp.code} (${exp.shortLabel}) expires on ${exp.expiryDate}. Visit Pari Collection soon!`;
        if (!seen.has(title + message)) {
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
        .map((cmp) => ({ ...cmp, claimed: coupons.some((cp) => cp.campaignId === cmp.id) }));

      const s = mapSettings(settingsRows[0]);
      return jsonResponse(200, {
        profile,
        stats: {
          totalCoupons: coupons.length,
          activeCoupons: coupons.filter((c) => c.status === 'Active').length,
          redeemedCoupons: coupons.filter((c) => c.status === 'Used').length,
          totalRewardsEarned: purchases.reduce((sum, p) => sum + Number(p.discountApplied || 0), 0),
          availableScratchCards: scratchCards.filter((sc) => sc.status === 'Available').length,
        },
        coupons,
        scratchCards,
        purchases,
        offers,
        notifications,
        unreadNotifications: notifications.filter((n) => !n.isRead).length,
        storeSettings: {
          shopName: s.shopName,
          shopTagline: s.shopTagline,
          whatsappShopNumber: s.whatsappShopNumber,
          storeAddress: s.storeAddress,
        },
      });
    }

    if (route.startsWith('/customer/scratch-cards/verify-token/') && method === 'GET') {
      const { profile } = await resolveCustomerFromBearer(authHeader);
      const token = decodeURIComponent(route.replace('/customer/scratch-cards/verify-token/', '')).trim();
      const rows = await sbRequest(`scratch_cards?qr_token=eq.${encodeURIComponent(token)}&limit=1`);
      const sc = rows[0];
      if (!sc) return jsonResponse(404, { error: 'INVALID CARD: Scratch card QR link not found.' });
      if (sc.customer_id !== profile.customerId) {
        return jsonResponse(403, { error: 'UNAUTHORIZED: This scratch card belongs to another customer.' });
      }
      const redRows = await sbRequest(`scratch_redemptions?scratch_card_id=eq.${encodeURIComponent(sc.id)}&limit=1`).catch(() => []);
      return jsonResponse(200, {
        card: mapScratchCard(sc, profile.fullName),
        redemption: redRows[0] ? mapRedemption(redRows[0], profile.fullName) : null,
      });
    }

    if (route.startsWith('/customer/scratch-cards/') && route.endsWith('/scratch') && method === 'POST') {
      const { profile } = await resolveCustomerFromBearer(authHeader);
      const code = decodeURIComponent(
        route.replace('/customer/scratch-cards/', '').replace('/scratch', '')
      )
        .trim()
        .toUpperCase();
      const row = await sbRequest('rpc/rpc_scratch_card', {
        method: 'POST',
        body: { p_code: code, p_customer_id: profile.customerId },
      });
      return jsonResponse(200, { scratchCard: mapScratchCard(row, profile.fullName) });
    }

    if (route.startsWith('/customer/offers/') && route.endsWith('/claim') && method === 'POST') {
      const { profile } = await resolveCustomerFromBearer(authHeader);
      const campaignId = decodeURIComponent(route.replace('/customer/offers/', '').replace('/claim', '')).trim();
      const campRows = await sbRequest(`campaigns?id=eq.${encodeURIComponent(campaignId)}&active=eq.true&limit=1`);
      if (!campRows[0]) return jsonResponse(404, { error: 'Offer campaign is no longer active.' });
      const cmp = mapCampaign(campRows[0]);
      const today = todayISO(0);
      if (cmp.expiryDate && cmp.expiryDate < today) {
        return jsonResponse(400, { error: 'This promotional offer has expired.' });
      }
      if (!cmp.allowDuplicateClaim) {
        const dup = await sbRequest(
          `coupons?customer_id=eq.${encodeURIComponent(profile.customerId)}&campaign_id=eq.${encodeURIComponent(
            campaignId
          )}&limit=1`
        );
        if (dup[0]) {
          return jsonResponse(400, { error: 'You have already claimed this offer. Check My Coupons!' });
        }
      }
      const reward = getRewardById(cmp.defaultRewardId);
      const code = `PARI-${crypto.randomInt(100000, 999999)}`;
      const expiry = cmp.expiryDate || todayISO(cmp.expiryDays || 14);
      const created = await insertCouponSafe({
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
      await pushNotification(
        profile.customerId,
        'New Coupon Received',
        `Offer claimed! Coupon ${code} (${reward.shortLabel}) added to My Coupons.`,
        'coupon'
      );
      return jsonResponse(201, { coupon: mapCoupon(created[0]) });
    }

    if (route === '/customer/profile' && method === 'PATCH') {
      const { profile, token } = await resolveCustomerFromBearer(authHeader);
      const custPatch = {};
      const profPatch = { updated_at: new Date().toISOString() };
      if (body.fullName !== undefined && String(body.fullName).trim().length >= 2) {
        custPatch.name = String(body.fullName).trim();
        profPatch.full_name = String(body.fullName).trim();
      }
      if (body.whatsappNumber !== undefined) {
        const cleanPhone = String(body.whatsappNumber).replace(/\D/g, '');
        if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
          return jsonResponse(400, { error: 'Please enter a valid 10-digit Indian WhatsApp mobile number.' });
        }
        custPatch.phone = cleanPhone;
        custPatch.whatsapp_verified = true;
        profPatch.whatsapp_number = cleanPhone;
        profPatch.whatsapp_verified = true;
      }
      if (body.email !== undefined) {
        const cleanEmail = String(body.email).trim().toLowerCase();
        if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          return jsonResponse(400, { error: 'Please enter a valid email address.' });
        }
        custPatch.email = cleanEmail;
        profPatch.email = cleanEmail;
        if (cleanEmail) {
          await sbAuthRequest('user', {
            method: 'PUT',
            userBearerToken: token,
            body: { email: cleanEmail },
          }).catch(() => undefined);
        }
      }
      if (body.birthday !== undefined) custPatch.birthday = String(body.birthday).trim();
      if (body.city !== undefined) custPatch.city = String(body.city).trim();

      if (token) {
        await sbAuthRequest('user', {
          method: 'PUT',
          userBearerToken: token,
          body: {
            data: {
              full_name: profPatch.full_name || profile.fullName,
              whatsapp_number: profPatch.whatsapp_number || profile.whatsappNumber,
              email: profPatch.email ?? profile.email,
              customer_id: profile.customerId,
              membership_level: profile.membershipLevel,
            },
          },
        }).catch(() => undefined);
      }

      const [updatedCust, updatedProf] = await Promise.all([
        patchCustomerSafe(`customers?id=eq.${encodeURIComponent(profile.customerId)}`, custPatch),
        sbRequestSafe(`profiles?customer_id=eq.${encodeURIComponent(profile.customerId)}`, [], {
          method: 'PATCH',
          prefer: 'return=representation',
          body: profPatch,
        }),
      ]);
      const fallbackProf = updatedProf[0] || {
        id: profile.id,
        auth_user_id: null,
        customer_id: profile.customerId,
        full_name: profPatch.full_name || profile.fullName,
        whatsapp_number: profPatch.whatsapp_number || profile.whatsappNumber,
        email: profPatch.email ?? profile.email,
        membership_level: profile.membershipLevel,
        is_blocked: profile.isBlocked,
        whatsapp_verified: profile.whatsappVerified,
        created_at: profile.createdAt,
      };
      const fallbackCust = updatedCust[0] || {
        id: profile.customerId,
        name: custPatch.name || profile.fullName,
        phone: custPatch.phone || profile.whatsappNumber,
        email: custPatch.email ?? profile.email,
        city: custPatch.city ?? (profile.city || ''),
        birthday: custPatch.birthday ?? (profile.birthday || ''),
        segment: profile.membershipLevel,
      };
      return jsonResponse(200, { profile: mapProfile(fallbackProf, fallbackCust) });
    }

    if (route.startsWith('/customer/notifications/') && route.endsWith('/read') && method === 'POST') {
      const { profile } = await resolveCustomerFromBearer(authHeader);
      const id = decodeURIComponent(route.replace('/customer/notifications/', '').replace('/read', '')).trim();
      const q =
        id === 'ALL'
          ? `notifications?customer_id=eq.${encodeURIComponent(profile.customerId)}`
          : `notifications?id=eq.${encodeURIComponent(id)}&customer_id=eq.${encodeURIComponent(profile.customerId)}`;
      await sbRequestSafe(q, null, { method: 'PATCH', body: { is_read: true } });
      return jsonResponse(200, { ok: true });
    }

    /* ----------------------------------------------------------------------
       Admin Authentication Routes
       ---------------------------------------------------------------------- */
    if (route === '/admin/auth/status' && method === 'GET') {
      const session = verifyToken(authHeader);
      const envPass = Boolean((process.env.ADMIN_PASSWORD || '').trim());
      const settingsRows = await sbRequestSafe('store_settings?id=eq.1&limit=1', []);
      const cashierConfigured =
        Boolean((process.env.CASHIER_PASSWORD || '').trim()) || Boolean(settingsRows[0]?.cashier_password_hash);
      return jsonResponse(200, {
        authenticated: Boolean(session),
        setupRequired: !envPass && !settingsRows[0]?.admin_password_hash,
        envPasswordConfigured: envPass,
        cashierConfigured,
        actor: session?.actor || null,
        role: session?.role || null,
      });
    }

    if (route === '/admin/auth/setup' && method === 'POST') {
      if ((process.env.ADMIN_PASSWORD || '').trim()) {
        return jsonResponse(400, { error: 'Admin password is already set in environment variables.' });
      }
      const pwd = String(body.password || '');
      if (pwd.trim().length < 6) {
        return jsonResponse(400, { error: 'Choose a password with at least 6 characters.' });
      }
      const updated = await sbRequest('store_settings?id=eq.1&admin_password_hash=is.null', {
        method: 'PATCH',
        prefer: 'return=representation',
        body: { admin_password_hash: hashPassword(pwd) },
      });
      if (!updated[0]) return jsonResponse(400, { error: 'Admin password already claimed.' });
      return jsonResponse(201, { token: createToken('Store Owner', 'admin'), actor: 'Store Owner', role: 'admin' });
    }

    if (route === '/admin/auth/login' && method === 'POST') {
      const pwd = String(body.password || '');
      const requestedRole = body.role === 'cashier' ? 'cashier' : body.role === 'super_admin' ? 'super_admin' : 'admin';
      const roleRows = await sbRequestSafe(`staff_roles?role=eq.${encodeURIComponent(requestedRole)}&limit=1`, []);
      if (roleRows[0] && !roleRows[0].active) {
        return jsonResponse(403, { error: 'This staff role has been deactivated.' });
      }

      if (requestedRole === 'cashier') {
        const envCashier = (process.env.CASHIER_PASSWORD || '').trim();
        if (envCashier && constantTimeEquals(pwd, envCashier)) {
          return jsonResponse(200, { token: createToken('Store Cashier', 'cashier'), actor: 'Store Cashier', role: 'cashier' });
        }
        if (roleRows[0]?.passcode_hash && verifyPasswordHash(pwd, roleRows[0].passcode_hash)) {
          return jsonResponse(200, { token: createToken(roleRows[0].display_name || 'Store Cashier', 'cashier'), actor: roleRows[0].display_name || 'Store Cashier', role: 'cashier' });
        }
        const settingsRows = await sbRequestSafe('store_settings?id=eq.1&limit=1', []);
        if (settingsRows[0]?.cashier_password_hash && verifyPasswordHash(pwd, settingsRows[0].cashier_password_hash)) {
          return jsonResponse(200, { token: createToken('Store Cashier', 'cashier'), actor: 'Store Cashier', role: 'cashier' });
        }
        return jsonResponse(401, { error: 'Incorrect cashier counter passcode.' });
      }

      if (requestedRole === 'super_admin') {
        const envSuper = (process.env.SUPER_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || '').trim();
        if (envSuper) {
          if (!constantTimeEquals(pwd, envSuper)) return jsonResponse(401, { error: 'Incorrect super admin password.' });
          return jsonResponse(200, { token: createToken('Super Admin', 'super_admin'), actor: 'Super Admin', role: 'super_admin' });
        }
        if (roleRows[0]?.passcode_hash) {
          if (!verifyPasswordHash(pwd, roleRows[0].passcode_hash)) {
            return jsonResponse(401, { error: 'Incorrect super admin password.' });
          }
          return jsonResponse(200, { token: createToken(roleRows[0].display_name || 'Super Admin', 'super_admin'), actor: roleRows[0].display_name || 'Super Admin', role: 'super_admin' });
        }
        const settingsRows = await sbRequestSafe('store_settings?id=eq.1&limit=1', []);
        if (settingsRows[0]?.admin_password_hash && verifyPasswordHash(pwd, settingsRows[0].admin_password_hash)) {
          return jsonResponse(200, { token: createToken('Super Admin', 'super_admin'), actor: 'Super Admin', role: 'super_admin' });
        }
        return jsonResponse(401, { error: 'Incorrect super admin password.' });
      }

      const envPass = (process.env.ADMIN_PASSWORD || '').trim();
      if (envPass) {
        if (!constantTimeEquals(pwd, envPass)) return jsonResponse(401, { error: 'Incorrect password.' });
        return jsonResponse(200, { token: createToken('Store Admin', 'admin'), actor: 'Store Admin', role: 'admin' });
      }
      if (roleRows[0]?.passcode_hash && verifyPasswordHash(pwd, roleRows[0].passcode_hash)) {
        return jsonResponse(200, { token: createToken(roleRows[0].display_name || 'Store Owner', 'admin'), actor: roleRows[0].display_name || 'Store Owner', role: 'admin' });
      }
      const settingsRows = await sbRequestSafe('store_settings?id=eq.1&limit=1', []);
      if (!settingsRows[0]?.admin_password_hash || !verifyPasswordHash(pwd, settingsRows[0].admin_password_hash)) {
        return jsonResponse(401, { error: 'Incorrect password.' });
      }
      return jsonResponse(200, { token: createToken('Store Owner', 'admin'), actor: 'Store Owner', role: 'admin' });
    }

    if (route === '/admin/auth/logout' && method === 'POST') {
      return jsonResponse(200, { ok: true });
    }

    // Protected Staff (Super Admin, Admin & Cashier) Routes
    const session = verifyToken(authHeader);
    if (!session) {
      return jsonResponse(401, { error: 'Unauthorized. Sign in required.' });
    }

    if (route === '/admin/redemptions' && method === 'GET') {
      const [redemptionRows, customerRows, settingsRows] = await Promise.all([
        sbRequestSafe('scratch_redemptions?order=redeemed_at.desc', []),
        sbRequestSafe('customers?select=id,name', []),
        sbRequestSafe('store_settings?id=eq.1&limit=1', []),
      ]);
      const custNameMap = new Map(customerRows.map((c) => [c.id, c.name]));
      return jsonResponse(200, {
        redemptions: redemptionRows.map((r) => mapRedemption(r, custNameMap.get(r.customer_id))),
        settings: mapSettings(settingsRows[0]),
      });
    }

    const ROTATING_OFFERS = {
      'PARI-BIG1499': { rewardId: 'off50', shortLabel: '₹50 OFF', rewardTitle: 'Flat ₹50 Off on ₹1,499+ Festive Shopping', minSpend: 1499, discountType: 'flat', maxDiscount: 0 },
      'PARI-BIG1999': { rewardId: 'off50', shortLabel: '₹75 OFF', rewardTitle: 'Flat ₹75 Off on ₹1,999+ Ethnic Collection', minSpend: 1999, discountType: 'flat', maxDiscount: 0 },
      'PARI-BIG2499': { rewardId: 'off100', shortLabel: '₹100 OFF', rewardTitle: 'Flat ₹100 Off on ₹2,499+ Kurti & Suit Bill', minSpend: 2499, discountType: 'flat', maxDiscount: 0 },
      'PARI-BIG2999': { rewardId: 'off100', shortLabel: '₹125 OFF', rewardTitle: 'Flat ₹125 Off on ₹2,999+ Boutique Shopping', minSpend: 2999, discountType: 'flat', maxDiscount: 0 },
      'PARI-BIG3499': { rewardId: 'off150', shortLabel: '₹150 OFF', rewardTitle: 'Flat ₹150 Off on ₹3,499+ Saree & Festive Wear', minSpend: 3499, discountType: 'flat', maxDiscount: 0 },
      'PARI-BIG3999': { rewardId: 'off150', shortLabel: '₹175 OFF', rewardTitle: 'Flat ₹175 Off on ₹3,999+ Celebration Bill', minSpend: 3999, discountType: 'flat', maxDiscount: 0 },
      'PARI-BIG4999': { rewardId: 'off150', shortLabel: '₹200 OFF', rewardTitle: 'Flat ₹200 Off on ₹4,999+ Bridal & Silk Bill', minSpend: 4999, discountType: 'flat', maxDiscount: 0 },
      'PARI-BIG5999': { rewardId: 'pct5', shortLabel: '3% OFF', rewardTitle: '3% Extra Off on ₹5,999+ Grand Saree Shopping', minSpend: 5999, discountType: 'percent', maxDiscount: 250 },
      'PARI-BIG6999': { rewardId: 'off150', shortLabel: '₹250 OFF', rewardTitle: 'Flat ₹250 Off on ₹6,999+ Family Shopping Bill', minSpend: 6999, discountType: 'flat', maxDiscount: 0 },
      'PARI-BIG9999': { rewardId: 'pct5', shortLabel: '5% OFF', rewardTitle: '5% Extra Off on ₹9,999+ Royal Wedding Bill', minSpend: 9999, discountType: 'percent', maxDiscount: 500 },
    };

    const maskCustomerPhone = (phone) => {
      const p = String(phone || '');
      if (p.length >= 4) return '*'.repeat(Math.max(p.length - 4, 2)) + p.slice(-4);
      return '******';
    };

    const buildRedemptionTxnId = () => {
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
      const get = (t) => parts.find((x) => x.type === t)?.value || '00';
      const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
      return `TXN-${get('year')}${get('month')}${get('day')}-${get('hour')}${get('minute')}${get('second')}-${rand}`;
    };

    const mapCouponAsScratchCard = (cp) => {
      const today = todayISO(0);
      const expired = cp.expiry_date < today;
      return {
        id: cp.code,
        customerId: cp.customer_id,
        customerName: cp.customer_name,
        scratchCardCode: cp.code,
        qrToken: cp.code,
        rewardId: cp.reward_id,
        rewardType: cp.discount_type || 'flat',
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
    };

    const buildPromoScratchCard = (normalized, promo) => ({
      id: normalized,
      customerId: 'OFFER-POOL',
      customerName: 'Pari Collection Shopper',
      scratchCardCode: normalized,
      qrToken: normalized,
      rewardId: promo.rewardId,
      rewardType: promo.discountType,
      rewardValue: promo.shortLabel,
      rewardTitle: promo.rewardTitle,
      minPurchase: promo.minSpend,
      maxDiscount: promo.maxDiscount,
      status: 'Scratched',
      issuedAt: todayISO(0),
      expiryDate: todayISO(30),
      scratchedAt: new Date().toISOString(),
      redeemedAt: null,
      campaignId: 'BIG-SALE-ROTATING-10',
    });

    const findScratchCardRow = async (rawCode) => {
      const byToken = await sbRequestSafe(
        `scratch_cards?qr_token=eq.${encodeURIComponent(rawCode)}&limit=1`,
        []
      );
      if (byToken[0]) return byToken[0];
      const byCode = await sbRequestSafe(
        `scratch_cards?scratch_card_code=eq.${encodeURIComponent(rawCode.toUpperCase())}&limit=1`,
        []
      );
      return byCode[0] || null;
    };

    const verifyScratchCardViaTables = async (rawCode) => {
      const sc = await findScratchCardRow(rawCode);
      if (!sc) return null;
      const [custRows, redRows] = await Promise.all([
        sbRequestSafe(`customers?id=eq.${encodeURIComponent(sc.customer_id)}&limit=1`, []),
        sbRequestSafe(`scratch_redemptions?scratch_card_id=eq.${encodeURIComponent(sc.id)}&limit=1`, []),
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
    };

    const patchScratchCardSafe = async (filterQuery, patch) => {
      try {
        return await sbRequest(`scratch_cards?${filterQuery}`, {
          method: 'PATCH',
          prefer: 'return=representation',
          body: patch,
        });
      } catch (err) {
        if (!isSchemaCacheMissingError(err)) throw err;
        const stripped = stripKeys(patch, ['redemption_transaction_id']);
        return sbRequest(`scratch_cards?${filterQuery}`, {
          method: 'PATCH',
          prefer: 'return=representation',
          body: stripped,
        });
      }
    };

    if (route === '/admin/scratch-cards/verify' && method === 'POST') {
      const codeOrToken = String(body.token || body.code || '').trim();
      if (!codeOrToken) {
        return jsonResponse(200, { status: 'INVALID', message: 'INVALID CARD: Unknown or tampered card.', card: null, customer: null, redemption: null });
      }
      let rpcResult = null;
      try {
        const raw = await sbRequest('rpc/rpc_verify_scratch_card', {
          method: 'POST',
          body: { p_code: codeOrToken },
        });
        if (raw && raw.status !== 'INVALID') {
          const custName = raw.customer?.name;
          return jsonResponse(200, {
            status: raw.status,
            message: raw.message,
            card: raw.card ? mapScratchCard(raw.card, custName) : null,
            customer: raw.customer || null,
            redemption: raw.redemption ? mapRedemption(raw.redemption, custName) : null,
          });
        }
        rpcResult = raw;
      } catch (err) {
        if (!isSchemaCacheMissingError(err)) throw err;
        const tableVerified = await verifyScratchCardViaTables(codeOrToken);
        if (tableVerified) {
          return jsonResponse(200, tableVerified);
        }
      }

      const normalized = codeOrToken.toUpperCase();
      const couponRows = await sbRequestSafe(
        `coupons?code=eq.${encodeURIComponent(normalized)}&limit=1`,
        []
      );
      if (couponRows[0]) {
        const cp = couponRows[0];
        const today = todayISO(0);
        const expired = cp.expiry_date < today;
        const card = mapCouponAsScratchCard(cp);
        const customer = { id: cp.customer_id, name: cp.customer_name, phone: maskCustomerPhone(cp.customer_phone) };
        if (cp.redeemed) {
          return jsonResponse(200, { status: 'ALREADY_REDEEMED', message: 'ALREADY REDEEMED: This card was previously used.', card, customer, redemption: null });
        }
        if (expired) {
          return jsonResponse(200, { status: 'EXPIRED', message: 'EXPIRED CARD: Redemption period has ended.', card, customer, redemption: null });
        }
        return jsonResponse(200, { status: 'VALID', message: 'VALID SCRATCH CARD', card, customer, redemption: null });
      }

      const promo = ROTATING_OFFERS[normalized];
      if (promo) {
        return jsonResponse(200, {
          status: 'VALID',
          message: 'VALID STORE OFFER QR (Big-Sale Promo — Verify min. bill before applying)',
          card: buildPromoScratchCard(normalized, promo),
          customer: { id: 'OFFER-POOL', name: 'All Store Shoppers', phone: 'Promo Offer' },
          redemption: null,
        });
      }

      return jsonResponse(200, {
        status: rpcResult?.status || 'INVALID',
        message: rpcResult?.message || 'INVALID CARD: Unknown or tampered card.',
        card: null,
        customer: null,
        redemption: null,
      });
    }

    if (route === '/admin/scratch-cards/redeem' && method === 'POST') {
      const codeOrToken = String(body.token || body.code || '').trim();
      const notes = String(body.notes || '').trim();
      if (!codeOrToken) {
        return jsonResponse(404, { ok: false, status: 'INVALID', message: 'INVALID CARD: Unknown or tampered card.', error: 'INVALID CARD', card: null, customer: null, redemption: null });
      }
      if (!['super_admin', 'admin', 'cashier'].includes(session.role)) {
        const unauthMsg = 'UNAUTHORIZED: Staff member does not have permission.';
        return jsonResponse(403, { ok: false, status: 'UNAUTHORIZED', message: unauthMsg, error: unauthMsg, card: null, customer: null, redemption: null });
      }

      let rpcPayload = null;
      try {
        const raw = await sbRequest('rpc/rpc_redeem_scratch_card', {
          method: 'POST',
          body: { p_code: codeOrToken, p_admin_id: session.actor, p_notes: notes, p_role: session.role },
        });
        if (raw && raw.status !== 'INVALID') {
          const custName = raw.customer?.name;
          const payload = {
            ok: raw.ok,
            status: raw.status,
            message: raw.message,
            card: raw.card ? mapScratchCard(raw.card, custName) : null,
            customer: raw.customer || null,
            redemption: raw.redemption ? mapRedemption(raw.redemption, custName) : null,
          };
          if (raw.status === 'UNAUTHORIZED') return jsonResponse(403, { ...payload, error: raw.message });
          if (raw.status === 'ALREADY_REDEEMED') return jsonResponse(409, { ...payload, error: raw.message });
          if (raw.status === 'EXPIRED') return jsonResponse(400, { ...payload, error: raw.message });
          return jsonResponse(200, payload);
        }
        rpcPayload = raw;
      } catch (err) {
        if (!isSchemaCacheMissingError(err)) throw err;
        // Direct-table atomic fallback when rpc_redeem_scratch_card is missing from schema cache
        const roleRows = await sbRequestSafe(
          `staff_roles?role=eq.${encodeURIComponent(session.role)}&limit=1`,
          null
        );
        if (Array.isArray(roleRows) && roleRows[0] && roleRows[0].active === false) {
          const unauthMsg = 'UNAUTHORIZED: This staff role is currently disabled.';
          return jsonResponse(403, { ok: false, status: 'UNAUTHORIZED', message: unauthMsg, error: unauthMsg, card: null, customer: null, redemption: null });
        }

        const sc = await findScratchCardRow(codeOrToken);
        if (sc) {
          const [custRows, existingRedRows] = await Promise.all([
            sbRequestSafe(`customers?id=eq.${encodeURIComponent(sc.customer_id)}&limit=1`, []),
            sbRequestSafe(`scratch_redemptions?scratch_card_id=eq.${encodeURIComponent(sc.id)}&limit=1`, []),
          ]);
          const cust = custRows[0] || null;
          const existingRed = existingRedRows[0] || null;
          const customer = cust
            ? { id: cust.id, name: cust.name, phone: maskCustomerPhone(cust.phone) }
            : { id: sc.customer_id, name: 'Valued Member', phone: '******' };

          if (sc.status === 'Redeemed' || existingRed) {
            const msg = 'ALREADY REDEEMED: This card was previously used.';
            return jsonResponse(409, {
              ok: false,
              status: 'ALREADY_REDEEMED',
              message: msg,
              error: msg,
              card: mapScratchCard(sc, customer.name),
              customer,
              redemption: existingRed ? mapRedemption(existingRed, customer.name) : null,
            });
          }

          const today = todayISO(0);
          if (sc.status === 'Expired' || (sc.expiry_date && sc.expiry_date < today)) {
            if (sc.status !== 'Expired') {
              await patchScratchCardSafe(`id=eq.${encodeURIComponent(sc.id)}`, { status: 'Expired' }).catch(() => undefined);
            }
            const msg = 'EXPIRED CARD: Redemption period has ended.';
            return jsonResponse(400, {
              ok: false,
              status: 'EXPIRED',
              message: msg,
              error: msg,
              card: mapScratchCard({ ...sc, status: 'Expired' }, customer.name),
              customer,
              redemption: null,
            });
          }

          const nowIso = new Date().toISOString();
          const txnId = buildRedemptionTxnId();
          const patchedRows = await patchScratchCardSafe(
            `id=eq.${encodeURIComponent(sc.id)}&status=neq.Redeemed`,
            {
              status: 'Redeemed',
              scratched_at: sc.scratched_at || nowIso,
              redeemed_at: nowIso,
              redeemed_by: session.actor,
              redemption_transaction_id: txnId,
            }
          );
          if (!patchedRows || !patchedRows[0]) {
            const latestRed = await sbRequestSafe(
              `scratch_redemptions?scratch_card_id=eq.${encodeURIComponent(sc.id)}&limit=1`,
              []
            );
            const msg = 'ALREADY REDEEMED: This card was previously used.';
            return jsonResponse(409, {
              ok: false,
              status: 'ALREADY_REDEEMED',
              message: msg,
              error: msg,
              card: mapScratchCard({ ...sc, status: 'Redeemed' }, customer.name),
              customer,
              redemption: latestRed[0] ? mapRedemption(latestRed[0], customer.name) : null,
            });
          }
          const updatedCard = patchedRows[0];
          const insertedReds = await sbRequestSafe('scratch_redemptions', [], {
            method: 'POST',
            prefer: 'return=representation',
            body: {
              transaction_id: txnId,
              scratch_card_id: sc.id,
              scratch_card_code: sc.scratch_card_code,
              customer_id: sc.customer_id,
              redeemed_by_admin_id: session.actor,
              redeemed_at: nowIso,
              reward_value: sc.reward_value,
              notes,
            },
          });
          const redRow = insertedReds[0] || {
            id: txnId,
            transaction_id: txnId,
            scratch_card_id: sc.id,
            scratch_card_code: sc.scratch_card_code,
            customer_id: sc.customer_id,
            redeemed_by_admin_id: session.actor,
            redeemed_at: nowIso,
            reward_value: sc.reward_value,
            notes,
          };
          await pushNotification(
            sc.customer_id,
            'Reward Earned & Redeemed',
            `Scratch card ${sc.scratch_card_code} (${sc.reward_value}) redeemed! Transaction ID: ${txnId}`,
            'reward'
          );
          await sbRequestSafe('audit_logs', null, {
            method: 'POST',
            body: {
              id: `LOG-${Date.now()}-${crypto.randomInt(100, 999)}`,
              actor: session.actor,
              action: 'SCRATCH_CARD_REDEEMED',
              target: sc.scratch_card_code,
              details: `Redeemed ${sc.reward_value} · Transaction ${txnId}`,
            },
          }).catch(() => undefined);

          return jsonResponse(200, {
            ok: true,
            status: 'REDEEMED',
            message: 'REDEMPTION SUCCESSFUL',
            card: mapScratchCard(updatedCard, customer.name),
            customer,
            redemption: mapRedemption(redRow, customer.name),
          });
        }
      }

      // Coupon table redemption fallback (for coupon QR codes shown on customer pass/WhatsApp image)
      const normalized = codeOrToken.toUpperCase();
      const couponRows = await sbRequestSafe(
        `coupons?code=eq.${encodeURIComponent(normalized)}&limit=1`,
        []
      );
      if (couponRows[0]) {
        const cp = couponRows[0];
        const customer = { id: cp.customer_id, name: cp.customer_name, phone: maskCustomerPhone(cp.customer_phone) };
        if (cp.redeemed) {
          const msg = 'ALREADY REDEEMED: This card was previously used.';
          return jsonResponse(409, { ok: false, status: 'ALREADY_REDEEMED', message: msg, error: msg, card: mapCouponAsScratchCard(cp), customer, redemption: null });
        }
        const today = todayISO(0);
        if (cp.expiry_date < today) {
          const msg = 'EXPIRED CARD: Redemption period has ended.';
          return jsonResponse(400, { ok: false, status: 'EXPIRED', message: msg, error: msg, card: mapCouponAsScratchCard(cp), customer, redemption: null });
        }
        const nowIso = new Date().toISOString();
        const patchedCoupons = await patchCouponSafe(
          `coupons?code=eq.${encodeURIComponent(normalized)}&redeemed=eq.false`,
          {
            redeemed: true,
            scratched: true,
            scratched_at: cp.scratched_at || nowIso,
            redeemed_at: nowIso,
            redeemed_by: session.actor,
            status: 'Redeemed',
          }
        );
        if (!patchedCoupons || !patchedCoupons[0]) {
          const msg = 'ALREADY REDEEMED: This card was previously used.';
          return jsonResponse(409, { ok: false, status: 'ALREADY_REDEEMED', message: msg, error: msg, card: mapCouponAsScratchCard({ ...cp, redeemed: true }), customer, redemption: null });
        }
        const updatedCp = patchedCoupons[0];
        const txnId = buildRedemptionTxnId();
        await pushNotification(
          cp.customer_id,
          'Reward Earned & Redeemed',
          `Coupon ${cp.code} (${cp.short_label}) redeemed! Transaction ID: ${txnId}`,
          'reward'
        );
        await sbRequestSafe('audit_logs', null, {
          method: 'POST',
          body: {
            id: `LOG-${Date.now()}-${crypto.randomInt(100, 999)}`,
            actor: session.actor,
            action: 'SCRATCH_CARD_REDEEMED',
            target: cp.code,
            details: `Redeemed coupon ${cp.short_label} · Transaction ${txnId}`,
          },
        }).catch(() => undefined);
        return jsonResponse(200, {
          ok: true,
          status: 'REDEEMED',
          message: 'REDEMPTION SUCCESSFUL',
          card: mapCouponAsScratchCard(updatedCp),
          customer,
          redemption: {
            id: txnId,
            transactionId: txnId,
            scratchCardId: cp.code,
            scratchCardCode: cp.code,
            customerId: cp.customer_id,
            customerName: cp.customer_name,
            redeemedByAdminId: session.actor,
            redeemedAt: nowIso,
            rewardValue: cp.short_label,
            notes,
          },
        });
      }

      const promo = ROTATING_OFFERS[normalized];
      if (promo) {
        const nowIso = new Date().toISOString();
        const txnId = buildRedemptionTxnId();
        await sbRequestSafe('audit_logs', null, {
          method: 'POST',
          body: {
            id: `LOG-${Date.now()}-${crypto.randomInt(100, 999)}`,
            actor: session.actor,
            action: 'PROMO_OFFER_APPLIED',
            target: normalized,
            details: `Applied ${promo.shortLabel} promo (${notes || 'Counter bill verified'}) · Ref ${txnId}`,
          },
        }).catch(() => undefined);
        return jsonResponse(200, {
          ok: true,
          status: 'REDEEMED',
          message: 'PROMO OFFER APPLIED',
          card: { ...buildPromoScratchCard(normalized, promo), redeemedAt: nowIso, redeemedBy: session.actor, redemptionTransactionId: txnId },
          customer: { id: 'OFFER-POOL', name: 'All Store Shoppers', phone: 'Promo Offer' },
          redemption: {
            id: txnId,
            transactionId: txnId,
            scratchCardId: normalized,
            scratchCardCode: normalized,
            customerId: 'OFFER-POOL',
            customerName: 'All Store Shoppers',
            redeemedByAdminId: session.actor,
            redeemedAt: nowIso,
            rewardValue: promo.shortLabel,
            notes,
          },
        });
      }

      const invalidMsg = rpcPayload?.message || 'INVALID CARD: Unknown or tampered card.';
      return jsonResponse(404, { ok: false, status: 'INVALID', message: invalidMsg, error: invalidMsg, card: null, customer: null, redemption: null });
    }

    const isAdminOnlyRoute =
      route === '/admin/dashboard' ||
      route === '/admin/scratch-cards/issue' ||
      route === '/admin/scratch-cards/bulk-issue' ||
      route === '/admin/coupons/issue' ||
      route === '/admin/coupons/bulk-issue' ||
      route === '/admin/purchases' ||
      route === '/admin/campaigns' ||
      route === '/admin/settings' ||
      route === '/admin/settings/cashier-password' ||
      route === '/admin/gas/sync' ||
      (route.startsWith('/admin/customers/') && route.endsWith('/status')) ||
      (route.startsWith('/admin/campaigns/') && route.endsWith('/toggle')) ||
      (route.startsWith('/admin/coupons/') && method === 'PATCH');

    if (isAdminOnlyRoute && session.role !== 'admin' && session.role !== 'super_admin') {
      return jsonResponse(403, { error: 'Forbidden: Store Admin privileges required.' });
    }

    if (route === '/admin/dashboard' && method === 'GET') {
      const [customerRows, couponRows, scratchRows, redemptionRows, purchaseRows, campaignRows, notificationRows, newsletterRows, settingsRows, auditRows] =
        await Promise.all([
          sbRequestSafe('customers?order=created_at.desc', []),
          sbRequestSafe('coupons?order=created_at.desc', []),
          sbRequestSafe('scratch_cards?order=issued_at.desc', []),
          sbRequestSafe('scratch_redemptions?order=redeemed_at.desc', []),
          sbRequestSafe('purchases?order=created_at.desc', []),
          sbRequestSafe('campaigns?order=created_at.desc', []),
          sbRequestSafe('notifications?order=created_at.desc&limit=120', []),
          sbRequestSafe('newsletter_subscriptions?order=created_at.desc', []),
          sbRequestSafe('store_settings?id=eq.1&limit=1', []),
          sbRequestSafe('audit_logs?order=created_at.desc&limit=80', []),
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
      const totalRevenue = purchases.reduce((sum, p) => sum + p.amount, 0);
      const redeemedCount = coupons.filter((c) => c.redeemed).length;

      return jsonResponse(200, {
        kpis: {
          totalCustomers: customers.length,
          whatsappOptInCount: customers.filter((c) => c.whatsappOptIn).length,
          repeatCustomers: customers.filter((c) => c.visitCount >= 2).length,
          totalRevenue,
          avgOrderValue: purchases.length ? Math.round(totalRevenue / purchases.length) : 0,
          couponsIssued: coupons.length,
          couponsScratched: coupons.filter((c) => c.scratched).length,
          couponsRedeemed: redeemedCount,
          redemptionRate: coupons.length ? Math.round((redeemedCount / coupons.length) * 100) : 0,
        },
        customers,
        coupons,
        scratchCards,
        redemptions,
        purchases,
        campaigns,
        notifications,
        newsletterSubscribers,
        settings: mapSettings(settingsRows[0]),
        auditLogs: auditRows.map((r) => ({
          id: r.id,
          actor: r.actor,
          action: r.action,
          target: r.target,
          details: r.details,
          createdAt: r.created_at,
        })),
      });
    }

    if (route.startsWith('/admin/customers/') && route.endsWith('/status') && method === 'PATCH') {
      const custId = decodeURIComponent(route.replace('/admin/customers/', '').replace('/status', '')).trim();
      const updated = await patchCustomerSafe(`customers?id=eq.${encodeURIComponent(custId)}`, {
        is_blocked: Boolean(body.isBlocked),
      });
      let custRow = updated[0];
      if (!custRow) {
        const existing = await sbRequest(`customers?id=eq.${encodeURIComponent(custId)}&limit=1`);
        if (!existing[0]) return jsonResponse(404, { error: 'Customer not found.' });
        custRow = existing[0];
      }
      await sbRequestSafe(`profiles?customer_id=eq.${encodeURIComponent(custId)}`, null, {
        method: 'PATCH',
        body: { is_blocked: Boolean(body.isBlocked) },
      });
      return jsonResponse(200, { customer: mapCustomer(custRow) });
    }

    if (route === '/admin/scratch-cards/issue' && method === 'POST') {
      const custRows = await sbRequest(`customers?id=eq.${encodeURIComponent(String(body.customerId || ''))}&limit=1`);
      if (!custRows[0]) return jsonResponse(404, { error: 'Customer not found.' });
      const cust = custRows[0];
      const reward = body.rewardId === 'random' || !body.rewardId ? pickWeightedReward() : getRewardById(body.rewardId);
      const expiry =
        body.expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(String(body.expiryDate).trim())
          ? String(body.expiryDate).trim()
          : todayISO(14);
      const code = await generateScratchCardCode();
      const created = await sbRequest('scratch_cards', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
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
          issue_date: todayISO(0),
          expiry_date: expiry,
          campaign_id: String(body.campaignId || 'CMP-QR-CLUB'),
        },
      });
      await pushNotification(
        cust.id,
        'New Scratch Card Available',
        `You received a new Lucky Scratch Card (${code})! Open Scratch Cards before ${expiry} to reveal your reward.`,
        'scratch_card'
      );
      return jsonResponse(201, { scratchCard: mapScratchCard(created[0], cust.name) });
    }

    if (route === '/admin/scratch-cards/bulk-issue' && method === 'POST') {
      const expiry =
        body.expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(String(body.expiryDate).trim())
          ? String(body.expiryDate).trim()
          : todayISO(14);
      const custRows = await fetchActiveCustomersSafe();
      const selectedSet = Array.isArray(body.customerIds) && body.customerIds.length > 0
        ? new Set(body.customerIds.map((id) => String(id).trim()))
        : null;
      const targets = custRows.filter((c) => {
        if (selectedSet) return selectedSet.has(c.id);
        if (body.targetSegment && body.targetSegment !== 'ALL') return c.segment === body.targetSegment;
        return true;
      });
      if (targets.length === 0) {
        return jsonResponse(400, { error: 'No eligible active customers found for scratch card assignment.' });
      }
      const today = todayISO(0);
      const rowsToInsert = [];
      const custMap = new Map();
      for (const cust of targets) {
        custMap.set(cust.id, cust.name);
        const reward = body.rewardId === 'random' || !body.rewardId ? pickWeightedReward() : getRewardById(body.rewardId);
        const code = await generateScratchCardCode();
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
          campaign_id: String(body.campaignId || 'CMP-QR-CLUB'),
        });
      }
      const created = await sbRequest('scratch_cards', {
        method: 'POST',
        prefer: 'return=representation',
        body: rowsToInsert,
      });
      await sbRequest('notifications', {
        method: 'POST',
        body: created.map((c) => ({
          id: `NTF-${Date.now()}-${crypto.randomInt(100, 999)}`,
          customer_id: c.customer_id,
          title: 'New Scratch Card Available',
          message: `You received a new Lucky Scratch Card (${c.scratch_card_code})! Open Scratch Cards before ${expiry} to reveal your reward.`,
          category: 'scratch_card',
          is_read: false,
        })),
      }).catch(() => undefined);
      return jsonResponse(201, { issued: created.map((r) => mapScratchCard(r, custMap.get(r.customer_id))) });
    }

    if (route === '/admin/coupons/verify-redeem' && method === 'POST') {
      const code = String(body.code || '').trim().toUpperCase();
      const rows = await sbRequest(`coupons?code=eq.${encodeURIComponent(code)}&limit=1`);
      if (!rows[0]) {
        const scRows = await sbRequest(`scratch_cards?scratch_card_code=eq.${encodeURIComponent(code)}&limit=1`).catch(
          () => []
        );
        if (!scRows[0]) {
          return jsonResponse(200, { status: 'not_found', coupon: null, message: `Coupon ${code} not found.` });
        }
        const sc = scRows[0];
        const custRows = await sbRequest(`customers?id=eq.${encodeURIComponent(sc.customer_id)}&limit=1`);
        const cust = custRows[0];
        const asCoupon = {
          code: sc.scratch_card_code,
          customerId: sc.customer_id,
          customerName: cust?.name || 'Club Member',
          customerPhone: cust?.phone || '',
          rewardId: sc.reward_id,
          rewardTitle: sc.reward_title,
          shortLabel: sc.reward_value,
          minSpend: Number(sc.min_purchase || 499),
          issuedAt: sc.issued_at.slice(0, 10),
          expiryDate: sc.expiry_date,
          scratched: sc.status !== 'Available',
          scratchedAt: sc.scratched_at,
          redeemed: sc.status === 'Redeemed',
          redeemedAt: sc.redeemed_at,
          redeemedBy: sc.redeemed_by,
          billAmount: null,
          campaignId: sc.campaign_id || 'CMP-QR-CLUB',
        };
        if (sc.status === 'Redeemed') {
          return jsonResponse(200, { status: 'redeemed', coupon: asCoupon, message: 'Scratch card already redeemed.' });
        }
        if (sc.expiry_date < todayISO(0)) {
          return jsonResponse(200, { status: 'expired', coupon: asCoupon, message: `Expired on ${sc.expiry_date}.` });
        }
        if (!body.confirmRedeem) {
          return jsonResponse(200, { status: 'valid', coupon: asCoupon, message: 'Valid customer scratch card.' });
        }
        const bill = Number(body.billAmount ?? asCoupon.minSpend);
        if (Number.isNaN(bill) || bill < asCoupon.minSpend) {
          return jsonResponse(400, { error: `Minimum bill is ₹${asCoupon.minSpend}.` });
        }
        const nowIso = new Date().toISOString();
        const staff = String(body.staffName || session.actor).trim();
        await sbRequest(`scratch_cards?scratch_card_code=eq.${encodeURIComponent(code)}&status=neq.Redeemed`, {
          method: 'PATCH',
          body: { status: 'Redeemed', scratched_at: sc.scratched_at || nowIso, redeemed_at: nowIso, redeemed_by: staff },
        });
        await pushNotification(
          sc.customer_id,
          'Reward Earned & Redeemed',
          `Your scratch card ${sc.scratch_card_code} (${sc.reward_value}) was redeemed on a ₹${bill} purchase.`,
          'reward'
        );
        return jsonResponse(200, {
          status: 'redeemed',
          coupon: { ...asCoupon, redeemed: true, redeemedAt: nowIso, redeemedBy: staff, billAmount: bill },
          message: `Scratch card ${code} redeemed.`,
        });
      }

      const cp = mapCoupon(rows[0]);
      if (cp.redeemed) {
        return jsonResponse(200, { status: 'redeemed', coupon: cp, message: `Already redeemed. Duplicate blocked.` });
      }
      if (cp.expiryDate < todayISO(0)) {
        return jsonResponse(200, { status: 'expired', coupon: cp, message: `Coupon expired on ${cp.expiryDate}.` });
      }
      if (!body.confirmRedeem) {
        return jsonResponse(200, { status: 'valid', coupon: cp, message: 'Valid coupon ready for redemption.' });
      }
      const bill = Number(body.billAmount ?? cp.minSpend);
      if (Number.isNaN(bill) || bill < cp.minSpend) {
        return jsonResponse(400, { error: `Minimum bill is ₹${cp.minSpend}.` });
      }
      const staff = String(body.staffName || session.actor).trim();
      const nowIso = new Date().toISOString();
      const updated = await patchCouponSafe(`coupons?code=eq.${encodeURIComponent(code)}&redeemed=eq.false`, {
        scratched: true,
        scratched_at: cp.scratchedAt || nowIso,
        redeemed: true,
        status: 'Used',
        redeemed_at: nowIso,
        redeemed_by: staff,
        bill_amount: bill,
      });
      if (!updated[0]) return jsonResponse(400, { error: 'Coupon already redeemed.' });
      if (cp.customerId && cp.customerId !== 'GUEST') {
        await pushNotification(
          cp.customerId,
          'Reward Earned',
          `Coupon ${cp.code} (${cp.shortLabel}) redeemed on your ₹${bill} store bill.`,
          'reward'
        );
      }
      return jsonResponse(200, { status: 'redeemed', coupon: mapCoupon(updated[0]), message: `Coupon ${code} redeemed.` });
    }

    if (route === '/admin/coupons/issue' && method === 'POST') {
      const reward = getRewardById(body.rewardId || 'off100');
      const code = `PARI-${crypto.randomInt(100000, 999999)}`;
      const minSpend = typeof body.minSpend === 'number' ? body.minSpend : reward.minSpend;
      const cleanPhone = String(body.customerPhone || '').replace(/\D/g, '');
      let customerId = String(body.customerId || '').trim() || 'GUEST';
      if (customerId === 'GUEST' && cleanPhone.length === 10) {
        const found = await sbRequest(`customers?phone=eq.${encodeURIComponent(cleanPhone)}&limit=1`);
        if (found[0]) customerId = found[0].id;
      }
      const expiry = String(body.expiryDate || todayISO(14));
      const created = await insertCouponSafe({
        code,
        coupon_code: code,
        customer_id: customerId,
        customer_name: String(body.customerName || 'Store Guest').trim(),
        customer_phone: cleanPhone,
        reward_id: reward.id,
        reward_title: body.title ? String(body.title).trim() : reward.title,
        title: body.title ? String(body.title).trim() : reward.title,
        short_label: reward.shortLabel,
        discount_type: reward.discountType || 'flat',
        discount_value: reward.discountValue ?? 100,
        min_spend: minSpend,
        minimum_purchase: minSpend,
        maximum_discount: typeof body.maximumDiscount === 'number' ? body.maximumDiscount : reward.maxDiscount ?? 150,
        issued_at: todayISO(0),
        issue_date: todayISO(0),
        expiry_date: expiry,
        status: 'Active',
        terms: body.terms ? String(body.terms).trim() : `Valid at Pari Collection on minimum purchase of ₹${minSpend}.`,
        scratched: false,
        redeemed: false,
        campaign_id: String(body.campaignId || 'CMP-FESTIVE'),
      });
      if (customerId !== 'GUEST') {
        await pushNotification(
          customerId,
          'New Coupon Received',
          `Coupon ${code} (${reward.shortLabel}) has been added to your account, valid until ${expiry}.`,
          'coupon'
        );
      }
      return jsonResponse(201, { coupon: mapCoupon(created[0]) });
    }

    if (route === '/admin/coupons/bulk-issue' && method === 'POST') {
      const ids = Array.isArray(body.customerIds)
        ? Array.from(new Set(body.customerIds.map((id) => String(id).trim()).filter(Boolean))).slice(0, 500)
        : [];
      if (ids.length === 0) {
        return jsonResponse(400, { error: 'Select at least one customer.' });
      }
      const today = todayISO(0);
      const expiry =
        body.expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(String(body.expiryDate).trim())
          ? String(body.expiryDate).trim()
          : todayISO(14);
      const [custRows, openRows] = await Promise.all([
        sbRequest('customers?order=created_at.desc'),
        body.skipIfActive
          ? sbRequest(`coupons?select=customer_id&redeemed=eq.false&expiry_date=gte.${today}`)
          : Promise.resolve([]),
      ]);
      const custMap = new Map(custRows.map((c) => [c.id, c]));
      const activeSet = new Set(openRows.map((r) => r.customer_id));
      const toInsert = [];
      let skippedCount = 0;
      const usedCodes = new Set();

      for (const id of ids) {
        const cust = custMap.get(id);
        if (!cust || (body.skipIfActive && activeSet.has(cust.id))) {
          skippedCount += 1;
          continue;
        }
        const reward = body.rewardId === 'random' || !body.rewardId ? pickWeightedReward() : getRewardById(body.rewardId);
        let code = '';
        do {
          code = `PARI-${crypto.randomInt(100000, 999999)}`;
        } while (usedCodes.has(code));
        usedCodes.add(code);
        toInsert.push({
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
          campaign_id: String(body.campaignId || 'CMP-FESTIVE'),
        });
      }

      if (toInsert.length === 0) {
        return jsonResponse(201, { issued: [], skippedCount });
      }
      const created = await insertCouponSafe(toInsert);
      await sbRequest('notifications', {
        method: 'POST',
        body: created.map((c) => ({
          id: `NTF-${Date.now()}-${crypto.randomInt(100, 999)}`,
          customer_id: c.customer_id,
          title: 'New Coupon Received',
          message: `You received a new coupon ${c.code} (${c.short_label}), valid until ${expiry}.`,
          category: 'coupon',
          is_read: false,
        })),
      }).catch(() => undefined);
      return jsonResponse(201, { issued: created.map(mapCoupon), skippedCount });
    }

    if (route === '/admin/purchases' && method === 'POST') {
      const cleanPhone = String(body.customerPhone || '').replace(/\D/g, '');
      const amount = Number(body.amount);
      if (!/^[6-9]\d{9}$/.test(cleanPhone) || Number.isNaN(amount) || amount <= 0) {
        return jsonResponse(400, { error: 'Valid 10-digit phone and bill amount required.' });
      }
      const existing = await sbRequest(`customers?phone=eq.${encodeURIComponent(cleanPhone)}&limit=1`);
      let cust = existing[0];
      if (!cust) {
        const newCustomerId = await generateCustomerId();
        const createdCust = await insertCustomerSafe({
          id: newCustomerId,
          name: String(body.customerName || 'Walk-in Customer').trim(),
          phone: cleanPhone,
          whatsapp_opt_in: true,
          segment: 'New',
        });
        cust = createdCust[0];
      }

      let appliedCode = null;
      let discountApplied = 0;
      if (body.couponCode && String(body.couponCode).trim()) {
        const norm = String(body.couponCode).trim().toUpperCase();
        const cRows = await sbRequest(`coupons?code=eq.${encodeURIComponent(norm)}&limit=1`);
        const cp = cRows[0];
        if (!cp) return jsonResponse(400, { error: `Coupon ${norm} not found.` });
        if (cp.redeemed) return jsonResponse(400, { error: `Coupon ${norm} already redeemed.` });
        if (amount < cp.min_spend) return jsonResponse(400, { error: `Minimum bill is ₹${cp.min_spend}.` });
        await patchCouponSafe(`coupons?code=eq.${encodeURIComponent(norm)}&redeemed=eq.false`, {
          scratched: true,
          redeemed: true,
          status: 'Used',
          redeemed_at: new Date().toISOString(),
          redeemed_by: String(body.staffName || session.actor),
          bill_amount: amount,
        });
        appliedCode = cp.code;
        if (cp.reward_id === 'off50') discountApplied = 50;
        else if (cp.reward_id === 'off100' || cp.reward_id === 'next_coupon') discountApplied = 100;
        else if (cp.reward_id === 'off150') discountApplied = 150;
        else if (cp.reward_id === 'pct5') discountApplied = Math.min(Math.round(amount * 0.05), 200);
        else if (cp.reward_id === 'pct10') discountApplied = Math.min(Math.round(amount * 0.1), 350);
      }

      const netPaid = Math.max(0, amount - discountApplied);
      const visits = Number(cust.visit_count || 0) + 1;
      const spent = Number(cust.total_spent || 0) + netPaid;
      await sbRequest(`customers?id=eq.${encodeURIComponent(cust.id)}`, {
        method: 'PATCH',
        body: { visit_count: visits, total_spent: spent, segment: computeSegment(visits, spent) },
      });

      const purchaseId = `PUR-${Date.now().toString().slice(-6)}`;
      const invoiceNumber = body.invoiceNumber ? String(body.invoiceNumber).trim() : `INV-${purchaseId.replace('PUR-', '')}`;
      const rewardsEarned = body.rewardsEarned
        ? String(body.rewardsEarned).trim()
        : discountApplied > 0
          ? `₹${discountApplied} Coupon Savings`
          : 'Prime Loyalty Visit';

      const pur = await insertPurchaseSafe({
        id: purchaseId,
        customer_id: cust.id,
        customer_name: cust.name,
        customer_phone: cust.phone,
        invoice_number: invoiceNumber,
        purchase_amount: amount,
        amount: netPaid,
        final_amount: netPaid,
        items_summary: String(body.itemsSummary || 'Store Purchase'),
        coupon_code: appliedCode,
        discount_applied: discountApplied,
        discount_amount: discountApplied,
        rewards_earned: rewardsEarned,
        recorded_by: String(body.staffName || session.actor),
      });
      await pushNotification(
        cust.id,
        'Purchase Recorded',
        `Invoice ${invoiceNumber}: ₹${netPaid} recorded for ${String(body.itemsSummary || 'Store Purchase')}.`,
        'purchase'
      );
      return jsonResponse(201, { purchase: mapPurchase(pur[0]) });
    }

    if (route === '/admin/campaigns' && method === 'POST') {
      if (!body.name?.trim()) return jsonResponse(400, { error: 'Campaign name is required.' });
      const reward = getRewardById(body.defaultRewardId || 'off100');
      const days = Math.max(1, Math.min(90, Number(body.expiryDays) || 14));
      const created = await insertCampaignSafe({
        id: `CMP-${Date.now().toString().slice(-5)}`,
        name: String(body.name).trim(),
        title: body.title ? String(body.title).trim() : String(body.name).trim(),
        description: body.description ? String(body.description).trim() : reward.note,
        category: body.category || 'Festival',
        channel: body.channel || 'WhatsApp',
        default_reward_id: reward.id,
        discount_type: reward.discountType || 'flat',
        discount_value: reward.discountValue ?? 100,
        minimum_purchase: reward.minSpend,
        maximum_discount: reward.maxDiscount ?? 150,
        start_date: todayISO(0),
        expiry_date: todayISO(days),
        expiry_days: days,
        active: true,
        status: 'Active',
        allow_duplicate_claim: Boolean(body.allowDuplicateClaim),
        target_segment: body.targetSegment || 'ALL',
      });
      return jsonResponse(201, { campaign: mapCampaign(created[0]) });
    }

    if (route.startsWith('/admin/campaigns/') && route.endsWith('/toggle') && method === 'PATCH') {
      const id = decodeURIComponent(route.replace('/admin/campaigns/', '').replace('/toggle', '')).trim();
      const rows = await sbRequest(`campaigns?id=eq.${encodeURIComponent(id)}&limit=1`);
      if (!rows[0]) return jsonResponse(404, { error: 'Campaign not found.' });
      const nextActive = !rows[0].active;
      const updated = await patchCampaignSafe(`campaigns?id=eq.${encodeURIComponent(id)}`, {
        active: nextActive,
        status: nextActive ? 'Active' : 'Paused',
      });
      return jsonResponse(200, { campaign: mapCampaign(updated[0]) });
    }

    if (route === '/admin/settings' && method === 'PATCH') {
      const patch = {};
      if (body.shopName) patch.shop_name = String(body.shopName).trim();
      if (body.shopTagline !== undefined) patch.shop_tagline = String(body.shopTagline).trim();
      if (body.whatsappShopNumber !== undefined) {
        const wa = String(body.whatsappShopNumber).replace(/\D/g, '');
        if (wa) patch.whatsapp_shop_number = wa;
      }
      if (body.contactNumber !== undefined) patch.contact_number = String(body.contactNumber).trim();
      if (body.businessEmail !== undefined) {
        const em = String(body.businessEmail).trim();
        if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
          return jsonResponse(400, { error: 'Please enter a valid business email address.' });
        }
        patch.business_email = em;
      }
      if (body.storeAddress !== undefined) patch.store_address = String(body.storeAddress).trim();
      if (body.openingHours !== undefined) patch.opening_hours = String(body.openingHours).trim();
      if (body.footerLogoUrl !== undefined) {
        const rawLogo = String(body.footerLogoUrl).trim();
        const safeLogo = sanitizePublicUrl(rawLogo, true);
        if (rawLogo && !safeLogo) {
          return jsonResponse(400, { error: 'Footer logo URL must use https://, http://, or relative / path.' });
        }
        patch.footer_logo_url = safeLogo;
      }
      if (body.footerDescription !== undefined) patch.footer_description = String(body.footerDescription).trim();
      if (body.facebookUrl !== undefined) {
        const rawUrl = String(body.facebookUrl).trim();
        const safeUrl = sanitizePublicUrl(rawUrl);
        if (rawUrl && !safeUrl) return jsonResponse(400, { error: 'Invalid Facebook URL.' });
        patch.facebook_url = safeUrl;
      }
      if (body.instagramUrl !== undefined) {
        const rawUrl = String(body.instagramUrl).trim();
        const safeUrl = sanitizePublicUrl(rawUrl);
        if (rawUrl && !safeUrl) return jsonResponse(400, { error: 'Invalid Instagram URL.' });
        patch.instagram_url = safeUrl;
      }
      if (body.youtubeUrl !== undefined) {
        const rawUrl = String(body.youtubeUrl).trim();
        const safeUrl = sanitizePublicUrl(rawUrl);
        if (rawUrl && !safeUrl) return jsonResponse(400, { error: 'Invalid YouTube URL.' });
        patch.youtube_url = safeUrl;
      }
      if (body.footerStyle && ['wine', 'charcoal', 'plum'].includes(String(body.footerStyle))) {
        patch.footer_style = String(body.footerStyle);
      }
      if (body.footerPromoText !== undefined) patch.footer_promo_text = String(body.footerPromoText).trim();
      if (body.defaultExpiryDays) patch.default_expiry_days = Number(body.defaultExpiryDays);
      const updated = await sbRequest('store_settings?id=eq.1', {
        method: 'PATCH',
        prefer: 'return=representation',
        body: patch,
      });
      return jsonResponse(200, { settings: mapSettings(updated[0]) });
    }

    if (route === '/admin/settings/cashier-password' && method === 'POST') {
      const pwd = String(body.password || '');
      if (pwd.trim().length < 6) {
        return jsonResponse(400, { error: 'Cashier passcode must be at least 6 characters.' });
      }
      const newHash = hashPassword(pwd);
      await sbRequest('store_settings?id=eq.1', {
        method: 'PATCH',
        body: { cashier_password_hash: newHash },
      });
      await sbRequest('staff_roles?user_key=eq.cashier', {
        method: 'PATCH',
        body: { passcode_hash: newHash, active: true, updated_at: new Date().toISOString() },
      }).catch(() => undefined);
      return jsonResponse(200, { ok: true, message: 'Cashier counter passcode updated successfully.' });
    }

    if (route.startsWith('/admin/coupons/') && method === 'PATCH') {
      const code = decodeURIComponent(route.replace('/admin/coupons/', '')).trim().toUpperCase();
      if (!code || code.includes('/')) {
        return jsonResponse(400, { error: 'Invalid coupon code.' });
      }
      const rows = await sbRequest(`coupons?code=eq.${encodeURIComponent(code)}&limit=1`);
      if (!rows[0]) {
        return jsonResponse(404, { error: 'Coupon not found.' });
      }
      const patch = {};
      if (body.expiryDate && String(body.expiryDate).trim()) {
        patch.expiry_date = String(body.expiryDate).trim();
      }
      if (body.customerName && String(body.customerName).trim()) {
        patch.customer_name = String(body.customerName).trim();
      }
      if (body.rewardId && !rows[0].scratched && !rows[0].redeemed) {
        const reward = getRewardById(String(body.rewardId));
        patch.reward_id = reward.id;
        patch.reward_title = reward.title;
        patch.title = reward.title;
        patch.short_label = reward.shortLabel;
        patch.min_spend = reward.minSpend;
        patch.minimum_purchase = reward.minSpend;
      }
      const updated = await patchCouponSafe(`coupons?code=eq.${encodeURIComponent(code)}`, patch);
      await appendAudit(session.actor, 'COUPON_UPDATED', code, 'Updated coupon record');
      return jsonResponse(200, { coupon: mapCoupon(updated[0] || rows[0]) });
    }

    if (route === '/admin/gas/sync' && method === 'POST') {
      const gasUrl = (process.env.GAS_WEB_APP_URL || '').trim();
      if (!gasUrl) {
        return jsonResponse(200, { synced: false, reason: 'GAS_WEB_APP_URL is not configured.' });
      }
      const [customerRows, couponRows, purchaseRows, campaignRows, settingsRows] = await Promise.all([
        sbRequestSafe('customers?order=created_at.desc', []),
        sbRequestSafe('coupons?order=created_at.desc', []),
        sbRequestSafe('purchases?order=created_at.desc', []),
        sbRequestSafe('campaigns?order=created_at.desc', []),
        sbRequestSafe('store_settings?id=eq.1&limit=1', []),
      ]);
      const gasRes = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'full_sync',
          secret: (process.env.GAS_SHARED_SECRET || '').trim(),
          payload: {
            customers: customerRows.map(mapCustomer),
            coupons: couponRows.map(mapCoupon),
            purchases: purchaseRows.map(mapPurchase),
            campaigns: campaignRows.map(mapCampaign),
            settings: mapSettings(settingsRows[0]),
          },
        }),
      });
      if (!gasRes.ok) {
        return jsonResponse(502, { synced: false, reason: `Sheets sync failed (${gasRes.status}).` });
      }
      return jsonResponse(200, { synced: true });
    }

    return jsonResponse(404, { error: 'Route not found.' });
  } catch (err) {
    return jsonResponse(500, { error: err instanceof Error ? err.message : 'Server error' });
  }
}
