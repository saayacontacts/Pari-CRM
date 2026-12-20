import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, LogIn } from 'lucide-react';
import { api } from '../api.ts';
import { getCopy } from '../i18n.ts';
import type { Coupon, Customer, Language } from '../types.ts';
import scratchPromoImg from '../assets/images/scratch_card_promo_1797447799422.jpg';

interface RegisterPageProps {
  lang: Language;
  onRegistered: (result: {
    customer: Customer;
    coupon: Coupon;
    isReturning: boolean;
    token?: string;
    profile?: import('../types.ts').CustomerProfile;
    rememberMe?: boolean;
  }) => void;
  onGoLogin?: () => void;
  onGoRegister?: () => void;
  hideForm?: boolean;
}

const GENDERS = [
  'Female',
  'Male',
  'Non-binary',
  'Prefer not to say',
];

export function RegisterPage({ lang, onRegistered, onGoLogin, onGoRegister, hideForm = false }: RegisterPageProps) {
  const t = getCopy(lang);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [birthday, setBirthday] = useState('');
  const [gender, setGender] = useState(GENDERS[0]);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [showPrivacyNote, setShowPrivacyNote] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    const cleanPhone = phone.replace(/\D/g, '');
    if (name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError('Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
      return;
    }
    if (password.trim().length > 0 && password.trim().length < 6) {
      setError('Password must be at least 6 characters long (or leave blank to skip).');
      return;
    }
    if (!privacyAccepted) {
      setError('Please accept the Privacy Policy to receive your Pari Collection scratch card.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await api.registerClubCustomer({
        name: name.trim(),
        phone: cleanPhone,
        city: city.trim() || undefined,
        birthday: birthday || undefined,
        gender,
        favoriteCategory: gender,
        password: password.trim() || undefined,
        whatsappOptIn,
        privacyAccepted,
        registrationSource: 'website_registration',
      });
      onRegistered({ ...result, rememberMe });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (hideForm) {
    return (
      <section className="py-10 md:py-16 bg-gradient-to-b from-[#FFFCFA] to-[#FFF6F9]/60 border-b border-[#1F1419]/8">
        <div className="max-w-6xl mx-auto px-4 md:px-7">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Left Copy & Actions */}
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-[0.12em] uppercase text-[#C2185B] mb-2.5">
                Pari Collection · {t.offlineOnlyLabel}
              </p>
              <h1 className="font-display text-3xl md:text-4xl lg:text-[2.75rem] font-bold text-[#1F1419] leading-[1.14] text-balance mb-4">
                {t.registerTitle}
              </h1>
              <p className="text-sm md:text-base text-[#5C4650] max-w-[48ch] leading-relaxed mb-6">
                {t.registerSubtitle}
              </p>

              <ul className="divide-y divide-[#1F1419]/8 border-y border-[#1F1419]/8 mb-7 text-sm text-[#1F1419]">
                <li className="flex items-start gap-3 py-3">
                  <CheckCircle2 className="w-4 h-4 text-[#C2185B] shrink-0 mt-0.5" />
                  <span>Instant pre-assigned Lucky Shopping Scratch Card</span>
                </li>
                <li className="flex items-start gap-3 py-3">
                  <CheckCircle2 className="w-4 h-4 text-[#C2185B] shrink-0 mt-0.5" />
                  <span>Up to ₹150 OFF or Special Store Gift at store checkout</span>
                </li>
                <li className="flex items-start gap-3 py-3">
                  <CheckCircle2 className="w-4 h-4 text-[#C2185B] shrink-0 mt-0.5" />
                  <span>Zero app download or compulsory password required</span>
                </li>
              </ul>

              {(onGoRegister || onGoLogin) && (
                <div className="flex flex-col sm:flex-row gap-3">
                  {onGoRegister && (
                    <button
                      type="button"
                      onClick={onGoRegister}
                      className="min-h-[48px] px-6 py-3 rounded-lg bg-[#C2185B] hover:bg-[#A01149] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                    >
                      <span>{lang === 'hi' ? 'नए सदस्य के रूप में पंजीकरण करें' : 'Register as New Member'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                  {onGoLogin && (
                    <button
                      type="button"
                      onClick={onGoLogin}
                      className="min-h-[48px] px-6 py-3 rounded-lg border border-[#1F1419]/20 bg-white hover:border-[#C2185B] hover:text-[#C2185B] text-[#1F1419] text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>{lang === 'hi' ? 'सदस्य लॉगिन' : 'Member Login'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Right Full-Height Visual Showcase */}
            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-2xl overflow-hidden border border-[#F0D78C] bg-[#FFF9E6] aspect-[4/3] lg:aspect-auto lg:min-h-[380px]">
                <img
                  src={scratchPromoImg}
                  alt="Pari Collection gift envelope with champagne gold ribbon"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>

          {/* Balanced 3-Step Hairline Strip */}
          <div className="mt-10 pt-8 border-t border-[#1F1419]/10 grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
            <div>
              <p className="text-xs font-semibold text-[#C2185B] tabular-nums mb-1">01.</p>
              <h2 className="text-sm font-semibold text-[#1F1419] mb-1">{t.step1Title}</h2>
              <p className="text-sm text-[#5C4650] leading-relaxed">{t.step1Desc}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#C2185B] tabular-nums mb-1">02.</p>
              <h2 className="text-sm font-semibold text-[#1F1419] mb-1">{t.step2Title}</h2>
              <p className="text-sm text-[#5C4650] leading-relaxed">{t.step2Desc}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-[#C2185B] tabular-nums mb-1">03.</p>
              <h2 className="text-sm font-semibold text-[#1F1419] mb-1">{t.step3Title}</h2>
              <p className="text-sm text-[#5C4650] leading-relaxed">{t.step3Desc}</p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-8 md:py-14 bg-[#FFFCFA]">
      <div className="max-w-6xl mx-auto px-4 md:px-7">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left Editorial Store Info */}
          <div className="lg:col-span-5 p-6 md:p-8 hidden md:flex flex-col justify-between bg-[#FFF3F7] border border-[#F3CDDB] rounded-2xl">
            <div>
              <p className="text-xs font-semibold text-[#C2185B] mb-2">
                Pari Collection · {t.offlineOnlyLabel}
              </p>
              <h1 className="font-display text-2xl md:text-3xl font-bold text-[#1F1419] text-balance mb-3">
                {t.registerTitle}
              </h1>
              <p className="text-sm text-[#5C4650] mb-6 leading-relaxed">{t.registerSubtitle}</p>

              <ul className="space-y-3 text-sm text-[#1F1419] mb-6">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#C2185B] shrink-0 mt-0.5" />
                  <span>Instant pre-assigned Lucky Shopping Scratch Card</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#C2185B] shrink-0 mt-0.5" />
                  <span>Up to ₹150 OFF or Special Store Gift at store checkout</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#C2185B] shrink-0 mt-0.5" />
                  <span>Zero app download or compulsory password required</span>
                </li>
              </ul>
            </div>

            <div className="rounded-xl overflow-hidden border border-[#F0D78C] bg-white aspect-[4/3]">
              <img
                src={scratchPromoImg}
                alt="Pari Collection store gift envelope"
                className="hidden md:block w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          {/* Right Form Card */}
          {!hideForm && (
          <div className="lg:col-span-7 bg-white border border-[#1F1419]/10 rounded-2xl p-6 md:p-8 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F1419]/10 pb-4 mb-5">
              <div>
                <h2 className="font-display text-xl md:text-2xl font-bold text-[#1F1419]">
                  {lang === 'hi' ? 'नया सदस्य पंजीकरण' : 'New Member Registration'}
                </h2>
                <p className="text-xs text-[#5C4650] mt-0.5">
                  {lang === 'hi'
                    ? 'अपना मेंबर आईडी और स्क्रैच कार्ड पाने के लिए विवरण भरें।'
                    : 'Fill in your details to get your Member ID & Lucky Scratch Card.'}
                </p>
              </div>
              {onGoLogin && (
                <button
                  type="button"
                  onClick={onGoLogin}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-[#C2185B]/30 bg-[#FFF3F7] text-[#C2185B] hover:bg-[#FCE4EC] text-sm font-semibold transition-colors hidden md:inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{lang === 'hi' ? 'सदस्य लॉगिन' : 'Member Login'}</span>
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-[#FDF1F3] border border-[#F2C2C8] text-sm font-medium text-[#A11A2B]"
                >
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="reg-name" className="block text-sm font-semibold text-[#1F1419] mb-1.5">
                  {t.nameLabel}
                </label>
                <input
                  id="reg-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Priya Sharma"
                  required
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#1F1419]/20 text-sm focus:border-[#C2185B] focus:outline-none focus:ring-2 focus:ring-[#C2185B]/15"
                />
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-sm font-semibold text-[#1F1419] mb-1.5">
                  {t.phoneLabel}
                </label>
                <div className="flex">
                  <span className="inline-flex items-center px-3.5 rounded-l-lg border border-r-0 border-[#1F1419]/20 bg-[#FFF3F7] text-sm font-semibold text-[#5C4650] tabular-nums">
                    +91
                  </span>
                  <input
                    id="reg-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876543210"
                    required
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-r-lg border border-[#1F1419]/20 text-sm font-mono tabular-nums focus:border-[#C2185B] focus:outline-none focus:ring-2 focus:ring-[#C2185B]/15"
                  />
                </div>
                <p className="mt-1 text-xs text-[#7A626D]">{t.phoneHint}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="reg-gender" className="block text-sm font-semibold text-[#1F1419] mb-1.5">
                    {t.genderLabel}
                  </label>
                  <select
                    id="reg-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2.5 rounded-lg border border-[#1F1419]/20 text-sm bg-white focus:border-[#C2185B] focus:outline-none"
                  >
                    {GENDERS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="reg-city" className="block text-sm font-semibold text-[#1F1419] mb-1.5">
                    {t.cityLabel}
                  </label>
                  <input
                    id="reg-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Jaipur"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#1F1419]/20 text-sm focus:border-[#C2185B] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-birthday" className="block text-sm font-semibold text-[#1F1419] mb-1.5">
                  {t.birthdayLabel}
                </label>
                <input
                  id="reg-birthday"
                  type="date"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  className="w-full sm:w-64 min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#1F1419]/20 text-sm tabular-nums focus:border-[#C2185B] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-sm font-semibold text-[#1F1419] mb-1.5">
                  {lang === 'hi'
                    ? 'पासवर्ड बनाएं (अगली बार लॉगिन के लिए · वैकल्पिक)'
                    : 'Create Password (for next time login · Optional)'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#7A626D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      lang === 'hi'
                        ? 'कम से कम 6 अक्षरों का पासवर्ड बनाएं'
                        : 'Min. 6 characters (use with WhatsApp number to login)'
                    }
                    className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-lg border border-[#1F1419]/20 text-sm focus:border-[#C2185B] focus:outline-none focus:ring-2 focus:ring-[#C2185B]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#7A626D] hover:text-[#C2185B] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="mt-1 text-xs text-[#7A626D]">
                  {lang === 'hi'
                    ? 'अगली बार अपने WhatsApp नंबर और इस पासवर्ड से ग्राहक पोर्टल में लॉगिन करें।'
                    : 'Sign in anytime later using your 10-digit WhatsApp number and this password.'}
                </p>
              </div>

              <div className="space-y-2.5">
                <label className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FFF9E6] border border-[#F0D78C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={whatsappOptIn}
                    onChange={(e) => setWhatsappOptIn(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#C2185B]"
                  />
                  <span className="text-sm text-[#634400] font-medium">{t.whatsappOptInLabel}</span>
                </label>

                <div className="p-3.5 rounded-xl bg-[#FFFCFA] border border-[#1F1419]/15">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      id="reg-privacy"
                      type="checkbox"
                      checked={privacyAccepted}
                      onChange={(e) => setPrivacyAccepted(e.target.checked)}
                      required
                      className="mt-0.5 w-4 h-4 accent-[#C2185B]"
                    />
                    <span className="text-sm text-[#1F1419] font-medium">
                      {t.privacyAcceptLabel}{' '}
                      <button
                        type="button"
                        onClick={() => setShowPrivacyNote((prev) => !prev)}
                        className="text-[#C2185B] underline underline-offset-2 font-semibold cursor-pointer"
                      >
                        {showPrivacyNote ? 'Hide details' : 'View policy'}
                      </button>
                    </span>
                  </label>
                  {showPrivacyNote && (
                    <p className="mt-2.5 pl-7 text-xs text-[#5C4650] leading-relaxed">
                      Pari Collection uses your name, mobile number, and optional profile details solely to issue and verify your offline store coupons and send store updates if you opted in. We never sell or share your contact details with third parties.
                    </p>
                  )}
                </div>
                <label className="flex items-center gap-2.5 px-1 cursor-pointer">
                  <input
                    id="reg-remember"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 accent-[#C2185B]"
                  />
                  <span className="text-sm text-[#5C4650]">
                    {lang === 'hi' ? 'इस डिवाइस पर लॉग इन रखें' : 'Keep me signed in on this device'}
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] px-6 py-3 rounded-lg bg-[#C2185B] text-white font-semibold text-sm hover:bg-[#A01149] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {submitting
                    ? lang === 'hi'
                      ? 'पंजीकरण हो रहा है...'
                      : 'Registering & Issuing Card...'
                    : lang === 'hi'
                      ? 'नए सदस्य के रूप में पंजीकरण करें'
                      : 'Register as New Member'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {onGoLogin && (
                <div className="pt-2 border-t border-[#1F1419]/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <p className="text-xs text-[#5C4650]">
                    {lang === 'hi'
                      ? 'पहले से ही परी कलेक्शन के सदस्य हैं?'
                      : 'Already registered with Pari Collection?'}
                  </p>
                  <button
                    type="button"
                    onClick={onGoLogin}
                    className="min-h-[44px] px-5 py-2.5 rounded-lg border border-[#1F1419]/20 bg-white hover:border-[#C2185B] hover:text-[#C2185B] text-[#1F1419] font-semibold text-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{lang === 'hi' ? 'ग्राहक पोर्टल लॉगिन' : 'Login to My Account'}</span>
                  </button>
                </div>
              )}
            </form>
          </div>
          )}
        </div>
      </div>
    </section>
  );
}
