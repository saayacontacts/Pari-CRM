import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Gift,
  MessageCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import { api } from '../../api.ts';
import type { Coupon, Customer, CustomerSegment, RewardId, StoreSettings } from '../../types.ts';

interface WhatsAppStudioProps {
  customers: Customer[];
  coupons: Coupon[];
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

type BroadcastMode = 'offer' | 'scratch' | 'coupon' | 'reminder';
type CardFilter = 'ALL' | 'HAS_CARD' | 'NO_CARD';

const MODE_TEMPLATES: Record<BroadcastMode, { label: string; body: string }> = {
  offer: {
    label: 'Boutique Offer',
    body: 'Namaste {name}! Festive Offer at PARI COLLECTION: Flat boutique savings on new Silk Sarees, Kurtis & Lehengas this week. Visit our store & show your club pass!',
  },
  scratch: {
    label: 'Scratch Card',
    body: 'Namaste {name}! Your PARI COLLECTION Lucky Shopping Scratch Card ({coupon}) is ready. Tap to scratch & reveal your surprise boutique gift before {expiry}: {scratchLink}',
  },
  coupon: {
    label: 'Coupon Gift',
    body: 'Namaste {name}! Enjoy {reward} on shopping above ₹{minSpend} at PARI COLLECTION. Show Coupon Code {coupon} at our offline billing counter before {expiry}.',
  },
  reminder: {
    label: 'Unused Reminder',
    body: 'Namaste {name}! Friendly reminder: your PARI COLLECTION reward ({coupon} · {reward}) expires on {expiry}. Scratch or redeem at our store counter: {scratchLink}',
  },
};

const BULK_REWARD_OPTIONS: Array<{ id: RewardId | 'random'; label: string }> = [
  { id: 'random', label: 'Auto Weighted Random (Surprise Tier)' },
  { id: 'off50', label: '₹50 OFF on shopping above ₹499' },
  { id: 'off100', label: '₹100 OFF on shopping above ₹999' },
  { id: 'off150', label: '₹150 OFF on shopping above ₹1499' },
  { id: 'special_gift', label: 'Special Gift on shopping above ₹999' },
  { id: 'next_coupon', label: 'Next Shopping Discount Coupon (Min ₹799)' },
];

const VARIABLES = ['{name}', '{coupon}', '{reward}', '{minSpend}', '{expiry}', '{scratchLink}'];

function todayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function WhatsAppStudio({
  customers,
  coupons,
  settings,
  onRefresh,
  onNotify,
}: WhatsAppStudioProps) {
  const [segmentFilter, setSegmentFilter] = useState<'ALL' | CustomerSegment>('ALL');
  const [cardFilter, setCardFilter] = useState<CardFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [mode, setMode] = useState<BroadcastMode>('scratch');
  const [messageDraft, setMessageDraft] = useState(MODE_TEMPLATES.scratch.body);
  const [includeStoreFooter, setIncludeStoreFooter] = useState(true);

  const [bulkRewardId, setBulkRewardId] = useState<RewardId | 'random'>('random');
  const [bulkExpiry, setBulkExpiry] = useState(() => todayISO(settings.defaultExpiryDays || 14));
  const [skipIfActive, setSkipIfActive] = useState(true);
  const [issuingBulk, setIssuingBulk] = useState(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sentIds, setSentIds] = useState<Record<string, string>>({});
  const [queueIndex, setQueueIndex] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const today = todayISO(0);
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const activeCouponByCustomer = useMemo(() => {
    const map = new Map<string, Coupon>();
    for (const cp of coupons) {
      if (!cp.redeemed && cp.expiryDate >= today && !map.has(cp.customerId)) {
        map.set(cp.customerId, cp);
      }
    }
    return map;
  }, [coupons, today]);

  const optInCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return customers.filter((c) => {
      if (!c.whatsappOptIn) return false;
      if (segmentFilter !== 'ALL' && c.segment !== segmentFilter) return false;
      const hasCard = activeCouponByCustomer.has(c.id);
      if (cardFilter === 'HAS_CARD' && !hasCard) return false;
      if (cardFilter === 'NO_CARD' && hasCard) return false;
      if (q) {
        const match =
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          c.city.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [customers, segmentFilter, cardFilter, searchQuery, activeCouponByCustomer]);

  // Keep selectedIds synced cleanly with valid filtered customers by default
  useEffect(() => {
    const visibleIds = new Set(optInCustomers.map((c) => c.id));
    setSelectedIds((prev) => {
      if (prev.length === 0) return optInCustomers.map((c) => c.id);
      const retained = prev.filter((id) => visibleIds.has(id));
      return retained.length > 0 ? retained : optInCustomers.map((c) => c.id);
    });
    setQueueIndex(0);
  }, [optInCustomers]);

  const selectedCustomers = useMemo(() => {
    const selSet = new Set(selectedIds);
    return optInCustomers.filter((c) => selSet.has(c.id));
  }, [optInCustomers, selectedIds]);

  const safeQueueIndex = selectedCustomers.length > 0 ? Math.min(queueIndex, selectedCustomers.length - 1) : 0;
  const currentQueueCustomer = selectedCustomers[safeQueueIndex] || null;
  const sentInSelectionCount = selectedCustomers.filter((c) => Boolean(sentIds[c.id])).length;

  function handleModeChange(nextMode: BroadcastMode) {
    setMode(nextMode);
    setMessageDraft(MODE_TEMPLATES[nextMode].body);
  }

  function appendVariable(token: string) {
    setMessageDraft((prev) => (prev.endsWith(' ') || prev.length === 0 ? `${prev}${token}` : `${prev} ${token}`));
  }

  function buildPersonalizedText(customer: Customer): string {
    const openCoupon = activeCouponByCustomer.get(customer.id);
    const scratchLink = openCoupon
      ? `${origin}/?route=scratch&card=${encodeURIComponent(openCoupon.code)}`
      : `${origin}/?route=register`;

    let text = messageDraft
      .replace(/\{name\}/g, customer.name)
      .replace(/\{coupon\}/g, openCoupon ? openCoupon.code : 'CLUB-OFFER')
      .replace(/\{reward\}/g, openCoupon ? openCoupon.shortLabel : 'Festive Boutique Offer')
      .replace(/\{minSpend\}/g, openCoupon ? String(openCoupon.minSpend) : '499')
      .replace(/\{expiry\}/g, openCoupon ? openCoupon.expiryDate : bulkExpiry)
      .replace(/\{scratchLink\}/g, scratchLink);

    if (includeStoreFooter) {
      text = `${text}\n\n${settings.shopName} · ${settings.storeAddress}\n(Offline Store Only)`;
    }
    return text;
  }

  function buildWaUrl(customer: Customer): string {
    const digits = customer.phone.replace(/\D/g, '');
    const text = buildPersonalizedText(customer);
    return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
  }

  function toggleCustomerSelection(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function markAsSent(customerId: string, advance = false) {
    const stamp = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    setSentIds((prev) => ({ ...prev, [customerId]: stamp }));
    if (advance && selectedCustomers.length > 0) {
      setQueueIndex((prev) => (prev + 1 < selectedCustomers.length ? prev + 1 : prev));
    }
  }

  async function handleCopyText(id: string, text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
      onNotify(label);
    } catch {
      onNotify('Copy blocked by browser clipboard permissions.');
    }
  }

  async function handleBulkIssueCards() {
    if (selectedCustomers.length === 0) {
      onNotify('Select at least one customer first.');
      return;
    }
    setIssuingBulk(true);
    try {
      const res = await api.bulkIssueCoupons({
        customerIds: selectedCustomers.map((c) => c.id),
        rewardId: bulkRewardId,
        expiryDate: bulkExpiry,
        skipIfActive,
      });
      await onRefresh();
      if (res.issued.length > 0) {
        onNotify(
          `Assigned ${res.issued.length} scratch card${res.issued.length === 1 ? '' : 's'}${
            res.skippedCount > 0 ? ` (${res.skippedCount} skipped)` : ''
          }. Ready to send via WhatsApp.`
        );
      } else {
        onNotify(`All ${res.skippedCount} selected customers already have an active coupon.`);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Bulk card assignment failed.');
    } finally {
      setIssuingBulk(false);
    }
  }

  function exportBulkWhatsAppCsv() {
    if (selectedCustomers.length === 0) {
      onNotify('Select at least one customer to export.');
      return;
    }
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Name',
      'Phone',
      'Segment',
      'CouponCode',
      'Reward',
      'MinSpend',
      'ExpiryDate',
      'ScratchCardLink',
      'PersonalizedMessage',
      'WhatsAppClickToChatURL',
    ];
    const rows = selectedCustomers.map((c) => {
      const cp = activeCouponByCustomer.get(c.id);
      const link = cp ? `${origin}/?route=scratch&card=${cp.code}` : `${origin}/?route=register`;
      const msg = buildPersonalizedText(c);
      const wa = buildWaUrl(c);
      return [
        c.name,
        `91${c.phone}`,
        c.segment,
        cp?.code || '',
        cp?.shortLabel || 'Boutique Offer',
        cp?.minSpend || '',
        cp?.expiryDate || bulkExpiry,
        link,
        msg,
        wa,
      ]
        .map(esc)
        .join(',');
    });
    const blob = new Blob([[headers.map(esc).join(','), ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pari-whatsapp-bulk-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${selectedCustomers.length} personalized WhatsApp links to CSV.`);
  }

  return (
    <div className="space-y-6">
      {/* 1. Composer + Bulk Scratch Card / Coupon Assignment */}
      <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-[#1F1419]">
              Free Bulk WhatsApp, Offer, Scratch Card &amp; Coupon Sender
            </h2>
            <p className="text-sm text-[#5C4650] mt-1">
              Pre-assign scratch cards or coupons in bulk and send personalized offers via zero-cost WhatsApp Click-to-Chat links or WhatsApp Business Broadcast Lists.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={exportBulkWhatsAppCsv}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#FFF9E6] border border-[#F0D78C] text-xs font-semibold text-[#634400] hover:bg-[#FDF0C8] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Bulk CSV ({selectedCustomers.length})
            </button>
            <button
              type="button"
              onClick={() =>
                void handleCopyText(
                  'numbers',
                  selectedCustomers.map((c) => `+91${c.phone}`).join('\n'),
                  `Copied ${selectedCustomers.length} mobile numbers for WhatsApp Broadcast List.`
                )
              }
              className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#1F1419]/20 bg-white text-xs font-semibold text-[#1F1419] hover:border-[#C2185B] hover:text-[#C2185B] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Broadcast Numbers
            </button>
          </div>
        </div>

        {/* Message Type Selector & Editor */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5 border-t border-[#1F1419]/8">
          <div className="lg:col-span-5 space-y-4">
            <div>
              <span className="block text-xs font-semibold text-[#1F1419] mb-2">
                01. Choose Campaign Message Type
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#FFF3F7] border border-[#F3CDDB] rounded-xl">
                {(Object.keys(MODE_TEMPLATES) as BroadcastMode[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleModeChange(key)}
                    className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      mode === key ? 'bg-white text-[#C2185B] shadow-xs' : 'text-[#5C4650] hover:text-[#1F1419]'
                    }`}
                  >
                    {MODE_TEMPLATES[key].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Bulk Pre-Assign Scratch Cards & Coupons */}
            <div className="pt-4 border-t border-[#1F1419]/8 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1F1419]">
                <Gift className="w-4 h-4 text-[#C2185B]" />
                <span>02. Bulk Assign Scratch Cards / Coupons</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="bulk-reward" className="block text-[11px] font-semibold text-[#5C4650] mb-1">
                    Reward Tier
                  </label>
                  <select
                    id="bulk-reward"
                    value={bulkRewardId}
                    onChange={(e) => setBulkRewardId(e.target.value as RewardId | 'random')}
                    className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#1F1419]/20 text-xs bg-white"
                  >
                    {BULK_REWARD_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="bulk-expiry" className="block text-[11px] font-semibold text-[#5C4650] mb-1">
                    Expiry Date
                  </label>
                  <input
                    id="bulk-expiry"
                    type="date"
                    min={today}
                    value={bulkExpiry}
                    onChange={(e) => setBulkExpiry(e.target.value)}
                    className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#1F1419]/20 text-xs tabular-nums"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#5C4650] cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipIfActive}
                  onChange={(e) => setSkipIfActive(e.target.checked)}
                  className="w-4 h-4 accent-[#C2185B]"
                />
                <span>Skip customers who already have an unused active coupon</span>
              </label>

              <button
                type="button"
                disabled={issuingBulk || selectedCustomers.length === 0}
                onClick={() => void handleBulkIssueCards()}
                className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-[#C2185B] text-white text-xs font-semibold hover:bg-[#A01149] disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {issuingBulk
                  ? 'Assigning Scratch Cards...'
                  : `Assign Scratch Cards to Selected (${selectedCustomers.length})`}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="wa-draft" className="text-xs font-semibold text-[#1F1419]">
                Personalized WhatsApp Message Template
              </label>
              <div className="flex flex-wrap items-center gap-1">
                {VARIABLES.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => appendVariable(v)}
                    className="px-2 py-1 rounded bg-[#FFFCFA] border border-[#1F1419]/15 font-mono text-[11px] text-[#5C4650] hover:border-[#C2185B] hover:text-[#C2185B] cursor-pointer"
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              id="wa-draft"
              rows={4}
              value={messageDraft}
              onChange={(e) => setMessageDraft(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#1F1419]/20 text-sm focus:border-[#C2185B] focus:outline-none"
            />

            <label className="flex items-center gap-2 text-xs text-[#5C4650] cursor-pointer">
              <input
                type="checkbox"
                checked={includeStoreFooter}
                onChange={(e) => setIncludeStoreFooter(e.target.checked)}
                className="w-4 h-4 accent-[#C2185B]"
              />
              <span>Append boutique name, store address &amp; Offline Store Only footer</span>
            </label>
          </div>
        </div>
      </div>

      {/* 2. Free Guided Rapid-Send Queue */}
      <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-bold text-[#1F1419]">
              03. Guided Bulk Send Queue (100% Free Click-to-Chat)
            </h3>
            <p className="text-xs text-[#7A626D] tabular-nums mt-0.5">
              {selectedCustomers.length > 0
                ? `Customer ${safeQueueIndex + 1} of ${selectedCustomers.length} · Sent this session: ${sentInSelectionCount} · Remaining: ${
                    selectedCustomers.length - sentInSelectionCount
                  }`
                : 'Select recipients below to begin bulk sending'}
            </p>
          </div>

          {Object.keys(sentIds).length > 0 && (
            <button
              type="button"
              onClick={() => setSentIds({})}
              className="text-xs font-semibold text-[#C2185B] hover:underline whitespace-nowrap cursor-pointer"
            >
              Reset Sent Status
            </button>
          )}
        </div>

        {currentQueueCustomer ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4 border-t border-[#1F1419]/8 items-start">
            <div className="lg:col-span-5 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <strong className="text-[#1F1419]">{currentQueueCustomer.name}</strong>
                <span className="text-[#7A626D]">·</span>
                <span className="font-mono text-xs text-[#5C4650] tabular-nums">
                  +91 {currentQueueCustomer.phone}
                </span>
                <span className="text-[#7A626D]">·</span>
                <span className="text-xs font-semibold text-[#C2185B]">{currentQueueCustomer.segment}</span>
              </div>

              {(() => {
                const activeCp = activeCouponByCustomer.get(currentQueueCustomer.id);
                return activeCp ? (
                  <p className="text-xs text-[#5C4650] tabular-nums">
                    Active Card: <strong className="font-mono text-[#1F1419]">{activeCp.code}</strong> ·{' '}
                    {activeCp.shortLabel} (Min ₹{activeCp.minSpend}) · Exp {activeCp.expiryDate}
                  </p>
                ) : (
                  <p className="text-xs text-[#7A626D]">
                    No active card assigned yet — use step 02 above to assign one or send a general boutique offer.
                  </p>
                );
              })()}

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <a
                  href={buildWaUrl(currentQueueCustomer)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => markAsSent(currentQueueCustomer.id, true)}
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-[#128C4A] text-white text-xs font-semibold hover:bg-[#0E723C] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  Send on WhatsApp &amp; Next
                </a>

                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText(
                      `queue-${currentQueueCustomer.id}`,
                      buildPersonalizedText(currentQueueCustomer),
                      `Copied personalized message for ${currentQueueCustomer.name}`
                    )
                  }
                  className="min-h-[42px] px-3.5 py-2 rounded-lg border border-[#1F1419]/20 bg-white text-xs font-semibold text-[#1F1419] hover:border-[#C2185B] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  {copiedId === `queue-${currentQueueCustomer.id}` ? (
                    <Check className="w-3.5 h-3.5 text-[#0F6E3D]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Copy Msg
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous recipient"
                    disabled={safeQueueIndex === 0}
                    onClick={() => setQueueIndex((i) => Math.max(0, i - 1))}
                    className="min-h-[40px] px-2.5 rounded-lg border border-[#1F1419]/20 text-xs disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next recipient"
                    disabled={safeQueueIndex >= selectedCustomers.length - 1}
                    onClick={() => setQueueIndex((i) => Math.min(selectedCustomers.length - 1, i + 1))}
                    className="min-h-[40px] px-2.5 rounded-lg border border-[#1F1419]/20 text-xs disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#FFFCFA] border border-[#1F1419]/10 rounded-xl p-4">
              <span className="block text-[11px] font-semibold text-[#7A626D] mb-1.5">
                Live Preview for {currentQueueCustomer.name}
              </span>
              <pre className="whitespace-pre-wrap font-sans text-xs text-[#1F1419] leading-relaxed">
                {buildPersonalizedText(currentQueueCustomer)}
              </pre>
            </div>
          </div>
        ) : (
          <p className="text-sm text-[#7A626D] py-4">No recipients selected.</p>
        )}
      </div>

      {/* 3. Audience Filter + Recipient Multi-Select Checklist */}
      <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap gap-1 p-1 bg-[#FFF3F7] border border-[#F3CDDB] rounded-lg">
              {(['ALL', 'VIP', 'Repeat', 'New'] as const).map((seg) => (
                <button
                  key={seg}
                  type="button"
                  onClick={() => setSegmentFilter(seg)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    segmentFilter === seg ? 'bg-white text-[#C2185B] shadow-xs' : 'text-[#5C4650]'
                  }`}
                >
                  {seg === 'ALL' ? 'All Opt-In' : seg}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1 p-1 bg-[#FFFCFA] border border-[#1F1419]/10 rounded-lg">
              {(
                [
                  ['ALL', 'All Cards'],
                  ['HAS_CARD', 'Has Active Card'],
                  ['NO_CARD', 'Needs Card'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCardFilter(id)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    cardFilter === id ? 'bg-[#FFF3F7] text-[#C2185B]' : 'text-[#5C4650]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-56">
              <Search className="w-4 h-4 text-[#7A626D] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search customer..."
                className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-lg border border-[#1F1419]/20 text-xs"
              />
            </div>

            <button
              type="button"
              onClick={() => setSelectedIds(optInCustomers.map((c) => c.id))}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#1F1419]/20 text-xs font-semibold text-[#1F1419] hover:border-[#C2185B] whitespace-nowrap cursor-pointer"
            >
              Select All ({optInCustomers.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#1F1419]/20 text-xs font-semibold text-[#5C4650] hover:text-[#1F1419] whitespace-nowrap cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>

        {optInCustomers.length === 0 ? (
          <p className="text-sm text-[#7A626D] py-8 text-center">
            No WhatsApp opt-in customers match the active filters.
          </p>
        ) : (
          <div className="divide-y divide-[#1F1419]/8">
            {optInCustomers.map((customer) => {
              const activeCoupon = activeCouponByCustomer.get(customer.id);
              const isSelected = selectedIds.includes(customer.id);
              const sentTime = sentIds[customer.id];

              return (
                <div
                  key={customer.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleCustomerSelection(customer.id)}
                      aria-label={`Select ${customer.name}`}
                      className="w-4 h-4 mt-1 accent-[#C2185B] cursor-pointer"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <strong className="text-[#1F1419]">{customer.name}</strong>
                        <span className="text-[#7A626D]">·</span>
                        <span className="font-mono text-xs text-[#5C4650] tabular-nums">
                          +91 {customer.phone}
                        </span>
                        <span className="text-[#7A626D]">·</span>
                        <span className="text-xs font-semibold text-[#C2185B]">{customer.segment}</span>
                        {sentTime && (
                          <>
                            <span className="text-[#7A626D]">·</span>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F6E3D]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Sent at {sentTime}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-xs text-[#7A626D] mt-0.5 tabular-nums">
                        Spent ₹{customer.totalSpent} · {customer.visitCount} visits
                        {activeCoupon
                          ? ` · Card: ${activeCoupon.code} (${activeCoupon.shortLabel}, exp ${activeCoupon.expiryDate})`
                          : ' · No active scratch card'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pl-7 sm:pl-0">
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyText(
                          customer.id,
                          buildPersonalizedText(customer),
                          `Copied message for ${customer.name}`
                        )
                      }
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#1F1419]/20 text-xs font-semibold text-[#1F1419] hover:border-[#C2185B] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      {copiedId === customer.id ? (
                        <Check className="w-3.5 h-3.5 text-[#0F6E3D]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      Copy
                    </button>
                    <a
                      href={buildWaUrl(customer)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => markAsSent(customer.id, false)}
                      className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#128C4A] text-white text-xs font-semibold hover:bg-[#0E723C] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Send on WhatsApp
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
