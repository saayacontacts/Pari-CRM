import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, Download, Gift, MessageCircle, RefreshCw, X } from 'lucide-react';
import { api } from '../api.ts';
import { ROTATING_BIG_SALE_OFFERS } from '../data/rotatingOffers.ts';
import { getCopy } from '../i18n.ts';
import type { Coupon, Language, PublicConfig, ScratchCard, StoreSettings } from '../types.ts';
import {
  downloadScratchCardQrPng,
  shareScratchCardImageOnWhatsApp,
  type ScratchCardImageAsset,
} from '../utils/scratchQrExport.ts';
import { BrandLogo } from './BrandLogo.tsx';
import { ScratchCardQrBadge } from './ScratchCardQrBadge.tsx';
import primeMemberCollectionImg from '../assets/images/prime_member_collection_1797705084004.jpg';
import primeScratchEnvelopeImg from '../assets/images/prime_scratch_envelope_1797705070183.jpg';

interface ScratchCardPageProps {
  lang: Language;
  cardCode: string;
  onGoRegister: () => void;
  rotatingOffers?: boolean;
  publicConfig?: PublicConfig | null;
}

const ROTATING_STORAGE_KEY = 'pari_rotating_scratch_deck_v1';

function shuffleIndices(count: number, avoidFirst?: number): number[] {
  const arr = Array.from({ length: count }, (_, idx) => idx);
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  if (avoidFirst !== undefined && arr.length > 1 && arr[0] === avoidFirst) {
    const swapIdx = 1 + Math.floor(Math.random() * (arr.length - 1));
    [arr[0], arr[swapIdx]] = [arr[swapIdx], arr[0]];
  }
  return arr;
}

function drawNextRotatingIndex(fallbackLast?: number): number {
  const total = ROTATING_BIG_SALE_OFFERS.length;
  try {
    const raw = window.localStorage.getItem(ROTATING_STORAGE_KEY);
    let state: { deck: number[]; last: number | null } = { deck: [], last: null };
    if (raw) {
      const parsed = JSON.parse(raw) as { deck?: unknown; last?: unknown };
      if (Array.isArray(parsed.deck)) {
        state.deck = parsed.deck.filter(
          (n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < total
        );
      }
      if (typeof parsed.last === 'number' && parsed.last >= 0 && parsed.last < total) {
        state.last = parsed.last;
      }
    }
    const last = fallbackLast ?? state.last ?? undefined;
    let deck = state.deck.length > 0 ? [...state.deck] : shuffleIndices(total, last);
    let next = deck.shift()!;
    if (last !== undefined && next === last && total > 1) {
      deck = shuffleIndices(total, last);
      next = deck.shift()!;
    }
    window.localStorage.setItem(ROTATING_STORAGE_KEY, JSON.stringify({ deck, last: next }));
    return next;
  } catch {
    const candidates = Array.from({ length: total }, (_, idx) => idx).filter(
      (idx) => idx !== fallbackLast
    );
    return candidates[Math.floor(Math.random() * candidates.length)] ?? 0;
  }
}

function buildRotatingCoupon(index: number): Coupon {
  const offer = ROTATING_BIG_SALE_OFFERS[index % ROTATING_BIG_SALE_OFFERS.length];
  const today = new Date();
  const expiry = new Date(today);
  expiry.setDate(today.getDate() + 30);
  const toIso = (d: Date) => d.toISOString().slice(0, 10);

  return {
    code: offer.code,
    customerId: 'OFFER-POOL',
    customerName: 'Pari Collection Shopper',
    customerPhone: '',
    rewardId: offer.rewardId,
    rewardTitle: offer.rewardTitle,
    shortLabel: offer.shortLabel,
    discountType: offer.discountType,
    discountValue: offer.discountValue,
    minSpend: offer.minSpend,
    maximumDiscount: offer.maxDiscount,
    issuedAt: toIso(today),
    expiryDate: toIso(expiry),
    status: 'Active',
    scratched: false,
    scratchedAt: null,
    redeemed: false,
    redeemedAt: null,
    redeemedBy: null,
    billAmount: null,
    campaignId: 'BIG-SALE-ROTATING-10',
  };
}

const SCRATCH_THRESHOLD = 40;

function formatDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function ScratchCardPage({
  lang,
  cardCode,
  onGoRegister,
  rotatingOffers = false,
  publicConfig = null,
}: ScratchCardPageProps) {
  const t = getCopy(lang);
  const [rotatingIndex, setRotatingIndex] = useState<number>(() =>
    rotatingOffers ? drawNextRotatingIndex() : 0
  );
  const [drawVersion, setDrawVersion] = useState(0);
  const [coupon, setCoupon] = useState<Coupon | null>(() =>
    rotatingOffers ? buildRotatingCoupon(rotatingIndex) : null
  );
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(!rotatingOffers);
  const [error, setError] = useState<string | null>(null);

  const [scratchPct, setScratchPct] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrZoomOpen, setQrZoomOpen] = useState(false);
  const [downloadingQr, setDownloadingQr] = useState(false);
  const [sharingWhatsApp, setSharingWhatsApp] = useState(false);
  const [sharePreview, setSharePreview] = useState<ScratchCardImageAsset | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const confettiRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const moveTicksRef = useRef(0);
  const revealedRef = useRef(false);

  useEffect(() => {
    if (!rotatingOffers || !publicConfig) return;
    setSettings({
      shopName: publicConfig.shopName,
      shopTagline: publicConfig.shopTagline,
      whatsappShopNumber: publicConfig.whatsappShopNumber,
      contactNumber: publicConfig.contactNumber,
      businessEmail: publicConfig.businessEmail,
      storeAddress: publicConfig.storeAddress,
      openingHours: publicConfig.openingHours,
      footerLogoUrl: publicConfig.footerLogoUrl,
      defaultExpiryDays: 30,
      scratchThreshold: SCRATCH_THRESHOLD,
      gasConfigured: false,
    });
  }, [rotatingOffers, publicConfig]);

  useEffect(() => {
    if (rotatingOffers) {
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getPublicCard(cardCode)
      .then((res) => {
        if (cancelled) return;
        setCoupon(res.coupon);
        setSettings(res.settings);
        const alreadyRevealed = Boolean(res.coupon.scratched);
        setRevealed(alreadyRevealed);
        revealedRef.current = alreadyRevealed;
        setScratchPct(alreadyRevealed ? 100 : 0);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load scratch card.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [cardCode, rotatingOffers]);

  const handleNextRotatingCard = useCallback(() => {
    if (!rotatingOffers) return;
    const nextIdx = drawNextRotatingIndex(rotatingIndex);
    setRotatingIndex(nextIdx);
    setCoupon(buildRotatingCoupon(nextIdx));
    revealedRef.current = false;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    moveTicksRef.current = 0;
    setRevealed(false);
    setScratchPct(0);
    setCopied(false);
    setDrawVersion((v) => v + 1);
  }, [rotatingOffers, rotatingIndex]);

  const drawMetallicCoating = useCallback(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas || revealedRef.current) return;

    const rect = stage.getBoundingClientRect();
    const width = Math.max(Math.round(rect.width), 280);
    const height = Math.max(Math.round(rect.height), 360);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = width * dpr;
    canvas.height = height * dpr;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';

    const silverGrad = ctx.createLinearGradient(0, 0, width, height);
    silverGrad.addColorStop(0, '#c7ccd3');
    silverGrad.addColorStop(0.22, '#eff2f6');
    silverGrad.addColorStop(0.45, '#b2b8c2');
    silverGrad.addColorStop(0.7, '#f7f8fa');
    silverGrad.addColorStop(0.88, '#c2c8d1');
    silverGrad.addColorStop(1, '#dfe3e8');
    ctx.fillStyle = silverGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    for (let y = 3; y < height; y += 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const sheen = ctx.createLinearGradient(width * 0.1, 0, width * 0.9, height);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.48, 'rgba(255,255,255,0.34)');
    sheen.addColorStop(0.54, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(92,98,108,0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(14, 14, width - 28, height - 28);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#3b242d';
    ctx.font = '700 22px "Playfair Display", Georgia, serif';
    ctx.fillText('PARI COLLECTION', width / 2, height * 0.34);

    ctx.fillStyle = '#5a434d';
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(t.scratchCardSubtitle, width / 2, height * 0.44);

    ctx.strokeStyle = 'rgba(194,24,91,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 44, height * 0.51);
    ctx.lineTo(width / 2 + 44, height * 0.51);
    ctx.stroke();

    ctx.fillStyle = '#8e1042';
    ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(t.scratchPrompt, width / 2, height * 0.6);

    ctx.fillStyle = '#545b66';
    ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(t.scratchHint, width / 2, height * 0.69);
  }, [t.scratchCardSubtitle, t.scratchHint, t.scratchPrompt]);

  useEffect(() => {
    if (!loading && coupon && !revealed) {
      const raf = requestAnimationFrame(() => drawMetallicCoating());
      const handleResize = () => drawMetallicCoating();
      window.addEventListener('resize', handleResize);
      return () => {
        cancelAnimationFrame(raf);
        window.removeEventListener('resize', handleResize);
      };
    }
  }, [loading, coupon, revealed, drawVersion, drawMetallicCoating]);

  const fireConfetti = useCallback(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = confettiRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ['#C2185B', '#F5B700', '#FFFFFF', '#F48FB1', '#FFD54F'];
    const particles = Array.from({ length: 80 }, () => ({
      x: window.innerWidth * (0.25 + Math.random() * 0.5),
      y: window.innerHeight * 0.34,
      vx: (Math.random() - 0.5) * 11,
      vy: -Math.random() * 11 - 3,
      size: 6 + Math.random() * 6,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.25,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1,
    }));

    let frames = 0;
    function tick() {
      frames += 1;
      ctx!.clearRect(0, 0, window.innerWidth, window.innerHeight);
      let alive = 0;
      for (const p of particles) {
        p.vy += 0.32;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        if (frames > 60) p.alpha = Math.max(0, p.alpha - 0.025);
        if (p.alpha > 0 && p.y < window.innerHeight + 30) {
          alive += 1;
          ctx!.save();
          ctx!.globalAlpha = p.alpha;
          ctx!.translate(p.x, p.y);
          ctx!.rotate(p.rot);
          ctx!.fillStyle = p.color;
          ctx!.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
          ctx!.restore();
        }
      }
      if (alive > 0 && frames < 140) {
        requestAnimationFrame(tick);
      } else {
        ctx!.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    }
    requestAnimationFrame(tick);
  }, []);

  const triggerReveal = useCallback(async () => {
    if (revealedRef.current || !coupon) return;
    revealedRef.current = true;
    setRevealed(true);
    setScratchPct(100);
    fireConfetti();
    if (rotatingOffers) return;
    try {
      const updated = await api.markCardScratched(coupon.code);
      setCoupon(updated.coupon);
    } catch {
      // UI still stays revealed smoothly
    }
  }, [coupon, fireConfetti, rotatingOffers]);

  function eraseAt(x: number, y: number) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';

    const radius = 23;
    const last = lastPointRef.current;
    if (last) {
      const dx = x - last.x;
      const dy = y - last.y;
      const dist = Math.hypot(dx, dy);
      const steps = Math.max(1, Math.ceil(dist / 6));
      for (let i = 0; i <= steps; i += 1) {
        ctx.beginPath();
        ctx.arc(last.x + (dx * i) / steps, last.y + (dy * i) / steps, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    lastPointRef.current = { x, y };
  }

  function measureScratched(): number {
    const canvas = canvasRef.current;
    if (!canvas || canvas.width === 0 || canvas.height === 0) return 0;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return 0;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let cleared = 0;
    let total = 0;
    for (let i = 3; i < data.length; i += 4 * 16) {
      total += 1;
      if (data[i] < 128) cleared += 1;
    }
    return total ? Math.round((cleared / total) * 100) : 0;
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (revealedRef.current || !canvasRef.current) return;
    isDrawingRef.current = true;
    lastPointRef.current = null;
    canvasRef.current.setPointerCapture(e.pointerId);
    const rect = canvasRef.current.getBoundingClientRect();
    eraseAt(e.clientX - rect.left, e.clientY - rect.top);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawingRef.current || revealedRef.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    eraseAt(e.clientX - rect.left, e.clientY - rect.top);
    moveTicksRef.current += 1;
    if (moveTicksRef.current % 5 === 0) {
      const pct = measureScratched();
      setScratchPct(pct);
      if (pct >= SCRATCH_THRESHOLD) {
        isDrawingRef.current = false;
        void triggerReveal();
      }
    }
  }

  function handlePointerEnd() {
    if (!isDrawingRef.current || revealedRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    const pct = measureScratched();
    setScratchPct(pct);
    if (pct >= SCRATCH_THRESHOLD) {
      void triggerReveal();
    }
  }

  async function handleCopyCode() {
    if (!coupon) return;
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted frame
    }
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-[#5C4650]">
        Loading your Pari Collection scratch card...
      </div>
    );
  }

  if (error || !coupon) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#1F1419] mb-2">Card Not Found</h1>
        <p className="text-sm text-[#5C4650] mb-6">{error || 'This scratch card code could not be located.'}</p>
        <button
          type="button"
          onClick={onGoRegister}
          className="min-h-[44px] px-6 py-2.5 rounded-lg bg-[#C2185B] text-white text-sm font-semibold cursor-pointer"
        >
          Join Prime Membership for a New Card
        </button>
      </div>
    );
  }

  const whatsAppShareUrl = `https://wa.me/?text=${encodeURIComponent(
    [
      '*PARI COLLECTION — Lucky Shopping Reward*',
      'Congratulations! My Pari Collection gift is ready!',
      '',
      `Reward: *${coupon.rewardTitle}*`,
      `Coupon Code: *${coupon.code}*`,
      `Minimum Shopping: ₹${coupon.minSpend}`,
      `Valid Until: ${formatDate(coupon.expiryDate)}`,
      'Redemption: *Offline Store Only*',
      '',
      settings?.storeAddress ? `Store: ${settings.storeAddress}` : 'Visit Pari Collection store to redeem!',
    ].join('\n')
  )}`;

  const isExpired = coupon.expiryDate < new Date().toISOString().slice(0, 10);
  const verificationQrValue = coupon.qrToken || coupon.code;

  function buildExportCard(): ScratchCard {
    return {
      id: coupon!.id || coupon!.code,
      customerId: coupon!.customerId,
      customerName: coupon!.customerName,
      scratchCardCode: coupon!.code,
      qrToken: verificationQrValue,
      rewardId: coupon!.rewardId,
      rewardType: coupon!.discountType || 'flat',
      rewardValue: coupon!.shortLabel,
      rewardTitle: coupon!.rewardTitle,
      minPurchase: coupon!.minSpend,
      maxDiscount: coupon!.maximumDiscount || 0,
      status: coupon!.redeemed ? 'Redeemed' : isExpired ? 'Expired' : revealed ? 'Scratched' : 'Available',
      issuedAt: coupon!.issuedAt,
      expiryDate: coupon!.expiryDate,
      scratchedAt: coupon!.scratchedAt,
      redeemedAt: coupon!.redeemedAt,
    };
  }

  async function handleDownloadQr() {
    if (!coupon) return;
    setDownloadingQr(true);
    try {
      await downloadScratchCardQrPng(buildExportCard(), settings?.shopName || 'Pari Collection');
    } finally {
      setDownloadingQr(false);
    }
  }

  async function handleShareWhatsAppImage(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    if (!coupon || sharingWhatsApp) return;
    setSharingWhatsApp(true);
    const captionText = [
      '*PARI COLLECTION — Lucky Shopping Reward*',
      'Congratulations! My Pari Collection gift is ready!',
      '',
      `Reward: *${coupon.rewardTitle}*`,
      `Coupon Code: *${coupon.code}*`,
      `Minimum Shopping: ₹${coupon.minSpend.toLocaleString('en-IN')}`,
      `Valid Until: ${formatDate(coupon.expiryDate)}`,
      'Redemption: *Offline Store Only*',
      '',
      settings?.storeAddress ? `Store: ${settings.storeAddress}` : 'Visit Pari Collection store to redeem!',
    ].join('\n');
    try {
      const result = await shareScratchCardImageOnWhatsApp(
        buildExportCard(),
        captionText,
        settings?.shopName || 'Pari Collection'
      );
      if (result.mode === 'downloaded' && result.asset) {
        setSharePreview(result.asset);
      }
    } finally {
      setSharingWhatsApp(false);
    }
  }

  return (
    <section className="py-8 md:py-14 bg-gradient-to-b from-[#FFFCFA] to-white border-b border-[#1F1419]/8 relative">
      <canvas ref={confettiRef} className="fixed inset-0 w-full h-full pointer-events-none z-50" aria-hidden="true" />

      <div className="max-w-6xl mx-auto px-4 md:px-7 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Store Column */}
        <div className="lg:col-span-6 order-2 lg:order-1 flex flex-col justify-center">
          <h1 className="font-display text-3xl md:text-4xl lg:text-[2.65rem] font-bold text-[#1F1419] leading-[1.14] text-balance mb-3.5">
            Unwrap your pre-assigned store shopping gift
          </h1>
          <p className="text-sm md:text-base text-[#5C4650] mb-6 max-w-[52ch] leading-relaxed">
            {rotatingOffers ? (
              <>
                10 rotating big-bill festive offers — a new offer appears every time you visit or
                switch cards. Scratch at least 40% of the silver coating to reveal your coupon code.
              </>
            ) : (
              <>
                This card was prepared exclusively for{' '}
                <strong className="font-semibold text-[#1F1419]">{coupon.customerName}</strong>.
                Scratch at least 40% of the silver coating to reveal your unique coupon code.
              </>
            )}
          </p>

          {/* Editorial Photo Showcase */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 mb-6">
            <div className="sm:col-span-7 relative rounded-2xl overflow-hidden border border-[#F0D78C] bg-[#1F1419] aspect-[4/3]">
              <img
                src={primeScratchEnvelopeImg}
                alt="Wax-sealed boutique envelope and brushed-silver scratch foil card"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#1F1419]/80 via-[#1F1419]/20 to-transparent"
                aria-hidden="true"
              />
              <div className="absolute inset-x-0 bottom-0 p-3.5 flex items-center gap-2.5 text-white">
                <span
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-300 ${
                    revealed ? 'bg-[#FFF9E6] text-[#C2185B] scale-105' : 'bg-[#C2185B] text-[#FFD54F]'
                  }`}
                >
                  <Gift className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold leading-tight">
                    {revealed ? 'Reward unwrapped' : 'Sealed store gift inside'}
                  </p>
                  <p className="text-[11px] text-white/80 truncate">
                    {revealed ? 'Present code at checkout counter' : 'Scratch card on the right to reveal'}
                  </p>
                </div>
              </div>
            </div>

            <div className="sm:col-span-5 rounded-2xl overflow-hidden border border-[#1F1419]/10 bg-[#FFF3F7] aspect-[4/3] sm:aspect-auto">
              <img
                src={primeMemberCollectionImg}
                alt="Pari Collection blush Banarasi silk saree, embroidered kurta, and gold jhumkas"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          {/* Hairline-Separated Redemption Steps */}
          <div className="divide-y divide-[#1F1419]/8 border-y border-[#1F1419]/8 mb-5 text-sm">
            <div className="py-2.5 flex items-baseline gap-3">
              <span className="text-xs font-bold text-[#C2185B] tabular-nums shrink-0">01.</span>
              <p className="text-[#5C4650]">
                <strong className="font-semibold text-[#1F1419]">Scratch the silver seal</strong> to
                uncover your pre-assigned coupon code.
              </p>
            </div>
            <div className="py-2.5 flex items-baseline gap-3">
              <span className="text-xs font-bold text-[#C2185B] tabular-nums shrink-0">02.</span>
              <p className="text-[#5C4650]">
                <strong className="font-semibold text-[#1F1419]">Show at store counter</strong> during
                offline billing before the expiry date.
              </p>
            </div>
            <div className="py-2.5 flex items-baseline gap-3">
              <span className="text-xs font-bold text-[#C2185B] tabular-nums shrink-0">03.</span>
              <p className="text-[#5C4650]">
                <strong className="font-semibold text-[#1F1419]">Instant member savings</strong> on
                sarees, kurtis, suits &amp; festive wear.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#7A626D]">
              <span>{t.offlineOnlyLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Issued {formatDate(coupon.issuedAt)}</span>
              <span aria-hidden="true">·</span>
              <span>Single-Use</span>
            </div>

            <button
              type="button"
              onClick={onGoRegister}
              className="min-h-[40px] px-4 rounded-xl bg-[#C2185B] hover:bg-[#A01149] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Claim My Own Card</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Right Interactive Scratch Card */}
        <div className="lg:col-span-6 order-1 lg:order-2 flex justify-center">
          <div className="w-full max-w-[480px] bg-white border border-[#F3CDDB] rounded-3xl p-5 md:p-6 shadow-lg shadow-[#C2185B]/10">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <BrandLogo src={settings?.footerLogoUrl} size="sm" alt={settings?.shopName || 'Pari Collection'} />
                <div>
                  <span className="font-display text-lg font-bold text-[#C2185B] block leading-tight">
                    PARI COLLECTION
                  </span>
                  <span className="text-xs font-medium text-[#5C4650]">
                    {rotatingOffers
                      ? `Big Sale Offer · Card ${rotatingIndex + 1} of ${ROTATING_BIG_SALE_OFFERS.length}`
                      : t.scratchCardSubtitle}
                  </span>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-[#FFF9E6] border border-[#F0D78C] text-[11px] font-bold text-[#634400] whitespace-nowrap">
                {t.offlineOnlyLabel}
              </span>
            </div>

            <div
              ref={stageRef}
              className="relative w-full min-h-[370px] rounded-2xl overflow-hidden border border-[#F0D78C] bg-gradient-to-br from-[#FFF9FC] via-white to-[#FFFBEF] select-none"
            >
              {/* Revealed Reward Layer */}
              <div className="relative z-0 min-h-[370px] p-5 flex flex-col justify-between gap-3 text-center" aria-live="polite">
                <p className="text-sm font-bold text-[#C2185B] text-balance">{t.congratsBanner}</p>

                <div>
                  <span className="font-display text-3xl font-bold text-[#1F1419] block leading-tight">
                    {coupon.shortLabel}
                  </span>
                  <h2 className="text-sm font-semibold text-[#5C4650] mt-1">{coupon.rewardTitle}</h2>
                </div>

                <div className="bg-white border border-dashed border-[#C2185B] rounded-xl p-3.5 text-left">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#1F1419]/10">
                    <div>
                      <span className="text-[11px] text-[#7A626D] block">{t.couponCodeLabel}</span>
                      <span className="font-mono text-lg font-bold text-[#C2185B] tabular-nums">{coupon.code}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#1F1419]/20 text-xs font-semibold text-[#1F1419] hover:border-[#C2185B] hover:text-[#C2185B] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? 'Copied' : t.copyCodeBtn}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-2.5 text-xs">
                    <div>
                      <span className="text-[#7A626D] block">{t.minSpendLabel}</span>
                      <strong className="text-[#1F1419] text-sm tabular-nums">
                        ₹{coupon.minSpend.toLocaleString('en-IN')}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#7A626D] block">{t.validUntilLabel}</span>
                      <strong className="text-[#1F1419] text-sm tabular-nums">{formatDate(coupon.expiryDate)}</strong>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-[#1F1419]/10 text-xs font-semibold flex flex-wrap items-center justify-between gap-1">
                    {coupon.redeemed ? (
                      <span className="text-[#A11A2B]">
                        Already Redeemed · {coupon.redeemedBy || 'Store Counter'}
                      </span>
                    ) : isExpired ? (
                      <span className="text-[#7A4F00]">Coupon Expired</span>
                    ) : (
                      <span className="text-[#0F6E3D]">Ready to Redeem at Counter · Single-Use</span>
                    )}
                    {coupon.maximumDiscount ? (
                      <span className="text-[#7A626D] tabular-nums">Max ₹{coupon.maximumDiscount}</span>
                    ) : null}
                  </div>
                </div>

                <a
                  href={whatsAppShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => void handleShareWhatsAppImage(e)}
                  aria-disabled={sharingWhatsApp}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-lg bg-[#128C4A] text-white text-sm font-semibold hover:bg-[#0E723C] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{sharingWhatsApp ? 'Preparing Card Image...' : t.shareWhatsAppBtn}</span>
                </a>
              </div>

              {/* Silver Metallic Scratch Canvas */}
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerEnd}
                onPointerCancel={handlePointerEnd}
                className={`absolute inset-0 w-full h-full z-10 touch-none cursor-crosshair transition-opacity duration-500 ${
                  revealed ? 'opacity-0 pointer-events-none' : 'opacity-100'
                }`}
                aria-label="Scratch silver coating to reveal your Pari Collection reward"
              />
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between text-xs font-medium text-[#5C4650] mb-1.5">
                <span>{revealed ? 'Reward unlocked' : 'Scratch at least 40% to unlock'}</span>
                <span className="font-bold text-[#C2185B] tabular-nums">{scratchPct}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#FDE6EF] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#C2185B] to-[#F5B700] transition-all duration-150"
                  style={{ width: `${Math.min(100, scratchPct)}%` }}
                />
              </div>

              {/* Always-Visible Unique Staff Verification QR Strip */}
              <div className="mt-3.5 rounded-xl bg-[#FFFCFA] border border-[#F3CDDB] p-3 flex items-center gap-3">
                <ScratchCardQrBadge
                  qrValue={verificationQrValue}
                  size="sm"
                  label={`Enlarge QR code for ${coupon.code}`}
                  onClick={() => setQrZoomOpen(true)}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#1F1419] leading-tight">
                    Unique Verification QR
                  </p>
                  <p className="text-[11px] text-[#5C4650] mt-0.5 leading-snug">
                    Scan from Admin, Super Admin or Cashier account to verify.
                  </p>
                  <p className="font-mono text-[11px] font-semibold text-[#C2185B] mt-1 tabular-nums truncate">
                    {coupon.code}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDownloadQr()}
                  disabled={downloadingQr}
                  className="min-h-[36px] px-2.5 rounded-lg bg-[#FFF9E6] border border-[#F0D78C] text-[11px] font-semibold text-[#634400] hover:bg-[#FDF0C8] inline-flex items-center gap-1 shrink-0 disabled:opacity-50 cursor-pointer"
                  title="Download QR Code PNG"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{downloadingQr ? 'Saving' : 'Save'}</span>
                </button>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-[#7A626D]">
                {rotatingOffers ? (
                  <button
                    type="button"
                    onClick={handleNextRotatingCard}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#1F1419] hover:text-[#C2185B] py-1 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{revealed ? 'Try Next Offer Card' : 'Switch Card'}</span>
                  </button>
                ) : (
                  <span>Valid at Pari Collection offline store only</span>
                )}

                {!revealed ? (
                  <button
                    type="button"
                    onClick={() => void triggerReveal()}
                    className="font-semibold text-[#C2185B] underline underline-offset-2 py-1 cursor-pointer"
                  >
                    {t.tapToRevealBtn}
                  </button>
                ) : rotatingOffers ? (
                  <span className="tabular-nums">
                    {ROTATING_BIG_SALE_OFFERS.length} rotating big-bill offers
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      {qrZoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1419]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Scratch Card Verification QR Code"
          onClick={() => setQrZoomOpen(false)}
        >
          <div
            className="bg-white w-full max-w-sm rounded-2xl border border-[#F0D78C] shadow-xl p-5 space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#1F1419]">
                Staff Verification QR
              </h3>
              <button
                type="button"
                onClick={() => setQrZoomOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5C4650] hover:bg-[#FCE4EC]/60 cursor-pointer"
                aria-label="Close QR preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-center">
              <ScratchCardQrBadge qrValue={verificationQrValue} size="lg" />
            </div>
            <div>
              <p className="font-mono text-sm font-bold text-[#C2185B] tabular-nums">{coupon.code}</p>
              <p className="text-xs text-[#5C4650] mt-1">
                Scan directly using Admin, Super Admin, or Cashier account to verify this card.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleDownloadQr()}
              disabled={downloadingQr}
              className="w-full min-h-[42px] rounded-xl bg-[#C2185B] hover:bg-[#A01149] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{downloadingQr ? 'Saving QR Pass...' : 'Download QR Code PNG'}</span>
            </button>
          </div>
        </div>
      )}
      {sharePreview && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1419]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Share Scratch Card Image on WhatsApp"
          onClick={() => setSharePreview(null)}
        >
          <div
            className="bg-white w-full max-w-sm rounded-2xl border border-[#F0D78C] shadow-xl p-5 space-y-4 text-center max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#1F1419]">
                Reward Card Image Ready
              </h3>
              <button
                type="button"
                onClick={() => setSharePreview(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5C4650] hover:bg-[#FCE4EC]/60 cursor-pointer"
                aria-label="Close share preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl overflow-hidden border border-[#F3CDDB] bg-[#FFFDF8]">
              <img
                src={sharePreview.dataUrl}
                alt={`Pari Collection scratch card reward image with QR code for ${coupon.code}`}
                className="w-full h-auto object-contain"
              />
            </div>
            <p className="text-xs text-[#5C4650] leading-relaxed">
              Your scratch card image (with unique QR code) has been saved. Open WhatsApp and attach it to share!
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <a
                href={whatsAppShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-4 rounded-xl bg-[#128C4A] hover:bg-[#0E723C] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Open WhatsApp</span>
              </a>
              <a
                href={sharePreview.dataUrl}
                download={sharePreview.fileName}
                className="min-h-[42px] px-4 rounded-xl bg-[#FFF9E6] border border-[#F0D78C] text-[#634400] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Save Image</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
