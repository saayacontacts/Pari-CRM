import { ArrowRight, Gift, MapPin, QrCode, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getCopy } from '../i18n.ts';
import { ROUTES } from '../routes.ts';
import type { Language, PublicConfig } from '../types.ts';
import showcaseImg from '../assets/images/boutique_showcase_1797447797439.jpg';
import ethnicEditImg from '../assets/images/ethnic_wear_edit_1797447798400.jpg';
import scratchPromoImg from '../assets/images/scratch_card_promo_1797447799422.jpg';
import { PageMeta } from './PageMeta.tsx';

interface HomePageProps {
  config: PublicConfig | null;
  lang: Language;
}

export function HomePage({ config, lang }: HomePageProps) {
  const t = getCopy(lang);
  const tiers = config?.rewardTiers || [];

  return (
    <div className="bg-white">
      <PageMeta
        title="Pari Collection – Women's Fashion Store & Prime Membership"
        description="Discover curated sarees, designer kurtis, suits, dresses, and Lucky Shopping Scratch Cards at Pari Collection women's fashion store."
        canonicalPath={ROUTES.HOME}
        jsonLd={{
          '@type': 'ClothingStore',
          name: config?.shopName || 'Pari Collection',
          description:
            "Women's ethnic, bridal, and festive fashion store featuring Prime Membership and instant scratch card rewards.",
        }}
      />

      {/* Store Hero & Language Bar */}
      <section className="bg-gradient-to-b from-[#FFFCFA] to-white py-8 md:py-14 border-b border-[#1F1419]/8">
        <div className="max-w-6xl mx-auto px-4 md:px-7">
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
                <Link
                  to={ROUTES.PRIME_MEMBERSHIP}
                  className="min-h-[48px] px-6 py-3 rounded-lg bg-[#C2185B] text-white font-semibold text-sm hover:bg-[#A01149] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <QrCode className="w-4 h-4" />
                  {t.heroPrimaryBtn}
                </Link>
                <Link
                  to={ROUTES.OFFERS}
                  className="min-h-[48px] px-6 py-3 rounded-lg bg-[#FFF9E6] border border-[#F0D78C] text-[#634400] font-semibold text-sm hover:bg-[#FDF0C8] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" />
                  {t.heroSecondaryBtn}
                </Link>
              </div>

              {config?.storeAddress && (
                <Link
                  to={ROUTES.STORE_LOCATION}
                  className="flex items-start gap-2.5 text-sm text-[#5C4650] hover:text-[#C2185B] transition-colors"
                >
                  <MapPin className="w-4 h-4 text-[#C2185B] shrink-0 mt-0.5" />
                  <span>{config.storeAddress}</span>
                </Link>
              )}
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
              <div className="sm:col-span-2 rounded-2xl overflow-hidden border border-[#F3CDDB] bg-[#FFF3F7] aspect-[16/9]">
                <img
                  src={showcaseImg}
                  alt="Pari Collection women's fashion store showroom interior"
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

      {/* Mystery Reward Teasers */}
      <section className="bg-[#FFF3F7] border-b border-[#F3CDDB] py-12 md:py-16">
        <div className="max-w-6xl mx-auto px-4 md:px-7">
          <div className="max-w-2xl mb-8">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#C2185B] mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{config?.activeCampaignName || 'Lucky Shopping Scratch Card'} · Sealed Surprises</span>
            </p>
            <h2 className="font-display text-2xl md:text-3xl font-bold text-[#1F1419] text-balance mb-2">
              What Surprise Reward Is Sealed Inside Your Card?
            </h2>
            <p className="text-sm md:text-base text-[#5C4650]">
              Every Prime Member receives a mystery silver-sealed card with a guaranteed store surprise inside. Join and scratch yours to uncover which reward you unlocked!
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
            {tiers.map((tier, index) => {
              const teaserById: Record<string, string> = {
                off50: 'Instant surprise savings waiting behind the silver seal!',
                off100: 'A festive celebration reward ready to unwrap!',
                off150: 'Golden jackpot store treat — could this be yours?',
                pct5: 'Extra percentage delight unlocked at our counter!',
                pct10: 'VIP festive treat sealed exclusively for lucky members!',
                special_gift: 'A handpicked complimentary store gift awaits!',
                next_coupon: 'A bonus surprise reward for your next visit!',
              };
              const teaser = teaserById[tier.id] || 'Exclusive store surprise sealed inside — scratch to reveal!';

              return (
                <Link
                  key={tier.id}
                  to={ROUTES.PRIME_MEMBERSHIP}
                  className="group relative overflow-hidden bg-white border border-[#F3CDDB] hover:border-[#C2185B] rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 hover:shadow-md hover:shadow-[#C2185B]/10"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#FFF9E6] border border-[#F0D78C] text-[11px] font-bold text-[#634400] tabular-nums">
                        <Sparkles className="w-3 h-3 text-[#B45309]" />
                        <span>Surprise #{String(index + 1).padStart(2, '0')}</span>
                      </span>
                      <Gift className="w-4 h-4 text-[#C2185B] group-hover:scale-110 transition-transform" />
                    </div>

                    <span className="font-display text-2xl font-bold text-[#C2185B] block mb-1.5">
                      {lang === 'hi' ? tier.shortLabelHi : tier.shortLabel}
                    </span>
                    <p className="text-xs sm:text-sm font-medium text-[#5C4650] leading-snug">
                      {teaser}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-dashed border-[#F3CDDB] flex items-center justify-between text-xs font-semibold text-[#C2185B]">
                    <span>Tap to Try Your Luck</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="mt-7 flex flex-wrap items-center justify-between gap-4 bg-white border border-[#F3CDDB] rounded-2xl p-5">
            <div>
              <p className="text-sm font-bold text-[#1F1419]">
                Curious which reward is waiting for you?
              </p>
              <p className="text-xs text-[#5C4650] mt-0.5">
                Get your personal pre-assigned scratch card in seconds — no waiting, instant reveal!
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to={ROUTES.PRIME_MEMBERSHIP}
                className="min-h-[42px] px-5 rounded-xl bg-[#C2185B] hover:bg-[#A01149] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>Unlock My Scratch Card</span>
              </Link>
              <Link
                to={ROUTES.OFFERS}
                className="min-h-[42px] px-4 rounded-xl border border-[#F0D78C] bg-[#FFF9E6] hover:bg-[#FDF0C8] text-[#634400] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Scratch Sample Card</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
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
