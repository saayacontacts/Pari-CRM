import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, KeyRound, Lock, Mail, Phone, ShieldCheck, Sparkles, User } from 'lucide-react';
import { api, setCustomerToken } from '../../api.ts';
import type { CustomerProfile } from '../../types.ts';
import { BrandLogo } from '../BrandLogo.tsx';

interface CustomerAuthViewProps {
  onAuthenticated: (profile: CustomerProfile) => void;
  oauthLoading?: boolean;
  initialError?: string | null;
}

type AuthMode = 'login' | 'register' | 'forgot';

export function CustomerAuthView({
  onAuthenticated,
  oauthLoading = false,
  initialError = null,
}: CustomerAuthViewProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [googleUrl, setGoogleUrl] = useState<string | null>(null);

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields
  const [fullName, setFullName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Forgot password fields
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotPhone, setForgotPhone] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');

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

  useEffect(() => {
    if (initialError) setError(initialError);
  }, [initialError]);

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await api.loginCustomerAccount({
        identifier,
        password: loginPassword,
      });
      setCustomerToken(res.token);
      onAuthenticated(res.profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegisterSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await api.registerCustomerAccount({
        fullName,
        whatsappNumber,
        email: regEmail.trim() || undefined,
        password: regPassword,
      });
      setCustomerToken(res.token);
      onAuthenticated(res.profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register account.');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await api.forgotCustomerPassword({
        email: forgotEmail,
        whatsappNumber: forgotPhone.trim() || undefined,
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

  return (
    <section className="max-w-5xl mx-auto px-4 md:px-7 py-8 md:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Brand Story Panel */}
        <div className="lg:col-span-5 space-y-5">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <BrandLogo size="md" alt="Pari Collection" />
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C2185B]">
                Pari Collection · Customer Portal
              </p>
            </div>
            <h1 className="font-display text-3xl md:text-4xl font-bold text-[#1F1419] mt-2 leading-tight">
              Your Boutique Rewards &amp; Coupon Vault
            </h1>
            <p className="text-sm md:text-base text-[#5C4650] mt-3 leading-relaxed">
              Sign in to access your Prime Membership coupons, scratch lucky reward cards, track store purchases, and claim festival offers.
            </p>
          </div>

          <div className="rounded-2xl border border-[#F0D78C] bg-gradient-to-br from-[#FFF9E6] via-white to-[#FCE4EC]/50 p-5 space-y-3">
            <div className="flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-[#C2185B] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#1F1419]">Dedicated Customer ID</p>
                <p className="text-xs text-[#5C4650] mt-0.5">
                  Every member receives a unique PC ID linked safely to their WhatsApp number.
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
        </div>

        {/* Right Auth Card */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#1F1419]/10 shadow-sm p-6 md:p-8">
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
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setSuccessMsg(null);
                  }}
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
                  onClick={() => {
                    setMode('register');
                    setError(null);
                    setSuccessMsg(null);
                  }}
                  className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    mode === 'register'
                      ? 'bg-[#C2185B] text-white'
                      : 'text-[#5C4650] hover:text-[#C2185B] hover:bg-[#FCE4EC]/50'
                  }`}
                >
                  Create Account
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
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="cust-login-id" className="block text-sm font-medium text-[#1F1419] mb-1.5">
                      Email Address or 10-Digit WhatsApp Number
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#7A626D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="cust-login-id"
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="you@example.com or 98XXXXXXXX"
                        className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1F1419]/15 text-sm text-[#1F1419] focus:outline-none focus:border-[#C2185B]"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="cust-login-pass" className="text-sm font-medium text-[#1F1419]">
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setError(null);
                          setSuccessMsg(null);
                        }}
                        className="text-xs font-semibold text-[#C2185B] hover:underline cursor-pointer"
                      >
                        Forgot Password?
                      </button>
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

              {mode === 'register' && (
                <form onSubmit={handleRegisterSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="cust-reg-name" className="block text-sm font-medium text-[#1F1419] mb-1.5">
                        Full Name *
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-[#7A626D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="cust-reg-name"
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Ananya Sharma"
                          className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1F1419]/15 text-sm text-[#1F1419] focus:outline-none focus:border-[#C2185B]"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="cust-reg-wa" className="block text-sm font-medium text-[#1F1419] mb-1.5">
                        WhatsApp Mobile Number *
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-[#7A626D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="cust-reg-wa"
                          type="tel"
                          required
                          maxLength={10}
                          value={whatsappNumber}
                          onChange={(e) => setWhatsappNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="10-digit WhatsApp number"
                          className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1F1419]/15 text-sm tabular-nums text-[#1F1419] focus:outline-none focus:border-[#C2185B]"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="cust-reg-email" className="block text-sm font-medium text-[#1F1419] mb-1.5">
                      Email Address (Optional — recommended for Google &amp; password recovery)
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#7A626D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="cust-reg-email"
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1F1419]/15 text-sm text-[#1F1419] focus:outline-none focus:border-[#C2185B]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="cust-reg-pass" className="block text-sm font-medium text-[#1F1419] mb-1.5">
                      Create Password * (min. 6 characters)
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#7A626D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="cust-reg-pass"
                        type="password"
                        required
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Choose a strong password"
                        className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#1F1419]/15 text-sm text-[#1F1419] focus:outline-none focus:border-[#C2185B]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[46px] rounded-xl bg-[#C2185B] text-white font-semibold text-sm hover:bg-[#A01149] transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    <span>{loading ? 'Creating Account...' : 'Create Customer Account'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}

              {mode === 'forgot' && (
                <form onSubmit={handleForgotSubmit} className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#1F1419]">
                    <KeyRound className="w-4 h-4 text-[#C2185B]" />
                    <span>Reset Account Password</span>
                  </div>
                  <p className="text-xs text-[#5C4650]">
                    Enter the email address registered on your Pari Collection account to receive a password reset link.
                  </p>

                  <div>
                    <label htmlFor="forgot-email" className="block text-sm font-medium text-[#1F1419] mb-1.5">
                      Account Email Address *
                    </label>
                    <input
                      id="forgot-email"
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-h-[44px] px-4 rounded-xl border border-[#1F1419]/15 text-sm text-[#1F1419] focus:outline-none focus:border-[#C2185B]"
                    />
                  </div>

                  <div>
                    <label htmlFor="forgot-phone" className="block text-sm font-medium text-[#1F1419] mb-1.5">
                      Registered WhatsApp Number (for local quick verification)
                    </label>
                    <input
                      id="forgot-phone"
                      type="tel"
                      maxLength={10}
                      value={forgotPhone}
                      onChange={(e) => setForgotPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="Optional 10-digit mobile number"
                      className="w-full min-h-[44px] px-4 rounded-xl border border-[#1F1419]/15 text-sm tabular-nums text-[#1F1419] focus:outline-none focus:border-[#C2185B]"
                    />
                  </div>

                  {forgotPhone.length === 10 && (
                    <div>
                      <label htmlFor="forgot-newpass" className="block text-sm font-medium text-[#1F1419] mb-1.5">
                        New Password (if using instant offline reset)
                      </label>
                      <input
                        id="forgot-newpass"
                        type="password"
                        minLength={6}
                        value={forgotNewPassword}
                        onChange={(e) => setForgotNewPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className="w-full min-h-[44px] px-4 rounded-xl border border-[#1F1419]/15 text-sm text-[#1F1419] focus:outline-none focus:border-[#C2185B]"
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-3">
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 min-h-[44px] rounded-xl bg-[#C2185B] text-white font-semibold text-sm hover:bg-[#A01149] transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {loading ? 'Sending...' : 'Reset Password'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('login')}
                      className="min-h-[44px] px-4 rounded-xl border border-[#1F1419]/15 text-sm font-medium text-[#5C4650] hover:text-[#1F1419] cursor-pointer"
                    >
                      Back to Sign In
                    </button>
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
