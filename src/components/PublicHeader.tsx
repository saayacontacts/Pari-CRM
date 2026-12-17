import { UserCircle2 } from 'lucide-react';
import { getCopy } from '../i18n.ts';
import type { Language } from '../types.ts';
import { BrandLogo } from './BrandLogo.tsx';

export type InfoPageRoute =
  | 'about'
  | 'collections'
  | 'offers'
  | 'location'
  | 'contact'
  | 'reviews'
  | 'faq'
  | 'grievance'
  | 'sitemap'
  | 'privacy'
  | 'terms'
  | 'refund-policy'
  | 'coupon-policy'
  | 'shipping-policy'
  | 'disclaimer'
  | 'cookie-policy';

export type AppRoute =
  | 'home'
  | 'register'
  | 'success'
  | 'scratch'
  | 'portal'
  | 'admin'
  | 'cashier-scan'
  | 'verify-card'
  | InfoPageRoute;

interface PublicHeaderProps {
  route: AppRoute;
  lang: Language;
  onNavigate: (route: AppRoute, cardCode?: string) => void;
}

export function PublicHeader({ route, lang, onNavigate }: PublicHeaderProps) {
  const t = getCopy(lang);

  return (
    <header className="border-b border-[#1F1419]/10 bg-white/95 backdrop-blur-md md:sticky md:top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 md:px-7 h-14 md:h-16 flex items-center justify-between gap-4 md:gap-8">
        {/* Zone 1: Single-line Brand Wordmark & Logo */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="font-display text-lg md:text-xl font-bold tracking-wide text-[#C2185B] whitespace-nowrap shrink-0 cursor-pointer text-left inline-flex items-center gap-2.5"
        >
          <BrandLogo size="sm" alt="Pari Collection" />
          <span>PARI COLLECTION</span>
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Primary Navigation">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              route === 'home'
                ? 'text-[#C2185B] border-[#C2185B]'
                : 'text-[#5C4650] border-transparent hover:text-[#C2185B]'
            }`}
          >
            {t.navBoutique}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('register')}
            className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              route === 'register' || route === 'success'
                ? 'text-[#C2185B] border-[#C2185B]'
                : 'text-[#5C4650] border-transparent hover:text-[#C2185B]'
            }`}
          >
            {t.navQrClub}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('scratch', 'PARI-502481')}
            className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              route === 'scratch'
                ? 'text-[#C2185B] border-[#C2185B]'
                : 'text-[#5C4650] border-transparent hover:text-[#C2185B]'
            }`}
          >
            {t.navScratchCard}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('portal')}
            className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              route === 'portal'
                ? 'text-[#C2185B] border-[#C2185B]'
                : 'text-[#5C4650] border-transparent hover:text-[#C2185B]'
            }`}
          >
            My Account
          </button>
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              route === 'admin'
                ? 'text-[#C2185B] border-[#C2185B]'
                : 'text-[#5C4650] border-transparent hover:text-[#C2185B]'
            }`}
          >
            {t.navAdmin}
          </button>
        </nav>

        {/* Zone 3: Single primary CTA (+ mobile quick portal shortcut) */}
        <div className="shrink-0 flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('portal')}
            className={`md:hidden min-h-[38px] px-2.5 py-1.5 text-xs font-semibold rounded-lg border inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
              route === 'portal'
                ? 'border-[#C2185B] bg-[#FCE4EC] text-[#C2185B]'
                : 'border-[#1F1419]/15 text-[#1F1419] hover:border-[#C2185B]'
            }`}
            aria-label="Customer Account"
          >
            <UserCircle2 className="w-3.5 h-3.5 text-[#C2185B]" />
            <span>Account</span>
          </button>

          {route === 'admin' || route === 'portal' ? (
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="min-h-[40px] px-3.5 md:px-4 py-2 text-xs md:text-sm font-semibold rounded-lg border border-[#1F1419]/20 text-[#1F1419] hover:border-[#C2185B] hover:text-[#C2185B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.navBoutique}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="min-h-[40px] px-3.5 md:px-4 py-2 text-xs md:text-sm font-semibold rounded-lg bg-[#C2185B] text-white hover:bg-[#A01149] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.joinClubCta}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
