import { useState } from 'react';
import { ChevronDown, Menu, UserCircle2, X } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { getCopy } from '../i18n.ts';
import { ROUTES } from '../routes.ts';
import type { Language } from '../types.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface PublicHeaderProps {
  lang: Language;
  isCustomerLoggedIn?: boolean;
}

export function PublicHeader({ lang, isCustomerLoggedIn = false }: PublicHeaderProps) {
  const t = getCopy(lang);
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileAccountOpen, setMobileAccountOpen] = useState(false);

  const isAccountActive =
    location.pathname.startsWith('/account') ||
    location.pathname === ROUTES.LOGIN ||
    location.pathname === ROUTES.REGISTER ||
    location.pathname === ROUTES.FORGOT_PASSWORD;

  const accountLinks = isCustomerLoggedIn
    ? [
        { label: 'Customer Dashboard', to: ROUTES.ACCOUNT },
        { label: 'My Profile', to: ROUTES.ACCOUNT_PROFILE },
        { label: 'My Coupons', to: ROUTES.ACCOUNT_COUPONS },
        { label: 'My Scratch Cards', to: ROUTES.ACCOUNT_SCRATCH_CARDS },
        { label: 'My Rewards', to: ROUTES.ACCOUNT_REWARDS },
      ]
    : [
        { label: 'Customer Login', to: ROUTES.LOGIN },
        { label: 'Customer Registration', to: ROUTES.REGISTER },
        { label: 'Forgot Password', to: ROUTES.FORGOT_PASSWORD },
        { label: 'Customer Dashboard', to: ROUTES.ACCOUNT },
      ];

  return (
    <header className="border-b border-[#1F1419]/10 bg-white/95 backdrop-blur-md md:sticky md:top-0 z-30">
      <div className="max-w-6xl mx-auto px-3 sm:px-4 md:px-7 min-h-[88px] sm:min-h-[96px] md:h-28 py-2 flex items-center justify-between gap-2 sm:gap-4 md:gap-6">
        {/* Zone 1: Brand Wordmark & Logo */}
        <Link
          to={ROUTES.HOME}
          onClick={() => setMobileOpen(false)}
          className="font-display text-sm sm:text-xl md:text-2xl font-bold tracking-wide text-[#C2185B] whitespace-nowrap shrink-0 text-left inline-flex items-center gap-2 sm:gap-3 md:gap-3.5"
        >
          <BrandLogo size="2xl" alt="Pari Collection" />
          <span>PARI COLLECTION</span>
        </Link>

        {/* Zone 2: Desktop Navigation with Dropdowns */}
        <nav className="hidden lg:flex items-center gap-5" aria-label="Primary Navigation">
          <NavLink
            to={ROUTES.HOME}
            end
            className={({ isActive }) =>
              `text-[15px] font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                isActive
                  ? 'text-[#C2185B] border-[#C2185B]'
                  : 'text-[#5C4650] border-transparent hover:text-[#C2185B]'
              }`
            }
          >
            Home
          </NavLink>

          <NavLink
            to={ROUTES.OFFERS}
            className={({ isActive }) =>
              `text-[15px] font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                isActive
                  ? 'text-[#C2185B] border-[#C2185B]'
                  : 'text-[#5C4650] border-transparent hover:text-[#C2185B]'
              }`
            }
          >
            Offers
          </NavLink>

          <NavLink
            to={ROUTES.PRIME_MEMBERSHIP}
            className={({ isActive }) =>
              `text-[15px] font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors ${
                isActive
                  ? 'text-[#C2185B] border-[#C2185B]'
                  : 'text-[#5C4650] border-transparent hover:text-[#C2185B]'
              }`
            }
          >
            {t.navQrClub}
          </NavLink>

          {/* Customer Account Dropdown */}
          <div className="relative group">
            <Link
              to={isCustomerLoggedIn ? ROUTES.ACCOUNT : ROUTES.LOGIN}
              className={`text-[15px] font-medium whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors inline-flex items-center gap-1 ${
                isAccountActive
                  ? 'text-[#C2185B] border-[#C2185B]'
                  : 'text-[#5C4650] border-transparent hover:text-[#C2185B]'
              }`}
            >
              <span>Customer Account</span>
              <ChevronDown className="w-3.5 h-3.5 transition-transform group-hover:rotate-180" />
            </Link>
            <div className="invisible opacity-0 group-hover:visible group-hover:opacity-100 focus-within:visible focus-within:opacity-100 transition-all duration-150 absolute right-0 top-full pt-2 w-56 z-40">
              <div className="bg-white rounded-xl border border-[#F3CDDB] shadow-lg py-2">
                {accountLinks.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === ROUTES.ACCOUNT}
                    className={({ isActive }) =>
                      `block px-4 py-2 text-sm transition-colors ${
                        isActive
                          ? 'bg-[#FFF3F7] text-[#C2185B] font-semibold'
                          : 'text-[#5C4650] hover:bg-[#FFF3F7]/70 hover:text-[#C2185B]'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
            </div>
          </div>
        </nav>

        {/* Zone 3: CTA + Mobile Menu Trigger */}
        <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
          <Link
            to={isCustomerLoggedIn ? ROUTES.ACCOUNT : ROUTES.LOGIN}
            className={`lg:hidden min-h-[38px] px-2.5 py-1.5 text-xs font-semibold rounded-lg border inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
              isAccountActive
                ? 'border-[#C2185B] bg-[#FCE4EC] text-[#C2185B]'
                : 'border-[#1F1419]/15 text-[#1F1419] hover:border-[#C2185B]'
            }`}
            aria-label="Customer Account"
          >
            <UserCircle2 className="w-3.5 h-3.5 text-[#C2185B]" />
            <span>{isCustomerLoggedIn ? 'Account' : 'Login'}</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden min-h-[38px] w-10 rounded-lg border border-[#1F1419]/15 flex items-center justify-center text-[#1F1419] hover:border-[#C2185B] cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#F3CDDB] bg-white px-4 py-4 space-y-2 shadow-lg">
          <Link
            to={ROUTES.HOME}
            onClick={() => setMobileOpen(false)}
            className="block py-2 px-3 rounded-lg text-sm font-semibold text-[#1F1419] hover:bg-[#FFF3F7] hover:text-[#C2185B]"
          >
            Home ({t.navBoutique})
          </Link>

          <Link
            to={ROUTES.OFFERS}
            onClick={() => setMobileOpen(false)}
            className="block py-2 px-3 rounded-lg text-sm font-semibold text-[#1F1419] hover:bg-[#FFF3F7] hover:text-[#C2185B]"
          >
            Latest Offers
          </Link>

          <Link
            to={ROUTES.PRIME_MEMBERSHIP}
            onClick={() => setMobileOpen(false)}
            className="block py-2 px-3 rounded-lg text-sm font-semibold text-[#1F1419] hover:bg-[#FFF3F7] hover:text-[#C2185B]"
          >
            {t.navQrClub}
          </Link>

          <div>
            <button
              type="button"
              onClick={() => setMobileAccountOpen((p) => !p)}
              className="w-full flex items-center justify-between py-2 px-3 rounded-lg text-sm font-semibold text-[#1F1419] hover:bg-[#FFF3F7] cursor-pointer"
            >
              <span>Customer Account</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${mobileAccountOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {mobileAccountOpen && (
              <div className="pl-4 mt-1 space-y-1 border-l-2 border-[#F3CDDB] ml-3">
                {accountLinks.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className="block py-1.5 px-3 text-sm text-[#5C4650] hover:text-[#C2185B]"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#1F1419]/10 text-xs">
            <Link
              to={ROUTES.ABOUT}
              onClick={() => setMobileOpen(false)}
              className="py-2 px-3 rounded-lg bg-[#FDF9FA] text-[#5C4650] font-medium"
            >
              About Us
            </Link>
            <Link
              to={ROUTES.STORE_LOCATION}
              onClick={() => setMobileOpen(false)}
              className="py-2 px-3 rounded-lg bg-[#FDF9FA] text-[#5C4650] font-medium"
            >
              Store Location
            </Link>
            <Link
              to={ROUTES.CONTACT}
              onClick={() => setMobileOpen(false)}
              className="py-2 px-3 rounded-lg bg-[#FDF9FA] text-[#5C4650] font-medium"
            >
              Contact Us
            </Link>
            <Link
              to={ROUTES.REVIEWS}
              onClick={() => setMobileOpen(false)}
              className="py-2 px-3 rounded-lg bg-[#FDF9FA] text-[#5C4650] font-medium"
            >
              Reviews &amp; FAQ
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
