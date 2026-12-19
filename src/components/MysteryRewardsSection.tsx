import { ArrowRight, Gift } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../routes.ts';
import type { Language, PublicConfig } from '../types.ts';

interface MysteryRewardsSectionProps {
  config: PublicConfig | null;
  lang: Language;
}

const TEASER_BY_ID: Record<string, string> = {
  off50: 'Instant surprise savings waiting behind the silver seal!',
  off100: 'A festive celebration reward ready to unwrap!',
  off150: 'Golden jackpot store treat — could this be yours?',
  pct5: 'Extra percentage delight unlocked at our counter!',
  pct10: 'VIP festive treat sealed exclusively for lucky members!',
  special_gift: 'A handpicked complimentary store gift awaits!',
  next_coupon: 'A bonus surprise reward for your next visit!',
};

export function MysteryRewardsSection({ config, lang }: MysteryRewardsSectionProps) {
  const tiers = config?.rewardTiers || [];

  return (
    <section className="bg-[#FFF3F7] border-b border-[#F3CDDB] py-12 md:py-16">
      <div className="max-w-6xl mx-auto px-4 md:px-7">
        <div className="max-w-2xl mb-8">
          <h2 className="font-display text-2xl md:text-3xl font-bold text-[#1F1419] text-balance mb-2">
            What Surprise Reward Is Sealed Inside Your Card?
          </h2>
          <p className="text-sm md:text-base text-[#5C4650]">
            Every Prime Member receives a mystery silver-sealed card with a guaranteed store surprise inside. Join and scratch yours to uncover which reward you unlocked!
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {tiers.map((tier, index) => {
            const teaser =
              TEASER_BY_ID[tier.id] || 'Exclusive store surprise sealed inside — scratch to reveal!';

            return (
              <Link
                key={tier.id}
                to={ROUTES.REGISTER}
                className="group relative overflow-hidden bg-white border border-[#F3CDDB] hover:border-[#C2185B] rounded-2xl p-5 flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 hover:shadow-md hover:shadow-[#C2185B]/10"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#FFF9E6] border border-[#F0D78C] text-[11px] font-bold text-[#634400] tabular-nums">
                      Surprise #{String(index + 1).padStart(2, '0')}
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
              to={ROUTES.OFFERS}
              className="min-h-[42px] px-5 rounded-xl bg-[#C2185B] hover:bg-[#A01149] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Gift className="w-4 h-4" />
              <span>Unlock My Scratch Card</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
