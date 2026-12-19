import type {
  AdminAuthStatus,
  AdminDashboardData,
  Campaign,
  CampaignCategory,
  Coupon,
  Customer,
  CustomerPortalData,
  CustomerProfile,
  CustomerSegment,
  NewsletterSubscription,
  PublicConfig,
  Purchase,
  RewardId,
  ScratchCard,
  ScratchRedemption,
  ScratchVerifyResult,
  StaffRole,
  StoreSettings,
} from './types.ts';

// Keep admin tokens strictly in memory; customer token stays in memory unless the user opts into "Remember me"
const CUSTOMER_SESSION_STORAGE_KEY = 'pari_customer_session_token';
let inMemoryToken: string | null = null;
let inMemoryCustomerToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export function setCustomerToken(token: string | null, rememberMe?: boolean): void {
  inMemoryCustomerToken = token;
  if (typeof window === 'undefined') return;
  try {
    if (!token) {
      window.localStorage.removeItem(CUSTOMER_SESSION_STORAGE_KEY);
    } else if (rememberMe === true) {
      window.localStorage.setItem(CUSTOMER_SESSION_STORAGE_KEY, token);
    } else if (rememberMe === false) {
      window.localStorage.removeItem(CUSTOMER_SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted iframes/private browsing
  }
}

export function getCustomerToken(): string | null {
  return inMemoryCustomerToken;
}

export function getStoredCustomerToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(CUSTOMER_SESSION_STORAGE_KEY);
    return saved && saved.trim() ? saved.trim() : null;
  } catch {
    return null;
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}, tokenOverride?: string | null): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const activeToken = tokenOverride !== undefined ? tokenOverride : inMemoryToken;
  if (activeToken) {
    headers.set('Authorization', `Bearer ${activeToken}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status})`);
  }
  return payload;
}

async function requestCustomerJson<T>(url: string, options: RequestInit = {}, tokenOverride?: string): Promise<T> {
  return requestJson<T>(url, options, tokenOverride ?? inMemoryCustomerToken);
}

export const api = {
  getPublicConfig(): Promise<PublicConfig> {
    return requestJson<PublicConfig>('/api/public/config', {}, null);
  },

  registerClubCustomer(input: {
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
    token?: string;
    profile?: CustomerProfile;
  }> {
    return requestJson('/api/public/register', {
      method: 'POST',
      body: JSON.stringify(input),
    }, null);
  },

  getPublicCard(code: string): Promise<{ coupon: Coupon; settings: StoreSettings }> {
    return requestJson(`/api/public/card/${encodeURIComponent(code)}`, {}, null);
  },

  markCardScratched(code: string): Promise<{ coupon: Coupon }> {
    return requestJson(`/api/public/card/${encodeURIComponent(code)}/scratch`, {
      method: 'POST',
    }, null);
  },

  subscribeNewsletter(input: {
    customerName: string;
    whatsappNumber: string;
    consentGiven: boolean;
    source?: string;
  }): Promise<{ subscription: NewsletterSubscription; message: string }> {
    return requestJson(
      '/api/public/newsletter/subscribe',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
      null
    );
  },

  unsubscribeNewsletter(whatsappNumber: string): Promise<{ ok: boolean; message: string }> {
    return requestJson(
      '/api/public/newsletter/unsubscribe',
      {
        method: 'POST',
        body: JSON.stringify({ whatsappNumber }),
      },
      null
    );
  },

  submitPublicEnquiry(input: {
    name: string;
    phone?: string;
    email?: string;
    message: string;
  }): Promise<{ ok: boolean; message: string }> {
    return requestJson(
      '/api/public/enquiry',
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
      null
    );
  },

  // Customer Portal Auth & Data
  getGoogleOAuthUrl(): Promise<{ enabled: boolean; url: string | null }> {
    return requestJson('/api/customer/auth/google-url', {}, null);
  },

  registerCustomerAccount(input: {
    fullName: string;
    whatsappNumber: string;
    email?: string;
    password: string;
  }): Promise<{ token: string; profile: CustomerProfile }> {
    return requestJson('/api/customer/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    }, null);
  },

  loginCustomerAccount(input: {
    whatsappNumber: string;
    password: string;
  }): Promise<{ token: string; profile: CustomerProfile }> {
    return requestJson('/api/customer/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    }, null);
  },

  forgotCustomerPassword(input: {
    whatsappNumber: string;
    newPassword?: string;
  }): Promise<{ ok: boolean; mode: string; message: string }> {
    return requestJson('/api/customer/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify(input),
    }, null);
  },

  resolveCustomerOAuthSession(accessToken: string): Promise<{ profile: CustomerProfile }> {
    return requestCustomerJson('/api/customer/auth/session', {}, accessToken);
  },

  changeCustomerPassword(input: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ ok: boolean; message: string }> {
    return requestCustomerJson('/api/customer/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  getCustomerPortal(): Promise<CustomerPortalData> {
    return requestCustomerJson<CustomerPortalData>('/api/customer/portal');
  },

  scratchPortalCard(code: string): Promise<{ scratchCard: ScratchCard }> {
    return requestCustomerJson(`/api/customer/scratch-cards/${encodeURIComponent(code)}/scratch`, {
      method: 'POST',
    });
  },

  verifyCustomerCardToken(
    token: string
  ): Promise<{ card: ScratchCard; redemption: ScratchRedemption | null }> {
    return requestCustomerJson(
      `/api/customer/scratch-cards/verify-token/${encodeURIComponent(token)}`
    );
  },

  claimOffer(campaignId: string): Promise<{ coupon: Coupon }> {
    return requestCustomerJson(`/api/customer/offers/${encodeURIComponent(campaignId)}/claim`, {
      method: 'POST',
    });
  },

  updateCustomerProfile(input: {
    fullName?: string;
    whatsappNumber?: string;
    email?: string;
    birthday?: string;
    city?: string;
  }): Promise<{ profile: CustomerProfile }> {
    return requestCustomerJson('/api/customer/profile', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  markNotificationRead(id: string): Promise<{ ok: boolean }> {
    return requestCustomerJson(`/api/customer/notifications/${encodeURIComponent(id)}/read`, {
      method: 'POST',
    });
  },

  // Admin & Cashier Auth + CRM
  getAdminAuthStatus(): Promise<AdminAuthStatus> {
    return requestJson<AdminAuthStatus>('/api/admin/auth/status');
  },

  setupAdminPassword(password: string): Promise<{ token: string; actor: string; role: StaffRole }> {
    return requestJson('/api/admin/auth/setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  loginAdmin(password: string, role: StaffRole = 'admin'): Promise<{ token: string; actor: string; role: StaffRole }> {
    return requestJson('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password, role }),
    });
  },

  logoutAdmin(): Promise<{ ok: boolean }> {
    return requestJson('/api/admin/auth/logout', { method: 'POST' });
  },

  getAdminDashboard(): Promise<AdminDashboardData> {
    return requestJson<AdminDashboardData>('/api/admin/dashboard');
  },

  getStaffRedemptions(): Promise<{ redemptions: ScratchRedemption[]; settings: StoreSettings }> {
    return requestJson('/api/admin/redemptions');
  },

  setCustomerBlocked(customerId: string, isBlocked: boolean): Promise<{ customer: Customer }> {
    return requestJson(`/api/admin/customers/${encodeURIComponent(customerId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ isBlocked }),
    });
  },

  issueScratchCard(input: {
    customerId: string;
    rewardId: RewardId | 'random';
    expiryDate?: string;
    campaignId?: string;
  }): Promise<{ scratchCard: ScratchCard }> {
    return requestJson('/api/admin/scratch-cards/issue', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  bulkIssueScratchCards(input: {
    customerIds?: string[];
    targetSegment?: 'ALL' | CustomerSegment;
    rewardId: RewardId | 'random';
    expiryDate?: string;
    campaignId?: string;
  }): Promise<{ issued: ScratchCard[] }> {
    return requestJson('/api/admin/scratch-cards/bulk-issue', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  verifyScratchCard(codeOrToken: string): Promise<ScratchVerifyResult> {
    return requestJson<ScratchVerifyResult>('/api/admin/scratch-cards/verify', {
      method: 'POST',
      body: JSON.stringify({ code: codeOrToken, token: codeOrToken }),
    });
  },

  async redeemScratchCard(input: {
    code: string;
    token?: string;
    notes?: string;
  }): Promise<ScratchVerifyResult> {
    const headers = new Headers({ 'Content-Type': 'application/json' });
    if (inMemoryToken) {
      headers.set('Authorization', `Bearer ${inMemoryToken}`);
    }
    const response = await fetch('/api/admin/scratch-cards/redeem', {
      method: 'POST',
      headers,
      body: JSON.stringify(input),
    });
    const payload = (await response.json().catch(() => ({}))) as ScratchVerifyResult & { error?: string };
    if (!response.ok && !payload.status) {
      throw new Error(payload.error || `Redemption failed (${response.status})`);
    }
    return payload;
  },

  setCashierPassword(password: string): Promise<{ ok: boolean; message: string }> {
    return requestJson('/api/admin/settings/cashier-password', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  issueCoupon(input: {
    customerName: string;
    customerPhone?: string;
    customerId?: string;
    rewardId: RewardId;
    title?: string;
    minSpend?: number;
    maximumDiscount?: number;
    terms?: string;
    expiryDate?: string;
    campaignId?: string;
  }): Promise<{ coupon: Coupon }> {
    return requestJson('/api/admin/coupons/issue', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  bulkIssueCoupons(input: {
    customerIds: string[];
    rewardId: RewardId | 'random';
    expiryDate?: string;
    campaignId?: string;
    skipIfActive?: boolean;
  }): Promise<{ issued: Coupon[]; skippedCount: number }> {
    return requestJson('/api/admin/coupons/bulk-issue', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  verifyOrRedeemCoupon(input: {
    code: string;
    staffName: string;
    billAmount?: number;
    confirmRedeem: boolean;
  }): Promise<{
    status: 'valid' | 'redeemed' | 'expired' | 'not_found';
    coupon: Coupon | null;
    message: string;
  }> {
    return requestJson('/api/admin/coupons/verify-redeem', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  updateCoupon(
    code: string,
    input: { expiryDate?: string; customerName?: string; rewardId?: RewardId }
  ): Promise<{ coupon: Coupon }> {
    return requestJson(`/api/admin/coupons/${encodeURIComponent(code)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  recordPurchase(input: {
    customerPhone: string;
    customerName?: string;
    amount: number;
    invoiceNumber?: string;
    itemsSummary: string;
    couponCode?: string;
    rewardsEarned?: string;
    staffName: string;
  }): Promise<{ purchase: Purchase }> {
    return requestJson('/api/admin/purchases', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  createCampaign(input: {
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
  }): Promise<{ campaign: Campaign }> {
    return requestJson('/api/admin/campaigns', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  toggleCampaign(id: string): Promise<{ campaign: Campaign }> {
    return requestJson(`/api/admin/campaigns/${encodeURIComponent(id)}/toggle`, {
      method: 'PATCH',
    });
  },

  updateSettings(input: Partial<StoreSettings>): Promise<{ settings: StoreSettings }> {
    return requestJson('/api/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  },

  syncToGoogleSheets(): Promise<{ synced: boolean; message?: string }> {
    return requestJson('/api/admin/gas/sync', { method: 'POST' });
  },
};
