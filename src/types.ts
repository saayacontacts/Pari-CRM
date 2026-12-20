export type Language = 'en' | 'hi';

export type RewardId =
  | 'off50'
  | 'off100'
  | 'off150'
  | 'pct5'
  | 'pct10'
  | 'special_gift'
  | 'next_coupon';

export interface RewardTier {
  id: RewardId;
  shortLabel: string;
  shortLabelHi: string;
  title: string;
  titleHi: string;
  minSpend: number;
  maxDiscount?: number;
  discountType?: 'flat' | 'percent' | 'gift' | 'next_discount';
  discountValue?: number;
  weight: number;
  note: string;
  noteHi: string;
}

export type CustomerSegment = 'New' | 'Repeat' | 'VIP';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  city: string;
  birthday: string;
  favoriteCategory: string;
  whatsappOptIn: boolean;
  whatsappVerified?: boolean;
  segment: CustomerSegment;
  isBlocked?: boolean;
  totalSpent: number;
  visitCount: number;
  lastVisitAt: string;
  createdAt: string;
}

export interface CustomerProfile {
  id: string;
  customerId: string;
  fullName: string;
  whatsappNumber: string;
  email: string;
  membershipLevel: CustomerSegment;
  isBlocked: boolean;
  whatsappVerified: boolean;
  city: string;
  birthday: string;
  createdAt: string;
}

export type CouponDiscountType = 'flat' | 'percent' | 'gift' | 'next_discount';
export type CouponStatus = 'Active' | 'Used' | 'Expired';

export interface Coupon {
  id?: string;
  code: string;
  couponCode?: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  rewardId: RewardId;
  rewardTitle: string;
  title?: string;
  shortLabel: string;
  discountType?: CouponDiscountType;
  discountValue?: number;
  minSpend: number;
  maximumDiscount?: number;
  issuedAt: string;
  expiryDate: string;
  status?: CouponStatus;
  terms?: string;
  scratched: boolean;
  scratchedAt: string | null;
  redeemed: boolean;
  redeemedAt: string | null;
  redeemedBy: string | null;
  billAmount: number | null;
  campaignId: string;
  qrToken?: string;
}

export type ScratchCardStatus = 'Available' | 'Scratched' | 'Redeemed' | 'Expired';

export type StaffRole = 'super_admin' | 'admin' | 'cashier';

export type FooterStyle = 'wine' | 'charcoal' | 'plum';

export interface ScratchCard {
  id: string;
  customerId: string;
  customerName?: string;
  scratchCardCode: string;
  qrToken: string;
  rewardId: RewardId;
  rewardType: CouponDiscountType;
  rewardValue: string;
  rewardTitle: string;
  minPurchase: number;
  maxDiscount: number;
  status: ScratchCardStatus;
  issueDate?: string;
  expiryDate: string;
  issuedAt: string;
  scratchedAt: string | null;
  redeemedAt: string | null;
  redeemedBy?: string | null;
  redemptionTransactionId?: string | null;
  redemptionNotes?: string | null;
  campaignId?: string;
}

export interface ScratchRedemption {
  id: string;
  transactionId: string;
  scratchCardId: string;
  scratchCardCode: string;
  customerId: string;
  customerName?: string;
  redeemedByAdminId: string;
  redeemedAt: string;
  rewardValue: string;
  notes: string;
}

export interface ScratchVerifyResult {
  ok?: boolean;
  status: 'VALID' | 'ALREADY_REDEEMED' | 'EXPIRED' | 'INVALID' | 'REDEEMED' | 'UNAUTHORIZED';
  message: string;
  card: ScratchCard | null;
  customer: { id: string; name: string; phone: string } | null;
  redemption: ScratchRedemption | null;
}

export interface Purchase {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  invoiceNumber?: string;
  purchaseAmount?: number;
  amount: number;
  itemsSummary: string;
  couponCode: string | null;
  discountApplied: number;
  rewardsEarned?: string;
  recordedBy: string;
  createdAt: string;
}

export type CampaignCategory =
  | 'Festival'
  | 'Exclusive'
  | 'Birthday'
  | 'VIP'
  | 'Limited-Time';

export interface Campaign {
  id: string;
  name: string;
  title?: string;
  description?: string;
  category?: CampaignCategory;
  channel: 'WhatsApp' | 'QR Counter' | 'In-Store';
  defaultRewardId: RewardId;
  discountType?: CouponDiscountType;
  discountValue?: number;
  minimumPurchase?: number;
  maximumDiscount?: number;
  terms?: string;
  startDate?: string;
  expiryDate?: string;
  expiryDays: number;
  active: boolean;
  status?: 'Active' | 'Paused' | 'Expired';
  allowDuplicateClaim?: boolean;
  targetSegment?: 'ALL' | CustomerSegment;
  issuedCount: number;
  redeemedCount: number;
  createdAt: string;
}

export type NotificationCategory =
  | 'coupon'
  | 'scratch_card'
  | 'expiry'
  | 'offer'
  | 'purchase'
  | 'reward';

export interface CustomerNotification {
  id: string;
  customerId: string;
  title: string;
  message: string;
  category: NotificationCategory;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actor: string;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface NewsletterSubscription {
  id: string;
  customerName: string;
  whatsappNumber: string;
  consentGiven: boolean;
  consentTimestamp: string;
  unsubscribed: boolean;
  unsubscribedAt: string | null;
  source: string;
}

export interface StoreSettings {
  shopName: string;
  shopTagline: string;
  whatsappShopNumber: string;
  contactNumber?: string;
  businessEmail?: string;
  storeAddress: string;
  openingHours?: string;
  footerLogoUrl?: string;
  footerDescription?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  footerStyle?: FooterStyle;
  footerPromoText?: string;
  defaultExpiryDays: number;
  scratchThreshold: number;
  gasConfigured: boolean;
  databaseMode?: 'supabase' | 'local-json';
}

export interface AdminKPIs {
  totalCustomers: number;
  whatsappOptInCount: number;
  repeatCustomers: number;
  totalRevenue: number;
  avgOrderValue: number;
  couponsIssued: number;
  couponsScratched: number;
  couponsRedeemed: number;
  redemptionRate: number;
}

export interface AdminDashboardData {
  kpis: AdminKPIs;
  customers: Customer[];
  coupons: Coupon[];
  scratchCards: ScratchCard[];
  redemptions: ScratchRedemption[];
  purchases: Purchase[];
  campaigns: Campaign[];
  notifications: CustomerNotification[];
  newsletterSubscribers?: NewsletterSubscription[];
  settings: StoreSettings;
  auditLogs: AuditLog[];
}

export interface PublicConfig {
  shopName: string;
  shopTagline: string;
  storeAddress: string;
  whatsappShopNumber: string;
  contactNumber: string;
  businessEmail: string;
  openingHours: string;
  footerLogoUrl: string;
  footerDescription: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  footerStyle: FooterStyle;
  footerPromoText: string;
  rewardTiers: RewardTier[];
  clubMemberCount: number;
  activeCampaignName: string;
  activeOffers: Campaign[];
}

export interface AdminAuthStatus {
  authenticated: boolean;
  setupRequired: boolean;
  envPasswordConfigured: boolean;
  cashierConfigured?: boolean;
  actor: string | null;
  role?: StaffRole | null;
}

export interface CustomerPortalStats {
  totalCoupons: number;
  activeCoupons: number;
  redeemedCoupons: number;
  totalRewardsEarned: number;
  availableScratchCards: number;
}

export interface CustomerPortalData {
  profile: CustomerProfile;
  stats: CustomerPortalStats;
  coupons: Coupon[];
  scratchCards: ScratchCard[];
  purchases: Purchase[];
  offers: Array<Campaign & { claimed: boolean }>;
  notifications: CustomerNotification[];
  unreadNotifications: number;
  storeSettings: {
    shopName: string;
    shopTagline: string;
    whatsappShopNumber: string;
    storeAddress: string;
  };
}
