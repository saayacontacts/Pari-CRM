import { useState } from 'react';
import { Crown, Gift, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getCopy } from '../i18n.ts';
import { ROUTES } from '../routes.ts';
import type { Language, PublicConfig } from '../types.ts';
import primeProgramHeroImg from '../assets/images/prime_program_hero_pari_1797706385733.jpg';
import primeMemberCollectionImg from '../assets/images/prime_member_collection_1797705084004.jpg';
import primeScratchEnvelopeImg from '../assets/images/prime_scratch_envelope_1797705070183.jpg';
import { GuestScratchModal } from './GuestScratchModal.tsx';
import { MysteryRewardsSection } from './MysteryRewardsSection.tsx';
import { PageMeta } from './PageMeta.tsx';

interface HomePageProps {
  config: PublicConfig | null;
  lang: Language;
}

export function HomePage({ config, lang }: HomePageProps) {
  const t = getCopy(lang);
  const [guestScratchOpen, setGuestScratchOpen] = useState(false);
  const whatsAppGroupUrl = 'https://chat.whatsapp.com/K1eqnserjr54kb6Fnlq6Jc';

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
              <h1 className="font-display text-3xl md:text-5xl font-bold text-[#1F1419] leading-[1.12] text-balance mb-4">
                {t.heroTitle}
              </h1>

              <p className="text-sm md:text-base text-[#5C4650] max-w-[54ch] mb-6 leading-relaxed">
                {lang === 'hi' ? (
                  <>
                    <strong className="font-semibold text-[#1F1419]">
                      {config?.shopName || 'परी कलेक्शन'} प्राइम मेंबरशिप प्रोग्राम
                    </strong>{' '}
                    हमारे स्टोर ग्राहकों के लिए एक बिल्कुल मुफ्त लॉयल्टी और रिवॉर्ड प्रोग्राम है।
                    सिर्फ अपने 10 अंकों के व्हाट्सएप नंबर से जुड़ें और तुरंत डिजिटल मेंबर आईडी, लकी
                    स्क्रैच कार्ड, फेस्टिव छूट और स्टोर काउंटर पर रिडीम होने वाले खास उपहार पाएं।
                  </>
                ) : (
                  <>
                    The{' '}
                    <strong className="font-semibold text-[#1F1419]">
                      {config?.shopName || 'Pari Collection'} Prime Membership Program
                    </strong>{' '}
                    is our free in-store loyalty and rewards program for shoppers. Join once with
                    your 10-digit WhatsApp number to receive a digital Member ID, unlock lucky
                    scratch cards with instant discounts and surprise gifts, get early access to
                    festive offers, and redeem every reward easily at our store counter.
                  </>
                )}
              </p>

              <div className="divide-y divide-[#1F1419]/8 border-y border-[#1F1419]/8 mb-6 text-sm">
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
                  <span className="font-semibold text-[#1F1419] shrink-0">Digital Member ID</span>
                  <span className="hidden sm:inline text-[#C2185B]/60" aria-hidden="true">·</span>
                  <span className="text-[#5C4650]">Instant signup with your 10-digit WhatsApp number</span>
                </div>
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
                  <span className="font-semibold text-[#1F1419] shrink-0">Scratch &amp; Save</span>
                  <span className="hidden sm:inline text-[#C2185B]/60" aria-hidden="true">·</span>
                  <span className="text-[#5C4650]">Pre-assigned festive discounts &amp; surprise store gifts</span>
                </div>
                <div className="py-2.5 flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
                  <span className="font-semibold text-[#1F1419] shrink-0">In-Store Vault</span>
                  <span className="hidden sm:inline text-[#C2185B]/60" aria-hidden="true">·</span>
                  <span className="text-[#5C4650]">Keep coupons, rewards &amp; purchase history in one account</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 mb-3.5">
                <Link
                  to={ROUTES.REGISTER}
                  className="min-h-[42px] px-5 rounded-xl bg-[#C2185B] hover:bg-[#A01149] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Crown className="w-4 h-4" />
                  <span>{t.heroPrimaryBtn}</span>
                </Link>
                <a
                  href={whatsAppGroupUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-5 rounded-xl bg-[#128C4A] hover:bg-[#0E723C] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{lang === 'hi' ? 'व्हाट्सएप ग्रुप से जुड़ें' : 'Join WhatsApp Group'}</span>
                </a>
              </div>

              <p className="text-xs text-[#5C4650]">
                Already registered?{' '}
                <Link
                  to={ROUTES.LOGIN}
                  className="font-semibold text-[#C2185B] hover:underline underline-offset-2"
                >
                  Sign in to My Account
                </Link>
              </p>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
              <Link
                to={ROUTES.REGISTER}
                className="group relative sm:col-span-2 rounded-2xl overflow-hidden border border-[#F3CDDB] bg-[#1F1419] aspect-[16/9] block"
              >
                <img
                  src={primeProgramHeroImg}
                  alt="Smiling boutique stylist handing a rose-and-gold gift box featuring the Pari Collection fairy logo inside the sunlit showroom"
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  referrerPolicy="no-referrer"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#1F1419]/85 via-[#1F1419]/30 to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-white">
                  <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#FFD54F] mb-1">
                    {lang === 'hi' ? '01 · मुफ्त पंजीकरण' : '01 · Free Enrollment'}
                  </p>
                  <h2 className="font-display text-lg sm:text-xl font-bold leading-snug">
                    {lang === 'hi'
                      ? 'परी कलेक्शन प्राइम मेंबरशिप से जुड़ें'
                      : 'Join Pari Collection Prime Membership'}
                  </h2>
                  <p className="text-xs sm:text-sm text-white/85 mt-1 max-w-[46ch]">
                    {lang === 'hi'
                      ? 'सिर्फ व्हाट्सएप नंबर से जुड़ें और अपना स्थायी PARI मेंबर आईडी पाएं।'
                      : 'Register once with your WhatsApp number for a permanent PARI Member ID & in-store perks.'}
                  </p>
                </div>
              </Link>

              <Link
                to={ROUTES.OFFERS}
                className="group relative rounded-xl overflow-hidden border border-[#1F1419]/10 bg-[#1F1419] aspect-[4/3] block"
              >
                <img
                  src={primeMemberCollectionImg}
                  alt="Curated blush Banarasi silk saree, embroidered kurta, and gold jhumkas for Prime Members"
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  referrerPolicy="no-referrer"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#1F1419]/85 via-[#1F1419]/35 to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4 text-white">
                  <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#FFD54F] mb-0.5">
                    {lang === 'hi' ? '02 · खास ऑफर' : '02 · Exclusive Offers'}
                  </p>
                  <h3 className="font-display text-base font-bold leading-tight">
                    {lang === 'hi' ? 'फेस्टिव मेंबर छूट' : 'Festive Member Discounts'}
                  </h3>
                  <p className="text-xs text-white/85 mt-0.5">
                    {lang === 'hi'
                      ? 'साड़ी, कुर्ती और सूट पर पहले पाएं ऑफर।'
                      : 'Early access to saree, kurti & suit deals.'}
                  </p>
                </div>
              </Link>

              <button
                type="button"
                onClick={() => setGuestScratchOpen(true)}
                className="group relative rounded-xl overflow-hidden border border-[#F0D78C] bg-[#1F1419] aspect-[4/3] block text-left cursor-pointer"
              >
                <img
                  src={primeScratchEnvelopeImg}
                  alt="Wax-sealed blush envelope, brushed-silver scratch foil card, and gold coin"
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  referrerPolicy="no-referrer"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#1F1419]/85 via-[#1F1419]/35 to-transparent"
                  aria-hidden="true"
                />
                <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4 text-white">
                  <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-[#FFD54F] mb-0.5">
                    {lang === 'hi' ? '03 · तुरंत इनाम' : '03 · Instant Rewards'}
                  </p>
                  <h3 className="font-display text-base font-bold leading-tight">
                    {lang === 'hi' ? 'लकी स्क्रैच कार्ड' : 'Lucky Scratch Cards'}
                  </h3>
                  <p className="text-xs text-white/85 mt-0.5">
                    {lang === 'hi'
                      ? '₹150 तक की छूट या सरप्राइज स्टोर गिफ्ट।'
                      : 'Save up to ₹150 OFF or win store gifts.'}
                  </p>
                </div>
              </button>
            </div>
          </div>
        </div>
      </section>

      <MysteryRewardsSection config={config} lang={lang} />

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

      <GuestScratchModal
        open={guestScratchOpen}
        onClose={() => setGuestScratchOpen(false)}
        config={config}
        lang={lang}
      />
    </div>
  );
}
