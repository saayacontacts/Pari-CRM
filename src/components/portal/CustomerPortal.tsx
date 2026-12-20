import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import {
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  Gift,
  HelpCircle,
  Home,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Phone,
  QrCode,
  Receipt,
  RefreshCw,
  Tag,
  Ticket,
  User,
  X,
} from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { api, setCustomerToken } from '../../api.ts';
import { ROUTES } from '../../routes.ts';
import type {
  CampaignCategory,
  Coupon,
  CouponStatus,
  CustomerPortalData,
  CustomerProfile,
  ScratchCard,
} from '../../types.ts';
import { downloadScratchCardQrPng } from '../../utils/scratchQrExport.ts';
import { BrandLogo, PARI_LOGO_SRC } from '../BrandLogo.tsx';
import { Breadcrumbs } from '../Breadcrumbs.tsx';
import { PageMeta } from '../PageMeta.tsx';
import { ScratchCardQrBadge } from '../ScratchCardQrBadge.tsx';
import { ScratchCardModal } from './ScratchCardModal.tsx';

export type PortalTab =
  | 'home'
  | 'coupons'
  | 'scratch'
  | 'rewards'
  | 'purchases'
  | 'notifications'
  | 'support'
  | 'profile';

interface CustomerPortalProps {
  initialProfile: CustomerProfile;
  activeTab: PortalTab;
  onLogout: () => void;
}

const FAQS = [
  {
    q: 'How do I redeem my Pari Collection coupon or scratch card reward?',
    a: 'Visit the Pari Collection store and share your Coupon Code (PARI-XXXXXX) or Scratch Card Code (PARISC-YYYYMM-000001) at the billing counter before your invoice is generated. Staff will verify the code and confirm redemption once.',
  },
  {
    q: 'Can I scratch or redeem the same card more than once?',
    a: 'No. Every Lucky Scratch Card unlocks one permanent server-assigned reward and can only be redeemed a single time at the billing counter.',
  },
  {
    q: 'Why does Claim Offer say Already Claimed?',
    a: 'Exclusive and Festival campaigns allow one active coupon per customer unless the campaign permits multiple claims. Open My Coupons to view your claimed coupon code.',
  },
  {
    q: 'Can I change my Customer ID?',
    a: 'No. Your Customer ID (e.g. PARI-202612-000001) is permanently assigned to link your store invoices, loyalty rewards, and membership tier safely.',
  },
];

const OFFER_CATEGORIES: Array<'ALL' | CampaignCategory> = [
  'ALL',
  'Festival',
  'Exclusive',
  'Birthday',
  'VIP',
  'Limited-Time',
];

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso.slice(0, 10);
  return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function couponBadgeClass(status: CouponStatus | undefined): string {
  if (status === 'Used') return 'border-[#15803D]/25 bg-[#15803D]/10 text-[#15803D]';
  if (status === 'Expired') return 'border-[#DC2626]/25 bg-[#DC2626]/10 text-[#B91C1C]';
  return 'border-[#C2185B]/30 bg-[#FCE4EC] text-[#C2185B]';
}

function scratchBadgeClass(status: ScratchCard['status']): string {
  if (status === 'Available') return 'border-[#D97706]/30 bg-[#FFF9E6] text-[#B45309]';
  if (status === 'Scratched') return 'border-[#C2185B]/30 bg-[#FCE4EC] text-[#C2185B]';
  if (status === 'Redeemed') return 'border-[#15803D]/25 bg-[#15803D]/10 text-[#15803D]';
  return 'border-[#DC2626]/25 bg-[#DC2626]/10 text-[#B91C1C]';
}

export function CustomerPortal({ initialProfile, activeTab, onLogout }: CustomerPortalProps) {
  const tab = activeTab;
  const [data, setData] = useState<CustomerPortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Coupons & Scratch Card filters + modals
  const [couponFilter, setCouponFilter] = useState<'ALL' | CouponStatus>('ALL');
  const [scratchFilter, setScratchFilter] = useState<'ALL' | ScratchCard['status']>('ALL');
  const [viewingCoupon, setViewingCoupon] = useState<Coupon | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [memberQrUrl, setMemberQrUrl] = useState<string>('');

  // Scratch card modal
  const [activeScratchCard, setActiveScratchCard] = useState<ScratchCard | null>(null);
  const [activeScratchModalView, setActiveScratchModalView] = useState<'qr' | 'code'>('qr');

  // Offers filter & loading state
  const [offerFilter, setOfferFilter] = useState<'ALL' | CampaignCategory>('ALL');
  const [claimingId, setClaimingId] = useState<string | null>(null);

  // Profile form state
  const [fullName, setFullName] = useState(initialProfile.fullName);
  const [whatsappNumber, setWhatsappNumber] = useState(initialProfile.whatsappNumber);
  const [city, setCity] = useState(initialProfile.city);
  const [birthday, setBirthday] = useState(initialProfile.birthday);
  const [savingProfile, setSavingProfile] = useState(false);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Support FAQ accordion
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadPortal = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getCustomerPortal();
      setData(res);
      setFullName(res.profile.fullName);
      setWhatsappNumber(res.profile.whatsappNumber);
      setCity(res.profile.city);
      setBirthday(res.profile.birthday);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customer dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPortal();
  }, [loadPortal]);

  function handleCopyCode(code: string) {
    navigator.clipboard?.writeText(code);
    setCopiedCode(code);
    notify(`Copied ${code}`);
    setTimeout(() => setCopiedCode(null), 2000);
  }

  async function handleScratchReveal(code: string): Promise<ScratchCard> {
    const res = await api.scratchPortalCard(code);
    notify(`Unlocked ${res.scratchCard.rewardValue}!`);
    await loadPortal();
    return res.scratchCard;
  }

  async function handleClaimOffer(campaignId: string) {
    setClaimingId(campaignId);
    try {
      const res = await api.claimOffer(campaignId);
      notify(`Offer claimed! Coupon ${res.coupon.code} added to My Coupons.`);
      await loadPortal();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to claim offer.');
    } finally {
      setClaimingId(null);
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.updateCustomerProfile({
        fullName,
        whatsappNumber,
        city,
        birthday,
      });
      notify('Profile updated and WhatsApp verified.');
      await loadPortal();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      notify('New password and confirmation do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await api.changeCustomerPassword({ currentPassword, newPassword });
      notify(res.message || 'Password updated.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleMarkRead(id: string) {
    try {
      await api.markNotificationRead(id);
      await loadPortal();
    } catch {
      // ignore non-critical error
    }
  }

  function handleSignOut() {
    setCustomerToken(null);
    onLogout();
  }

  const filteredCoupons = useMemo(() => {
    if (!data) return [];
    if (couponFilter === 'ALL') return data.coupons;
    return data.coupons.filter((c) => (c.status || 'Active') === couponFilter);
  }, [data, couponFilter]);

  const filteredScratchCards = useMemo(() => {
    if (!data) return [];
    if (scratchFilter === 'ALL') return data.scratchCards;
    return data.scratchCards.filter((s) => s.status === scratchFilter);
  }, [data, scratchFilter]);

  const filteredOffers = useMemo(() => {
    if (!data) return [];
    if (offerFilter === 'ALL') return data.offers;
    return data.offers.filter((o) => (o.category || 'Festival') === offerFilter);
  }, [data, offerFilter]);

  const activeCustomerId = data?.profile.customerId || '';
  useEffect(() => {
    if (!activeCustomerId) return;
    QRCode.toDataURL(`PARI-MEMBER:${activeCustomerId}`, {
      width: 240,
      margin: 1,
      color: { dark: '#1F1419', light: '#FFFFFF' },
    })
      .then((url) => setMemberQrUrl(url))
      .catch(() => setMemberQrUrl(''));
  }, [activeCustomerId]);

  async function handleDownloadMemberCard() {
    if (!data) return;
    const p = data.profile;
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 560;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, '#FFF9E6');
    grad.addColorStop(0.55, '#FFFFFF');
    grad.addColorStop(1, '#FCE4EC');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 6;
    ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

    try {
      const logoImg = new Image();
      logoImg.src = PARI_LOGO_SRC;
      await new Promise<void>((resolve) => {
        logoImg.onload = () => resolve();
        logoImg.onerror = () => resolve();
      });
      if (logoImg.naturalWidth > 0) {
        const sw = logoImg.naturalWidth;
        const sh = logoImg.naturalHeight;
        ctx.save();
        ctx.beginPath();
        ctx.arc(76, 72, 24, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#D4AF37';
        ctx.stroke();
        ctx.clip();
        ctx.drawImage(logoImg, 0, 0, sw, sh, 54, 50, 44, 44);
        ctx.restore();
      }
    } catch {
      // non-fatal
    }

    ctx.fillStyle = '#C2185B';
    ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('PARI COLLECTION · PRIME MEMBER CARD', 112, 79);

    ctx.fillStyle = '#1F1419';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.fillText(p.fullName, 54, 150);

    ctx.fillStyle = '#5C4650';
    ctx.font = '600 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Tier: ${p.membershipLevel} Member`, 54, 194);

    ctx.fillStyle = '#7A626D';
    ctx.font = '600 16px system-ui, -apple-system, sans-serif';
    ctx.fillText('UNIQUE CUSTOMER ID', 54, 270);
    ctx.fillStyle = '#C2185B';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(p.customerId, 54, 314);

    ctx.fillStyle = '#7A626D';
    ctx.font = '600 16px system-ui, -apple-system, sans-serif';
    ctx.fillText('WHATSAPP NUMBER', 54, 390);
    ctx.fillStyle = '#1F1419';
    ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(`+91 ${p.whatsappNumber}`, 54, 424);

    ctx.fillStyle = '#7A626D';
    ctx.font = '600 16px system-ui, -apple-system, sans-serif';
    ctx.fillText('REGISTERED ON', 360, 390);
    ctx.fillStyle = '#1F1419';
    ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
    ctx.fillText(formatDate(p.createdAt), 360, 424);

    ctx.fillStyle = '#7A626D';
    ctx.font = '500 15px system-ui, -apple-system, sans-serif';
    ctx.fillText(data.storeSettings.storeAddress, 54, 495);

    if (memberQrUrl) {
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(665, 130, 236, 236);
          ctx.strokeStyle = '#1F1419';
          ctx.lineWidth = 2;
          ctx.strokeRect(665, 130, 236, 236);
          ctx.drawImage(img, 675, 140, 216, 216);
          ctx.fillStyle = '#5C4650';
          ctx.font = '600 14px system-ui, -apple-system, sans-serif';
          ctx.fillText('SCAN AT BILLING DESK', 686, 392);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = memberQrUrl;
      });
    }

    const link = document.createElement('a');
    link.download = `pari-member-${p.customerId}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    notify(`Downloaded Customer ID Card (${p.customerId})`);
  }

  if (loading && !data) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center space-y-3">
        <div className="w-8 h-8 border-2 border-[#C2185B] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-[#5C4650]">Loading your Pari Collection account...</p>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14 text-center space-y-4">
        <p className="text-sm text-[#991B1B] bg-[#DC2626]/5 border border-[#DC2626]/20 rounded-xl p-4">
          {error}
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => void loadPortal()}
            className="min-h-[42px] px-4 rounded-xl bg-[#C2185B] text-white text-sm font-semibold cursor-pointer"
          >
            Try Again
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="min-h-[42px] px-4 rounded-xl border border-[#1F1419]/15 text-sm font-semibold text-[#1F1419] cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { profile, stats, scratchCards, purchases, notifications, unreadNotifications, storeSettings } = data;
  const whatsappClean = (storeSettings.whatsappShopNumber || '').replace(/\D/g, '');
  const whatsappSupportHref = whatsappClean
    ? `https://wa.me/${whatsappClean}?text=${encodeURIComponent(
        `Namaste ${storeSettings.shopName}! I need assistance with my Customer Account (${profile.customerId} - ${profile.fullName}).`
      )}`
    : '#';

  const sidebarItems: Array<{
    id: PortalTab;
    to: string;
    label: string;
    icon: typeof Home;
    badge?: number;
  }> = [
    { id: 'home', to: ROUTES.ACCOUNT, label: 'Customer Dashboard', icon: Home },
    { id: 'profile', to: ROUTES.ACCOUNT_PROFILE, label: 'My Profile', icon: User },
    { id: 'coupons', to: ROUTES.ACCOUNT_COUPONS, label: 'My Coupons', icon: Ticket, badge: stats.activeCoupons },
    { id: 'scratch', to: ROUTES.ACCOUNT_SCRATCH_CARDS, label: 'My Scratch Cards', icon: Gift, badge: stats.availableScratchCards },
    { id: 'purchases', to: ROUTES.ACCOUNT_PURCHASES, label: 'My Purchase History', icon: Receipt },
    { id: 'rewards', to: ROUTES.ACCOUNT_REWARDS, label: 'My Rewards & Offers', icon: Tag },
    { id: 'notifications', to: ROUTES.ACCOUNT_NOTIFICATIONS, label: 'My Notifications', icon: Bell, badge: unreadNotifications },
    { id: 'support', to: ROUTES.ACCOUNT_SUPPORT, label: 'Customer Support', icon: HelpCircle },
  ];

  const currentTabMeta = sidebarItems.find((item) => item.id === tab) || sidebarItems[0];

  return (
    <div className="bg-[#FDF9FA] min-h-[calc(100vh-4rem)] pb-20 md:pb-10">
      <PageMeta
        title={`${currentTabMeta.label} – ${storeSettings.shopName}`}
        description={`Manage your ${currentTabMeta.label.toLowerCase()} safely inside your private Pari Collection customer account.`}
        noIndex
      />

      {toast && (
        <div className="fixed top-20 right-4 z-50 bg-[#1F1419] text-white text-xs md:text-sm font-medium px-4 py-3 rounded-xl shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#F0D78C] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <div className="max-w-6xl mx-auto px-4 md:px-7 py-6 md:py-8 flex flex-col md:flex-row gap-6">
        {/* Desktop Clean Sidebar Navigation */}
        <aside
          className="hidden md:flex flex-col w-64 shrink-0 bg-white rounded-2xl border border-[#1F1419]/10 p-4 h-fit sticky top-20"
          aria-label="Customer Portal Sidebar"
        >
          <div className="pb-4 mb-3 border-b border-[#1F1419]/10 flex items-center gap-3">
            <BrandLogo size="sm" alt={storeSettings.shopName} />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C2185B]">
                {profile.membershipLevel} Member
              </p>
              <p className="font-display text-base font-bold text-[#1F1419] truncate mt-0.5">{profile.fullName}</p>
              <p className="text-xs font-mono text-[#7A626D] tabular-nums mt-0.5">{profile.customerId}</p>
            </div>
          </div>

          <nav className="space-y-1 flex-1">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.id}
                  to={item.to}
                  end={item.id === 'home'}
                  className={({ isActive }) =>
                    `w-full min-h-[42px] px-3 rounded-xl text-sm font-medium flex items-center justify-between transition-colors ${
                      isActive
                        ? 'bg-[#FCE4EC] text-[#C2185B] font-semibold'
                        : 'text-[#5C4650] hover:bg-[#FDF9FA] hover:text-[#1F1419]'
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="px-1.5 py-0.5 text-[11px] font-bold rounded-md bg-[#C2185B] text-white tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleSignOut}
            className="mt-4 w-full min-h-[42px] px-3 rounded-xl border border-[#1F1419]/15 text-sm font-medium text-[#5C4650] hover:text-[#DC2626] hover:border-[#DC2626]/30 flex items-center gap-2.5 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </aside>

        {/* Main Portal Workspace */}
        <div className="flex-1 min-w-0 space-y-6">
          <Breadcrumbs
            items={[
              { label: 'Home', to: ROUTES.HOME },
              { label: 'Customer Account', to: ROUTES.ACCOUNT },
              ...(tab !== 'home' ? [{ label: currentTabMeta.label }] : []),
            ]}
          />

          {/* Mobile Quick Utility Top Bar */}
          <div className="flex items-center justify-between gap-2 md:hidden bg-white rounded-xl border border-[#1F1419]/10 px-3 py-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#1F1419] truncate">{profile.fullName}</p>
              <p className="text-[11px] font-mono text-[#7A626D] tabular-nums">{profile.customerId}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Link
                to={ROUTES.ACCOUNT_PURCHASES}
                className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold border inline-flex items-center ${
                  tab === 'purchases'
                    ? 'border-[#C2185B] bg-[#FCE4EC] text-[#C2185B]'
                    : 'border-[#1F1419]/15 text-[#5C4650]'
                }`}
              >
                History
              </Link>
              <Link
                to={ROUTES.ACCOUNT_NOTIFICATIONS}
                className="relative min-h-[36px] px-2.5 rounded-lg border border-[#1F1419]/15 text-[#5C4650] inline-flex items-center"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C2185B] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNotifications}
                  </span>
                )}
              </Link>
              <Link
                to={ROUTES.ACCOUNT_SUPPORT}
                className="min-h-[36px] px-2.5 rounded-lg border border-[#1F1419]/15 text-[#5C4650] inline-flex items-center"
                aria-label="Customer Support"
              >
                <HelpCircle className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* 1. HOME / MY ACCOUNT DASHBOARD */}
          {tab === 'home' && (
            <div className="space-y-6">
              {/* Welcome Card */}
              <div className="rounded-2xl border border-[#F0D78C] bg-gradient-to-br from-[#FFF9E6] via-white to-[#FCE4EC]/60 p-5 md:p-7">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C2185B]">
                      Pari Collection · My Account
                    </p>
                    <h1 className="font-display text-2xl md:text-3xl font-bold text-[#1F1419] mt-1">
                      Welcome, {profile.fullName}
                    </h1>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-3 py-1 rounded-md border border-[#C2185B]/30 bg-white text-xs font-bold text-[#C2185B]">
                      {profile.membershipLevel} Tier
                    </span>
                    <button
                      type="button"
                      onClick={() => void loadPortal()}
                      className="min-h-[36px] px-3 rounded-lg border border-[#1F1419]/15 bg-white text-xs font-semibold text-[#5C4650] hover:text-[#1F1419] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-[#1F1419]/10 text-xs">
                  <div>
                    <p className="text-[#7A626D]">Customer ID</p>
                    <p className="font-mono font-bold text-[#1F1419] mt-0.5 tabular-nums">
                      {profile.customerId}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#7A626D]">WhatsApp Number</p>
                    <p className="font-semibold text-[#1F1419] mt-0.5 tabular-nums">
                      +91 {profile.whatsappNumber}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#7A626D]">Membership Level</p>
                    <p className="font-semibold text-[#C2185B] mt-0.5">{profile.membershipLevel}</p>
                  </div>
                  <div>
                    <p className="text-[#7A626D]">Registration Date</p>
                    <p className="font-semibold text-[#1F1419] mt-0.5 tabular-nums">
                      {formatDate(profile.createdAt)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Required 5 Dashboard Statistics */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                <div className="bg-white rounded-xl border border-[#1F1419]/10 p-4">
                  <p className="text-xs text-[#7A626D]">Total Coupons</p>
                  <p className="text-2xl font-bold text-[#1F1419] mt-1 tabular-nums">{stats.totalCoupons}</p>
                </div>
                <div className="bg-white rounded-xl border border-[#1F1419]/10 p-4">
                  <p className="text-xs text-[#7A626D]">Active Coupons</p>
                  <p className="text-2xl font-bold text-[#C2185B] mt-1 tabular-nums">{stats.activeCoupons}</p>
                </div>
                <div className="bg-white rounded-xl border border-[#1F1419]/10 p-4">
                  <p className="text-xs text-[#7A626D]">Redeemed Coupons</p>
                  <p className="text-2xl font-bold text-[#15803D] mt-1 tabular-nums">{stats.redeemedCoupons}</p>
                </div>
                <div className="bg-white rounded-xl border border-[#1F1419]/10 p-4">
                  <p className="text-xs text-[#7A626D]">Total Rewards Earned</p>
                  <p className="text-2xl font-bold text-[#1F1419] mt-1 tabular-nums">
                    ₹{stats.totalRewardsEarned}
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-[#F0D78C] bg-[#FFFDF8] p-4 col-span-2 sm:col-span-1">
                  <p className="text-xs text-[#B45309]">Available Scratch Cards</p>
                  <p className="text-2xl font-bold text-[#B45309] mt-1 tabular-nums">
                    {stats.availableScratchCards}
                  </p>
                </div>
              </div>

              {/* Actionable Sections Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white rounded-2xl border border-[#1F1419]/10 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-[#1F1419]">Ready to Scratch</h2>
                    <Link
                      to={ROUTES.ACCOUNT_SCRATCH_CARDS}
                      className="text-xs font-semibold text-[#C2185B] hover:underline"
                    >
                      View All Scratch Cards
                    </Link>
                  </div>
                  {scratchCards.filter((s) => s.status === 'Available').length === 0 ? (
                    <p className="text-sm text-[#7A626D] py-4">
                      No pending scratch cards right now. Visit Promotions or shop at Pari Collection for your next card!
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {scratchCards
                        .filter((s) => s.status === 'Available')
                        .slice(0, 2)
                        .map((sc) => (
                          <div
                            key={sc.id}
                            className="rounded-xl border border-[#F0D78C] bg-[#FFF9E6]/60 p-4 flex items-center justify-between gap-3"
                          >
                            <div>
                              <p className="text-sm font-bold text-[#1F1419]">Lucky Store Scratch Card</p>
                              <p className="text-xs font-mono text-[#7A626D] tabular-nums">
                                {sc.scratchCardCode} · Exp {sc.expiryDate}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setActiveScratchCard(sc)}
                              className="min-h-[40px] px-4 rounded-xl bg-[#C2185B] text-white text-xs font-semibold hover:bg-[#A01149] whitespace-nowrap cursor-pointer"
                            >
                              Scratch Now
                            </button>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-2xl border border-[#1F1419]/10 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold text-[#1F1419]">
                      Recent Alerts ({unreadNotifications} unread)
                    </h2>
                    <Link
                      to={ROUTES.ACCOUNT_NOTIFICATIONS}
                      className="text-xs font-semibold text-[#C2185B] hover:underline"
                    >
                      Notification Center
                    </Link>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-sm text-[#7A626D] py-4">You are all caught up!</p>
                  ) : (
                    <div className="space-y-2.5">
                      {notifications.slice(0, 3).map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-xl border p-3 ${
                            n.isRead ? 'border-[#1F1419]/10 bg-white' : 'border-[#C2185B]/25 bg-[#FCE4EC]/30'
                          }`}
                        >
                          <p className="text-xs font-bold text-[#1F1419]">{n.title}</p>
                          <p className="text-xs text-[#5C4650] mt-0.5 line-clamp-2">{n.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Quick Navigation Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Link
                  to={ROUTES.ACCOUNT_PURCHASES}
                  className="bg-white rounded-xl border border-[#1F1419]/10 hover:border-[#C2185B] p-4 text-left flex items-center gap-3 transition-colors"
                >
                  <Receipt className="w-5 h-5 text-[#C2185B] shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-[#1F1419]">My Purchase History</p>
                    <p className="text-xs text-[#7A626D]">{purchases.length} store invoices</p>
                  </div>
                </Link>
                <Link
                  to={ROUTES.ACCOUNT_REWARDS}
                  className="bg-white rounded-xl border border-[#1F1419]/10 hover:border-[#C2185B] p-4 text-left flex items-center gap-3 transition-colors"
                >
                  <Tag className="w-5 h-5 text-[#C2185B] shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-[#1F1419]">My Rewards &amp; Offers</p>
                    <p className="text-xs text-[#7A626D]">{data.offers.length} active store deals</p>
                  </div>
                </Link>
                <Link
                  to={ROUTES.ACCOUNT_SUPPORT}
                  className="bg-white rounded-xl border border-[#1F1419]/10 hover:border-[#C2185B] p-4 text-left flex items-center gap-3 transition-colors"
                >
                  <MessageCircle className="w-5 h-5 text-[#15803D] shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-[#1F1419]">Store Support</p>
                    <p className="text-xs text-[#7A626D]">WhatsApp &amp; store hours</p>
                  </div>
                </Link>
              </div>
            </div>
          )}

          {/* 2. MY COUPONS */}
          {tab === 'coupons' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#1F1419]">My Coupons</h1>
                  <p className="text-sm text-[#5C4650]">
                    Complete coupon history &amp; active store discounts linked to {profile.customerId}.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(['ALL', 'Active', 'Used', 'Expired'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setCouponFilter(status)}
                      className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                        couponFilter === status
                          ? 'bg-[#C2185B] text-white'
                          : 'bg-white border border-[#1F1419]/15 text-[#5C4650]'
                      }`}
                    >
                      {status === 'ALL' ? 'All Coupons' : status}
                    </button>
                  ))}
                </div>
              </div>

              {filteredCoupons.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#1F1419]/10 p-10 text-center space-y-3">
                  <Ticket className="w-8 h-8 text-[#C2185B] mx-auto" />
                  <p className="text-sm font-semibold text-[#1F1419]">No coupons match this filter</p>
                  <Link
                    to={ROUTES.ACCOUNT_REWARDS}
                    className="min-h-[40px] px-4 rounded-xl bg-[#C2185B] text-white text-xs font-semibold inline-flex items-center"
                  >
                    Browse Store Offers &amp; Rewards
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredCoupons.map((cp) => (
                    <div
                      key={cp.code}
                      className="bg-white rounded-2xl border border-[#1F1419]/10 p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span
                              className={`inline-block px-2.5 py-0.5 text-[11px] font-bold rounded-md border ${couponBadgeClass(
                                cp.status
                              )}`}
                            >
                              {cp.status || (cp.redeemed ? 'Used' : 'Active')}
                            </span>
                            <h3 className="font-display text-lg font-bold text-[#1F1419] mt-2">
                              {cp.title || cp.rewardTitle}
                            </h3>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-lg font-bold text-[#C2185B] tabular-nums">{cp.shortLabel}</p>
                            <p className="text-[11px] text-[#7A626D]">
                              {cp.discountType === 'percent' ? `${cp.discountValue}% Off` : 'Store Reward'}
                            </p>
                          </div>
                        </div>

                        <div className="rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 px-3.5 py-2.5 flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-[#7A626D]">Coupon Code</p>
                            <p className="font-mono text-sm font-bold text-[#1F1419] tabular-nums">{cp.code}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(cp.code)}
                            className="min-h-[36px] px-3 rounded-lg bg-white border border-[#1F1419]/15 text-xs font-semibold text-[#1F1419] hover:border-[#C2185B] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {copiedCode === cp.code ? (
                              <Check className="w-3.5 h-3.5 text-[#15803D]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedCode === cp.code ? 'Copied' : 'Copy Code'}</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs text-[#5C4650] tabular-nums">
                          <div>
                            <span className="text-[#7A626D]">Min Purchase:</span> ₹{cp.minSpend}
                          </div>
                          <div>
                            <span className="text-[#7A626D]">Max Discount:</span> ₹{cp.maximumDiscount ?? cp.minSpend}
                          </div>
                          <div>
                            <span className="text-[#7A626D]">Issued:</span> {cp.issuedAt}
                          </div>
                          <div>
                            <span className="text-[#7A626D]">Expires:</span> {cp.expiryDate}
                          </div>
                        </div>

                        {cp.terms && <p className="text-xs text-[#7A626D] line-clamp-2">{cp.terms}</p>}
                      </div>

                      <button
                        type="button"
                        onClick={() => setViewingCoupon(cp)}
                        className="w-full min-h-[42px] rounded-xl border border-[#C2185B] text-[#C2185B] hover:bg-[#FCE4EC]/50 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                        <span>View Coupon Details</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. MY SCRATCH CARDS */}
          {tab === 'scratch' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#1F1419]">My Scratch Cards</h1>
                  <p className="text-sm text-[#5C4650]">
                    Each card unlocks one server-verified reward and can be redeemed only once in store.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(['ALL', 'Available', 'Scratched', 'Redeemed', 'Expired'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setScratchFilter(st)}
                      className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                        scratchFilter === st
                          ? 'bg-[#C2185B] text-white'
                          : 'bg-white border border-[#1F1419]/15 text-[#5C4650]'
                      }`}
                    >
                      {st === 'ALL' ? 'All Cards' : st}
                    </button>
                  ))}
                </div>
              </div>

              {filteredScratchCards.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#1F1419]/10 p-10 text-center space-y-2">
                  <Gift className="w-8 h-8 text-[#C2185B] mx-auto" />
                  <p className="text-sm font-semibold text-[#1F1419]">
                    {scratchCards.length === 0
                      ? 'No scratch cards assigned yet'
                      : 'No scratch cards match this filter'}
                  </p>
                  <p className="text-xs text-[#7A626D]">
                    Shop at Pari Collection or join seasonal drops to receive Lucky Scratch Cards.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredScratchCards.map((sc) => {
                    const lockedSecret = sc.status === 'Available';
                    return (
                      <div
                        key={sc.id}
                        className={`rounded-2xl border p-5 space-y-4 ${
                          lockedSecret
                            ? 'border-[#F0D78C] bg-gradient-to-br from-[#FFF9E6] via-white to-[#FCE4EC]/40'
                            : 'border-[#1F1419]/10 bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <span
                              className={`inline-block px-2.5 py-0.5 text-[11px] font-bold uppercase rounded-md border ${scratchBadgeClass(
                                sc.status
                              )}`}
                            >
                              {sc.status}
                            </span>
                            <p className="font-mono text-xs text-[#7A626D] mt-2 tabular-nums">
                              Code: {sc.scratchCardCode}
                            </p>
                            <p className="text-[11px] text-[#5C4650] mt-0.5">
                              Unique Verification QR
                            </p>
                          </div>
                          {sc.qrToken ? (
                            <ScratchCardQrBadge
                              qrValue={sc.qrToken}
                              size="sm"
                              label={`Enlarge QR code for ${sc.scratchCardCode}`}
                              onClick={() => {
                                setActiveScratchModalView('qr');
                                setActiveScratchCard(sc);
                              }}
                            />
                          ) : (
                            <Gift className={`w-6 h-6 ${lockedSecret ? 'text-[#B45309]' : 'text-[#C2185B]'}`} />
                          )}
                        </div>

                        {lockedSecret ? (
                          <div>
                            <h3 className="font-display text-xl font-bold text-[#1F1419]">
                              Surprise Store Reward
                            </h3>
                            <p className="text-xs text-[#5C4650] mt-1">
                              Could be ₹50 OFF, ₹100 OFF, 5% OFF, 10% OFF, Special Gift, or Next Visit Discount!
                            </p>
                          </div>
                        ) : (
                          <div>
                            <h3 className="font-display text-2xl font-bold text-[#C2185B]">{sc.rewardValue}</h3>
                            <p className="text-xs text-[#5C4650] mt-1">{sc.rewardTitle}</p>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-2 text-xs text-[#7A626D] tabular-nums pt-2 border-t border-[#1F1419]/10">
                          <span>Issued: {sc.issueDate || sc.issuedAt.slice(0, 10)}</span>
                          <span>Expires: {sc.expiryDate}</span>
                          <span>Min Bill: ₹{sc.minPurchase}</span>
                          <span>
                            {sc.status === 'Redeemed' && sc.redeemedAt
                              ? `Redeemed: ${formatDate(sc.redeemedAt)}`
                              : sc.scratchedAt
                                ? `Scratched: ${formatDate(sc.scratchedAt)}`
                                : 'Unscratched'}
                          </span>
                        </div>

                        {sc.status === 'Redeemed' && sc.redemptionTransactionId && (
                          <div className="rounded-lg bg-[#15803D]/10 border border-[#15803D]/25 px-3 py-2 text-[11px] font-mono font-semibold text-[#166534] tabular-nums">
                            TXN: {sc.redemptionTransactionId}
                          </div>
                        )}

                        {lockedSecret ? (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveScratchModalView('qr');
                              setActiveScratchCard(sc);
                            }}
                            className="w-full min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer bg-[#C2185B] text-white hover:bg-[#A01149]"
                          >
                            Scratch &amp; Reveal Reward
                          </button>
                        ) : sc.status === 'Expired' ? (
                          <button
                            type="button"
                            disabled
                            className="w-full min-h-[44px] rounded-xl text-sm font-semibold border border-[#1F1419]/15 bg-[#FDF9FA] text-[#1F1419] opacity-50"
                          >
                            Card Expired
                          </button>
                        ) : (
                          <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveScratchModalView('qr');
                                  setActiveScratchCard(sc);
                                }}
                                className="min-h-[42px] px-3 rounded-xl bg-[#C2185B] text-white text-xs font-semibold hover:bg-[#A01149] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <QrCode className="w-3.5 h-3.5" />
                                <span>Show QR Code</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  void downloadScratchCardQrPng(sc, storeSettings.shopName).catch(() =>
                                    notify('Unable to download QR image.')
                                  );
                                }}
                                className="min-h-[42px] px-3 rounded-xl bg-[#FFF9E6] border border-[#F0D78C] text-[#634400] text-xs font-semibold hover:bg-[#FDF0C8] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>Download QR Code</span>
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveScratchModalView('code');
                                setActiveScratchCard(sc);
                              }}
                              className="w-full min-h-[40px] rounded-xl text-xs font-semibold border border-[#1F1419]/15 bg-[#FDF9FA] text-[#1F1419] hover:border-[#C2185B] cursor-pointer"
                            >
                              {sc.status === 'Redeemed' ? 'View Redemption Receipt' : 'Show Redemption Code'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 4. MY REWARDS & OFFERS */}
          {tab === 'rewards' && (
            <div className="space-y-5">
              <div className="bg-gradient-to-br from-[#FFF9E6] via-white to-[#FCE4EC]/50 rounded-2xl border border-[#F0D78C] p-5 md:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">Loyalty Summary</p>
                  <h1 className="font-display text-2xl font-bold text-[#1F1419] mt-0.5">
                    My Rewards &amp; Store Offers
                  </h1>
                  <p className="text-sm text-[#5C4650] mt-1">
                    Claim active Pari Collection offers. Claimed coupons appear immediately inside My Coupons.
                  </p>
                </div>
                <div className="bg-white rounded-xl border border-[#F0D78C] px-5 py-3 text-right shrink-0">
                  <p className="text-[11px] uppercase tracking-wider text-[#7A626D]">Total Rewards Earned</p>
                  <p className="font-display text-2xl font-bold text-[#C2185B] tabular-nums">
                    ₹{stats.totalRewardsEarned}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {OFFER_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setOfferFilter(cat)}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                      offerFilter === cat
                        ? 'bg-[#C2185B] text-white'
                        : 'bg-white border border-[#1F1419]/15 text-[#5C4650]'
                    }`}
                  >
                    {cat === 'ALL' ? 'All Offers' : `${cat} Offers`}
                  </button>
                ))}
              </div>

              {filteredOffers.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#1F1419]/10 p-10 text-center text-sm text-[#7A626D]">
                  No promotional campaigns available under this category right now.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredOffers.map((offer) => {
                    const blockedRepeat = offer.claimed && !offer.allowDuplicateClaim;
                    return (
                      <div
                        key={offer.id}
                        className="bg-white rounded-2xl border border-[#1F1419]/10 p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-md border border-[#F0D78C] bg-[#FFF9E6] text-[#B45309]">
                              {offer.category || 'Festival'} Offer
                            </span>
                            <span className="text-xs text-[#7A626D] tabular-nums">
                              Valid till {offer.expiryDate || formatDate(offer.createdAt)}
                            </span>
                          </div>
                          <h3 className="font-display text-lg font-bold text-[#1F1419]">
                            {offer.title || offer.name}
                          </h3>
                          <p className="text-xs text-[#5C4650] leading-relaxed">
                            {offer.description || offer.terms}
                          </p>
                          <div className="text-xs text-[#7A626D] tabular-nums">
                            Min purchase: ₹{offer.minimumPurchase ?? 499} · Max discount: ₹
                            {offer.maximumDiscount ?? 150}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={blockedRepeat || claimingId === offer.id}
                          onClick={() => void handleClaimOffer(offer.id)}
                          className={`w-full min-h-[44px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                            blockedRepeat
                              ? 'bg-[#15803D]/10 text-[#15803D] border border-[#15803D]/25 cursor-default'
                              : 'bg-[#C2185B] text-white hover:bg-[#A01149]'
                          } disabled:opacity-75`}
                        >
                          {claimingId === offer.id
                            ? 'Claiming Offer...'
                            : blockedRepeat
                              ? 'Offer Claimed (View in My Coupons)'
                              : 'Claim Offer'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 5. MY PURCHASE HISTORY */}
          {tab === 'purchases' && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#1F1419]">My Purchase History</h1>
                <p className="text-sm text-[#5C4650]">
                  Private invoice ledger for {profile.fullName} ({profile.customerId}).
                </p>
              </div>

              {purchases.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#1F1419]/10 p-10 text-center space-y-2">
                  <Receipt className="w-8 h-8 text-[#C2185B] mx-auto" />
                  <p className="text-sm font-semibold text-[#1F1419]">No store purchases recorded yet</p>
                  <p className="text-xs text-[#7A626D]">
                    Share your mobile number or Customer ID at the billing desk during your next visit.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {purchases.map((p) => (
                    <div
                      key={p.id}
                      className="bg-white rounded-2xl border border-[#1F1419]/10 p-5 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-mono font-bold text-[#C2185B] tabular-nums">
                            {p.invoiceNumber || p.id}
                          </p>
                          <p className="font-semibold text-sm text-[#1F1419] mt-0.5">{p.itemsSummary}</p>
                        </div>
                        <p className="text-xs text-[#7A626D] tabular-nums">{formatDate(p.createdAt)}</p>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-[#1F1419]/10 text-xs tabular-nums">
                        <div>
                          <p className="text-[#7A626D]">Purchase Amount</p>
                          <p className="font-semibold text-[#1F1419] mt-0.5">
                            ₹{p.purchaseAmount ?? p.amount + p.discountApplied}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#7A626D]">Discount Applied</p>
                          <p className="font-semibold text-[#15803D] mt-0.5">-₹{p.discountApplied}</p>
                        </div>
                        <div>
                          <p className="text-[#7A626D]">Final Amount</p>
                          <p className="font-bold text-[#1F1419] mt-0.5">₹{p.amount}</p>
                        </div>
                        <div>
                          <p className="text-[#7A626D]">Coupon Used</p>
                          <p className="font-mono font-semibold text-[#1F1419] mt-0.5">
                            {p.couponCode || 'None'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#7A626D]">Rewards Earned</p>
                          <p className="font-semibold text-[#C2185B] mt-0.5">
                            {p.rewardsEarned || 'Loyalty Visit'}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 6. NOTIFICATIONS */}
          {tab === 'notifications' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#1F1419]">
                    Notification Center ({unreadNotifications})
                  </h1>
                  <p className="text-sm text-[#5C4650]">
                    Coupon updates, scratch card alerts, expiring rewards, and purchase receipts.
                  </p>
                </div>
                {unreadNotifications > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleMarkRead('ALL')}
                    className="min-h-[38px] px-3.5 rounded-lg border border-[#1F1419]/15 bg-white text-xs font-semibold text-[#1F1419] hover:border-[#C2185B] cursor-pointer"
                  >
                    Mark All Read
                  </button>
                )}
              </div>

              {notifications.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#1F1419]/10 p-10 text-center text-sm text-[#7A626D]">
                  No notifications right now.
                </div>
              ) : (
                <div className="space-y-3">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-2xl border p-4 flex items-start justify-between gap-4 ${
                        n.isRead
                          ? 'bg-white border-[#1F1419]/10'
                          : 'bg-[#FFFDF8] border-[#C2185B]/30'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-[#1F1419]">{n.title}</p>
                          {!n.isRead && (
                            <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-[#C2185B] text-white">
                              New
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5C4650]">{n.message}</p>
                        <p className="text-[11px] text-[#7A626D] tabular-nums">{formatDate(n.createdAt)}</p>
                      </div>
                      {!n.isRead && !n.id.startsWith('EXP-') && (
                        <button
                          type="button"
                          onClick={() => void handleMarkRead(n.id)}
                          className="min-h-[34px] px-3 rounded-lg border border-[#1F1419]/15 text-xs font-medium text-[#5C4650] hover:text-[#1F1419] shrink-0 cursor-pointer"
                        >
                          Mark Read
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 7. MY PROFILE */}
          {tab === 'profile' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h1 className="font-display text-2xl font-bold text-[#1F1419]">My Profile</h1>
                  <p className="text-sm text-[#5C4650]">
                    Your digital Member ID card, verified WhatsApp number, and account settings.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="md:hidden min-h-[38px] px-3 rounded-lg border border-[#DC2626]/30 text-xs font-semibold text-[#DC2626] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>

              {/* Digital Customer ID Card with Scannable QR & Download */}
              <div className="rounded-2xl border border-[#F0D78C] bg-gradient-to-br from-[#FFF9E6] via-white to-[#FCE4EC]/70 p-5 md:p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                  <div className="space-y-3 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <BrandLogo size="xs" alt={storeSettings.shopName} />
                        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C2185B] truncate">
                          {storeSettings.shopName} · Digital Member ID Card
                        </p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-md border border-[#C2185B]/30 bg-white text-[11px] font-bold text-[#C2185B] shrink-0">
                        {profile.membershipLevel} Tier
                      </span>
                    </div>
                    <h2 className="font-display text-2xl font-bold text-[#1F1419]">{profile.fullName}</h2>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
                      <div className="rounded-xl bg-white/90 border border-[#1F1419]/10 p-3">
                        <p className="text-[10px] uppercase tracking-wider text-[#7A626D]">Unique Customer ID</p>
                        <p className="font-mono text-sm font-bold text-[#C2185B] mt-0.5 tabular-nums">
                          {profile.customerId}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white/90 border border-[#1F1419]/10 p-3">
                        <p className="text-[10px] uppercase tracking-wider text-[#7A626D]">WhatsApp Number</p>
                        <p className="font-semibold text-sm text-[#1F1419] mt-0.5 tabular-nums">
                          +91 {profile.whatsappNumber}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white/90 border border-[#1F1419]/10 p-3">
                        <p className="text-[10px] uppercase tracking-wider text-[#7A626D]">Registration Date</p>
                        <p className="font-semibold text-sm text-[#1F1419] mt-0.5 tabular-nums">
                          {formatDate(profile.createdAt)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => handleCopyCode(profile.customerId)}
                        className="min-h-[42px] px-4 rounded-xl bg-white border border-[#1F1419]/15 hover:border-[#C2185B] text-xs font-semibold text-[#1F1419] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedCode === profile.customerId ? (
                          <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedCode === profile.customerId ? 'Copied ID' : 'Copy Customer ID'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDownloadMemberCard()}
                        className="min-h-[42px] px-4 rounded-xl bg-[#C2185B] hover:bg-[#A01149] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download Customer Card</span>
                      </button>
                    </div>
                  </div>

                  {memberQrUrl && (
                    <div className="shrink-0 bg-white rounded-2xl border border-[#1F1419]/10 p-3 flex flex-col items-center justify-center self-start md:self-center">
                      <img
                        src={memberQrUrl}
                        alt={`Member QR Code for ${profile.customerId}`}
                        className="w-28 h-28 object-contain"
                      />
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7A626D] mt-1.5">
                        Counter Scan QR
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <form
                  onSubmit={handleSaveProfile}
                  className="bg-white rounded-2xl border border-[#1F1419]/10 p-6 space-y-4"
                >
                  <h2 className="font-display text-lg font-bold text-[#1F1419]">Member Information</h2>

                  <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 p-3.5">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#7A626D]">
                        Customer ID (Read-Only)
                      </p>
                      <p className="font-mono text-sm font-bold text-[#1F1419] mt-0.5 tabular-nums">
                        {profile.customerId}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-[#7A626D]">Membership Status</p>
                      <p className="text-sm font-bold text-[#C2185B] mt-0.5">
                        {profile.membershipLevel} · Active
                      </p>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="prof-name" className="block text-sm font-medium text-[#1F1419] mb-1">
                      Full Name
                    </label>
                    <input
                      id="prof-name"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1F1419]/15 text-sm text-[#1F1419]"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-wa" className="block text-sm font-medium text-[#1F1419] mb-1">
                      WhatsApp Mobile Number (10 Digits)
                    </label>
                    <input
                      id="prof-wa"
                      type="tel"
                      required
                      maxLength={10}
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1F1419]/15 text-sm tabular-nums text-[#1F1419]"
                    />
                    <p className="text-[11px] text-[#7A626D] mt-1">
                      {profile.whatsappVerified
                        ? 'WhatsApp number verified for store coupons & purchase receipts.'
                        : 'Enter your active 10-digit WhatsApp number to verify it.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="prof-city" className="block text-sm font-medium text-[#1F1419] mb-1">
                        City / Area
                      </label>
                      <input
                        id="prof-city"
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1F1419]/15 text-sm text-[#1F1419]"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-bday" className="block text-sm font-medium text-[#1F1419] mb-1">
                        Birthday (DD/MM)
                      </label>
                      <input
                        id="prof-bday"
                        type="text"
                        value={birthday}
                        onChange={(e) => setBirthday(e.target.value)}
                        placeholder="15/08"
                        className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1F1419]/15 text-sm text-[#1F1419]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="w-full min-h-[44px] rounded-xl bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] disabled:opacity-60 cursor-pointer"
                  >
                    {savingProfile ? 'Saving Changes...' : 'Save Profile Changes'}
                  </button>
                </form>

                <form
                  onSubmit={handleChangePassword}
                  className="bg-white rounded-2xl border border-[#1F1419]/10 p-6 space-y-4 h-fit"
                >
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#C2185B]" />
                    <h2 className="font-display text-lg font-bold text-[#1F1419]">Change Password</h2>
                  </div>

                  <div>
                    <label htmlFor="cur-pass" className="block text-sm font-medium text-[#1F1419] mb-1">
                      Current Password
                    </label>
                    <input
                      id="cur-pass"
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1F1419]/15 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="new-pass" className="block text-sm font-medium text-[#1F1419] mb-1">
                      New Password * (min. 6 chars)
                    </label>
                    <input
                      id="new-pass"
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New password"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1F1419]/15 text-sm"
                    />
                  </div>

                  <div>
                    <label htmlFor="conf-pass" className="block text-sm font-medium text-[#1F1419] mb-1">
                      Confirm New Password *
                    </label>
                    <input
                      id="conf-pass"
                      type="password"
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm password"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1F1419]/15 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingPassword}
                    className="w-full min-h-[44px] rounded-xl border border-[#1F1419]/20 bg-[#FDF9FA] hover:border-[#C2185B] text-[#1F1419] text-sm font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    {savingPassword ? 'Updating...' : 'Update Password'}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* 8. CUSTOMER SUPPORT */}
          {tab === 'support' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#1F1419]">Customer Support</h1>
                <p className="text-sm text-[#5C4650]">
                  Connect directly with {storeSettings.shopName} store assistance or browse FAQs.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-2xl border border-[#1F1419]/10 p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <MessageCircle className="w-6 h-6 text-[#15803D] shrink-0" />
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#1F1419]">WhatsApp Store Desk</h2>
                      <p className="text-xs text-[#5C4650] mt-1">
                        Ask about new ethnic arrivals, coupon eligibility, or bridal appointments.
                      </p>
                    </div>
                  </div>
                  <a
                    href={whatsappSupportHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[44px] rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp Support</span>
                  </a>
                </div>

                <div className="bg-white rounded-2xl border border-[#1F1419]/10 p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-6 h-6 text-[#C2185B] shrink-0" />
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#1F1419]">Contact Store</h2>
                      <p className="text-xs text-[#5C4650] mt-1">{storeSettings.storeAddress}</p>
                    </div>
                  </div>
                  <a
                    href={whatsappClean ? `tel:+${whatsappClean}` : '#'}
                    className="w-full min-h-[44px] rounded-xl border border-[#C2185B] text-[#C2185B] hover:bg-[#FCE4EC]/50 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Phone className="w-4 h-4" />
                    <span>Contact Store (+{whatsappClean})</span>
                  </a>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#1F1419]/10 p-6 space-y-3">
                <h2 className="font-display text-lg font-bold text-[#1F1419]">Frequently Asked Questions</h2>
                <div className="divide-y divide-[#1F1419]/10">
                  {FAQS.map((faq, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <div key={faq.q} className="py-3">
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                          className="w-full flex items-center justify-between gap-3 text-left text-sm font-semibold text-[#1F1419] py-1 cursor-pointer"
                        >
                          <span>{faq.q}</span>
                          {isOpen ? (
                            <ChevronUp className="w-4 h-4 text-[#C2185B] shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[#7A626D] shrink-0" />
                          )}
                        </button>
                        {isOpen && <p className="text-xs text-[#5C4650] mt-2 leading-relaxed">{faq.a}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Required 5-Item Mobile Bottom Navigation for Customer Portal */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-white/95 backdrop-blur-md border-t border-[#1F1419]/10 grid grid-cols-5"
        aria-label="Customer Portal Mobile Navigation"
      >
        <NavLink
          to={ROUTES.ACCOUNT}
          end
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              isActive ? 'text-[#C2185B]' : 'text-[#7A626D]'
            }`
          }
        >
          <Home className="w-4 h-4" />
          <span>Home</span>
        </NavLink>
        <NavLink
          to={ROUTES.ACCOUNT_COUPONS}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              isActive ? 'text-[#C2185B]' : 'text-[#7A626D]'
            }`
          }
        >
          <Ticket className="w-4 h-4" />
          <span className="leading-tight text-center">My Coupons</span>
        </NavLink>
        <NavLink
          to={ROUTES.ACCOUNT_SCRATCH_CARDS}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              isActive ? 'text-[#C2185B]' : 'text-[#7A626D]'
            }`
          }
        >
          <Gift className="w-4 h-4" />
          <span className="leading-tight text-center">Scratch Cards</span>
        </NavLink>
        <NavLink
          to={ROUTES.ACCOUNT_REWARDS}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              isActive ? 'text-[#C2185B]' : 'text-[#7A626D]'
            }`
          }
        >
          <Tag className="w-4 h-4" />
          <span>Rewards</span>
        </NavLink>
        <NavLink
          to={ROUTES.ACCOUNT_PROFILE}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              isActive ? 'text-[#C2185B]' : 'text-[#7A626D]'
            }`
          }
        >
          <User className="w-4 h-4" />
          <span>Profile</span>
        </NavLink>
      </nav>

      {/* View Coupon Details Modal */}
      {viewingCoupon && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1419]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Coupon Voucher Details"
        >
          <div className="bg-white w-full max-w-md rounded-2xl border border-[#F0D78C] shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#1F1419]/10 bg-[#FFF9E6]/60 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#C2185B]">
                  {storeSettings.shopName} Voucher
                </p>
                <h3 className="font-display text-lg font-bold text-[#1F1419]">
                  {viewingCoupon.title || viewingCoupon.rewardTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingCoupon(null)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5C4650] hover:bg-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="rounded-2xl border-2 border-dashed border-[#C2185B]/35 bg-[#FCE4EC]/25 p-5 text-center space-y-1">
                <p className="text-3xl font-display font-bold text-[#C2185B]">{viewingCoupon.shortLabel}</p>
                <p className="font-mono text-lg font-bold text-[#1F1419] tracking-wider tabular-nums pt-1">
                  {viewingCoupon.code}
                </p>
                <span
                  className={`inline-block px-2.5 py-0.5 text-[11px] font-bold rounded-md border mt-1 ${couponBadgeClass(
                    viewingCoupon.status
                  )}`}
                >
                  {viewingCoupon.status || (viewingCoupon.redeemed ? 'Used' : 'Active')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs tabular-nums bg-[#FDF9FA] rounded-xl p-3.5 border border-[#1F1419]/10">
                <div>
                  <span className="text-[#7A626D]">Minimum Purchase</span>
                  <p className="font-semibold text-[#1F1419] mt-0.5">₹{viewingCoupon.minSpend}</p>
                </div>
                <div>
                  <span className="text-[#7A626D]">Maximum Discount</span>
                  <p className="font-semibold text-[#1F1419] mt-0.5">
                    ₹{viewingCoupon.maximumDiscount ?? viewingCoupon.minSpend}
                  </p>
                </div>
                <div>
                  <span className="text-[#7A626D]">Issue Date</span>
                  <p className="font-semibold text-[#1F1419] mt-0.5">{viewingCoupon.issuedAt}</p>
                </div>
                <div>
                  <span className="text-[#7A626D]">Expiry Date</span>
                  <p className="font-semibold text-[#1F1419] mt-0.5">{viewingCoupon.expiryDate}</p>
                </div>
              </div>

              <div className="text-xs text-[#5C4650] space-y-1">
                <p className="font-semibold text-[#1F1419]">Terms &amp; Conditions</p>
                <p>
                  {viewingCoupon.terms ||
                    `Valid at ${storeSettings.shopName} offline store on purchases above ₹${viewingCoupon.minSpend}. Single use per invoice.`}
                </p>
              </div>

              <button
                type="button"
                onClick={() => handleCopyCode(viewingCoupon.code)}
                className="w-full min-h-[44px] rounded-xl bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>Copy Coupon Code</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Server-Verified Scratch Card Modal */}
      {activeScratchCard && (
        <ScratchCardModal
          card={activeScratchCard}
          shopName={storeSettings.shopName}
          initialView={activeScratchModalView}
          onScratchReveal={handleScratchReveal}
          onClose={() => setActiveScratchCard(null)}
        />
      )}
    </div>
  );
}
