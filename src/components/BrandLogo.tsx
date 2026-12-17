export const PARI_LOGO_SRC = '/assets/aistudio/WhatsApp_Image_2026-12-17_at_11.22.11_PM_0c0d0372.jpeg';

interface BrandLogoProps {
  src?: string;
  alt?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'w-7 h-7 rounded-lg',
  sm: 'w-9 h-9 rounded-xl',
  md: 'w-11 h-11 rounded-xl',
  lg: 'w-14 h-14 rounded-2xl',
} as const;

export function BrandLogo({
  src,
  alt = 'Pari Collection Logo',
  size = 'sm',
  className = '',
}: BrandLogoProps) {
  const imageSrc = src?.trim() || PARI_LOGO_SRC;
  return (
    <span
      className={`inline-flex items-center justify-center bg-white border border-[#F0D78C]/70 overflow-hidden shrink-0 shadow-2xs ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src={imageSrc}
        alt={alt}
        className="w-full h-full object-cover object-center scale-[1.14]"
      />
    </span>
  );
}
