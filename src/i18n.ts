import type { Language } from './types.ts';

interface CopyDictionary {
  navBoutique: string;
  navQrClub: string;
  navScratchCard: string;
  navAdmin: string;
  joinClubCta: string;
  verifyCouponCta: string;
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryBtn: string;
  heroSecondaryBtn: string;
  clubMembersLabel: string;
  offlineOnlyLabel: string;
  rewardsTitle: string;
  rewardsSubtitle: string;
  stepsTitle: string;
  step1Title: string;
  step1Desc: string;
  step2Title: string;
  step2Desc: string;
  step3Title: string;
  step3Desc: string;
  registerTitle: string;
  registerSubtitle: string;
  nameLabel: string;
  phoneLabel: string;
  phoneHint: string;
  cityLabel: string;
  birthdayLabel: string;
  categoryLabel: string;
  genderLabel: string;
  whatsappOptInLabel: string;
  privacyAcceptLabel: string;
  registerSubmit: string;
  successTitle: string;
  successSubtitle: string;
  memberIdLabel: string;
  openScratchBtn: string;
  chatBoutiqueBtn: string;
  scratchCardSubtitle: string;
  scratchPrompt: string;
  scratchHint: string;
  congratsBanner: string;
  couponCodeLabel: string;
  minSpendLabel: string;
  validUntilLabel: string;
  shareWhatsAppBtn: string;
  copyCodeBtn: string;
  tapToRevealBtn: string;
}

const EN_COPY: CopyDictionary = {
  navBoutique: 'Home',
  navQrClub: 'Prime Membership',
  navScratchCard: 'Scratch Card',
  navAdmin: 'Store Admin',
  joinClubCta: 'Join Prime Membership',
  verifyCouponCta: 'Verify Coupon',
  heroKicker: "Women's Fashion Store · Prime Membership",
  heroTitle: 'Pari Collection Prime Membership Program?',
  heroSubtitle:
    'Scan our store QR or join on WhatsApp to receive a pre-assigned Lucky Shopping Scratch Card redeemable at our offline store counter.',
  heroPrimaryBtn: 'Join Prime Membership',
  heroSecondaryBtn: 'How I am Lucky',
  clubMembersLabel: 'Active Prime Members',
  offlineOnlyLabel: 'Offline Store Only',
  rewardsTitle: 'Store rewards inside every issued card',
  rewardsSubtitle:
    'Each card is assigned a guaranteed shopping reward before issuance—never randomly regenerated on reload.',
  stepsTitle: 'Three simple steps at our store',
  step1Title: 'Join Prime Membership',
  step1Desc: 'Register with your name and 10-digit WhatsApp number—set an optional password to sign in anytime later.',
  step2Title: 'Scratch Silver Seal',
  step2Desc: 'Rub at least 40% of the metallic silver coating to unwrap your pre-assigned coupon code.',
  step3Title: 'Redeem In Store',
  step3Desc: 'Share on WhatsApp and show your unique coupon code at our offline billing counter before expiry.',
  registerTitle: 'Join Pari Collection Prime Membership',
  registerSubtitle:
    'Receive your digital member ID and pre-assigned Lucky Shopping Scratch Card instantly.',
  nameLabel: 'Full Name',
  phoneLabel: 'WhatsApp Mobile Number (10 digits)',
  phoneHint: 'Indian mobile number starting with 6, 7, 8, or 9',
  cityLabel: 'City / Neighbourhood (Optional)',
  birthdayLabel: 'Birthday (Optional)',
  categoryLabel: 'Favourite Collection',
  genderLabel: 'Gender',
  whatsappOptInLabel: 'Send me new collection drops & festive offers on WhatsApp',
  privacyAcceptLabel: 'I accept the Privacy Policy and consent to store my contact details for store rewards.',
  registerSubmit: 'Generate My Scratch Card',
  successTitle: 'Welcome to Pari Collection Prime',
  successSubtitle: 'Your member pass and pre-assigned scratch card are ready.',
  memberIdLabel: 'Store Member ID',
  openScratchBtn: 'Open Lucky Scratch Card',
  chatBoutiqueBtn: 'Message Store on WhatsApp',
  scratchCardSubtitle: 'Lucky Shopping Scratch Card',
  scratchPrompt: 'Scratch Here & Win a Shopping Reward!',
  scratchHint: 'Scratch at least 40% with your finger or mouse',
  congratsBanner: 'Congratulations! Your Pari Collection Gift is Ready!',
  couponCodeLabel: 'Unique Coupon Code',
  minSpendLabel: 'Minimum Shopping',
  validUntilLabel: 'Valid Until',
  shareWhatsAppBtn: 'Share My Reward on WhatsApp',
  copyCodeBtn: 'Copy Code',
  tapToRevealBtn: 'Quick reveal (Accessibility)',
};

const HI_COPY: CopyDictionary = {
  navBoutique: 'होम',
  navQrClub: 'प्राइम मेंबरशिप',
  navScratchCard: 'स्क्रैच कार्ड',
  navAdmin: 'स्टोर एडमिन',
  joinClubCta: 'प्राइम मेंबरशिप से जुड़ें',
  verifyCouponCta: 'कूपन जांचें',
  heroKicker: 'महिला फैशन स्टोर · प्राइम मेंबरशिप',
  heroTitle: 'परी कलेक्शन प्राइम मेंबरशिप प्रोग्राम?',
  heroSubtitle:
    'हमारे स्टोर QR को स्कैन करें या व्हाट्सएप से जुड़ें और हमारे ऑफलाइन स्टोर काउंटर पर रिडीम होने वाला लकी शॉपिंग स्क्रैच कार्ड पाएं।',
  heroPrimaryBtn: 'प्राइम मेंबरशिप से जुड़ें',
  heroSecondaryBtn: 'मैं कितना लकी हूँ',
  clubMembersLabel: 'सक्रिय प्राइम सदस्य',
  offlineOnlyLabel: 'केवल ऑफलाइन स्टोर',
  rewardsTitle: 'हर कार्ड में मिलने वाले स्टोर उपहार',
  rewardsSubtitle:
    'हर कार्ड जारी होने से पहले एक निश्चित शॉपिंग इनाम के साथ तैयार किया जाता है।',
  stepsTitle: 'स्टोर पर रिडीम करने के 3 आसान चरण',
  step1Title: 'प्राइम मेंबरशिप में जुड़ें',
  step1Desc: 'अपना नाम और 10 अंकों का व्हाट्सएप नंबर दर्ज करें—बाद में लॉगिन के लिए वैकल्पिक पासवर्ड सेट करें।',
  step2Title: 'सिल्वर कोटिंग स्क्रैच करें',
  step2Desc: 'अपना कूपन कोड देखने के लिए कार्ड का कम से कम 40% हिस्सा स्क्रैच करें।',
  step3Title: 'स्टोर काउंटर पर दिखाएं',
  step3Desc: 'व्हाट्सएप पर शेयर करें और एक्सपायरी से पहले ऑफलाइन बिलिंग पर छूट पाएं।',
  registerTitle: 'परी कलेक्शन प्राइम मेंबरशिप से जुड़ें',
  registerSubtitle: 'अपना डिजिटल मेंबर आईडी और लकी स्क्रैच कार्ड तुरंत प्राप्त करें।',
  nameLabel: 'पूरा नाम',
  phoneLabel: 'व्हाट्सएप मोबाइल नंबर (10 अंक)',
  phoneHint: '6, 7, 8 या 9 से शुरू होने वाला 10 अंकों का नंबर',
  cityLabel: 'शहर / इलाका (वैकल्पिक)',
  birthdayLabel: 'जन्मदिन (वैकल्पिक)',
  categoryLabel: 'पसंदीदा कलेक्शन',
  genderLabel: 'लिंग (Gender)',
  whatsappOptInLabel: 'नए कलेक्शन और फेस्टिव ऑफर्स की जानकारी व्हाट्सएप पर पाएं',
  privacyAcceptLabel: 'मैं प्राइवेसी पॉलिसी स्वीकार करती/करता हूँ और स्टोर उपहारों के लिए अपनी जानकारी सहेजने की सहमति देती/देता हूँ।',
  registerSubmit: 'मेरा स्क्रैच कार्ड बनाएं',
  successTitle: 'परी कलेक्शन प्राइम में आपका स्वागत है',
  successSubtitle: 'आपका मेंबर पास और लकी स्क्रैच कार्ड तैयार है।',
  memberIdLabel: 'स्टोर मेंबर आईडी',
  openScratchBtn: 'लकी स्क्रैच कार्ड खोलें',
  chatBoutiqueBtn: 'व्हाट्सएप पर स्टोर से जुड़ें',
  scratchCardSubtitle: 'लकी शॉपिंग स्क्रैच कार्ड',
  scratchPrompt: 'स्क्रैच करें और शॉपिंग इनाम जीतें!',
  scratchHint: 'कम से कम 40% सिल्वर कोटिंग स्क्रैच करें',
  congratsBanner: 'बधाई हो! आपका परी कलेक्शन उपहार तैयार है!',
  couponCodeLabel: 'यूनिक कूपन कोड',
  minSpendLabel: 'न्यूनतम खरीदारी',
  validUntilLabel: 'वैधता तिथि',
  shareWhatsAppBtn: 'मेरा इनाम व्हाट्सएप पर शेयर करें',
  copyCodeBtn: 'कोड कॉपी करें',
  tapToRevealBtn: 'सीधे देखें (एक्सेसिबिलिटी)',
};

export function getCopy(lang: Language): CopyDictionary {
  return lang === 'hi' ? HI_COPY : EN_COPY;
}
