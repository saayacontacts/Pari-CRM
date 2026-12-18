import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Gift, MessageCircle } from 'lucide-react';
import { api } from '../api.ts';
import { getCopy } from '../i18n.ts';
import type { Coupon, Language, StoreSettings } from '../types.ts';
import { BrandLogo } from './BrandLogo.tsx';
import ethnicEditImg from '../assets/images/ethnic_wear_edit_1797447798400.jpg';

interface ScratchCardPageProps {
  lang: Language;
  cardCode: string;
  onGoRegister: () => void;
}

const SCRATCH_THRESHOLD = 40;

function formatDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function ScratchCardPage({ lang, cardCode, onGoRegister }: ScratchCardPageProps) {
  const t = getCopy(lang);
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  useEffect(() => {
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
  }, [cardCode]);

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
  }, [loading, coupon, revealed, drawMetallicCoating]);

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
    try {
      const updated = await api.markCardScratched(coupon.code);
      setCoupon(updated.coupon);
    } catch {
      // UI still stays revealed smoothly
    }
  }, [coupon, fireConfetti]);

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

  return (
    <section className="py-8 md:py-14 bg-gradient-to-b from-[#FFFCFA] to-white border-b border-[#1F1419]/8 relative">
      <canvas ref={confettiRef} className="fixed inset-0 w-full h-full pointer-events-none z-50" aria-hidden="true" />

      <div className="max-w-6xl mx-auto px-4 md:px-7 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Store Column */}
        <div className="lg:col-span-6 order-2 lg:order-1">
          <p className="text-xs font-semibold text-[#C2185B] mb-2">
            PARI COLLECTION · {t.offlineOnlyLabel}
          </p>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-[#1F1419] text-balance mb-3">
            Unwrap your pre-assigned store shopping gift
          </h1>
          <p className="text-sm md:text-base text-[#5C4650] mb-6 max-w-[52ch]">
            This card was prepared exclusively for <strong>{coupon.customerName}</strong>. Scratch at least 40% of the silver coating to reveal your code.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
            <div className="bg-[#FFF3F7] border border-[#F3CDDB] rounded-2xl p-5 flex flex-col items-center justify-center text-center">
              <div
                className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-3 transition-transform duration-500 ${
                  revealed ? 'bg-[#FFF9E6] border border-[#F0D78C] scale-110' : 'bg-[#C2185B] text-white gift-float'
                }`}
              >
                <Gift className={`w-8 h-8 ${revealed ? 'text-[#C2185B]' : 'text-[#FFD54F]'}`} />
              </div>
              <p className="text-xs font-semibold text-[#5C4650]">
                {revealed ? 'Reward unwrapped! Present code at counter.' : 'Pre-assigned store gift sealed inside'}
              </p>
            </div>

            <div className="rounded-2xl overflow-hidden border border-[#1F1419]/10 aspect-[4/3]">
              <img
                src={ethnicEditImg}
                alt="Pari Collection ethnic wear collection"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[#7A626D]">
            <span>{t.offlineOnlyLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Issued {formatDate(coupon.issuedAt)}</span>
            <span aria-hidden="true">·</span>
            <span>Single-Use Redemption</span>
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
                  <span className="text-xs font-medium text-[#5C4650]">{t.scratchCardSubtitle}</span>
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
                      <strong className="text-[#1F1419] text-sm tabular-nums">₹{coupon.minSpend}</strong>
                    </div>
                    <div>
                      <span className="text-[#7A626D] block">{t.validUntilLabel}</span>
                      <strong className="text-[#1F1419] text-sm tabular-nums">{formatDate(coupon.expiryDate)}</strong>
                    </div>
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-[#1F1419]/10 text-xs font-semibold">
                    {coupon.redeemed ? (
                      <span className="text-[#A11A2B]">
                        Already Redeemed · {coupon.redeemedBy || 'Store Counter'}
                      </span>
                    ) : isExpired ? (
                      <span className="text-[#7A4F00]">Coupon Expired</span>
                    ) : (
                      <span className="text-[#0F6E3D]">Ready to Redeem at Counter · Single-Use</span>
                    )}
                  </div>
                </div>

                <a
                  href={whatsAppShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-lg bg-[#128C4A] text-white text-sm font-semibold hover:bg-[#0E723C] transition-colors inline-flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  {t.shareWhatsAppBtn}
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

              {!revealed && (
                <div className="mt-2 flex items-center justify-between text-xs text-[#7A626D]">
                  <span>Valid at Pari Collection offline store only</span>
                  <button
                    type="button"
                    onClick={() => void triggerReveal()}
                    className="font-semibold text-[#C2185B] underline underline-offset-2 py-1 cursor-pointer"
                  >
                    {t.tapToRevealBtn}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
