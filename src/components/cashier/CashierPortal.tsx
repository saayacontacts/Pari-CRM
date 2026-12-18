import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  TicketCheck,
  UserCheck,
} from 'lucide-react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { api, setAuthToken } from '../../api.ts';
import { ROUTES } from '../../routes.ts';
import type { Coupon, ScratchRedemption, ScratchVerifyResult, StaffRole, StoreSettings } from '../../types.ts';
import { BrandLogo } from '../BrandLogo.tsx';
import { Breadcrumbs } from '../Breadcrumbs.tsx';
import { PageMeta } from '../PageMeta.tsx';
import { CashierScannerPage } from '../admin/CashierScannerPage.tsx';

export type CashierSection = 'dashboard' | 'scan' | 'verify' | 'redemptions' | 'profile';

interface CashierPortalProps {
  section: CashierSection;
  actor: string;
  role: StaffRole;
  onStaffAuthenticated: (actor: string, role: StaffRole) => void;
  onLogout: () => void;
}

const CASHIER_NAV: Array<{ to: string; label: string; icon: typeof LayoutDashboard; end?: boolean }> = [
  { to: ROUTES.CASHIER_DASHBOARD, label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: ROUTES.CASHIER_SCAN, label: 'QR Scanner', icon: Camera },
  { to: ROUTES.CASHIER_VERIFY, label: 'Verify Card / Coupon', icon: TicketCheck },
  { to: ROUTES.CASHIER_REDEMPTIONS, label: 'Redemptions', icon: CheckCircle2 },
  { to: ROUTES.CASHIER_PROFILE, label: 'My Profile', icon: UserCheck },
];

export function CashierPortal({
  section,
  actor,
  role,
  onStaffAuthenticated,
  onLogout,
}: CashierPortalProps) {
  const navigate = useNavigate();
  const [redemptions, setRedemptions] = useState<ScratchRedemption[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Manual Scratch Card verification state
  const [scInput, setScInput] = useState('');
  const [scResult, setScResult] = useState<ScratchVerifyResult | null>(null);
  const [scLoading, setScLoading] = useState(false);
  const [scNotes, setScNotes] = useState('');
  const [scConfirmOpen, setScConfirmOpen] = useState(false);
  const [scRedeeming, setScRedeeming] = useState(false);

  // Classic Coupon verification state
  const [cpCode, setCpCode] = useState('');
  const [cpResult, setCpResult] = useState<{
    status: 'valid' | 'redeemed' | 'expired' | 'not_found';
    coupon: Coupon | null;
    message: string;
  } | null>(null);
  const [cpBill, setCpBill] = useState('');

  // Redemptions filter
  const [searchQuery, setSearchQuery] = useState('');

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadRedemptions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getStaffRedemptions();
      setRedemptions(res.redemptions || []);
      setSettings(res.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load cashier redemptions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRedemptions();
  }, [loadRedemptions]);

  const todayCount = useMemo(() => {
    const todayIst = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    const istFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });
    return redemptions.filter((r) => {
      const d = new Date(r.redeemedAt);
      return !Number.isNaN(d.getTime()) && istFmt.format(d) === todayIst;
    }).length;
  }, [redemptions]);

  const filteredRedemptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return redemptions;
    return redemptions.filter(
      (r) =>
        r.transactionId.toLowerCase().includes(q) ||
        r.scratchCardCode.toLowerCase().includes(q) ||
        r.customerId.toLowerCase().includes(q) ||
        (r.customerName || '').toLowerCase().includes(q)
    );
  }, [redemptions, searchQuery]);

  async function handleLogout() {
    try {
      await api.logoutAdmin();
    } catch {
      // ignore network failure
    }
    setAuthToken(null);
    onLogout();
    navigate(ROUTES.CASHIER_LOGIN);
  }

  async function handleVerifyScratch(e: FormEvent) {
    e.preventDefault();
    const clean = scInput.trim();
    if (!clean) return;
    setScLoading(true);
    try {
      const res = await api.verifyScratchCard(clean);
      setScResult(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setScLoading(false);
    }
  }

  async function handleConfirmScratchRedeem() {
    const tokenOrCode = scResult?.card?.qrToken || scResult?.card?.scratchCardCode || scInput;
    if (!tokenOrCode) return;
    setScRedeeming(true);
    try {
      const res = await api.redeemScratchCard({
        code: tokenOrCode,
        token: scResult?.card?.qrToken,
        notes: scNotes.trim() || undefined,
      });
      setScResult(res);
      setScConfirmOpen(false);
      setScNotes('');
      notify(
        res.status === 'REDEEMED'
          ? `Redeemed! Tx ID: ${res.redemption?.transactionId || ''}`
          : res.message
      );
      await loadRedemptions();
    } catch (err) {
      setScConfirmOpen(false);
      notify(err instanceof Error ? err.message : 'Redemption failed.');
    } finally {
      setScRedeeming(false);
    }
  }

  async function handleVerifyCoupon(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await api.verifyOrRedeemCoupon({
        code: cpCode,
        staffName: actor,
        confirmRedeem: false,
      });
      setCpResult(res);
      if (res.coupon) setCpBill(String(res.coupon.minSpend));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to check coupon.');
    }
  }

  async function handleRedeemCoupon(e: FormEvent) {
    e.preventDefault();
    if (!cpResult?.coupon) return;
    try {
      const res = await api.verifyOrRedeemCoupon({
        code: cpResult.coupon.code,
        staffName: actor,
        billAmount: Number(cpBill),
        confirmRedeem: true,
      });
      setCpResult(res);
      notify(res.message);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Coupon redemption failed.');
    }
  }

  function exportCsv() {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['Transaction ID', 'Scratch Card Code', 'Customer ID', 'Customer Name', 'Reward', 'Redeemed By', 'Redeemed At'];
    const rows = redemptions.map((r) =>
      [r.transactionId, r.scratchCardCode, r.customerId, r.customerName || '', r.rewardValue, r.redeemedByAdminId, r.redeemedAt]
        .map(esc)
        .join(',')
    );
    const blob = new Blob([[headers.map(esc).join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pari-cashier-redemptions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Cashier redemptions CSV exported.');
  }

  const shopName = settings?.shopName || 'Pari Collection';
  const sectionTitles: Record<CashierSection, string> = {
    dashboard: 'Cashier Counter Dashboard',
    scan: 'QR Code Camera Scanner',
    verify: 'Manual Scratch Card & Coupon Verification',
    redemptions: 'Redemption History',
    profile: 'Cashier Counter Profile',
  };

  return (
    <div className="bg-[#FDF9FA] min-h-[85vh]">
      <PageMeta
        title={`${sectionTitles[section]} – ${shopName}`}
        description="Pari Collection Cashier verification and counter redemption portal."
        noIndex
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-5 z-50 px-4 py-3 rounded-xl bg-[#1F1419] text-white text-sm font-medium shadow-xl"
        >
          {toast}
        </div>
      )}

      {/* Top Cashier Header */}
      <div className="bg-white border-b border-[#1F1419]/10">
        <div className="max-w-7xl mx-auto px-4 md:px-7 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo src={settings?.footerLogoUrl} size="sm" alt={shopName} />
            <div>
              <Breadcrumbs
                items={[
                  { label: 'Store Home', to: ROUTES.HOME },
                  { label: 'Cashier Desk', to: ROUTES.CASHIER_DASHBOARD },
                  ...(section !== 'dashboard' ? [{ label: sectionTitles[section] }] : []),
                ]}
              />
              <p className="text-xs text-[#5C4650] mt-0.5">
                Signed in as <strong>{actor}</strong> ({role === 'cashier' ? 'Cashier Role' : 'Staff Admin'})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(role === 'admin' || role === 'super_admin') && (
              <Link
                to={ROUTES.ADMIN_DASHBOARD}
                className="min-h-[38px] px-3.5 rounded-lg border border-[#1F1419]/15 bg-white text-xs font-semibold text-[#1F1419] inline-flex items-center"
              >
                Admin CRM
              </Link>
            )}
            <button
              type="button"
              onClick={() => void loadRedemptions()}
              className="min-h-[38px] px-3.5 rounded-lg border border-[#1F1419]/15 bg-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[38px] px-3.5 rounded-lg border border-[#1F1419]/15 bg-white text-xs font-semibold text-[#A11A2B] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        </div>

        {/* Route Navigation Strip */}
        <div className="max-w-7xl mx-auto px-4 md:px-7 pb-3 flex gap-2 overflow-x-auto">
          {CASHIER_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-[#C2185B] text-white shadow-xs'
                      : 'bg-[#FFF3F7]/70 text-[#5C4650] hover:text-[#C2185B]'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 md:px-7 py-6 space-y-6">
        {section === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-5">
                <span className="text-xs text-[#7A626D]">Redeemed Today (IST)</span>
                <strong className="block font-display text-3xl text-[#C2185B] tabular-nums mt-1">{todayCount}</strong>
              </div>
              <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-5">
                <span className="text-xs text-[#7A626D]">Total Counter Redemptions</span>
                <strong className="block font-display text-3xl text-[#1F1419] tabular-nums mt-1">
                  {redemptions.length}
                </strong>
              </div>
              <Link
                to={ROUTES.CASHIER_SCAN}
                className="bg-gradient-to-br from-[#C2185B] to-[#9B1248] text-white rounded-2xl p-5 flex items-center justify-between shadow-sm hover:opacity-95"
              >
                <div>
                  <span className="text-xs text-white/80 block">Primary Counter Tool</span>
                  <strong className="font-display text-xl">Launch QR Scanner →</strong>
                </div>
                <Camera className="w-8 h-8 text-[#F5B700]" />
              </Link>
            </div>

            <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#1F1419]">Recent Redemptions</h2>
                <Link to={ROUTES.CASHIER_REDEMPTIONS} className="text-xs font-semibold text-[#C2185B]">
                  View Full History →
                </Link>
              </div>
              {error ? (
                <p className="text-xs text-[#A11A2B]">{error}</p>
              ) : redemptions.length === 0 ? (
                <p className="text-xs text-[#7A626D]">No redemptions recorded yet.</p>
              ) : (
                <div className="divide-y divide-[#1F1419]/8">
                  {redemptions.slice(0, 6).map((r) => (
                    <div key={r.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <strong className="font-mono text-[#C2185B]">{r.scratchCardCode}</strong> ·{' '}
                        <span>{r.customerName || r.customerId}</span>
                        <p className="text-[#5C4650]">{r.rewardValue}</p>
                      </div>
                      <span className="text-[#7A626D]">{new Date(r.redeemedAt).toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {section === 'scan' && (
          <CashierScannerPage
            shopName={shopName}
            staffActor={actor}
            staffRole={role}
            onStaffAuthenticated={onStaffAuthenticated}
            onBackToAdmin={() =>
              navigate(role === 'cashier' ? ROUTES.CASHIER_DASHBOARD : ROUTES.ADMIN_DASHBOARD)
            }
            onGoHome={() => navigate(ROUTES.HOME)}
          />
        )}

        {section === 'verify' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Scratch Card Manual Check */}
            <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#1F1419]">Verify PARISC Scratch Card</h2>
              <form onSubmit={handleVerifyScratch} className="flex gap-2">
                <input
                  type="text"
                  required
                  value={scInput}
                  onChange={(e) => setScInput(e.target.value)}
                  placeholder="Enter PARISC-YYYYMM-XXXX or QR token"
                  className="flex-1 min-h-[42px] px-3 rounded-lg border border-[#1F1419]/20 text-sm font-mono"
                />
                <button
                  type="submit"
                  disabled={scLoading}
                  className="min-h-[42px] px-4 rounded-lg bg-[#C2185B] text-white text-xs font-semibold cursor-pointer"
                >
                  {scLoading ? 'Checking...' : 'Check'}
                </button>
              </form>

              {scResult && (
                <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#F3CDDB] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <strong className="text-sm text-[#1F1419]">{scResult.status}</strong>
                    <span className="font-mono text-[#C2185B]">{scResult.card?.scratchCardCode}</span>
                  </div>
                  <p className="text-[#5C4650]">{scResult.message}</p>
                  {scResult.status === 'VALID' && scResult.card && (
                    <div className="space-y-2 pt-1">
                      <input
                        type="text"
                        value={scNotes}
                        onChange={(e) => setScNotes(e.target.value)}
                        placeholder="Optional invoice / counter note"
                        className="w-full min-h-[38px] px-3 rounded-lg border border-[#1F1419]/20 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => setScConfirmOpen(true)}
                        className="min-h-[40px] px-4 rounded-lg bg-[#128C4A] text-white font-semibold cursor-pointer"
                      >
                        Confirm Redemption ({scResult.card.rewardValue})
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Classic PARI Coupon Check */}
            <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#1F1419]">Verify Classic PARI Coupon Code</h2>
              <form onSubmit={handleVerifyCoupon} className="flex gap-2">
                <input
                  type="text"
                  required
                  value={cpCode}
                  onChange={(e) => setCpCode(e.target.value.toUpperCase())}
                  placeholder="Enter PARI-XXXXXX coupon code"
                  className="flex-1 min-h-[42px] px-3 rounded-lg border border-[#1F1419]/20 text-sm font-mono uppercase"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-lg bg-[#1F1419] text-white text-xs font-semibold cursor-pointer"
                >
                  Verify
                </button>
              </form>

              {cpResult && (
                <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 space-y-2.5 text-xs">
                  <p className="font-semibold text-[#1F1419]">{cpResult.message}</p>
                  {cpResult.coupon && cpResult.status === 'valid' && (
                    <form onSubmit={handleRedeemCoupon} className="flex gap-2">
                      <input
                        type="number"
                        required
                        min={cpResult.coupon.minSpend}
                        value={cpBill}
                        onChange={(e) => setCpBill(e.target.value)}
                        placeholder={`Bill ₹ (Min ${cpResult.coupon.minSpend})`}
                        className="flex-1 min-h-[38px] px-3 rounded-lg border border-[#1F1419]/20 bg-white"
                      />
                      <button
                        type="submit"
                        className="min-h-[38px] px-4 rounded-lg bg-[#128C4A] text-white font-semibold cursor-pointer"
                      >
                        Redeem Coupon
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {section === 'redemptions' && (
          <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#1F1419]">
                Verified Redemptions ({filteredRedemptions.length})
              </h2>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#7A626D] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Tx ID, code, customer..."
                    className="min-h-[38px] pl-9 pr-3 rounded-lg border border-[#1F1419]/20 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={exportCsv}
                  className="min-h-[38px] px-3.5 rounded-lg bg-[#FFF3F7] border border-[#F3CDDB] text-xs font-semibold text-[#C2185B] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>
            </div>

            {filteredRedemptions.length === 0 ? (
              <p className="text-xs text-[#7A626D] py-4">No redemptions match your filter.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#1F1419]/10 text-left text-[#7A626D]">
                      <th className="py-2 px-3">Tx ID</th>
                      <th className="py-2 px-3">Card Code</th>
                      <th className="py-2 px-3">Customer</th>
                      <th className="py-2 px-3">Reward</th>
                      <th className="py-2 px-3">Redeemed By</th>
                      <th className="py-2 px-3">Date &amp; Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1F1419]/8">
                    {filteredRedemptions.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 px-3 font-mono font-semibold">{r.transactionId}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-[#C2185B]">{r.scratchCardCode}</td>
                        <td className="py-2.5 px-3">{r.customerName || r.customerId}</td>
                        <td className="py-2.5 px-3">{r.rewardValue}</td>
                        <td className="py-2.5 px-3">{r.redeemedByAdminId}</td>
                        <td className="py-2.5 px-3 text-[#7A626D]">
                          {new Date(r.redeemedAt).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {section === 'profile' && (
          <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 max-w-xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#FFF3F7] text-[#C2185B] flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#1F1419]">{actor}</h2>
                <p className="text-xs text-[#5C4650]">
                  Assigned Role: <strong className="uppercase">{role}</strong>
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 text-xs text-[#5C4650] space-y-1.5">
              <p className="font-bold text-[#1F1419]">Counter Permissions:</p>
              <p>• Camera QR scanning &amp; manual scratch card verification (/cashier/scan, /cashier/verify)</p>
              <p>• Single-use counter redemption confirmation &amp; history viewing (/cashier/redemptions)</p>
              <p>• Store CRM exports, settings, and customer edits remain restricted to Admin / Super Admin.</p>
            </div>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[42px] px-5 rounded-lg bg-[#A11A2B] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Sign Out of Cashier Desk
            </button>
          </div>
        )}
      </div>

      {/* Confirm Scratch Redemption Modal */}
      {scConfirmOpen && scResult?.card && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-xl font-bold text-[#1F1419]">Confirm Counter Redemption</h3>
            <p className="text-xs text-[#5C4650]">
              Mark <strong>{scResult.card.scratchCardCode}</strong> ({scResult.card.rewardValue}) as redeemed? Single-use only.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setScConfirmOpen(false)}
                className="min-h-[40px] px-4 rounded-lg border border-[#1F1419]/20 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={scRedeeming}
                onClick={() => void handleConfirmScratchRedeem()}
                className="min-h-[40px] px-5 rounded-lg bg-[#128C4A] text-white text-xs font-semibold cursor-pointer"
              >
                {scRedeeming ? 'Redeeming...' : 'Confirm & Redeem'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
