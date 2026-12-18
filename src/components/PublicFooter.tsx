import { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Clock,
  Crown,
  ExternalLink,
  Gift,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  QrCode,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../routes.ts';
import type { PublicConfig } from '../types.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface PublicFooterProps {
  config: PublicConfig | null;
}

const THEME_CLASSES = {
  wine: {
    shell: 'bg-gradient-to-b from-[#FFF5F8] via-[#FCE4EC]/70 to-[#FFF3F7] text-[#1F1419] border-t border-[#F3CDDB]',
    card: 'bg-white border-[#F3CDDB] shadow-xs',
    divider: 'border-[#F3CDDB]',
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

export function PublicFooter({ config }: PublicFooterProps) {
  const themeKey = config?.footerStyle && config.footerStyle in THEME_CLASSES ? config.footerStyle : 'wine';
  const theme = THEME_CLASSES[themeKey];

  const shopName = config?.shopName?.trim() || 'Pari Collection';
  const tagline = config?.shopTagline?.trim() || 'Your Style, Your Elegance.';
  const description =
    config?.footerDescription?.trim() ||
    "Discover beautiful women's fashion at Pari Collection. Explore elegant collections, exciting promotional offers and exclusive customer rewards. Visit our store and make every occasion special.";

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

  const [openCol, setOpenCol] = useState<'quick' | 'support' | 'legal' | null>('support');

  const quickLinks = [
    { label: 'Home', to: ROUTES.HOME },
    { label: 'About Us', to: ROUTES.ABOUT },
    { label: 'Latest Offers', to: ROUTES.OFFERS },
    { label: 'Prime Membership', to: ROUTES.PRIME_MEMBERSHIP },
    { label: 'Store Location', to: ROUTES.STORE_LOCATION },
    { label: 'Customer Reviews', to: ROUTES.REVIEWS },
  ];

  const supportLinks = [
    { label: 'My Account', to: ROUTES.ACCOUNT },
    { label: 'My Coupons', to: ROUTES.ACCOUNT_COUPONS },
    { label: 'My Scratch Cards', to: ROUTES.ACCOUNT_SCRATCH_CARDS },
    { label: 'Customer Login', to: ROUTES.LOGIN },
    { label: 'Frequently Asked Questions', to: ROUTES.FAQ },
    { label: 'Contact Us', to: ROUTES.CONTACT },
    { label: 'Store Location', to: ROUTES.STORE_LOCATION },
    { label: 'Grievance & Complaints', to: ROUTES.GRIEVANCE },
  ];

  const importantLinks = [
    { label: 'About Us', to: ROUTES.ABOUT },
    { label: 'Customer Reviews', to: ROUTES.REVIEWS },
    { label: 'Privacy Policy', to: ROUTES.PRIVACY },
    { label: 'Terms & Conditions', to: ROUTES.TERMS },
    { label: 'Refund & Exchange Policy', to: ROUTES.REFUND_POLICY },
    { label: 'Coupon & Scratch Card Policy', to: ROUTES.COUPON_POLICY },
    { label: 'Disclaimer & Cookies', to: ROUTES.DISCLAIMER },
  ];

  return (
    <footer className={theme.shell} aria-label="Site Footer">
      {/* Prime Membership Information Strip */}
      <div className={`border-b ${theme.divider}`}>
        <div className="max-w-6xl mx-auto px-4 md:px-7 py-8">
          <div className={`rounded-2xl border p-5 md:p-7 ${theme.card}`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-3">
                <p className={`text-xs font-bold uppercase tracking-[0.18em] ${theme.colTitle}`}>
                  Prime Membership
                </p>
                <h2 className={`font-display text-2xl font-bold ${theme.heading}`}>
                  Privileges for {shopName} Prime Members
                </h2>
                <p className={`text-xs sm:text-sm leading-relaxed ${theme.body}`}>
                  Join Prime Membership free in seconds online or at our showroom counter using your name and 10-digit WhatsApp number. Every member receives a permanent PARI Member ID, instant scratch card rewards, and access to their personal Customer Portal.
                </p>
                <div className="pt-1 flex flex-wrap gap-2.5">
                  <Link
                    to={ROUTES.PRIME_MEMBERSHIP}
                    className="min-h-[42px] px-5 rounded-xl bg-[#C2185B] hover:bg-[#A01149] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                  >
                    <Crown className="w-4 h-4" />
                    <span>Join Prime Membership</span>
                  </Link>
                  <Link
                    to={ROUTES.LOGIN}
                    className={`min-h-[42px] px-4 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors ${theme.callBtn}`}
                  >
                    <span>Member Login</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className={`rounded-xl border p-4 space-y-1.5 ${theme.divider}`}>
                  <div className="flex items-center gap-2">
                    <Gift className={`w-4 h-4 shrink-0 ${theme.accentIcon}`} />
                    <h3 className={`text-sm font-bold ${theme.heading}`}>Instant Lucky Scratch Card</h3>
                  </div>
                  <p className={`text-xs leading-relaxed ${theme.body}`}>
                    Unlock a pre-assigned server-verified scratch card on registration with store savings up to ₹150 OFF or festive gifts.
                  </p>
                </div>

                <div className={`rounded-xl border p-4 space-y-1.5 ${theme.divider}`}>
                  <div className="flex items-center gap-2">
                    <QrCode className={`w-4 h-4 shrink-0 ${theme.accentIcon}`} />
                    <h3 className={`text-sm font-bold ${theme.heading}`}>Single-Scan Counter QR</h3>
                  </div>
                  <p className={`text-xs leading-relaxed ${theme.body}`}>
                    Show your Member ID or coupon QR at the billing counter for fast single-use verification with masked phone privacy.
                  </p>
                </div>

                <div className={`rounded-xl border p-4 space-y-1.5 ${theme.divider}`}>
                  <div className="flex items-center gap-2">
                    <Sparkles className={`w-4 h-4 shrink-0 ${theme.accentIcon}`} />
                    <h3 className={`text-sm font-bold ${theme.heading}`}>Coupons, Rewards &amp; History</h3>
                  </div>
                  <p className={`text-xs leading-relaxed ${theme.body}`}>
                    Track active coupons, scratch cards, loyalty rewards, and past store invoices anytime inside your Customer Account.
                  </p>
                </div>

                <div className={`rounded-xl border p-4 space-y-1.5 ${theme.divider}`}>
                  <div className="flex items-center gap-2">
                    <MessageCircle className={`w-4 h-4 shrink-0 ${theme.accentIcon}`} />
                    <h3 className={`text-sm font-bold ${theme.heading}`}>Priority WhatsApp Invites</h3>
                  </div>
                  <p className={`text-xs leading-relaxed ${theme.body}`}>
                    Opt in for early festive drops, bridal previews, and seasonal member offers delivered straight to WhatsApp.
                  </p>
                </div>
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
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className={`inline-block hover:translate-x-0.5 transition-all text-left ${theme.link}`}
                  >
                    {item.label}
                  </Link>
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
              {supportLinks.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className={`inline-block hover:translate-x-0.5 transition-all text-left ${theme.link}`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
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
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className={`inline-block hover:translate-x-0.5 transition-all text-left ${theme.link}`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Dynamic Contact Information Strip */}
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
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <Link to={ROUTES.PRIVACY} className={theme.bottomLink}>
              Privacy Policy
            </Link>
            <Link to={ROUTES.TERMS} className={theme.bottomLink}>
              Terms &amp; Conditions
            </Link>
            <Link to={ROUTES.SITEMAP} className={theme.bottomLink}>
              Sitemap
            </Link>
            <Link
              to={ROUTES.CASHIER_SCAN}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors ${theme.adminBtn}`}
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Cashier Desk</span>
            </Link>
            <Link
              to={ROUTES.ADMIN_DASHBOARD}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors ${theme.adminBtn}`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Store Admin</span>
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
