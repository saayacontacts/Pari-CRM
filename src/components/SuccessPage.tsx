import { MessageCircle, Sparkles } from 'lucide-react';
import { getCopy } from '../i18n.ts';
import type { Coupon, Customer, Language } from '../types.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface SuccessPageProps {
  lang: Language;
  customer: Customer;
  coupon: Coupon;
  isReturning: boolean;
  whatsappShopNumber: string;
  onOpenScratch: (code: string) => void;
}

export function SuccessPage({
  lang,
  customer,
  coupon,
  isReturning,
  whatsappShopNumber,
  onOpenScratch,
}: SuccessPageProps) {
  const t = getCopy(lang);
  const cleanShopNum = whatsappShopNumber.replace(/\D/g, '') || '919876543210';
  const waGreeting = encodeURIComponent(
    `Namaste PARI COLLECTION! I just joined the Prime Membership (Member ID: ${customer.id}, Name: ${customer.name}). Excited to visit the boutique!`
  );
  const waBoutiqueUrl = `https://wa.me/${cleanShopNum}?text=${waGreeting}`;

  return (
    <section className="py-10 md:py-16 bg-gradient-to-b from-[#FFFCFA] to-white">
      <div className="max-w-3xl mx-auto px-4 md:px-7">
        <div className="text-center mb-8">
          <BrandLogo size="md" alt="Pari Collection" className="mx-auto mb-3" />
          <p className="text-xs font-semibold text-[#C2185B] mb-2">
            {isReturning ? 'Welcome Back, Prime Member' : 'PARI COLLECTION · Prime Membership Pass'}
          </p>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-[#1F1419] text-balance mb-2">
            {t.successTitle}
          </h1>
          <p className="text-sm md:text-base text-[#5C4650]">{t.successSubtitle}</p>
        </div>

        {/* Boutique Member ID Card */}
        <div className="bg-[#FFF3F7] border border-[#F3CDDB] rounded-2xl p-6 md:p-8 mb-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#F3CDDB]">
            <div>
              <span className="text-xs font-semibold text-[#7A626D] block mb-1">{t.memberIdLabel}</span>
              <span className="font-mono text-2xl font-bold text-[#C2185B] tabular-nums">{customer.id}</span>
            </div>
            <span className="px-3 py-1 rounded-md bg-[#FFF9E6] border border-[#F0D78C] text-xs font-bold text-[#634400]">
              {customer.segment} Member · {t.offlineOnlyLabel}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-5 border-b border-[#F3CDDB] text-sm">
            <div>
              <span className="text-xs text-[#7A626D] block">Member Name</span>
              <strong className="text-[#1F1419]">{customer.name}</strong>
            </div>
            <div>
              <span className="text-xs text-[#7A626D] block">WhatsApp Number</span>
              <strong className="font-mono tabular-nums text-[#1F1419]">+91 {customer.phone}</strong>
            </div>
            <div>
              <span className="text-xs text-[#7A626D] block">Assigned Card Code</span>
              <strong className="font-mono tabular-nums text-[#C2185B]">{coupon.code}</strong>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => onOpenScratch(coupon.code)}
              className="flex-1 min-h-[48px] px-6 py-3 rounded-lg bg-[#C2185B] text-white font-semibold text-sm hover:bg-[#A01149] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {t.openScratchBtn}
            </button>

            <a
              href={waBoutiqueUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-h-[48px] px-6 py-3 rounded-lg bg-[#128C4A] text-white font-semibold text-sm hover:bg-[#0E723C] transition-colors inline-flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              {t.chatBoutiqueBtn}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
