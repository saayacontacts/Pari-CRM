import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer } from 'lucide-react';
import type { StoreSettings } from '../../types.ts';
import { BrandLogo } from '../BrandLogo.tsx';

interface QrCounterStudioProps {
  settings: StoreSettings;
}

export function QrCounterStudio({ settings }: QrCounterStudioProps) {
  const [posterHeadline, setPosterHeadline] = useState('Scan & Win a Boutique Gift!');
  const [posterSubline, setPosterSubline] = useState(
    'Join the Pari Collection Prime Membership and unlock an instant Lucky Shopping Scratch Card.'
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const targetUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?route=register`
      : 'https://paricollection.netlify.app/?route=register';

  useEffect(() => {
    QRCode.toDataURL(targetUrl, {
      width: 360,
      margin: 2,
      color: {
        dark: '#1F1419',
        light: '#FFFFFF',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [targetUrl]);

  function handleDownloadPng() {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'pari-collection-prime-membership.png';
    link.click();
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Controls */}
      <div className="lg:col-span-5 bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#1F1419]">Store Counter QR Poster</h2>
        <p className="text-sm text-[#5C4650]">
          Print this poster for your billing desk and fitting rooms so walk-in shoppers scan and join your Prime Membership.
        </p>

        <div>
          <label htmlFor="qr-headline" className="block text-xs font-semibold text-[#1F1419] mb-1.5">
            Poster Headline
          </label>
          <input
            id="qr-headline"
            type="text"
            value={posterHeadline}
            onChange={(e) => setPosterHeadline(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
          />
        </div>

        <div>
          <label htmlFor="qr-subline" className="block text-xs font-semibold text-[#1F1419] mb-1.5">
            Poster Subtitle
          </label>
          <textarea
            id="qr-subline"
            rows={3}
            value={posterSubline}
            onChange={(e) => setPosterSubline(e.target.value)}
            className="w-full px-3.5 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
          />
        </div>

        <div className="text-xs text-[#7A626D] bg-[#FFFCFA] border border-[#1F1419]/10 rounded-lg p-3 break-all">
          <span className="font-semibold text-[#1F1419] block mb-0.5">QR Target Link</span>
          <span className="font-mono">{targetUrl}</span>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print Counter Poster
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="min-h-[44px] px-4 py-2.5 rounded-lg border border-[#1F1419]/20 text-sm font-semibold text-[#1F1419] hover:border-[#C2185B] hover:text-[#C2185B] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download QR
          </button>
        </div>
      </div>

      {/* Printable Poster Preview */}
      <div className="lg:col-span-7 flex justify-center">
        <div className="print-only-poster w-full max-w-[440px] bg-white border-2 border-[#C2185B] rounded-3xl p-8 text-center shadow-sm">
          <div className="flex justify-center mb-3">
            <BrandLogo src={settings.footerLogoUrl} alt={settings.shopName} size="lg" />
          </div>
          <p className="text-xs font-semibold tracking-wider text-[#C2185B] mb-1">
            {settings.shopName} · OFFLINE STORE ONLY
          </p>
          <h3 className="font-display text-2xl md:text-3xl font-bold text-[#1F1419] text-balance mb-2">
            {posterHeadline}
          </h3>
          <p className="text-sm text-[#5C4650] mb-6">{posterSubline}</p>

          <div className="inline-block p-4 rounded-2xl bg-[#FFF3F7] border border-[#F3CDDB] mb-5">
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="Pari Collection Prime Membership Signup QR Code" className="w-56 h-56 mx-auto rounded-lg" />
            ) : (
              <div className="w-56 h-56 flex items-center justify-center text-xs text-[#7A626D]">Generating QR...</div>
            )}
          </div>

          <div className="bg-[#FFF9E6] border border-[#F0D78C] rounded-xl p-3.5 text-xs font-semibold text-[#634400] mb-4">
            Win ₹50 OFF · ₹100 OFF · ₹150 OFF · Special Boutique Gifts
          </div>

          <p className="text-xs text-[#7A626D]">{settings.storeAddress}</p>
        </div>
      </div>
    </div>
  );
}
