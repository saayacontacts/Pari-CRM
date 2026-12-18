export const ROUTES = {
  // Public Website Pages
  HOME: '/',
  ABOUT: '/about',
  OFFERS: '/offers',
  STORE_LOCATION: '/store-location',
  CONTACT: '/contact',
  REVIEWS: '/reviews',
  FAQ: '/faq',
  PRIME_MEMBERSHIP: '/prime-membership',
  SCRATCH: '/scratch',
  SCRATCH_CARD: '/scratch/:cardCode',
  VERIFY_CARD: '/verify-card/:token',
  SUCCESS: '/membership-pass',

  // Legal & Info Pages
  GRIEVANCE: '/grievance',
  SITEMAP: '/sitemap',
  PRIVACY: '/privacy-policy',
  TERMS: '/terms',
  REFUND_POLICY: '/refund-policy',
  COUPON_POLICY: '/coupon-policy',
  SHIPPING_POLICY: '/shipping-policy',
  DISCLAIMER: '/disclaimer',
  COOKIE_POLICY: '/cookie-policy',

  // Customer Auth & Protected Portal Pages
  LOGIN: '/login',
  REGISTER: '/register',
  FORGOT_PASSWORD: '/forgot-password',
  ACCOUNT: '/account',
  ACCOUNT_PROFILE: '/account/profile',
  ACCOUNT_COUPONS: '/account/coupons',
  ACCOUNT_SCRATCH_CARDS: '/account/scratch-cards',
  ACCOUNT_PURCHASES: '/account/purchases',
  ACCOUNT_NOTIFICATIONS: '/account/notifications',
  ACCOUNT_REWARDS: '/account/rewards',
  ACCOUNT_SUPPORT: '/account/support',

  // Admin Pages
  ADMIN_LOGIN: '/admin/login',
  ADMIN_DASHBOARD: '/admin/dashboard',
  ADMIN_CUSTOMERS: '/admin/customers',
  ADMIN_CUSTOMERS_ADD: '/admin/customers/add',
  ADMIN_CUSTOMER_CATEGORIES: '/admin/customer-categories',
  ADMIN_CUSTOMER_SEGMENTS: '/admin/customer-segments',
  ADMIN_CUSTOMER_DETAILS: '/admin/customers/:id',
  ADMIN_WHATSAPP: '/admin/whatsapp',
  ADMIN_WHATSAPP_TEMPLATES: '/admin/whatsapp/templates',
  ADMIN_WHATSAPP_CAMPAIGNS: '/admin/whatsapp/campaigns',
  ADMIN_WHATSAPP_CAMPAIGNS_CREATE: '/admin/whatsapp/campaigns/create',
  ADMIN_WHATSAPP_HISTORY: '/admin/whatsapp/history',
  ADMIN_WHATSAPP_SUBSCRIPTIONS: '/admin/whatsapp/subscriptions',
  ADMIN_COUPONS: '/admin/coupons',
  ADMIN_COUPONS_CREATE: '/admin/coupons/create',
  ADMIN_SCRATCH_CARDS: '/admin/scratch-cards',
  ADMIN_SCRATCH_CARDS_GENERATE: '/admin/scratch-cards/generate',
  ADMIN_REDEMPTIONS: '/admin/redemptions',
  ADMIN_SALES: '/admin/sales',
  ADMIN_SALES_ADD: '/admin/sales/add',
  ADMIN_REWARDS: '/admin/rewards',
  ADMIN_LOYALTY: '/admin/loyalty',
  ADMIN_REPORTS: '/admin/reports',
  ADMIN_REPORTS_CUSTOMERS: '/admin/reports/customers',
  ADMIN_REPORTS_CAMPAIGNS: '/admin/reports/campaigns',
  ADMIN_REPORTS_COUPONS: '/admin/reports/coupons',
  ADMIN_REPORTS_REDEMPTIONS: '/admin/reports/redemptions',
  ADMIN_REPORTS_SALES: '/admin/reports/sales',
  ADMIN_OFFERS: '/admin/offers',
  ADMIN_REVIEWS: '/admin/reviews',
  ADMIN_FAQS: '/admin/faqs',
  ADMIN_ENQUIRIES: '/admin/enquiries',
  ADMIN_PAGES: '/admin/pages',
  ADMIN_SETTINGS_FOOTER: '/admin/settings/footer',
  ADMIN_SETTINGS: '/admin/settings',

  // Cashier Pages
  CASHIER_LOGIN: '/cashier/login',
  CASHIER_DASHBOARD: '/cashier/dashboard',
  CASHIER_SCAN: '/cashier/scan',
  CASHIER_VERIFY: '/cashier/verify',
  CASHIER_REDEMPTIONS: '/cashier/redemptions',
  CASHIER_PROFILE: '/cashier/profile',
} as const;

export function adminCustomerDetailsPath(id: string): string {
  return `/admin/customers/${encodeURIComponent(id)}`;
}

export function scratchCardPath(code: string): string {
  return `/scratch/${encodeURIComponent(code)}`;
}

export interface PublicPageMetaEntry {
  path: string;
  label: string;
  title: string;
  description: string;
  includeInSitemap: boolean;
}

export const PUBLIC_PAGE_CATALOG: PublicPageMetaEntry[] = [
  {
    path: ROUTES.HOME,
    label: 'Home',
    title: "Pari Collection – Women's Fashion Store & Prime Membership",
    description:
      "Discover curated sarees, designer kurtis, suits, dresses, and Lucky Shopping Scratch Cards at Pari Collection women's fashion store.",
    includeInSitemap: true,
  },
  {
    path: ROUTES.ABOUT,
    label: 'About Us',
    title: "About Pari Collection – Heritage Women's Fashion Store",
    description:
      "Learn about Pari Collection, our craftsmanship in ethnic and festive women's fashion, and our offline store Prime Membership.",
    includeInSitemap: true,
  },
  {
    path: ROUTES.OFFERS,
    label: 'Latest Offers',
    title: 'Latest Store Offers & Campaigns – Pari Collection',
    description:
      'View active store promotions, festive coupon campaigns, and scratch card rewards ready to claim in your Customer Account.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.STORE_LOCATION,
    label: 'Store Location',
    title: 'Store Location & Opening Hours – Pari Collection',
    description:
      'Find Pari Collection showroom address, opening hours, phone contact, and Google Maps directions for your next visit.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.CONTACT,
    label: 'Contact Us',
    title: 'Contact Us & Store Enquiries – Pari Collection',
    description:
      'Reach Pari Collection via WhatsApp, phone, email, or submit an enquiry directly to our styling and billing support team.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.REVIEWS,
    label: 'Customer Reviews',
    title: 'Customer Reviews & Testimonials – Pari Collection',
    description:
      'Read verified shopper stories and reviews about Pari Collection bridal sarees, designer kurtis, and Prime Membership rewards.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.FAQ,
    label: 'FAQ',
    title: 'Frequently Asked Questions – Pari Collection',
    description:
      'Find answers on Pari Collection Prime Membership, single-use scratch card redemption, coupons, and WhatsApp updates.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.PRIME_MEMBERSHIP,
    label: 'Prime Membership',
    title: 'Join Prime Membership & Get Scratch Card – Pari Collection',
    description:
      'Register in seconds for Pari Collection Prime Membership and unlock your instant pre-assigned Lucky Shopping Scratch Card.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.LOGIN,
    label: 'Customer Login',
    title: 'Customer Login – Pari Collection Member Portal',
    description:
      'Sign in to your Pari Collection Customer Account using your WhatsApp number, email, or Google to view coupons and scratch cards.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.REGISTER,
    label: 'Customer Registration',
    title: 'Create Customer Account – Pari Collection',
    description:
      'Register your Pari Collection Customer Account to receive a unique PARI ID, scratch cards, and personalized store offers.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.FORGOT_PASSWORD,
    label: 'Forgot Password',
    title: 'Reset Customer Password – Pari Collection',
    description:
      'Recover or reset your Pari Collection Customer Portal password securely using your email or registered WhatsApp mobile number.',
    includeInSitemap: false,
  },
  {
    path: ROUTES.SITEMAP,
    label: 'Sitemap',
    title: 'Website Sitemap – Pari Collection',
    description:
      'Browse the complete directory of Pari Collection store pages, fashion collections, membership links, and store policies.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.GRIEVANCE,
    label: 'Grievance & Complaints',
    title: 'Grievance & Customer Escalations – Pari Collection',
    description:
      'Contact Pari Collection store management for billing, product, coupon, or privacy grievance resolution.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.PRIVACY,
    label: 'Privacy Policy',
    title: 'Privacy Policy – Pari Collection',
    description:
      'Learn how Pari Collection protects your WhatsApp number, Customer ID, purchase records, and portal privacy.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.TERMS,
    label: 'Terms & Conditions',
    title: 'Terms & Conditions – Pari Collection',
    description:
      'Review terms governing Pari Collection Prime Membership, promotional campaigns, and offline store coupon redemptions.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.REFUND_POLICY,
    label: 'Refund & Exchange Policy',
    title: 'Refund & Exchange Policy – Pari Collection',
    description:
      'Read Pari Collection 7-day offline store exchange guidelines and eligibility criteria for ethnic and occasion wear.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.COUPON_POLICY,
    label: 'Coupon & Scratch Card Policy',
    title: 'Coupon & Scratch Card Policy – Pari Collection',
    description:
      'Understand single-use rules, expiry dates, and billing counter verification for Pari Collection scratch cards and coupons.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.SHIPPING_POLICY,
    label: 'Shipping & Delivery Policy',
    title: 'Shipping & Delivery Policy – Pari Collection',
    description:
      'Details on local courier, bespoke tailoring dispatch, and in-store pickup arrangements at Pari Collection.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.DISCLAIMER,
    label: 'Disclaimer',
    title: 'Store Disclaimer – Pari Collection',
    description:
      'Important store disclaimer regarding fabric colors, handcrafted weaves, and promotional offer availability.',
    includeInSitemap: true,
  },
  {
    path: ROUTES.COOKIE_POLICY,
    label: 'Cookie Policy',
    title: 'Cookie Policy – Pari Collection',
    description:
      'Information on essential browser session usage and zero third-party ad tracking at Pari Collection.',
    includeInSitemap: true,
  },
];
