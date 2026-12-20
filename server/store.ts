import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminDashboardData,
  AdminKPIs,
  AuditLog,
  Campaign,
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
  RewardTier,
  ScratchCard,
  ScratchRedemption,
  ScratchVerifyResult,
  StaffRole,
  StoreSettings,
} from '../src/types.ts';
import { findRotatingOfferByCode } from '../src/data/rotatingOffers.ts';

export const REWARD_TIERS: RewardTier[] = [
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
    weight: 12,
    note: 'Boutique savings on designer lehengas and occasion wear',
    noteHi: 'डिज़ाइनर लहंगे और ऑकेज़न वियर पर विशेष बचत',
  },
  {
    id: 'pct5',
    shortLabel: '5% OFF',
    shortLabelHi: '5% की छूट',
    title: '5% OFF on shopping above ₹799',
    titleHi: '₹799 से अधिक की खरीदारी पर 5% छूट',
    minSpend: 799,
    maxDiscount: 200,
    discountType: 'percent',
    discountValue: 5,
    weight: 12,
    note: 'Save 5% (up to ₹200) on boutique ethnic collections',
    noteHi: 'एथनिक कलेक्शन पर 5% (₹200 तक) की बचत',
  },
  {
    id: 'pct10',
    shortLabel: '10% OFF',
    shortLabelHi: '10% की छूट',
    title: '10% OFF on shopping above ₹1299',
    titleHi: '₹1299 से अधिक की खरीदारी पर 10% छूट',
    minSpend: 1299,
    maxDiscount: 350,
    discountType: 'percent',
    discountValue: 10,
    weight: 8,
    note: 'Save 10% (up to ₹350) on silk sarees & festive sets',
    noteHi: 'सिल्क साड़ी और फेस्टिव सेट पर 10% (₹350 तक) की छूट',
  },
  {
    id: 'special_gift',
    shortLabel: 'Special Gift',
    shortLabelHi: 'स्पेशल गिफ्ट',
    title: 'Special Gift on shopping above ₹999',
    titleHi: '₹999 से अधिक की खरीदारी पर स्पेशल गिफ्ट',
    minSpend: 999,
    maxDiscount: 250,
    discountType: 'gift',
    discountValue: 250,
    weight: 8,
    note: 'Complimentary handcrafted potli or festive bangle set at checkout',
    noteHi: 'काउंटर पर मुफ्त हैंडक्राफ्टेड पोटली या बैंगल सेट',
  },
  {
    id: 'next_coupon',
    shortLabel: 'Next Purchase Discount',
    shortLabelHi: 'अगली खरीदारी छूट',
    title: 'Next Purchase Discount Coupon',
    titleHi: 'अगली खरीदारी के लिए डिस्काउंट कूपन',
    minSpend: 799,
    maxDiscount: 100,
    discountType: 'next_discount',
    discountValue: 100,
    weight: 8,
    note: 'Enjoy ₹100 OFF on your next boutique visit above ₹799',
    noteHi: '₹799 से अधिक की अगली विज़िट पर ₹100 की छूट पाएं',
  },
];

interface CustomerAuthRecord {
  customerId: string;
  email: string;
  passwordHash: string;
}

interface CrmDatabase {
  adminPasswordHash: string | null;
  superAdminPasswordHash?: string | null;
  cashierPasswordHash?: string | null;
  settings: StoreSettings;
  customerSequences?: Record<string, number>;
  scratchCardSequences?: Record<string, number>;
  customers: Customer[];
  customerAuths?: CustomerAuthRecord[];
  coupons: Coupon[];
  scratchCards?: ScratchCard[];
  scratchRedemptions?: ScratchRedemption[];
  purchases: Purchase[];
  campaigns: Campaign[];
  notifications?: CustomerNotification[];
  newsletterSubscribers?: NewsletterSubscription[];
  auditLogs: AuditLog[];
}

export function generateQrToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}

export function maskPhone(phone: string): string {
  const clean = (phone || '').trim();
  if (clean.length < 4) return '******';
  return '*'.repeat(Math.max(clean.length - 4, 2)) + clean.slice(-4);
}

export function sanitizePublicUrl(value: string | undefined, allowRelative = false): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';
  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'pari-crm-db.json');

// Session HMAC signing secret: env override or ephemeral process CSPRNG fallback
const SESSION_SIGNING_KEY = process.env.SESSION_SECRET?.trim()
  ? Buffer.from(process.env.SESSION_SECRET.trim(), 'utf8')
  : crypto.randomBytes(32);

export function getKolkataParts(date = new Date()): {
  year: string;
  month: string;
  day: string;
  yearMonth: string;
  isoDate: string;
  compactStamp: string;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value || String(date.getFullYear());
  const month = parts.find((p) => p.type === 'month')?.value || String(date.getMonth() + 1).padStart(2, '0');
  const day = parts.find((p) => p.type === 'day')?.value || String(date.getDate()).padStart(2, '0');
  const rawHour = parts.find((p) => p.type === 'hour')?.value || '00';
  const hour = rawHour === '24' ? '00' : rawHour;
  const minute = parts.find((p) => p.type === 'minute')?.value || '00';
  const second = parts.find((p) => p.type === 'second')?.value || '00';
  return {
    year,
    month,
    day,
    yearMonth: `${year}${month}`,
    isoDate: `${year}-${month}-${day}`,
    compactStamp: `${year}${month}${day}-${hour}${minute}${second}`,
  };
}

export function todayISO(offsetDays = 0): string {
  const shifted = new Date(Date.now() + offsetDays * 86400_000);
  return getKolkataParts(shifted).isoDate;
}

function isoHoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

export function getRewardById(id: RewardId): RewardTier {
  return REWARD_TIERS.find((r) => r.id === id) || REWARD_TIERS[1];
}

export function pickWeightedReward(): RewardTier {
  const total = REWARD_TIERS.reduce((acc, r) => acc + r.weight, 0);
  let roll = crypto.randomInt(0, total);
  for (const tier of REWARD_TIERS) {
    if (roll < tier.weight) return tier;
    roll -= tier.weight;
  }
  return REWARD_TIERS[0];
}

function createInitialDatabase(): CrmDatabase {
  const shopWhatsApp = (process.env.WHATSAPP_SHOP_NUMBER || '918574171107').replace(/\D/g, '') || '918574171107';
  const ym = getKolkataParts().yearMonth;

  const customers: Customer[] = [
    {
      id: `PARI-${ym}-000001`,
      name: 'Ananya Sharma',
      phone: '9820112233',
      city: 'Jaipur',
      birthday: '1994-03-18',
      favoriteCategory: 'Silk Sarees',
      whatsappOptIn: true,
      segment: 'VIP',
      totalSpent: 6450,
      visitCount: 3,
      lastVisitAt: isoHoursAgo(26),
      createdAt: isoHoursAgo(720),
    },
    {
      id: 'PC-1002',
      name: 'Meera Nair',
      phone: '9811223344',
      city: 'Delhi',
      birthday: '1997-08-05',
      favoriteCategory: 'Festive Kurtis',
      whatsappOptIn: true,
      segment: 'Repeat',
      totalSpent: 2890,
      visitCount: 2,
      lastVisitAt: isoHoursAgo(48),
      createdAt: isoHoursAgo(480),
    },
    {
      id: 'PC-1003',
      name: 'Riya Kapoor',
      phone: '9765432109',
      city: 'Lucknow',
      birthday: '1999-11-22',
      favoriteCategory: 'Lehengas',
      whatsappOptIn: true,
      segment: 'New',
      totalSpent: 1299,
      visitCount: 1,
      lastVisitAt: isoHoursAgo(12),
      createdAt: isoHoursAgo(72),
    },
    {
      id: 'PC-1004',
      name: 'Kavita Joshi',
      phone: '9898765432',
      city: 'Pune',
      birthday: '1991-06-14',
      favoriteCategory: 'Designer Dupattas',
      whatsappOptIn: false,
      segment: 'Repeat',
      totalSpent: 3420,
      visitCount: 2,
      lastVisitAt: isoHoursAgo(96),
      createdAt: isoHoursAgo(600),
    },
  ];

  const coupons: Coupon[] = [
    {
      code: 'PARI-502481',
      customerId: 'PC-1001',
      customerName: 'Ananya Sharma',
      customerPhone: '9820112233',
      rewardId: 'off150',
      rewardTitle: '₹150 OFF on shopping above ₹1499',
      shortLabel: '₹150 OFF',
      minSpend: 1499,
      issuedAt: todayISO(-1),
      expiryDate: todayISO(14),
      scratched: false,
      scratchedAt: null,
      redeemed: false,
      redeemedAt: null,
      redeemedBy: null,
      billAmount: null,
      campaignId: 'CMP-FESTIVE',
    },
    {
      code: 'PARI-819304',
      customerId: 'PC-1002',
      customerName: 'Meera Nair',
      customerPhone: '9811223344',
      rewardId: 'special_gift',
      rewardTitle: 'Special Gift on shopping above ₹999',
      shortLabel: 'Special Gift',
      minSpend: 999,
      issuedAt: todayISO(-2),
      expiryDate: todayISO(12),
      scratched: true,
      scratchedAt: isoHoursAgo(36),
      redeemed: false,
      redeemedAt: null,
      redeemedBy: null,
      billAmount: null,
      campaignId: 'CMP-QR-CLUB',
    },
    {
      code: 'PARI-660118',
      customerId: 'PC-1003',
      customerName: 'Riya Kapoor',
      customerPhone: '9765432109',
      rewardId: 'off100',
      rewardTitle: '₹100 OFF on shopping above ₹999',
      shortLabel: '₹100 OFF',
      minSpend: 999,
      issuedAt: todayISO(-3),
      expiryDate: todayISO(10),
      scratched: true,
      scratchedAt: isoHoursAgo(20),
      redeemed: true,
      redeemedAt: isoHoursAgo(12),
      redeemedBy: 'Aarti (Billing Desk)',
      billAmount: 1399,
      campaignId: 'CMP-QR-CLUB',
    },
    {
      code: 'PARI-291045',
      customerId: 'PC-1004',
      customerName: 'Kavita Joshi',
      customerPhone: '9898765432',
      rewardId: 'off50',
      rewardTitle: '₹50 OFF on shopping above ₹499',
      shortLabel: '₹50 OFF',
      minSpend: 499,
      issuedAt: todayISO(-4),
      expiryDate: todayISO(9),
      scratched: true,
      scratchedAt: isoHoursAgo(98),
      redeemed: true,
      redeemedAt: isoHoursAgo(96),
      redeemedBy: 'Sonal (Store Manager)',
      billAmount: 1680,
      campaignId: 'CMP-FESTIVE',
    },
  ];

  const purchases: Purchase[] = [
    {
      id: 'PUR-901',
      customerId: 'PC-1003',
      customerName: 'Riya Kapoor',
      customerPhone: '9765432109',
      amount: 1299,
      itemsSummary: 'Marigold Embroidered Kurti Set',
      couponCode: 'PARI-660118',
      discountApplied: 100,
      recordedBy: 'Aarti (Billing Desk)',
      createdAt: isoHoursAgo(12),
    },
    {
      id: 'PUR-900',
      customerId: 'PC-1001',
      customerName: 'Ananya Sharma',
      customerPhone: '9820112233',
      amount: 4250,
      itemsSummary: 'Rose Banarasi Silk Saree + Potli',
      couponCode: null,
      discountApplied: 0,
      recordedBy: 'Sonal (Store Manager)',
      createdAt: isoHoursAgo(26),
    },
    {
      id: 'PUR-899',
      customerId: 'PC-1004',
      customerName: 'Kavita Joshi',
      customerPhone: '9898765432',
      amount: 1630,
      itemsSummary: 'Chanderi Dupatta & Bangle Pair',
      couponCode: 'PARI-291045',
      discountApplied: 50,
      recordedBy: 'Sonal (Store Manager)',
      createdAt: isoHoursAgo(96),
    },
  ];

  const campaigns: Campaign[] = [
    {
      id: 'CMP-QR-CLUB',
      name: 'In-Store Counter Prime Membership',
      title: 'Festive Silk & Ethnic Welcome Offer',
      description: 'Flat ₹100 OFF on silk sarees, festive sets, and ethnic wear above ₹999.',
      category: 'Festival',
      channel: 'QR Counter',
      defaultRewardId: 'off100',
      discountType: 'flat',
      discountValue: 100,
      minimumPurchase: 999,
      maximumDiscount: 100,
      terms: 'Valid once per member at Pari Collection offline boutique counter.',
      startDate: todayISO(-7),
      expiryDate: todayISO(21),
      expiryDays: 14,
      active: true,
      status: 'Active',
      allowDuplicateClaim: false,
      targetSegment: 'ALL',
      issuedCount: 2,
      redeemedCount: 1,
      createdAt: isoHoursAgo(720),
    },
    {
      id: 'CMP-FESTIVE',
      name: 'Festive Silk & Kurti WhatsApp Drop',
      title: 'Exclusive Designer Lehenga & Saree Drop',
      description: 'Enjoy ₹150 OFF on designer ethnic & bridal collections above ₹1,499.',
      category: 'Exclusive',
      channel: 'WhatsApp',
      defaultRewardId: 'off150',
      discountType: 'flat',
      discountValue: 150,
      minimumPurchase: 1499,
      maximumDiscount: 150,
      terms: 'Valid at Pari Collection offline boutique only. Cannot be clubbed with clearance.',
      startDate: todayISO(-3),
      expiryDate: todayISO(15),
      expiryDays: 15,
      active: true,
      status: 'Active',
      allowDuplicateClaim: false,
      targetSegment: 'ALL',
      issuedCount: 2,
      redeemedCount: 1,
      createdAt: isoHoursAgo(360),
    },
    {
      id: 'CMP-BIRTHDAY',
      name: 'Birthday Boutique Celebration',
      title: 'Birthday Special — 10% OFF Your Outfit',
      description: 'Celebrate your birthday month with 10% instant savings (up to ₹350) above ₹1,299.',
      category: 'Birthday',
      channel: 'In-Store',
      defaultRewardId: 'pct10',
      discountType: 'percent',
      discountValue: 10,
      minimumPurchase: 1299,
      maximumDiscount: 350,
      terms: 'Valid for registered Prime members during birthday celebrations.',
      startDate: todayISO(-1),
      expiryDate: todayISO(30),
      expiryDays: 30,
      active: true,
      status: 'Active',
      allowDuplicateClaim: false,
      targetSegment: 'ALL',
      issuedCount: 0,
      redeemedCount: 0,
      createdAt: isoHoursAgo(120),
    },
    {
      id: 'CMP-VIP-PRIVILEGE',
      name: 'Special VIP Boutique Privilege',
      title: 'VIP Exclusive — Special Complimentary Gift',
      description: 'Complimentary handcrafted festive potli or bangle set on purchases above ₹999.',
      category: 'VIP',
      channel: 'In-Store',
      defaultRewardId: 'special_gift',
      discountType: 'gift',
      discountValue: 250,
      minimumPurchase: 999,
      maximumDiscount: 250,
      terms: 'Exclusive to Prime & VIP boutique members on offline purchases above ₹999.',
      startDate: todayISO(0),
      expiryDate: todayISO(21),
      expiryDays: 21,
      active: true,
      status: 'Active',
      allowDuplicateClaim: false,
      targetSegment: 'ALL',
      issuedCount: 0,
      redeemedCount: 0,
      createdAt: isoHoursAgo(72),
    },
    {
      id: 'CMP-LIMITED-WEEKEND',
      name: 'Limited-Time Weekend 5% Offer',
      title: 'Limited-Time 5% Boutique Savings',
      description: 'Weekend flash 5% discount (up to ₹200) on daily kurtis & chanderi dupattas above ₹799.',
      category: 'Limited-Time',
      channel: 'QR Counter',
      defaultRewardId: 'pct5',
      discountType: 'percent',
      discountValue: 5,
      minimumPurchase: 799,
      maximumDiscount: 200,
      terms: 'Limited-time weekend boutique coupon. Single-use only.',
      startDate: todayISO(0),
      expiryDate: todayISO(7),
      expiryDays: 7,
      active: true,
      status: 'Active',
      allowDuplicateClaim: false,
      targetSegment: 'ALL',
      issuedCount: 0,
      redeemedCount: 0,
      createdAt: isoHoursAgo(24),
    },
  ];

  const scratchCards: ScratchCard[] = [
    {
      id: `PARISC-${ym}-000001`,
      customerId: `PARI-${ym}-000001`,
      customerName: 'Ananya Sharma',
      scratchCardCode: `PARISC-${ym}-000001`,
      qrToken: generateQrToken(),
      rewardId: 'pct10',
      rewardType: 'percent',
      rewardValue: '10% OFF',
      rewardTitle: '10% OFF on shopping above ₹1299',
      minPurchase: 1299,
      maxDiscount: 350,
      status: 'Available',
      issueDate: todayISO(0),
      expiryDate: todayISO(14),
      issuedAt: isoHoursAgo(6),
      scratchedAt: null,
      redeemedAt: null,
      redeemedBy: null,
      redemptionTransactionId: null,
      campaignId: 'CMP-FESTIVE',
    },
  ];

  const notifications: CustomerNotification[] = [
    {
      id: 'NTF-1001',
      customerId: `PARI-${ym}-000001`,
      title: 'New Scratch Card Available',
      message: `A new Prime Membership scratch card (PARISC-${ym}-000001) is waiting in your account!`,
      category: 'scratch_card',
      isRead: false,
      createdAt: isoHoursAgo(6),
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: 'LOG-1',
      actor: 'Aarti (Billing Desk)',
      action: 'COUPON_REDEEMED',
      target: 'PARI-660118',
      details: 'Verified ₹100 OFF on ₹1,399 bill for Riya Kapoor',
      createdAt: isoHoursAgo(12),
    },
    {
      id: 'LOG-2',
      actor: 'System',
      action: 'CAMPAIGN_SEEDED',
      target: 'CMP-QR-CLUB',
      details: 'Initialized Pari Collection store CRM registry',
      createdAt: isoHoursAgo(720),
    },
  ];

  return {
    adminPasswordHash: null,
    superAdminPasswordHash: null,
    cashierPasswordHash: null,
    settings: {
      shopName: 'PARI COLLECTION',
      shopTagline: 'Your Style, Your Elegance.',
      whatsappShopNumber: shopWhatsApp,
      contactNumber: '',
      businessEmail: '',
      storeAddress: 'Pari Collection Shop, Lateef Market, Nai Bazar, Khairabad (261131), District Sitapur (UP) INDIA.',
      openingHours: '09 AM to 08 PM',
      footerLogoUrl: '',
      footerDescription:
        "Discover beautiful women's fashion at Pari Collection. Explore elegant collections, exciting promotional offers and exclusive customer rewards. Visit our store and make every occasion special.",
      facebookUrl: '',
      instagramUrl: '',
      youtubeUrl: '',
      footerStyle: 'wine',
      footerPromoText: 'Get exclusive offers, new arrivals and exciting rewards directly on WhatsApp.',
      defaultExpiryDays: 14,
      scratchThreshold: 40,
      gasConfigured: Boolean(process.env.GAS_WEB_APP_URL?.trim()),
      databaseMode: 'local-json',
    },
    customerSequences: { [ym]: 4 },
    scratchCardSequences: { [ym]: 1 },
    customers,
    customerAuths: [],
    coupons,
    scratchCards,
    scratchRedemptions: [],
    purchases,
    campaigns,
    notifications,
    newsletterSubscribers: [],
    auditLogs,
  };
}

export function generateNextCustomerIdLocal(db: CrmDatabase, date = new Date()): string {
  if (!db.customerSequences) db.customerSequences = {};
  const ym = getKolkataParts(date).yearMonth;
  let next = (db.customerSequences[ym] || 0) + 1;
  const existingIds = new Set(db.customers.map((c) => c.id));
  while (existingIds.has(`PARI-${ym}-${String(next).padStart(6, '0')}`)) {
    next += 1;
  }
  db.customerSequences[ym] = next;
  return `PARI-${ym}-${String(next).padStart(6, '0')}`;
}

export function generateNextScratchCardCodeLocal(db: CrmDatabase, date = new Date()): string {
  if (!db.scratchCardSequences) db.scratchCardSequences = {};
  const ym = getKolkataParts(date).yearMonth;
  let next = (db.scratchCardSequences[ym] || 0) + 1;
  const existingCodes = new Set((db.scratchCards || []).map((s) => s.scratchCardCode.toUpperCase()));
  while (existingCodes.has(`PARISC-${ym}-${String(next).padStart(6, '0')}`)) {
    next += 1;
  }
  db.scratchCardSequences[ym] = next;
  return `PARISC-${ym}-${String(next).padStart(6, '0')}`;
}

function migrateLegacyIdsIfNeeded(db: CrmDatabase): boolean {
  let dirty = false;
  if (!db.customerSequences) {
    db.customerSequences = {};
    dirty = true;
  }
  if (!db.scratchCardSequences) {
    db.scratchCardSequences = {};
    dirty = true;
  }
  if (!Array.isArray(db.scratchRedemptions)) {
    db.scratchRedemptions = [];
    dirty = true;
  }

  // Seed sequence floors from existing PARI-YYYYMM-NNNNNN IDs
  for (const c of db.customers) {
    const match = /^PARI-(\d{6})-(\d{6})$/.exec(c.id);
    if (match) {
      const seq = Number(match[2]);
      if ((db.customerSequences[match[1]] || 0) < seq) {
        db.customerSequences[match[1]] = seq;
        dirty = true;
      }
    }
  }
  for (const sc of db.scratchCards || []) {
    const match = /^PARISC-(\d{6})-(\d{6})$/.exec(sc.scratchCardCode);
    if (match) {
      const seq = Number(match[2]);
      if ((db.scratchCardSequences[match[1]] || 0) < seq) {
        db.scratchCardSequences[match[1]] = seq;
        dirty = true;
      }
    }
    if (!sc.issueDate) {
      sc.issueDate = sc.issuedAt ? sc.issuedAt.slice(0, 10) : todayISO(0);
      dirty = true;
    }
    if (!sc.qrToken) {
      sc.qrToken = generateQrToken();
      dirty = true;
    }
  }
  if (!Array.isArray(db.newsletterSubscribers)) {
    db.newsletterSubscribers = [];
    dirty = true;
  }
  if (db.settings.contactNumber === undefined) {
    db.settings.contactNumber = '';
    dirty = true;
  }
  if (db.settings.businessEmail === undefined) {
    db.settings.businessEmail = '';
    dirty = true;
  }
  if (db.settings.openingHours === undefined) {
    db.settings.openingHours = '09 AM to 08 PM';
    dirty = true;
  }
  if (db.settings.footerLogoUrl === undefined) {
    db.settings.footerLogoUrl = '';
    dirty = true;
  }
  if (db.settings.footerDescription === undefined) {
    db.settings.footerDescription =
      "Discover beautiful women's fashion at Pari Collection. Explore elegant collections, exciting promotional offers and exclusive customer rewards. Visit our store and make every occasion special.";
    dirty = true;
  }
  if (db.settings.facebookUrl === undefined) {
    db.settings.facebookUrl = '';
    dirty = true;
  }
  if (db.settings.instagramUrl === undefined) {
    db.settings.instagramUrl = '';
    dirty = true;
  }
  if (db.settings.youtubeUrl === undefined) {
    db.settings.youtubeUrl = '';
    dirty = true;
  }
  if (db.settings.footerStyle === undefined) {
    db.settings.footerStyle = 'wine';
    dirty = true;
  }
  if (db.settings.footerPromoText === undefined) {
    db.settings.footerPromoText =
      'Get exclusive offers, new arrivals and exciting rewards directly on WhatsApp.';
    dirty = true;
  }

  // Migrate legacy PC-xxxx customer IDs safely in chronological order
  const legacyCustomers = db.customers
    .filter((c) => !/^PARI-\d{6}-\d{6}$/.test(c.id))
    .sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));

  for (const cust of legacyCustomers) {
    const oldId = cust.id;
    const newId = generateNextCustomerIdLocal(db, new Date(cust.createdAt || Date.now()));
    cust.id = newId;
    for (const auth of db.customerAuths || []) {
      if (auth.customerId === oldId) auth.customerId = newId;
    }
    for (const cp of db.coupons) {
      if (cp.customerId === oldId) cp.customerId = newId;
    }
    for (const sc of db.scratchCards || []) {
      if (sc.customerId === oldId) sc.customerId = newId;
    }
    for (const p of db.purchases) {
      if (p.customerId === oldId) p.customerId = newId;
    }
    for (const n of db.notifications || []) {
      if (n.customerId === oldId) n.customerId = newId;
    }
    for (const r of db.scratchRedemptions) {
      if (r.customerId === oldId) r.customerId = newId;
    }
    dirty = true;
  }

  return dirty;
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readDatabase(): CrmDatabase {
  ensureDataDir();
  if (!fs.existsSync(DB_PATH)) {
    const seeded = createInitialDatabase();
    writeDatabase(seeded);
    return seeded;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as CrmDatabase;
    parsed.settings.gasConfigured = Boolean(process.env.GAS_WEB_APP_URL?.trim());
    parsed.settings.databaseMode = 'local-json';
    if (!Array.isArray(parsed.customerAuths)) parsed.customerAuths = [];
    if (!Array.isArray(parsed.scratchCards)) parsed.scratchCards = [];
    if (!Array.isArray(parsed.notifications)) parsed.notifications = [];
    if (migrateLegacyIdsIfNeeded(parsed)) {
      writeDatabase(parsed);
    }
    return parsed;
  } catch {
    const seeded = createInitialDatabase();
    writeDatabase(seeded);
    return seeded;
  }
}

export function writeDatabase(db: CrmDatabase): void {
  ensureDataDir();
  const tmpPath = path.resolve(DATA_DIR, `pari-crm-db.${process.pid}.${Date.now()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid database path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

/* --------------------------------------------------------------------------
   Admin Authentication (scrypt + HMAC-SHA256 Bearer Tokens)
   -------------------------------------------------------------------------- */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasswordHash(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isEnvPasswordConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
}

export function isCashierConfigured(db?: CrmDatabase): boolean {
  if (process.env.CASHIER_PASSWORD && process.env.CASHIER_PASSWORD.trim().length > 0) return true;
  const activeDb = db || readDatabase();
  return Boolean(activeDb.cashierPasswordHash);
}

export function isSetupRequired(db: CrmDatabase): boolean {
  return !isEnvPasswordConfigured() && !db.adminPasswordHash;
}

export function claimInitialAdminPassword(password: string): { token: string; actor: string; role: StaffRole } {
  const db = readDatabase();
  if (!isSetupRequired(db)) {
    throw new Error('Admin password is already configured.');
  }
  if (password.trim().length < 6) {
    throw new Error('Choose a password with at least 6 characters.');
  }
  db.adminPasswordHash = hashPassword(password);
  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor: 'Store Owner',
    action: 'ADMIN_PASSWORD_CLAIMED',
    target: 'Admin Auth',
    details: 'Initial admin passcode configured via first-run setup',
    createdAt: new Date().toISOString(),
  });
  writeDatabase(db);
  return { token: createSessionToken('Store Owner', 'admin'), actor: 'Store Owner', role: 'admin' };
}

export function authenticateAdminPassword(
  password: string,
  requestedRole: StaffRole = 'admin'
): { token: string; actor: string; role: StaffRole } | null {
  const db = readDatabase();
  if (requestedRole === 'cashier') {
    const envCashier = process.env.CASHIER_PASSWORD?.trim();
    if (envCashier && constantTimeEquals(password, envCashier)) {
      return { token: createSessionToken('Store Cashier', 'cashier'), actor: 'Store Cashier', role: 'cashier' };
    }
    if (db.cashierPasswordHash && verifyPasswordHash(password, db.cashierPasswordHash)) {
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
    if (db.superAdminPasswordHash) {
      return verifyPasswordHash(password, db.superAdminPasswordHash)
        ? { token: createSessionToken('Super Admin', 'super_admin'), actor: 'Super Admin', role: 'super_admin' }
        : null;
    }
    if (db.adminPasswordHash && verifyPasswordHash(password, db.adminPasswordHash)) {
      return { token: createSessionToken('Super Admin', 'super_admin'), actor: 'Super Admin', role: 'super_admin' };
    }
    return null;
  }

  const envPass = process.env.ADMIN_PASSWORD?.trim();
  if (envPass) {
    if (constantTimeEquals(password, envPass)) {
      return { token: createSessionToken('Store Admin', 'admin'), actor: 'Store Admin', role: 'admin' };
    }
    return null;
  }
  if (!db.adminPasswordHash) {
    return null;
  }
  if (verifyPasswordHash(password, db.adminPasswordHash)) {
    return { token: createSessionToken('Store Owner', 'admin'), actor: 'Store Owner', role: 'admin' };
  }
  return null;
}

export function adminSetCashierPasswordLocal(password: string, actor: string): void {
  if (password.trim().length < 6) {
    throw new Error('Cashier passcode must be at least 6 characters.');
  }
  const db = readDatabase();
  db.cashierPasswordHash = hashPassword(password);
  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor,
    action: 'CASHIER_PASSWORD_UPDATED',
    target: 'Cashier Auth',
    details: 'Updated store cashier counter passcode',
    createdAt: new Date().toISOString(),
  });
  writeDatabase(db);
}

export function createSessionToken(actor: string, role: StaffRole = 'admin'): string {
  const payload = {
    actor,
    role,
    iat: Date.now(),
    exp: Date.now() + 12 * 60 * 60 * 1000, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): { actor: string; role: StaffRole } | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      actor?: string;
      role?: StaffRole;
      exp?: number;
    };
    if (!parsed.exp || Date.now() > parsed.exp || !parsed.actor) {
      return null;
    }
    const role: StaffRole =
      parsed.role === 'cashier' ? 'cashier' : parsed.role === 'super_admin' ? 'super_admin' : 'admin';
    return { actor: parsed.actor, role };
  } catch {
    return null;
  }
}

export function createCustomerSessionToken(customerId: string): string {
  const payload = {
    role: 'customer',
    customerId,
    iat: Date.now(),
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyCustomerSessionToken(token: string | undefined): { customerId: string } | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      role?: string;
      customerId?: string;
      exp?: number;
    };
    if (parsed.role !== 'customer' || !parsed.exp || Date.now() > parsed.exp || !parsed.customerId) {
      return null;
    }
    return { customerId: parsed.customerId };
  } catch {
    return null;
  }
}

/* --------------------------------------------------------------------------
   Business Logic Helpers
   -------------------------------------------------------------------------- */
function generateUniqueCouponCode(db: CrmDatabase): string {
  const existing = new Set(db.coupons.map((c) => c.code));
  let code = '';
  do {
    code = `PARI-${crypto.randomInt(100000, 999999)}`;
  } while (existing.has(code));
  return code;
}

function computeSegment(visitCount: number, totalSpent: number): CustomerSegment {
  if (totalSpent >= 5000 || visitCount >= 3) return 'VIP';
  if (visitCount >= 2 || totalSpent >= 2000) return 'Repeat';
  return 'New';
}

export function getPublicConfig(): PublicConfig {
  const db = readDatabase();
  const today = todayISO(0);
  const activeOffers = db.campaigns.filter(
    (c) => c.active && (!c.expiryDate || c.expiryDate >= today)
  );
  const activeCampaign = activeOffers[0] || db.campaigns.find((c) => c.active);
  return {
    shopName: db.settings.shopName,
    shopTagline: db.settings.shopTagline,
    storeAddress: db.settings.storeAddress,
    whatsappShopNumber: db.settings.whatsappShopNumber,
    contactNumber: db.settings.contactNumber || '',
    businessEmail: db.settings.businessEmail || '',
    openingHours: db.settings.openingHours || '09 AM to 08 PM',
    footerLogoUrl: db.settings.footerLogoUrl || '',
    footerDescription:
      db.settings.footerDescription ||
      "Discover beautiful women's fashion at Pari Collection. Explore elegant collections, exciting promotional offers and exclusive customer rewards. Visit our store and make every occasion special.",
    facebookUrl: db.settings.facebookUrl || '',
    instagramUrl: db.settings.instagramUrl || '',
    youtubeUrl: db.settings.youtubeUrl || '',
    footerStyle: db.settings.footerStyle || 'wine',
    footerPromoText:
      db.settings.footerPromoText ||
      'Get exclusive offers, new arrivals and exciting rewards directly on WhatsApp.',
    rewardTiers: REWARD_TIERS,
    clubMemberCount: db.customers.length,
    activeCampaignName: activeCampaign ? activeCampaign.name : 'Lucky Shopping Scratch Card',
    activeOffers,
  };
}

export function registerClubCustomer(input: {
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
}): {
  customer: Customer;
  coupon: Coupon;
  isReturning: boolean;
  token: string;
  profile: CustomerProfile;
} {
  const db = readDatabase();
  const cleanName = input.name.trim();
  const cleanPhone = input.phone.replace(/\D/g, '');
  const cleanPassword = (input.password || '').trim();
  if (cleanName.length < 2) {
    throw new Error('Please enter your full name.');
  }
  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    throw new Error('Please enter a valid 10-digit Indian mobile number.');
  }
  if (cleanPassword.length > 0 && cleanPassword.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  let customer = db.customers.find((c) => c.phone === cleanPhone);
  let isReturning = false;

  if (customer) {
    if (customer.isBlocked) {
      throw new Error('This account has been deactivated. Contact store support.');
    }
    const existingAuth = (db.customerAuths || []).find((a) => a.customerId === customer!.id);
    if (existingAuth) {
      throw new Error('An account with this WhatsApp number already exists. Please sign in.');
    }
    isReturning = true;
    customer.name = cleanName;
    if (input.city?.trim()) customer.city = input.city.trim();
    if (input.birthday?.trim()) customer.birthday = input.birthday.trim();
    if (input.favoriteCategory?.trim()) customer.favoriteCategory = input.favoriteCategory.trim();
    customer.whatsappOptIn = Boolean(input.whatsappOptIn);
    customer.lastVisitAt = new Date().toISOString();
  } else {
    customer = {
      id: generateNextCustomerIdLocal(db),
      name: cleanName,
      phone: cleanPhone,
      city: input.city?.trim() || '',
      birthday: input.birthday?.trim() || '',
      favoriteCategory: input.favoriteCategory?.trim() || 'Ethnic & Festive Wear',
      whatsappOptIn: Boolean(input.whatsappOptIn),
      segment: 'New',
      totalSpent: 0,
      visitCount: 0,
      lastVisitAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    db.customers.unshift(customer);
  }

  // Save login password in local customerAuths if provided and no password exists yet
  if (cleanPassword) {
    if (!db.customerAuths) db.customerAuths = [];
    const existingAuth = db.customerAuths.find((a) => a.customerId === customer!.id);
    if (!existingAuth) {
      db.customerAuths.push({
        customerId: customer.id,
        email: customer.email || '',
        passwordHash: hashPassword(cleanPassword),
      });
    }
  }

  // Reuse an active unscratched/unredeemed coupon for this customer if one already exists
  // so reloading or re-submitting doesn't infinitely farm rewards.
  const today = todayISO(0);
  const existingOpenCoupon = db.coupons.find(
    (c) => c.customerId === customer!.id && !c.redeemed && c.expiryDate >= today
  );

  if (existingOpenCoupon) {
    writeDatabase(db);
    return {
      customer,
      coupon: existingOpenCoupon,
      isReturning,
      token: createCustomerSessionToken(customer.id),
      profile: toProfile(customer, customer.email || ''),
    };
  }

  // Pre-assign reward BEFORE issuing the card
  const reward = pickWeightedReward();
  const activeCampaign = db.campaigns.find((c) => c.active);
  const expiryDays = activeCampaign?.expiryDays || db.settings.defaultExpiryDays || 14;

  const newCoupon: Coupon = {
    code: generateUniqueCouponCode(db),
    customerId: customer.id,
    customerName: customer.name,
    customerPhone: customer.phone,
    rewardId: reward.id,
    rewardTitle: reward.title,
    shortLabel: reward.shortLabel,
    minSpend: reward.minSpend,
    issuedAt: todayISO(0),
    expiryDate: todayISO(expiryDays),
    scratched: false,
    scratchedAt: null,
    redeemed: false,
    redeemedAt: null,
    redeemedBy: null,
    billAmount: null,
    campaignId: activeCampaign?.id || 'CMP-QR-CLUB',
  };

  db.coupons.unshift(newCoupon);
  if (activeCampaign) {
    activeCampaign.issuedCount += 1;
  }
  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor: 'Prime Membership Signup',
    action: 'COUPON_ISSUED',
    target: newCoupon.code,
    details: `Pre-assigned ${reward.shortLabel} for ${customer.name} (${customer.phone})`,
    createdAt: new Date().toISOString(),
  });

  writeDatabase(db);
  return {
    customer,
    coupon: newCoupon,
    isReturning,
    token: createCustomerSessionToken(customer.id),
    profile: toProfile(customer, customer.email || ''),
  };
}

export function getPublicCardByCode(code: string): {
  coupon: Coupon;
  settings: StoreSettings;
} | null {
  const db = readDatabase();
  const normalized = code.trim().toUpperCase();
  const coupon = db.coupons.find((c) => c.code.toUpperCase() === normalized);
  if (!coupon) return null;
  const matchedSc = (db.scratchCards || []).find(
    (s) => s.scratchCardCode.toUpperCase() === normalized
  );
  return {
    coupon: matchedSc?.qrToken ? { ...coupon, qrToken: matchedSc.qrToken } : coupon,
    settings: db.settings,
  };
}

export function markCardScratched(code: string): Coupon {
  const db = readDatabase();
  const normalized = code.trim().toUpperCase();
  const coupon = db.coupons.find((c) => c.code.toUpperCase() === normalized);
  if (!coupon) {
    throw new Error('Coupon code not found.');
  }
  if (!coupon.scratched) {
    coupon.scratched = true;
    coupon.scratchedAt = new Date().toISOString();
    db.auditLogs.unshift({
      id: `LOG-${Date.now()}`,
      actor: coupon.customerName,
      action: 'CARD_SCRATCHED',
      target: coupon.code,
      details: `Customer revealed pre-assigned reward: ${coupon.shortLabel}`,
      createdAt: new Date().toISOString(),
    });
    writeDatabase(db);
  }
  return coupon;
}

export function computeKPIs(db: CrmDatabase): AdminKPIs {
  const totalCustomers = db.customers.length;
  const whatsappOptInCount = db.customers.filter((c) => c.whatsappOptIn).length;
  const repeatCustomers = db.customers.filter((c) => c.visitCount >= 2).length;
  const totalRevenue = db.purchases.reduce((sum, p) => sum + p.amount, 0);
  const avgOrderValue = db.purchases.length > 0 ? Math.round(totalRevenue / db.purchases.length) : 0;
  const couponsIssued = db.coupons.length;
  const couponsScratched = db.coupons.filter((c) => c.scratched).length;
  const couponsRedeemed = db.coupons.filter((c) => c.redeemed).length;
  const redemptionRate = couponsIssued > 0 ? Math.round((couponsRedeemed / couponsIssued) * 100) : 0;

  return {
    totalCustomers,
    whatsappOptInCount,
    repeatCustomers,
    totalRevenue,
    avgOrderValue,
    couponsIssued,
    couponsScratched,
    couponsRedeemed,
    redemptionRate,
  };
}

export function getAdminDashboardData(): AdminDashboardData {
  const db = readDatabase();
  const today = todayISO(0);
  const custMap = new Map(db.customers.map((c) => [c.id, c.name]));
  return {
    kpis: computeKPIs(db),
    customers: db.customers,
    coupons: db.coupons.map((cp) => enrichCoupon(cp, today)),
    scratchCards: (db.scratchCards || []).map((sc) => ({
      ...sc,
      customerName: sc.customerName || custMap.get(sc.customerId),
      issueDate: sc.issueDate || sc.issuedAt.slice(0, 10),
      status: sc.status === 'Available' && sc.expiryDate < today ? 'Expired' : sc.status,
    })),
    redemptions: (db.scratchRedemptions || []).map((r) => ({
      ...r,
      customerName: r.customerName || custMap.get(r.customerId),
    })),
    purchases: db.purchases.map((p) => ({
      ...p,
      invoiceNumber: p.invoiceNumber || p.id,
      purchaseAmount: p.purchaseAmount ?? p.amount + (p.discountApplied || 0),
      rewardsEarned: p.rewardsEarned || (p.discountApplied > 0 ? `₹${p.discountApplied} Saved` : 'Loyalty Visit'),
    })),
    campaigns: db.campaigns,
    notifications: (db.notifications || []).slice(0, 120),
    newsletterSubscribers: db.newsletterSubscribers || [],
    settings: db.settings,
    auditLogs: db.auditLogs.slice(0, 80),
  };
}

export function getStaffRedemptionsLocal(): { redemptions: ScratchRedemption[]; settings: StoreSettings } {
  const db = readDatabase();
  const custMap = new Map(db.customers.map((c) => [c.id, c.name]));
  return {
    redemptions: (db.scratchRedemptions || []).map((r) => ({
      ...r,
      customerName: r.customerName || custMap.get(r.customerId),
    })),
    settings: db.settings,
  };
}

function enrichCoupon(cp: Coupon, today: string): Coupon {
  const tier = getRewardById(cp.rewardId);
  const status = cp.redeemed ? 'Used' : cp.expiryDate < today ? 'Expired' : 'Active';
  return {
    ...cp,
    id: cp.id || cp.code,
    couponCode: cp.couponCode || cp.code,
    title: cp.title || cp.rewardTitle,
    discountType: cp.discountType || tier.discountType || 'flat',
    discountValue: cp.discountValue ?? tier.discountValue ?? 100,
    maximumDiscount: cp.maximumDiscount ?? tier.maxDiscount ?? cp.minSpend,
    status,
    terms:
      cp.terms ||
      `Valid at Pari Collection offline boutique on minimum purchase of ₹${cp.minSpend}. Single-use per bill.`,
  };
}

function pushLocalNotification(
  db: CrmDatabase,
  customerId: string,
  title: string,
  message: string,
  category: NotificationCategory
): void {
  if (!db.notifications) db.notifications = [];
  db.notifications.unshift({
    id: `NTF-${Date.now()}-${crypto.randomInt(100, 999)}`,
    customerId,
    title,
    message,
    category,
    isRead: false,
    createdAt: new Date().toISOString(),
  });
}

export function adminIssueCoupon(input: {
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
}): Coupon {
  const db = readDatabase();
  const reward = getRewardById(input.rewardId);
  const cleanPhone = (input.customerPhone || '').replace(/\D/g, '');
  let cleanName = input.customerName.trim() || 'Boutique Guest';

  let customerId = input.customerId?.trim() || 'GUEST';
  if (customerId !== 'GUEST') {
    const byId = db.customers.find((c) => c.id === customerId);
    if (byId) cleanName = byId.name;
  } else if (cleanPhone.length === 10) {
    let customer = db.customers.find((c) => c.phone === cleanPhone);
    if (!customer) {
      customer = {
        id: generateNextCustomerIdLocal(db),
        name: cleanName,
        phone: cleanPhone,
        city: '',
        birthday: '',
        favoriteCategory: 'Ethnic & Festive Wear',
        whatsappOptIn: true,
        segment: 'New',
        totalSpent: 0,
        visitCount: 0,
        lastVisitAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      db.customers.unshift(customer);
    }
    customerId = customer.id;
  }

  const expiry = input.expiryDate?.trim() || todayISO(db.settings.defaultExpiryDays || 14);
  const campaignId = input.campaignId || db.campaigns.find((c) => c.active)?.id || 'CMP-FESTIVE';
  const minSpend = typeof input.minSpend === 'number' && input.minSpend >= 0 ? input.minSpend : reward.minSpend;
  const maxDiscount =
    typeof input.maximumDiscount === 'number' && input.maximumDiscount >= 0
      ? input.maximumDiscount
      : reward.maxDiscount ?? 150;

  const coupon: Coupon = {
    code: generateUniqueCouponCode(db),
    couponCode: '',
    customerId,
    customerName: cleanName,
    customerPhone: cleanPhone,
    rewardId: reward.id,
    rewardTitle: input.title?.trim() || reward.title,
    title: input.title?.trim() || reward.title,
    shortLabel: reward.shortLabel,
    discountType: input.discountType || reward.discountType || 'flat',
    discountValue: input.discountValue ?? reward.discountValue ?? 100,
    minSpend,
    maximumDiscount: maxDiscount,
    issuedAt: todayISO(0),
    expiryDate: expiry,
    status: 'Active',
    terms:
      input.terms?.trim() ||
      `Valid at Pari Collection offline boutique on minimum purchase of ₹${minSpend}. Single-use per bill.`,
    scratched: false,
    scratchedAt: null,
    redeemed: false,
    redeemedAt: null,
    redeemedBy: null,
    billAmount: null,
    campaignId,
  };
  coupon.couponCode = coupon.code;

  db.coupons.unshift(coupon);
  const camp = db.campaigns.find((c) => c.id === campaignId);
  if (camp) camp.issuedCount += 1;

  if (customerId !== 'GUEST') {
    pushLocalNotification(
      db,
      customerId,
      'New Coupon Received',
      `Coupon ${coupon.code} (${coupon.shortLabel}) has been added to your account, valid until ${expiry}.`,
      'coupon'
    );
  }

  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor: input.actor,
    action: 'COUPON_ISSUED',
    target: coupon.code,
    details: `Issued ${reward.shortLabel} to ${cleanName} (exp ${expiry})`,
    createdAt: new Date().toISOString(),
  });

  writeDatabase(db);
  return enrichCoupon(coupon, todayISO(0));
}

export function adminIssueScratchCard(input: {
  customerId: string;
  rewardId: RewardId | 'random';
  expiryDate?: string;
  campaignId?: string;
  actor: string;
}): ScratchCard {
  const db = readDatabase();
  const customer = db.customers.find((c) => c.id === input.customerId);
  if (!customer) throw new Error('Customer not found.');

  if (!db.scratchCards) db.scratchCards = [];
  const reward = input.rewardId === 'random' ? pickWeightedReward() : getRewardById(input.rewardId);
  const expiry =
    input.expiryDate?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(input.expiryDate.trim())
      ? input.expiryDate.trim()
      : todayISO(db.settings.defaultExpiryDays || 14);

  const code = generateNextScratchCardCodeLocal(db);
  const card: ScratchCard = {
    id: crypto.randomUUID(),
    customerId: customer.id,
    customerName: customer.name,
    scratchCardCode: code,
    qrToken: generateQrToken(),
    rewardId: reward.id,
    rewardType: reward.discountType || 'flat',
    rewardValue: reward.shortLabel,
    rewardTitle: reward.title,
    minPurchase: reward.minSpend,
    maxDiscount: reward.maxDiscount ?? 150,
    status: 'Available',
    issueDate: todayISO(0),
    expiryDate: expiry,
    issuedAt: new Date().toISOString(),
    scratchedAt: null,
    redeemedAt: null,
    redeemedBy: null,
    redemptionTransactionId: null,
    campaignId: input.campaignId || 'CMP-QR-CLUB',
  };

  db.scratchCards.unshift(card);
  pushLocalNotification(
    db,
    customer.id,
    'New Scratch Card Available',
    `You received a new Lucky Scratch Card (${code})! Open Scratch Cards before ${expiry} to reveal your reward.`,
    'scratch_card'
  );
  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor: input.actor,
    action: 'SCRATCH_CARD_ISSUED',
    target: code,
    details: `Pre-assigned ${reward.shortLabel} scratch card to ${customer.name} (${customer.id})`,
    createdAt: new Date().toISOString(),
  });
  writeDatabase(db);
  return card;
}

export function adminBulkIssueScratchCards(input: {
  customerIds?: string[];
  targetSegment?: 'ALL' | CustomerSegment;
  rewardId: RewardId | 'random';
  expiryDate?: string;
  campaignId?: string;
  actor: string;
}): { issued: ScratchCard[] } {
  const db = readDatabase();
  if (!db.scratchCards) db.scratchCards = [];
  const expiry =
    input.expiryDate?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(input.expiryDate.trim())
      ? input.expiryDate.trim()
      : todayISO(db.settings.defaultExpiryDays || 14);

  const selectedIds = Array.isArray(input.customerIds) && input.customerIds.length > 0
    ? new Set(input.customerIds.map((id) => id.trim()))
    : null;

  const targets = db.customers.filter((c) => {
    if (c.isBlocked) return false;
    if (selectedIds) return selectedIds.has(c.id);
    if (input.targetSegment && input.targetSegment !== 'ALL') return c.segment === input.targetSegment;
    return true;
  });

  if (targets.length === 0) {
    throw new Error('No eligible active customers found for scratch card assignment.');
  }

  const issued: ScratchCard[] = [];
  for (const customer of targets) {
    const reward = input.rewardId === 'random' ? pickWeightedReward() : getRewardById(input.rewardId);
    const code = generateNextScratchCardCodeLocal(db);
    const card: ScratchCard = {
      id: crypto.randomUUID(),
      customerId: customer.id,
      customerName: customer.name,
      scratchCardCode: code,
      qrToken: generateQrToken(),
      rewardId: reward.id,
      rewardType: reward.discountType || 'flat',
      rewardValue: reward.shortLabel,
      rewardTitle: reward.title,
      minPurchase: reward.minSpend,
      maxDiscount: reward.maxDiscount ?? 150,
      status: 'Available',
      issueDate: todayISO(0),
      expiryDate: expiry,
      issuedAt: new Date().toISOString(),
      scratchedAt: null,
      redeemedAt: null,
      redeemedBy: null,
      redemptionTransactionId: null,
      campaignId: input.campaignId || 'CMP-QR-CLUB',
    };
    db.scratchCards.unshift(card);
    issued.push(card);
    pushLocalNotification(
      db,
      customer.id,
      'New Scratch Card Available',
      `You received a new Lucky Scratch Card (${code})! Open Scratch Cards before ${expiry} to reveal your reward.`,
      'scratch_card'
    );
  }

  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor: input.actor,
    action: 'SCRATCH_CARDS_BULK_ISSUED',
    target: `${issued.length} cards`,
    details: `Bulk assigned ${input.rewardId === 'random' ? 'weighted random' : input.rewardId} scratch cards (exp ${expiry})`,
    createdAt: new Date().toISOString(),
  });
  writeDatabase(db);
  return { issued };
}

export function adminVerifyScratchCardLocal(codeOrToken: string): ScratchVerifyResult {
  const db = readDatabase();
  const raw = codeOrToken.trim();
  const normalized = raw.toUpperCase();
  if (!raw) {
    return {
      status: 'INVALID',
      message: 'INVALID CARD: Unknown or tampered card.',
      card: null,
      customer: null,
      redemption: null,
    };
  }

  const sc = (db.scratchCards || []).find(
    (s) => s.qrToken === raw || s.scratchCardCode.toUpperCase() === normalized
  );
  if (!sc) {
    // Fallback 1: Classic coupon cards (/scratch/:cardCode)
    const cp = (db.coupons || []).find((c) => c.code.toUpperCase() === normalized);
    if (cp) {
      const cust = db.customers.find((c) => c.id === cp.customerId);
      const customerInfo = cust
        ? { id: cust.id, name: cust.name, phone: maskPhone(cust.phone) }
        : { id: cp.customerId, name: cp.customerName || 'Club Member', phone: maskPhone(cp.customerPhone || '') };
      const mappedCard: ScratchCard = {
        id: cp.id || cp.code,
        customerId: cp.customerId,
        customerName: cp.customerName,
        scratchCardCode: cp.code,
        qrToken: cp.code,
        rewardId: cp.rewardId,
        rewardType: cp.discountType || 'flat',
        rewardValue: cp.shortLabel,
        rewardTitle: cp.rewardTitle,
        minPurchase: cp.minSpend,
        maxDiscount: cp.maximumDiscount || 0,
        status: cp.redeemed ? 'Redeemed' : cp.expiryDate < todayISO(0) ? 'Expired' : cp.scratched ? 'Scratched' : 'Available',
        issuedAt: cp.issuedAt,
        expiryDate: cp.expiryDate,
        scratchedAt: cp.scratchedAt,
        redeemedAt: cp.redeemedAt,
        redeemedBy: cp.redeemedBy,
      };
      if (cp.redeemed) {
        return {
          status: 'ALREADY_REDEEMED',
          message: 'ALREADY REDEEMED: This card was previously used.',
          card: mappedCard,
          customer: customerInfo,
          redemption: null,
        };
      }
      if (cp.expiryDate < todayISO(0)) {
        return {
          status: 'EXPIRED',
          message: 'EXPIRED CARD: Redemption period has ended.',
          card: mappedCard,
          customer: customerInfo,
          redemption: null,
        };
      }
      return {
        status: 'VALID',
        message: 'VALID SCRATCH CARD',
        card: mappedCard,
        customer: customerInfo,
        redemption: null,
      };
    }

    // Fallback 2: Rotating 10 Big-Sale Offer QR codes (/offers)
    const rotatingOffer = findRotatingOfferByCode(normalized);
    if (rotatingOffer) {
      const promoCard: ScratchCard = {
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
      };
      return {
        status: 'VALID',
        message: 'VALID STORE OFFER QR (Big-Sale Promo — Verify min. bill before applying)',
        card: promoCard,
        customer: { id: 'OFFER-POOL', name: 'All Store Shoppers', phone: 'Promo Offer' },
        redemption: null,
      };
    }

    return {
      status: 'INVALID',
      message: 'INVALID CARD: Unknown or tampered card.',
      card: null,
      customer: null,
      redemption: null,
    };
  }
  const cust = db.customers.find((c) => c.id === sc.customerId);
  const customerInfo = cust
    ? { id: cust.id, name: cust.name, phone: maskPhone(cust.phone) }
    : { id: sc.customerId, name: sc.customerName || 'Club Member', phone: '******' };
  const redemption =
    (db.scratchRedemptions || []).find(
      (r) => r.scratchCardId === sc.id || r.scratchCardCode.toUpperCase() === sc.scratchCardCode.toUpperCase()
    ) || null;

  if (sc.status === 'Redeemed' || redemption) {
    return {
      status: 'ALREADY_REDEEMED',
      message: 'ALREADY REDEEMED: This card was previously used.',
      card: { ...sc, status: 'Redeemed' },
      customer: customerInfo,
      redemption,
    };
  }
  if (sc.status === 'Expired' || sc.expiryDate < todayISO(0)) {
    return {
      status: 'EXPIRED',
      message: 'EXPIRED CARD: Redemption period has ended.',
      card: { ...sc, status: 'Expired' },
      customer: customerInfo,
      redemption: null,
    };
  }
  return {
    status: 'VALID',
    message: 'VALID SCRATCH CARD',
    card: sc,
    customer: customerInfo,
    redemption: null,
  };
}

export function adminRedeemScratchCardLocal(input: {
  code: string;
  actor: string;
  role?: StaffRole | string;
  notes?: string;
}): ScratchVerifyResult {
  const effectiveRole = input.role || 'cashier';
  if (effectiveRole !== 'super_admin' && effectiveRole !== 'admin' && effectiveRole !== 'cashier') {
    return {
      ok: false,
      status: 'UNAUTHORIZED',
      message: 'UNAUTHORIZED: Cashier does not have permission.',
      card: null,
      customer: null,
      redemption: null,
    };
  }

  const db = readDatabase();
  if (!db.scratchRedemptions) db.scratchRedemptions = [];
  const raw = input.code.trim();
  const normalized = raw.toUpperCase();
  if (!raw) {
    return {
      ok: false,
      status: 'INVALID',
      message: 'INVALID CARD: Unknown or tampered card.',
      card: null,
      customer: null,
      redemption: null,
    };
  }
  const sc = (db.scratchCards || []).find(
    (s) => s.qrToken === raw || s.scratchCardCode.toUpperCase() === normalized
  );
  if (!sc) {
    const cp = (db.coupons || []).find((c) => c.code.toUpperCase() === normalized);
    if (cp) {
      const cust = db.customers.find((c) => c.id === cp.customerId);
      const customerInfo = cust
        ? { id: cust.id, name: cust.name, phone: maskPhone(cust.phone) }
        : { id: cp.customerId, name: cp.customerName || 'Club Member', phone: maskPhone(cp.customerPhone || '') };
      if (cp.redeemed) {
        return {
          ok: false,
          status: 'ALREADY_REDEEMED',
          message: 'ALREADY REDEEMED: This card was previously used.',
          card: null,
          customer: customerInfo,
          redemption: null,
        };
      }
      if (cp.expiryDate < todayISO(0)) {
        return {
          ok: false,
          status: 'EXPIRED',
          message: 'EXPIRED CARD: Redemption period has ended.',
          card: null,
          customer: customerInfo,
          redemption: null,
        };
      }
      const nowIso = new Date().toISOString();
      cp.scratched = true;
      cp.scratchedAt = cp.scratchedAt || nowIso;
      cp.redeemed = true;
      cp.redeemedAt = nowIso;
      cp.redeemedBy = input.actor.trim() || 'Store Staff';
      cp.status = 'Used';
      const txnId = `TXN-${Date.now().toString().slice(-6)}`;
      const redemption: ScratchRedemption = {
        id: `RED-${Date.now()}`,
        transactionId: txnId,
        scratchCardId: cp.id || cp.code,
        scratchCardCode: cp.code,
        customerId: cp.customerId,
        customerName: cp.customerName,
        redeemedByAdminId: input.actor.trim() || 'Store Staff',
        redeemedAt: nowIso,
        rewardValue: cp.shortLabel,
        notes: (input.notes || '').trim(),
      };
      db.scratchRedemptions.unshift(redemption);
      db.auditLogs.unshift({
        id: `LOG-${Date.now()}`,
        actor: input.actor.trim() || 'Store Staff',
        action: 'SCRATCH_CARD_REDEEMED',
        target: cp.code,
        details: `Redeemed ${cp.shortLabel} via QR (${txnId})`,
        createdAt: nowIso,
      });
      writeDatabase(db);
      return {
        ok: true,
        status: 'REDEEMED',
        message: 'Coupon card verified and redeemed successfully.',
        card: {
          id: cp.id || cp.code,
          customerId: cp.customerId,
          customerName: cp.customerName,
          scratchCardCode: cp.code,
          qrToken: cp.code,
          rewardId: cp.rewardId,
          rewardType: cp.discountType || 'flat',
          rewardValue: cp.shortLabel,
          rewardTitle: cp.rewardTitle,
          minPurchase: cp.minSpend,
          maxDiscount: cp.maximumDiscount || 0,
          status: 'Redeemed',
          issuedAt: cp.issuedAt,
          expiryDate: cp.expiryDate,
          scratchedAt: cp.scratchedAt,
          redeemedAt: cp.redeemedAt,
          redeemedBy: cp.redeemedBy,
          redemptionTransactionId: txnId,
        },
        customer: customerInfo,
        redemption,
      };
    }

    const rotatingOffer = findRotatingOfferByCode(normalized);
    if (rotatingOffer) {
      const nowIso = new Date().toISOString();
      const txnId = `PROMO-${Date.now().toString().slice(-6)}`;
      const redemption: ScratchRedemption = {
        id: `RED-${Date.now()}`,
        transactionId: txnId,
        scratchCardId: rotatingOffer.code,
        scratchCardCode: rotatingOffer.code,
        customerId: 'OFFER-POOL',
        customerName: 'Pari Collection Shopper',
        redeemedByAdminId: input.actor.trim() || 'Store Staff',
        redeemedAt: nowIso,
        rewardValue: rotatingOffer.shortLabel,
        notes: (input.notes || '').trim(),
      };
      db.scratchRedemptions.unshift(redemption);
      db.auditLogs.unshift({
        id: `LOG-${Date.now()}`,
        actor: input.actor.trim() || 'Store Staff',
        action: 'PROMO_OFFER_VERIFIED',
        target: rotatingOffer.code,
        details: `Applied ${rotatingOffer.shortLabel} on big-sale offer (${txnId})`,
        createdAt: nowIso,
      });
      writeDatabase(db);
      return {
        ok: true,
        status: 'REDEEMED',
        message: `Store offer ${rotatingOffer.code} applied & logged (${txnId}).`,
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
          redeemedBy: input.actor.trim() || 'Store Staff',
          redemptionTransactionId: txnId,
          campaignId: 'BIG-SALE-ROTATING-10',
        },
        customer: { id: 'OFFER-POOL', name: 'All Store Shoppers', phone: 'Promo Offer' },
        redemption,
      };
    }

    return {
      ok: false,
      status: 'INVALID',
      message: 'INVALID CARD: Unknown or tampered card.',
      card: null,
      customer: null,
      redemption: null,
    };
  }

  const cust = db.customers.find((c) => c.id === sc.customerId);
  const customerInfo = cust
    ? { id: cust.id, name: cust.name, phone: maskPhone(cust.phone) }
    : { id: sc.customerId, name: sc.customerName || 'Club Member', phone: '******' };

  const existingRedemption =
    db.scratchRedemptions.find(
      (r) => r.scratchCardId === sc.id || r.scratchCardCode.toUpperCase() === sc.scratchCardCode.toUpperCase()
    ) || null;

  if (sc.status === 'Redeemed' || existingRedemption) {
    return {
      ok: false,
      status: 'ALREADY_REDEEMED',
      message: 'ALREADY REDEEMED: This card was previously used.',
      card: { ...sc, status: 'Redeemed' },
      customer: customerInfo,
      redemption: existingRedemption,
    };
  }

  if (sc.status === 'Expired' || sc.expiryDate < todayISO(0)) {
    sc.status = 'Expired';
    writeDatabase(db);
    return {
      ok: false,
      status: 'EXPIRED',
      message: 'EXPIRED CARD: Redemption period has ended.',
      card: sc,
      customer: customerInfo,
      redemption: null,
    };
  }

  const nowIso = new Date().toISOString();
  const txnId = `TXN-${getKolkataParts().compactStamp}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const staff = input.actor.trim() || 'Store Staff';
  const redemption: ScratchRedemption = {
    id: crypto.randomUUID(),
    transactionId: txnId,
    scratchCardId: sc.id,
    scratchCardCode: sc.scratchCardCode,
    customerId: sc.customerId,
    customerName: customerInfo.name,
    redeemedByAdminId: staff,
    redeemedAt: nowIso,
    rewardValue: sc.rewardValue,
    notes: (input.notes || '').trim(),
  };

  db.scratchRedemptions.unshift(redemption);
  sc.status = 'Redeemed';
  sc.scratchedAt = sc.scratchedAt || nowIso;
  sc.redeemedAt = nowIso;
  sc.redeemedBy = staff;
  sc.redemptionTransactionId = txnId;
  sc.redemptionNotes = redemption.notes;

  pushLocalNotification(
    db,
    sc.customerId,
    'Reward Earned & Redeemed',
    `Scratch card ${sc.scratchCardCode} (${sc.rewardValue}) redeemed! Transaction ID: ${txnId}`,
    'reward'
  );
  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor: staff,
    action: 'SCRATCH_CARD_REDEEMED',
    target: sc.scratchCardCode,
    details: `Redeemed ${sc.rewardValue} · Transaction ${txnId}`,
    createdAt: nowIso,
  });
  writeDatabase(db);

  return {
    ok: true,
    status: 'REDEEMED',
    message: 'REDEMPTION SUCCESSFUL',
    card: sc,
    customer: customerInfo,
    redemption,
  };
}

export function verifyCustomerCardTokenLocal(
  token: string,
  customerId: string
): { card: ScratchCard; redemption: ScratchRedemption | null } {
  const db = readDatabase();
  const raw = token.trim();
  const sc = (db.scratchCards || []).find((s) => s.qrToken === raw);
  if (!sc) {
    throw new Error('INVALID CARD: Scratch card QR link not found.');
  }
  if (sc.customerId !== customerId) {
    const err = new Error('UNAUTHORIZED: This scratch card belongs to another customer.');
    (err as Error & { statusCode?: number }).statusCode = 403;
    throw err;
  }
  const today = todayISO(0);
  const status = sc.status === 'Available' && sc.expiryDate < today ? ('Expired' as const) : sc.status;
  const redemption =
    (db.scratchRedemptions || []).find((r) => r.scratchCardId === sc.id) || null;
  return {
    card: { ...sc, status },
    redemption,
  };
}

export function adminSetCustomerBlocked(
  customerId: string,
  isBlocked: boolean,
  actor: string
): Customer {
  const db = readDatabase();
  const customer = db.customers.find((c) => c.id === customerId);
  if (!customer) throw new Error('Customer not found.');
  customer.isBlocked = Boolean(isBlocked);
  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor,
    action: isBlocked ? 'CUSTOMER_BLOCKED' : 'CUSTOMER_ACTIVATED',
    target: customer.id,
    details: `${customer.name} (${customer.phone}) marked ${isBlocked ? 'Blocked' : 'Active'}`,
    createdAt: new Date().toISOString(),
  });
  writeDatabase(db);
  return customer;
}

export function adminBulkIssueCoupons(input: {
  customerIds: string[];
  rewardId: RewardId | 'random';
  expiryDate?: string;
  campaignId?: string;
  skipIfActive?: boolean;
  actor: string;
}): { issued: Coupon[]; skippedCount: number } {
  const db = readDatabase();
  const uniqueIds = Array.from(new Set(input.customerIds.map((id) => String(id).trim()).filter(Boolean))).slice(0, 500);
  if (uniqueIds.length === 0) {
    throw new Error('Select at least one customer.');
  }

  const today = todayISO(0);
  const expiry =
    input.expiryDate?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(input.expiryDate.trim())
      ? input.expiryDate.trim()
      : todayISO(db.settings.defaultExpiryDays || 14);
  const campaignId = input.campaignId?.trim() || db.campaigns.find((c) => c.active)?.id || 'CMP-FESTIVE';

  const issued: Coupon[] = [];
  let skippedCount = 0;

  for (const custId of uniqueIds) {
    const customer = db.customers.find((c) => c.id === custId);
    if (!customer) {
      skippedCount += 1;
      continue;
    }

    if (input.skipIfActive) {
      const hasOpen = db.coupons.some(
        (cp) => cp.customerId === customer.id && !cp.redeemed && cp.expiryDate >= today
      );
      if (hasOpen) {
        skippedCount += 1;
        continue;
      }
    }

    const reward = input.rewardId === 'random' ? pickWeightedReward() : getRewardById(input.rewardId);
    const coupon: Coupon = {
      code: generateUniqueCouponCode(db),
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      rewardId: reward.id,
      rewardTitle: reward.title,
      shortLabel: reward.shortLabel,
      discountType: reward.discountType || 'flat',
      discountValue: reward.discountValue ?? 100,
      minSpend: reward.minSpend,
      maximumDiscount: reward.maxDiscount ?? 150,
      issuedAt: today,
      expiryDate: expiry,
      scratched: false,
      scratchedAt: null,
      redeemed: false,
      redeemedAt: null,
      redeemedBy: null,
      billAmount: null,
      campaignId,
    };
    db.coupons.unshift(coupon);
    issued.push(coupon);
    pushLocalNotification(
      db,
      customer.id,
      'New Coupon Received',
      `You received a new coupon ${coupon.code} (${coupon.shortLabel}), valid until ${expiry}.`,
      'coupon'
    );
  }

  const camp = db.campaigns.find((c) => c.id === campaignId);
  if (camp && issued.length > 0) {
    camp.issuedCount += issued.length;
  }

  if (issued.length > 0) {
    db.auditLogs.unshift({
      id: `LOG-${Date.now()}`,
      actor: input.actor,
      action: 'COUPON_BULK_ISSUED',
      target: `${issued.length} cards`,
      details: `Bulk pre-assigned ${input.rewardId === 'random' ? 'weighted random' : input.rewardId} cards (exp ${expiry})`,
      createdAt: new Date().toISOString(),
    });
    writeDatabase(db);
  }

  return { issued, skippedCount };
}

export function adminVerifyAndRedeemCoupon(input: {
  code: string;
  staffName: string;
  billAmount?: number;
  confirmRedeem: boolean;
  actor: string;
}): { status: 'valid' | 'redeemed' | 'expired' | 'not_found'; coupon: Coupon | null; message: string } {
  const db = readDatabase();
  const normalized = input.code.trim().toUpperCase();
  const coupon = db.coupons.find((c) => c.code.toUpperCase() === normalized);

  if (!coupon) {
    // Also check scratchCards so staff can verify PARI-SC-XXXXXX directly at the counter
    const sc = (db.scratchCards || []).find((s) => s.scratchCardCode.toUpperCase() === normalized);
    if (!sc) {
      return { status: 'not_found', coupon: null, message: `Coupon ${normalized} not found.` };
    }
    const cust = db.customers.find((c) => c.id === sc.customerId);
    const asCoupon: Coupon = {
      code: sc.scratchCardCode,
      customerId: sc.customerId,
      customerName: cust?.name || sc.customerName || 'Club Member',
      customerPhone: cust?.phone || '',
      rewardId: sc.rewardId,
      rewardTitle: sc.rewardTitle,
      shortLabel: sc.rewardValue,
      minSpend: sc.minPurchase,
      issuedAt: sc.issuedAt.slice(0, 10),
      expiryDate: sc.expiryDate,
      scratched: sc.status !== 'Available',
      scratchedAt: sc.scratchedAt,
      redeemed: sc.status === 'Redeemed',
      redeemedAt: sc.redeemedAt,
      redeemedBy: sc.redeemedBy || null,
      billAmount: null,
      campaignId: sc.campaignId || 'CMP-QR-CLUB',
    };
    if (sc.status === 'Redeemed') {
      return {
        status: 'redeemed',
        coupon: asCoupon,
        message: `Scratch card already redeemed on ${sc.redeemedAt} by ${sc.redeemedBy || 'Staff'}.`,
      };
    }
    if (sc.expiryDate < todayISO(0)) {
      return { status: 'expired', coupon: asCoupon, message: `Scratch card expired on ${sc.expiryDate}.` };
    }
    if (!input.confirmRedeem) {
      return { status: 'valid', coupon: asCoupon, message: 'Valid customer scratch card ready for redemption.' };
    }
    const bill = Number(input.billAmount ?? sc.minPurchase);
    if (Number.isNaN(bill) || bill < sc.minPurchase) {
      throw new Error(`Minimum shopping amount for ${sc.scratchCardCode} is ₹${sc.minPurchase}.`);
    }
    const staff = input.staffName.trim() || input.actor;
    sc.status = 'Redeemed';
    sc.scratchedAt = sc.scratchedAt || new Date().toISOString();
    sc.redeemedAt = new Date().toISOString();
    sc.redeemedBy = staff;
    if (cust) {
      cust.totalSpent += bill;
      cust.visitCount += 1;
      cust.lastVisitAt = new Date().toISOString();
      cust.segment = computeSegment(cust.visitCount, cust.totalSpent);
    }
    pushLocalNotification(
      db,
      sc.customerId,
      'Reward Earned & Redeemed',
      `Your scratch card ${sc.scratchCardCode} (${sc.rewardValue}) was redeemed on a ₹${bill} purchase.`,
      'reward'
    );
    db.auditLogs.unshift({
      id: `LOG-${Date.now()}`,
      actor: staff,
      action: 'SCRATCH_CARD_REDEEMED',
      target: sc.scratchCardCode,
      details: `Redeemed ${sc.rewardValue} on bill ₹${bill}`,
      createdAt: new Date().toISOString(),
    });
    writeDatabase(db);
    return {
      status: 'redeemed',
      coupon: { ...asCoupon, redeemed: true, redeemedAt: sc.redeemedAt, redeemedBy: staff, billAmount: bill },
      message: `Scratch card ${sc.scratchCardCode} verified and marked redeemed.`,
    };
  }

  if (coupon.redeemed) {
    return {
      status: 'redeemed',
      coupon,
      message: `Already redeemed on ${coupon.redeemedAt} by ${coupon.redeemedBy || 'Staff'}. Duplicate redemption blocked.`,
    };
  }
  if (coupon.expiryDate < todayISO(0)) {
    return {
      status: 'expired',
      coupon,
      message: `Coupon expired on ${coupon.expiryDate}.`,
    };
  }

  if (!input.confirmRedeem) {
    return {
      status: 'valid',
      coupon,
      message: 'Valid offline store coupon ready for redemption.',
    };
  }

  const bill = Number(input.billAmount ?? coupon.minSpend);
  if (Number.isNaN(bill) || bill < coupon.minSpend) {
    throw new Error(`Minimum shopping amount for ${coupon.code} is ₹${coupon.minSpend}.`);
  }

  const staff = input.staffName.trim() || input.actor;
  coupon.scratched = true;
  coupon.scratchedAt = coupon.scratchedAt || new Date().toISOString();
  coupon.redeemed = true;
  coupon.redeemedAt = new Date().toISOString();
  coupon.redeemedBy = staff;
  coupon.billAmount = bill;
  coupon.status = 'Used';

  const camp = db.campaigns.find((c) => c.id === coupon.campaignId);
  if (camp) camp.redeemedCount += 1;

  const customer = db.customers.find((c) => c.id === coupon.customerId || (coupon.customerPhone && c.phone === coupon.customerPhone));
  if (customer) {
    customer.totalSpent += bill;
    customer.visitCount += 1;
    customer.lastVisitAt = new Date().toISOString();
    customer.segment = computeSegment(customer.visitCount, customer.totalSpent);
    pushLocalNotification(
      db,
      customer.id,
      'Reward Earned',
      `Coupon ${coupon.code} (${coupon.shortLabel}) redeemed on your ₹${bill} boutique bill.`,
      'reward'
    );
  }

  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor: staff,
    action: 'COUPON_REDEEMED',
    target: coupon.code,
    details: `Redeemed ${coupon.shortLabel} on bill ₹${bill}`,
    createdAt: new Date().toISOString(),
  });

  writeDatabase(db);
  return {
    status: 'redeemed',
    coupon,
    message: `Coupon ${coupon.code} verified and marked redeemed.`,
  };
}

export function adminUpdateCoupon(input: {
  code: string;
  expiryDate?: string;
  customerName?: string;
  rewardId?: RewardId;
  actor: string;
}): Coupon {
  const db = readDatabase();
  const normalized = input.code.trim().toUpperCase();
  const coupon = db.coupons.find((c) => c.code.toUpperCase() === normalized);
  if (!coupon) {
    throw new Error('Coupon not found.');
  }

  if (input.expiryDate?.trim()) {
    coupon.expiryDate = input.expiryDate.trim();
  }
  if (input.customerName?.trim()) {
    coupon.customerName = input.customerName.trim();
  }
  if (input.rewardId && !coupon.scratched && !coupon.redeemed) {
    const reward = getRewardById(input.rewardId);
    coupon.rewardId = reward.id;
    coupon.rewardTitle = reward.title;
    coupon.shortLabel = reward.shortLabel;
    coupon.minSpend = reward.minSpend;
  }

  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor: input.actor,
    action: 'COUPON_UPDATED',
    target: coupon.code,
    details: `Updated expiry (${coupon.expiryDate}) / customer (${coupon.customerName})`,
    createdAt: new Date().toISOString(),
  });

  writeDatabase(db);
  return coupon;
}

export function adminRecordPurchase(input: {
  customerPhone: string;
  customerName?: string;
  amount: number;
  invoiceNumber?: string;
  itemsSummary: string;
  couponCode?: string;
  rewardsEarned?: string;
  staffName: string;
}): Purchase {
  const db = readDatabase();
  const cleanPhone = input.customerPhone.replace(/\D/g, '');
  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    throw new Error('Enter a valid 10-digit customer mobile number.');
  }
  const amount = Number(input.amount);
  if (Number.isNaN(amount) || amount <= 0) {
    throw new Error('Enter a valid purchase amount.');
  }

  let customer = db.customers.find((c) => c.phone === cleanPhone);
  if (!customer) {
    customer = {
      id: generateNextCustomerIdLocal(db),
      name: input.customerName?.trim() || 'Walk-in Customer',
      phone: cleanPhone,
      city: '',
      birthday: '',
      favoriteCategory: 'Ethnic & Festive Wear',
      whatsappOptIn: true,
      segment: 'New',
      totalSpent: 0,
      visitCount: 0,
      lastVisitAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    db.customers.unshift(customer);
  }

  let appliedCode: string | null = null;
  let discountApplied = 0;

  if (input.couponCode && input.couponCode.trim().length > 0) {
    const codeNorm = input.couponCode.trim().toUpperCase();
    const coupon = db.coupons.find((c) => c.code.toUpperCase() === codeNorm);
    if (!coupon) throw new Error(`Coupon ${codeNorm} not found.`);
    if (coupon.redeemed) throw new Error(`Coupon ${codeNorm} was already redeemed.`);
    if (coupon.expiryDate < todayISO(0)) throw new Error(`Coupon ${codeNorm} is expired.`);
    if (amount < coupon.minSpend) {
      throw new Error(`Coupon ${codeNorm} requires minimum bill ₹${coupon.minSpend}.`);
    }

    coupon.scratched = true;
    coupon.scratchedAt = coupon.scratchedAt || new Date().toISOString();
    coupon.redeemed = true;
    coupon.redeemedAt = new Date().toISOString();
    coupon.redeemedBy = input.staffName.trim() || 'Billing Counter';
    coupon.billAmount = amount;
    coupon.status = 'Used';
    appliedCode = coupon.code;

    if (coupon.rewardId === 'off50') discountApplied = 50;
    else if (coupon.rewardId === 'off100' || coupon.rewardId === 'next_coupon') discountApplied = 100;
    else if (coupon.rewardId === 'off150') discountApplied = 150;
    else if (coupon.rewardId === 'pct5') {
      discountApplied = Math.min(Math.round(amount * 0.05), coupon.maximumDiscount || 200);
    } else if (coupon.rewardId === 'pct10') {
      discountApplied = Math.min(Math.round(amount * 0.1), coupon.maximumDiscount || 350);
    }

    const camp = db.campaigns.find((c) => c.id === coupon.campaignId);
    if (camp) camp.redeemedCount += 1;
  }

  const netPaid = Math.max(0, amount - discountApplied);
  customer.totalSpent += netPaid;
  customer.visitCount += 1;
  customer.lastVisitAt = new Date().toISOString();
  customer.segment = computeSegment(customer.visitCount, customer.totalSpent);

  const purId = `PUR-${900 + db.purchases.length + 1}`;
  const rewardsEarned =
    input.rewardsEarned?.trim() ||
    (discountApplied > 0 ? `₹${discountApplied} Coupon Savings` : 'Prime Loyalty Visit');

  const purchase: Purchase = {
    id: purId,
    customerId: customer.id,
    customerName: customer.name,
    customerPhone: customer.phone,
    invoiceNumber: input.invoiceNumber?.trim() || `INV-${purId.replace('PUR-', '')}`,
    purchaseAmount: amount,
    amount: netPaid,
    itemsSummary: input.itemsSummary.trim() || 'Boutique Purchase',
    couponCode: appliedCode,
    discountApplied,
    rewardsEarned,
    recordedBy: input.staffName.trim() || 'Billing Counter',
    createdAt: new Date().toISOString(),
  };

  db.purchases.unshift(purchase);
  pushLocalNotification(
    db,
    customer.id,
    'Purchase Recorded',
    `Invoice ${purchase.invoiceNumber}: ₹${netPaid} recorded for ${purchase.itemsSummary}.`,
    'purchase'
  );
  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor: purchase.recordedBy,
    action: 'PURCHASE_RECORDED',
    target: purchase.id,
    details: `₹${netPaid} by ${customer.name}${appliedCode ? ` (redeemed ${appliedCode})` : ''}`,
    createdAt: new Date().toISOString(),
  });

  writeDatabase(db);
  return purchase;
}

export function adminCreateCampaign(input: {
  name: string;
  title?: string;
  description?: string;
  category?: 'Festival' | 'Exclusive' | 'Birthday' | 'VIP' | 'Limited-Time';
  channel: 'WhatsApp' | 'QR Counter' | 'In-Store';
  defaultRewardId: RewardId;
  expiryDays: number;
  allowDuplicateClaim?: boolean;
  targetSegment?: 'ALL' | CustomerSegment;
  notifyCustomers?: boolean;
  actor: string;
}): Campaign {
  const db = readDatabase();
  const reward = getRewardById(input.defaultRewardId);
  const days = Math.max(1, Math.min(90, Number(input.expiryDays) || 14));
  const campaign: Campaign = {
    id: `CMP-${Date.now().toString().slice(-5)}`,
    name: input.name.trim(),
    title: input.title?.trim() || input.name.trim(),
    description: input.description?.trim() || reward.note,
    category: input.category || 'Festival',
    channel: input.channel,
    defaultRewardId: input.defaultRewardId,
    discountType: reward.discountType || 'flat',
    discountValue: reward.discountValue ?? 100,
    minimumPurchase: reward.minSpend,
    maximumDiscount: reward.maxDiscount ?? 150,
    terms: `Valid at Pari Collection offline boutique on orders above ₹${reward.minSpend}.`,
    startDate: todayISO(0),
    expiryDate: todayISO(days),
    expiryDays: days,
    active: true,
    status: 'Active',
    allowDuplicateClaim: Boolean(input.allowDuplicateClaim),
    targetSegment: input.targetSegment || 'ALL',
    issuedCount: 0,
    redeemedCount: 0,
    createdAt: new Date().toISOString(),
  };
  db.campaigns.unshift(campaign);

  if (input.notifyCustomers !== false) {
    for (const c of db.customers) {
      if (c.isBlocked) continue;
      if (campaign.targetSegment && campaign.targetSegment !== 'ALL' && c.segment !== campaign.targetSegment) {
        continue;
      }
      pushLocalNotification(
        db,
        c.id,
        'New Promotional Offer',
        `${campaign.title}: ${campaign.description}`,
        'offer'
      );
    }
  }

  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor: input.actor,
    action: 'CAMPAIGN_CREATED',
    target: campaign.id,
    details: `${campaign.name} (${campaign.category} · ${campaign.channel})`,
    createdAt: new Date().toISOString(),
  });
  writeDatabase(db);
  return campaign;
}

export function adminToggleCampaign(id: string, actor: string): Campaign {
  const db = readDatabase();
  const campaign = db.campaigns.find((c) => c.id === id);
  if (!campaign) throw new Error('Campaign not found.');
  campaign.active = !campaign.active;
  campaign.status = campaign.active ? 'Active' : 'Paused';
  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor,
    action: 'CAMPAIGN_TOGGLED',
    target: campaign.id,
    details: `Set active=${campaign.active}`,
    createdAt: new Date().toISOString(),
  });
  writeDatabase(db);
  return campaign;
}

export function adminUpdateSettings(input: Partial<StoreSettings>, actor: string): StoreSettings {
  const db = readDatabase();
  if (input.shopName?.trim()) db.settings.shopName = input.shopName.trim();
  if (input.shopTagline !== undefined) db.settings.shopTagline = input.shopTagline.trim();
  if (input.whatsappShopNumber !== undefined) {
    const cleanWa = input.whatsappShopNumber.replace(/\D/g, '');
    if (cleanWa) db.settings.whatsappShopNumber = cleanWa;
  }
  if (input.contactNumber !== undefined) {
    db.settings.contactNumber = input.contactNumber.trim();
  }
  if (input.businessEmail !== undefined) {
    const cleanEmail = input.businessEmail.trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid business email address.');
    }
    db.settings.businessEmail = cleanEmail;
  }
  if (input.storeAddress !== undefined) db.settings.storeAddress = input.storeAddress.trim();
  if (input.openingHours !== undefined) db.settings.openingHours = input.openingHours.trim();
  if (input.footerLogoUrl !== undefined) {
    const rawLogo = input.footerLogoUrl.trim();
    const safeLogo = sanitizePublicUrl(rawLogo, true);
    if (rawLogo && !safeLogo) {
      throw new Error('Footer logo URL must use https://, http://, or a relative / path.');
    }
    db.settings.footerLogoUrl = safeLogo;
  }
  if (input.footerDescription !== undefined) {
    db.settings.footerDescription = input.footerDescription.trim();
  }
  if (input.facebookUrl !== undefined) {
    const rawUrl = input.facebookUrl.trim();
    const safeUrl = sanitizePublicUrl(rawUrl);
    if (rawUrl && !safeUrl) throw new Error('Facebook URL must start with https:// or http://.');
    db.settings.facebookUrl = safeUrl;
  }
  if (input.instagramUrl !== undefined) {
    const rawUrl = input.instagramUrl.trim();
    const safeUrl = sanitizePublicUrl(rawUrl);
    if (rawUrl && !safeUrl) throw new Error('Instagram URL must start with https:// or http://.');
    db.settings.instagramUrl = safeUrl;
  }
  if (input.youtubeUrl !== undefined) {
    const rawUrl = input.youtubeUrl.trim();
    const safeUrl = sanitizePublicUrl(rawUrl);
    if (rawUrl && !safeUrl) throw new Error('YouTube URL must start with https:// or http://.');
    db.settings.youtubeUrl = safeUrl;
  }
  if (
    input.footerStyle &&
    (['wine', 'charcoal', 'plum'] as FooterStyle[]).includes(input.footerStyle)
  ) {
    db.settings.footerStyle = input.footerStyle;
  }
  if (input.footerPromoText !== undefined) {
    db.settings.footerPromoText = input.footerPromoText.trim();
  }
  if (typeof input.defaultExpiryDays === 'number' && input.defaultExpiryDays >= 1) {
    db.settings.defaultExpiryDays = Math.min(90, input.defaultExpiryDays);
  }

  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor,
    action: 'SETTINGS_UPDATED',
    target: 'Store Settings',
    details: 'Updated boutique profile, contact details, and footer appearance',
    createdAt: new Date().toISOString(),
  });

  writeDatabase(db);
  return db.settings;
}

export function subscribeNewsletterLocal(input: {
  customerName: string;
  whatsappNumber: string;
  consentGiven: boolean;
  source?: string;
}): { subscription: NewsletterSubscription; message: string } {
  if (!input.consentGiven) {
    throw new Error('Please check the consent box to receive WhatsApp offers and updates.');
  }
  const cleanName = input.customerName.trim();
  const cleanPhone = input.whatsappNumber.replace(/\D/g, '');
  if (cleanName.length < 2) {
    throw new Error('Please enter your name.');
  }
  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    throw new Error('Please enter a valid 10-digit WhatsApp mobile number.');
  }

  const db = readDatabase();
  if (!db.newsletterSubscribers) db.newsletterSubscribers = [];
  const existing = db.newsletterSubscribers.find((s) => s.whatsappNumber === cleanPhone);
  const nowIso = new Date().toISOString();

  if (existing && !existing.unsubscribed) {
    throw new Error('This WhatsApp number is already subscribed to Pari Collection updates.');
  }

  if (existing) {
    existing.customerName = cleanName;
    existing.consentGiven = true;
    existing.consentTimestamp = nowIso;
    existing.unsubscribed = false;
    existing.unsubscribedAt = null;
    existing.source = input.source?.trim() || 'footer';
    writeDatabase(db);
    return {
      subscription: existing,
      message: 'Welcome back! Your WhatsApp subscription has been reactivated.',
    };
  }

  const subscription: NewsletterSubscription = {
    id: crypto.randomUUID(),
    customerName: cleanName,
    whatsappNumber: cleanPhone,
    consentGiven: true,
    consentTimestamp: nowIso,
    unsubscribed: false,
    unsubscribedAt: null,
    source: input.source?.trim() || 'footer',
  };
  db.newsletterSubscribers.unshift(subscription);

  const cust = db.customers.find((c) => c.phone === cleanPhone);
  if (cust) cust.whatsappOptIn = true;

  writeDatabase(db);
  return {
    subscription,
    message: 'Thank you for subscribing! Exclusive offers will arrive on WhatsApp.',
  };
}

export function unsubscribeNewsletterLocal(whatsappNumber: string): { ok: true; message: string } {
  const cleanPhone = whatsappNumber.replace(/\D/g, '');
  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    throw new Error('Enter the 10-digit WhatsApp number to unsubscribe.');
  }
  const db = readDatabase();
  if (!db.newsletterSubscribers) db.newsletterSubscribers = [];
  const existing = db.newsletterSubscribers.find((s) => s.whatsappNumber === cleanPhone);
  const nowIso = new Date().toISOString();
  if (existing) {
    existing.unsubscribed = true;
    existing.unsubscribedAt = nowIso;
  } else {
    db.newsletterSubscribers.unshift({
      id: crypto.randomUUID(),
      customerName: 'Unsubscribed Guest',
      whatsappNumber: cleanPhone,
      consentGiven: false,
      consentTimestamp: nowIso,
      unsubscribed: true,
      unsubscribedAt: nowIso,
      source: 'footer',
    });
  }
  const cust = db.customers.find((c) => c.phone === cleanPhone);
  if (cust) cust.whatsappOptIn = false;
  writeDatabase(db);
  return {
    ok: true,
    message: 'You have been unsubscribed from Pari Collection promotional WhatsApp updates.',
  };
}

export function recordPublicEnquiryLocal(input: {
  name: string;
  phone?: string;
  email?: string;
  message: string;
}): { ok: true; referenceId: string; message: string } {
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

  const db = readDatabase();
  const referenceId = `ENQ-${Date.now()}`;
  const contactSummary = [cleanPhone ? `+91 ${cleanPhone}` : '', cleanEmail].filter(Boolean).join(' · ') || 'Web Contact Form';
  db.auditLogs.unshift({
    id: referenceId,
    actor: cleanName,
    action: 'CONTACT_ENQUIRY',
    target: contactSummary,
    details: cleanMessage,
    createdAt: new Date().toISOString(),
  });
  writeDatabase(db);
  return {
    ok: true,
    referenceId,
    message: 'Thank you! Your enquiry has been received by the Pari Collection desk.',
  };
}

/* --------------------------------------------------------------------------
   Customer Portal Operations (Local Mode)
   -------------------------------------------------------------------------- */
export function customerRegisterLocal(input: {
  fullName: string;
  whatsappNumber: string;
  email?: string;
  password: string;
}): { token: string; profile: CustomerProfile } {
  const db = readDatabase();
  if (!db.customerAuths) db.customerAuths = [];
  if (!db.scratchCards) db.scratchCards = [];
  if (!db.notifications) db.notifications = [];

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

  if (cleanEmail) {
    const emailTaken = db.customerAuths.find((a) => a.email && a.email.toLowerCase() === cleanEmail);
    if (emailTaken) throw new Error('An account with this email already exists. Please sign in.');
  }

  let customer = db.customers.find((c) => c.phone === cleanPhone);
  if (customer) {
    if (customer.isBlocked) {
      throw new Error('This account has been deactivated. Contact store support.');
    }
    const existingAuth = db.customerAuths.find((a) => a.customerId === customer!.id);
    if (existingAuth) {
      throw new Error('An account with this WhatsApp number already exists. Please sign in.');
    }
    customer.name = fullName;
    if (cleanEmail) customer.email = cleanEmail;
  } else {
    customer = {
      id: generateNextCustomerIdLocal(db),
      name: fullName,
      phone: cleanPhone,
      email: cleanEmail,
      city: '',
      birthday: '',
      favoriteCategory: 'Female',
      whatsappOptIn: true,
      whatsappVerified: true,
      segment: 'New',
      isBlocked: false,
      totalSpent: 0,
      visitCount: 0,
      lastVisitAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    db.customers.unshift(customer);
  }

  db.customerAuths.push({
    customerId: customer.id,
    email: cleanEmail,
    passwordHash: hashPassword(input.password),
  });

  // Issue welcome pre-assigned scratch card if customer has none
  const hasAnyCard = db.scratchCards.some((s) => s.customerId === customer!.id);
  if (!hasAnyCard) {
    const reward = pickWeightedReward();
    const expiry = todayISO(db.settings.defaultExpiryDays || 14);
    const cardCode = generateNextScratchCardCodeLocal(db);
    db.scratchCards.unshift({
      id: crypto.randomUUID(),
      customerId: customer.id,
      customerName: customer.name,
      scratchCardCode: cardCode,
      qrToken: generateQrToken(),
      rewardId: reward.id,
      rewardType: reward.discountType || 'flat',
      rewardValue: reward.shortLabel,
      rewardTitle: reward.title,
      minPurchase: reward.minSpend,
      maxDiscount: reward.maxDiscount ?? 150,
      status: 'Available',
      issueDate: todayISO(0),
      expiryDate: expiry,
      issuedAt: new Date().toISOString(),
      scratchedAt: null,
      redeemedAt: null,
      redeemedBy: null,
      redemptionTransactionId: null,
      campaignId: 'CMP-QR-CLUB',
    });
    pushLocalNotification(
      db,
      customer.id,
      'New Scratch Card Available',
      `Welcome to Pari Collection! Your first Lucky Scratch Card (${cardCode}) is ready to reveal.`,
      'scratch_card'
    );
  }

  writeDatabase(db);
  return {
    token: createCustomerSessionToken(customer.id),
    profile: toProfile(customer, cleanEmail),
  };
}

export function customerLoginLocal(input: {
  whatsappNumber?: string;
  identifier?: string;
  password: string;
}): { token: string; profile: CustomerProfile } {
  const db = readDatabase();
  const auths = db.customerAuths || [];
  const rawId = (input.whatsappNumber ?? input.identifier ?? '').trim();
  const digits = rawId.replace(/\D/g, '');

  if (rawId.includes('@') || !/^[6-9]\d{9}$/.test(digits)) {
    throw new Error('Please enter a valid 10-digit WhatsApp number.');
  }

  const customer = db.customers.find((c) => c.phone === digits);
  const authRec = customer ? auths.find((a) => a.customerId === customer.id) : undefined;

  if (!customer || !authRec || !verifyPasswordHash(input.password, authRec.passwordHash)) {
    throw new Error('Invalid WhatsApp number or password.');
  }
  if (customer.isBlocked) {
    throw new Error('Your account has been deactivated by store administration. Contact boutique support.');
  }

  return {
    token: createCustomerSessionToken(customer.id),
    profile: toProfile(customer, authRec.email),
  };
}

export function customerResetPasswordLocal(input: {
  whatsappNumber: string;
  newPassword: string;
}): { ok: true } {
  const db = readDatabase();
  const cleanPhone = input.whatsappNumber.replace(/\D/g, '');
  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    throw new Error('Please enter a valid 10-digit WhatsApp number.');
  }
  if (input.newPassword.trim().length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }

  const customer = db.customers.find((c) => c.phone === cleanPhone);
  const authRec = customer
    ? (db.customerAuths || []).find((a) => a.customerId === customer.id)
    : undefined;

  if (!customer || !authRec) {
    throw new Error('No password-protected account found for this WhatsApp number.');
  }
  authRec.passwordHash = hashPassword(input.newPassword);
  writeDatabase(db);
  return { ok: true };
}

function toProfile(c: Customer, email = ''): CustomerProfile {
  return {
    id: c.id,
    customerId: c.id,
    fullName: c.name,
    whatsappNumber: c.phone,
    email: email || c.email || '',
    membershipLevel: c.segment,
    isBlocked: Boolean(c.isBlocked),
    whatsappVerified: c.whatsappVerified !== false,
    city: c.city || '',
    birthday: c.birthday || '',
    createdAt: c.createdAt,
  };
}

export function getCustomerPortalDataLocal(customerId: string): CustomerPortalData {
  const db = readDatabase();
  const customer = db.customers.find((c) => c.id === customerId);
  if (!customer) throw new Error('Customer account not found.');
  if (customer.isBlocked) {
    throw new Error('Your account has been deactivated by store administration.');
  }

  const authRec = (db.customerAuths || []).find((a) => a.customerId === customer.id);
  const today = todayISO(0);
  const soonDate = todayISO(3);

  const myCoupons = db.coupons
    .filter((cp) => cp.customerId === customer.id || cp.customerPhone === customer.phone)
    .map((cp) => enrichCoupon(cp, today));

  const myScratchCards = (db.scratchCards || [])
    .filter((sc) => sc.customerId === customer.id)
    .map((sc) => ({
      ...sc,
      status: sc.status === 'Available' && sc.expiryDate < today ? ('Expired' as const) : sc.status,
    }));

  const myPurchases = db.purchases
    .filter((p) => p.customerId === customer.id || p.customerPhone === customer.phone)
    .map((p) => ({
      ...p,
      invoiceNumber: p.invoiceNumber || p.id,
      purchaseAmount: p.purchaseAmount ?? p.amount + (p.discountApplied || 0),
      rewardsEarned: p.rewardsEarned || (p.discountApplied > 0 ? `₹${p.discountApplied} Saved` : 'Prime Visit'),
    }));

  const myNotifications = (db.notifications || []).filter((n) => n.customerId === customer.id);
  const expiringCoupons = myCoupons.filter((c) => c.status === 'Active' && c.expiryDate <= soonDate);
  const existingExpIds = new Set(myNotifications.map((n) => n.title + n.message));
  const mergedNotifications = [...myNotifications];
  for (const exp of expiringCoupons) {
    const title = 'Coupon Expiring Soon';
    const message = `Coupon ${exp.code} (${exp.shortLabel}) expires on ${exp.expiryDate}. Visit Pari Collection soon!`;
    if (!existingExpIds.has(title + message)) {
      mergedNotifications.unshift({
        id: `EXP-${exp.code}`,
        customerId: customer.id,
        title,
        message,
        category: 'expiry',
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    }
  }

  const offers = db.campaigns
    .filter((cmp) => cmp.active && (!cmp.expiryDate || cmp.expiryDate >= today))
    .filter((cmp) => !cmp.targetSegment || cmp.targetSegment === 'ALL' || cmp.targetSegment === customer.segment)
    .map((cmp) => ({
      ...cmp,
      claimed: myCoupons.some((cp) => cp.campaignId === cmp.id),
    }));

  const totalRewardsEarned = myPurchases.reduce((sum, p) => sum + Number(p.discountApplied || 0), 0);

  return {
    profile: toProfile(customer, authRec?.email || ''),
    stats: {
      totalCoupons: myCoupons.length,
      activeCoupons: myCoupons.filter((c) => c.status === 'Active').length,
      redeemedCoupons: myCoupons.filter((c) => c.status === 'Used').length,
      totalRewardsEarned,
      availableScratchCards: myScratchCards.filter((s) => s.status === 'Available').length,
    },
    coupons: myCoupons,
    scratchCards: myScratchCards,
    purchases: myPurchases,
    offers,
    notifications: mergedNotifications,
    unreadNotifications: mergedNotifications.filter((n) => !n.isRead).length,
    storeSettings: {
      shopName: db.settings.shopName,
      shopTagline: db.settings.shopTagline,
      whatsappShopNumber: db.settings.whatsappShopNumber,
      storeAddress: db.settings.storeAddress,
    },
  };
}

export function scratchCustomerCardLocal(customerId: string, scratchCardCode: string): ScratchCard {
  const db = readDatabase();
  const normalized = scratchCardCode.trim().toUpperCase();
  const card = (db.scratchCards || []).find(
    (s) => s.scratchCardCode.toUpperCase() === normalized && s.customerId === customerId
  );
  if (!card) throw new Error('Scratch card not found for your account.');
  if (card.expiryDate < todayISO(0)) throw new Error('This scratch card has expired.');
  if (card.status !== 'Available') {
    return card;
  }

  // Reward was already determined at issuance; reveal atomically once
  card.status = 'Scratched';
  card.scratchedAt = new Date().toISOString();

  pushLocalNotification(
    db,
    customerId,
    'Reward Earned',
    `You unlocked ${card.rewardValue} (${card.rewardTitle}) on card ${card.scratchCardCode}!`,
    'reward'
  );
  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor: card.customerName || customerId,
    action: 'PORTAL_CARD_SCRATCHED',
    target: card.scratchCardCode,
    details: `Customer revealed server-assigned reward: ${card.rewardValue}`,
    createdAt: new Date().toISOString(),
  });
  writeDatabase(db);
  return card;
}

export function claimCustomerOfferLocal(customerId: string, campaignId: string): Coupon {
  const db = readDatabase();
  const customer = db.customers.find((c) => c.id === customerId);
  if (!customer || customer.isBlocked) throw new Error('Customer account is not active.');

  const campaign = db.campaigns.find((cmp) => cmp.id === campaignId && cmp.active);
  if (!campaign) throw new Error('Offer campaign is no longer active.');
  const today = todayISO(0);
  if (campaign.expiryDate && campaign.expiryDate < today) {
    throw new Error('This promotional offer has expired.');
  }

  if (!campaign.allowDuplicateClaim) {
    const already = db.coupons.find(
      (cp) => cp.customerId === customer.id && cp.campaignId === campaign.id
    );
    if (already) {
      throw new Error('You have already claimed this offer. Check My Coupons!');
    }
  }

  const reward = getRewardById(campaign.defaultRewardId);
  const expiry = campaign.expiryDate || todayISO(campaign.expiryDays || 14);
  const newCoupon: Coupon = {
    code: generateUniqueCouponCode(db),
    customerId: customer.id,
    customerName: customer.name,
    customerPhone: customer.phone,
    rewardId: reward.id,
    rewardTitle: campaign.title || reward.title,
    title: campaign.title || reward.title,
    shortLabel: reward.shortLabel,
    discountType: campaign.discountType || reward.discountType || 'flat',
    discountValue: campaign.discountValue ?? reward.discountValue ?? 100,
    minSpend: campaign.minimumPurchase ?? reward.minSpend,
    maximumDiscount: campaign.maximumDiscount ?? reward.maxDiscount ?? 150,
    issuedAt: today,
    expiryDate: expiry,
    terms: campaign.terms || 'Valid at Pari Collection offline boutique only. Single-use per bill.',
    scratched: true,
    scratchedAt: new Date().toISOString(),
    redeemed: false,
    redeemedAt: null,
    redeemedBy: null,
    billAmount: null,
    campaignId: campaign.id,
  };

  db.coupons.unshift(newCoupon);
  campaign.issuedCount += 1;
  pushLocalNotification(
    db,
    customer.id,
    'New Coupon Received',
    `Offer claimed! Coupon ${newCoupon.code} (${newCoupon.shortLabel}) added to My Coupons.`,
    'coupon'
  );
  db.auditLogs.unshift({
    id: `LOG-${Date.now()}`,
    actor: customer.name,
    action: 'OFFER_CLAIMED',
    target: newCoupon.code,
    details: `Claimed campaign ${campaign.id} (${campaign.title || campaign.name})`,
    createdAt: new Date().toISOString(),
  });
  writeDatabase(db);
  return enrichCoupon(newCoupon, today);
}

export function updateCustomerProfileLocal(
  customerId: string,
  input: { fullName?: string; whatsappNumber?: string; email?: string; birthday?: string; city?: string }
): CustomerProfile {
  const db = readDatabase();
  const customer = db.customers.find((c) => c.id === customerId);
  if (!customer || customer.isBlocked) throw new Error('Customer account not found or deactivated.');

  if (input.fullName?.trim()) {
    if (input.fullName.trim().length < 2) throw new Error('Name must be at least 2 characters.');
    customer.name = input.fullName.trim();
  }
  if (input.whatsappNumber !== undefined) {
    const cleanPhone = input.whatsappNumber.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      throw new Error('Please enter a valid 10-digit Indian WhatsApp mobile number.');
    }
    const conflict = db.customers.find((c) => c.phone === cleanPhone && c.id !== customerId);
    if (conflict) throw new Error('Another profile already uses that WhatsApp number.');
    customer.phone = cleanPhone;
    customer.whatsappVerified = true;
  }
  if (input.email !== undefined) {
    const cleanEmail = input.email.trim().toLowerCase();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    customer.email = cleanEmail;
    const authRec = (db.customerAuths || []).find((a) => a.customerId === customerId);
    if (authRec) authRec.email = cleanEmail;
  }
  if (input.birthday !== undefined) customer.birthday = input.birthday.trim();
  if (input.city !== undefined) customer.city = input.city.trim();

  writeDatabase(db);
  const authRec = (db.customerAuths || []).find((a) => a.customerId === customerId);
  return toProfile(customer, authRec?.email || '');
}

export function changeCustomerPasswordLocal(
  customerId: string,
  currentPassword: string,
  newPassword: string
): void {
  const db = readDatabase();
  const authRec = (db.customerAuths || []).find((a) => a.customerId === customerId);
  if (!authRec || !verifyPasswordHash(currentPassword, authRec.passwordHash)) {
    throw new Error('Current password is incorrect.');
  }
  if (newPassword.trim().length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }
  authRec.passwordHash = hashPassword(newPassword);
  writeDatabase(db);
}

export function markCustomerNotificationReadLocal(customerId: string, notificationId: string): void {
  const db = readDatabase();
  if (!db.notifications) return;
  for (const n of db.notifications) {
    if (n.customerId === customerId && (notificationId === 'ALL' || n.id === notificationId)) {
      n.isRead = true;
    }
  }
  writeDatabase(db);
}
