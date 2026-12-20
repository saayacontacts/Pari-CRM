import type { RewardId } from '../types.ts';

export interface RotatingOfferTemplate {
  code: string;
  rewardId: RewardId;
  shortLabel: string;
  rewardTitle: string;
  minSpend: number;
  maxDiscount?: number;
  discountType: 'flat' | 'percent';
  discountValue: number;
}

export const ROTATING_BIG_SALE_OFFERS: RotatingOfferTemplate[] = [
  {
    code: 'PARI-BIG1499',
    rewardId: 'off50',
    shortLabel: '₹50 OFF',
    rewardTitle: 'Flat ₹50 Off on ₹1,499+ Festive Shopping',
    minSpend: 1499,
    discountType: 'flat',
    discountValue: 50,
  },
  {
    code: 'PARI-BIG1999',
    rewardId: 'off50',
    shortLabel: '₹75 OFF',
    rewardTitle: 'Flat ₹75 Off on ₹1,999+ Ethnic Collection',
    minSpend: 1999,
    discountType: 'flat',
    discountValue: 75,
  },
  {
    code: 'PARI-BIG2499',
    rewardId: 'off100',
    shortLabel: '₹100 OFF',
    rewardTitle: 'Flat ₹100 Off on ₹2,499+ Kurti & Suit Bill',
    minSpend: 2499,
    discountType: 'flat',
    discountValue: 100,
  },
  {
    code: 'PARI-BIG2999',
    rewardId: 'off100',
    shortLabel: '₹125 OFF',
    rewardTitle: 'Flat ₹125 Off on ₹2,999+ Boutique Shopping',
    minSpend: 2999,
    discountType: 'flat',
    discountValue: 125,
  },
  {
    code: 'PARI-BIG3499',
    rewardId: 'off150',
    shortLabel: '₹150 OFF',
    rewardTitle: 'Flat ₹150 Off on ₹3,499+ Saree & Festive Wear',
    minSpend: 3499,
    discountType: 'flat',
    discountValue: 150,
  },
  {
    code: 'PARI-BIG3999',
    rewardId: 'off150',
    shortLabel: '₹175 OFF',
    rewardTitle: 'Flat ₹175 Off on ₹3,999+ Celebration Bill',
    minSpend: 3999,
    discountType: 'flat',
    discountValue: 175,
  },
  {
    code: 'PARI-BIG4999',
    rewardId: 'off150',
    shortLabel: '₹200 OFF',
    rewardTitle: 'Flat ₹200 Off on ₹4,999+ Bridal & Silk Bill',
    minSpend: 4999,
    discountType: 'flat',
    discountValue: 200,
  },
  {
    code: 'PARI-BIG5999',
    rewardId: 'pct5',
    shortLabel: '3% OFF',
    rewardTitle: '3% Extra Off on ₹5,999+ Grand Saree Shopping',
    minSpend: 5999,
    maxDiscount: 250,
    discountType: 'percent',
    discountValue: 3,
  },
  {
    code: 'PARI-BIG6999',
    rewardId: 'off150',
    shortLabel: '₹250 OFF',
    rewardTitle: 'Flat ₹250 Off on ₹6,999+ Family Shopping Bill',
    minSpend: 6999,
    discountType: 'flat',
    discountValue: 250,
  },
  {
    code: 'PARI-BIG9999',
    rewardId: 'pct5',
    shortLabel: '5% OFF',
    rewardTitle: '5% Extra Off on ₹9,999+ Royal Wedding Bill',
    minSpend: 9999,
    maxDiscount: 500,
    discountType: 'percent',
    discountValue: 5,
  },
];

export function findRotatingOfferByCode(code: string): RotatingOfferTemplate | null {
  const normalized = code.trim().toUpperCase();
  return ROTATING_BIG_SALE_OFFERS.find((o) => o.code.toUpperCase() === normalized) || null;
}
