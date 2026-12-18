import { useCallback, useEffect, useState } from 'react';
import { Gift, Home, QrCode, ShieldCheck, UserCircle2 } from 'lucide-react';
import { api, getAuthToken, getCustomerToken, setCustomerToken } from './api.ts';
import { AdminAuthGate } from './components/admin/AdminAuthGate.tsx';
import { AdminDashboard } from './components/admin/AdminDashboard.tsx';
import { CashierScannerPage } from './components/admin/CashierScannerPage.tsx';
import { HomePage } from './components/HomePage.tsx';
import { InfoPages } from './components/InfoPages.tsx';
import { CustomerAuthView } from './components/portal/CustomerAuthView.tsx';
import { CustomerPortal, type PortalTab } from './components/portal/CustomerPortal.tsx';
import { PublicFooter } from './components/PublicFooter.tsx';
import { PublicHeader, type AppRoute, type InfoPageRoute } from './components/PublicHeader.tsx';
import { RegisterPage } from './components/RegisterPage.tsx';
import { ScratchCardPage } from './components/ScratchCardPage.tsx';
import { SuccessPage } from './components/SuccessPage.tsx';
import { VerifyCardPage } from './components/VerifyCardPage.tsx';
import type { Coupon, Customer, CustomerProfile, Language, PublicConfig, StaffRole } from './types.ts';

const INFO_PATH_TO_ROUTE: Record<string, InfoPageRoute> = {
  '/about': 'about',
  '/our-collections': 'collections',
  '/latest-offers': 'offers',
  '/store-location': 'location',
  '/contact': 'contact',
  '/reviews': 'reviews',
  '/faq': 'faq',
  '/grievance': 'grievance',
  '/sitemap': 'sitemap',
  '/privacy-policy': 'privacy',
  '/terms': 'terms',
  '/refund-policy': 'refund-policy',
  '/coupon-policy': 'coupon-policy',
  '/shipping-policy': 'shipping-policy',
  '/disclaimer': 'disclaimer',
  '/cookie-policy': 'cookie-policy',
};

const ROUTE_TO_INFO_PATH: Partial<Record<AppRoute, string>> = Object.fromEntries(
  Object.entries(INFO_PATH_TO_ROUTE).map(([path, r]) => [r, path])
);

const INFO_ROUTES = new Set<string>(Object.values(INFO_PATH_TO_ROUTE));

function isInfoRoute(r: AppRoute): r is InfoPageRoute {
  return INFO_ROUTES.has(r);
}

function parseInitialLocation(): { route: AppRoute; cardCode: string; verifyToken: string } {
  if (typeof window === 'undefined') {
    return { route: 'home', cardCode: 'PARI-502481', verifyToken: '' };
  }

  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const card = params.get('card')?.trim().toUpperCase();
  const routeParam = params.get('route')?.trim().toLowerCase();
  const hasOAuthHash = window.location.hash.includes('access_token=');

  if (hasOAuthHash) {
    return { route: 'portal', cardCode: 'PARI-502481', verifyToken: '' };
  }

  const verifyMatch = pathname.match(/^\/verify-card\/([^/]+)$/i);
  if (verifyMatch?.[1]) {
    return {
      route: 'verify-card',
      cardCode: 'PARI-502481',
      verifyToken: decodeURIComponent(verifyMatch[1]),
    };
  }

  if (pathname.toLowerCase() === '/cashier/scan') {
    return { route: 'cashier-scan', cardCode: 'PARI-502481', verifyToken: '' };
  }

  if (pathname.toLowerCase() in INFO_PATH_TO_ROUTE) {
    return {
      route: INFO_PATH_TO_ROUTE[pathname.toLowerCase()],
      cardCode: 'PARI-502481',
      verifyToken: '',
    };
  }

  if (card) {
    return { route: 'scratch', cardCode: card, verifyToken: '' };
  }

  if (routeParam === 'cashier-scan') {
    return { route: 'cashier-scan', cardCode: 'PARI-502481', verifyToken: '' };
  }

  if (
    routeParam === 'register' ||
    routeParam === 'scratch' ||
    routeParam === 'portal' ||
    routeParam === 'admin' ||
    (routeParam && INFO_ROUTES.has(routeParam))
  ) {
    return { route: routeParam as AppRoute, cardCode: 'PARI-502481', verifyToken: '' };
  }

  return { route: 'home', cardCode: 'PARI-502481', verifyToken: '' };
}

export default function App() {
  const initial = parseInitialLocation();
  const [route, setRoute] = useState<AppRoute>(initial.route);
  const [activeCardCode, setActiveCardCode] = useState<string>(initial.cardCode);
  const [verifyToken, setVerifyToken] = useState<string>(initial.verifyToken);
  const [lang, setLang] = useState<Language>('en');
  const [publicConfig, setPublicConfig] = useState<PublicConfig | null>(null);
  const [registrationResult, setRegistrationResult] = useState<{
    customer: Customer;
    coupon: Coupon;
    isReturning: boolean;
  } | null>(null);

  // In-memory admin/cashier & customer sessions
  const [adminActor, setAdminActor] = useState<string | null>(null);
  const [adminRole, setAdminRole] = useState<StaffRole>('admin');
  const [customerProfile, setCustomerProfile] = useState<CustomerProfile | null>(null);
  const [oauthResolving, setOauthResolving] = useState(false);
  const [portalAuthError, setPortalAuthError] = useState<string | null>(null);
  const [desiredPortalTab, setDesiredPortalTab] = useState<PortalTab>('home');
  const [postLoginVerifyToken, setPostLoginVerifyToken] = useState<string | null>(null);

  const loadPublicConfig = useCallback(() => {
    api
      .getPublicConfig()
      .then((cfg) => setPublicConfig(cfg))
      .catch(() => {
        // Fallback handled gracefully by component defaults
      });
  }, []);

  useEffect(() => {
    loadPublicConfig();
  }, [loadPublicConfig]);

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
        setRoute('portal');
      })
      .catch((err) => {
        setCustomerToken(null);
        setPortalAuthError(err instanceof Error ? err.message : 'Unable to complete sign-in.');
      })
      .finally(() => {
        setOauthResolving(false);
        const cleanUrl = new URL(window.location.href);
        cleanUrl.hash = '';
        cleanUrl.searchParams.set('route', 'portal');
        window.history.replaceState({}, '', cleanUrl.toString());
      });
  }, []);

  // Support browser Back/Forward buttons cleanly
  useEffect(() => {
    function onPopState() {
      const parsed = parseInitialLocation();
      setRoute(parsed.route);
      setActiveCardCode(parsed.cardCode);
      setVerifyToken(parsed.verifyToken);
    }
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextRoute: AppRoute, cardCodeOrToken?: string) => {
    setRoute(nextRoute);
    if (nextRoute === 'verify-card' && cardCodeOrToken) {
      setVerifyToken(cardCodeOrToken);
    } else if (cardCodeOrToken) {
      setActiveCardCode(cardCodeOrToken);
    }

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.origin);
      if (nextRoute === 'cashier-scan') {
        url.pathname = '/cashier/scan';
      } else if (nextRoute === 'verify-card' && cardCodeOrToken) {
        url.pathname = `/verify-card/${encodeURIComponent(cardCodeOrToken)}`;
      } else if (ROUTE_TO_INFO_PATH[nextRoute]) {
        url.pathname = ROUTE_TO_INFO_PATH[nextRoute] || '/';
      } else if (nextRoute === 'home') {
        url.pathname = '/';
      } else {
        url.pathname = '/';
        url.searchParams.set('route', nextRoute);
        if (nextRoute === 'scratch' && cardCodeOrToken) {
          url.searchParams.set('card', cardCodeOrToken);
        }
      }
      window.history.pushState({}, '', url.toString());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleNavigatePortalTab = useCallback(
    (tab: PortalTab) => {
      setDesiredPortalTab(tab);
      setPostLoginVerifyToken(null);
      navigate('portal');
    },
    [navigate]
  );

  function handleRegistered(result: { customer: Customer; coupon: Coupon; isReturning: boolean }) {
    setRegistrationResult(result);
    setActiveCardCode(result.coupon.code);
    navigate('success');
  }

  const insideAuthenticatedPortal = route === 'portal' && Boolean(customerProfile && getCustomerToken());
  const isStaffWorkspace =
    route === 'cashier-scan' || (route === 'admin' && Boolean(adminActor && getAuthToken()));
  const showGlobalFooter = !insideAuthenticatedPortal && !isStaffWorkspace;

  return (
    <div className="min-h-screen flex flex-col bg-white pb-14 md:pb-0">
      <PublicHeader route={route} lang={lang} onNavigate={navigate} />

      <main className="flex-1">
        {route === 'home' && (
          <HomePage config={publicConfig} lang={lang} onToggleLang={setLang} onNavigate={navigate} />
        )}

        {route === 'register' && (
          <RegisterPage
            lang={lang}
            onRegistered={handleRegistered}
            onGoLogin={() => {
              setDesiredPortalTab('home');
              navigate('portal');
            }}
          />
        )}

        {route === 'success' && registrationResult && (
          <SuccessPage
            lang={lang}
            customer={registrationResult.customer}
            coupon={registrationResult.coupon}
            isReturning={registrationResult.isReturning}
            whatsappShopNumber={publicConfig?.whatsappShopNumber || '919876543210'}
            onOpenScratch={(code) => navigate('scratch', code)}
          />
        )}

        {route === 'success' && !registrationResult && (
          <RegisterPage
            lang={lang}
            onRegistered={handleRegistered}
            onGoLogin={() => {
              setDesiredPortalTab('home');
              navigate('portal');
            }}
          />
        )}

        {route === 'scratch' && (
          <ScratchCardPage
            lang={lang}
            cardCode={activeCardCode}
            onGoRegister={() => navigate('register')}
          />
        )}

        {route === 'verify-card' && (
          <VerifyCardPage
            token={verifyToken}
            shopName={publicConfig?.shopName}
            staffActor={adminActor}
            staffRole={adminRole}
            customerProfile={customerProfile}
            onStaffAuthenticated={(actorName, roleName) => {
              setAdminActor(actorName);
              setAdminRole(roleName);
            }}
            onGoCustomerLogin={() => {
              setPostLoginVerifyToken(verifyToken);
              navigate('portal');
            }}
            onOpenCashierScanner={() => navigate('cashier-scan')}
            onGoHome={() => navigate('home')}
          />
        )}

        {route === 'cashier-scan' && (
          <CashierScannerPage
            shopName={publicConfig?.shopName}
            staffActor={adminActor}
            staffRole={adminRole}
            onStaffAuthenticated={(actorName, roleName) => {
              setAdminActor(actorName);
              setAdminRole(roleName);
            }}
            onBackToAdmin={() => navigate('admin')}
            onGoHome={() => navigate('home')}
          />
        )}

        {isInfoRoute(route) && (
          <InfoPages route={route} config={publicConfig} onNavigate={navigate} />
        )}

        {route === 'portal' &&
          (insideAuthenticatedPortal && customerProfile ? (
            <CustomerPortal
              initialProfile={customerProfile}
              initialTab={desiredPortalTab}
              onLogout={() => {
                setCustomerProfile(null);
                setDesiredPortalTab('home');
              }}
            />
          ) : (
            <CustomerAuthView
              oauthLoading={oauthResolving}
              initialError={portalAuthError}
              onAuthenticated={(profile) => {
                setPortalAuthError(null);
                setCustomerProfile(profile);
                if (postLoginVerifyToken) {
                  const pending = postLoginVerifyToken;
                  setPostLoginVerifyToken(null);
                  navigate('verify-card', pending);
                }
              }}
            />
          ))}

        {route === 'admin' &&
          (adminActor && getAuthToken() ? (
            <AdminDashboard
              actor={adminActor}
              role={adminRole}
              onLogout={() => {
                setAdminActor(null);
                setAdminRole('admin');
                loadPublicConfig();
              }}
              onOpenScratchCard={(code) => navigate('scratch', code)}
              onOpenScanner={() => navigate('cashier-scan')}
            />
          ) : (
            <AdminAuthGate
              onAuthenticated={(actorName, roleName) => {
                setAdminActor(actorName);
                setAdminRole(roleName);
              }}
            />
          ))}
      </main>

      {showGlobalFooter && (
        <PublicFooter
          config={publicConfig}
          isCustomerLoggedIn={Boolean(customerProfile && getCustomerToken())}
          onNavigate={navigate}
          onNavigatePortalTab={handleNavigatePortalTab}
        />
      )}

      {/* Mobile Thumb-Zone Bottom Navigation on Store/Public Routes */}
      {!insideAuthenticatedPortal && (
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[56px] bg-white/95 backdrop-blur-md border-t border-[#1F1419]/10 grid grid-cols-5"
          aria-label="Mobile Navigation"
        >
          <button
            type="button"
            onClick={() => navigate('home')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
              route === 'home' ? 'text-[#C2185B]' : 'text-[#7A626D]'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>Store</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('register')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
              route === 'register' || route === 'success' ? 'text-[#C2185B]' : 'text-[#7A626D]'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span className="leading-tight text-center">Membership</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('scratch', activeCardCode)}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
              route === 'scratch' ? 'text-[#C2185B]' : 'text-[#7A626D]'
            }`}
          >
            <Gift className="w-4 h-4" />
            <span>Scratch</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('portal')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
              route === 'portal' ? 'text-[#C2185B]' : 'text-[#7A626D]'
            }`}
          >
            <UserCircle2 className="w-4 h-4" />
            <span>Portal</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('admin')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
              route === 'admin' || route === 'cashier-scan' ? 'text-[#C2185B]' : 'text-[#7A626D]'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Admin</span>
          </button>
        </nav>
      )}
    </div>
  );
}
