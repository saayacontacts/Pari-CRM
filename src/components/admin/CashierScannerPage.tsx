import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CameraOff,
  CheckCircle2,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { api, getAuthToken } from '../../api.ts';
import type { ScratchVerifyResult, StaffRole } from '../../types.ts';
import { BrandLogo } from '../BrandLogo.tsx';
import { AdminAuthGate } from './AdminAuthGate.tsx';

interface CashierScannerPageProps {
  shopName?: string;
  staffActor: string | null;
  staffRole: StaffRole;
  onStaffAuthenticated: (actor: string, role: StaffRole) => void;
  onBackToAdmin: () => void;
  onGoHome: () => void;
}

function extractTokenOrCode(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const match = parsed.pathname.match(/\/verify-card\/([^/]+)/i);
    if (match?.[1]) return decodeURIComponent(match[1]);
    const cardParam = parsed.searchParams.get('card') || parsed.searchParams.get('token');
    if (cardParam) return cardParam.trim();
  } catch {
    const pathMatch = trimmed.match(/\/verify-card\/([^/?#]+)/i);
    if (pathMatch?.[1]) return decodeURIComponent(pathMatch[1]);
  }
  return trimmed;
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

export function CashierScannerPage({
  shopName = 'Pari Collection',
  staffActor,
  staffRole,
  onStaffAuthenticated,
  onBackToAdmin,
  onGoHome,
}: CashierScannerPageProps) {
  const isStaffSignedIn = Boolean(staffActor && getAuthToken());

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScannedRef = useRef<{ value: string; time: number }>({ value: '', time: 0 });
  const verifyingLockRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [result, setResult] = useState<ScratchVerifyResult | null>(null);
  const [notes, setNotes] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [redeeming, setRedeeming] = useState(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const verifyScannedValue = useCallback(
    async (rawInput: string) => {
      const tokenOrCode = extractTokenOrCode(rawInput);
      if (!tokenOrCode || verifyingLockRef.current) return;

      verifyingLockRef.current = true;
      setVerifying(true);
      setNetworkError(null);
      stopCamera();

      try {
        const res = await api.verifyScratchCard(tokenOrCode);
        setResult(res);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to reach verification server.';
        if (msg.toLowerCase().includes('unauthorized') || msg.includes('401') || msg.includes('403')) {
          setResult({
            status: 'UNAUTHORIZED',
            message: msg,
            card: null,
            customer: null,
            redemption: null,
          });
        } else {
          setNetworkError(msg);
          setResult(null);
        }
      } finally {
        setVerifying(false);
        verifyingLockRef.current = false;
      }
    },
    [stopCamera]
  );

  const scanFrameLoop = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0 && video.videoHeight > 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });
        if (code?.data) {
          const now = Date.now();
          const isDuplicate =
            lastScannedRef.current.value === code.data && now - lastScannedRef.current.time < 3000;
          if (!isDuplicate) {
            lastScannedRef.current = { value: code.data, time: now };
            void verifyScannedValue(code.data);
            return;
          }
        }
      }
    }

    rafRef.current = requestAnimationFrame(scanFrameLoop);
  }, [verifyScannedValue]);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setNetworkError(null);
    stopCamera();

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API is unavailable in this browser. Use QR Image Upload or Manual Code entry below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      // Wait a tick for videoRef binding if needed
      requestAnimationFrame(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        video.setAttribute('playsinline', 'true');
        void video
          .play()
          .then(() => {
            rafRef.current = requestAnimationFrame(scanFrameLoop);
          })
          .catch(() => {
            setCameraError('Tap Start Camera again to allow video playback.');
            stopCamera();
          });
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow camera access or use QR Image Upload / Manual Code entry below.'
          : 'Unable to access rear camera on this device. Use QR Image Upload or Manual Code entry below.';
      setCameraError(msg);
      stopCamera();
    }
  }, [scanFrameLoop, stopCamera]);

  async function handleImageUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCameraError(null);
    setNetworkError(null);

    try {
      const imgUrl = URL.createObjectURL(file);
      const img = new Image();
      img.src = imgUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Could not load selected image.'));
      });
      URL.revokeObjectURL(imgUrl);

      const offscreen = document.createElement('canvas');
      offscreen.width = img.width;
      offscreen.height = img.height;
      const ctx = offscreen.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Canvas unavailable.');
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, offscreen.width, offscreen.height);
      const decoded = jsQR(imageData.data, imageData.width, imageData.height);

      if (!decoded?.data) {
        setResult({
          status: 'INVALID',
          message: 'No valid Pari Collection QR code detected in the uploaded image.',
          card: null,
          customer: null,
          redemption: null,
        });
        return;
      }

      await verifyScannedValue(decoded.data);
    } catch (err) {
      setNetworkError(err instanceof Error ? err.message : 'Unable to scan uploaded QR image.');
    }
  }

  async function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    if (!manualInput.trim()) return;
    await verifyScannedValue(manualInput);
  }

  async function handleConfirmRedeem() {
    if (!result?.card || redeeming) return;
    setRedeeming(true);
    setNetworkError(null);

    try {
      const res = await api.redeemScratchCard({
        code: result.card.qrToken || result.card.scratchCardCode,
        token: result.card.qrToken,
        notes: notes.trim() || undefined,
      });
      setResult(res);
      setConfirmOpen(false);
      setNotes('');
    } catch (err) {
      setConfirmOpen(false);
      setNetworkError(err instanceof Error ? err.message : 'Redemption failed.');
    } finally {
      setRedeeming(false);
    }
  }

  function handleScanNext() {
    setResult(null);
    setNetworkError(null);
    setManualInput('');
    setNotes('');
    lastScannedRef.current = { value: '', time: 0 };
    void startCamera();
  }

  if (!isStaffSignedIn) {
    return (
      <div className="bg-[#FFFCFA] min-h-[75vh] py-6">
        <div className="max-w-md mx-auto px-4 mb-2">
          <button
            type="button"
            onClick={onGoHome}
            className="min-h-[38px] px-3 rounded-lg border border-[#1F1419]/15 bg-white text-xs font-semibold text-[#5C4650] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to {shopName}</span>
          </button>
        </div>
        <AdminAuthGate defaultRole="cashier" onAuthenticated={onStaffAuthenticated} />
      </div>
    );
  }

  return (
    <section className="py-8 md:py-12 bg-[#FFFCFA] min-h-[80vh]">
      <div className="max-w-3xl mx-auto px-4 space-y-6">
        {/* Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo size="md" alt={shopName} />
            <div>
              <p className="text-xs font-semibold text-[#C2185B] uppercase tracking-wider">
                {shopName} · Cashier QR Scanner ({staffActor} · {staffRole})
              </p>
              <h1 className="font-display text-2xl md:text-3xl font-bold text-[#1F1419]">
                Billing Counter QR Redemption Scanner
              </h1>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onBackToAdmin();
            }}
            className="min-h-[40px] px-4 rounded-xl border border-[#1F1419]/15 bg-white text-xs font-semibold text-[#1F1419] hover:border-[#C2185B] inline-flex items-center gap-1.5 self-start cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Staff Desk</span>
          </button>
        </div>

        {/* Scanner Card (Camera + Upload + Manual Entry) */}
        <div className="bg-white rounded-2xl border border-[#F3CDDB] p-5 md:p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <QrCode className="w-5 h-5 text-[#C2185B]" />
              <h2 className="font-display text-lg font-bold text-[#1F1419]">Scan Customer Scratch Card QR</h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {cameraActive ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="min-h-[42px] px-4 rounded-xl border border-[#DC2626]/30 bg-[#FDF1F3] text-[#B91C1C] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CameraOff className="w-4 h-4" />
                  <span>Stop Camera</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="min-h-[42px] px-4 rounded-xl bg-[#C2185B] hover:bg-[#A01149] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Start Camera Scan</span>
                </button>
              )}

              <label className="min-h-[42px] px-4 rounded-xl border border-[#1F1419]/20 bg-[#FDF9FA] hover:border-[#C2185B] text-xs font-semibold text-[#1F1419] inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-4 h-4 text-[#C2185B]" />
                <span>Upload QR Image</span>
                <input type="file" accept="image/*" onChange={handleImageUpload} className="sr-only" />
              </label>
            </div>
          </div>

          {cameraError && (
            <div className="rounded-xl border border-[#F2D98D] bg-[#FFF9E6] px-4 py-3 text-xs text-[#92400E]">
              {cameraError}
            </div>
          )}

          {cameraActive && (
            <div className="relative w-full aspect-[4/3] max-h-[360px] rounded-2xl overflow-hidden bg-[#1F1419] border-2 border-[#C2185B]">
              <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />
              <canvas ref={canvasRef} className="hidden" />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="w-52 h-52 sm:w-60 sm:h-60 rounded-2xl border-2 border-[#F0D78C] shadow-[0_0_0_9999px_rgba(31,20,25,0.42)]" />
              </div>
              <p className="pointer-events-none absolute bottom-3 left-0 right-0 text-center text-xs font-semibold text-white">
                Align customer QR code inside the golden frame
              </p>
            </div>
          )}

          {/* Manual Scratch Card ID / URL Fallback */}
          <form onSubmit={handleManualSubmit} className="pt-2 border-t border-[#1F1419]/10 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#7A626D] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="Enter Scratch Card ID (PARISC-202612-000001) or paste QR token / URL"
                className="w-full min-h-[46px] pl-10 pr-3.5 rounded-xl border border-[#1F1419]/20 text-sm font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={verifying}
              className="min-h-[46px] px-5 rounded-xl bg-[#1F1419] hover:bg-[#3A2830] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
            >
              {verifying ? 'Verifying...' : 'Verify Card'}
            </button>
          </form>
        </div>

        {/* VERIFYING LOADER */}
        {verifying && (
          <div className="bg-white rounded-2xl border border-[#1F1419]/10 p-8 text-center space-y-2">
            <RefreshCw className="w-6 h-6 text-[#C2185B] animate-spin mx-auto" />
            <p className="text-sm font-medium text-[#5C4650]">Checking scratch card authenticity on server...</p>
          </div>
        )}

        {/* NETWORK ERROR STATE */}
        {networkError && !verifying && (
          <div className="rounded-2xl border-2 border-[#F2D98D] bg-[#FFF9E6] p-6 space-y-3">
            <div className="flex items-center gap-2 text-[#92400E]">
              <AlertTriangle className="w-5 h-5" />
              <strong className="text-base">NETWORK ERROR</strong>
            </div>
            <p className="text-sm text-[#5C4650]">{networkError}</p>
            <button
              type="button"
              onClick={handleScanNext}
              className="min-h-[44px] px-5 rounded-xl bg-[#1F1419] text-white text-xs font-semibold cursor-pointer"
            >
              Try Again / Scan Next Card
            </button>
          </div>
        )}

        {/* RESULT CARD (REDEMPTION SUCCESSFUL / VALID / ALREADY REDEEMED / EXPIRED / INVALID / UNAUTHORIZED) */}
        {!verifying && result && (
          <>
            {result.status === 'REDEEMED' && result.redemption && result.card ? (
              <div className="print-only-receipt bg-white rounded-2xl border-2 border-[#15803D] p-6 md:p-7 space-y-5 shadow-md">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1F1419]/10 pb-4">
                  <div className="flex items-center gap-3">
                    <BrandLogo size="md" alt={shopName} />
                    <div>
                      <div className="inline-flex items-center gap-2 text-[#15803D]">
                        <CheckCircle2 className="w-5 h-5" />
                        <span className="text-xs font-bold uppercase tracking-wider">REDEMPTION SUCCESSFUL</span>
                      </div>
                      <h2 className="font-display text-2xl font-bold text-[#1F1419] mt-1">{shopName} Receipt</h2>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold px-3 py-1.5 rounded-lg bg-[#EEFAF3] border border-[#BFE8CF] text-[#0F6E3D] tabular-nums">
                    {result.redemption.transactionId}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#FDF9FA] rounded-xl p-4 border border-[#1F1419]/10">
                  <div>
                    <span className="block text-[#7A626D]">Customer Name</span>
                    <strong className="text-sm text-[#1F1419]">
                      {result.customer?.name || result.card.customerName || 'Member'}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[#7A626D]">Customer ID</span>
                    <strong className="font-mono text-sm text-[#C2185B] tabular-nums">
                      {result.card.customerId}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[#7A626D]">Scratch Card ID</span>
                    <strong className="font-mono text-sm text-[#1F1419] tabular-nums">
                      {result.card.scratchCardCode}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[#7A626D]">Reward Redeemed</span>
                    <strong className="text-sm text-[#15803D]">{result.card.rewardValue}</strong>
                  </div>
                  <div>
                    <span className="block text-[#7A626D]">Redeemed By</span>
                    <strong className="text-sm text-[#1F1419]">{result.redemption.redeemedByAdminId}</strong>
                  </div>
                  <div>
                    <span className="block text-[#7A626D]">IST Date &amp; Time</span>
                    <strong className="text-sm text-[#1F1419] tabular-nums">
                      {formatKolkataDateTime(result.redemption.redeemedAt)}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[46px] px-5 rounded-xl bg-[#1F1419] hover:bg-[#3A2830] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print Receipt</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleScanNext}
                    className="min-h-[46px] px-5 rounded-xl bg-[#C2185B] hover:bg-[#A01149] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Scan Next Card</span>
                  </button>
                </div>
              </div>
            ) : (
              <div
                className={`bg-white rounded-2xl border-2 p-6 space-y-4 shadow-sm ${
                  result.status === 'VALID'
                    ? 'border-[#15803D]'
                    : result.status === 'EXPIRED'
                      ? 'border-[#D97706]'
                      : 'border-[#DC2626]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {result.status === 'VALID' ? (
                      <CheckCircle2 className="w-6 h-6 text-[#15803D]" />
                    ) : (
                      <ShieldAlert
                        className={`w-6 h-6 ${result.status === 'EXPIRED' ? 'text-[#B45309]' : 'text-[#B91C1C]'}`}
                      />
                    )}
                    <h2 className="font-display text-xl font-bold text-[#1F1419]">
                      {result.status === 'VALID'
                        ? 'VALID SCRATCH CARD'
                        : result.status === 'ALREADY_REDEEMED'
                          ? 'ALREADY REDEEMED'
                          : result.status === 'EXPIRED'
                            ? 'EXPIRED CARD'
                            : result.status === 'UNAUTHORIZED'
                              ? 'UNAUTHORIZED'
                              : 'INVALID CARD'}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={handleScanNext}
                    className="min-h-[38px] px-3.5 rounded-lg border border-[#1F1419]/15 text-xs font-semibold text-[#1F1419] hover:border-[#C2185B] cursor-pointer"
                  >
                    Scan Next Card
                  </button>
                </div>

                <p className="text-sm text-[#5C4650]">{result.message}</p>

                {result.card && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-[#FDF9FA] rounded-xl p-4 border border-[#1F1419]/10 text-xs">
                    <div>
                      <span className="block text-[#7A626D]">Customer Name</span>
                      <strong className="text-sm text-[#1F1419]">
                        {result.customer?.name || result.card.customerName || 'Member'}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[#7A626D]">Customer ID</span>
                      <strong className="font-mono text-sm text-[#C2185B] tabular-nums">
                        {result.customer?.id || result.card.customerId}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[#7A626D]">Masked WhatsApp</span>
                      <strong className="font-mono text-sm text-[#1F1419] tabular-nums">
                        {result.customer?.phone || '******'}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[#7A626D]">Scratch Card ID</span>
                      <strong className="font-mono text-sm text-[#1F1419] tabular-nums">
                        {result.card.scratchCardCode}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[#7A626D]">Reward Value</span>
                      <strong className="text-sm text-[#C2185B]">{result.card.rewardValue}</strong>
                    </div>
                    <div>
                      <span className="block text-[#7A626D]">Min. Purchase &amp; Expiry</span>
                      <strong className="text-sm text-[#1F1419] tabular-nums">
                        ₹{result.card.minPurchase} · {result.card.expiryDate}
                      </strong>
                    </div>
                  </div>
                )}

                {result.redemption && (
                  <div className="rounded-xl border border-[#DC2626]/20 bg-[#FDF1F3] p-4 text-xs text-[#7F1D1D] space-y-1">
                    <p className="font-bold">Previous Redemption Audit</p>
                    <p className="font-mono tabular-nums">Transaction ID: {result.redemption.transactionId}</p>
                    <p className="tabular-nums">
                      Redeemed on {formatKolkataDateTime(result.redemption.redeemedAt)} by{' '}
                      {result.redemption.redeemedByAdminId}
                    </p>
                  </div>
                )}

                {result.status === 'VALID' && result.card && (
                  <div className="pt-3 border-t border-[#1F1419]/10 space-y-3">
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Optional bill / invoice note (e.g. Bill #INV-3024)"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#1F1419]/20 text-sm"
                    />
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
          </>
        )}
      </div>

      {/* Confirmation Dialog */}
      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1F1419]/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Redemption"
        >
          <div className="bg-white w-full max-w-md rounded-2xl border border-[#F3CDDB] p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EEFAF3] text-[#15803D] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#1F1419]">Confirm Single-Use Redemption</h3>
                <p className="text-sm text-[#5C4650] mt-1">
                  Are you sure you want to redeem this scratch card? This action cannot be reversed.
                </p>
              </div>
            </div>

            {result?.card && (
              <div className="rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 p-3 text-xs space-y-1">
                <p className="font-mono font-bold text-[#C2185B]">{result.card.scratchCardCode}</p>
                <p className="font-semibold text-[#1F1419]">
                  {result.customer?.name || result.card.customerName} · {result.card.rewardValue}
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2.5">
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
                onClick={() => void handleConfirmRedeem()}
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
