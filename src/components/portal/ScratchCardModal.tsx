import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, Eye, Gift, QrCode, X } from 'lucide-react';
import type { ScratchCard } from '../../types.ts';
import { downloadScratchCardQrPng, generateScratchQrDataUrl } from '../../utils/scratchQrExport.ts';

interface ScratchCardModalProps {
  card: ScratchCard;
  shopName?: string;
  initialView?: 'qr' | 'code';
  onScratchReveal: (code: string) => Promise<ScratchCard>;
  onClose: () => void;
}

export function ScratchCardModal({
  card,
  shopName = 'Pari Collection',
  initialView = 'qr',
  onScratchReveal,
  onClose,
}: ScratchCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDrawingRef = useRef(false);
  const revealedLockRef = useRef(card.status !== 'Available');

  const [revealedCard, setRevealedCard] = useState<ScratchCard>(card);
  const [isRevealed, setIsRevealed] = useState(card.status !== 'Available');
  const [revealing, setRevealing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const [showQrPanel, setShowQrPanel] = useState(initialView === 'qr');
  const [showCodeBox, setShowCodeBox] = useState(initialView === 'code' || card.status === 'Redeemed');
  const [downloadingQr, setDownloadingQr] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const triggerServerReveal = useCallback(async () => {
    if (revealedLockRef.current || revealing) return;
    revealedLockRef.current = true;
    setRevealing(true);
    setError(null);
    try {
      const updated = await onScratchReveal(card.scratchCardCode);
      setRevealedCard(updated);
      setIsRevealed(true);
      setShowQrPanel(true);
      setShowCodeBox(true);
    } catch (err) {
      revealedLockRef.current = false;
      setError(err instanceof Error ? err.message : 'Unable to reveal scratch card.');
    } finally {
      setRevealing(false);
    }
  }, [card.scratchCardCode, onScratchReveal, revealing]);

  useEffect(() => {
    setRevealedCard(card);
    setIsRevealed(card.status !== 'Available');
    revealedLockRef.current = card.status !== 'Available';
    setShowQrPanel(initialView === 'qr');
    setShowCodeBox(initialView === 'code' || card.status === 'Redeemed');
  }, [card, initialView]);

  useEffect(() => {
    let cancelled = false;
    if (!revealedCard.qrToken) {
      setQrUrl('');
      return;
    }
    generateScratchQrDataUrl(revealedCard.qrToken)
      .then((url) => {
        if (!cancelled) setQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [revealedCard.qrToken]);

  useEffect(() => {
    if (isRevealed) return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 220;
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#D4AF37');
    grad.addColorStop(0.5, '#F5E1A4');
    grad.addColorStop(1, '#B8860B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    for (let x = -height; x < width + height; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height, height);
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.stroke();
    }

    ctx.fillStyle = '#4A2C12';
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
    ctx.fillText('SCRATCH HERE TO WIN', width / 2, height / 2 - 6);
    ctx.font = '500 12px system-ui, -apple-system, sans-serif';
    ctx.fillText(`${shopName} Lucky Card`, width / 2, height / 2 + 16);
  }, [isRevealed, shopName]);

  function getPoint(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function scratchAt(x: number, y: number) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();

    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let cleared = 0;
    const step = 16;
    let sampled = 0;
    for (let i = 3; i < pixels.length; i += 4 * step) {
      sampled += 1;
      if (pixels[i] === 0) cleared += 1;
    }
    if (sampled > 0 && cleared / sampled >= 0.4) {
      void triggerServerReveal();
    }
  }

  function copyCode() {
    navigator.clipboard?.writeText(revealedCard.scratchCardCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleDownloadQr() {
    setDownloadingQr(true);
    try {
      await downloadScratchCardQrPng(revealedCard, shopName);
    } catch {
      setError('Could not generate QR download image.');
    } finally {
      setDownloadingQr(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1F1419]/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Scratch Card Reward"
    >
      <div className="bg-white w-full max-w-md rounded-2xl border border-[#F0D78C] shadow-xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="px-5 py-4 border-b border-[#1F1419]/10 flex items-center justify-between bg-[#FFFDF8]">
          <div className="flex items-center gap-2">
            <Gift className="w-4 h-4 text-[#C2185B]" />
            <h3 className="font-display text-lg font-bold text-[#1F1419]">Store Scratch Card</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5C4650] hover:bg-[#FCE4EC]/60 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-[#DC2626]/25 bg-[#DC2626]/5 px-3.5 py-2.5 text-xs text-[#991B1B]">
              {error}
            </div>
          )}

          <div
            ref={containerRef}
            className="relative w-full h-[210px] rounded-2xl border-2 border-dashed border-[#C2185B]/35 bg-gradient-to-br from-[#FFF9E6] via-white to-[#FCE4EC] flex flex-col items-center justify-center text-center px-5 select-none overflow-hidden"
          >
            {isRevealed ? (
              <div className="space-y-1.5">
                <div className="w-10 h-10 rounded-full bg-[#FCE4EC] text-[#C2185B] flex items-center justify-center mx-auto">
                  <Gift className="w-5 h-5" />
                </div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C2185B]">
                  {revealedCard.status === 'Redeemed'
                    ? 'Reward Already Redeemed'
                    : 'Congratulations! You Unlocked'}
                </p>
                <p className="font-display text-3xl font-bold text-[#1F1419]">{revealedCard.rewardValue}</p>
                <p className="text-xs text-[#5C4650] max-w-xs">{revealedCard.rewardTitle}</p>
                <p className="text-[11px] font-medium text-[#7A626D] tabular-nums">
                  Issued {revealedCard.issueDate || revealedCard.issuedAt.slice(0, 10)} · Valid till{' '}
                  {revealedCard.expiryDate} · Min ₹{revealedCard.minPurchase}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <Gift className="w-7 h-7 text-[#C2185B] mx-auto" />
                <p className="text-sm font-semibold text-[#1F1419]">Server-Verified Reward Ready</p>
                <p className="text-xs text-[#5C4650]">Scratch the gold foil to reveal your prize</p>
              </div>
            )}

            {!isRevealed && (
              <canvas
                ref={canvasRef}
                onPointerDown={(e) => {
                  isDrawingRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const pt = getPoint(e);
                  scratchAt(pt.x, pt.y);
                }}
                onPointerMove={(e) => {
                  if (!isDrawingRef.current) return;
                  const pt = getPoint(e);
                  scratchAt(pt.x, pt.y);
                }}
                onPointerUp={() => {
                  isDrawingRef.current = false;
                }}
                className="absolute inset-0 w-full h-full touch-none cursor-crosshair rounded-2xl"
              />
            )}
          </div>

          {isRevealed && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setShowQrPanel((prev) => !prev)}
                className={`min-h-[42px] px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border cursor-pointer ${
                  showQrPanel
                    ? 'bg-[#C2185B] text-white border-[#C2185B]'
                    : 'bg-white text-[#1F1419] border-[#1F1419]/15 hover:border-[#C2185B]'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{showQrPanel ? 'Hide QR Code' : 'Show QR Code'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleDownloadQr()}
                disabled={!qrUrl || downloadingQr}
                className="min-h-[42px] px-3 rounded-xl text-xs font-semibold bg-[#FFF9E6] text-[#634400] border border-[#F0D78C] hover:bg-[#FDF0C8] inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloadingQr ? 'Saving...' : 'Download QR Code'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCodeBox((prev) => !prev)}
                className="min-h-[42px] px-3 rounded-xl text-xs font-semibold bg-[#FDF9FA] text-[#1F1419] border border-[#1F1419]/15 hover:border-[#C2185B] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{showCodeBox ? 'Hide Code' : 'Show Redemption Code'}</span>
              </button>
            </div>
          )}

          {qrUrl && (!isRevealed || showQrPanel) && (
            <div className="rounded-2xl border border-[#F3CDDB] bg-[#FFFDF8] p-4 flex flex-col items-center text-center space-y-2">
              <div className="p-2.5 bg-white rounded-xl border border-[#1F1419]/10">
                <img
                  src={qrUrl}
                  alt={`QR Code for ${revealedCard.scratchCardCode}`}
                  className={isRevealed ? 'w-44 h-44 object-contain' : 'w-28 h-28 object-contain'}
                />
              </div>
              <p className="text-xs font-semibold text-[#1F1419]">
                Unique Verification QR · Single-Use In-Store
              </p>
              <p className="text-[11px] text-[#7A626D]">
                Scan directly from Admin, Super Admin, or Cashier account to verify.
              </p>
            </div>
          )}

          {(!isRevealed || showCodeBox) && (
            <div className="rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 px-4 py-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#7A626D]">Redemption Code</p>
                <p className="font-mono text-sm font-bold text-[#1F1419] tabular-nums">
                  {revealedCard.scratchCardCode}
                </p>
              </div>
              <button
                type="button"
                onClick={copyCode}
                className="min-h-[38px] px-3 rounded-lg border border-[#1F1419]/15 bg-white text-xs font-semibold text-[#1F1419] hover:border-[#C2185B] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
          )}

          {revealedCard.status === 'Redeemed' ? (
            <div className="rounded-xl border border-[#15803D]/25 bg-[#15803D]/10 px-4 py-3 text-xs text-[#166534] space-y-1">
              <p className="font-bold">STATUS: REDEEMED (One-time use completed)</p>
              {revealedCard.redemptionTransactionId && (
                <p className="font-mono tabular-nums">
                  Transaction ID: {revealedCard.redemptionTransactionId}
                </p>
              )}
              {revealedCard.redeemedAt && (
                <p className="tabular-nums">
                  Redeemed on {new Date(revealedCard.redeemedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                </p>
              )}
            </div>
          ) : isRevealed && revealedCard.status === 'Scratched' ? (
            <p className="text-xs text-[#5C4650] text-center">
              Show this QR code or redemption code at the {shopName} billing counter for single-use redemption.
            </p>
          ) : null}

          {!isRevealed && card.status === 'Available' && (
            <button
              type="button"
              disabled={revealing}
              onClick={() => void triggerServerReveal()}
              className="w-full min-h-[44px] rounded-xl bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {revealing ? 'Unlocking Reward...' : 'Reveal Reward Now'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
