import QRCode from 'qrcode';
import type { ScratchCard } from '../types.ts';

export function buildScratchVerifyUrl(qrToken: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/verify-card/${encodeURIComponent(qrToken)}`;
}

export async function generateScratchQrDataUrl(qrToken: string): Promise<string> {
  if (!qrToken) return '';
  return QRCode.toDataURL(buildScratchVerifyUrl(qrToken), {
    width: 320,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#1F1419', light: '#FFFFFF' },
  });
}

export async function downloadScratchCardQrPng(card: ScratchCard, shopName = 'Pari Collection'): Promise<void> {
  if (!card.qrToken) return;
  const qrDataUrl = await generateScratchQrDataUrl(card.qrToken);
  if (!qrDataUrl) return;

  const qrImg = new Image();
  qrImg.src = qrDataUrl;
  await new Promise<void>((resolve, reject) => {
    qrImg.onload = () => resolve();
    qrImg.onerror = () => reject(new Error('Could not render QR image.'));
  });

  const canvas = document.createElement('canvas');
  canvas.width = 760;
  canvas.height = 960;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Boutique Cream & Rose Gradient
  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  grad.addColorStop(0, '#FFFDF8');
  grad.addColorStop(0.5, '#FFFFFF');
  grad.addColorStop(1, '#FCE4EC');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Soft gold border
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  // Boutique Logo Emblem (if loaded)
  try {
    const logoImg = new Image();
    logoImg.src = '/assets/aistudio/WhatsApp_Image_2026-12-17_at_11.22.11_PM_0c0d0372.jpeg';
    await new Promise<void>((resolve) => {
      logoImg.onload = () => resolve();
      logoImg.onerror = () => resolve();
    });
    if (logoImg.naturalWidth > 0) {
      const sw = logoImg.naturalWidth;
      const sh = logoImg.naturalHeight;
      ctx.save();
      ctx.beginPath();
      ctx.arc(canvas.width / 2, 74, 30, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#D4AF37';
      ctx.stroke();
      ctx.clip();
      ctx.drawImage(logoImg, sw * 0.08, sh * 0.08, sw * 0.84, sh * 0.84, canvas.width / 2 - 26, 48, 52, 52);
      ctx.restore();
    }
  } catch {
    // non-fatal
  }

  // Header
  ctx.fillStyle = '#C2185B';
  ctx.textAlign = 'center';
  ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(shopName.toUpperCase(), canvas.width / 2, 132);

  ctx.fillStyle = '#5C4650';
  ctx.font = '600 17px system-ui, -apple-system, sans-serif';
  ctx.fillText('OFFICIAL SCRATCH CARD VERIFICATION PASS', canvas.width / 2, 162);

  // Reward Hero
  ctx.fillStyle = '#1F1419';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText(card.rewardValue, canvas.width / 2, 204);

  ctx.fillStyle = '#5C4650';
  ctx.font = '500 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Min. Purchase ₹${card.minPurchase} · Valid till ${card.expiryDate}`, canvas.width / 2, 246);

  // QR Container Card
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#F3CDDB';
  ctx.lineWidth = 3;
  ctx.fillRect(190, 290, 380, 380);
  ctx.strokeRect(190, 290, 380, 380);
  ctx.drawImage(qrImg, 215, 315, 330, 330);

  // Code Box
  ctx.fillStyle = '#1F1419';
  ctx.font = 'bold 28px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(card.scratchCardCode, canvas.width / 2, 740);

  ctx.fillStyle = '#7A626D';
  ctx.font = '500 17px system-ui, -apple-system, sans-serif';
  ctx.fillText('Present this QR code at the billing counter for single-use redemption.', canvas.width / 2, 800);
  ctx.fillText('Cannot be transferred or redeemed more than once.', canvas.width / 2, 830);

  ctx.fillStyle = '#C2185B';
  ctx.font = 'bold 16px system-ui, -apple-system, sans-serif';
  ctx.fillText('Your Style, Your Elegance.', canvas.width / 2, 892);

  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `${card.scratchCardCode}-qr.png`;
  link.click();
}
