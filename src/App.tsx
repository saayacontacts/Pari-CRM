import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Gift, Home, QrCode, ShieldCheck, UserCircle2 } from 'lucide-react';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, getAuthToken, getCustomerToken, getStoredCustomerToken, setCustomerToken } from './api.ts';
import { AdminAuthGate } from './components/admin/AdminAuthGate.tsx';
import { AdminWorkspace, type AdminPageSection } from './components/admin/AdminWorkspace.tsx';
import { Breadcrumbs } from './components/Breadcrumbs.tsx';
import { CashierPortal, type CashierSection } from './components/cashier/CashierPortal.tsx';
import { HomePage } from './components/HomePage.tsx';
import { InfoPages } from './components/InfoPages.tsx';
import { MysteryRewardsSection } from './components/MysteryRewardsSection.tsx';
import { NotFoundPage } from './components/NotFoundPage.tsx';
import { PageMeta } from './components/PageMeta.tsx';
import { CustomerAuthView } from './components/portal/CustomerAuthView.tsx';
import { CustomerPortal, type PortalTab } from './components/portal/CustomerPortal.tsx';
import { PublicFooter } from './components/PublicFooter.tsx';
import { PublicHeader } from './components/PublicHeader.tsx';
import { RegisterPage } from './components/RegisterPage.tsx';
import { ScratchCardPage } from './components/ScratchCardPage.tsx';
import { SuccessPage } from './components/SuccessPage.tsx';
import { VerifyCardPage } from './components/VerifyCardPage.tsx';
import { ROUTES, scratchCardPath } from './routes.ts';
import type { Coupon, Customer, CustomerProfile, Language, PublicConfig, StaffRole } from './types.ts';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pathname]);
  return null;
}

function getPostAuthDestination(state: unknown, fallback: string): string {
  const from = (state as { from?: { pathname?: string; search?: string } } | null)?.from;
  if (from?.pathname && from.pathname !== ROUTES.LOGIN && from.pathname !== ROUTES.REGISTER) {
    return `${from.pathname}${from.search || ''}`;
  }
  return fallback;
}

function ScratchRouteWrapper({
  lang,
  activeCardCode,
}: {
  lang: Language;
  activeCardCode: string;
}) {
  const navigate = useNavigate();
  const { cardCode } = useParams<{ cardCode?: string }>();
  const resolvedCode = (cardCode ? decodeURIComponent(cardCode) : activeCardCode || 'PARI-502481').toUpperCase();

  return (
    <>
      <PageMeta
        title={`Lucky Scratch Card (${resolvedCode}) – Pari Collection`}
        description="Scratch to unwrap your exclusive offline store shopping reward at Pari Collection."
        canonicalPath={ROUTES.SCRATCH}
      />
      <div className="bg-[#FFFCFA] border-b border-[#1F1419]/8">
        <div className="max-w-6xl mx-auto px-4 md:px-7 py-3">
          <Breadcrumbs
            items={[
              { label: 'Home', to: ROUTES.HOME },
              { label: 'Offers', to: ROUTES.OFFERS },
              { label: resolvedCode },
            ]}
          />
        </div>
      </div>
      <ScratchCardPage
        lang={lang}
        cardCode={resolvedCode}
        onGoRegister={() => navigate(ROUTES.REGISTER)}
      />
    </>
  );
}

function VerifyCardRouteWrapper({
  shopName,
  staffActor,
  staffRole,
  customerProfile,
  onStaffAuthenticated,
}: {
  shopName?: string;
  staffActor: string | null;
  staffRole: StaffRole;
  customerProfile: CustomerProfile | null;
  onStaffAuthenticated: (actor: string, role: StaffRole) => void;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { token = '' } = useParams<{ token: string }>();

  return (
    <>
      <PageMeta
        title="Verify Scratch Card – Pari Collection Counter Verification"
        description="Secure QR token verification for Pari Collection scratch cards."
        noIndex
      />
      <VerifyCardPage
        token={decodeURIComponent(token)}
        shopName={shopName}
        staffActor={staffActor}
        staffRole={staffRole}
        customerProfile={customerProfile}
        onStaffAuthenticated={onStaffAuthenticated}
        onGoCustomerLogin={() => navigate(ROUTES.LOGIN, { state: { from: location } })}
        onOpenCashierScanner={() => navigate(ROUTES.CASHIER_SCAN)}
        onGoHome={() => navigate(ROUTES.HOME)}
      />
    </>
  );
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();

  const [activeCardCode, setActiveCardCode] = useState<string>('PARI-502481');
  const [lang] = useState<Language>('en');
  const [publicConfig, setPublicConfig] = useState<PublicConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);

  const [registrationResult, setRegistrationResult] = useState<{
    customer: Customer;
    coupon: Coupon;
    isReturning: boolean;
  } | null>(null);

  // In-memory staff & customer sessions
  const [adminActor, setAdminActor] = useState<string | null>(null);
  const [adminRole, setAdminRole] = useState<StaffRole>('admin');
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [oauthResolving, setOauthResolving] = useState(false);
  const [sessionRestoring, setSessionRestoring] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (window.location.hash.includes('access_token=')) return false;
    return Boolean(getStoredCustomerToken());
  });
  const [portalAuthError, setPortalAuthError] = useState<string | null>(null);

  const loadPublicConfig = useCallback(() => {
    setConfigLoading(true);
    setConfigError(null);
    api
      .getPublicConfig()
      .then((cfg) => setPublicConfig(cfg))
      .catch((err) => {
        setConfigError(err instanceof Error ? err.message : 'Unable to load store configuration.');
      })
      .finally(() => setConfigLoading(false));
  }, []);

  useEffect(() => {
    loadPublicConfig();
  }, [loadPublicConfig]);

  // Legacy query-parameter compatibility (?route=... & ?card=...) for existing QR prints
  useEffect(() => {
    if (location.pathname !== '/') return;
    const params = new URLSearchParams(location.search);
    const card = params.get('card')?.trim().toUpperCase();
    const routeParam = params.get('route')?.trim().toLowerCase();

    if (card) {
      setActiveCardCode(card);
      navigate(scratchCardPath(card), { replace: true });
      return;
    }
    if (!routeParam) return;

    const legacyMap: Record<string, string> = {
      register: ROUTES.REGISTER,
      scratch: ROUTES.OFFERS,
      portal: ROUTES.ACCOUNT,
      admin: ROUTES.ADMIN_DASHBOARD,
      'cashier-scan': ROUTES.CASHIER_SCAN,
      about: ROUTES.ABOUT,
      offers: ROUTES.OFFERS,
      location: ROUTES.STORE_LOCATION,
      contact: ROUTES.CONTACT,
      reviews: ROUTES.REVIEWS,
      faq: ROUTES.FAQ,
      grievance: ROUTES.GRIEVANCE,
      sitemap: ROUTES.SITEMAP,
      privacy: ROUTES.PRIVACY,
      terms: ROUTES.TERMS,
      'refund-policy': ROUTES.REFUND_POLICY,
      'coupon-policy': ROUTES.COUPON_POLICY,
      'shipping-policy': ROUTES.SHIPPING_POLICY,
      disclaimer: ROUTES.DISCLAIMER,
      'cookie-policy': ROUTES.COOKIE_POLICY,
    };

    if (legacyMap[routeParam]) {
      navigate(legacyMap[routeParam], { replace: true });
    }
  }, [location.pathname, location.search, navigate]);

  // Resolve Supabase Google OAuth / Recovery redirect access_token from URL hash into memory
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash.includes('access_token=')) return;

    const hashParams = new URLSearchParams(hash);
    const accessToken = hashParams.get('access_token');
    if (!accessToken) return;

    setOauthResolving(true);
    setPortalAuthError(null);
    api
      .resolveCustomerOAuthSession(accessToken)
      .then((res) => {
        setCustomerToken(accessToken);
        setCustomerProfile(res.profile);
        navigate(ROUTES.ACCOUNT, { replace: true });
      })
      .catch((err) => {
        setCustomerToken(null);
        setPortalAuthError(err instanceof Error ? err.message : 'Unable to complete sign-in.');
        navigate(ROUTES.LOGIN, { replace: true });
      })
      .finally(() => {
        setOauthResolving(false);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.hash = '';
        window.history.replaceState({}, '', cleanUrl.pathname + cleanUrl.search);
      });
  }, [navigate]);

  // Restore remembered customer session from localStorage if valid on the server
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.hash.includes('access_token=')) {
      setSessionRestoring(false);
      return;
    }
    const savedToken = getStoredCustomerToken();
    if (!savedToken) {
      setSessionRestoring(false);
      return;
    }
    let active = true;
    api
      .resolveCustomerOAuthSession(savedToken)
      .then((res) => {
        if (!active) return;
        setCustomerToken(savedToken, true);
        setCustomerProfile(res.profile);
      })
      .catch(() => {
        if (!active) return;
        setCustomerToken(null);
      })
      .finally(() => {
        if (active) setSessionRestoring(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const isCustomerSignedIn = Boolean(customerProfile && getCustomerToken());
  const isStaffSignedIn = Boolean(adminActor && getAuthToken());
  const isAdminSignedIn = isStaffSignedIn && adminRole !== 'cashier';

  function handleRegistered(result: {
    customer: Customer;
    coupon: Coupon;
    isReturning: boolean;
    token?: string;
    profile?: CustomerProfile;
    rememberMe?: boolean;
  }) {
    setRegistrationResult(result);
    setActiveCardCode(result.coupon.code);
    if (result.token && result.profile) {
      setCustomerToken(result.token, Boolean(result.rememberMe));
      setCustomerProfile(result.profile);
      navigate(ROUTES.ACCOUNT, { replace: true });
      return;
    }
    navigate(ROUTES.ACCOUNT, { replace: true });
  }

  function renderCustomerPortalRoute(tab: PortalTab): ReactNode {
    if (sessionRestoring) {
      return (
        <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3 px-4 py-12">
          <div className="w-8 h-8 border-2 border-[#C2185B] border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-[#5C4650]">Restoring your account session...</p>
        </div>
      );
    }
    if (!isCustomerSignedIn || !customerProfile) {
      return <Navigate to={ROUTES.LOGIN} state={{ from: location }} replace />;
    }
    return (
      <CustomerPortal
        initialProfile={customerProfile}
        activeTab={tab}
        onLogout={() => {
          setCustomerToken(null);
          setCustomerProfile(null);
          navigate(ROUTES.LOGIN);
        }}
      />
    );
  }

  function renderAdminRoute(section: AdminPageSection): ReactNode {
    if (!isStaffSignedIn || !adminActor) {
      return <Navigate to={ROUTES.ADMIN_LOGIN} state={{ from: location }} replace />;
    }
    if (adminRole === 'cashier') {
      return <Navigate to={ROUTES.CASHIER_DASHBOARD} replace />;
    }
    return (
      <AdminWorkspace
        section={section}
        actor={adminActor}
        role={adminRole}
        onLogout={() => {
          setAdminActor(null);
          setAdminRole('admin');
          loadPublicConfig();
        }}
      />
    );
  }

  function renderCashierRoute(section: CashierSection): ReactNode {
    if (!isStaffSignedIn || !adminActor) {
      return <Navigate to={ROUTES.CASHIER_LOGIN} state={{ from: location }} replace />;
    }
    return (
      <CashierPortal
        section={section}
        actor={adminActor}
        role={adminRole}
        onStaffAuthenticated={(actorName, roleName) => {
          setAdminActor(actorName);
          setAdminRole(roleName);
        }}
        onLogout={() => {
          setAdminActor(null);
          setAdminRole('admin');
          loadPublicConfig();
        }}
      />
    );
  }

  const inAuthenticatedPortal = location.pathname.startsWith('/account') && isCustomerSignedIn;
  const inAdminWorkspace = location.pathname.startsWith('/admin') && location.pathname !== ROUTES.ADMIN_LOGIN && isAdminSignedIn;
  const inCashierWorkspace =
    location.pathname.startsWith('/cashier') && location.pathname !== ROUTES.CASHIER_LOGIN && isStaffSignedIn;
  const showGlobalFooter = !inAuthenticatedPortal && !inAdminWorkspace && !inCashierWorkspace;

  return (
    <div className="min-h-screen flex flex-col bg-white pb-14 md:pb-0">
      <ScrollToTop />
      <PublicHeader lang={lang} isCustomerLoggedIn={isCustomerSignedIn} />

      <main className="flex-1">
        <Routes>
          {/* Public Store Pages */}
          <Route
            path={ROUTES.HOME}
            element={<HomePage config={publicConfig} lang={lang} />}
          />
          <Route
            path={ROUTES.ABOUT}
            element={<InfoPages mode="about" config={publicConfig} configLoading={configLoading} configError={configError} />}
          />
          <Route
            path={ROUTES.OFFERS}
            element={
              <>
                <PageMeta
                  title="Latest Store Offers & Campaigns – Pari Collection"
                  description="View active store promotions, festive coupon campaigns, and scratch card rewards ready to claim in your Customer Account."
                  canonicalPath={ROUTES.OFFERS}
                />
                <div className="bg-[#FFFCFA] border-b border-[#1F1419]/8">
                  <div className="max-w-6xl mx-auto px-4 md:px-7 py-3">
                    <Breadcrumbs items={[{ label: 'Home', to: ROUTES.HOME }, { label: 'Offers' }]} />
                  </div>
                </div>
                <ScratchCardPage
                  lang={lang}
                  cardCode={activeCardCode}
                  onGoRegister={() => navigate(ROUTES.REGISTER)}
                  rotatingOffers
                  publicConfig={publicConfig}
                />
                <MysteryRewardsSection config={publicConfig} lang={lang} />
              </>
            }
          />
          <Route
            path={ROUTES.STORE_LOCATION}
            element={<InfoPages mode="location" config={publicConfig} configLoading={configLoading} configError={configError} />}
          />
          <Route
            path={ROUTES.CONTACT}
            element={<InfoPages mode="contact" config={publicConfig} configLoading={configLoading} configError={configError} />}
          />
          <Route
            path={ROUTES.REVIEWS}
            element={<InfoPages mode="reviews" config={publicConfig} configLoading={configLoading} configError={configError} />}
          />
          <Route
            path={ROUTES.FAQ}
            element={<InfoPages mode="faq" config={publicConfig} configLoading={configLoading} configError={configError} />}
          />
          <Route
            path={ROUTES.GRIEVANCE}
            element={<InfoPages mode="grievance" config={publicConfig} configLoading={configLoading} configError={configError} />}
          />
          <Route
            path={ROUTES.SITEMAP}
            element={<InfoPages mode="sitemap" config={publicConfig} configLoading={configLoading} configError={configError} />}
          />
          <Route
            path={ROUTES.PRIVACY}
            element={<InfoPages mode="privacy" config={publicConfig} configLoading={configLoading} configError={configError} />}
          />
          <Route
            path={ROUTES.TERMS}
            element={<InfoPages mode="terms" config={publicConfig} configLoading={configLoading} configError={configError} />}
          />
          <Route
            path={ROUTES.REFUND_POLICY}
            element={<InfoPages mode="refund-policy" config={publicConfig} configLoading={configLoading} configError={configError} />}
          />
          <Route
            path={ROUTES.COUPON_POLICY}
            element={<InfoPages mode="coupon-policy" config={publicConfig} configLoading={configLoading} configError={configError} />}
          />
          <Route
            path={ROUTES.SHIPPING_POLICY}
            element={<InfoPages mode="shipping-policy" config={publicConfig} configLoading={configLoading} configError={configError} />}
          />
          <Route
            path={ROUTES.DISCLAIMER}
            element={<InfoPages mode="disclaimer" config={publicConfig} configLoading={configLoading} configError={configError} />}
          />
          <Route
            path={ROUTES.COOKIE_POLICY}
            element={<InfoPages mode="cookie-policy" config={publicConfig} configLoading={configLoading} configError={configError} />}
          />

          {/* Prime Membership, Scratch Cards & QR Verification */}
          <Route
            path={ROUTES.PRIME_MEMBERSHIP}
            element={
              isCustomerSignedIn ? (
                <Navigate to={ROUTES.ACCOUNT} replace />
              ) : (
                <>
                  <PageMeta
                    title="Join Prime Membership & Get Scratch Card – Pari Collection"
                    description="Register in seconds for Pari Collection Prime Membership and unlock your instant pre-assigned Lucky Shopping Scratch Card."
                    canonicalPath={ROUTES.PRIME_MEMBERSHIP}
                  />
                  <div className="bg-[#FFFCFA] border-b border-[#1F1419]/8">
                    <div className="max-w-6xl mx-auto px-4 md:px-7 py-3">
                      <Breadcrumbs items={[{ label: 'Home', to: ROUTES.HOME }, { label: 'Prime Membership' }]} />
                    </div>
                  </div>
                  <RegisterPage
                    lang={lang}
                    onRegistered={handleRegistered}
                    onGoRegister={() => navigate(ROUTES.REGISTER)}
                    onGoLogin={() => navigate(ROUTES.LOGIN)}
                    hideForm
                  />
                </>
              )
            }
          />
          <Route
            path={ROUTES.SUCCESS}
            element={
              registrationResult ? (
                <>
                  <PageMeta
                    title="Prime Membership Pass Issued – Pari Collection"
                    description="Your Pari Collection Member ID and Lucky Shopping Scratch Card are ready."
                    noIndex
                  />
                  <SuccessPage
                    lang={lang}
                    customer={registrationResult.customer}
                    coupon={registrationResult.coupon}
                    isReturning={registrationResult.isReturning}
                    whatsappShopNumber={publicConfig?.whatsappShopNumber || '919876543210'}
                    onOpenScratch={(code) => navigate(scratchCardPath(code))}
                  />
                </>
              ) : (
                <Navigate to={ROUTES.REGISTER} replace />
              )
            }
          />
          <Route path={ROUTES.SCRATCH} element={<Navigate to={ROUTES.OFFERS} replace />} />
          <Route
            path={ROUTES.SCRATCH_CARD}
            element={<ScratchRouteWrapper lang={lang} activeCardCode={activeCardCode} />}
          />
          <Route
            path={ROUTES.VERIFY_CARD}
            element={
              <VerifyCardRouteWrapper
                shopName={publicConfig?.shopName}
                staffActor={adminActor}
                staffRole={adminRole}
                customerProfile={customerProfile}
                onStaffAuthenticated={(actorName, roleName) => {
                  setAdminActor(actorName);
                  setAdminRole(roleName);
                }}
              />
            }
          />

          {/* Customer Authentication Routes */}
          <Route
            path={ROUTES.LOGIN}
            element={
              isCustomerSignedIn ? (
                <Navigate to={getPostAuthDestination(location.state, ROUTES.ACCOUNT)} replace />
              ) : (
                <CustomerAuthView
                  initialMode="login"
                  oauthLoading={oauthResolving}
                  initialError={portalAuthError}
                  onAuthenticated={(profile) => {
                    setPortalAuthError(null);
                    setCustomerProfile(profile);
                    navigate(getPostAuthDestination(location.state, ROUTES.ACCOUNT), { replace: true });
                  }}
                />
              )
            }
          />
          <Route
            path={ROUTES.REGISTER}
            element={
              isCustomerSignedIn ? (
                <Navigate to={getPostAuthDestination(location.state, ROUTES.ACCOUNT)} replace />
              ) : (
                <>
                  <PageMeta
                    title="Customer Registration – Pari Collection"
                    description="Register as a new Pari Collection member to receive your digital Member ID and pre-assigned Lucky Shopping Scratch Card."
                    canonicalPath={ROUTES.REGISTER}
                  />
                  <div className="bg-[#FFFCFA] border-b border-[#1F1419]/8">
                    <div className="max-w-6xl mx-auto px-4 md:px-7 py-3">
                      <Breadcrumbs items={[{ label: 'Home', to: ROUTES.HOME }, { label: 'Customer Registration' }]} />
                    </div>
                  </div>
                  <RegisterPage
                    lang={lang}
                    onRegistered={handleRegistered}
                    onGoLogin={() => navigate(ROUTES.LOGIN)}
                  />
                </>
              )
            }
          />
          <Route
            path={ROUTES.FORGOT_PASSWORD}
            element={
              isCustomerSignedIn ? (
                <Navigate to={ROUTES.ACCOUNT} replace />
              ) : (
                <CustomerAuthView
                  initialMode="forgot"
                  oauthLoading={oauthResolving}
                  initialError={portalAuthError}
                  onAuthenticated={(profile) => {
                    setPortalAuthError(null);
                    setCustomerProfile(profile);
                    navigate(ROUTES.ACCOUNT, { replace: true });
                  }}
                />
              )
            }
          />

          {/* Protected Customer Account Routes */}
          <Route path={ROUTES.ACCOUNT} element={renderCustomerPortalRoute('home')} />
          <Route path={ROUTES.ACCOUNT_PROFILE} element={renderCustomerPortalRoute('profile')} />
          <Route path={ROUTES.ACCOUNT_COUPONS} element={renderCustomerPortalRoute('coupons')} />
          <Route path={ROUTES.ACCOUNT_SCRATCH_CARDS} element={renderCustomerPortalRoute('scratch')} />
          <Route path={ROUTES.ACCOUNT_PURCHASES} element={renderCustomerPortalRoute('purchases')} />
          <Route path={ROUTES.ACCOUNT_NOTIFICATIONS} element={renderCustomerPortalRoute('notifications')} />
          <Route path={ROUTES.ACCOUNT_REWARDS} element={renderCustomerPortalRoute('rewards')} />
          <Route path={ROUTES.ACCOUNT_SUPPORT} element={renderCustomerPortalRoute('support')} />

          {/* Admin Auth & Protected Multi-Page Admin Routes */}
          <Route
            path={ROUTES.ADMIN_LOGIN}
            element={
              isStaffSignedIn ? (
                adminRole === 'cashier' ? (
                  <Navigate to={ROUTES.CASHIER_DASHBOARD} replace />
                ) : (
                  <Navigate to={getPostAuthDestination(location.state, ROUTES.ADMIN_DASHBOARD)} replace />
                )
              ) : (
                <>
                  <PageMeta
                    title="Admin Login – Pari Collection Store CRM"
                    description="Store Admin and Super Admin authentication portal."
                    noIndex
                  />
                  <AdminAuthGate
                    defaultRole="admin"
                    onAuthenticated={(actorName, roleName) => {
                      setAdminActor(actorName);
                      setAdminRole(roleName);
                      if (roleName === 'cashier') {
                        navigate(ROUTES.CASHIER_DASHBOARD, { replace: true });
                      } else {
                        navigate(getPostAuthDestination(location.state, ROUTES.ADMIN_DASHBOARD), { replace: true });
                      }
                    }}
                  />
                </>
              )
            }
          />
          <Route path={ROUTES.ADMIN_DASHBOARD} element={renderAdminRoute('dashboard')} />
          <Route path={ROUTES.ADMIN_CUSTOMERS} element={renderAdminRoute('customers')} />
          <Route path={ROUTES.ADMIN_CUSTOMERS_ADD} element={renderAdminRoute('customers-add')} />
          <Route path={ROUTES.ADMIN_CUSTOMER_CATEGORIES} element={renderAdminRoute('customer-categories')} />
          <Route path={ROUTES.ADMIN_CUSTOMER_SEGMENTS} element={renderAdminRoute('customer-segments')} />
          <Route path={ROUTES.ADMIN_CUSTOMER_DETAILS} element={renderAdminRoute('customer-details')} />
          <Route path={ROUTES.ADMIN_WHATSAPP} element={renderAdminRoute('whatsapp')} />
          <Route path={ROUTES.ADMIN_WHATSAPP_TEMPLATES} element={renderAdminRoute('whatsapp-templates')} />
          <Route path={ROUTES.ADMIN_WHATSAPP_CAMPAIGNS} element={renderAdminRoute('whatsapp-campaigns')} />
          <Route path={ROUTES.ADMIN_WHATSAPP_CAMPAIGNS_CREATE} element={renderAdminRoute('whatsapp-campaigns-create')} />
          <Route path={ROUTES.ADMIN_WHATSAPP_HISTORY} element={renderAdminRoute('whatsapp-history')} />
          <Route path={ROUTES.ADMIN_WHATSAPP_SUBSCRIPTIONS} element={renderAdminRoute('whatsapp-subscriptions')} />
          <Route path={ROUTES.ADMIN_COUPONS} element={renderAdminRoute('coupons')} />
          <Route path={ROUTES.ADMIN_COUPONS_CREATE} element={renderAdminRoute('coupons-create')} />
          <Route path={ROUTES.ADMIN_SCRATCH_CARDS} element={renderAdminRoute('scratch-cards')} />
          <Route path={ROUTES.ADMIN_SCRATCH_CARDS_GENERATE} element={renderAdminRoute('scratch-cards-generate')} />
          <Route path={ROUTES.ADMIN_REDEMPTIONS} element={renderAdminRoute('redemptions')} />
          <Route path={ROUTES.ADMIN_SALES} element={renderAdminRoute('sales')} />
          <Route path={ROUTES.ADMIN_SALES_ADD} element={renderAdminRoute('sales-add')} />
          <Route path={ROUTES.ADMIN_REWARDS} element={renderAdminRoute('rewards')} />
          <Route path={ROUTES.ADMIN_LOYALTY} element={renderAdminRoute('loyalty')} />
          <Route path={ROUTES.ADMIN_REPORTS} element={renderAdminRoute('reports')} />
          <Route path={ROUTES.ADMIN_REPORTS_CUSTOMERS} element={renderAdminRoute('reports-customers')} />
          <Route path={ROUTES.ADMIN_REPORTS_CAMPAIGNS} element={renderAdminRoute('reports-campaigns')} />
          <Route path={ROUTES.ADMIN_REPORTS_COUPONS} element={renderAdminRoute('reports-coupons')} />
          <Route path={ROUTES.ADMIN_REPORTS_REDEMPTIONS} element={renderAdminRoute('reports-redemptions')} />
          <Route path={ROUTES.ADMIN_REPORTS_SALES} element={renderAdminRoute('reports-sales')} />
          <Route path={ROUTES.ADMIN_OFFERS} element={renderAdminRoute('offers')} />
          <Route path={ROUTES.ADMIN_REVIEWS} element={renderAdminRoute('reviews')} />
          <Route path={ROUTES.ADMIN_FAQS} element={renderAdminRoute('faqs')} />
          <Route path={ROUTES.ADMIN_ENQUIRIES} element={renderAdminRoute('enquiries')} />
          <Route path={ROUTES.ADMIN_PAGES} element={renderAdminRoute('pages')} />
          <Route path={ROUTES.ADMIN_SETTINGS_FOOTER} element={renderAdminRoute('settings-footer')} />
          <Route path={ROUTES.ADMIN_SETTINGS} element={renderAdminRoute('settings')} />

          {/* Cashier Auth & Protected Multi-Page Cashier Routes */}
          <Route
            path={ROUTES.CASHIER_LOGIN}
            element={
              isStaffSignedIn ? (
                <Navigate to={getPostAuthDestination(location.state, ROUTES.CASHIER_DASHBOARD)} replace />
              ) : (
                <>
                  <PageMeta
                    title="Cashier Login – Pari Collection Verification Counter"
                    description="Sign in to the Pari Collection cashier QR verification and redemption counter."
                    noIndex
                  />
                  <AdminAuthGate
                    defaultRole="cashier"
                    onAuthenticated={(actorName, roleName) => {
                      setAdminActor(actorName);
                      setAdminRole(roleName);
                      navigate(getPostAuthDestination(location.state, ROUTES.CASHIER_DASHBOARD), { replace: true });
                    }}
                  />
                </>
              )
            }
          />
          <Route path={ROUTES.CASHIER_DASHBOARD} element={renderCashierRoute('dashboard')} />
          <Route path={ROUTES.CASHIER_SCAN} element={renderCashierRoute('scan')} />
          <Route path={ROUTES.CASHIER_VERIFY} element={renderCashierRoute('verify')} />
          <Route path={ROUTES.CASHIER_REDEMPTIONS} element={renderCashierRoute('redemptions')} />
          <Route path={ROUTES.CASHIER_PROFILE} element={renderCashierRoute('profile')} />

          {/* Legacy Path Aliases */}
          <Route path="/latest-offers" element={<Navigate to={ROUTES.OFFERS} replace />} />
          <Route path="/location" element={<Navigate to={ROUTES.STORE_LOCATION} replace />} />
          <Route path="/portal" element={<Navigate to={ROUTES.ACCOUNT} replace />} />
          <Route path="/admin" element={<Navigate to={ROUTES.ADMIN_DASHBOARD} replace />} />
          <Route path="/cashier" element={<Navigate to={ROUTES.CASHIER_DASHBOARD} replace />} />

          {/* Fallback 404 */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>

      {showGlobalFooter && <PublicFooter config={publicConfig} />}

      {/* Mobile Thumb-Zone Bottom Navigation on Store/Public Routes */}
      {!inAuthenticatedPortal && !inAdminWorkspace && !inCashierWorkspace && (
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[56px] bg-white/95 backdrop-blur-md border-t border-[#1F1419]/10 grid grid-cols-5"
          aria-label="Mobile Navigation"
        >
          <NavLink
            to={ROUTES.HOME}
            end
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                isActive ? 'text-[#C2185B]' : 'text-[#7A626D]'
              }`
            }
          >
            <Home className="w-4 h-4" />
            <span>Home</span>
          </NavLink>
          <NavLink
            to={ROUTES.PRIME_MEMBERSHIP}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                isActive ? 'text-[#C2185B]' : 'text-[#7A626D]'
              }`
            }
          >
            <QrCode className="w-4 h-4" />
            <span className="leading-tight text-center">Membership</span>
          </NavLink>
          <NavLink
            to={ROUTES.OFFERS}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                isActive ? 'text-[#C2185B]' : 'text-[#7A626D]'
              }`
            }
          >
            <Gift className="w-4 h-4" />
            <span>Offers</span>
          </NavLink>
          <NavLink
            to={ROUTES.ACCOUNT}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                isActive ? 'text-[#C2185B]' : 'text-[#7A626D]'
              }`
            }
          >
            <UserCircle2 className="w-4 h-4" />
            <span>Portal</span>
          </NavLink>
          <NavLink
            to={adminRole === 'cashier' ? ROUTES.CASHIER_DASHBOARD : ROUTES.ADMIN_DASHBOARD}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                isActive ? 'text-[#C2185B]' : 'text-[#7A626D]'
              }`
            }
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{adminRole === 'cashier' ? 'Cashier' : 'Admin'}</span>
          </NavLink>
        </nav>
      )}
    </div>
  );
}
