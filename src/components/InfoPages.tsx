import { useState, type FormEvent } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api.ts';
import { PUBLIC_PAGE_CATALOG, ROUTES } from '../routes.ts';
import type { PublicConfig } from '../types.ts';
import { Breadcrumbs, type BreadcrumbItem } from './Breadcrumbs.tsx';
import { PageMeta } from './PageMeta.tsx';

export type InfoPageMode =
  | 'about'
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

interface InfoPagesProps {
  mode: InfoPageMode;
  config: PublicConfig | null;
  configLoading?: boolean;
  configError?: string | null;
}

const REVIEWS = [
  {
    name: 'Ananya Verma',
    city: 'Lucknow',
    text: 'Ordered bridal lehengas and festive Banarasi sarees at the store. Scanning the Prime counter QR unlocked ₹150 OFF immediately at billing!',
    category: 'Bridal Sarees',
  },
  {
    name: 'Priya Sharma',
    city: 'Indore',
    text: 'Love how transparent the scratch card rewards are—everything syncs right inside my Customer Portal with proper receipts.',
    category: 'Festive Kurtis',
  },
  {
    name: 'Meera Patel',
    city: 'Surat',
    text: 'Warm store hospitality and genuine craftsmanship. Their festive offers on WhatsApp help me pick new arrivals before stock runs out.',
    category: 'Designer Suits',
  },
];

const FAQS = [
  {
    q: 'How do I earn and use a Pari Collection Scratch Card?',
    a: 'Join Prime Membership online or at our store counter, or receive festive campaigns from store admins. Scratch your card once inside My Scratch Cards to reveal a server-verified prize, then present the generated QR code at billing.',
  },
  {
    q: 'Can one scratch card be redeemed multiple times?',
    a: 'No. Each scratch card is tied to a unique PARISC ID, cryptographic QR token, and single-use transaction record. Once redeemed by a cashier, it cannot be used again.',
  },
  {
    q: 'How does the Customer Portal protect my privacy?',
    a: 'Each member is assigned a permanent unique Customer ID (e.g., PARI-202612-000001). Coupons, scratch cards, and store invoices are strictly scoped to your account, and cashier verification screens mask your phone number.',
  },
  {
    q: 'Can I unsubscribe from WhatsApp promotional updates?',
    a: 'Yes. You can opt out anytime using the Unsubscribe option inside the website footer or by messaging our store WhatsApp number.',
  },
];

const MODE_TO_PATH: Record<InfoPageMode, string> = {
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

function getBreadcrumbs(mode: InfoPageMode): BreadcrumbItem[] {
  const base: BreadcrumbItem[] = [{ label: 'Home', to: ROUTES.HOME }];
  const catalogEntry = PUBLIC_PAGE_CATALOG.find((p) => p.path === MODE_TO_PATH[mode]);
  return [...base, { label: catalogEntry?.label || 'Store Page' }];
}

export function InfoPages({ mode, config, configLoading = false, configError = null }: InfoPagesProps) {
  const shopName = config?.shopName?.trim() || 'Pari Collection';
  const storeAddress = config?.storeAddress?.trim() || 'Store Showroom Address configured in Store Settings';
  const openingHours = config?.openingHours?.trim() || 'Store hours configured in Admin Settings';
  const waDigits = (config?.whatsappShopNumber || '').replace(/\D/g, '');
  const contactNumber = config?.contactNumber?.trim() || '';
  const businessEmail = config?.businessEmail?.trim() || '';
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Contact enquiry state
  const [enqName, setEnqName] = useState('');
  const [enqPhone, setEnqPhone] = useState('');
  const [enqEmail, setEnqEmail] = useState('');
  const [enqMessage, setEnqMessage] = useState('');
  const [enqSubmitting, setEnqSubmitting] = useState(false);
  const [enqError, setEnqError] = useState<string | null>(null);
  const [enqSuccess, setEnqSuccess] = useState<string | null>(null);

  const canonicalPath = MODE_TO_PATH[mode];
  const meta = PUBLIC_PAGE_CATALOG.find((entry) => entry.path === canonicalPath) || {
    title: `${shopName} — Store Information`,
    description: `Explore ${shopName} collections, store offers, customer rewards, and store policies.`,
  };

  async function handleEnquirySubmit(e: FormEvent) {
    e.preventDefault();
    setEnqError(null);
    setEnqSuccess(null);
    if (enqName.trim().length < 2) {
      setEnqError('Please enter your name.');
      return;
    }
    if (enqMessage.trim().length < 5) {
      setEnqError('Please enter your message or enquiry details.');
      return;
    }
    setEnqSubmitting(true);
    try {
      const res = await api.submitPublicEnquiry({
        name: enqName.trim(),
        phone: enqPhone.trim() || undefined,
        email: enqEmail.trim() || undefined,
        message: enqMessage.trim(),
      });
      setEnqSuccess(res.message);
      setEnqName('');
      setEnqPhone('');
      setEnqEmail('');
      setEnqMessage('');
    } catch (err) {
      setEnqError(err instanceof Error ? err.message : 'Unable to send enquiry right now.');
    } finally {
      setEnqSubmitting(false);
    }
  }

  return (
    <section className="py-8 md:py-14 min-h-[70vh] bg-[#FFFCFA]">
      <PageMeta
        title={meta.title}
        description={meta.description}
        canonicalPath={canonicalPath}
        jsonLd={
          mode === 'faq'
            ? {
                '@type': 'FAQPage',
                mainEntity: FAQS.map((f) => ({
                  '@type': 'Question',
                  name: f.q,
                  acceptedAnswer: { '@type': 'Answer', text: f.a },
                })),
              }
            : {
                '@type': 'WebPage',
                name: meta.title,
                description: meta.description,
              }
        }
      />

      <div className="max-w-5xl mx-auto px-4 md:px-7 space-y-6">
        <Breadcrumbs items={getBreadcrumbs(mode)} />

        {mode === 'about' && (
          <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-9 space-y-5 shadow-xs">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C2185B]">About {shopName}</p>
            <h1 className="font-display text-3xl font-bold text-[#1F1419]">
              {config?.shopTagline || 'Your Style, Your Elegance.'}
            </h1>
            <p className="text-sm sm:text-base text-[#5C4650] leading-relaxed">
              {config?.footerDescription ||
                `${shopName} is a curated women's ethnic and contemporary fashion store dedicated to timeless silhouettes, fine fabrics, and personal styling assistance.`}
            </p>
            <p className="text-sm text-[#5C4650] leading-relaxed">
              Through our digital Prime Membership &amp; Customer Portal, guests enjoy exclusive festive offers, server-verified lucky scratch cards, and instant single-scan QR redemption at our offline billing counter.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to={ROUTES.OFFERS}
                className="min-h-[44px] px-5 rounded-xl bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] inline-flex items-center"
              >
                View Latest Offers
              </Link>
              <Link
                to={ROUTES.PRIME_MEMBERSHIP}
                className="min-h-[44px] px-5 rounded-xl border border-[#1F1419]/20 text-sm font-semibold text-[#1F1419] hover:border-[#C2185B] inline-flex items-center"
              >
                Join Prime Membership
              </Link>
            </div>
          </div>
        )}

        {mode === 'offers' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-8 space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C2185B]">Store Promotions</p>
              <h1 className="font-display text-3xl font-bold text-[#1F1419]">Latest Offers &amp; Campaigns</h1>
              <p className="text-sm text-[#5C4650]">
                Claim live store offers directly inside your Customer Portal to unlock coupon codes for your next store visit.
              </p>
            </div>

            {configLoading ? (
              <div className="bg-white rounded-2xl border border-[#1F1419]/10 p-8 text-center text-sm text-[#5C4650]">
                Loading live store offers...
              </div>
            ) : configError ? (
              <div className="bg-[#FDF1F3] rounded-2xl border border-[#F2C2C8] p-6 text-sm text-[#A11A2B]">
                {configError}
              </div>
            ) : !config?.activeOffers || config.activeOffers.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#1F1419]/10 p-8 text-center space-y-3">
                <Sparkles className="w-7 h-7 text-[#C2185B] mx-auto" />
                <p className="text-sm font-semibold text-[#1F1419]">
                  {config?.activeCampaignName || 'Festive Store Rewards Active'}
                </p>
                <p className="text-xs text-[#5C4650]">
                  Sign in to your Customer Account to claim member-only offers and view available scratch cards.
                </p>
                <Link
                  to={ROUTES.ACCOUNT_REWARDS}
                  className="min-h-[44px] px-5 rounded-xl bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] inline-flex items-center"
                >
                  Open My Rewards
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {config.activeOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className="bg-white rounded-2xl border border-[#F0D78C] p-6 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <span className="inline-block px-2.5 py-0.5 text-[11px] font-bold rounded-md bg-[#FFF9E6] text-[#B45309] border border-[#F0D78C]">
                        {offer.category || 'Festival'} Offer
                      </span>
                      <h2 className="font-display text-xl font-bold text-[#1F1419]">{offer.title || offer.name}</h2>
                      <p className="text-xs text-[#5C4650]">{offer.description || offer.terms}</p>
                      <p className="text-xs text-[#7A626D] tabular-nums">
                        Min bill ₹{offer.minimumPurchase ?? 499} · Valid till {offer.expiryDate || `${offer.expiryDays} days`}
                      </p>
                    </div>
                    <Link
                      to={ROUTES.ACCOUNT_REWARDS}
                      className="w-full min-h-[42px] rounded-xl bg-[#C2185B] text-white text-xs font-semibold hover:bg-[#A01149] inline-flex items-center justify-center"
                    >
                      Sign In &amp; Claim Offer
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {(mode === 'location' || mode === 'contact') && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-9 space-y-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C2185B]">
                  {mode === 'location' ? 'Visit Our Store' : 'Store Assistance'}
                </p>
                <h1 className="font-display text-3xl font-bold text-[#1F1419] mt-1">
                  {mode === 'location' ? 'Store Location & Hours' : `Contact ${shopName}`}
                </h1>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 p-4 flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-[#C2185B] shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-[#1F1419]">Store Address</strong>
                    <span className="text-[#5C4650]">{storeAddress}</span>
                  </div>
                </div>
                <div className="rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 p-4 flex items-start gap-3">
                  <Clock className="w-5 h-5 text-[#C2185B] shrink-0 mt-0.5" />
                  <div>
                    <strong className="block text-[#1F1419]">Opening Hours</strong>
                    <span className="text-[#5C4650]">{openingHours}</span>
                  </div>
                </div>
                {waDigits && (
                  <div className="rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 p-4 flex items-start gap-3">
                    <MessageCircle className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-[#1F1419]">Official WhatsApp</strong>
                      <span className="font-mono text-[#5C4650] tabular-nums">+{waDigits}</span>
                    </div>
                  </div>
                )}
                {contactNumber && (
                  <div className="rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 p-4 flex items-start gap-3">
                    <Phone className="w-5 h-5 text-[#C2185B] shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-[#1F1419]">Contact Number</strong>
                      <span className="font-mono text-[#5C4650] tabular-nums">{contactNumber}</span>
                    </div>
                  </div>
                )}
                {businessEmail && (
                  <div className="rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 p-4 flex items-start gap-3 md:col-span-2">
                    <Mail className="w-5 h-5 text-[#C2185B] shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-[#1F1419]">Business Email</strong>
                      <span className="text-[#5C4650]">{businessEmail}</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-3">
                {(contactNumber || waDigits) && (
                  <a
                    href={`tel:+${(contactNumber || waDigits).replace(/\D/g, '')}`}
                    className="min-h-[44px] px-5 rounded-xl border border-[#C2185B] text-[#C2185B] text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Call Now</span>
                  </a>
                )}
                {waDigits && (
                  <a
                    href={`https://wa.me/${waDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-5 rounded-xl bg-[#15803D] text-white text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp Us</span>
                  </a>
                )}
                {config?.storeAddress && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(config.storeAddress)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-5 rounded-xl bg-[#C2185B] text-white text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <Navigation className="w-4 h-4" />
                    <span>Get Directions</span>
                  </a>
                )}
              </div>
            </div>

            {mode === 'contact' && (
              <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-9 space-y-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#1F1419]">Send a Store Enquiry</h2>
                  <p className="text-xs sm:text-sm text-[#5C4650] mt-1">
                    Ask about bridal styling, saree availability, alterations, or your Prime Membership rewards.
                  </p>
                </div>

                {enqError && (
                  <div className="p-3 rounded-xl border border-[#DC2626]/25 bg-[#DC2626]/5 text-xs font-medium text-[#991B1B]">
                    {enqError}
                  </div>
                )}
                {enqSuccess && (
                  <div className="p-3 rounded-xl border border-[#15803D]/25 bg-[#15803D]/5 text-xs font-medium text-[#166534]">
                    {enqSuccess}
                  </div>
                )}

                <form onSubmit={(e) => void handleEnquirySubmit(e)} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="enq-name" className="block text-xs font-semibold text-[#1F1419] mb-1">
                        Your Name *
                      </label>
                      <input
                        id="enq-name"
                        type="text"
                        required
                        value={enqName}
                        onChange={(e) => setEnqName(e.target.value)}
                        placeholder="e.g. Priya Sharma"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1F1419]/15 text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="enq-phone" className="block text-xs font-semibold text-[#1F1419] mb-1">
                        WhatsApp / Phone
                      </label>
                      <input
                        id="enq-phone"
                        type="tel"
                        maxLength={10}
                        value={enqPhone}
                        onChange={(e) => setEnqPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="10-digit number"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1F1419]/15 text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label htmlFor="enq-email" className="block text-xs font-semibold text-[#1F1419] mb-1">
                        Email (Optional)
                      </label>
                      <input
                        id="enq-email"
                        type="email"
                        value={enqEmail}
                        onChange={(e) => setEnqEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1F1419]/15 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="enq-msg" className="block text-xs font-semibold text-[#1F1419] mb-1">
                      Message / Enquiry *
                    </label>
                    <textarea
                      id="enq-msg"
                      rows={3}
                      required
                      value={enqMessage}
                      onChange={(e) => setEnqMessage(e.target.value)}
                      placeholder="Write your question or visit request..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#1F1419]/15 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={enqSubmitting}
                    className="min-h-[46px] px-6 rounded-xl bg-[#C2185B] hover:bg-[#A01149] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    <span>{enqSubmitting ? 'Sending Enquiry...' : 'Submit Store Enquiry'}</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {mode === 'reviews' && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-8">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C2185B]">Guest Stories</p>
              <h1 className="font-display text-3xl font-bold text-[#1F1419] mt-1">Customer Reviews</h1>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {REVIEWS.map((r) => (
                <div key={r.name} className="bg-white rounded-2xl border border-[#1F1419]/10 p-5 space-y-3">
                  <div className="flex items-center gap-1 text-[#D97706]">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-current" />
                    ))}
                  </div>
                  <p className="text-xs text-[#5C4650] leading-relaxed">&ldquo;{r.text}&rdquo;</p>
                  <div className="pt-2 border-t border-[#1F1419]/10 text-xs">
                    <strong className="text-[#1F1419] block">{r.name}</strong>
                    <span className="text-[#7A626D]">
                      {r.city} · {r.category}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'faq' && (
          <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-8 space-y-4">
            <h1 className="font-display text-3xl font-bold text-[#1F1419]">Frequently Asked Questions</h1>
            <div className="divide-y divide-[#1F1419]/10">
              {FAQS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q} className="py-3.5">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? null : idx)}
                      className="w-full flex items-center justify-between gap-3 text-left text-sm font-semibold text-[#1F1419] cursor-pointer"
                    >
                      <span>{item.q}</span>
                      {open ? (
                        <ChevronUp className="w-4 h-4 text-[#C2185B] shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#7A626D] shrink-0" />
                      )}
                    </button>
                    {open && <p className="text-xs sm:text-sm text-[#5C4650] mt-2 leading-relaxed">{item.a}</p>}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {mode === 'grievance' && (
          <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-9 space-y-4">
            <h1 className="font-display text-3xl font-bold text-[#1F1419]">Grievance &amp; Complaints</h1>
            <p className="text-sm text-[#5C4650] leading-relaxed">
              We take billing accuracy, product quality, coupon honoring, and privacy concerns seriously. If you experience any issue with a purchase or scratch card redemption at {shopName}, please contact our Store Manager directly with your Customer ID and Invoice or Transaction ID.
            </p>
            <div className="rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 p-4 text-xs sm:text-sm space-y-1.5 text-[#1F1419]">
              <p>
                <strong>Store Desk:</strong> {storeAddress}
              </p>
              {waDigits && (
                <p>
                  <strong>WhatsApp Escalation:</strong> +{waDigits}
                </p>
              )}
              {businessEmail && (
                <p>
                  <strong>Email:</strong> {businessEmail}
                </p>
              )}
              <p>
                <strong>Response Target:</strong> Within 2 business days (Asia/Kolkata working hours).
              </p>
            </div>
          </div>
        )}

        {mode === 'sitemap' && (
          <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-9 space-y-6">
            <h1 className="font-display text-3xl font-bold text-[#1F1419]">{shopName} Sitemap</h1>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
              <div className="space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#C2185B]">Store Pages</h2>
                <ul className="space-y-1.5 text-[#5C4650]">
                  <li><Link to={ROUTES.HOME} className="hover:text-[#C2185B]">Home</Link></li>
                  <li><Link to={ROUTES.ABOUT} className="hover:text-[#C2185B]">About Us</Link></li>
                  <li><Link to={ROUTES.OFFERS} className="hover:text-[#C2185B]">Latest Offers</Link></li>
                </ul>
              </div>
              <div className="space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#C2185B]">Membership &amp; Support</h2>
                <ul className="space-y-1.5 text-[#5C4650]">
                  <li><Link to={ROUTES.PRIME_MEMBERSHIP} className="hover:text-[#C2185B]">Join Prime Membership</Link></li>
                  <li><Link to={ROUTES.LOGIN} className="hover:text-[#C2185B]">Customer Login</Link></li>
                  <li><Link to={ROUTES.REGISTER} className="hover:text-[#C2185B]">Customer Registration</Link></li>
                  <li><Link to={ROUTES.ACCOUNT} className="hover:text-[#C2185B]">Customer Dashboard</Link></li>
                  <li><Link to={ROUTES.STORE_LOCATION} className="hover:text-[#C2185B]">Store Location</Link></li>
                  <li><Link to={ROUTES.CONTACT} className="hover:text-[#C2185B]">Contact Us</Link></li>
                  <li><Link to={ROUTES.REVIEWS} className="hover:text-[#C2185B]">Customer Reviews</Link></li>
                  <li><Link to={ROUTES.FAQ} className="hover:text-[#C2185B]">FAQs</Link></li>
                </ul>
              </div>
              <div className="space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#C2185B]">Policies &amp; Portals</h2>
                <ul className="space-y-1.5 text-[#5C4650]">
                  <li><Link to={ROUTES.GRIEVANCE} className="hover:text-[#C2185B]">Grievance &amp; Complaints</Link></li>
                  <li><Link to={ROUTES.PRIVACY} className="hover:text-[#C2185B]">Privacy Policy</Link></li>
                  <li><Link to={ROUTES.TERMS} className="hover:text-[#C2185B]">Terms &amp; Conditions</Link></li>
                  <li><Link to={ROUTES.REFUND_POLICY} className="hover:text-[#C2185B]">Refund &amp; Exchange Policy</Link></li>
                  <li><Link to={ROUTES.COUPON_POLICY} className="hover:text-[#C2185B]">Coupon &amp; Scratch Card Policy</Link></li>
                  <li><Link to={ROUTES.SHIPPING_POLICY} className="hover:text-[#C2185B]">Shipping &amp; Delivery Policy</Link></li>
                  <li><Link to={ROUTES.DISCLAIMER} className="hover:text-[#C2185B]">Disclaimer</Link></li>
                  <li><Link to={ROUTES.COOKIE_POLICY} className="hover:text-[#C2185B]">Cookie Policy</Link></li>
                  <li><Link to={ROUTES.CASHIER_SCAN} className="hover:text-[#C2185B]">Cashier QR Scanner</Link></li>
                  <li><Link to={ROUTES.ADMIN_LOGIN} className="hover:text-[#C2185B]">Store Admin Login</Link></li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {(mode === 'privacy' ||
          mode === 'terms' ||
          mode === 'refund-policy' ||
          mode === 'coupon-policy' ||
          mode === 'shipping-policy' ||
          mode === 'disclaimer' ||
          mode === 'cookie-policy') && (
          <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-9 space-y-4">
            <div className="inline-flex items-center gap-2 text-[#C2185B]">
              <ShieldCheck className="w-5 h-5" />
              <span className="text-xs font-bold uppercase tracking-wider">Official Store Policy</span>
            </div>
            <h1 className="font-display text-3xl font-bold text-[#1F1419]">
              {mode === 'privacy' && 'Privacy Policy'}
              {mode === 'terms' && 'Terms & Conditions'}
              {mode === 'refund-policy' && 'Refund & Exchange Policy'}
              {mode === 'coupon-policy' && 'Coupon & Scratch Card Policy'}
              {mode === 'shipping-policy' && 'Shipping & Delivery Policy'}
              {mode === 'disclaimer' && 'Disclaimer'}
              {mode === 'cookie-policy' && 'Cookie Policy'}
            </h1>
            <div className="space-y-3 text-sm text-[#5C4650] leading-relaxed">
              {mode === 'privacy' && (
                <>
                  <p>
                    {shopName} collects your name, WhatsApp mobile number, optional email address, and store preferences strictly to issue your unique Customer ID, maintain purchase history, and deliver promotional offers you consent to receive.
                  </p>
                  <p>
                    Staff verification screens mask customer phone numbers, and verification QR tokens contain no personal contact details. You may unsubscribe from promotional WhatsApp alerts anytime from the footer.
                  </p>
                </>
              )}
              {mode === 'terms' && (
                <>
                  <p>
                    Use of the {shopName} Customer Portal, Prime Membership, and promotional campaigns is subject to applicable minimum purchase amounts, validity dates in Asia/Kolkata time, and offline billing counter verification.
                  </p>
                  <p>
                    Accounts found engaging in automated scraping, tampering, or unauthorized card redemption attempts may be deactivated by store administrators.
                  </p>
                </>
              )}
              {mode === 'refund-policy' && (
                <>
                  <p>
                    Purchases made at our offline store may be eligible for size or piece exchange within 7 days of the invoice date provided garments are unworn, unwashed, with original price tags intact and original bill presented.
                  </p>
                  <p>
                    Altered bridal couture, festive clearance items, and redeemed promotional discounts are non-refundable unless defective at delivery.
                  </p>
                </>
              )}
              {mode === 'coupon-policy' && (
                <>
                  <p>
                    Every digital coupon and scratch card reward is assigned securely on the server, bound exclusively to one Customer ID, and strictly single-use.
                  </p>
                  <p>
                    Scratch cards cannot be transferred between customers, redeemed past their expiry date, combined with clearance offers unless stated, or exchanged for cash.
                  </p>
                </>
              )}
              {mode === 'shipping-policy' && (
                <p>
                  {shopName} operates primarily as an offline fashion store. Where local courier or bespoke alteration dispatch is arranged at the store counter, timelines and handling fees are confirmed directly on your store invoice.
                </p>
              )}
              {mode === 'disclaimer' && (
                <p>
                  Fabric colors and embroidery details may vary slightly depending on display calibration and lighting. Promotional campaigns and rewards are subject to availability during valid campaign periods.
                </p>
              )}
              {mode === 'cookie-policy' && (
                <p>
                  {shopName} keeps customer and staff authentication tokens strictly in active browser memory and relies only on essential session mechanics required to run your portal safely without third-party ad tracking cookies.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
