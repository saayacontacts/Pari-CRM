import QRCode from 'qrcode';
import { PARI_LOGO_SRC } from '../components/BrandLogo.tsx';
import type { ScratchCard } from '../types.ts';

export function buildScratchVerifyUrl(qrToken: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/verify-card/${encodeURIComponent(qrToken)}`;
}

export async function generateScratchQrDataUrl(qrToken: string): Promise<string> {
  if (!qrToken) return '';
  return QRCode.toDataURL(buildScratchVerifyUrl(qrToken), {
    width: 360,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#1F1419', light: '#FFFFFF' },
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

export interface ScratchCardImageAsset {
  dataUrl: string;
  blob: Blob;
  fileName: string;
}

export async function generateScratchCardImageAsset(
  card: ScratchCard,
  shopName = 'Pari Collection'
): Promise<ScratchCardImageAsset | null> {
  const qrValue = (card.qrToken || card.scratchCardCode || '').trim();
  if (!qrValue) return null;

  const qrDataUrl = await generateScratchQrDataUrl(qrValue);
  if (!qrDataUrl) return null;

  const qrImg = new Image();
  qrImg.src = qrDataUrl;
  await new Promise<void>((resolve, reject) => {
    qrImg.onload = () => resolve();
    qrImg.onerror = () => reject(new Error('Could not render QR image.'));
  });

  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 1040;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Boutique Cream & Blush Gradient Background
  const bgGrad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  bgGrad.addColorStop(0, '#FFFDF8');
  bgGrad.addColorStop(0.5, '#FFFFFF');
  bgGrad.addColorStop(1, '#FCE4EC');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer Gold Border + Inner Rose Hairline
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, 22, 22, canvas.width - 44, canvas.height - 44, 28);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(194, 24, 91, 0.22)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 36, 36, canvas.width - 72, canvas.height - 72, 20);
  ctx.stroke();

  // Top Header Emblem (Pari Fairy Logo)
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
      ctx.arc(canvas.width / 2, 92, 34, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#D4AF37';
      ctx.stroke();
      ctx.clip();
      ctx.drawImage(logoImg, 0, 0, sw, sh, canvas.width / 2 - 29, 63, 58, 58);
      ctx.restore();
    }
  } catch {
    // non-fatal
  }

  // Shop Title & Subtitle
  ctx.textAlign = 'center';
  ctx.fillStyle = '#C2185B';
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(shopName.toUpperCase(), canvas.width / 2, 158);

  ctx.fillStyle = '#5C4650';
  ctx.font = '600 15px system-ui, -apple-system, sans-serif';
  ctx.fillText('OFFICIAL SCRATCH CARD REWARD PASS', canvas.width / 2, 186);

  // Hero Reward Panel
  ctx.fillStyle = '#FFF9FC';
  ctx.strokeStyle = '#F3CDDB';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 70, 214, canvas.width - 140, 178, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#C2185B';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText(card.rewardValue, canvas.width / 2, 282);

  ctx.fillStyle = '#1F1419';
  ctx.font = '600 19px system-ui, -apple-system, sans-serif';
  const titleLines = wrapCanvasText(ctx, card.rewardTitle, canvas.width - 190);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, canvas.width / 2, 318 + idx * 24);
  });

  const metaParts = [
    `Min. Bill ₹${card.minPurchase.toLocaleString('en-IN')}`,
    `Valid till ${card.expiryDate}`,
  ];
  if (card.maxDiscount && card.maxDiscount > 0) {
    metaParts.push(`Max ₹${card.maxDiscount}`);
  }
  ctx.fillStyle = '#5C4650';
  ctx.font = '500 16px system-ui, -apple-system, sans-serif';
  ctx.fillText(metaParts.join('  ·  '), canvas.width / 2, 372);

  // Prominent Unique QR Code Frame
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 200, 424, 360, 360, 24);
  ctx.fill();
  ctx.stroke();
  ctx.drawImage(qrImg, 222, 446, 316, 316);

  ctx.fillStyle = '#1F1419';
  ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
  ctx.fillText('UNIQUE VERIFICATION QR CODE', canvas.width / 2, 816);

  ctx.fillStyle = '#5C4650';
  ctx.font = '500 14px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    'Scan from Admin, Super Admin or Cashier account to verify',
    canvas.width / 2,
    840
  );

  // Dashed Coupon Code Box
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#C2185B';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 7]);
  drawRoundedRect(ctx, 140, 868, canvas.width - 280, 72, 16);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#7A626D';
  ctx.font = '600 12px system-ui, -apple-system, sans-serif';
  ctx.fillText('COUPON CODE', canvas.width / 2, 892);

  ctx.fillStyle = '#C2185B';
  ctx.font = 'bold 28px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(card.scratchCardCode, canvas.width / 2, 924);

  // Footer
  ctx.fillStyle = '#7A626D';
  ctx.font = '500 14px system-ui, -apple-system, sans-serif';
  ctx.fillText('Offline Store Redemption Only · Present this card at billing counter', canvas.width / 2, 976);

  ctx.fillStyle = '#C2185B';
  ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
  ctx.fillText('Your Style, Your Elegance.', canvas.width / 2, 1004);

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to create image blob.'))),
      'image/png'
    );
  });

  return {
    dataUrl,
    blob,
    fileName: `${card.scratchCardCode}-pari-reward-card.png`,
  };
}

export async function downloadScratchCardQrPng(
  card: ScratchCard,
  shopName = 'Pari Collection'
): Promise<void> {
  const asset = await generateScratchCardImageAsset(card, shopName);
  if (!asset) return;
  const link = document.createElement('a');
  link.href = asset.dataUrl;
  link.download = asset.fileName;
  link.click();
}

export async function shareScratchCardImageOnWhatsApp(
  card: ScratchCard,
  captionText: string,
  shopName = 'Pari Collection'
): Promise<{ mode: 'shared' | 'downloaded' | 'cancelled'; asset: ScratchCardImageAsset | null }> {
  const asset = await generateScratchCardImageAsset(card, shopName);
  if (!asset) return { mode: 'cancelled', asset: null };

  const file = new File([asset.blob], asset.fileName, { type: 'image/png' });
  const canShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function' &&
    navigator.canShare({ files: [file] });

  if (canShareFiles) {
    try {
      await navigator.share({
        title: `${shopName} — Scratch Card Reward`,
        text: captionText,
        files: [file],
      });
      return { mode: 'shared', asset };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { mode: 'cancelled', asset };
      }
      // Fall through to download fallback
    }
  }

  const link = document.createElement('a');
  link.href = asset.dataUrl;
  link.download = asset.fileName;
  link.click();

  return { mode: 'downloaded', asset };
}
