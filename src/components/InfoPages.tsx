import { useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  ShieldCheck,
  Sparkles,
  Star,
} from 'lucide-react';
import type { PublicConfig } from '../types.ts';
import type { AppRoute, InfoPageRoute } from './PublicHeader.tsx';

interface InfoPagesProps {
  route: InfoPageRoute;
  config: PublicConfig | null;
  onNavigate: (route: AppRoute) => void;
}

const REVIEWS = [
  {
    name: 'Ananya Verma',
    city: 'Lucknow',
    text: 'Ordered bridal lehengas and festive Banarasi sarees at the boutique. Scanning the Prime counter QR unlocked ₹150 OFF immediately at billing!',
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
    text: 'Warm boutique hospitality and genuine craftsmanship. Their festive offers on WhatsApp help me pick new arrivals before stock runs out.',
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

const COLLECTIONS = [
  {
    title: 'Bridal & Wedding Couture',
    detail: 'Hand-embroidered bridal lehengas, zari weaves, and coordinated trousseau sarees crafted for wedding ceremonies.',
    tag: 'Signature Couture',
  },
  {
    title: 'Silk & Festive Sarees',
    detail: 'Kanjivaram, Banarasi, Organza, and Chanderi drapes curated for Diwali, Karwa Chauth, Teej, and family celebrations.',
    tag: 'Heritage Weaves',
  },
  {
    title: 'Designer Kurtis & Sets',
    detail: 'Breathable cotton, silk-blend, and Anarkali sets suited for everyday elegance, office wear, and festive gatherings.',
    tag: 'Everyday Elegance',
  },
  {
    title: 'Dupattas & Occasion Accessories',
    detail: 'Phulkari dupattas, embroidered potli bags, and finishing accents tailored to complement every ethnic silhouette.',
    tag: 'Finishing Touches',
  },
];

export function InfoPages({ route, config, onNavigate }: InfoPagesProps) {
  const shopName = config?.shopName?.trim() || 'Pari Collection';
  const storeAddress = config?.storeAddress?.trim() || 'Boutique Showroom Address configured in Store Settings';
  const openingHours = config?.openingHours?.trim() || 'Store hours configured in Admin Settings';
  const waDigits = (config?.whatsappShopNumber || '').replace(/\D/g, '');
  const contactNumber = config?.contactNumber?.trim() || '';
  const businessEmail = config?.businessEmail?.trim() || '';
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const backButton = (
    <button
      type="button"
      onClick={() => onNavigate('home')}
      className="min-h-[40px] px-4 rounded-xl border border-[#1F1419]/15 bg-white text-xs font-semibold text-[#5C4650] hover:text-[#1F1419] hover:border-[#C2185B] inline-flex items-center gap-1.5 cursor-pointer"
    >
      <ArrowLeft className="w-3.5 h-3.5" />
      <span>Back to {shopName}</span>
    </button>
  );

  return (
    <section className="py-10 md:py-14 bg-[#FFFCFA] min-h-[70vh]">
      <div className="max-w-4xl mx-auto px-4 md:px-7 space-y-6">
        {backButton}

        {route === 'about' && (
          <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-9 space-y-5 shadow-xs">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C2185B]">About {shopName}</p>
            <h1 className="font-display text-3xl font-bold text-[#1F1419]">
              {config?.shopTagline || 'Your Style, Your Elegance.'}
            </h1>
            <p className="text-sm sm:text-base text-[#5C4650] leading-relaxed">
              {config?.footerDescription ||
                `${shopName} is a curated women's ethnic and contemporary fashion boutique dedicated to timeless silhouettes, fine fabrics, and personal styling assistance.`}
            </p>
            <p className="text-sm text-[#5C4650] leading-relaxed">
              Through our digital Prime Membership &amp; Customer Portal, guests enjoy exclusive festive offers, server-verified lucky scratch cards, and instant single-scan QR redemption at our offline billing counter.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('collections')}
                className="min-h-[44px] px-5 rounded-xl bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] cursor-pointer"
              >
                Explore Our Collections
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="min-h-[44px] px-5 rounded-xl border border-[#1F1419]/20 text-sm font-semibold text-[#1F1419] hover:border-[#C2185B] cursor-pointer"
              >
                Join Prime Membership
              </button>
            </div>
          </div>
        )}

        {route === 'collections' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-8 space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C2185B]">Curated Wardrobe</p>
              <h1 className="font-display text-3xl font-bold text-[#1F1419]">Our Collections</h1>
              <p className="text-sm text-[#5C4650]">
                Visit {shopName} in person to experience our latest weaves, seasonal drapes, and personalized tailoring.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {COLLECTIONS.map((col) => (
                <div key={col.title} className="bg-white rounded-2xl border border-[#1F1419]/10 p-6 space-y-2.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#C2185B]">{col.tag}</span>
                  <h2 className="font-display text-xl font-bold text-[#1F1419]">{col.title}</h2>
                  <p className="text-sm text-[#5C4650] leading-relaxed">{col.detail}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {route === 'offers' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-8 space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C2185B]">Boutique Promotions</p>
              <h1 className="font-display text-3xl font-bold text-[#1F1419]">Latest Offers &amp; Campaigns</h1>
              <p className="text-sm text-[#5C4650]">
                Claim live boutique offers directly inside your Customer Portal to unlock coupon codes for your next store visit.
              </p>
            </div>

            {!config?.activeOffers || config.activeOffers.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#1F1419]/10 p-8 text-center space-y-3">
                <Sparkles className="w-7 h-7 text-[#C2185B] mx-auto" />
                <p className="text-sm font-semibold text-[#1F1419]">
                  {config?.activeCampaignName || 'Festive Boutique Rewards Active'}
                </p>
                <p className="text-xs text-[#5C4650]">
                  Sign in to your Customer Portal to claim member-only offers and view available scratch cards.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('portal')}
                  className="min-h-[44px] px-5 rounded-xl bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] cursor-pointer"
                >
                  Open Customer Portal
                </button>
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
                    <button
                      type="button"
                      onClick={() => onNavigate('portal')}
                      className="w-full min-h-[42px] rounded-xl bg-[#C2185B] text-white text-xs font-semibold hover:bg-[#A01149] cursor-pointer"
                    >
                      Sign In &amp; Claim Offer
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {(route === 'location' || route === 'contact') && (
          <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-9 space-y-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C2185B]">
                {route === 'location' ? 'Visit Our Store' : 'Boutique Assistance'}
              </p>
              <h1 className="font-display text-3xl font-bold text-[#1F1419] mt-1">
                {route === 'location' ? 'Store Location & Hours' : `Contact ${shopName}`}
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
        )}

        {route === 'reviews' && (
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

        {route === 'faq' && (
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

        {route === 'grievance' && (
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

        {route === 'sitemap' && (
          <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-9 space-y-6">
            <h1 className="font-display text-3xl font-bold text-[#1F1419]">{shopName} Sitemap</h1>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
              <div className="space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#C2185B]">Boutique &amp; Membership</h2>
                <ul className="space-y-1.5 text-[#5C4650]">
                  <li>
                    <button type="button" onClick={() => onNavigate('home')} className="hover:text-[#C2185B] cursor-pointer">
                      Home
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('about')} className="hover:text-[#C2185B] cursor-pointer">
                      About Us
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('collections')} className="hover:text-[#C2185B] cursor-pointer">
                      Our Collections
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('offers')} className="hover:text-[#C2185B] cursor-pointer">
                      Latest Offers
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('register')} className="hover:text-[#C2185B] cursor-pointer">
                      Join Prime Membership
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('portal')} className="hover:text-[#C2185B] cursor-pointer">
                      Customer Portal
                    </button>
                  </li>
                </ul>
              </div>
              <div className="space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#C2185B]">Store &amp; Support</h2>
                <ul className="space-y-1.5 text-[#5C4650]">
                  <li>
                    <button type="button" onClick={() => onNavigate('location')} className="hover:text-[#C2185B] cursor-pointer">
                      Store Location
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('contact')} className="hover:text-[#C2185B] cursor-pointer">
                      Contact Us
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('reviews')} className="hover:text-[#C2185B] cursor-pointer">
                      Customer Reviews
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('faq')} className="hover:text-[#C2185B] cursor-pointer">
                      FAQs
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('grievance')} className="hover:text-[#C2185B] cursor-pointer">
                      Grievance &amp; Complaints
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('cashier-scan')} className="hover:text-[#C2185B] cursor-pointer">
                      Cashier QR Scanner
                    </button>
                  </li>
                </ul>
              </div>
              <div className="space-y-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#C2185B]">Policies</h2>
                <ul className="space-y-1.5 text-[#5C4650]">
                  <li>
                    <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-[#C2185B] cursor-pointer">
                      Privacy Policy
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('terms')} className="hover:text-[#C2185B] cursor-pointer">
                      Terms &amp; Conditions
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('refund-policy')} className="hover:text-[#C2185B] cursor-pointer">
                      Refund &amp; Exchange Policy
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('coupon-policy')} className="hover:text-[#C2185B] cursor-pointer">
                      Coupon &amp; Scratch Card Policy
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('shipping-policy')} className="hover:text-[#C2185B] cursor-pointer">
                      Shipping &amp; Delivery Policy
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('disclaimer')} className="hover:text-[#C2185B] cursor-pointer">
                      Disclaimer
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => onNavigate('cookie-policy')} className="hover:text-[#C2185B] cursor-pointer">
                      Cookie Policy
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {(route === 'privacy' ||
          route === 'terms' ||
          route === 'refund-policy' ||
          route === 'coupon-policy' ||
          route === 'shipping-policy' ||
          route === 'disclaimer' ||
          route === 'cookie-policy') && (
          <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-9 space-y-4">
            <div className="inline-flex items-center gap-2 text-[#C2185B]">
              <ShieldCheck className="w-5 h-5" />
              <span className="text-xs font-bold uppercase tracking-wider">Official Store Policy</span>
            </div>
            <h1 className="font-display text-3xl font-bold text-[#1F1419]">
              {route === 'privacy' && 'Privacy Policy'}
              {route === 'terms' && 'Terms & Conditions'}
              {route === 'refund-policy' && 'Refund & Exchange Policy'}
              {route === 'coupon-policy' && 'Coupon & Scratch Card Policy'}
              {route === 'shipping-policy' && 'Shipping & Delivery Policy'}
              {route === 'disclaimer' && 'Disclaimer'}
              {route === 'cookie-policy' && 'Cookie Policy'}
            </h1>
            <div className="space-y-3 text-sm text-[#5C4650] leading-relaxed">
              {route === 'privacy' && (
                <>
                  <p>
                    {shopName} collects your name, WhatsApp mobile number, optional email address, and boutique preferences strictly to issue your unique Customer ID, maintain purchase history, and deliver promotional offers you consent to receive.
                  </p>
                  <p>
                    Staff verification screens mask customer phone numbers, and verification QR tokens contain no personal contact details. You may unsubscribe from promotional WhatsApp alerts anytime from the footer.
                  </p>
                </>
              )}
              {route === 'terms' && (
                <>
                  <p>
                    Use of the {shopName} Customer Portal, Prime Membership, and promotional campaigns is subject to applicable minimum purchase amounts, validity dates in Asia/Kolkata time, and offline billing counter verification.
                  </p>
                  <p>
                    Accounts found engaging in automated scraping, tampering, or unauthorized card redemption attempts may be deactivated by store administrators.
                  </p>
                </>
              )}
              {route === 'refund-policy' && (
                <>
                  <p>
                    Purchases made at our offline boutique may be eligible for size or piece exchange within 7 days of the invoice date provided garments are unworn, unwashed, with original price tags intact and original bill presented.
                  </p>
                  <p>
                    Altered bridal couture, festive clearance items, and redeemed promotional discounts are non-refundable unless defective at delivery.
                  </p>
                </>
              )}
              {route === 'coupon-policy' && (
                <>
                  <p>
                    Every digital coupon and scratch card reward is assigned securely on the server, bound exclusively to one Customer ID, and strictly single-use.
                  </p>
                  <p>
                    Scratch cards cannot be transferred between customers, redeemed past their expiry date, combined with clearance offers unless stated, or exchanged for cash.
                  </p>
                </>
              )}
              {route === 'shipping-policy' && (
                <>
                  <p>
                    {shopName} operates primarily as an offline fashion boutique. Where local courier or bespoke alteration dispatch is arranged at the store counter, timelines and handling fees are confirmed directly on your store invoice.
                  </p>
                </>
              )}
              {route === 'disclaimer' && (
                <>
                  <p>
                    Fabric colors and embroidery details may vary slightly depending on display calibration and lighting. Promotional campaigns and rewards are subject to availability during valid campaign periods.
                  </p>
                </>
              )}
              {route === 'cookie-policy' && (
                <>
                  <p>
                    {shopName} keeps customer and staff authentication tokens strictly in active browser memory and relies only on essential session mechanics required to run your portal safely without third-party ad tracking cookies.
                  </p>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
