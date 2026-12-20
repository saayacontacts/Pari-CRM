import { useEffect, useState } from 'react';
import { QrCode } from 'lucide-react';
import { generateScratchQrDataUrl } from '../utils/scratchQrExport.ts';

interface ScratchCardQrBadgeProps {
  qrValue: string;
  label?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  onClick?: () => void;
}

const SIZE_CLASSES: Record<NonNullable<ScratchCardQrBadgeProps['size']>, string> = {
  xs: 'w-11 h-11 p-1',
  sm: 'w-16 h-16 p-1.5',
  md: 'w-20 h-20 p-1.5',
  lg: 'w-40 h-40 p-2',
};

export function ScratchCardQrBadge({
  qrValue,
  label,
  size = 'sm',
  className = '',
  onClick,
}: ScratchCardQrBadgeProps) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    let cancelled = false;
    const clean = qrValue.trim();
    if (!clean) {
      setDataUrl('');
      return;
    }
    generateScratchQrDataUrl(clean)
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [qrValue]);

  const boxClass = `rounded-xl bg-white border border-[#F3CDDB] flex items-center justify-center shrink-0 overflow-hidden ${SIZE_CLASSES[size]} ${
    onClick ? 'cursor-pointer hover:border-[#C2185B] transition-colors' : ''
  } ${className}`;

  const content = dataUrl ? (
    <img
      src={dataUrl}
      alt={label || 'Unique scratch card verification QR code'}
      className="w-full h-full object-contain"
    />
  ) : (
    <QrCode className="w-1/2 h-1/2 text-[#C2185B]/45" aria-hidden="true" />
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={boxClass}
        title={label || 'View QR Code'}
        aria-label={label || 'View enlarged QR Code'}
      >
        {content}
      </button>
    );
  }

  return (
    <div className={boxClass} aria-label={label || 'Unique scratch card verification QR code'}>
      {content}
    </div>
  );
}
