import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { api, setAuthToken } from '../../api.ts';
import type { AdminAuthStatus, StaffRole } from '../../types.ts';
import { BrandLogo } from '../BrandLogo.tsx';

interface AdminAuthGateProps {
  onAuthenticated: (actor: string, role: StaffRole) => void;
  defaultRole?: StaffRole;
}

export function AdminAuthGate({ onAuthenticated, defaultRole = 'admin' }: AdminAuthGateProps) {
  const [status, setStatus] = useState<AdminAuthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedRole, setSelectedRole] = useState<StaffRole>(defaultRole);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .getAdminAuthStatus()
      .then((res) => {
        if (cancelled) return;
        setStatus(res);
        if (res.authenticated && res.actor) {
          const resolvedRole: StaffRole =
            res.role === 'cashier' || res.role === 'super_admin' ? res.role : 'admin';
          onAuthenticated(res.actor, resolvedRole);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to check admin status.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [onAuthenticated]);

  async function handleSetup(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (password.trim().length < 6) {
      setError('Please choose a password with at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.setupAdminPassword(password);
      setAuthToken(res.token);
      onAuthenticated(res.actor, res.role || 'admin');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!password) {
      setError(
        selectedRole === 'cashier'
          ? 'Enter the cashier counter passcode.'
          : selectedRole === 'super_admin'
            ? 'Enter the Super Admin owner password.'
            : 'Enter your store admin password.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.loginAdmin(password, selectedRole);
      setAuthToken(res.token);
      onAuthenticated(res.actor, res.role || selectedRole);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center text-sm text-[#5C4650]">
        Checking store staff access...
      </div>
    );
  }

  const isSetup = Boolean(status?.setupRequired);

  return (
    <section className="py-10 md:py-16 bg-[#FFFCFA]">
      <div className="max-w-md mx-auto px-4">
        <div className="bg-white border border-[#F3CDDB] rounded-2xl p-6 md:p-8 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <BrandLogo size="md" alt="Pari Collection" />
            <div className="w-10 h-10 rounded-xl bg-[#FFF3F7] border border-[#F3CDDB] flex items-center justify-center text-[#C2185B]">
              {isSetup ? (
                <KeyRound className="w-4 h-4" />
              ) : selectedRole === 'cashier' ? (
                <UserCheck className="w-4 h-4" />
              ) : (
                <Lock className="w-4 h-4" />
              )}
            </div>
          </div>

          <h1 className="font-display text-2xl font-bold text-[#1F1419] mb-1.5">
            {isSetup
              ? 'Claim Store Admin Password'
              : selectedRole === 'cashier'
                ? 'Cashier Verification Sign In'
                : selectedRole === 'super_admin'
                  ? 'Super Admin Owner Sign In'
                  : 'Store Admin Sign In'}
          </h1>
          <p className="text-sm text-[#5C4650] mb-5">
            {isSetup
              ? 'First-run setup: create an owner password to lock the Pari Collection CRM, verification desk, and settings.'
              : selectedRole === 'cashier'
                ? 'Cashier counter mode: verify and redeem customer scratch cards without accessing CRM settings or customer exports.'
                : selectedRole === 'super_admin'
                  ? 'Full owner access to CRM, staff passcodes, redemption reports, settings, and security logs.'
                  : 'Enter the store admin password to manage customers, scratch cards, WhatsApp campaigns, and settings.'}
          </p>

          {!isSetup && (
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 mb-5">
              <button
                type="button"
                onClick={() => {
                  setSelectedRole('admin');
                  setError(null);
                }}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  selectedRole === 'admin'
                    ? 'bg-white text-[#C2185B] shadow-xs border border-[#F3CDDB]'
                    : 'text-[#5C4650] hover:text-[#1F1419]'
                }`}
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedRole('super_admin');
                  setError(null);
                }}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  selectedRole === 'super_admin'
                    ? 'bg-white text-[#C2185B] shadow-xs border border-[#F3CDDB]'
                    : 'text-[#5C4650] hover:text-[#1F1419]'
                }`}
              >
                Super Admin
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedRole('cashier');
                  setError(null);
                }}
                className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  selectedRole === 'cashier'
                    ? 'bg-white text-[#C2185B] shadow-xs border border-[#F3CDDB]'
                    : 'text-[#5C4650] hover:text-[#1F1419]'
                }`}
              >
                Cashier
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 p-3 rounded-lg bg-[#FDF1F3] border border-[#F2C2C8] text-xs font-medium text-[#A11A2B]"
            >
              {error}
            </div>
          )}

          {!isSetup && selectedRole === 'cashier' && status && status.cashierConfigured === false && (
            <div className="mb-4 p-3 rounded-lg bg-[#FFF9E6] border border-[#F0D78C] text-xs text-[#92400E]">
              Cashier passcode has not been set yet. Ask the Store Admin to configure it inside Settings.
            </div>
          )}

          {isSetup ? (
            <form onSubmit={handleSetup} className="space-y-4">
              <div>
                <label htmlFor="setup-pass" className="block text-xs font-semibold text-[#1F1419] mb-1.5">
                  Create Owner Password (min. 6 characters)
                </label>
                <input
                  id="setup-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#1F1419]/20 text-sm focus:border-[#C2185B] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="setup-confirm" className="block text-xs font-semibold text-[#1F1419] mb-1.5">
                  Confirm Owner Password
                </label>
                <input
                  id="setup-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#1F1419]/20 text-sm focus:border-[#C2185B] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-lg bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? 'Securing Admin Portal...' : 'Save Password & Enter CRM'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-pass" className="block text-xs font-semibold text-[#1F1419] mb-1.5">
                  {selectedRole === 'cashier'
                    ? 'Cashier Counter Passcode'
                    : selectedRole === 'super_admin'
                      ? 'Super Admin Password'
                      : 'Store Admin Password'}
                </label>
                <input
                  id="login-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg border border-[#1F1419]/20 text-sm focus:border-[#C2185B] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-lg bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Verifying...'
                  : selectedRole === 'cashier'
                    ? 'Enter Verification Counter'
                    : selectedRole === 'super_admin'
                      ? 'Sign In as Super Admin'
                      : 'Sign In to Store Admin'}
              </button>
            </form>
          )}

          <div className="mt-5 pt-4 border-t border-[#1F1419]/10 flex items-start gap-2 text-xs text-[#7A626D]">
            <ShieldCheck className="w-4 h-4 text-[#C2185B] shrink-0 mt-0.5" />
            <span>
              Sessions are verified on the server and held only in memory. Admins can manage cashier passcodes inside Settings.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
