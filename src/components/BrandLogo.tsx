export const PARI_LOGO_SRC = '/assets/pari-logo.png';

interface BrandLogoProps {
  src?: string;
  alt?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | '2xl' | '3xl';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'w-7 h-7',
  sm: 'w-9 h-9',
  md: 'w-11 h-11',
  lg: 'w-14 h-14',
  '2xl': 'w-16 h-16 sm:w-[72px] sm:h-[72px] md:w-20 md:h-20',
  '3xl': 'w-28 h-28 sm:w-[132px] sm:h-[132px]',
} as const;

export function BrandLogo({
  src,
  alt = 'Pari Collection Logo',
  size = 'sm',
  className = '',
}: BrandLogoProps) {
  const imageSrc = src?.trim() || PARI_LOGO_SRC;
  return (
    <span className={`inline-flex items-center justify-center shrink-0 ${SIZE_CLASSES[size]} ${className}`}>
      <img
        src={imageSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        className="w-full h-full object-contain object-center drop-shadow-xs"
      />
    </span>
  );
}
