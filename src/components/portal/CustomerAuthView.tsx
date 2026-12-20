import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, BadgeCheck, KeyRound, Lock, ShieldCheck, Smartphone } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api, setCustomerToken } from '../../api.ts';
import { ROUTES } from '../../routes.ts';
import type { CustomerProfile } from '../../types.ts';
import { BrandLogo } from '../BrandLogo.tsx';
import { Breadcrumbs } from '../Breadcrumbs.tsx';
import { PageMeta } from '../PageMeta.tsx';

export type CustomerAuthMode = 'login' | 'forgot';

interface CustomerAuthViewProps {
  initialMode?: CustomerAuthMode;
  onAuthenticated: (profile: CustomerProfile) => void;
  oauthLoading?: boolean;
  initialError?: string | null;
}

export function CustomerAuthView({
  initialMode = 'login',
  onAuthenticated,
  oauthLoading = false,
  initialError = null,
}: CustomerAuthViewProps) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<CustomerAuthMode>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [googleUrl, setGoogleUrl] = useState<string | null>(null);

  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const [forgotPhone, setForgotPhone] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');

  useEffect(() => {
    setMode(initialMode);
    setError(initialError);
    setSuccessMsg(null);
  }, [initialMode, initialError]);

  useEffect(() => {
    api
      .getGoogleOAuthUrl()
      .then((res) => {
        if (res.enabled && res.url) {
          setGoogleUrl(res.url);
        }
      })
      .catch(() => undefined);
  }, []);

  function switchModeRoute(next: CustomerAuthMode | 'register') {
    setError(null);
    setSuccessMsg(null);
    if (next === 'register') {
      navigate(ROUTES.REGISTER);
      return;
    }
    setMode(next);
    if (next === 'login') navigate(ROUTES.LOGIN);
    else navigate(ROUTES.FORGOT_PASSWORD);
  }

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const cleanPhone = whatsappNumber.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError('Please enter a valid 10-digit WhatsApp number.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.loginCustomerAccount({
        whatsappNumber: cleanPhone,
        password: loginPassword,
      });
      setCustomerToken(res.token, rememberMe);
      onAuthenticated(res.profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const cleanPhone = forgotPhone.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setError('Please enter your registered 10-digit WhatsApp number.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.forgotCustomerPassword({
        whatsappNumber: cleanPhone,
        newPassword: forgotNewPassword.trim() || undefined,
      });
      setSuccessMsg(res.message);
      setForgotNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process password reset.');
    } finally {
      setLoading(false);
    }
  }

  const pageTitle =
    mode === 'forgot'
      ? 'Forgot Password – Pari Collection'
      : 'Customer Login – Pari Collection';
  const pageDesc =
    mode === 'forgot'
      ? 'Recover or reset your Pari Collection Customer Portal password.'
      : 'Sign in to your Pari Collection Customer Account to access coupons, scratch cards, rewards, and purchase history.';

  return (
    <section className="max-w-5xl mx-auto px-4 md:px-7 py-8 md:py-12 space-y-6">
      <PageMeta
        title={pageTitle}
        description={pageDesc}
        canonicalPath={mode === 'forgot' ? ROUTES.FORGOT_PASSWORD : ROUTES.LOGIN}
        noIndex={mode === 'forgot'}
      />

      <Breadcrumbs
        items={[
          { label: 'Home', to: ROUTES.HOME },
          {
            label: mode === 'forgot' ? 'Forgot Password' : 'Customer Login',
          },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Brand Story Panel */}
        <div className="order-2 lg:order-1 lg:col-span-5 space-y-5">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <BrandLogo size="md" alt="Pari Collection" />
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C2185B]">
                Pari Collection · Customer Portal
              </p>
            </div>
            <h1 className="font-display text-3xl md:text-4xl font-bold text-[#1F1419] mt-2 leading-tight">
              {mode === 'forgot' ? 'Recover Portal Access' : 'Your Store Rewards & Coupon Vault'}
            </h1>
            <p className="text-sm md:text-base text-[#5C4650] mt-3 leading-relaxed">
              Sign in to access your Prime Membership coupons, scratch lucky reward cards, track store purchases, and claim festival offers.
            </p>
          </div>

          <div className="rounded-2xl border border-[#F0D78C] bg-gradient-to-br from-[#FFF9E6] via-white to-[#FCE4EC]/50 p-5 space-y-3">
            <div className="flex items-start gap-3">
              <BadgeCheck className="w-5 h-5 text-[#C2185B] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#1F1419]">Dedicated Customer ID</p>
                <p className="text-xs text-[#5C4650] mt-0.5">
                  Every member receives a unique PARI ID linked safely to their WhatsApp number.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#C2185B] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#1F1419]">Private Account Security</p>
                <p className="text-xs text-[#5C4650] mt-0.5">
                  Coupons, scratch cards, and invoice history are protected strictly for your account.
                </p>
              </div>
            </div>
          </div>

          <div className="text-xs text-[#5C4650]">
            New to Pari Collection?{' '}
            <Link to={ROUTES.REGISTER} className="font-semibold text-[#C2185B] hover:underline">
              New Member Registration →
            </Link>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="order-1 lg:order-2 lg:col-span-7 bg-white rounded-2xl border border-[#1F1419]/10 shadow-sm p-6 md:p-8">
          {oauthLoading ? (
            <div className="py-12 text-center space-y-3">
              <div className="w-8 h-8 border-2 border-[#C2185B] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm font-medium text-[#5C4650]">Signing in with Google...</p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 border-b border-[#1F1419]/10 pb-3 mb-6">
                <button
                  type="button"
                  onClick={() => switchModeRoute('login')}
                  className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'login'
                      ? 'bg-[#C2185B] text-white'
                      : 'text-[#5C4650] hover:text-[#C2185B] hover:bg-[#FCE4EC]/50'
                  }`}
                >
                  Customer Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchModeRoute('register')}
                  className="px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer text-[#5C4650] hover:text-[#C2185B] hover:bg-[#FCE4EC]/50"
                >
                  New Registration
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mb-5 rounded-xl border border-[#DC2626]/25 bg-[#DC2626]/5 px-4 py-3 text-sm text-[#991B1B]"
                >
                  {error}
                </div>
              )}

              {successMsg && (
                <div className="mb-5 rounded-xl border border-[#15803D]/25 bg-[#15803D]/5 px-4 py-3 text-sm text-[#166534]">
                  {successMsg}
                </div>
              )}

              {mode === 'login' && (
                <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-4">
                  <div>
                    <label htmlFor="cust-login-id" className="block text-sm font-medium text-[#1F1419] mb-1.5">
                      10-Digit WhatsApp Number
                    </label>
                    <div className="relative">
                      <Smartphone className="w-4 h-4 text-[#7A626D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="cust-login-id"
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel"
                        maxLength={10}
                        required
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="98XXXXXXXX"
                        className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1F1419]/15 text-sm tabular-nums text-[#1F1419] focus:outline-none focus:border-[#C2185B]"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="cust-login-pass" className="text-sm font-medium text-[#1F1419]">
                        Password
                      </label>
                      <Link
                        to={ROUTES.FORGOT_PASSWORD}
                        className="text-xs font-semibold text-[#C2185B] hover:underline"
                      >
                        Forgot Password?
                      </Link>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#7A626D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="cust-login-pass"
                        type="password"
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1F1419]/15 text-sm text-[#1F1419] focus:outline-none focus:border-[#C2185B]"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      id="cust-remember-me"
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 accent-[#C2185B]"
                    />
                    <span className="text-sm text-[#5C4650]">Keep me signed in on this device</span>
                  </label>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[46px] rounded-xl bg-[#C2185B] text-white font-semibold text-sm hover:bg-[#A01149] transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    <span>{loading ? 'Signing In...' : 'Sign In to My Account'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  {googleUrl && (
                    <div className="pt-2">
                      <div className="relative flex py-2 items-center">
                        <div className="flex-grow border-t border-[#1F1419]/10" />
                        <span className="shrink mx-3 text-xs text-[#7A626D]">or continue with</span>
                        <div className="flex-grow border-t border-[#1F1419]/10" />
                      </div>
                      <a
                        href={googleUrl}
                        className="w-full min-h-[44px] rounded-xl border border-[#1F1419]/20 bg-white hover:border-[#C2185B] text-[#1F1419] font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors"
                      >
                        <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                          <path
                            fill="#EA4335"
                            d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
                          />
                        </svg>
                        <span>Continue with Google</span>
                      </a>
                    </div>
                  )}
                </form>
              )}

              {mode === 'forgot' && (
                <form onSubmit={(e) => void handleForgotSubmit(e)} className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#1F1419]">
                    <KeyRound className="w-4 h-4 text-[#C2185B]" />
                    <span>Reset Account Password</span>
                  </div>
                  <p className="text-xs text-[#5C4650]">
                    Enter your registered 10-digit WhatsApp number and set a new password for your Pari Collection account.
                  </p>

                  <div>
                    <label htmlFor="forgot-phone" className="block text-sm font-medium text-[#1F1419] mb-1.5">
                      Registered 10-Digit WhatsApp Number *
                    </label>
                    <div className="relative">
                      <Smartphone className="w-4 h-4 text-[#7A626D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="forgot-phone"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        required
                        value={forgotPhone}
                        onChange={(e) => setForgotPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="98XXXXXXXX"
                        className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1F1419]/15 text-sm tabular-nums text-[#1F1419] focus:outline-none focus:border-[#C2185B]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="forgot-newpass" className="block text-sm font-medium text-[#1F1419] mb-1.5">
                      New Password *
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#7A626D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="forgot-newpass"
                        type="password"
                        required
                        minLength={6}
                        value={forgotNewPassword}
                        onChange={(e) => setForgotNewPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1F1419]/15 text-sm text-[#1F1419] focus:outline-none focus:border-[#C2185B]"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 min-h-[44px] rounded-xl bg-[#C2185B] text-white font-semibold text-sm hover:bg-[#A01149] transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {loading ? 'Sending...' : 'Reset Password'}
                    </button>
                    <Link
                      to={ROUTES.LOGIN}
                      className="min-h-[44px] px-4 rounded-xl border border-[#1F1419]/15 text-sm font-medium text-[#5C4650] hover:text-[#1F1419] inline-flex items-center"
                    >
                      Back to Sign In
                    </Link>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
