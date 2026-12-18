import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { forwardToGas, isGasBridgeEnabled } from './server/gasBridge.ts';
import {
  adminBulkIssueCoupons,
  adminBulkIssueScratchCards,
  adminCreateCampaign,
  adminIssueCoupon,
  adminIssueScratchCard,
  adminRecordPurchase,
  adminRedeemScratchCardLocal,
  adminSetCashierPasswordLocal,
  adminSetCustomerBlocked,
  adminToggleCampaign,
  adminUpdateCoupon,
  adminUpdateSettings,
  adminVerifyAndRedeemCoupon,
  adminVerifyScratchCardLocal,
  authenticateAdminPassword,
  changeCustomerPasswordLocal,
  claimCustomerOfferLocal,
  claimInitialAdminPassword,
  customerLoginLocal,
  customerRegisterLocal,
  customerResetPasswordLocal,
  getAdminDashboardData,
  getCustomerPortalDataLocal,
  getPublicCardByCode,
  getPublicConfig,
  getStaffRedemptionsLocal,
  isCashierConfigured,
  isEnvPasswordConfigured,
  isSetupRequired,
  markCardScratched,
  markCustomerNotificationReadLocal,
  readDatabase,
  recordPublicEnquiryLocal,
  registerClubCustomer,
  scratchCustomerCardLocal,
  subscribeNewsletterLocal,
  unsubscribeNewsletterLocal,
  updateCustomerProfileLocal,
  verifyCustomerCardTokenLocal,
  verifyCustomerSessionToken,
  verifySessionToken,
} from './server/store.ts';
import {
  isSupabaseConfigured,
  sbAdminBulkIssueCoupons,
  sbAdminBulkIssueScratchCards,
  sbAdminCreateCampaign,
  sbAdminIssueCoupon,
  sbAdminIssueScratchCard,
  sbAdminRecordPurchase,
  sbAdminRedeemScratchCard,
  sbAdminSetCashierPassword,
  sbAdminSetCustomerBlocked,
  sbAdminToggleCampaign,
  sbAdminUpdateCoupon,
  sbAdminUpdateSettings,
  sbAdminVerifyAndRedeemCoupon,
  sbAdminVerifyScratchCard,
  sbAuthenticateAdminPassword,
  sbChangeCustomerPassword,
  sbClaimCustomerOffer,
  sbClaimInitialAdminPassword,
  sbCustomerLoginAuth,
  sbCustomerRegisterAuth,
  sbGetAdminAuthStatus,
  sbGetAdminDashboardData,
  sbGetCustomerPortalData,
  sbGetGoogleOAuthUrl,
  sbGetPublicCardByCode,
  sbGetPublicConfig,
  sbGetStaffRedemptions,
  sbMarkCardScratched,
  sbMarkCustomerNotificationRead,
  sbRecordPublicEnquiry,
  sbRegisterClubCustomer,
  sbResolveCustomerById,
  sbResolveCustomerFromBearer,
  sbScratchCustomerCard,
  sbSubscribeNewsletter,
  sbUnsubscribeNewsletter,
  sbUpdateCustomerProfile,
  sbVerifyCustomerCardToken,
} from './server/supabaseStore.ts';
import type {
  CampaignCategory,
  CustomerProfile,
  CustomerSegment,
  FooterStyle,
  RewardId,
  StaffRole,
} from './src/types.ts';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

function extractBearerToken(req: express.Request): string | undefined {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return undefined;
  return auth.slice(7).trim();
}

function getSafeOrigin(req: express.Request): string {
  const appUrl = process.env.CUSTOMER_PORTAL_REDIRECT_URL?.trim() || process.env.APP_URL?.trim();
  if (appUrl && /^https?:\/\//i.test(appUrl)) {
    try {
      return new URL(appUrl).origin;
    } catch {
      // ignore invalid URL
    }
  }
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : req.protocol || 'http';
  const host = req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function requireStaff(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const token = extractBearerToken(req);
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Unauthorized. Please sign in to Store Staff Portal.' });
    return;
  }
  res.locals.adminActor = session.actor;
  res.locals.staffRole = session.role;
  next();
}

function requireAdminOnly(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  requireStaff(req, res, () => {
    const role = res.locals.staffRole as StaffRole;
    if (role !== 'admin' && role !== 'super_admin') {
      res.status(403).json({ error: 'Forbidden: Store Admin privileges required.' });
      return;
    }
    next();
  });
}

async function requireCustomer(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Please sign in to your Customer Account.' });
    return;
  }
  try {
    let profile: CustomerProfile;
    if (isSupabaseConfigured()) {
      const session = verifyCustomerSessionToken(token);
      profile = session
        ? await sbResolveCustomerById(session.customerId)
        : await sbResolveCustomerFromBearer(token);
    } else {
      const session = verifyCustomerSessionToken(token);
      if (!session) {
        res.status(401).json({ error: 'Session expired. Please sign in again.' });
        return;
      }
      profile = getCustomerPortalDataLocal(session.customerId).profile;
    }

    if (profile.isBlocked) {
      res.status(403).json({
        error: 'Your account has been deactivated by store administration. Contact store support.',
      });
      return;
    }
    res.locals.customerProfile = profile;
    res.locals.customerToken = token;
    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Invalid or expired customer session.',
    });
  }
}

/* --------------------------------------------------------------------------
   Public Endpoints
   -------------------------------------------------------------------------- */
app.get('/api/health', async (_req, res) => {
  try {
    const useSupabase = isSupabaseConfigured();
    const cfg = useSupabase ? await sbGetPublicConfig() : getPublicConfig();
    res.json({
      ok: true,
      mode: useSupabase ? 'supabase' : isGasBridgeEnabled() ? 'gas-bridge' : 'local-json',
      shopName: cfg.shopName,
      whatsappShopNumber: cfg.whatsappShopNumber,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Health check failed.' });
  }
});

app.get('/api/public/config', async (_req, res) => {
  try {
    const cfg = isSupabaseConfigured() ? await sbGetPublicConfig() : getPublicConfig();
    res.json(cfg);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to load store configuration.' });
  }
});

app.post('/api/public/register', async (req, res) => {
  try {
    const body = req.body as {
      name?: string;
      phone?: string;
      city?: string;
      birthday?: string;
      gender?: string;
      favoriteCategory?: string;
      password?: string;
      whatsappOptIn?: boolean;
      privacyAccepted?: boolean;
      registrationSource?: string;
    };

    const payload = {
      name: String(body.name || ''),
      phone: String(body.phone || ''),
      city: body.city ? String(body.city) : undefined,
      birthday: body.birthday ? String(body.birthday) : undefined,
      gender: body.gender ? String(body.gender) : undefined,
      favoriteCategory: body.favoriteCategory ? String(body.favoriteCategory) : undefined,
      password: body.password ? String(body.password) : undefined,
      whatsappOptIn: body.whatsappOptIn !== false,
      privacyAccepted: body.privacyAccepted !== false,
      registrationSource: body.registrationSource ? String(body.registrationSource) : 'website_registration',
    };

    const result = isSupabaseConfigured()
      ? await sbRegisterClubCustomer(payload)
      : registerClubCustomer(payload);

    void forwardToGas('register_customer_coupon', {
      customer: result.customer,
      coupon: result.coupon,
    });

    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to register club membership.',
    });
  }
});

app.get('/api/public/card/:code', async (req, res) => {
  try {
    const code = String(req.params.code || '');
    const found = isSupabaseConfigured() ? await sbGetPublicCardByCode(code) : getPublicCardByCode(code);
    if (!found) {
      res.status(404).json({ error: 'Scratch card coupon not found.' });
      return;
    }
    res.json(found);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to fetch card.' });
  }
});

app.post('/api/public/card/:code/scratch', async (req, res) => {
  try {
    const code = String(req.params.code || '');
    const coupon = isSupabaseConfigured() ? await sbMarkCardScratched(code) : markCardScratched(code);
    void forwardToGas('scratch_card', { code: coupon.code, scratchedAt: coupon.scratchedAt });
    res.json({ coupon });
  } catch (err) {
    res.status(404).json({
      error: err instanceof Error ? err.message : 'Coupon not found.',
    });
  }
});

app.post('/api/public/newsletter/subscribe', async (req, res) => {
  try {
    const body = req.body as {
      customerName?: string;
      whatsappNumber?: string;
      consentGiven?: boolean;
      source?: string;
    };
    const input = {
      customerName: String(body.customerName || ''),
      whatsappNumber: String(body.whatsappNumber || ''),
      consentGiven: Boolean(body.consentGiven),
      source: body.source ? String(body.source) : 'footer',
    };
    const result = isSupabaseConfigured()
      ? await sbSubscribeNewsletter(input)
      : subscribeNewsletterLocal(input);
    res.status(201).json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to subscribe to WhatsApp updates.';
    res.status(msg.toLowerCase().includes('already subscribed') ? 409 : 400).json({ error: msg });
  }
});

app.post('/api/public/newsletter/unsubscribe', async (req, res) => {
  try {
    const body = req.body as { whatsappNumber?: string };
    const whatsappNumber = String(body.whatsappNumber || '');
    const result = isSupabaseConfigured()
      ? await sbUnsubscribeNewsletter(whatsappNumber)
      : unsubscribeNewsletterLocal(whatsappNumber);
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to unsubscribe.',
    });
  }
});

app.post('/api/public/enquiry', async (req, res) => {
  try {
    const body = req.body as {
      name?: string;
      phone?: string;
      email?: string;
      message?: string;
    };
    const payload = {
      name: String(body.name || ''),
      phone: body.phone ? String(body.phone) : undefined,
      email: body.email ? String(body.email) : undefined,
      message: String(body.message || ''),
    };
    const result = isSupabaseConfigured()
      ? await sbRecordPublicEnquiry(payload)
      : recordPublicEnquiryLocal(payload);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to submit enquiry.',
    });
  }
});

/* --------------------------------------------------------------------------
   Customer Portal Authentication & Account Routes
   -------------------------------------------------------------------------- */
app.get('/api/customer/auth/google-url', (req, res) => {
  if (!isSupabaseConfigured()) {
    res.json({ enabled: false, url: null });
    return;
  }
  try {
    const redirectTo = `${getSafeOrigin(req)}/account`;
    res.json({ enabled: true, url: sbGetGoogleOAuthUrl(redirectTo) });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Google login unavailable.' });
  }
});

app.post('/api/customer/auth/register', async (req, res) => {
  try {
    const body = req.body as {
      fullName?: string;
      whatsappNumber?: string;
      email?: string;
      password?: string;
    };
    const payload = {
      fullName: String(body.fullName || ''),
      whatsappNumber: String(body.whatsappNumber || ''),
      email: body.email ? String(body.email) : undefined,
      password: String(body.password || ''),
    };
    const result = isSupabaseConfigured()
      ? await sbCustomerRegisterAuth(payload)
      : customerRegisterLocal(payload);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to register customer account.',
    });
  }
});

app.post('/api/customer/auth/login', async (req, res) => {
  try {
    const body = req.body as { whatsappNumber?: string; identifier?: string; password?: string };
    const payload = {
      whatsappNumber: String(body.whatsappNumber ?? body.identifier ?? ''),
      password: String(body.password || ''),
    };
    const result = isSupabaseConfigured()
      ? await sbCustomerLoginAuth(payload)
      : customerLoginLocal(payload);
    res.json(result);
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Invalid login credentials.',
    });
  }
});

app.post('/api/customer/auth/forgot-password', async (req, res) => {
  try {
    const body = req.body as {
      whatsappNumber?: string;
      newPassword?: string;
    };
    const cleanPhone = String(body.whatsappNumber || '').replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      res.status(400).json({ error: 'Enter your registered 10-digit WhatsApp number.' });
      return;
    }

    if (isSupabaseConfigured()) {
      res.status(400).json({
        error:
          'For account security, please contact Pari Collection store desk on WhatsApp to reset the password linked to your number.',
      });
      return;
    }

    const result = customerResetPasswordLocal({
      whatsappNumber: cleanPhone,
      newPassword: String(body.newPassword || ''),
    });
    res.json({
      ...result,
      mode: 'instant-verified',
      message: 'Password reset successfully. Sign in with your WhatsApp number and new password.',
    });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Password recovery failed.',
    });
  }
});

app.get('/api/customer/auth/session', requireCustomer, (_req, res) => {
  res.json({ profile: res.locals.customerProfile });
});

app.post('/api/customer/auth/change-password', requireCustomer, async (req, res) => {
  try {
    const profile = res.locals.customerProfile as CustomerProfile;
    const token = String(res.locals.customerToken || '');
    const body = req.body as { currentPassword?: string; newPassword?: string };
    const newPassword = String(body.newPassword || '');

    if (isSupabaseConfigured()) {
      await sbChangeCustomerPassword(token, newPassword);
    } else {
      changeCustomerPasswordLocal(profile.customerId, String(body.currentPassword || ''), newPassword);
    }
    res.json({ ok: true, message: 'Password updated successfully.' });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to change password.',
    });
  }
});

app.get('/api/customer/portal', requireCustomer, async (_req, res) => {
  try {
    const profile = res.locals.customerProfile as CustomerProfile;
    const data = isSupabaseConfigured()
      ? await sbGetCustomerPortalData(profile)
      : getCustomerPortalDataLocal(profile.customerId);
    res.json(data);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to load customer portal.',
    });
  }
});

app.post('/api/customer/scratch-cards/:code/scratch', requireCustomer, async (req, res) => {
  try {
    const profile = res.locals.customerProfile as CustomerProfile;
    const code = String(req.params.code || '');
    const scratchCard = isSupabaseConfigured()
      ? await sbScratchCustomerCard(profile.customerId, code)
      : scratchCustomerCardLocal(profile.customerId, code);
    res.json({ scratchCard });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to scratch card.',
    });
  }
});

app.get('/api/customer/scratch-cards/verify-token/:token', requireCustomer, async (req, res) => {
  try {
    const profile = res.locals.customerProfile as CustomerProfile;
    const token = String(req.params.token || '');
    const result = isSupabaseConfigured()
      ? await sbVerifyCustomerCardToken(token, profile.customerId)
      : verifyCustomerCardTokenLocal(token, profile.customerId);
    res.json(result);
  } catch (err) {
    const statusCode =
      err && typeof err === 'object' && 'statusCode' in err && typeof err.statusCode === 'number'
        ? err.statusCode
        : 404;
    res.status(statusCode).json({
      error: err instanceof Error ? err.message : 'Scratch card not found.',
    });
  }
});

app.post('/api/customer/offers/:id/claim', requireCustomer, async (req, res) => {
  try {
    const profile = res.locals.customerProfile as CustomerProfile;
    const campaignId = String(req.params.id || '');
    const coupon = isSupabaseConfigured()
      ? await sbClaimCustomerOffer(profile, campaignId)
      : claimCustomerOfferLocal(profile.customerId, campaignId);
    res.status(201).json({ coupon });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to claim offer.',
    });
  }
});

app.patch('/api/customer/profile', requireCustomer, async (req, res) => {
  try {
    const currentProfile = res.locals.customerProfile as CustomerProfile;
    const token = String(res.locals.customerToken || '');
    const body = req.body as {
      fullName?: string;
      whatsappNumber?: string;
      email?: string;
      birthday?: string;
      city?: string;
    };
    const payload = {
      fullName: body.fullName !== undefined ? String(body.fullName) : undefined,
      whatsappNumber: body.whatsappNumber !== undefined ? String(body.whatsappNumber) : undefined,
      email: body.email !== undefined ? String(body.email) : undefined,
      birthday: body.birthday !== undefined ? String(body.birthday) : undefined,
      city: body.city !== undefined ? String(body.city) : undefined,
    };
    const profile = isSupabaseConfigured()
      ? await sbUpdateCustomerProfile(currentProfile, payload, token)
      : updateCustomerProfileLocal(currentProfile.customerId, payload);
    res.json({ profile });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to update profile.',
    });
  }
});

app.post('/api/customer/notifications/:id/read', requireCustomer, async (req, res) => {
  try {
    const profile = res.locals.customerProfile as CustomerProfile;
    const notifId = String(req.params.id || '');
    if (isSupabaseConfigured()) {
      await sbMarkCustomerNotificationRead(profile.customerId, notifId);
    } else {
      markCustomerNotificationReadLocal(profile.customerId, notifId);
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Unable to mark notification as read.',
    });
  }
});

/* --------------------------------------------------------------------------
   Admin Authentication Routes
   -------------------------------------------------------------------------- */
app.get('/api/admin/auth/status', async (req, res) => {
  try {
    const session = verifySessionToken(extractBearerToken(req));
    if (isSupabaseConfigured()) {
      res.json(await sbGetAdminAuthStatus(session));
      return;
    }
    const db = readDatabase();
    res.json({
      authenticated: Boolean(session),
      setupRequired: isSetupRequired(db),
      envPasswordConfigured: isEnvPasswordConfigured(),
      cashierConfigured: isCashierConfigured(db),
      actor: session?.actor || null,
      role: session?.role || null,
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Auth check failed.' });
  }
});

app.post('/api/admin/auth/setup', async (req, res) => {
  try {
    const { password } = req.body as { password?: string };
    const result = isSupabaseConfigured()
      ? await sbClaimInitialAdminPassword(String(password || ''))
      : claimInitialAdminPassword(String(password || ''));
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Admin setup failed.',
    });
  }
});

app.post('/api/admin/auth/login', async (req, res) => {
  try {
    const { password, role } = req.body as { password?: string; role?: StaffRole };
    const requestedRole: StaffRole =
      role === 'cashier' ? 'cashier' : role === 'super_admin' ? 'super_admin' : 'admin';
    const result = isSupabaseConfigured()
      ? await sbAuthenticateAdminPassword(String(password || ''), requestedRole)
      : authenticateAdminPassword(String(password || ''), requestedRole);
    if (!result) {
      res.status(401).json({
        error:
          requestedRole === 'cashier'
            ? 'Incorrect cashier counter passcode.'
            : requestedRole === 'super_admin'
              ? 'Incorrect super admin password.'
              : 'Incorrect store admin password.',
      });
      return;
    }
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Sign-in failed.' });
  }
});

app.post('/api/admin/auth/logout', (_req, res) => {
  res.json({ ok: true });
});

/* --------------------------------------------------------------------------
   Protected Admin & Cashier CRM Routes
   -------------------------------------------------------------------------- */
app.get('/api/admin/dashboard', requireAdminOnly, async (_req, res) => {
  try {
    const data = isSupabaseConfigured() ? await sbGetAdminDashboardData() : getAdminDashboardData();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load dashboard.' });
  }
});

app.get('/api/admin/redemptions', requireStaff, async (_req, res) => {
  try {
    const data = isSupabaseConfigured() ? await sbGetStaffRedemptions() : getStaffRedemptionsLocal();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to load redemption ledger.' });
  }
});

app.patch('/api/admin/customers/:id/status', requireAdminOnly, async (req, res) => {
  try {
    const customerId = String(req.params.id || '');
    const body = req.body as { isBlocked?: boolean };
    const actor = String(res.locals.adminActor || 'Store Admin');
    const customer = isSupabaseConfigured()
      ? await sbAdminSetCustomerBlocked(customerId, Boolean(body.isBlocked), actor)
      : adminSetCustomerBlocked(customerId, Boolean(body.isBlocked), actor);
    res.json({ customer });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to update customer account status.',
    });
  }
});

app.post('/api/admin/scratch-cards/issue', requireAdminOnly, async (req, res) => {
  try {
    const body = req.body as {
      customerId?: string;
      rewardId?: RewardId | 'random';
      expiryDate?: string;
      campaignId?: string;
    };
    const input = {
      customerId: String(body.customerId || ''),
      rewardId: body.rewardId || 'random',
      expiryDate: body.expiryDate ? String(body.expiryDate) : undefined,
      campaignId: body.campaignId ? String(body.campaignId) : undefined,
      actor: String(res.locals.adminActor || 'Store Admin'),
    };
    const scratchCard = isSupabaseConfigured()
      ? await sbAdminIssueScratchCard(input)
      : adminIssueScratchCard(input);
    res.status(201).json({ scratchCard });
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to issue scratch card.',
    });
  }
});

app.post('/api/admin/scratch-cards/bulk-issue', requireAdminOnly, async (req, res) => {
  try {
    const body = req.body as {
      customerIds?: unknown;
      targetSegment?: 'ALL' | CustomerSegment;
      rewardId?: string;
      expiryDate?: string;
      campaignId?: string;
    };
    const customerIds = Array.isArray(body.customerIds)
      ? body.customerIds.filter((id): id is string => typeof id === 'string')
      : undefined;
    const rewardId = VALID_BULK_REWARDS.has(String(body.rewardId || ''))
      ? (String(body.rewardId) as RewardId | 'random')
      : 'random';

    const input = {
      customerIds,
      targetSegment: body.targetSegment || 'ALL',
      rewardId,
      expiryDate: body.expiryDate ? String(body.expiryDate) : undefined,
      campaignId: body.campaignId ? String(body.campaignId) : undefined,
      actor: String(res.locals.adminActor || 'Store Admin'),
    };
    const result = isSupabaseConfigured()
      ? await sbAdminBulkIssueScratchCards(input)
      : adminBulkIssueScratchCards(input);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to bulk issue scratch cards.',
    });
  }
});

app.post('/api/admin/scratch-cards/verify', requireStaff, async (req, res) => {
  try {
    const body = req.body as { code?: string; token?: string };
    const codeOrToken = String(body.token || body.code || '');
    const result = isSupabaseConfigured()
      ? await sbAdminVerifyScratchCard(codeOrToken)
      : adminVerifyScratchCardLocal(codeOrToken);
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Scratch card verification failed.',
    });
  }
});

app.post('/api/admin/scratch-cards/redeem', requireStaff, async (req, res) => {
  try {
    const body = req.body as { code?: string; token?: string; notes?: string };
    const staffRole = (res.locals.staffRole as StaffRole) || 'cashier';
    const input = {
      code: String(body.token || body.code || ''),
      actor: String(res.locals.adminActor || 'Store Staff'),
      role: staffRole,
      notes: body.notes ? String(body.notes) : undefined,
    };
    const result = isSupabaseConfigured()
      ? await sbAdminRedeemScratchCard(input)
      : adminRedeemScratchCardLocal(input);

    if (result.status === 'UNAUTHORIZED') {
      res.status(403).json({ ...result, error: result.message });
      return;
    }
    if (result.status === 'ALREADY_REDEEMED') {
      res.status(409).json({ ...result, error: result.message });
      return;
    }
    if (result.status === 'EXPIRED') {
      res.status(400).json({ ...result, error: result.message });
      return;
    }
    if (result.status === 'INVALID') {
      res.status(404).json({ ...result, error: result.message });
      return;
    }
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Scratch card redemption failed.',
    });
  }
});

app.post('/api/admin/coupons/issue', requireAdminOnly, async (req, res) => {
  try {
    const body = req.body as {
      customerName?: string;
      customerPhone?: string;
      customerId?: string;
      rewardId?: RewardId;
      title?: string;
      minSpend?: number;
      maximumDiscount?: number;
      terms?: string;
      expiryDate?: string;
      campaignId?: string;
    };
    const input = {
      customerName: String(body.customerName || ''),
      customerPhone: body.customerPhone ? String(body.customerPhone) : undefined,
      customerId: body.customerId ? String(body.customerId) : undefined,
      rewardId: body.rewardId || 'off100',
      title: body.title ? String(body.title) : undefined,
      minSpend: typeof body.minSpend === 'number' ? body.minSpend : undefined,
      maximumDiscount: typeof body.maximumDiscount === 'number' ? body.maximumDiscount : undefined,
      terms: body.terms ? String(body.terms) : undefined,
      expiryDate: body.expiryDate ? String(body.expiryDate) : undefined,
      campaignId: body.campaignId ? String(body.campaignId) : undefined,
      actor: String(res.locals.adminActor || 'Store Admin'),
    };
    const coupon = isSupabaseConfigured() ? await sbAdminIssueCoupon(input) : adminIssueCoupon(input);

    void forwardToGas('issue_coupon', { coupon });
    res.status(201).json({ coupon });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to issue coupon.' });
  }
});

const VALID_BULK_REWARDS = new Set([
  'random',
  'off50',
  'off100',
  'off150',
  'pct5',
  'pct10',
  'special_gift',
  'next_coupon',
]);

app.post('/api/admin/coupons/bulk-issue', requireAdminOnly, async (req, res) => {
  try {
    const body = req.body as {
      customerIds?: unknown;
      rewardId?: string;
      expiryDate?: string;
      campaignId?: string;
      skipIfActive?: boolean;
    };
    const customerIds = Array.isArray(body.customerIds)
      ? body.customerIds.filter((id): id is string => typeof id === 'string')
      : [];
    const rewardId = VALID_BULK_REWARDS.has(String(body.rewardId || ''))
      ? (String(body.rewardId) as RewardId | 'random')
      : 'random';

    const input = {
      customerIds,
      rewardId,
      expiryDate: body.expiryDate ? String(body.expiryDate) : undefined,
      campaignId: body.campaignId ? String(body.campaignId) : undefined,
      skipIfActive: Boolean(body.skipIfActive),
      actor: String(res.locals.adminActor || 'Store Admin'),
    };

    const result = isSupabaseConfigured()
      ? await sbAdminBulkIssueCoupons(input)
      : adminBulkIssueCoupons(input);

    if (result.issued.length > 0) {
      void forwardToGas('bulk_issue_coupons', { coupons: result.issued });
    }
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Bulk issue failed.' });
  }
});

app.post('/api/admin/coupons/verify-redeem', requireStaff, async (req, res) => {
  try {
    const body = req.body as {
      code?: string;
      staffName?: string;
      billAmount?: number;
      confirmRedeem?: boolean;
    };
    const input = {
      code: String(body.code || ''),
      staffName: String(body.staffName || ''),
      billAmount: body.billAmount,
      confirmRedeem: Boolean(body.confirmRedeem),
      actor: String(res.locals.adminActor || 'Store Admin'),
    };
    const result = isSupabaseConfigured()
      ? await sbAdminVerifyAndRedeemCoupon(input)
      : adminVerifyAndRedeemCoupon(input);

    if (result.coupon && body.confirmRedeem) {
      void forwardToGas('redeem_coupon', { coupon: result.coupon });
    }
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Coupon verification failed.' });
  }
});

app.patch('/api/admin/coupons/:code', requireAdminOnly, async (req, res) => {
  try {
    const body = req.body as {
      expiryDate?: string;
      customerName?: string;
      rewardId?: RewardId;
    };
    const input = {
      code: String(req.params.code || ''),
      expiryDate: body.expiryDate,
      customerName: body.customerName,
      rewardId: body.rewardId,
      actor: String(res.locals.adminActor || 'Store Admin'),
    };
    const coupon = isSupabaseConfigured() ? await sbAdminUpdateCoupon(input) : adminUpdateCoupon(input);

    void forwardToGas('update_coupon', { coupon });
    res.json({ coupon });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update coupon.' });
  }
});

app.post('/api/admin/purchases', requireAdminOnly, async (req, res) => {
  try {
    const body = req.body as {
      customerPhone?: string;
      customerName?: string;
      amount?: number;
      invoiceNumber?: string;
      itemsSummary?: string;
      couponCode?: string;
      rewardsEarned?: string;
      staffName?: string;
    };
    const input = {
      customerPhone: String(body.customerPhone || ''),
      customerName: body.customerName ? String(body.customerName) : undefined,
      amount: Number(body.amount),
      invoiceNumber: body.invoiceNumber ? String(body.invoiceNumber) : undefined,
      itemsSummary: String(body.itemsSummary || ''),
      couponCode: body.couponCode ? String(body.couponCode) : undefined,
      rewardsEarned: body.rewardsEarned ? String(body.rewardsEarned) : undefined,
      staffName: String(body.staffName || res.locals.adminActor || 'Billing Desk'),
    };
    const purchase = isSupabaseConfigured() ? await sbAdminRecordPurchase(input) : adminRecordPurchase(input);

    void forwardToGas('record_purchase', { purchase });
    res.status(201).json({ purchase });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to record purchase.' });
  }
});

app.post('/api/admin/campaigns', requireAdminOnly, async (req, res) => {
  try {
    const body = req.body as {
      name?: string;
      title?: string;
      description?: string;
      category?: CampaignCategory;
      channel?: 'WhatsApp' | 'QR Counter' | 'In-Store';
      defaultRewardId?: RewardId;
      expiryDays?: number;
      allowDuplicateClaim?: boolean;
      targetSegment?: 'ALL' | CustomerSegment;
      notifyCustomers?: boolean;
    };
    if (!body.name?.trim()) {
      res.status(400).json({ error: 'Campaign name is required.' });
      return;
    }
    const input = {
      name: body.name,
      title: body.title ? String(body.title) : undefined,
      description: body.description ? String(body.description) : undefined,
      category: body.category || 'Festival',
      channel: body.channel || 'WhatsApp',
      defaultRewardId: body.defaultRewardId || 'off100',
      expiryDays: Number(body.expiryDays) || 14,
      allowDuplicateClaim: Boolean(body.allowDuplicateClaim),
      targetSegment: body.targetSegment || 'ALL',
      notifyCustomers: body.notifyCustomers !== false,
      actor: String(res.locals.adminActor || 'Store Admin'),
    };
    const campaign = isSupabaseConfigured()
      ? await sbAdminCreateCampaign(input)
      : adminCreateCampaign(input);

    void forwardToGas('create_campaign', { campaign });
    res.status(201).json({ campaign });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to create campaign.' });
  }
});

app.patch('/api/admin/campaigns/:id/toggle', requireAdminOnly, async (req, res) => {
  try {
    const id = String(req.params.id || '');
    const actor = String(res.locals.adminActor || 'Store Admin');
    const campaign = isSupabaseConfigured()
      ? await sbAdminToggleCampaign(id, actor)
      : adminToggleCampaign(id, actor);
    res.json({ campaign });
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Campaign not found.' });
  }
});

app.patch('/api/admin/settings', requireAdminOnly, async (req, res) => {
  try {
    const body = req.body as Partial<{
      shopName: string;
      shopTagline: string;
      whatsappShopNumber: string;
      contactNumber: string;
      businessEmail: string;
      storeAddress: string;
      openingHours: string;
      footerLogoUrl: string;
      footerDescription: string;
      facebookUrl: string;
      instagramUrl: string;
      youtubeUrl: string;
      footerStyle: FooterStyle;
      footerPromoText: string;
      defaultExpiryDays: number;
    }>;
    const actor = String(res.locals.adminActor || 'Store Admin');
    const settings = isSupabaseConfigured()
      ? await sbAdminUpdateSettings(body, actor)
      : adminUpdateSettings(body, actor);
    void forwardToGas('update_settings', { settings });
    res.json({ settings });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update settings.' });
  }
});

app.post('/api/admin/settings/cashier-password', requireAdminOnly, async (req, res) => {
  try {
    const { password } = req.body as { password?: string };
    const actor = String(res.locals.adminActor || 'Store Admin');
    if (isSupabaseConfigured()) {
      await sbAdminSetCashierPassword(String(password || ''), actor);
    } else {
      adminSetCashierPasswordLocal(String(password || ''), actor);
    }
    res.json({ ok: true, message: 'Cashier counter passcode updated successfully.' });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update cashier passcode.' });
  }
});

app.post('/api/admin/gas/sync', requireAdminOnly, async (_req, res) => {
  const snapshot = isSupabaseConfigured() ? await sbGetAdminDashboardData() : getAdminDashboardData();
  const result = await forwardToGas('full_sync', {
    customers: snapshot.customers,
    coupons: snapshot.coupons,
    purchases: snapshot.purchases,
    campaigns: snapshot.campaigns,
    settings: snapshot.settings,
  });
  res.json(result);
});

/* --------------------------------------------------------------------------
   Vite Dev Middleware / Static Production Assets
   -------------------------------------------------------------------------- */
async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pari Collection CRM running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
