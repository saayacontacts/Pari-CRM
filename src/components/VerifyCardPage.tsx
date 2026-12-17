import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Lock,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react';
import { api, getAuthToken, getCustomerToken } from '../api.ts';
import type { CustomerProfile, ScratchCard, ScratchRedemption, ScratchVerifyResult, StaffRole } from '../types.ts';
import { AdminAuthGate } from './admin/AdminAuthGate.tsx';
import { BrandLogo } from './BrandLogo.tsx';

interface VerifyCardPageProps {
  token: string;
  shopName?: string;
  staffActor: string | null;
  staffRole: StaffRole;
  customerProfile: CustomerProfile | null;
  onStaffAuthenticated: (actor: string, role: StaffRole) => void;
  onGoCustomerLogin: () => void;
  onOpenCashierScanner: () => void;
  onGoHome: () => void;
}

function formatKolkataDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function VerifyCardPage({
  token,
  shopName = 'Pari Collection',
  staffActor,
  staffRole,
  customerProfile,
  onStaffAuthenticated,
  onGoCustomerLogin,
  onOpenCashierScanner,
  onGoHome,
}: VerifyCardPageProps) {
  const isStaffSignedIn = Boolean(staffActor && getAuthToken());
  const isCustomerSignedIn = Boolean(customerProfile && getCustomerToken());

  const [visitorMode, setVisitorMode] = useState<'choose' | 'staff-login'>('choose');
  const [loading, setLoading] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);

  // Staff verification state
  const [staffResult, setStaffResult] = useState<ScratchVerifyResult | null>(null);
  const [notes, setNotes] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [redeeming, setRedeeming] = useState(false);

  // Customer self-check state
  const [customerCard, setCustomerCard] = useState<ScratchCard | null>(null);
  const [customerRedemption, setCustomerRedemption] = useState<ScratchRedemption | null>(null);
  const [customerUnauthorized, setCustomerUnauthorized] = useState<string | null>(null);

  const loadVerification = useCallback(async () => {
    if (!token) return;
    if (isStaffSignedIn) {
      setLoading(true);
      setNetworkError(null);
      try {
        const res = await api.verifyScratchCard(token);
        setStaffResult(res);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to verify QR code.';
        if (msg.toLowerCase().includes('unauthorized') || msg.includes('403') || msg.includes('401')) {
          setStaffResult({
            status: 'UNAUTHORIZED',
            message: msg,
            card: null,
            customer: null,
            redemption: null,
          });
        } else {
          setNetworkError(msg);
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    if (isCustomerSignedIn) {
      setLoading(true);
      setNetworkError(null);
      setCustomerUnauthorized(null);
      try {
        const res = await api.verifyCustomerCardToken(token);
        setCustomerCard(res.card);
        setCustomerRedemption(res.redemption);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to verify scratch card.';
        if (
          msg.toLowerCase().includes('another') ||
          msg.toLowerCase().includes('unauthorized') ||
          msg.includes('403')
        ) {
          setCustomerUnauthorized(msg);
        } else {
          setNetworkError(msg);
        }
      } finally {
        setLoading(false);
      }
    }
  }, [isCustomerSignedIn, isStaffSignedIn, token]);

  useEffect(() => {
    void loadVerification();
  }, [loadVerification]);

  async function handleConfirmRedemption() {
    if (!token || redeeming) return;
    setRedeeming(true);
    setNetworkError(null);
    try {
      const res = await api.redeemScratchCard({
        code: staffResult?.card?.scratchCardCode || token,
        token,
        notes: notes.trim() || undefined,
      });
      setStaffResult(res);
      setConfirmOpen(false);
      setNotes('');
    } catch (err) {
      setConfirmOpen(false);
      setNetworkError(err instanceof Error ? err.message : 'Redemption failed.');
    } finally {
      setRedeeming(false);
    }
  }

  return (
    <section className="py-10 md:py-14 bg-[#FFFCFA] min-h-[75vh]">
      <div className="max-w-2xl mx-auto px-4 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[40px] px-3.5 rounded-xl border border-[#1F1419]/15 bg-white text-xs font-semibold text-[#5C4650] hover:text-[#1F1419] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to {shopName}</span>
          </button>

          {isStaffSignedIn && (
            <button
              type="button"
              onClick={onOpenCashierScanner}
              className="min-h-[40px] px-4 rounded-xl bg-[#1F1419] text-white text-xs font-semibold hover:bg-[#3A2830] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Open Cashier QR Scanner</span>
            </button>
          )}
        </div>

        {/* SIGNED-OUT VISITOR VIEW (Zero card data leaked) */}
        {!isStaffSignedIn && !isCustomerSignedIn && (
          <div className="space-y-6">
            {visitorMode === 'choose' ? (
              <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-8 shadow-sm text-center space-y-5">
                <div className="flex justify-center">
                  <BrandLogo size="lg" alt={shopName} />
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#C2185B]">
                    {shopName} · Secure Card Verification
                  </p>
                  <h1 className="font-display text-2xl md:text-3xl font-bold text-[#1F1419]">
                    Sign In to Verify Scratch Card
                  </h1>
                  <p className="text-sm text-[#5C4650] max-w-md mx-auto">
                    For customer privacy and anti-fraud protection, card ownership and redemption status are only visible after sign-in.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onGoCustomerLogin}
                    className="min-h-[48px] px-5 rounded-xl bg-[#C2185B] hover:bg-[#A01149] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <UserCircle2 className="w-4 h-4" />
                    <span>Customer Sign In</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisitorMode('staff-login')}
                    className="min-h-[48px] px-5 rounded-xl border border-[#1F1419]/20 bg-[#FDF9FA] hover:border-[#C2185B] text-[#1F1419] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#C2185B]" />
                    <span>Cashier / Staff Verification Sign In</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setVisitorMode('choose')}
                  className="text-xs font-semibold text-[#C2185B] hover:underline cursor-pointer"
                >
                  ← Choose Customer or Staff Sign In
                </button>
                <AdminAuthGate
                  defaultRole="cashier"
                  onAuthenticated={(actorName, roleName) => {
                    onStaffAuthenticated(actorName, roleName);
                  }}
                />
              </div>
            )}
          </div>
        )}

        {/* LOADING */}
        {(isStaffSignedIn || isCustomerSignedIn) && loading && (
          <div className="bg-white rounded-2xl border border-[#1F1419]/10 p-10 text-center space-y-2">
            <RefreshCw className="w-6 h-6 text-[#C2185B] animate-spin mx-auto" />
            <p className="text-sm font-medium text-[#5C4650]">Verifying secure QR token...</p>
          </div>
        )}

        {/* NETWORK ERROR */}
        {(isStaffSignedIn || isCustomerSignedIn) && networkError && !loading && (
          <div className="rounded-2xl border border-[#F2D98D] bg-[#FFF9E6] p-6 space-y-3">
            <div className="flex items-center gap-2 text-[#92400E]">
              <AlertTriangle className="w-5 h-5" />
              <strong className="text-base">NETWORK ERROR</strong>
            </div>
            <p className="text-sm text-[#5C4650]">{networkError}</p>
            <button
              type="button"
              onClick={() => void loadVerification()}
              className="min-h-[42px] px-4 rounded-xl bg-[#1F1419] text-white text-xs font-semibold cursor-pointer"
            >
              Retry Verification
            </button>
          </div>
        )}

        {/* STAFF VERIFICATION & REDEMPTION WORKSPACE */}
        {isStaffSignedIn && !loading && staffResult && (
          <div className="space-y-5">
            {staffResult.status === 'REDEEMED' && staffResult.redemption && staffResult.card ? (
              <div className="print-only-receipt bg-white rounded-2xl border-2 border-[#15803D] p-6 md:p-7 space-y-5 shadow-sm">
                <div className="flex items-start justify-between gap-3 border-b border-[#1F1419]/10 pb-4">
                  <div className="flex items-start gap-3">
                    <BrandLogo size="md" alt={shopName} />
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-2 text-[#15803D]">
                        <CheckCircle2 className="w-5 h-5" />
                        <span className="text-xs font-bold uppercase tracking-wider">REDEMPTION SUCCESSFUL</span>
                      </div>
                      <h1 className="font-display text-2xl font-bold text-[#1F1419]">{shopName} Receipt</h1>
                      <p className="text-xs text-[#5C4650]">Single-Use Boutique Reward Redemption Confirmed</p>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold px-3 py-1 rounded-lg bg-[#EEFAF3] text-[#0F6E3D] border border-[#BFE8CF] tabular-nums">
                    {staffResult.redemption.transactionId}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#FDF9FA] rounded-xl p-4 border border-[#1F1419]/10">
                  <div>
                    <span className="block text-[#7A626D]">Customer Name</span>
                    <strong className="text-sm text-[#1F1419]">
                      {staffResult.customer?.name || staffResult.card.customerName || 'Member'}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[#7A626D]">Customer ID</span>
                    <strong className="font-mono text-sm text-[#C2185B] tabular-nums">
                      {staffResult.card.customerId}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[#7A626D]">Scratch Card ID</span>
                    <strong className="font-mono text-sm text-[#1F1419] tabular-nums">
                      {staffResult.card.scratchCardCode}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[#7A626D]">Reward Redeemed</span>
                    <strong className="text-sm text-[#15803D]">{staffResult.card.rewardValue}</strong>
                  </div>
                  <div>
                    <span className="block text-[#7A626D]">Verified By</span>
                    <strong className="text-sm text-[#1F1419]">
                      {staffResult.redemption.redeemedByAdminId} ({staffRole})
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[#7A626D]">IST Date &amp; Time</span>
                    <strong className="text-sm text-[#1F1419] tabular-nums">
                      {formatKolkataDateTime(staffResult.redemption.redeemedAt)}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[44px] px-5 rounded-xl bg-[#1F1419] text-white text-sm font-semibold hover:bg-[#3A2830] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print Receipt</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenCashierScanner}
                    className="min-h-[44px] px-5 rounded-xl bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Scan Next Card</span>
                  </button>
                </div>
              </div>
            ) : (
              <div
                className={`rounded-2xl border p-6 md:p-7 space-y-5 bg-white shadow-sm ${
                  staffResult.status === 'VALID'
                    ? 'border-[#15803D]/35'
                    : staffResult.status === 'EXPIRED'
                      ? 'border-[#D97706]/35'
                      : 'border-[#DC2626]/35'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {staffResult.status === 'VALID' ? (
                      <CheckCircle2 className="w-6 h-6 text-[#15803D]" />
                    ) : (
                      <ShieldAlert
                        className={`w-6 h-6 ${
                          staffResult.status === 'EXPIRED' ? 'text-[#B45309]' : 'text-[#B91C1C]'
                        }`}
                      />
                    )}
                    <h1 className="font-display text-xl md:text-2xl font-bold text-[#1F1419]">
                      {staffResult.status === 'VALID'
                        ? 'VALID SCRATCH CARD'
                        : staffResult.status === 'ALREADY_REDEEMED'
                          ? 'ALREADY REDEEMED'
                          : staffResult.status === 'EXPIRED'
                            ? 'EXPIRED CARD'
                            : staffResult.status === 'UNAUTHORIZED'
                              ? 'UNAUTHORIZED'
                              : 'INVALID CARD'}
                    </h1>
                  </div>
                  <span className="text-xs font-semibold text-[#7A626D]">
                    Staff: {staffActor} ({staffRole})
                  </span>
                </div>

                <p className="text-sm text-[#5C4650]">{staffResult.message}</p>

                {staffResult.card && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-[#FDF9FA] rounded-xl p-4 border border-[#1F1419]/10 text-xs">
                    <div>
                      <span className="block text-[#7A626D]">Customer Name</span>
                      <strong className="text-sm text-[#1F1419]">
                        {staffResult.customer?.name || staffResult.card.customerName || 'Member'}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[#7A626D]">Customer ID</span>
                      <strong className="font-mono text-sm text-[#C2185B] tabular-nums">
                        {staffResult.customer?.id || staffResult.card.customerId}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[#7A626D]">Masked WhatsApp</span>
                      <strong className="font-mono text-sm text-[#1F1419] tabular-nums">
                        {staffResult.customer?.phone || '******'}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[#7A626D]">Scratch Card ID</span>
                      <strong className="font-mono text-sm text-[#1F1419] tabular-nums">
                        {staffResult.card.scratchCardCode}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[#7A626D]">Reward Value</span>
                      <strong className="text-sm text-[#C2185B]">{staffResult.card.rewardValue}</strong>
                    </div>
                    <div>
                      <span className="block text-[#7A626D]">Min. Purchase &amp; Expiry</span>
                      <strong className="text-sm text-[#1F1419] tabular-nums">
                        ₹{staffResult.card.minPurchase} · {staffResult.card.expiryDate}
                      </strong>
                    </div>
                  </div>
                )}

                {staffResult.redemption && (
                  <div className="rounded-xl border border-[#DC2626]/20 bg-[#FDF1F3] p-4 text-xs space-y-1 text-[#7F1D1D]">
                    <p className="font-bold">Already Redeemed on Counter</p>
                    <p className="font-mono tabular-nums">
                      Transaction ID: {staffResult.redemption.transactionId}
                    </p>
                    <p className="tabular-nums">
                      Redeemed on {formatKolkataDateTime(staffResult.redemption.redeemedAt)} by{' '}
                      {staffResult.redemption.redeemedByAdminId}
                    </p>
                  </div>
                )}

                {staffResult.status === 'VALID' && staffResult.card && (
                  <div className="pt-3 border-t border-[#1F1419]/10 space-y-3">
                    <div>
                      <label htmlFor="verify-note" className="block text-xs font-semibold text-[#1F1419] mb-1">
                        Invoice / Cashier Bill Note (Optional)
                      </label>
                      <input
                        id="verify-note"
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="e.g. Bill #INV-3024 · Bridal Lehenga"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1F1419]/20 text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmOpen(true)}
                      className="w-full min-h-[48px] px-5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-bold tracking-wide cursor-pointer"
                    >
                      CONFIRM REDEMPTION
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* OWNING CUSTOMER SELF-CHECK VIEW (NO REDEEM BUTTON) */}
        {!isStaffSignedIn && isCustomerSignedIn && !loading && (
          <div className="space-y-4">
            {customerUnauthorized ? (
              <div className="bg-white rounded-2xl border border-[#DC2626]/30 p-6 md:p-8 space-y-3">
                <div className="flex items-center gap-2 text-[#B91C1C]">
                  <ShieldAlert className="w-6 h-6" />
                  <h1 className="font-display text-xl font-bold">UNAUTHORIZED</h1>
                </div>
                <p className="text-sm text-[#5C4650]">{customerUnauthorized}</p>
              </div>
            ) : customerCard ? (
              <div className="bg-white rounded-2xl border border-[#F3CDDB] p-6 md:p-8 space-y-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#C2185B]">
                    Customer Pass Verification
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md border border-[#C2185B]/30 bg-[#FCE4EC] text-[#C2185B] text-xs font-bold">
                    {customerCard.status}
                  </span>
                </div>

                <div>
                  <h1 className="font-display text-2xl font-bold text-[#1F1419]">
                    {customerCard.status === 'Available'
                      ? 'Unscratched Lucky Card'
                      : customerCard.rewardValue}
                  </h1>
                  <p className="text-xs text-[#5C4650] mt-1">
                    {customerCard.status === 'Available'
                      ? 'Open your Customer Portal Scratch Cards tab to reveal this reward.'
                      : customerCard.rewardTitle}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 bg-[#FDF9FA] rounded-xl p-4 border border-[#1F1419]/10 text-xs tabular-nums">
                  <div>
                    <span className="block text-[#7A626D]">Scratch Card ID</span>
                    <strong className="font-mono text-[#1F1419]">{customerCard.scratchCardCode}</strong>
                  </div>
                  <div>
                    <span className="block text-[#7A626D]">Expiry Date</span>
                    <strong className="text-[#1F1419]">{customerCard.expiryDate}</strong>
                  </div>
                  <div>
                    <span className="block text-[#7A626D]">Minimum Purchase</span>
                    <strong className="text-[#1F1419]">₹{customerCard.minPurchase}</strong>
                  </div>
                  <div>
                    <span className="block text-[#7A626D]">Owner Customer ID</span>
                    <strong className="font-mono text-[#C2185B]">{customerCard.customerId}</strong>
                  </div>
                </div>

                {customerCard.status === 'Redeemed' && (customerRedemption || customerCard.redemptionTransactionId) && (
                  <div className="rounded-xl border border-[#15803D]/25 bg-[#EEFAF3] p-4 text-xs text-[#166534] space-y-1">
                    <p className="font-bold">Redeemed Successfully at {shopName}</p>
                    <p className="font-mono tabular-nums">
                      Transaction ID:{' '}
                      {customerRedemption?.transactionId || customerCard.redemptionTransactionId}
                    </p>
                    {(customerRedemption?.redeemedAt || customerCard.redeemedAt) && (
                      <p className="tabular-nums">
                        Redeemed on{' '}
                        {formatKolkataDateTime(customerRedemption?.redeemedAt || customerCard.redeemedAt)}
                      </p>
                    )}
                  </div>
                )}

                {customerCard.status === 'Scratched' && (
                  <p className="text-xs text-[#5C4650]">
                    Present this card at the {shopName} billing counter. Only authorized store cashiers can confirm redemption.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => void loadVerification()}
                  className="min-h-[42px] px-4 rounded-xl border border-[#1F1419]/15 bg-white text-xs font-semibold text-[#1F1419] hover:border-[#C2185B] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh Status</span>
                </button>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Mandatory Redemption Confirmation Dialog */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1419]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Scratch Card Redemption"
        >
          <div className="bg-white w-full max-w-md rounded-2xl border border-[#F3CDDB] p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EEFAF3] text-[#15803D] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#1F1419]">Confirm Single-Use Redemption</h2>
                <p className="text-sm text-[#5C4650] mt-1">
                  Are you sure you want to redeem this scratch card? This action cannot be reversed.
                </p>
              </div>
            </div>

            {staffResult?.card && (
              <div className="rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 p-3 text-xs space-y-1">
                <p className="font-mono font-bold text-[#C2185B]">{staffResult.card.scratchCardCode}</p>
                <p className="font-semibold text-[#1F1419]">
                  {staffResult.customer?.name || staffResult.card.customerName} · {staffResult.card.rewardValue}
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={redeeming}
                onClick={() => setConfirmOpen(false)}
                className="min-h-[42px] px-4 rounded-xl border border-[#1F1419]/15 text-xs font-semibold text-[#5C4650] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={redeeming}
                onClick={() => void handleConfirmRedemption()}
                className="min-h-[42px] px-5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {redeeming ? 'Redeeming...' : 'Yes, Confirm Redemption'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
