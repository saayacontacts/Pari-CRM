import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function Breadcrumbs({ items, className = '' }: BreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb" className={`flex flex-wrap items-center gap-1.5 text-xs text-[#7A626D] ${className}`}>
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <span key={`${item.label}-${idx}`} className="inline-flex items-center gap-1.5">
            {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-[#7A626D]/60 shrink-0" aria-hidden="true" />}
            {item.to && !isLast ? (
              <Link
                to={item.to}
                className="font-medium text-[#5C4650] hover:text-[#C2185B] transition-colors"
              >
                {item.label}
              </Link>
            ) : (
              <span className={isLast ? 'font-semibold text-[#C2185B]' : 'font-medium text-[#5C4650]'}>
                {item.label}
              </span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
