import { useState, type FormEvent } from 'react';
import {
  ChevronDown,
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { api } from '../api.ts';
import type { PublicConfig } from '../types.ts';
import { BrandLogo } from './BrandLogo.tsx';
import type { PortalTab } from './portal/CustomerPortal.tsx';
import type { AppRoute } from './PublicHeader.tsx';

interface PublicFooterProps {
  config: PublicConfig | null;
  isCustomerLoggedIn: boolean;
  onNavigate: (route: AppRoute) => void;
  onNavigatePortalTab: (tab: PortalTab) => void;
}

const THEME_CLASSES = {
  wine: {
    shell: 'bg-gradient-to-b from-[#FFF5F8] via-[#FCE4EC]/70 to-[#FFF3F7] text-[#1F1419] border-t border-[#F3CDDB]',
    card: 'bg-white border-[#F3CDDB] shadow-xs',
    divider: 'border-[#F3CDDB]',
    kickerIcon: 'text-[#C2185B]',
    kickerText: 'text-[#C2185B]',
    heading: 'text-[#1F1419]',
    brandName: 'text-[#C2185B]',
    tagline: 'text-[#634400]',
    body: 'text-[#5C4650]',
    muted: 'text-[#7A626D]',
    colTitle: 'text-[#C2185B]',
    link: 'text-[#5C4650] hover:text-[#C2185B]',
    subLink: 'text-[#C2185B] hover:text-[#A01149]',
    input: 'bg-[#FFFCFA] border-[#1F1419]/15 text-[#1F1419] placeholder:text-[#7A626D] focus:border-[#C2185B]',
    socialBtn: 'bg-white border-[#F3CDDB] text-[#C2185B] hover:border-[#C2185B] hover:bg-[#C2185B] hover:text-white',
    waBtn: 'bg-white border-[#F3CDDB] text-[#15803D] hover:border-[#15803D] hover:bg-[#15803D] hover:text-white',
    unsubBtn: 'bg-[#FFF3F7] hover:bg-[#FCE4EC] border-[#F3CDDB] text-[#C2185B]',
    callBtn: 'bg-white hover:bg-[#FFF9E6] border-[#F0D78C] text-[#634400]',
    callIcon: 'text-[#B45309]',
    accentIcon: 'text-[#C2185B]',
    chevron: 'text-[#7A626D]',
    colDivider: 'border-[#F3CDDB] md:border-none',
    statusOk: 'text-[#0F6E3D]',
    statusErr: 'text-[#A11A2B]',
    bottomBar: 'bg-[#FCE4EC]/80 border-t border-[#F3CDDB] text-[#5C4650]',
    bottomLink: 'text-[#5C4650] hover:text-[#C2185B]',
    adminBtn: 'text-[#C2185B] bg-white border border-[#F3CDDB] hover:border-[#C2185B] hover:bg-[#FFF3F7]',
  },
  charcoal: {
    shell: 'bg-[#18171B] text-white border-t border-[#F48FB1]/20',
    card: 'bg-[#222027] border-[#F48FB1]/20',
    divider: 'border-white/10',
    kickerIcon: 'text-[#F48FB1]',
    kickerText: 'text-[#F0D78C]',
    heading: 'text-white',
    brandName: 'text-white',
    tagline: 'text-[#F0D78C]',
    body: 'text-white/80',
    muted: 'text-white/55',
    colTitle: 'text-[#F48FB1]',
    link: 'text-white/80 hover:text-[#F48FB1]',
    subLink: 'text-[#F48FB1] hover:text-[#F0D78C]',
    input: 'bg-white/10 border-white/20 text-white placeholder:text-white/50 focus:border-[#F48FB1]',
    socialBtn: 'bg-white/8 border-white/15 hover:border-[#F48FB1] hover:bg-[#C2185B]/30 text-white',
    waBtn: 'bg-white/8 border-white/15 hover:border-[#F48FB1] hover:bg-[#15803D]/40 text-white',
    unsubBtn: 'bg-white/15 hover:bg-white/25 border-white/25 text-white',
    callBtn: 'bg-white/10 hover:bg-white/20 border-white/15 text-white',
    callIcon: 'text-[#F0D78C]',
    accentIcon: 'text-[#F48FB1]',
    chevron: 'text-white/70',
    colDivider: 'border-white/10 md:border-none',
    statusOk: 'text-[#86EFAC]',
    statusErr: 'text-[#FCA5A5]',
    bottomBar: 'bg-[#111013] border-t border-white/10 text-white/70',
    bottomLink: 'hover:text-[#F48FB1]',
    adminBtn: 'text-[#F0D78C] bg-white/10 border border-white/15 hover:border-[#F48FB1] hover:text-white',
  },
  plum: {
    shell: 'bg-[#5A1032] text-white border-t border-[#F0D78C]/25',
    card: 'bg-[#6F163F] border-[#F0D78C]/20',
    divider: 'border-white/15',
    kickerIcon: 'text-[#F48FB1]',
    kickerText: 'text-[#F0D78C]',
    heading: 'text-white',
    brandName: 'text-white',
    tagline: 'text-[#F0D78C]',
    body: 'text-white/85',
    muted: 'text-white/60',
    colTitle: 'text-[#F48FB1]',
    link: 'text-white/85 hover:text-[#F0D78C]',
    subLink: 'text-[#F48FB1] hover:text-[#F0D78C]',
    input: 'bg-white/10 border-white/25 text-white placeholder:text-white/55 focus:border-[#F0D78C]',
    socialBtn: 'bg-white/10 border-white/20 hover:border-[#F0D78C] hover:bg-[#C2185B]/40 text-white',
    waBtn: 'bg-white/10 border-white/20 hover:border-[#F0D78C] hover:bg-[#15803D]/50 text-white',
    unsubBtn: 'bg-white/15 hover:bg-white/25 border-white/25 text-white',
    callBtn: 'bg-white/10 hover:bg-white/20 border-white/20 text-white',
    callIcon: 'text-[#F0D78C]',
    accentIcon: 'text-[#F48FB1]',
    chevron: 'text-white/75',
    colDivider: 'border-white/15 md:border-none',
    statusOk: 'text-[#86EFAC]',
    statusErr: 'text-[#FCA5A5]',
    bottomBar: 'bg-[#420A24] border-t border-white/15 text-white/75',
    bottomLink: 'hover:text-[#F0D78C]',
    adminBtn: 'text-[#F0D78C] bg-white/10 border border-white/20 hover:border-[#F0D78C] hover:text-white',
  },
} as const;

export function PublicFooter({
  config,
  isCustomerLoggedIn,
  onNavigate,
  onNavigatePortalTab,
}: PublicFooterProps) {
  const themeKey = config?.footerStyle && config.footerStyle in THEME_CLASSES ? config.footerStyle : 'wine';
  const theme = THEME_CLASSES[themeKey];

  const shopName = config?.shopName?.trim() || 'Pari Collection';
  const tagline = config?.shopTagline?.trim() || 'Your Style, Your Elegance.';
  const description =
    config?.footerDescription?.trim() ||
    "Discover beautiful women's fashion at Pari Collection. Explore elegant collections, exciting promotional offers and exclusive customer rewards. Visit our store and make every occasion special.";
  const promoText =
    config?.footerPromoText?.trim() ||
    'Get early alerts on festive sarees, designer kurtis, and Prime Member scratch cards on WhatsApp.';

  const waDigits = (config?.whatsappShopNumber || '').replace(/\D/g, '');
  const contactDigits = (config?.contactNumber || '').replace(/\D/g, '');
  const telDigits = contactDigits || waDigits;
  const storeAddress = config?.storeAddress?.trim() || '';
  const openingHours = config?.openingHours?.trim() || '';
  const businessEmail = config?.businessEmail?.trim() || '';

  const facebookUrl = config?.facebookUrl?.trim() || '';
  const instagramUrl = config?.instagramUrl?.trim() || '';
  const youtubeUrl = config?.youtubeUrl?.trim() || '';
  const whatsappUrl = waDigits ? `https://wa.me/${waDigits}` : '';
  const directionsUrl = storeAddress
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(storeAddress)}`
    : '';

  // Newsletter state
  const [subName, setSubName] = useState('');
  const [subPhone, setSubPhone] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [subMessage, setSubMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showUnsub, setShowUnsub] = useState(false);
  const [unsubPhone, setUnsubPhone] = useState('');

  // Mobile accordions
  const [openCol, setOpenCol] = useState<'quick' | 'support' | 'legal' | null>('quick');

  async function handleSubscribe(e: FormEvent) {
    e.preventDefault();
    setSubMessage(null);
    if (!consent) {
      setSubMessage({ type: 'err', text: 'Please accept WhatsApp promotional consent to subscribe.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.subscribeNewsletter({
        customerName: subName,
        whatsappNumber: subPhone,
        consentGiven: true,
        source: 'footer',
      });
      setSubMessage({ type: 'ok', text: res.message });
      setSubName('');
      setSubPhone('');
      setConsent(false);
    } catch (err) {
      setSubMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to subscribe right now.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUnsubscribe(e: FormEvent) {
    e.preventDefault();
    setSubMessage(null);
    setSubmitting(true);
    try {
      const res = await api.unsubscribeNewsletter(unsubPhone);
      setSubMessage({ type: 'ok', text: res.message });
      setUnsubPhone('');
      setShowUnsub(false);
    } catch (err) {
      setSubMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to process unsubscribe request.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  const quickLinks: Array<{ label: string; route: AppRoute }> = [
    { label: 'Home', route: 'home' },
    { label: 'About Us', route: 'about' },
    { label: 'Our Collections', route: 'collections' },
    { label: 'Latest Offers', route: 'offers' },
    { label: 'Store Location', route: 'location' },
    { label: 'Contact Us', route: 'contact' },
    { label: 'Customer Reviews', route: 'reviews' },
  ];

  const importantLinks: Array<{ label: string; route: AppRoute }> = [
    { label: 'Privacy Policy', route: 'privacy' },
    { label: 'Terms & Conditions', route: 'terms' },
    { label: 'Refund & Exchange Policy', route: 'refund-policy' },
    { label: 'Coupon & Scratch Card Policy', route: 'coupon-policy' },
    { label: 'Shipping & Delivery Policy', route: 'shipping-policy' },
    { label: 'Disclaimer', route: 'disclaimer' },
    { label: 'Cookie Policy', route: 'cookie-policy' },
  ];

  return (
    <footer className={theme.shell} aria-label="Site Footer">
      {/* Newsletter & WhatsApp Subscription Strip */}
      <div className={`border-b ${theme.divider}`}>
        <div className="max-w-6xl mx-auto px-4 md:px-7 py-8">
          <div className={`rounded-2xl border p-5 md:p-7 ${theme.card}`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 space-y-2">
                <p className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] ${theme.kickerText}`}>
                  <Sparkles className={`w-3.5 h-3.5 ${theme.kickerIcon}`} />
                  <span>Store WhatsApp VIP Club</span>
                </p>
                <h2 className={`font-display text-2xl font-bold ${theme.heading}`}>
                  Stay Updated with {shopName}!
                </h2>
                <p className={`text-xs sm:text-sm leading-relaxed ${theme.body}`}>{promoText}</p>
                <button
                  type="button"
                  onClick={() => {
                    setShowUnsub((prev) => !prev);
                    setSubMessage(null);
                  }}
                  className={`text-xs font-medium underline cursor-pointer ${theme.subLink}`}
                >
                  {showUnsub ? 'Back to Subscribe Form' : 'Already subscribed? Unsubscribe from WhatsApp alerts'}
                </button>
              </div>

              <div className="lg:col-span-7">
                {showUnsub ? (
                  <form onSubmit={handleSubscribeOrUnsub(handleUnsubscribe)} className="space-y-3">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        value={unsubPhone}
                        onChange={(e) => setUnsubPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="Enter 10-digit WhatsApp Number"
                        className={`flex-1 min-h-[46px] px-4 rounded-xl border text-sm font-mono tabular-nums focus:outline-none ${theme.input}`}
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className={`min-h-[46px] px-6 rounded-xl border text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 ${theme.unsubBtn}`}
                      >
                        {submitting ? 'Updating...' : 'Unsubscribe'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleSubscribe} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <input
                        type="text"
                        required
                        value={subName}
                        onChange={(e) => setSubName(e.target.value)}
                        placeholder="Your Full Name"
                        aria-label="Customer Name"
                        className={`sm:col-span-5 min-h-[46px] px-4 rounded-xl border text-sm focus:outline-none ${theme.input}`}
                      />
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        value={subPhone}
                        onChange={(e) => setSubPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="WhatsApp Number (10 digits)"
                        aria-label="WhatsApp Number"
                        className={`sm:col-span-4 min-h-[46px] px-4 rounded-xl border text-sm font-mono tabular-nums focus:outline-none ${theme.input}`}
                      />
                      <button
                        type="submit"
                        disabled={submitting}
                        className="sm:col-span-3 min-h-[46px] px-5 rounded-xl bg-[#C2185B] hover:bg-[#A01149] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        {submitting ? 'Joining...' : 'Subscribe Now'}
                      </button>
                    </div>

                    <label className={`flex items-start gap-2.5 text-xs cursor-pointer ${theme.body}`}>
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#C2185B] shrink-0"
                      />
                      <span>
                        I agree to receive promotional offers, festive collection updates, and reward alerts via WhatsApp from {shopName}.
                      </span>
                    </label>
                  </form>
                )}

                {subMessage && (
                  <p
                    role="status"
                    className={`mt-2.5 text-xs font-medium ${
                      subMessage.type === 'ok' ? theme.statusOk : theme.statusErr
                    }`}
                  >
                    {subMessage.text}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main 4-Column Desktop / Accordion Mobile Grid */}
      <div className="max-w-6xl mx-auto px-4 md:px-7 py-10 md:py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
          {/* COLUMN 1: BRAND INFORMATION */}
          <div className="space-y-4">
            <div className="flex flex-col items-start gap-3">
              <BrandLogo src={config?.footerLogoUrl} alt={shopName} size="3xl" />
              <div>
                <h3 className={`font-display text-xl font-bold tracking-wide ${theme.brandName}`}>{shopName}</h3>
                <p className={`text-xs font-semibold ${theme.tagline}`}>{tagline}</p>
              </div>
            </div>

            <p className={`text-xs sm:text-sm leading-relaxed ${theme.body}`}>{description}</p>

            {/* Configured Social Media Links */}
            {(facebookUrl || instagramUrl || whatsappUrl || youtubeUrl) && (
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {facebookUrl && (
                  <a
                    href={facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Pari Collection Facebook"
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all hover:-translate-y-0.5 ${theme.socialBtn}`}
                  >
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.1H8v3h2.7V21h2.8z" />
                    </svg>
                  </a>
                )}
                {instagramUrl && (
                  <a
                    href={instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Pari Collection Instagram"
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all hover:-translate-y-0.5 ${theme.socialBtn}`}
                  >
                    <svg className="w-4 h-4 fill-none stroke-current" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                      <rect x="3" y="3" width="18" height="18" rx="5" />
                      <circle cx="12" cy="12" r="4" />
                      <circle cx="17.5" cy="6.5" r="1" className="fill-current stroke-none" />
                    </svg>
                  </a>
                )}
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Pari Collection WhatsApp"
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all hover:-translate-y-0.5 ${theme.waBtn}`}
                  >
                    <MessageCircle className="w-4 h-4" />
                  </a>
                )}
                {youtubeUrl && (
                  <a
                    href={youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Pari Collection YouTube"
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all hover:-translate-y-0.5 ${theme.socialBtn}`}
                  >
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5a2.7 2.7 0 0 0-1.9 1.9C2 8.9 2 12 2 12s0 3.1.4 4.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8zM10 15.2V8.8l5.5 3.2L10 15.2z" />
                    </svg>
                  </a>
                )}
              </div>
            )}
          </div>

          {/* COLUMN 2: QUICK LINKS */}
          <div>
            <button
              type="button"
              onClick={() => setOpenCol(openCol === 'quick' ? null : 'quick')}
              className={`w-full md:pointer-events-none flex items-center justify-between text-left pb-2 md:pb-3 border-b ${theme.colDivider}`}
            >
              <span className={`text-xs font-bold uppercase tracking-[0.16em] ${theme.colTitle}`}>Quick Links</span>
              <ChevronDown
                className={`w-4 h-4 md:hidden transition-transform ${theme.chevron} ${
                  openCol === 'quick' ? 'rotate-180' : ''
                }`}
              />
            </button>
            <ul className={`mt-3 space-y-2 text-sm ${openCol === 'quick' ? 'block' : 'hidden md:block'}`}>
              {quickLinks.map((item) => (
                <li key={item.route}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    className={`hover:translate-x-0.5 transition-all cursor-pointer text-left ${theme.link}`}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* COLUMN 3: CUSTOMER SUPPORT */}
          <div>
            <button
              type="button"
              onClick={() => setOpenCol(openCol === 'support' ? null : 'support')}
              className={`w-full md:pointer-events-none flex items-center justify-between text-left pb-2 md:pb-3 border-b ${theme.colDivider}`}
            >
              <span className={`text-xs font-bold uppercase tracking-[0.16em] ${theme.colTitle}`}>
                Customer Support
              </span>
              <ChevronDown
                className={`w-4 h-4 md:hidden transition-transform ${theme.chevron} ${
                  openCol === 'support' ? 'rotate-180' : ''
                }`}
              />
            </button>
            <ul className={`mt-3 space-y-2 text-sm ${openCol === 'support' ? 'block' : 'hidden md:block'}`}>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigatePortalTab('home')}
                  className={`hover:translate-x-0.5 transition-all cursor-pointer text-left ${theme.link}`}
                >
                  My Account
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigatePortalTab('coupons')}
                  className={`hover:translate-x-0.5 transition-all cursor-pointer text-left ${theme.link}`}
                >
                  My Coupons
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigatePortalTab('scratch')}
                  className={`hover:translate-x-0.5 transition-all cursor-pointer text-left ${theme.link}`}
                >
                  My Scratch Cards
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('faq')}
                  className={`hover:translate-x-0.5 transition-all cursor-pointer text-left ${theme.link}`}
                >
                  Frequently Asked Questions
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() =>
                    isCustomerLoggedIn ? onNavigatePortalTab('support') : onNavigate('contact')
                  }
                  className={`hover:translate-x-0.5 transition-all cursor-pointer text-left ${theme.link}`}
                >
                  Customer Support
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('grievance')}
                  className={`hover:translate-x-0.5 transition-all cursor-pointer text-left ${theme.link}`}
                >
                  Grievance &amp; Complaints
                </button>
              </li>
            </ul>
          </div>

          {/* COLUMN 4: IMPORTANT INFORMATION */}
          <div>
            <button
              type="button"
              onClick={() => setOpenCol(openCol === 'legal' ? null : 'legal')}
              className={`w-full md:pointer-events-none flex items-center justify-between text-left pb-2 md:pb-3 border-b ${theme.colDivider}`}
            >
              <span className={`text-xs font-bold uppercase tracking-[0.16em] ${theme.colTitle}`}>
                Important Information
              </span>
              <ChevronDown
                className={`w-4 h-4 md:hidden transition-transform ${theme.chevron} ${
                  openCol === 'legal' ? 'rotate-180' : ''
                }`}
              />
            </button>
            <ul className={`mt-3 space-y-2 text-sm ${openCol === 'legal' ? 'block' : 'hidden md:block'}`}>
              {importantLinks.map((item) => (
                <li key={item.route}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    className={`hover:translate-x-0.5 transition-all cursor-pointer text-left ${theme.link}`}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Dynamic Contact Information Strip (Loaded from Admin Settings) */}
        <div className={`mt-10 pt-8 border-t ${theme.divider}`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              {storeAddress && (
                <div className="flex items-start gap-2.5">
                  <MapPin className={`w-4 h-4 shrink-0 mt-0.5 ${theme.accentIcon}`} />
                  <div>
                    <span className={`block uppercase tracking-wider text-[10px] ${theme.muted}`}>Store Address</span>
                    <span className={theme.heading}>{storeAddress}</span>
                  </div>
                </div>
              )}

              {waDigits && (
                <div className="flex items-start gap-2.5">
                  <MessageCircle className={`w-4 h-4 shrink-0 mt-0.5 ${theme.accentIcon}`} />
                  <div>
                    <span className={`block uppercase tracking-wider text-[10px] ${theme.muted}`}>WhatsApp</span>
                    <span className={`font-mono tabular-nums ${theme.heading}`}>+{waDigits}</span>
                  </div>
                </div>
              )}

              {contactDigits && (
                <div className="flex items-start gap-2.5">
                  <Phone className={`w-4 h-4 shrink-0 mt-0.5 ${theme.accentIcon}`} />
                  <div>
                    <span className={`block uppercase tracking-wider text-[10px] ${theme.muted}`}>Contact Number</span>
                    <span className={`font-mono tabular-nums ${theme.heading}`}>{config?.contactNumber}</span>
                  </div>
                </div>
              )}

              {businessEmail && (
                <div className="flex items-start gap-2.5">
                  <Mail className={`w-4 h-4 shrink-0 mt-0.5 ${theme.accentIcon}`} />
                  <div>
                    <span className={`block uppercase tracking-wider text-[10px] ${theme.muted}`}>Business Email</span>
                    <span className={`break-all ${theme.heading}`}>{businessEmail}</span>
                  </div>
                </div>
              )}

              {openingHours && (
                <div className="flex items-start gap-2.5">
                  <Clock className={`w-4 h-4 shrink-0 mt-0.5 ${theme.accentIcon}`} />
                  <div>
                    <span className={`block uppercase tracking-wider text-[10px] ${theme.muted}`}>Opening Hours</span>
                    <span className={theme.heading}>{openingHours}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-2">
              {telDigits && (
                <a
                  href={`tel:+${telDigits}`}
                  className={`min-h-[42px] px-4 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${theme.callBtn}`}
                >
                  <Phone className={`w-3.5 h-3.5 ${theme.callIcon}`} />
                  <span>Call Now</span>
                </a>
              )}
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 rounded-xl bg-[#15803D] hover:bg-[#166534] text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp Us</span>
                </a>
              )}
              {directionsUrl && (
                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 rounded-xl bg-[#C2185B] hover:bg-[#A01149] text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Get Directions</span>
                  <ExternalLink className="w-3 h-3 opacity-80" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Copyright & Bottom Bar */}
      <div className={theme.bottomBar}>
        <div className="max-w-6xl mx-auto px-4 md:px-7 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <p className="tabular-nums">
            © {new Date().getFullYear()} {shopName}. All Rights Reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className={`cursor-pointer ${theme.bottomLink}`}
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('terms')}
              className={`cursor-pointer ${theme.bottomLink}`}
            >
              Terms &amp; Conditions
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sitemap')}
              className={`cursor-pointer ${theme.bottomLink}`}
            >
              Sitemap
            </button>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${theme.adminBtn}`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Store Admin</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

function handleSubscribeOrUnsub(fn: (e: FormEvent) => Promise<void>) {
  return (e: FormEvent) => {
    void fn(e);
  };
}
