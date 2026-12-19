import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, RotateCcw, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getCopy } from '../i18n.ts';
import { ROUTES } from '../routes.ts';
import type { Language, PublicConfig, RewardTier } from '../types.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface GuestScratchModalProps {
  open: boolean;
  onClose: () => void;
  config: PublicConfig | null;
  lang: Language;
}

const SCRATCH_THRESHOLD = 40;

const FALLBACK_TIERS: RewardTier[] = [
  {
    id: 'off50',
    shortLabel: '₹50 OFF',
    shortLabelHi: '₹50 की छूट',
    title: 'Flat ₹50 Off on In-Store Shopping',
    titleHi: 'स्टोर शॉपिंग पर ₹50 की सीधी छूट',
    minSpend: 599,
    weight: 40,
    note: 'Sample preview reward',
    noteHi: 'सैंपल प्रीव्यू उपहार',
  },
  {
    id: 'off100',
    shortLabel: '₹100 OFF',
    shortLabelHi: '₹100 की छूट',
    title: 'Flat ₹100 Off on Festive Wear',
    titleHi: 'फेस्टिव वियर पर ₹100 की सीधी छूट',
    minSpend: 1199,
    weight: 30,
    note: 'Sample preview reward',
    noteHi: 'सैंपल प्रीव्यू उपहार',
  },
  {
    id: 'pct5',
    shortLabel: '5% OFF',
    shortLabelHi: '5% की छूट',
    title: '5% Off Your Total Store Bill',
    titleHi: 'आपके कुल स्टोर बिल पर 5% छूट',
    minSpend: 999,
    weight: 20,
    note: 'Sample preview reward',
    noteHi: 'सैंपल प्रीव्यू उपहार',
  },
  {
    id: 'special_gift',
    shortLabel: 'FREE GIFT',
    shortLabelHi: 'मुफ्त उपहार',
    title: 'Surprise Store Gift With Purchase',
    titleHi: 'खरीदारी पर सरप्राइज स्टोर गिफ्ट',
    minSpend: 799,
    weight: 10,
    note: 'Sample preview reward',
    noteHi: 'सैंपल प्रीव्यू उपहार',
  },
];

function pickGuestReward(tiers: RewardTier[] | undefined): { tier: RewardTier; sampleCode: string } {
  const pool = tiers && tiers.length > 0 ? tiers : FALLBACK_TIERS;
  const totalWeight = pool.reduce((sum, item) => sum + Math.max(1, item.weight || 1), 0);
  let roll = Math.random() * totalWeight;
  let chosen = pool[0];
  for (const item of pool) {
    roll -= Math.max(1, item.weight || 1);
    if (roll <= 0) {
      chosen = item;
      break;
    }
  }
  const suffix = String(Math.floor(10000 + Math.random() * 90000));
  return { tier: chosen, sampleCode: `GUEST-${suffix}` };
}

export function GuestScratchModal({ open, onClose, config, lang }: GuestScratchModalProps) {
  const t = getCopy(lang);
  const [guestCard, setGuestCard] = useState<{ tier: RewardTier; sampleCode: string }>(() =>
    pickGuestReward(config?.rewardTiers)
  );
  const [scratchPct, setScratchPct] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const confettiRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const moveTicksRef = useRef(0);
  const revealedRef = useRef(false);

  const drawMetallicCoating = useCallback(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas || revealedRef.current) return;

    const rect = stage.getBoundingClientRect();
    const width = Math.max(Math.round(rect.width), 260);
    const height = Math.max(Math.round(rect.height), 300);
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
    ctx.font = '700 20px "Playfair Display", Georgia, serif';
    ctx.fillText((config?.shopName || 'PARI COLLECTION').toUpperCase(), width / 2, height * 0.34);

    ctx.fillStyle = '#5a434d';
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      lang === 'hi' ? 'गेस्ट सैंपल स्क्रैच कार्ड' : 'Guest Sample Scratch Card',
      width / 2,
      height * 0.44
    );

    ctx.strokeStyle = 'rgba(194,24,91,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 40, height * 0.51);
    ctx.lineTo(width / 2 + 40, height * 0.51);
    ctx.stroke();

    ctx.fillStyle = '#8e1042';
    ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(t.scratchPrompt, width / 2, height * 0.6);

    ctx.fillStyle = '#545b66';
    ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(t.scratchHint, width / 2, height * 0.7);
  }, [config?.shopName, lang, t.scratchHint, t.scratchPrompt]);

  // Reset card whenever opened
  useEffect(() => {
    if (!open) return;
    revealedRef.current = false;
    setRevealed(false);
    setScratchPct(0);
    setCopied(false);
    moveTicksRef.current = 0;
    lastPointRef.current = null;
    setGuestCard(pickGuestReward(config?.rewardTiers));
  }, [open, config?.rewardTiers]);

  // Draw coating when open & unrevealed
  useEffect(() => {
    if (!open || revealed) return;
    const raf = requestAnimationFrame(() => drawMetallicCoating());
    const handleResize = () => drawMetallicCoating();
    window.addEventListener('resize', handleResize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleResize);
    };
  }, [open, revealed, guestCard.sampleCode, drawMetallicCoating]);

  // Escape key & scroll lock
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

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
    const particles = Array.from({ length: 65 }, () => ({
      x: window.innerWidth * (0.28 + Math.random() * 0.44),
      y: window.innerHeight * 0.36,
      vx: (Math.random() - 0.5) * 10,
      vy: -Math.random() * 10 - 3,
      size: 6 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.24,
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
        if (frames > 55) p.alpha = Math.max(0, p.alpha - 0.025);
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
      if (alive > 0 && frames < 130) {
        requestAnimationFrame(tick);
      } else {
        ctx!.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    }
    requestAnimationFrame(tick);
  }, []);

  const triggerReveal = useCallback(() => {
    if (revealedRef.current) return;
    revealedRef.current = true;
    setRevealed(true);
    setScratchPct(100);
    fireConfetti();
  }, [fireConfetti]);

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
        triggerReveal();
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
      triggerReveal();
    }
  }

  function handleResetCard() {
    revealedRef.current = false;
    setRevealed(false);
    setScratchPct(0);
    setCopied(false);
    moveTicksRef.current = 0;
    lastPointRef.current = null;
    setGuestCard(pickGuestReward(config?.rewardTiers));
  }

  async function handleCopySample() {
    try {
      await navigator.clipboard.writeText(guestCard.sampleCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in iframe
    }
  }

  if (!open) return null;

  const rewardLabel = lang === 'hi' ? guestCard.tier.shortLabelHi : guestCard.tier.shortLabel;
  const rewardTitle = lang === 'hi' ? guestCard.tier.titleHi : guestCard.tier.title;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1F1419]/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guest-scratch-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <canvas
        ref={confettiRef}
        className="fixed inset-0 w-full h-full pointer-events-none z-[60]"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[460px] max-h-[92vh] overflow-y-auto bg-white rounded-2xl border border-[#F3CDDB] p-5 sm:p-6 shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <BrandLogo src={config?.footerLogoUrl} size="sm" alt={config?.shopName || 'Pari Collection'} />
            <div>
              <h2
                id="guest-scratch-modal-title"
                className="font-display text-lg font-bold text-[#1F1419] leading-tight"
              >
                {lang === 'hi' ? 'गेस्ट स्क्रैच कार्ड' : 'Guest Scratch Card'}
              </h2>
              <p className="text-xs text-[#5C4650]">
                {lang === 'hi'
                  ? 'बिना लॉगिन या रजिस्ट्रेशन के आज़माएं'
                  : 'No login or registration required'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close scratch card popup"
            className="w-9 h-9 rounded-lg border border-[#1F1419]/10 text-[#5C4650] hover:text-[#1F1419] hover:border-[#1F1419]/25 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Scratch Stage */}
        <div
          ref={stageRef}
          className="relative w-full min-h-[300px] rounded-xl overflow-hidden border border-[#F0D78C] bg-gradient-to-br from-[#FFF9FC] via-white to-[#FFFBEF] select-none"
        >
          {/* Revealed Layer */}
          <div
            className="relative z-0 min-h-[300px] p-5 flex flex-col justify-between gap-3 text-center"
            aria-live="polite"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#C2185B]">
              {lang === 'hi' ? 'सैंपल इनाम खुला' : 'Guest Preview Unlocked'}
            </p>

            <div>
              <span className="font-display text-4xl font-bold text-[#1F1419] block leading-tight">
                {rewardLabel}
              </span>
              <p className="text-sm font-semibold text-[#5C4650] mt-1">{rewardTitle}</p>
            </div>

            <div className="bg-white border border-dashed border-[#C2185B] rounded-xl p-3 text-left">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-[#7A626D] block">
                    {lang === 'hi' ? 'सैंपल प्रीव्यू कोड' : 'Sample Preview Code'}
                  </span>
                  <span className="font-mono text-base font-bold text-[#C2185B] tabular-nums">
                    {guestCard.sampleCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopySample()}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#1F1419]/20 text-xs font-semibold text-[#1F1419] hover:border-[#C2185B] hover:text-[#C2185B] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <div className="mt-2 pt-2 border-t border-[#1F1419]/10 flex items-center justify-between text-xs text-[#5C4650]">
                <span>{t.minSpendLabel}</span>
                <strong className="text-[#1F1419] tabular-nums">₹{guestCard.tier.minSpend}</strong>
              </div>
            </div>

            <p className="text-[11px] text-[#7A626D]">
              {lang === 'hi'
                ? 'यह एक गेस्ट डेमो कार्ड है। असली रिडीम होने वाला कूपन पाने के लिए नीचे रजिस्टर करें।'
                : 'This is a guest preview card. Register free to claim a real redeemable coupon at our store counter.'}
            </p>
          </div>

          {/* Silver Metallic Coating Canvas */}
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            className={`absolute inset-0 w-full h-full z-10 touch-none cursor-crosshair transition-opacity duration-500 ${
              revealed ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
            aria-label="Scratch silver coating to reveal a guest preview reward"
          />
        </div>

        {/* Progress & Accessibility Reveal */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5C4650] mb-1.5">
            <span>{revealed ? 'Reward preview revealed' : 'Scratch at least 40% to unlock'}</span>
            <span className="font-bold text-[#C2185B] tabular-nums">{scratchPct}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#FDE6EF] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#C2185B] to-[#F5B700] transition-all duration-150"
              style={{ width: `${Math.min(100, scratchPct)}%` }}
            />
          </div>

          {!revealed && (
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                onClick={triggerReveal}
                className="text-xs font-semibold text-[#C2185B] underline underline-offset-2 py-1 cursor-pointer"
              >
                {t.tapToRevealBtn}
              </button>
            </div>
          )}
        </div>

        {/* Bottom Actions */}
        <div className="mt-4 pt-4 border-t border-[#1F1419]/10 flex flex-col sm:flex-row gap-2.5">
          <Link
            to={ROUTES.REGISTER}
            onClick={onClose}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#C2185B] hover:bg-[#A01149] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <span>{lang === 'hi' ? 'असली कार्ड पाने के लिए जुड़ें' : 'Claim Real Card'}</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={handleResetCard}
            className="min-h-[44px] px-4 py-2.5 rounded-lg border border-[#1F1419]/20 bg-white hover:border-[#C2185B] hover:text-[#C2185B] text-[#1F1419] text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{lang === 'hi' ? 'नया कार्ड आज़माएं' : 'Try Another'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
