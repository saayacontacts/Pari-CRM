import { Gift, MapPin, QrCode, Sparkles } from 'lucide-react';
import { getCopy } from '../i18n.ts';
import type { Language, PublicConfig } from '../types.ts';
import type { AppRoute } from './PublicHeader.tsx';
import showcaseImg from '../assets/images/boutique_showcase_1797447797439.jpg';
import ethnicEditImg from '../assets/images/ethnic_wear_edit_1797447798400.jpg';
import scratchPromoImg from '../assets/images/scratch_card_promo_1797447799422.jpg';

interface HomePageProps {
  config: PublicConfig | null;
  lang: Language;
  onToggleLang: (lang: Language) => void;
  onNavigate: (route: AppRoute, cardCode?: string) => void;
}

export function HomePage({ config, lang, onToggleLang, onNavigate }: HomePageProps) {
  const t = getCopy(lang);
  const tiers = config?.rewardTiers || [];

  return (
    <div className="bg-white">
      {/* Boutique Hero & Language Bar */}
      <section className="bg-gradient-to-b from-[#FFFCFA] to-white py-8 md:py-14 border-b border-[#1F1419]/8">
        <div className="max-w-6xl mx-auto px-4 md:px-7">
          {/* Sub-header Toolbar: Language Switch & Active Campaign Metadata */}
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8 pb-4 border-b border-[#1F1419]/8">
            <div className="flex flex-wrap items-center gap-2 text-xs md:text-sm text-[#5C4650]">
              <span className="font-semibold text-[#C2185B]">{t.heroKicker}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {config ? `${config.clubMemberCount} ${t.clubMembersLabel}` : t.clubMembersLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{t.offlineOnlyLabel}</span>
            </div>

            <div className="inline-flex items-center p-1 bg-[#FFF3F7] border border-[#F3CDDB] rounded-lg">
              <button
                type="button"
                onClick={() => onToggleLang('en')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  lang === 'en' ? 'bg-white text-[#C2185B] shadow-xs' : 'text-[#5C4650] hover:text-[#1F1419]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onToggleLang('hi')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  lang === 'hi' ? 'bg-white text-[#C2185B] shadow-xs' : 'text-[#5C4650] hover:text-[#1F1419]'
                }`}
              >
                हिंदी
              </button>
            </div>
          </div>

          {/* 2-Column Editorial Hero Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <h1 className="font-display text-3xl md:text-5xl font-bold text-[#1F1419] leading-[1.14] text-balance mb-4">
                {t.heroTitle}
              </h1>
              <p className="text-base text-[#5C4650] max-w-[52ch] mb-7 leading-relaxed">
                {t.heroSubtitle}
              </p>

              <div className="flex flex-col sm:flex-row gap-3 mb-7">
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="min-h-[48px] px-6 py-3 rounded-lg bg-[#C2185B] text-white font-semibold text-sm hover:bg-[#A01149] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  {t.heroPrimaryBtn}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('scratch', 'PARI-502481')}
                  className="min-h-[48px] px-6 py-3 rounded-lg bg-[#FFF9E6] border border-[#F0D78C] text-[#634400] font-semibold text-sm hover:bg-[#FDF0C8] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {t.heroSecondaryBtn}
                </button>
              </div>

              {config?.storeAddress && (
                <div className="flex items-start gap-2.5 text-sm text-[#5C4650]">
                  <MapPin className="w-4 h-4 text-[#C2185B] shrink-0 mt-0.5" />
                  <span>{config.storeAddress}</span>
                </div>
              )}
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
              <div className="sm:col-span-2 rounded-2xl overflow-hidden border border-[#F3CDDB] bg-[#FFF3F7] aspect-[16/9]">
                <img
                  src={showcaseImg}
                  alt="Pari Collection women's fashion boutique showroom interior"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="rounded-xl overflow-hidden border border-[#1F1419]/10 bg-[#FFF3F7] aspect-[4/3]">
                <img
                  src={ethnicEditImg}
                  alt="Rose silk saree, marigold embroidered kurti, and gold jhumkas at Pari Collection"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <div className="rounded-xl overflow-hidden border border-[#F0D78C] bg-[#FFF9E6] aspect-[4/3]">
                <img
                  src={scratchPromoImg}
                  alt="Pari Collection gift envelope with champagne gold ribbon"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Reward Tiers */}
      <section className="bg-[#FFF3F7] border-b border-[#F3CDDB] py-12 md:py-16">
        <div className="max-w-6xl mx-auto px-4 md:px-7">
          <div className="max-w-2xl mb-8">
            <p className="text-xs font-semibold text-[#C2185B] mb-1.5">
              {config?.activeCampaignName || 'Lucky Shopping Scratch Card'}
            </p>
            <h2 className="font-display text-2xl md:text-3xl font-bold text-[#1F1419] text-balance mb-2">
              {t.rewardsTitle}
            </h2>
            <p className="text-sm md:text-base text-[#5C4650]">{t.rewardsSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {tiers.map((tier) => (
              <article
                key={tier.id}
                className="bg-white border border-[#F3CDDB] rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <span className="font-display text-xl font-bold text-[#C2185B] block mb-1.5">
                    {lang === 'hi' ? tier.shortLabelHi : tier.shortLabel}
                  </span>
                  <p className="text-sm font-medium text-[#1F1419] leading-snug">
                    {lang === 'hi' ? tier.titleHi : tier.title}
                  </p>
                </div>
                <div className="pt-3 border-t border-[#1F1419]/8 text-xs text-[#7A626D] tabular-nums">
                  <span>{t.minSpendLabel}: ₹{tier.minSpend}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{t.offlineOnlyLabel}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 3-Step Store Visit Guide */}
      <section className="py-12 md:py-16 bg-white">
        <div className="max-w-6xl mx-auto px-4 md:px-7">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C2185B] mb-2">
            <Gift className="w-4 h-4" />
            <span>{t.offlineOnlyLabel}</span>
          </div>
          <h2 className="font-display text-2xl md:text-3xl font-bold text-[#1F1419] mb-8">
            {t.stepsTitle}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <article className="bg-[#FFFCFA] border border-[#1F1419]/10 rounded-xl p-6">
              <span className="inline-block font-mono text-xs font-semibold text-[#634400] bg-[#FFF9E6] border border-[#F0D78C] px-2.5 py-1 rounded-md mb-3 tabular-nums">
                01
              </span>
              <h3 className="text-base font-bold text-[#1F1419] mb-2">{t.step1Title}</h3>
              <p className="text-sm text-[#5C4650]">{t.step1Desc}</p>
            </article>

            <article className="bg-[#FFFCFA] border border-[#1F1419]/10 rounded-xl p-6">
              <span className="inline-block font-mono text-xs font-semibold text-[#634400] bg-[#FFF9E6] border border-[#F0D78C] px-2.5 py-1 rounded-md mb-3 tabular-nums">
                02
              </span>
              <h3 className="text-base font-bold text-[#1F1419] mb-2">{t.step2Title}</h3>
              <p className="text-sm text-[#5C4650]">{t.step2Desc}</p>
            </article>

            <article className="bg-[#FFFCFA] border border-[#1F1419]/10 rounded-xl p-6">
              <span className="inline-block font-mono text-xs font-semibold text-[#634400] bg-[#FFF9E6] border border-[#F0D78C] px-2.5 py-1 rounded-md mb-3 tabular-nums">
                03
              </span>
              <h3 className="text-base font-bold text-[#1F1419] mb-2">{t.step3Title}</h3>
              <p className="text-sm text-[#5C4650]">{t.step3Desc}</p>
            </article>
          </div>
        </div>
      </section>
    </div>
  );
}
