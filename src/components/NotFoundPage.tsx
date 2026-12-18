import { ArrowLeft, Compass, Home, ShoppingBag, UserCircle2 } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { ROUTES } from '../routes.ts';
import { Breadcrumbs } from './Breadcrumbs.tsx';
import { PageMeta } from './PageMeta.tsx';

export function NotFoundPage() {
  const location = useLocation();

  return (
    <section className="py-14 md:py-20 bg-[#FFFCFA] min-h-[70vh]">
      <PageMeta
        title="Page Not Found (404) – Pari Collection"
        description="The requested page on Pari Collection could not be found. Browse our fashion collections, store offers, or Customer Portal."
        noIndex
      />
      <div className="max-w-2xl mx-auto px-4 md:px-7 space-y-6 text-center">
        <div className="flex justify-center">
          <Breadcrumbs items={[{ label: 'Home', to: ROUTES.HOME }, { label: '404 Not Found' }]} />
        </div>

        <div className="bg-white rounded-2xl border border-[#F3CDDB] p-8 md:p-10 shadow-xs space-y-4">
          <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#FFF3F7] border border-[#F3CDDB] text-[#C2185B] mx-auto">
            <Compass className="w-7 h-7" />
          </span>
          <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#C2185B]">Error 404</p>
          <h1 className="font-display text-3xl md:text-4xl font-bold text-[#1F1419]">
            This Page Could Not Be Found
          </h1>
          <p className="text-sm text-[#5C4650] max-w-md mx-auto">
            We couldn&apos;t find any route matching <code className="font-mono text-[#C2185B]">{location.pathname}</code>. Explore one of our store sections below.
          </p>

          <div className="pt-3 flex flex-wrap items-center justify-center gap-3">
            <Link
              to={ROUTES.HOME}
              className="min-h-[44px] px-5 rounded-xl bg-[#C2185B] hover:bg-[#A01149] text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <Home className="w-4 h-4" />
              <span>Return Home</span>
            </Link>
            <Link
              to={ROUTES.OFFERS}
              className="min-h-[44px] px-5 rounded-xl border border-[#1F1419]/15 bg-white hover:border-[#C2185B] text-[#1F1419] text-sm font-semibold inline-flex items-center gap-2"
            >
              <ShoppingBag className="w-4 h-4 text-[#C2185B]" />
              <span>Latest Offers</span>
            </Link>
            <Link
              to={ROUTES.LOGIN}
              className="min-h-[44px] px-5 rounded-xl border border-[#1F1419]/15 bg-white hover:border-[#C2185B] text-[#1F1419] text-sm font-semibold inline-flex items-center gap-2"
            >
              <UserCircle2 className="w-4 h-4 text-[#C2185B]" />
              <span>Customer Login</span>
            </Link>
          </div>
        </div>

        <Link
          to={ROUTES.SITEMAP}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C2185B] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>View full Website Sitemap</span>
        </Link>
      </div>
    </section>
  );
}
