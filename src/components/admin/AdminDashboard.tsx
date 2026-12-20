import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Ban,
  Camera,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  KeyRound,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  TicketCheck,
  X,
} from 'lucide-react';
import { api, setAuthToken } from '../../api.ts';
import type {
  AdminDashboardData,
  CampaignCategory,
  Coupon,
  Customer,
  CustomerSegment,
  FooterStyle,
  RewardId,
  ScratchCardStatus,
  ScratchRedemption,
  ScratchVerifyResult,
  StaffRole,
  StoreSettings,
} from '../../types.ts';
import { BrandLogo } from '../BrandLogo.tsx';
import { ScratchCardQrBadge } from '../ScratchCardQrBadge.tsx';
import { QrCounterStudio } from './QrCounterStudio.tsx';
import { WhatsAppStudio } from './WhatsAppStudio.tsx';

interface AdminDashboardProps {
  actor: string;
  role: StaffRole;
  onLogout: () => void;
  onOpenScratchCard: (code: string) => void;
  onOpenScanner?: () => void;
}

type AdminTab = 'verify' | 'crm' | 'coupons' | 'purchases' | 'campaigns' | 'whatsapp' | 'qr' | 'settings';

const REWARD_OPTIONS: { id: RewardId; label: string }[] = [
  { id: 'off50', label: '₹50 OFF on shopping above ₹499' },
  { id: 'off100', label: '₹100 OFF on shopping above ₹999' },
  { id: 'off150', label: '₹150 OFF on shopping above ₹1499' },
  { id: 'pct5', label: '5% OFF on shopping above ₹799 (Max ₹200)' },
  { id: 'pct10', label: '10% OFF on shopping above ₹1499 (Max ₹350)' },
  { id: 'special_gift', label: 'Special Gift on shopping above ₹999' },
  { id: 'next_coupon', label: 'Next Purchase Discount Coupon (Min ₹799)' },
];

function todayPlus(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function AdminDashboard({ actor, role, onLogout, onOpenScratchCard, onOpenScanner }: AdminDashboardProps) {
  const isCashier = role === 'cashier';
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [staffRedemptions, setStaffRedemptions] = useState<ScratchRedemption[]>([]);
  const [staffSettings, setStaffSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<AdminTab>(isCashier ? 'verify' : 'crm');
  const [toast, setToast] = useState<string | null>(null);

  // Verify Scratch Card Desk (Admin & Cashier)
  const [scVerifyCode, setScVerifyCode] = useState('');
  const [scVerifyResult, setScVerifyResult] = useState<ScratchVerifyResult | null>(null);
  const [scVerifyLoading, setScVerifyLoading] = useState(false);
  const [scRedeemNotes, setScRedeemNotes] = useState('');
  const [scRedeeming, setScRedeeming] = useState(false);
  const [scConfirmOpen, setScConfirmOpen] = useState(false);
  const [redemptionSearch, setRedemptionSearch] = useState('');
  const [reportPeriod, setReportPeriod] = useState<'ALL' | 'DAILY' | 'MONTHLY'>('ALL');
  const [reportSearch, setReportSearch] = useState('');

  // CRM Search & Customer Inspector Modal
  const [crmQuery, setCrmQuery] = useState('');
  const [inspectCustomerId, setInspectCustomerId] = useState<string | null>(null);
  const [inspectorCouponReward, setInspectorCouponReward] = useState<RewardId>('off100');
  const [inspectorScratchReward, setInspectorScratchReward] = useState<RewardId | 'random'>('random');
  const [togglingBlock, setTogglingBlock] = useState(false);

  // Verify & Redeem Coupon State
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyResult, setVerifyResult] = useState<{
    status: 'valid' | 'redeemed' | 'expired' | 'not_found';
    coupon: Coupon | null;
    message: string;
  } | null>(null);
  const [redeemStaff, setRedeemStaff] = useState(actor);
  const [redeemBill, setRedeemBill] = useState('');

  // Issue Coupon State
  const [issueName, setIssueName] = useState('');
  const [issuePhone, setIssuePhone] = useState('');
  const [issueReward, setIssueReward] = useState<RewardId>('off100');
  const [issueExpiry, setIssueExpiry] = useState(todayPlus(14));
  const [newlyIssued, setNewlyIssued] = useState<Coupon | null>(null);

  // Assign Scratch Card State (Individual or Group)
  const [scAssignMode, setScAssignMode] = useState<'single' | 'group'>('single');
  const [scCustomerId, setScCustomerId] = useState('');
  const [scTargetSegment, setScTargetSegment] = useState<'ALL' | CustomerSegment>('ALL');
  const [scReward, setScReward] = useState<RewardId | 'random'>('random');
  const [scExpiry, setScExpiry] = useState(todayPlus(14));
  const [scSearch, setScSearch] = useState('');
  const [scStatusFilter, setScStatusFilter] = useState<'ALL' | ScratchCardStatus>('ALL');

  // Edit Coupon Modal
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [editExpiry, setEditExpiry] = useState('');
  const [editName, setEditName] = useState('');
  const [editReward, setEditReward] = useState<RewardId>('off100');

  // Purchase Entry State
  const [purPhone, setPurPhone] = useState('');
  const [purName, setPurName] = useState('');
  const [purInvoice, setPurInvoice] = useState('');
  const [purAmount, setPurAmount] = useState('');
  const [purItems, setPurItems] = useState('');
  const [purCoupon, setPurCoupon] = useState('');
  const [purRewards, setPurRewards] = useState('');
  const [purStaff, setPurStaff] = useState(actor);

  // Campaign State
  const [cmpName, setCmpName] = useState('');
  const [cmpCategory, setCmpCategory] = useState<CampaignCategory>('Festival');
  const [cmpDescription, setCmpDescription] = useState('');
  const [cmpTargetSegment, setCmpTargetSegment] = useState<'ALL' | CustomerSegment>('ALL');
  const [cmpAllowDuplicate, setCmpAllowDuplicate] = useState(false);
  const [cmpChannel, setCmpChannel] = useState<'WhatsApp' | 'QR Counter' | 'In-Store'>('WhatsApp');
  const [cmpReward, setCmpReward] = useState<RewardId>('off100');
  const [cmpDays, setCmpDays] = useState('14');

  // Settings State
  const [shopName, setShopName] = useState('');
  const [shopTagline, setShopTagline] = useState('');
  const [whatsappNum, setWhatsappNum] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [businessEmail, setBusinessEmail] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [openingHours, setOpeningHours] = useState('');
  const [footerLogoUrl, setFooterLogoUrl] = useState('');
  const [footerDescription, setFooterDescription] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [footerStyle, setFooterStyle] = useState<FooterStyle>('wine');
  const [footerPromoText, setFooterPromoText] = useState('');
  const [defaultExpDays, setDefaultExpDays] = useState('14');
  const [syncingGas, setSyncingGas] = useState(false);
  const [cashierPwd, setCashierPwd] = useState('');
  const [savingCashierPwd, setSavingCashierPwd] = useState(false);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    if (isCashier) {
      setTab('verify');
    }
  }, [isCashier]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      if (isCashier) {
        const res = await api.getStaffRedemptions();
        setStaffRedemptions(res.redemptions);
        setStaffSettings(res.settings);
      } else {
        const res = await api.getAdminDashboard();
        setData(res);
        setStaffRedemptions(res.redemptions || []);
        setStaffSettings(res.settings);
        setShopName(res.settings.shopName);
        setShopTagline(res.settings.shopTagline);
        setWhatsappNum(res.settings.whatsappShopNumber);
        setContactNumber(res.settings.contactNumber || '');
        setBusinessEmail(res.settings.businessEmail || '');
        setStoreAddress(res.settings.storeAddress);
        setOpeningHours(res.settings.openingHours || '');
        setFooterLogoUrl(res.settings.footerLogoUrl || '');
        setFooterDescription(res.settings.footerDescription || '');
        setFacebookUrl(res.settings.facebookUrl || '');
        setInstagramUrl(res.settings.instagramUrl || '');
        setYoutubeUrl(res.settings.youtubeUrl || '');
        setFooterStyle(res.settings.footerStyle || 'wine');
        setFooterPromoText(res.settings.footerPromoText || '');
        setDefaultExpDays(String(res.settings.defaultExpiryDays));
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [isCashier, notify]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const filteredCustomers = useMemo(() => {
    if (!data) return [];
    const q = crmQuery.trim().toLowerCase();
    if (!q) return data.customers;
    return data.customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.id.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
    );
  }, [data, crmQuery]);

  const filteredScratchCards = useMemo(() => {
    if (!data) return [];
    const q = scSearch.trim().toLowerCase();
    return (data.scratchCards || []).filter((sc) => {
      if (scStatusFilter !== 'ALL' && sc.status !== scStatusFilter) return false;
      if (!q) return true;
      return (
        sc.scratchCardCode.toLowerCase().includes(q) ||
        sc.customerId.toLowerCase().includes(q) ||
        (sc.customerName || '').toLowerCase().includes(q) ||
        (sc.redemptionTransactionId || '').toLowerCase().includes(q)
      );
    });
  }, [data, scSearch, scStatusFilter]);

  const filteredRedemptions = useMemo(() => {
    const q = redemptionSearch.trim().toLowerCase();
    if (!q) return staffRedemptions;
    return staffRedemptions.filter(
      (r) =>
        r.transactionId.toLowerCase().includes(q) ||
        r.scratchCardCode.toLowerCase().includes(q) ||
        r.customerId.toLowerCase().includes(q) ||
        (r.customerName || '').toLowerCase().includes(q)
    );
  }, [staffRedemptions, redemptionSearch]);

  const inspectedCustomer: Customer | null = useMemo(() => {
    if (!data || !inspectCustomerId) return null;
    return data.customers.find((c) => c.id === inspectCustomerId) || null;
  }, [data, inspectCustomerId]);

  const redemptionReport = useMemo(() => {
    const cards = data?.scratchCards || [];
    const cardByCode = new Map(cards.map((c) => [c.scratchCardCode, c]));
    const istDateFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });
    const todayIst = istDateFmt.format(new Date());
    const monthIst = todayIst.slice(0, 7);

    const cardValueInr = (card: { rewardId: RewardId; maxDiscount?: number } | undefined, rewardValue?: string): number => {
      if (card) {
        if (card.rewardId === 'off50') return 50;
        if (card.rewardId === 'off100') return 100;
        if (card.rewardId === 'off150') return 150;
        if (card.maxDiscount && card.maxDiscount > 0) return card.maxDiscount;
      }
      const m = (rewardValue || '').match(/₹\s?(\d+)/);
      return m ? Number(m[1]) : 100;
    };

    const inPeriod = (iso: string | null | undefined) => {
      if (reportPeriod === 'ALL') return true;
      if (!iso) return false;
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return false;
      const ist = istDateFmt.format(d);
      return reportPeriod === 'DAILY' ? ist === todayIst : ist.startsWith(monthIst);
    };

    const q = reportSearch.trim().toLowerCase();
    const filteredCards = cards.filter((c) => inPeriod(c.issuedAt));
    const filteredRedemptionsList = (data?.redemptions || []).filter((r) => {
      if (!inPeriod(r.redeemedAt)) return false;
      if (!q) return true;
      return (
        r.customerId.toLowerCase().includes(q) ||
        r.scratchCardCode.toLowerCase().includes(q) ||
        r.transactionId.toLowerCase().includes(q) ||
        (r.customerName || '').toLowerCase().includes(q) ||
        r.redeemedByAdminId.toLowerCase().includes(q)
      );
    });

    let totalDiscountValue = 0;
    const byCashier = new Map<string, { actor: string; count: number; totalDiscount: number }>();
    for (const r of filteredRedemptionsList) {
      const matched = cardByCode.get(r.scratchCardCode);
      const val = cardValueInr(matched, r.rewardValue);
      totalDiscountValue += val;
      const existing = byCashier.get(r.redeemedByAdminId) || {
        actor: r.redeemedByAdminId,
        count: 0,
        totalDiscount: 0,
      };
      existing.count += 1;
      existing.totalDiscount += val;
      byCashier.set(r.redeemedByAdminId, existing);
    }

    return {
      totalGenerated: filteredCards.length,
      totalScratched: filteredCards.filter((c) => c.status === 'Scratched' || c.status === 'Redeemed').length,
      totalRedeemed: filteredRedemptionsList.length,
      totalExpired: filteredCards.filter((c) => c.status === 'Expired').length,
      totalDiscountValue,
      cashierBreakdown: Array.from(byCashier.values()).sort((a, b) => b.count - a.count),
      redemptions: filteredRedemptionsList,
    };
  }, [data, reportPeriod, reportSearch]);

  async function handleLogout() {
    try {
      await api.logoutAdmin();
    } catch {
      // ignore network error on logout
    }
    setAuthToken(null);
    onLogout();
  }

  function exportCustomersCsv() {
    if (!data) return;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['ID', 'Name', 'Phone', 'City', 'Category', 'Segment', 'WhatsAppOptIn', 'Visits', 'TotalSpent'];
    const rows = data.customers.map((c) =>
      [c.id, c.name, c.phone, c.city, c.favoriteCategory, c.segment, c.whatsappOptIn, c.visitCount, c.totalSpent]
        .map(esc)
        .join(',')
    );
    const blob = new Blob([[headers.map(esc).join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pari-customers-${todayPlus(0)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Customer CRM CSV exported.');
  }

  function exportRedemptionsCsv() {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Transaction ID',
      'Scratch Card ID',
      'Customer ID',
      'Customer Name',
      'Reward',
      'Redeemed By',
      'Redeemed At',
      'Notes',
    ];
    const rows = staffRedemptions.map((r) =>
      [
        r.transactionId,
        r.scratchCardCode,
        r.customerId,
        r.customerName || '',
        r.rewardValue,
        r.redeemedByAdminId,
        r.redeemedAt,
        r.notes || '',
      ]
        .map(esc)
        .join(',')
    );
    const blob = new Blob([[headers.map(esc).join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pari-redemptions-${todayPlus(0)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Redemption report CSV exported.');
  }

  async function runVerifyScratchCode(codeToCheck: string) {
    const raw = codeToCheck.trim();
    if (!raw) return;
    const urlMatch = raw.match(/\/verify-card\/([^/?#]+)/i);
    const extracted = urlMatch?.[1] ? decodeURIComponent(urlMatch[1]) : raw;
    const clean = /^parisc?-/i.test(extracted) ? extracted.toUpperCase() : extracted;

    setScVerifyLoading(true);
    try {
      const res = await api.verifyScratchCard(clean);
      setScVerifyResult(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to check scratch card.');
    } finally {
      setScVerifyLoading(false);
    }
  }

  async function handleVerifyScratchCard(e: FormEvent) {
    e.preventDefault();
    await runVerifyScratchCode(scVerifyCode);
  }

  async function executeConfirmedScratchRedeem() {
    const targetTokenOrCode = scVerifyResult?.card?.qrToken || scVerifyResult?.card?.scratchCardCode || scVerifyCode;
    if (!targetTokenOrCode) return;
    setScRedeeming(true);
    try {
      const res = await api.redeemScratchCard({
        code: targetTokenOrCode,
        token: scVerifyResult?.card?.qrToken,
        notes: scRedeemNotes.trim() || undefined,
      });
      setScVerifyResult(res);
      setScConfirmOpen(false);
      setScRedeemNotes('');
      notify(
        res.status === 'REDEEMED'
          ? `Redeemed! Transaction ID: ${res.redemption?.transactionId || ''}`
          : res.message
      );
      await loadDashboard();
    } catch (err) {
      setScConfirmOpen(false);
      notify(err instanceof Error ? err.message : 'Scratch card redemption failed.');
    } finally {
      setScRedeeming(false);
    }
  }

  function handleConfirmScratchRedeem(e: FormEvent) {
    e.preventDefault();
    if (!scVerifyResult?.card && !scVerifyCode) return;
    setScConfirmOpen(true);
  }

  async function handleCheckCoupon(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await api.verifyOrRedeemCoupon({
        code: verifyCode,
        staffName: redeemStaff || actor,
        confirmRedeem: false,
      });
      setVerifyResult(res);
      if (res.coupon) {
        setRedeemBill(String(res.coupon.minSpend));
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Verification error.');
    }
  }

  async function handleConfirmRedeem(e: FormEvent) {
    e.preventDefault();
    if (!verifyResult?.coupon) return;
    try {
      const res = await api.verifyOrRedeemCoupon({
        code: verifyResult.coupon.code,
        staffName: redeemStaff || actor,
        billAmount: Number(redeemBill),
        confirmRedeem: true,
      });
      setVerifyResult(res);
      notify(res.message);
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Redemption failed.');
    }
  }

  async function handleIssueCoupon(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await api.issueCoupon({
        customerName: issueName || 'Store Guest',
        customerPhone: issuePhone || undefined,
        rewardId: issueReward,
        expiryDate: issueExpiry,
      });
      setNewlyIssued(res.coupon);
      setIssueName('');
      setIssuePhone('');
      notify(`Issued card ${res.coupon.code}`);
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to issue card.');
    }
  }

  async function handleSaveCouponEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingCoupon) return;
    try {
      await api.updateCoupon(editingCoupon.code, {
        expiryDate: editExpiry,
        customerName: editName,
        rewardId: editingCoupon.scratched || editingCoupon.redeemed ? undefined : editReward,
      });
      setEditingCoupon(null);
      notify('Coupon updated.');
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.');
    }
  }

  async function handleAssignScratchCard(e: FormEvent) {
    e.preventDefault();
    try {
      if (scAssignMode === 'group') {
        const res = await api.bulkIssueScratchCards({
          targetSegment: scTargetSegment,
          rewardId: scReward,
          expiryDate: scExpiry,
        });
        notify(`Issued ${res.issued.length} scratch cards to ${scTargetSegment} customers.`);
      } else {
        const targetId = scCustomerId || data?.customers[0]?.id;
        if (!targetId) return;
        const res = await api.issueScratchCard({
          customerId: targetId,
          rewardId: scReward,
          expiryDate: scExpiry,
        });
        notify(`Assigned scratch card ${res.scratchCard.scratchCardCode} (${res.scratchCard.rewardValue})`);
      }
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to assign scratch card.');
    }
  }

  async function handleToggleCustomerBlock(customer: Customer) {
    setTogglingBlock(true);
    try {
      const res = await api.setCustomerBlocked(customer.id, !customer.isBlocked);
      notify(`${res.customer.name} marked ${res.customer.isBlocked ? 'Blocked' : 'Active'}.`);
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update customer status.');
    } finally {
      setTogglingBlock(false);
    }
  }

  async function handleInspectorIssueCoupon(customer: Customer) {
    try {
      const res = await api.issueCoupon({
        customerId: customer.id,
        customerName: customer.name,
        customerPhone: customer.phone,
        rewardId: inspectorCouponReward,
        expiryDate: todayPlus(14),
      });
      notify(`Coupon ${res.coupon.code} assigned to ${customer.name}`);
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to issue coupon.');
    }
  }

  async function handleInspectorIssueScratch(customer: Customer) {
    try {
      const res = await api.issueScratchCard({
        customerId: customer.id,
        rewardId: inspectorScratchReward,
        expiryDate: todayPlus(14),
      });
      notify(`Scratch card ${res.scratchCard.scratchCardCode} assigned to ${customer.name}`);
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to issue scratch card.');
    }
  }

  async function handleRecordPurchase(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await api.recordPurchase({
        customerPhone: purPhone,
        customerName: purName || undefined,
        invoiceNumber: purInvoice.trim() || undefined,
        amount: Number(purAmount),
        itemsSummary: purItems || 'Store Purchase',
        couponCode: purCoupon.trim() || undefined,
        rewardsEarned: purRewards.trim() || undefined,
        staffName: purStaff || actor,
      });
      setPurPhone('');
      setPurName('');
      setPurInvoice('');
      setPurAmount('');
      setPurItems('');
      setPurCoupon('');
      setPurRewards('');
      notify(`Recorded sale ${res.purchase.invoiceNumber || res.purchase.id} (₹${res.purchase.amount})`);
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not record purchase.');
    }
  }

  async function handleCreateCampaign(e: FormEvent) {
    e.preventDefault();
    try {
      await api.createCampaign({
        name: cmpName,
        title: cmpName,
        description: cmpDescription.trim() || undefined,
        category: cmpCategory,
        channel: cmpChannel,
        defaultRewardId: cmpReward,
        expiryDays: Number(cmpDays) || 14,
        allowDuplicateClaim: cmpAllowDuplicate,
        targetSegment: cmpTargetSegment,
        notifyCustomers: true,
      });
      setCmpName('');
      setCmpDescription('');
      notify('Promotional campaign created and published to Customer Portal.');
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create campaign.');
    }
  }

  async function handleToggleCampaign(id: string) {
    try {
      await api.toggleCampaign(id);
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Toggle failed.');
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    try {
      await api.updateSettings({
        shopName,
        shopTagline,
        whatsappShopNumber: whatsappNum,
        contactNumber,
        businessEmail,
        storeAddress,
        openingHours,
        footerLogoUrl,
        footerDescription,
        facebookUrl,
        instagramUrl,
        youtubeUrl,
        footerStyle,
        footerPromoText,
        defaultExpiryDays: Number(defaultExpDays) || 14,
      });
      notify('Store, footer & contact settings saved.');
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Settings update failed.');
    }
  }

  async function handleSyncGas() {
    setSyncingGas(true);
    try {
      const res = await api.syncToGoogleSheets();
      notify(res.synced ? 'Synced CRM records to Google Sheets.' : res.message || 'GAS not configured.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSyncingGas(false);
    }
  }

  async function handleSaveCashierPassword(e: FormEvent) {
    e.preventDefault();
    setSavingCashierPwd(true);
    try {
      const res = await api.setCashierPassword(cashierPwd);
      setCashierPwd('');
      notify(res.message);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update Cashier password.');
    } finally {
      setSavingCashierPwd(false);
    }
  }

  if (loading || (!isCashier && !data)) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center text-sm text-[#5C4650]">
        Loading Pari Collection {isCashier ? 'Cashier Verification Desk' : 'Store CRM'}...
      </div>
    );
  }

  const activeShopName = data?.settings.shopName || staffSettings?.shopName || 'Pari Collection';
  const kpiCards = data
    ? [
        { label: 'Total Customers', value: String(data.kpis.totalCustomers) },
        { label: 'WhatsApp Opt-In', value: String(data.kpis.whatsappOptInCount) },
        { label: 'Repeat Customers', value: String(data.kpis.repeatCustomers) },
        { label: 'Total Revenue', value: `₹${data.kpis.totalRevenue.toLocaleString('en-IN')}` },
        { label: 'Avg. Order Value', value: `₹${data.kpis.avgOrderValue.toLocaleString('en-IN')}` },
        { label: 'Coupons Issued', value: String(data.kpis.couponsIssued) },
        { label: 'Cards Scratched', value: String(data.kpis.couponsScratched) },
        { label: 'Coupons Redeemed', value: String(data.kpis.couponsRedeemed) },
        { label: 'Redemption Rate', value: `${data.kpis.redemptionRate}%` },
      ]
    : [];

  const shareOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  const visibleTabs: ReadonlyArray<readonly [AdminTab, string]> = isCashier
    ? [['verify', 'Verify Scratch Card']]
    : [
        ['crm', 'Customer CRM'],
        ['verify', 'Verify Scratch Card'],
        ['coupons', 'Coupons & Scratch Cards'],
        ['purchases', 'Purchase Entry'],
        ['campaigns', 'Campaigns'],
        ['whatsapp', 'WhatsApp Studio'],
        ['qr', 'QR Counter Poster'],
        ['settings', 'Settings & Audit'],
      ];

  return (
    <section className="py-8 md:py-12 bg-[#FFFCFA] min-h-[80vh]">
      <div className="max-w-6xl mx-auto px-4 md:px-7">
        {/* Top Bar */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div className="flex items-center gap-3.5">
            <BrandLogo
              src={data?.settings.footerLogoUrl || staffSettings?.footerLogoUrl}
              size="md"
              alt={activeShopName}
            />
            <div>
              <p className="text-xs font-semibold text-[#C2185B] mb-1">
                {activeShopName} · Signed in as {actor} ({isCashier ? 'Cashier Counter' : 'Admin'})
              </p>
              <h1 className="font-display text-2xl md:text-3xl font-bold text-[#1F1419]">
                {isCashier ? 'Store Counter Verification Desk' : 'Store CRM & Scratch Campaign Desk'}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {onOpenScanner && (
              <button
                type="button"
                onClick={onOpenScanner}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#C2185B] text-white text-xs font-semibold hover:bg-[#A01149] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                Open QR Scanner
              </button>
            )}
            <button
              type="button"
              onClick={exportRedemptionsCsv}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#FFF3F7] border border-[#F3CDDB] text-xs font-semibold text-[#C2185B] hover:bg-[#FCE4EC] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Redemption CSV
            </button>
            {!isCashier && (
              <button
                type="button"
                onClick={exportCustomersCsv}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#FFF9E6] border border-[#F0D78C] text-xs font-semibold text-[#634400] hover:bg-[#FDF0C8] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CRM CSV
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[40px] px-4 py-2 rounded-lg border border-[#1F1419]/20 bg-white text-xs font-semibold text-[#1F1419] hover:border-[#C2185B] hover:text-[#C2185B] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Toast Notification */}
        {toast && (
          <div
            role="status"
            className="mb-5 px-4 py-3 rounded-xl bg-[#1F1419] text-white text-sm font-medium flex items-center justify-between"
          >
            <span>{toast}</span>
          </div>
        )}

        {/* 9 KPIs Grid (Admin only) */}
        {!isCashier && kpiCards.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-3 mb-6">
            {kpiCards.map((item) => (
              <div key={item.label} className="bg-white border border-[#1F1419]/10 rounded-xl p-3.5">
                <span className="block text-[11px] text-[#7A626D] mb-1 truncate">{item.label}</span>
                <strong className="text-lg font-bold text-[#1F1419] tabular-nums">{item.value}</strong>
              </div>
            ))}
          </div>
        )}

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 p-1.5 bg-[#FFF3F7] border border-[#F3CDDB] rounded-xl mb-6">
          {visibleTabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`min-h-[38px] px-3.5 py-1.5 text-xs md:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                tab === id ? 'bg-white text-[#C2185B] shadow-xs' : 'text-[#5C4650] hover:text-[#1F1419]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* VERIFY SCRATCH CARD DESK (ADMIN & CASHIER) */}
        {tab === 'verify' && (
          <div className="space-y-6">
            <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#1F1419] flex items-center gap-2">
                    <TicketCheck className="w-5 h-5 text-[#C2185B]" />
                    <span>Verify Scratch Card</span>
                  </h2>
                  <p className="text-sm text-[#5C4650]">
                    Checking a scratch card is read-only. Only clicking Confirm Redemption marks the card as REDEEMED.
                  </p>
                </div>
                {onOpenScanner && (
                  <button
                    type="button"
                    onClick={onOpenScanner}
                    className="min-h-[42px] px-4 rounded-xl bg-[#1F1419] text-white text-xs font-semibold hover:bg-[#3A2830] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Launch Camera QR Scanner</span>
                  </button>
                )}
              </div>

              <form onSubmit={handleVerifyScratchCard} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={scVerifyCode}
                  onChange={(e) => setScVerifyCode(e.target.value)}
                  placeholder="Enter Scratch Card ID (PARISC-202612-000001) or QR token / verify URL"
                  required
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl border border-[#1F1419]/20 font-mono text-sm"
                />
                <button
                  type="submit"
                  disabled={scVerifyLoading}
                  className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] disabled:opacity-60 cursor-pointer"
                >
                  {scVerifyLoading ? 'Checking...' : 'Check Scratch Card'}
                </button>
              </form>

              {scVerifyResult && (
                <div
                  className={`p-5 rounded-2xl border space-y-4 ${
                    scVerifyResult.status === 'VALID' || scVerifyResult.status === 'REDEEMED'
                      ? 'bg-[#EEFAF3] border-[#BFE8CF]'
                      : scVerifyResult.status === 'ALREADY_REDEEMED' || scVerifyResult.status === 'INVALID'
                      ? 'bg-[#FDF1F3] border-[#F2C2C8]'
                      : 'bg-[#FFF9E6] border-[#F2D98D]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {scVerifyResult.status === 'VALID' || scVerifyResult.status === 'REDEEMED' ? (
                        <CheckCircle2 className="w-5 h-5 text-[#0F6E3D]" />
                      ) : (
                        <ShieldAlert className="w-5 h-5 text-[#A11A2B]" />
                      )}
                      <strong className="text-base text-[#1F1419]">
                        {scVerifyResult.status === 'VALID'
                          ? 'VALID – READY TO REDEEM'
                          : scVerifyResult.status === 'REDEEMED'
                          ? 'REDEEMED SUCCESSFULLY'
                          : scVerifyResult.status === 'ALREADY_REDEEMED'
                          ? 'ALREADY REDEEMED'
                          : scVerifyResult.status === 'EXPIRED'
                          ? 'EXPIRED'
                          : 'INVALID COUPON'}
                      </strong>
                    </div>
                    {scVerifyResult.card && (
                      <span className="font-mono text-xs font-bold text-[#C2185B]">
                        {scVerifyResult.card.scratchCardCode}
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-[#1F1419]">{scVerifyResult.message}</p>

                  {scVerifyResult.card && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-white/80 rounded-xl p-4 border border-[#1F1419]/10 text-xs">
                      <div>
                        <span className="block text-[#7A626D]">Customer Name</span>
                        <strong className="text-[#1F1419] text-sm">
                          {scVerifyResult.customer?.name || scVerifyResult.card.customerName || 'Member'}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[#7A626D]">Customer ID</span>
                        <strong className="font-mono text-[#C2185B] text-sm tabular-nums">
                          {scVerifyResult.customer?.id || scVerifyResult.card.customerId}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[#7A626D]">Reward Value</span>
                        <strong className="text-[#1F1419] text-sm">{scVerifyResult.card.rewardValue}</strong>
                      </div>
                      <div>
                        <span className="block text-[#7A626D]">Issue Date</span>
                        <strong className="tabular-nums text-[#1F1419]">
                          {scVerifyResult.card.issueDate || scVerifyResult.card.issuedAt.slice(0, 10)}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[#7A626D]">Expiry Date</span>
                        <strong className="tabular-nums text-[#1F1419]">{scVerifyResult.card.expiryDate}</strong>
                      </div>
                      <div>
                        <span className="block text-[#7A626D]">Current Card Status</span>
                        <strong className="text-[#1F1419]">{scVerifyResult.card.status}</strong>
                      </div>
                    </div>
                  )}

                  {scVerifyResult.redemption && (
                    <div className="bg-white rounded-xl p-4 border border-[#1F1419]/10 text-xs space-y-1">
                      <p className="font-bold text-[#1F1419]">Permanent Redemption Record</p>
                      <p className="tabular-nums">
                        <strong>Transaction ID:</strong>{' '}
                        <span className="font-mono text-[#C2185B]">{scVerifyResult.redemption.transactionId}</span>
                      </p>
                      <p className="tabular-nums">
                        <strong>Redeemed On:</strong>{' '}
                        {new Date(scVerifyResult.redemption.redeemedAt).toLocaleString('en-IN')} ·{' '}
                        <strong>Cashier/Admin:</strong> {scVerifyResult.redemption.redeemedByAdminId}
                      </p>
                      {scVerifyResult.redemption.notes && (
                        <p>
                          <strong>Notes:</strong> {scVerifyResult.redemption.notes}
                        </p>
                      )}
                    </div>
                  )}

                  {scVerifyResult.status === 'VALID' && scVerifyResult.card && (
                    <form
                      onSubmit={handleConfirmScratchRedeem}
                      className="pt-3 border-t border-[#1F1419]/10 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
                    >
                      <div className="flex-1">
                        <label className="block text-xs font-semibold text-[#1F1419] mb-1">
                          Cashier Bill / Verification Note (Optional)
                        </label>
                        <input
                          type="text"
                          value={scRedeemNotes}
                          onChange={(e) => setScRedeemNotes(e.target.value)}
                          placeholder="e.g. Bill #INV-2084 · Silk Saree"
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#1F1419]/20 bg-white text-sm"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={scRedeeming}
                        className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#0F6E3D] text-white text-sm font-semibold hover:bg-[#0B5730] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                      >
                        {scRedeeming ? 'Redeeming...' : 'Confirm Redemption'}
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>

            {/* Redemption History Table */}
            <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-[#1F1419]">
                    Redemption History ({filteredRedemptions.length})
                  </h3>
                  <p className="text-xs text-[#5C4650]">
                    Immutable audit trail of every confirmed store scratch card redemption.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 text-[#7A626D] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={redemptionSearch}
                      onChange={(e) => setRedemptionSearch(e.target.value)}
                      placeholder="Search TXN ID, Card ID, Customer ID..."
                      className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-lg border border-[#1F1419]/20 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={exportRedemptionsCsv}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#1F1419]/20 text-xs font-semibold hover:border-[#C2185B] hover:text-[#C2185B] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Report CSV
                  </button>
                </div>
              </div>

              {filteredRedemptions.length === 0 ? (
                <p className="text-sm text-[#7A626D] py-6 text-center">No confirmed redemptions recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-[#1F1419]/10 text-left text-xs text-[#7A626D]">
                        <th className="py-2.5 px-3">Transaction ID</th>
                        <th className="py-2.5 px-3">Scratch Card ID</th>
                        <th className="py-2.5 px-3">Customer ID</th>
                        <th className="py-2.5 px-3">Customer Name</th>
                        <th className="py-2.5 px-3">Reward</th>
                        <th className="py-2.5 px-3">Staff</th>
                        <th className="py-2.5 px-3">Redeemed At</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1F1419]/8">
                      {filteredRedemptions.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2.5 px-3 font-mono text-xs font-bold text-[#0F6E3D] tabular-nums">
                            {r.transactionId}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-xs font-semibold text-[#C2185B] tabular-nums">
                            {r.scratchCardCode}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-xs tabular-nums">{r.customerId}</td>
                          <td className="py-2.5 px-3 text-xs">{r.customerName || '—'}</td>
                          <td className="py-2.5 px-3 text-xs font-semibold">{r.rewardValue}</td>
                          <td className="py-2.5 px-3 text-xs">{r.redeemedByAdminId}</td>
                          <td className="py-2.5 px-3 text-xs tabular-nums text-[#5C4650]">
                            {new Date(r.redeemedAt).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 1: CUSTOMER CRM */}
        {!isCashier && data && tab === 'crm' && (
          <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-[#1F1419]">Customer Directory ({filteredCustomers.length})</h2>
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-[#7A626D] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={crmQuery}
                  onChange={(e) => setCrmQuery(e.target.value)}
                  placeholder="Search name, mobile, Customer ID..."
                  className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[#1F1419]/10 text-left text-xs text-[#7A626D]">
                    <th className="py-2.5 px-3">Customer ID</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Mobile</th>
                    <th className="py-2.5 px-3">Tier</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Visits</th>
                    <th className="py-2.5 px-3">Total Spent</th>
                    <th className="py-2.5 px-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F1419]/8">
                  {filteredCustomers.map((c) => (
                    <tr key={c.id} className={c.isBlocked ? 'bg-[#FDF1F3]/40' : ''}>
                      <td className="py-3 px-3 font-mono text-xs text-[#C2185B] font-semibold tabular-nums">{c.id}</td>
                      <td className="py-3 px-3">
                        <strong className="text-[#1F1419] block">{c.name}</strong>
                        <span className="text-xs text-[#7A626D]">{c.email || c.city || c.favoriteCategory}</span>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs tabular-nums">+91 {c.phone}</td>
                      <td className="py-3 px-3 text-xs font-bold text-[#634400]">{c.segment}</td>
                      <td className="py-3 px-3 text-xs font-semibold">
                        {c.isBlocked ? (
                          <span className="text-[#B91C1C]">Blocked</span>
                        ) : (
                          <span className="text-[#15803D]">Active</span>
                        )}
                      </td>
                      <td className="py-3 px-3 tabular-nums">{c.visitCount}</td>
                      <td className="py-3 px-3 font-semibold tabular-nums">₹{c.totalSpent.toLocaleString('en-IN')}</td>
                      <td className="py-3 px-3">
                        <button
                          type="button"
                          onClick={() => setInspectCustomerId(c.id)}
                          className="min-h-[34px] px-3 py-1 rounded-lg border border-[#C2185B]/35 text-[#C2185B] hover:bg-[#FCE4EC]/50 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Profile</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: COUPONS & SCRATCH CARDS */}
        {!isCashier && data && tab === 'coupons' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Counter Verify & Redeem Classic Coupons */}
              <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6">
                <h2 className="text-lg font-bold text-[#1F1419] mb-1">01. Verify &amp; Redeem Coupon</h2>
                <p className="text-sm text-[#5C4650] mb-4">
                  Enter coupon code to verify expiry, minimum bill, and prevent duplicate redemption.
                </p>

                <form onSubmit={handleCheckCoupon} className="flex flex-col sm:flex-row gap-2.5 mb-4">
                  <input
                    type="text"
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value.toUpperCase())}
                    placeholder="e.g. PARI-502481"
                    required
                    className="flex-1 min-h-[44px] px-3.5 py-2 rounded-lg border border-[#1F1419]/20 font-mono uppercase text-sm"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-5 py-2 rounded-lg bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] cursor-pointer"
                  >
                    Check Code
                  </button>
                </form>

                {verifyResult && (
                  <div
                    className={`p-4 rounded-xl border text-sm ${
                      verifyResult.status === 'valid'
                        ? 'bg-[#EEFAF3] border-[#BFE8CF]'
                        : verifyResult.status === 'redeemed' || verifyResult.status === 'not_found'
                        ? 'bg-[#FDF1F3] border-[#F2C2C8]'
                        : 'bg-[#FFF9E6] border-[#F2D98D]'
                    }`}
                  >
                    <p className="font-bold mb-1 flex items-center gap-1.5">
                      {verifyResult.status === 'valid' ? (
                        <CheckCircle2 className="w-4 h-4 text-[#0F6E3D]" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 text-[#A11A2B]" />
                      )}
                      <span>{verifyResult.message}</span>
                    </p>

                    {verifyResult.coupon && (
                      <div className="mt-3 text-xs space-y-1 text-[#1F1419]">
                        <p>
                          <strong>Customer:</strong> {verifyResult.coupon.customerName} ·{' '}
                          <strong>Reward:</strong> {verifyResult.coupon.rewardTitle}
                        </p>
                        <p className="tabular-nums">
                          <strong>Min. Spend:</strong> ₹{verifyResult.coupon.minSpend} ·{' '}
                          <strong>Expiry:</strong> {verifyResult.coupon.expiryDate}
                        </p>
                      </div>
                    )}

                    {verifyResult.status === 'valid' && verifyResult.coupon && (
                      <form onSubmit={handleConfirmRedeem} className="mt-4 pt-3 border-t border-[#1F1419]/10 grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">Staff Name</label>
                          <input
                            type="text"
                            value={redeemStaff}
                            onChange={(e) => setRedeemStaff(e.target.value)}
                            required
                            className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#1F1419]/20 bg-white text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">
                            Bill ₹ (Min {verifyResult.coupon.minSpend})
                          </label>
                          <input
                            type="number"
                            min={verifyResult.coupon.minSpend}
                            value={redeemBill}
                            onChange={(e) => setRedeemBill(e.target.value)}
                            required
                            className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#1F1419]/20 bg-white text-xs tabular-nums"
                          />
                        </div>
                        <button
                          type="submit"
                          className="min-h-[40px] px-3 py-2 rounded-lg bg-[#0F6E3D] text-white text-xs font-semibold hover:bg-[#0B5730] cursor-pointer"
                        >
                          Mark Redeemed
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>

              {/* Issue New Pre-Assigned Coupon */}
              <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6">
                <h2 className="text-lg font-bold text-[#1F1419] mb-1">02. Issue Pre-Assigned Card</h2>
                <p className="text-sm text-[#5C4650] mb-4">
                  Pre-assign a store reward before sending the scratch card link via WhatsApp.
                </p>

                <form onSubmit={handleIssueCoupon} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Assigned Reward</label>
                      <select
                        value={issueReward}
                        onChange={(e) => setIssueReward(e.target.value as RewardId)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-xs bg-white"
                      >
                        {REWARD_OPTIONS.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Expiry Date</label>
                      <input
                        type="date"
                        value={issueExpiry}
                        onChange={(e) => setIssueExpiry(e.target.value)}
                        required
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-xs tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Customer Name</label>
                      <input
                        type="text"
                        value={issueName}
                        onChange={(e) => setIssueName(e.target.value)}
                        placeholder="e.g. Nisha Gupta"
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Mobile (10 digits, optional)</label>
                      <input
                        type="tel"
                        maxLength={10}
                        value={issuePhone}
                        onChange={(e) => setIssuePhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="9876543210"
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-xs font-mono tabular-nums"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] cursor-pointer"
                  >
                    Issue Card &amp; Generate Link
                  </button>
                </form>

                {newlyIssued && (
                  <div className="mt-4 p-4 rounded-xl bg-[#FFF3F7] border border-[#F3CDDB] text-xs space-y-2.5">
                    <div>
                      <span className="text-[#7A626D] block">Newly Issued Card</span>
                      <strong className="font-mono text-sm text-[#C2185B]">{newlyIssued.code}</strong> ·{' '}
                      <span>{newlyIssued.rewardTitle}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenScratchCard(newlyIssued.code)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-[#1F1419]/20 font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Open Card
                      </button>
                      <a
                        href={`https://wa.me/${newlyIssued.customerPhone ? `91${newlyIssued.customerPhone}` : ''}?text=${encodeURIComponent(
                          `Namaste ${newlyIssued.customerName}! Scratch your PARI COLLECTION gift card here: ${shareOrigin}/?route=scratch&card=${newlyIssued.code}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-[#128C4A] text-white font-semibold inline-flex items-center gap-1"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Send via WhatsApp
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Scratch Cards Assignment, Filter & Results Ledger */}
            <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-[#1F1419] flex items-center gap-2">
                    <TicketCheck className="w-4 h-4 text-[#C2185B]" />
                    <span>03. Scratch Card Management ({filteredScratchCards.length})</span>
                  </h2>
                  <p className="text-xs text-[#5C4650] mt-0.5">
                    Generate sequential PARISC-YYYYMM cards individually or for a customer group.
                  </p>
                </div>

                <div className="inline-flex rounded-lg border border-[#1F1419]/15 p-1 bg-[#FFFDF8]">
                  <button
                    type="button"
                    onClick={() => setScAssignMode('single')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      scAssignMode === 'single' ? 'bg-[#C2185B] text-white' : 'text-[#5C4650]'
                    }`}
                  >
                    Individual Customer
                  </button>
                  <button
                    type="button"
                    onClick={() => setScAssignMode('group')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      scAssignMode === 'group' ? 'bg-[#C2185B] text-white' : 'text-[#5C4650]'
                    }`}
                  >
                    Customer Group
                  </button>
                </div>
              </div>

              <form onSubmit={handleAssignScratchCard} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                {scAssignMode === 'single' ? (
                  <select
                    value={scCustomerId || data.customers[0]?.id || ''}
                    onChange={(e) => setScCustomerId(e.target.value)}
                    className="min-h-[42px] px-3 rounded-lg border border-[#1F1419]/20 text-xs bg-white"
                  >
                    {data.customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.id})
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={scTargetSegment}
                    onChange={(e) => setScTargetSegment(e.target.value as 'ALL' | CustomerSegment)}
                    className="min-h-[42px] px-3 rounded-lg border border-[#1F1419]/20 text-xs bg-white"
                  >
                    <option value="ALL">All Active Customers</option>
                    <option value="New">New Members Only</option>
                    <option value="Repeat">Repeat Customers Only</option>
                    <option value="VIP">VIP Customers Only</option>
                  </select>
                )}

                <select
                  value={scReward}
                  onChange={(e) => setScReward(e.target.value as RewardId | 'random')}
                  className="min-h-[42px] px-3 rounded-lg border border-[#1F1419]/20 text-xs bg-white"
                >
                  <option value="random">Weighted Random Reward</option>
                  {REWARD_OPTIONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={scExpiry}
                  onChange={(e) => setScExpiry(e.target.value)}
                  required
                  className="min-h-[42px] px-3 rounded-lg border border-[#1F1419]/20 text-xs tabular-nums"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-lg bg-[#C2185B] text-white text-xs font-semibold hover:bg-[#A01149] whitespace-nowrap cursor-pointer"
                >
                  {scAssignMode === 'group' ? 'Send to Group' : 'Assign Scratch Card'}
                </button>
              </form>

              {/* Search & Status Filter */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-[#1F1419]/10">
                <div className="relative w-full md:w-80">
                  <Search className="w-4 h-4 text-[#7A626D] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={scSearch}
                    onChange={(e) => setScSearch(e.target.value)}
                    placeholder="Search Scratch Card ID or Customer ID..."
                    className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-lg border border-[#1F1419]/20 text-xs"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['ALL', 'Available', 'Scratched', 'Redeemed', 'Expired'] as const).map((statusOption) => (
                    <button
                      key={statusOption}
                      type="button"
                      onClick={() => setScStatusFilter(statusOption)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                        scStatusFilter === statusOption
                          ? 'bg-[#1F1419] text-white'
                          : 'border border-[#1F1419]/15 text-[#5C4650] hover:border-[#C2185B]'
                      }`}
                    >
                      {statusOption === 'ALL' ? 'All Cards' : statusOption}
                    </button>
                  ))}
                </div>
              </div>

              {filteredScratchCards.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-[#1F1419]/10 text-left text-xs text-[#7A626D]">
                        <th className="py-2 px-3">QR</th>
                        <th className="py-2 px-3">Scratch Card ID</th>
                        <th className="py-2 px-3">Customer ID</th>
                        <th className="py-2 px-3">Reward</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3">Issue / Expiry</th>
                        <th className="py-2 px-3">Transaction ID</th>
                        <th className="py-2 px-3">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1F1419]/8">
                      {filteredScratchCards.slice(0, 50).map((sc) => (
                        <tr key={sc.id}>
                          <td className="py-2 px-3">
                            <ScratchCardQrBadge
                              qrValue={sc.qrToken || sc.scratchCardCode}
                              size="xs"
                              label={`Verify QR for ${sc.scratchCardCode}`}
                              onClick={() => {
                                setScVerifyCode(sc.qrToken || sc.scratchCardCode);
                                setTab('verify');
                                void runVerifyScratchCode(sc.qrToken || sc.scratchCardCode);
                              }}
                            />
                          </td>
                          <td className="py-2.5 px-3 font-mono text-xs font-bold text-[#C2185B] tabular-nums">
                            {sc.scratchCardCode}
                          </td>
                          <td className="py-2.5 px-3 text-xs">
                            <span className="font-mono block">{sc.customerId}</span>
                            {sc.customerName && <span className="text-[#7A626D]">{sc.customerName}</span>}
                          </td>
                          <td className="py-2.5 px-3 text-xs font-semibold">{sc.rewardValue}</td>
                          <td className="py-2.5 px-3 text-xs font-semibold">{sc.status}</td>
                          <td className="py-2.5 px-3 text-xs tabular-nums">
                            {sc.issueDate || sc.issuedAt.slice(0, 10)} → {sc.expiryDate}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-xs text-[#0F6E3D] tabular-nums">
                            {sc.redemptionTransactionId || '—'}
                          </td>
                          <td className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={() => {
                                setScVerifyCode(sc.qrToken || sc.scratchCardCode);
                                setTab('verify');
                                void runVerifyScratchCode(sc.qrToken || sc.scratchCardCode);
                              }}
                              className="px-2.5 py-1 rounded bg-[#1F1419] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Verify Card
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-[#7A626D] py-4 text-center">No scratch cards match your search/filter.</p>
              )}
            </div>

            {/* Comprehensive Redemption Reports (Admin & Super Admin) */}
            <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-[#1F1419]">04. Redemption Reports &amp; Cashier Breakdown</h2>
                  <p className="text-xs text-[#5C4650]">
                    Live audit summary of generated, scratched, redeemed, expired cards, discount value, and cashier counts.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(['ALL', 'DAILY', 'MONTHLY'] as const).map((period) => (
                    <button
                      key={period}
                      type="button"
                      onClick={() => setReportPeriod(period)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                        reportPeriod === period
                          ? 'bg-[#C2185B] text-white'
                          : 'border border-[#1F1419]/15 text-[#5C4650] hover:border-[#C2185B]'
                      }`}
                    >
                      {period === 'ALL' ? 'All Time' : period === 'DAILY' ? 'Today (IST)' : 'This Month'}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={exportRedemptionsCsv}
                    className="min-h-[36px] px-3.5 rounded-lg bg-[#FFF9E6] border border-[#F0D78C] text-xs font-semibold text-[#634400] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 p-3.5">
                  <span className="block text-[11px] text-[#7A626D]">Total Generated</span>
                  <strong className="text-xl font-bold text-[#1F1419] tabular-nums">
                    {redemptionReport.totalGenerated}
                  </strong>
                </div>
                <div className="rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 p-3.5">
                  <span className="block text-[11px] text-[#7A626D]">Total Scratched</span>
                  <strong className="text-xl font-bold text-[#C2185B] tabular-nums">
                    {redemptionReport.totalScratched}
                  </strong>
                </div>
                <div className="rounded-xl bg-[#EEFAF3] border border-[#BFE8CF] p-3.5">
                  <span className="block text-[11px] text-[#0F6E3D]">Total Redeemed</span>
                  <strong className="text-xl font-bold text-[#0F6E3D] tabular-nums">
                    {redemptionReport.totalRedeemed}
                  </strong>
                </div>
                <div className="rounded-xl bg-[#FDF1F3] border border-[#F2C2C8] p-3.5">
                  <span className="block text-[11px] text-[#B91C1C]">Total Expired</span>
                  <strong className="text-xl font-bold text-[#B91C1C] tabular-nums">
                    {redemptionReport.totalExpired}
                  </strong>
                </div>
                <div className="rounded-xl bg-[#FFF9E6] border border-[#F0D78C] p-3.5 col-span-2 sm:col-span-1">
                  <span className="block text-[11px] text-[#634400]">Discount Redeemed</span>
                  <strong className="text-xl font-bold text-[#634400] tabular-nums">
                    ₹{redemptionReport.totalDiscountValue.toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
                <div className="lg:col-span-4 rounded-xl border border-[#1F1419]/10 p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#7A626D]">
                    Cashier-Wise Breakdown
                  </h3>
                  {redemptionReport.cashierBreakdown.length === 0 ? (
                    <p className="text-xs text-[#7A626D]">No redemptions in selected period.</p>
                  ) : (
                    <div className="divide-y divide-[#1F1419]/10">
                      {redemptionReport.cashierBreakdown.map((c) => (
                        <div key={c.actor} className="py-2.5 flex items-center justify-between text-xs">
                          <div>
                            <strong className="text-[#1F1419] block">{c.actor}</strong>
                            <span className="text-[#7A626D] tabular-nums">{c.count} redeemed</span>
                          </div>
                          <strong className="font-mono text-[#0F6E3D] tabular-nums">
                            ₹{c.totalDiscount.toLocaleString('en-IN')}
                          </strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-8 space-y-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#7A626D] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={reportSearch}
                      onChange={(e) => setReportSearch(e.target.value)}
                      placeholder="Search Customer ID, Scratch Card ID, or Transaction ID..."
                      className="w-full min-h-[40px] pl-9 pr-3 rounded-lg border border-[#1F1419]/20 text-xs"
                    />
                  </div>
                  {redemptionReport.redemptions.length === 0 ? (
                    <p className="text-xs text-[#7A626D] py-6 text-center">No redemption records found.</p>
                  ) : (
                    <div className="overflow-x-auto max-h-64">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-[#1F1419]/10 text-left text-[#7A626D]">
                            <th className="py-2 px-2">TXN ID</th>
                            <th className="py-2 px-2">Card ID</th>
                            <th className="py-2 px-2">Customer</th>
                            <th className="py-2 px-2">Reward</th>
                            <th className="py-2 px-2">Staff</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1F1419]/8">
                          {redemptionReport.redemptions.slice(0, 40).map((r) => (
                            <tr key={r.id}>
                              <td className="py-2 px-2 font-mono font-bold text-[#0F6E3D] tabular-nums">
                                {r.transactionId}
                              </td>
                              <td className="py-2 px-2 font-mono text-[#C2185B] tabular-nums">
                                {r.scratchCardCode}
                              </td>
                              <td className="py-2 px-2 font-mono tabular-nums">{r.customerId}</td>
                              <td className="py-2 px-2 font-semibold">{r.rewardValue}</td>
                              <td className="py-2 px-2">{r.redeemedByAdminId}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Coupon Ledger */}
            <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6">
              <h2 className="text-lg font-bold text-[#1F1419] mb-4">Issued Coupons Ledger ({data.coupons.length})</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#1F1419]/10 text-left text-xs text-[#7A626D]">
                      <th className="py-2.5 px-3">Code</th>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3">Reward</th>
                      <th className="py-2.5 px-3">Expiry</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1F1419]/8">
                    {data.coupons.map((cp) => (
                      <tr key={cp.code}>
                        <td className="py-3 px-3 font-mono text-xs font-bold text-[#C2185B] tabular-nums">{cp.code}</td>
                        <td className="py-3 px-3 text-xs">{cp.customerName}</td>
                        <td className="py-3 px-3 text-xs">{cp.shortLabel} (Min ₹{cp.minSpend})</td>
                        <td className="py-3 px-3 text-xs tabular-nums">{cp.expiryDate}</td>
                        <td className="py-3 px-3 text-xs font-semibold">
                          {cp.redeemed
                            ? `Redeemed (${cp.redeemedBy || 'Staff'})`
                            : cp.scratched
                            ? 'Scratched · Ready'
                            : 'Unscratched'}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setVerifyCode(cp.code);
                                setVerifyResult({
                                  status: cp.redeemed ? 'redeemed' : 'valid',
                                  coupon: cp,
                                  message: cp.redeemed ? 'Already redeemed.' : 'Ready for counter verification.',
                                });
                                setRedeemBill(String(cp.minSpend));
                              }}
                              className="px-2.5 py-1 rounded bg-[#C2185B] text-white text-xs font-semibold cursor-pointer"
                            >
                              Verify
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCoupon(cp);
                                setEditExpiry(cp.expiryDate);
                                setEditName(cp.customerName);
                                setEditReward(cp.rewardId);
                              }}
                              className="px-2.5 py-1 rounded border border-[#1F1419]/20 text-xs font-semibold cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenScratchCard(cp.code)}
                              className="px-2.5 py-1 rounded border border-[#1F1419]/20 text-xs font-semibold cursor-pointer"
                            >
                              Open
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: PURCHASE ENTRY */}
        {!isCashier && data && tab === 'purchases' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-[#1F1419]/10 rounded-2xl p-6">
              <h2 className="text-lg font-bold text-[#1F1419] mb-1">Record Store Purchase</h2>
              <p className="text-sm text-[#5C4650] mb-4">
                Link walk-in sales to customer profiles and redeem an optional coupon code in one step.
              </p>

              <form onSubmit={handleRecordPurchase} className="space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Customer Mobile (10 digits)</label>
                    <input
                      type="tel"
                      maxLength={10}
                      value={purPhone}
                      onChange={(e) => setPurPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="9876543210"
                      required
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Invoice Number</label>
                    <input
                      type="text"
                      value={purInvoice}
                      onChange={(e) => setPurInvoice(e.target.value)}
                      placeholder="e.g. INV-1042"
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Customer Name (if new walk-in)</label>
                  <input
                    type="text"
                    value={purName}
                    onChange={(e) => setPurName(e.target.value)}
                    placeholder="e.g. Sunita Mehta"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Bill Amount (₹)</label>
                    <input
                      type="number"
                      min={1}
                      value={purAmount}
                      onChange={(e) => setPurAmount(e.target.value)}
                      required
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Coupon Code (Optional)</label>
                    <input
                      type="text"
                      value={purCoupon}
                      onChange={(e) => setPurCoupon(e.target.value.toUpperCase())}
                      placeholder="PARI-XXXXXX"
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm font-mono uppercase"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Items Summary</label>
                  <input
                    type="text"
                    value={purItems}
                    onChange={(e) => setPurItems(e.target.value)}
                    placeholder="e.g. Pink Silk Saree + Jhumkas"
                    required
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Rewards Earned (Optional)</label>
                    <input
                      type="text"
                      value={purRewards}
                      onChange={(e) => setPurRewards(e.target.value)}
                      placeholder="e.g. Bonus Scratch Card"
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Staff Name</label>
                    <input
                      type="text"
                      value={purStaff}
                      onChange={(e) => setPurStaff(e.target.value)}
                      required
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] cursor-pointer"
                >
                  Save Purchase Entry
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 bg-white border border-[#1F1419]/10 rounded-2xl p-6">
              <h2 className="text-lg font-bold text-[#1F1419] mb-4">Recent Store Sales ({data.purchases.length})</h2>
              <div className="divide-y divide-[#1F1419]/8">
                {data.purchases.map((p) => (
                  <div key={p.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                    <div>
                      <strong className="text-[#1F1419]">{p.customerName}</strong>{' '}
                      <span className="text-xs text-[#7A626D]">· {p.itemsSummary}</span>
                      <div className="text-xs text-[#7A626D] mt-0.5 tabular-nums">
                        {p.invoiceNumber || p.id} · By {p.recordedBy}
                        {p.couponCode ? ` · Redeemed ${p.couponCode} (-₹${p.discountApplied})` : ''}
                        {p.rewardsEarned ? ` · ${p.rewardsEarned}` : ''}
                      </div>
                    </div>
                    <strong className="text-[#C2185B] tabular-nums">₹{p.amount.toLocaleString('en-IN')}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CAMPAIGNS */}
        {!isCashier && data && tab === 'campaigns' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-[#1F1419]/10 rounded-2xl p-6">
              <h2 className="text-lg font-bold text-[#1F1419] mb-4">Launch Promotional Campaign</h2>
              <form onSubmit={handleCreateCampaign} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">Campaign / Offer Title</label>
                  <input
                    type="text"
                    value={cmpName}
                    onChange={(e) => setCmpName(e.target.value)}
                    placeholder="e.g. Karwa Chauth Silk Edit"
                    required
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Offer Category</label>
                    <select
                      value={cmpCategory}
                      onChange={(e) => setCmpCategory(e.target.value as CampaignCategory)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm bg-white"
                    >
                      <option value="Festival">Festival</option>
                      <option value="Exclusive">Exclusive</option>
                      <option value="Birthday">Birthday</option>
                      <option value="VIP">VIP</option>
                      <option value="Limited-Time">Limited-Time</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Target Customer Group</label>
                    <select
                      value={cmpTargetSegment}
                      onChange={(e) => setCmpTargetSegment(e.target.value as 'ALL' | CustomerSegment)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm bg-white"
                    >
                      <option value="ALL">All Customers</option>
                      <option value="New">New Members Only</option>
                      <option value="Repeat">Repeat Shoppers Only</option>
                      <option value="VIP">VIP Tier Only</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Offer Description</label>
                  <input
                    type="text"
                    value={cmpDescription}
                    onChange={(e) => setCmpDescription(e.target.value)}
                    placeholder="Shown on Customer Portal Offers page..."
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Channel</label>
                    <select
                      value={cmpChannel}
                      onChange={(e) => setCmpChannel(e.target.value as 'WhatsApp' | 'QR Counter' | 'In-Store')}
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm bg-white"
                    >
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="QR Counter">QR Counter</option>
                      <option value="In-Store">In-Store</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Validity (Days)</label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={cmpDays}
                      onChange={(e) => setCmpDays(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm tabular-nums"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Claimable Reward</label>
                  <select
                    value={cmpReward}
                    onChange={(e) => setCmpReward(e.target.value as RewardId)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm bg-white"
                  >
                    {REWARD_OPTIONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 text-xs text-[#5C4650] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cmpAllowDuplicate}
                    onChange={(e) => setCmpAllowDuplicate(e.target.checked)}
                    className="w-4 h-4 accent-[#C2185B]"
                  />
                  <span>Allow customer to claim this offer multiple times</span>
                </label>
                <button
                  type="submit"
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] cursor-pointer"
                >
                  Create &amp; Notify Eligible Customers
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-3">
              <h2 className="text-lg font-bold text-[#1F1419] mb-2">Store Campaigns</h2>
              {data.campaigns.map((cmp) => (
                <div
                  key={cmp.id}
                  className="p-4 rounded-xl border border-[#1F1419]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <strong className="text-[#1F1419] block">{cmp.title || cmp.name}</strong>
                    <span className="text-xs text-[#7A626D] tabular-nums">
                      {cmp.category || 'Festival'} · Target: {cmp.targetSegment || 'ALL'} · {cmp.channel} ·{' '}
                      {cmp.expiryDays}d validity · {cmp.issuedCount} issued · {cmp.redeemedCount} redeemed
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleCampaign(cmp.id)}
                    className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      cmp.active
                        ? 'bg-[#EEFAF3] text-[#0F6E3D] border border-[#BFE8CF]'
                        : 'bg-[#FFF9E6] text-[#634400] border border-[#F0D78C]'
                    }`}
                  >
                    {cmp.active ? 'Active' : 'Paused'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: WHATSAPP STUDIO */}
        {!isCashier && data && tab === 'whatsapp' && (
          <WhatsAppStudio
            customers={data.customers}
            coupons={data.coupons}
            settings={data.settings}
            onRefresh={loadDashboard}
            onNotify={notify}
          />
        )}

        {/* TAB 6: QR COUNTER POSTER */}
        {!isCashier && data && tab === 'qr' && <QrCounterStudio settings={data.settings} />}

        {/* TAB 7: SETTINGS & AUDIT LOGS */}
        {!isCashier && data && tab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-5">
              <h2 className="text-lg font-bold text-[#1F1419]">Store Settings &amp; Google Sheets</h2>
              <form onSubmit={handleSaveSettings} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">Store Name</label>
                  <input
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Tagline</label>
                  <input
                    type="text"
                    value={shopTagline}
                    onChange={(e) => setShopTagline(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Store WhatsApp Number (with 91)</label>
                  <input
                    type="tel"
                    value={whatsappNum}
                    onChange={(e) => setWhatsappNum(e.target.value.replace(/\D/g, ''))}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Contact Phone Number (Optional)</label>
                  <input
                    type="tel"
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Business Email (Optional)</label>
                  <input
                    type="email"
                    value={businessEmail}
                    onChange={(e) => setBusinessEmail(e.target.value)}
                    placeholder="care@paricollection.example"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Offline Store Address</label>
                  <input
                    type="text"
                    value={storeAddress}
                    onChange={(e) => setStoreAddress(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Opening Hours</label>
                  <input
                    type="text"
                    value={openingHours}
                    onChange={(e) => setOpeningHours(e.target.value)}
                    placeholder="Mon – Sun: 10:30 AM – 9:00 PM"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                  />
                </div>

                <div className="pt-2 border-t border-[#1F1419]/10 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#C2185B]">
                    Global Footer &amp; Social Media Links
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Footer Theme</label>
                      <select
                        value={footerStyle}
                        onChange={(e) => setFooterStyle(e.target.value as FooterStyle)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-xs bg-white"
                      >
                        <option value="wine">Store Blush &amp; Rose (Website Theme)</option>
                        <option value="plum">Royal Magenta Wine</option>
                        <option value="charcoal">Deep Charcoal</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Default Coupon Validity (Days)</label>
                      <input
                        type="number"
                        min={1}
                        max={90}
                        value={defaultExpDays}
                        onChange={(e) => setDefaultExpDays(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm tabular-nums"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Footer Logo URL (Optional)</label>
                    <input
                      type="url"
                      value={footerLogoUrl}
                      onChange={(e) => setFooterLogoUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Footer Description</label>
                    <textarea
                      rows={2}
                      value={footerDescription}
                      onChange={(e) => setFooterDescription(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-[#1F1419]/20 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Newsletter Promo Subtext</label>
                    <input
                      type="text"
                      value={footerPromoText}
                      onChange={(e) => setFooterPromoText(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Facebook URL</label>
                    <input
                      type="url"
                      value={facebookUrl}
                      onChange={(e) => setFacebookUrl(e.target.value)}
                      placeholder="https://facebook.com/..."
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Instagram URL</label>
                    <input
                      type="url"
                      value={instagramUrl}
                      onChange={(e) => setInstagramUrl(e.target.value)}
                      placeholder="https://instagram.com/..."
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">YouTube URL (Shown only if configured)</label>
                    <input
                      type="url"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="https://youtube.com/..."
                      className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-xs"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] cursor-pointer"
                >
                  Save Store Settings
                </button>
              </form>

              <div className="pt-4 border-t border-[#1F1419]/10 space-y-4">
                <form onSubmit={handleSaveCashierPassword} className="space-y-2.5">
                  <p className="text-xs font-semibold text-[#1F1419] flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#C2185B]" />
                    <span>Store Counter Cashier Passcode</span>
                  </p>
                  <p className="text-xs text-[#7A626D]">
                    Cashiers can only verify scratch cards, confirm redemption, and view redemption history.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      minLength={6}
                      required
                      value={cashierPwd}
                      onChange={(e) => setCashierPwd(e.target.value)}
                      placeholder="Set Cashier passcode (min 6 chars)"
                      className="flex-1 min-h-[40px] px-3 py-1.5 rounded-lg border border-[#1F1419]/20 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={savingCashierPwd}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#1F1419] text-white text-xs font-semibold hover:bg-[#3A2830] disabled:opacity-60 whitespace-nowrap cursor-pointer"
                    >
                      {savingCashierPwd ? 'Saving...' : 'Save Passcode'}
                    </button>
                  </div>
                </form>

                <div className="pt-3 border-t border-[#1F1419]/10">
                  <p className="text-xs font-semibold text-[#1F1419] mb-1">
                    Database Backend:{' '}
                    {data.settings.databaseMode === 'supabase'
                      ? 'Supabase PostgreSQL (Connected)'
                      : 'Built-in JSON Storage (Fallback)'}
                  </p>
                  <p className="text-xs text-[#7A626D]">
                    Run <code>supabase/migrations/20261217_qr_scanner_rbac_and_footer.sql</code> (or{' '}
                    <code>supabase/schema.sql</code>) in Supabase SQL Editor and configure <code>SUPABASE_URL</code>,{' '}
                    <code>SUPABASE_SERVICE_ROLE_KEY</code>, <code>ADMIN_PASSWORD</code>, and{' '}
                    <code>CASHIER_PASSWORD</code> in environment variables.
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#1F1419] mb-1">
                    Google Apps Script Bridge: {data.settings.gasConfigured ? 'Connected' : 'Optional / Off'}
                  </p>
                  <button
                    type="button"
                    disabled={syncingGas}
                    onClick={() => void handleSyncGas()}
                    className="mt-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-[#FFF9E6] border border-[#F0D78C] text-xs font-semibold text-[#634400] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncingGas ? 'animate-spin' : ''}`} />
                    {syncingGas ? 'Syncing...' : 'Sync Snapshot to Google Sheets'}
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6">
                <h2 className="text-lg font-bold text-[#1F1419] mb-1">
                  WhatsApp Newsletter Subscribers ({(data.newsletterSubscribers || []).filter((s) => !s.unsubscribed).length})
                </h2>
                <p className="text-xs text-[#5C4650] mb-4">
                  Opted-in promotional WhatsApp contacts captured from the global store footer.
                </p>
                {(data.newsletterSubscribers || []).length === 0 ? (
                  <p className="text-xs text-[#7A626D]">No newsletter subscribers yet.</p>
                ) : (
                  <div className="overflow-x-auto max-h-56">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#1F1419]/10 text-left text-[#7A626D]">
                          <th className="py-2 px-2">Name</th>
                          <th className="py-2 px-2">WhatsApp</th>
                          <th className="py-2 px-2">Status</th>
                          <th className="py-2 px-2">Consent Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1F1419]/8">
                        {(data.newsletterSubscribers || []).map((sub) => (
                          <tr key={sub.id}>
                            <td className="py-2 px-2 font-semibold text-[#1F1419]">{sub.customerName}</td>
                            <td className="py-2 px-2 font-mono tabular-nums">+91 {sub.whatsappNumber}</td>
                            <td className="py-2 px-2 font-semibold">
                              {sub.unsubscribed ? (
                                <span className="text-[#B91C1C]">Unsubscribed</span>
                              ) : (
                                <span className="text-[#15803D]">Subscribed</span>
                              )}
                            </td>
                            <td className="py-2 px-2 tabular-nums text-[#7A626D]">
                              {new Date(sub.consentTimestamp).toLocaleDateString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6">
                <h2 className="text-lg font-bold text-[#1F1419] mb-4">Audit Logs ({data.auditLogs.length})</h2>
                <div className="divide-y divide-[#1F1419]/8 max-h-[420px] overflow-y-auto">
                  {data.auditLogs.map((log) => (
                    <div key={log.id} className="py-3 text-xs">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <strong className="text-[#C2185B] font-mono">{log.action}</strong>
                        <span className="text-[#7A626D] tabular-nums">
                          {new Date(log.createdAt).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-[#1F1419]">
                        <strong>{log.actor}</strong> · {log.target} — {log.details}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Edit Coupon Modal */}
      {editingCoupon && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-xl">
            <h3 className="text-lg font-bold text-[#1F1419] mb-4">Edit Coupon {editingCoupon.code}</h3>
            <form onSubmit={handleSaveCouponEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Customer Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={editExpiry}
                  onChange={(e) => setEditExpiry(e.target.value)}
                  required
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Assigned Reward</label>
                <select
                  value={editReward}
                  disabled={editingCoupon.scratched || editingCoupon.redeemed}
                  onChange={(e) => setEditReward(e.target.value as RewardId)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm bg-white disabled:bg-gray-100"
                >
                  {REWARD_OPTIONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
                {(editingCoupon.scratched || editingCoupon.redeemed) && (
                  <p className="text-[11px] text-[#7A626D] mt-1">
                    Reward is locked once the card has been scratched or redeemed.
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCoupon(null)}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-[#1F1419]/20 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#C2185B] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Individual Customer Profile & Activity Inspector Modal */}
      {!isCashier && data && inspectedCustomer && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Customer Profile Inspector"
        >
          <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-[#1F1419]/10 bg-[#FFFDF8] flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono font-bold text-[#C2185B]">{inspectedCustomer.id}</p>
                <h3 className="font-display text-xl font-bold text-[#1F1419]">{inspectedCustomer.name}</h3>
                <p className="text-xs text-[#5C4650] tabular-nums">
                  +91 {inspectedCustomer.phone} · {inspectedCustomer.segment} Tier ·{' '}
                  {inspectedCustomer.isBlocked ? 'Account Deactivated' : 'Active Member'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={togglingBlock}
                  onClick={() => void handleToggleCustomerBlock(inspectedCustomer)}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    inspectedCustomer.isBlocked
                      ? 'bg-[#15803D] text-white'
                      : 'border border-[#DC2626]/35 text-[#B91C1C] hover:bg-[#FDF1F3]'
                  }`}
                >
                  {inspectedCustomer.isBlocked ? (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Activate Account</span>
                    </>
                  ) : (
                    <>
                      <Ban className="w-3.5 h-3.5" />
                      <span>Block Customer</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setInspectCustomerId(null)}
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5C4650] hover:bg-white cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {/* Quick Reward Assignment Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-[#1F1419]/10 bg-[#FDF9FA] p-4 space-y-2.5">
                  <p className="text-xs font-bold text-[#1F1419]">Assign Coupon to {inspectedCustomer.name}</p>
                  <div className="flex gap-2">
                    <select
                      value={inspectorCouponReward}
                      onChange={(e) => setInspectorCouponReward(e.target.value as RewardId)}
                      className="flex-1 min-h-[38px] px-2.5 rounded-lg border border-[#1F1419]/20 text-xs bg-white"
                    >
                      {REWARD_OPTIONS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => void handleInspectorIssueCoupon(inspectedCustomer)}
                      className="min-h-[38px] px-3.5 rounded-lg bg-[#C2185B] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      Assign Coupon
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-[#F0D78C] bg-[#FFF9E6]/60 p-4 space-y-2.5">
                  <p className="text-xs font-bold text-[#1F1419]">Assign Scratch Card</p>
                  <div className="flex gap-2">
                    <select
                      value={inspectorScratchReward}
                      onChange={(e) => setInspectorScratchReward(e.target.value as RewardId | 'random')}
                      className="flex-1 min-h-[38px] px-2.5 rounded-lg border border-[#1F1419]/20 text-xs bg-white"
                    >
                      <option value="random">Weighted Random Reward</option>
                      {REWARD_OPTIONS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => void handleInspectorIssueScratch(inspectedCustomer)}
                      className="min-h-[38px] px-3.5 rounded-lg bg-[#1F1419] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      Send Scratch Card
                    </button>
                  </div>
                </div>
              </div>

              {/* Customer Coupons & Scratch Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#7A626D]">
                    Customer Coupons ({data.coupons.filter((c) => c.customerId === inspectedCustomer.id).length})
                  </h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {data.coupons
                      .filter((c) => c.customerId === inspectedCustomer.id || c.customerPhone === inspectedCustomer.phone)
                      .map((cp) => (
                        <div key={cp.code} className="rounded-lg border border-[#1F1419]/10 p-2.5 text-xs flex justify-between">
                          <div>
                            <p className="font-mono font-bold text-[#C2185B]">{cp.code}</p>
                            <p className="text-[#5C4650]">{cp.shortLabel}</p>
                          </div>
                          <span className="font-semibold text-[#1F1419]">
                            {cp.redeemed ? 'Used' : cp.expiryDate < todayPlus(0) ? 'Expired' : 'Active'}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#7A626D]">
                    Scratch Cards ({(data.scratchCards || []).filter((s) => s.customerId === inspectedCustomer.id).length})
                  </h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {(data.scratchCards || [])
                      .filter((s) => s.customerId === inspectedCustomer.id)
                      .map((sc) => (
                        <div key={sc.id} className="rounded-lg border border-[#1F1419]/10 p-2.5 text-xs flex justify-between">
                          <div>
                            <p className="font-mono font-bold text-[#1F1419]">{sc.scratchCardCode}</p>
                            <p className="text-[#5C4650]">{sc.rewardValue}</p>
                          </div>
                          <span className="font-semibold text-[#C2185B]">{sc.status}</span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              {/* Purchase History & Recent Customer Activity */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#7A626D]">Purchase History</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {data.purchases
                      .filter((p) => p.customerId === inspectedCustomer.id || p.customerPhone === inspectedCustomer.phone)
                      .map((p) => (
                        <div key={p.id} className="rounded-lg border border-[#1F1419]/10 p-2.5 text-xs flex justify-between">
                          <div>
                            <p className="font-semibold text-[#1F1419]">{p.itemsSummary}</p>
                            <p className="text-[#7A626D]">{p.invoiceNumber || p.id}</p>
                          </div>
                          <strong className="text-[#15803D] tabular-nums">₹{p.amount}</strong>
                        </div>
                      ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#7A626D]">Customer Activity &amp; Alerts</h4>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {(data.notifications || [])
                      .filter((n) => n.customerId === inspectedCustomer.id)
                      .map((n) => (
                        <div key={n.id} className="rounded-lg border border-[#1F1419]/10 p-2.5 text-xs">
                          <p className="font-semibold text-[#1F1419]">{n.title}</p>
                          <p className="text-[#5C4650]">{n.message}</p>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Verify Desk Scratch Card Confirmation Dialog */}
      {scConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Scratch Card Redemption"
        >
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="font-display text-lg font-bold text-[#1F1419]">Confirm Single-Use Redemption</h3>
            <p className="text-sm text-[#5C4650]">
              Are you sure you want to redeem this scratch card? This action cannot be reversed.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={scRedeeming}
                onClick={() => setScConfirmOpen(false)}
                className="min-h-[40px] px-4 rounded-lg border border-[#1F1419]/20 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={scRedeeming}
                onClick={() => void executeConfirmedScratchRedeem()}
                className="min-h-[40px] px-4 rounded-lg bg-[#0F6E3D] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {scRedeeming ? 'Redeeming...' : 'Yes, Confirm Redemption'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
