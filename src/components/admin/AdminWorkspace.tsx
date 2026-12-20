import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Award,
  Ban,
  BarChart3,
  Camera,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  TicketCheck,
  Users,
  X,
} from 'lucide-react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import { api, setAuthToken } from '../../api.ts';
import { PUBLIC_PAGE_CATALOG, ROUTES, adminCustomerDetailsPath, scratchCardPath } from '../../routes.ts';
import type {
  AdminDashboardData,
  CampaignCategory,
  Coupon,
  Customer,
  CustomerSegment,
  FooterStyle,
  RewardId,
  ScratchCard,
  ScratchCardStatus,
  ScratchVerifyResult,
  StaffRole,
} from '../../types.ts';
import { downloadScratchCardQrPng } from '../../utils/scratchQrExport.ts';
import { BrandLogo } from '../BrandLogo.tsx';
import { Breadcrumbs } from '../Breadcrumbs.tsx';
import { PageMeta } from '../PageMeta.tsx';
import { ScratchCardQrBadge } from '../ScratchCardQrBadge.tsx';
import { QrCounterStudio } from './QrCounterStudio.tsx';
import { WhatsAppStudio } from './WhatsAppStudio.tsx';

export type AdminPageSection =
  | 'dashboard'
  | 'customers'
  | 'customers-add'
  | 'customer-categories'
  | 'customer-segments'
  | 'customer-details'
  | 'whatsapp'
  | 'whatsapp-templates'
  | 'whatsapp-campaigns'
  | 'whatsapp-campaigns-create'
  | 'whatsapp-history'
  | 'whatsapp-subscriptions'
  | 'coupons'
  | 'coupons-create'
  | 'scratch-cards'
  | 'scratch-cards-generate'
  | 'redemptions'
  | 'sales'
  | 'sales-add'
  | 'rewards'
  | 'loyalty'
  | 'reports'
  | 'reports-customers'
  | 'reports-campaigns'
  | 'reports-coupons'
  | 'reports-redemptions'
  | 'reports-sales'
  | 'offers'
  | 'reviews'
  | 'faqs'
  | 'enquiries'
  | 'pages'
  | 'settings-footer'
  | 'settings';

interface AdminWorkspaceProps {
  section: AdminPageSection;
  actor: string;
  role: StaffRole;
  onLogout: () => void;
}

const REWARD_OPTIONS: { id: RewardId; label: string; minSpend: number; summary: string }[] = [
  { id: 'off50', label: '₹50 OFF on shopping above ₹499', minSpend: 499, summary: 'Flat ₹50 discount on ₹499+ bill' },
  { id: 'off100', label: '₹100 OFF on shopping above ₹999', minSpend: 999, summary: 'Flat ₹100 discount on ₹999+ bill' },
  { id: 'off150', label: '₹150 OFF on shopping above ₹1499', minSpend: 1499, summary: 'Flat ₹150 discount on ₹1499+ bill' },
  { id: 'pct5', label: '5% OFF on shopping above ₹799 (Max ₹200)', minSpend: 799, summary: '5% store discount capped at ₹200' },
  { id: 'pct10', label: '10% OFF on shopping above ₹1499 (Max ₹350)', minSpend: 1499, summary: '10% VIP discount capped at ₹350' },
  { id: 'special_gift', label: 'Special Gift on shopping above ₹999', minSpend: 999, summary: 'Complimentary store accessory gift' },
  { id: 'next_coupon', label: 'Next Purchase Discount Coupon (Min ₹799)', minSpend: 799, summary: 'Return visit bonus reward coupon' },
];

const WHATSAPP_TEMPLATE_LIBRARY = [
  {
    id: 'welcome-scratch',
    title: 'Welcome Prime Member + Scratch Card',
    category: 'Onboarding',
    body: 'Namaste {name}! Welcome to Pari Collection Prime Membership. Your lucky scratch card {coupon} ({reward}) is ready. Open & scratch: {scratchLink}',
  },
  {
    id: 'festive-drop',
    title: 'Festive Saree & Suit Arrival Offer',
    category: 'Festival',
    body: 'Namaste {name}! New festive Banarasi sarees & designer suits have arrived at Pari Collection. Enjoy {reward} using code {coupon} on min bill ₹{minSpend} before {expiry}.',
  },
  {
    id: 'expiry-reminder',
    title: '48-Hour Reward Expiry Reminder',
    category: 'Retention',
    body: 'Reminder for {name}: Your Pari Collection reward {coupon} ({reward}) expires on {expiry}. Visit the store counter before it expires! Card link: {scratchLink}',
  },
  {
    id: 'vip-preview',
    title: 'VIP Early Access Invitation',
    category: 'VIP',
    body: 'Exclusive VIP Preview for {name}! Enjoy priority styling + {reward} with coupon {coupon} at Pari Collection. Valid until {expiry}.',
  },
];

const SECTION_META: Record<AdminPageSection, { title: string; subtitle: string; group: string }> = {
  dashboard: { title: 'Admin Dashboard Overview', subtitle: 'Real-time store KPIs, redemptions, and CRM shortcuts', group: 'overview' },
  customers: { title: 'All Customers', subtitle: 'Search members, review spending, and inspect profiles', group: 'customers' },
  'customers-add': { title: 'Add Customer', subtitle: 'Register a walk-in customer and generate their Prime ID + welcome card', group: 'customers' },
  'customer-categories': { title: 'Customer Categories', subtitle: 'Breakdown of registered members by preference category', group: 'customers' },
  'customer-segments': { title: 'Customer Segments', subtitle: 'Manage New, Repeat, and VIP loyalty segments', group: 'customers' },
  'customer-details': { title: 'Customer Profile', subtitle: 'Complete customer activity, coupons, scratch cards, and purchases', group: 'customers' },
  whatsapp: { title: 'WhatsApp Studio', subtitle: 'Zero-cost bulk WhatsApp Click-to-Chat sender & broadcast queues', group: 'whatsapp' },
  'whatsapp-templates': { title: 'Message Templates', subtitle: 'Pre-approved festive, onboarding, and reminder message templates', group: 'whatsapp' },
  'whatsapp-campaigns': { title: 'Promotional Campaigns', subtitle: 'Active and paused WhatsApp & QR campaigns', group: 'whatsapp' },
  'whatsapp-campaigns-create': { title: 'Create Promotional Campaign', subtitle: 'Launch a new campaign synced to the Customer Portal', group: 'whatsapp' },
  'whatsapp-history': { title: 'Campaign & Send History', subtitle: 'Audit log of WhatsApp campaigns, broadcasts, and claims', group: 'whatsapp' },
  'whatsapp-subscriptions': { title: 'WhatsApp Subscriptions', subtitle: 'Footer opt-in and unsubscribe records', group: 'whatsapp' },
  coupons: { title: 'Coupons & Counter Verification', subtitle: 'Verify, edit, and manage issued store coupons', group: 'coupons' },
  'coupons-create': { title: 'Create Store Coupon', subtitle: 'Issue a pre-assigned reward coupon directly to a customer', group: 'coupons' },
  'scratch-cards': { title: 'Scratch Cards Ledger', subtitle: 'Track Issued, Scratched, Redeemed, and Expired QR cards', group: 'coupons' },
  'scratch-cards-generate': { title: 'Generate Scratch Cards & QR Standee', subtitle: 'Assign single or bulk sequential PARISC scratch cards', group: 'coupons' },
  redemptions: { title: 'Counter Redemptions Desk', subtitle: 'Verify QR codes / card codes and review immutable redemption history', group: 'coupons' },
  sales: { title: 'Store Sales & Purchases', subtitle: 'In-store invoice and purchase log linked to Customer IDs', group: 'sales' },
  'sales-add': { title: 'Record Store Purchase', subtitle: 'Log a walk-in sale and optionally redeem a coupon in one step', group: 'sales' },
  rewards: { title: 'Reward Tiers Configuration', subtitle: 'Configured scratch card and coupon prize slabs', group: 'sales' },
  loyalty: { title: 'Loyalty Program Tiers', subtitle: 'New, Repeat, and VIP tier distribution across store members', group: 'sales' },
  reports: { title: 'Reports Hub', subtitle: 'Analytics hub for customers, campaigns, coupons, redemptions, and sales', group: 'reports' },
  'reports-customers': { title: 'Customer Growth Report', subtitle: 'Segment, city, and WhatsApp opt-in analytics with CSV export', group: 'reports' },
  'reports-campaigns': { title: 'Campaign Performance Report', subtitle: 'Issued vs. redeemed conversion metrics across campaigns', group: 'reports' },
  'reports-coupons': { title: 'Coupon Utilization Report', subtitle: 'Active, scratched, redeemed, and expired coupon metrics', group: 'reports' },
  'reports-redemptions': { title: 'Scratch Card Redemptions Report', subtitle: 'Daily, monthly, and cashier-wise redemption metrics', group: 'reports' },
  'reports-sales': { title: 'Store Sales Revenue Report', subtitle: 'Total revenue, average bill value, and coupon discount metrics', group: 'reports' },
  offers: { title: 'Public Offers Sync', subtitle: 'Active store campaigns mirrored on /offers', group: 'website' },
  reviews: { title: 'Customer Reviews Management', subtitle: 'Public testimonials moderation status', group: 'website' },
  faqs: { title: 'FAQs Management', subtitle: 'Store FAQ publishing status', group: 'website' },
  enquiries: { title: 'Website Contact Enquiries', subtitle: 'Messages submitted from the /contact form', group: 'website' },
  pages: { title: 'Website Pages Directory', subtitle: 'All public SEO URLs and sitemap inclusion status', group: 'website' },
  'settings-footer': { title: 'Footer & Social Links Settings', subtitle: 'Configure store footer theme, promo copy, and social media links', group: 'settings' },
  settings: { title: 'Store & System Settings', subtitle: 'Store identity, cashier passcode, database status, and audit logs', group: 'settings' },
};

function todayPlus(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

interface SidebarGroup {
  id: string;
  label: string;
  icon: typeof LayoutDashboard;
  links: Array<{ to: string; label: string; end?: boolean }>;
}

const SIDEBAR_GROUPS: SidebarGroup[] = [
  {
    id: 'overview',
    label: 'Dashboard',
    icon: LayoutDashboard,
    links: [{ to: ROUTES.ADMIN_DASHBOARD, label: 'Overview', end: true }],
  },
  {
    id: 'customers',
    label: 'Customer Management',
    icon: Users,
    links: [
      { to: ROUTES.ADMIN_CUSTOMERS, label: 'All Customers', end: true },
      { to: ROUTES.ADMIN_CUSTOMERS_ADD, label: 'Add Customer' },
      { to: ROUTES.ADMIN_CUSTOMER_CATEGORIES, label: 'Categories' },
      { to: ROUTES.ADMIN_CUSTOMER_SEGMENTS, label: 'Segments' },
    ],
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp CRM',
    icon: MessageCircle,
    links: [
      { to: ROUTES.ADMIN_WHATSAPP, label: 'WhatsApp Studio', end: true },
      { to: ROUTES.ADMIN_WHATSAPP_TEMPLATES, label: 'Templates' },
      { to: ROUTES.ADMIN_WHATSAPP_CAMPAIGNS, label: 'Campaigns', end: true },
      { to: ROUTES.ADMIN_WHATSAPP_CAMPAIGNS_CREATE, label: 'Create Campaign' },
      { to: ROUTES.ADMIN_WHATSAPP_HISTORY, label: 'Sent History' },
      { to: ROUTES.ADMIN_WHATSAPP_SUBSCRIPTIONS, label: 'Subscriptions' },
    ],
  },
  {
    id: 'coupons',
    label: 'Coupons & Scratch Cards',
    icon: TicketCheck,
    links: [
      { to: ROUTES.ADMIN_COUPONS, label: 'All Coupons', end: true },
      { to: ROUTES.ADMIN_COUPONS_CREATE, label: 'Create Coupon' },
      { to: ROUTES.ADMIN_SCRATCH_CARDS, label: 'Scratch Cards', end: true },
      { to: ROUTES.ADMIN_SCRATCH_CARDS_GENERATE, label: 'Generate & QR Counter' },
      { to: ROUTES.ADMIN_REDEMPTIONS, label: 'Redemptions' },
    ],
  },
  {
    id: 'sales',
    label: 'Sales & Rewards',
    icon: ShoppingBag,
    links: [
      { to: ROUTES.ADMIN_SALES, label: 'Sales Ledger', end: true },
      { to: ROUTES.ADMIN_SALES_ADD, label: 'Add Purchase' },
      { to: ROUTES.ADMIN_REWARDS, label: 'Reward Tiers' },
      { to: ROUTES.ADMIN_LOYALTY, label: 'Loyalty Program' },
    ],
  },
  {
    id: 'reports',
    label: 'Reports',
    icon: BarChart3,
    links: [
      { to: ROUTES.ADMIN_REPORTS, label: 'Reports Hub', end: true },
      { to: ROUTES.ADMIN_REPORTS_CUSTOMERS, label: 'Customer Report' },
      { to: ROUTES.ADMIN_REPORTS_CAMPAIGNS, label: 'Campaign Report' },
      { to: ROUTES.ADMIN_REPORTS_COUPONS, label: 'Coupon Report' },
      { to: ROUTES.ADMIN_REPORTS_REDEMPTIONS, label: 'Redemption Report' },
      { to: ROUTES.ADMIN_REPORTS_SALES, label: 'Sales Report' },
    ],
  },
  {
    id: 'website',
    label: 'Website Management',
    icon: Globe,
    links: [
      { to: ROUTES.ADMIN_OFFERS, label: 'Offers' },
      { to: ROUTES.ADMIN_REVIEWS, label: 'Reviews' },
      { to: ROUTES.ADMIN_FAQS, label: 'FAQs' },
      { to: ROUTES.ADMIN_ENQUIRIES, label: 'Enquiries' },
      { to: ROUTES.ADMIN_PAGES, label: 'Pages Directory' },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    links: [
      { to: ROUTES.ADMIN_SETTINGS_FOOTER, label: 'Footer & Social Links' },
      { to: ROUTES.ADMIN_SETTINGS, label: 'Store & System', end: true },
    ],
  },
];

export function AdminWorkspace({ section, actor, role, onLogout }: AdminWorkspaceProps) {
  const navigate = useNavigate();
  const { id: customerParamId } = useParams<{ id: string }>();

  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [qrPreviewCard, setQrPreviewCard] = useState<ScratchCard | null>(null);

  const meta = SECTION_META[section];
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => ({
    overview: true,
    customers: true,
    whatsapp: true,
    coupons: true,
    sales: true,
    reports: true,
    website: true,
    settings: true,
  }));

  // Ensure current section's group is expanded when navigating
  useEffect(() => {
    setOpenGroups((prev) => ({ ...prev, [meta.group]: true }));
    setMobileMenuOpen(false);
  }, [meta.group, section]);

  // Customer filters & Add Customer form
  const [crmQuery, setCrmQuery] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<'ALL' | CustomerSegment>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustCity, setNewCustCity] = useState('');
  const [newCustBirthday, setNewCustBirthday] = useState('');
  const [newCustCategory, setNewCustCategory] = useState('Female');
  const [newCustOptIn, setNewCustOptIn] = useState(true);
  const [addingCustomer, setAddingCustomer] = useState(false);

  // Customer detail quick-assign states
  const [inspectorCouponReward, setInspectorCouponReward] = useState<RewardId>('off100');
  const [inspectorScratchReward, setInspectorScratchReward] = useState<RewardId | 'random'>('random');
  const [togglingBlock, setTogglingBlock] = useState(false);

  // Scratch card verify & redeem desk
  const [scVerifyCode, setScVerifyCode] = useState('');
  const [scVerifyResult, setScVerifyResult] = useState<ScratchVerifyResult | null>(null);
  const [scVerifyLoading, setScVerifyLoading] = useState(false);
  const [scRedeemNotes, setScRedeemNotes] = useState('');
  const [scRedeeming, setScRedeeming] = useState(false);
  const [scConfirmOpen, setScConfirmOpen] = useState(false);
  const [redemptionSearch, setRedemptionSearch] = useState('');

  // Report filters
  const [reportPeriod, setReportPeriod] = useState<'ALL' | 'DAILY' | 'MONTHLY'>('ALL');
  const [reportSearch, setReportSearch] = useState('');

  // Coupon verify / issue / edit
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyResult, setVerifyResult] = useState<{
    status: 'valid' | 'redeemed' | 'expired' | 'not_found';
    coupon: Coupon | null;
    message: string;
  } | null>(null);
  const [redeemStaff, setRedeemStaff] = useState(actor);
  const [redeemBill, setRedeemBill] = useState('');

  const [issueName, setIssueName] = useState('');
  const [issuePhone, setIssuePhone] = useState('');
  const [issueReward, setIssueReward] = useState<RewardId>('off100');
  const [issueExpiry, setIssueExpiry] = useState(todayPlus(14));
  const [newlyIssued, setNewlyIssued] = useState<Coupon | null>(null);

  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);
  const [editExpiry, setEditExpiry] = useState('');
  const [editName, setEditName] = useState('');
  const [editReward, setEditReward] = useState<RewardId>('off100');

  // Scratch Card generator & filter
  const [scAssignMode, setScAssignMode] = useState<'single' | 'group'>('single');
  const [scCustomerId, setScCustomerId] = useState('');
  const [scTargetSegment, setScTargetSegment] = useState<'ALL' | CustomerSegment>('ALL');
  const [scReward, setScReward] = useState<RewardId | 'random'>('random');
  const [scExpiry, setScExpiry] = useState(todayPlus(14));
  const [scSearch, setScSearch] = useState('');
  const [scStatusFilter, setScStatusFilter] = useState<'ALL' | ScratchCardStatus>('ALL');

  // Purchase Entry
  const [purPhone, setPurPhone] = useState('');
  const [purName, setPurName] = useState('');
  const [purInvoice, setPurInvoice] = useState('');
  const [purAmount, setPurAmount] = useState('');
  const [purItems, setPurItems] = useState('');
  const [purCoupon, setPurCoupon] = useState('');
  const [purRewards, setPurRewards] = useState('');
  const [purStaff, setPurStaff] = useState(actor);

  // Campaign create
  const [cmpName, setCmpName] = useState('');
  const [cmpCategory, setCmpCategory] = useState<CampaignCategory>('Festival');
  const [cmpDescription, setCmpDescription] = useState('');
  const [cmpTargetSegment, setCmpTargetSegment] = useState<'ALL' | CustomerSegment>('ALL');
  const [cmpAllowDuplicate, setCmpAllowDuplicate] = useState(false);
  const [cmpChannel, setCmpChannel] = useState<'WhatsApp' | 'QR Counter' | 'In-Store'>('WhatsApp');
  const [cmpReward, setCmpReward] = useState<RewardId>('off100');
  const [cmpDays, setCmpDays] = useState('14');

  // Settings
  const [shopName, setShopName] = useState('');
  const [shopTagline, setShopTagline] = useState('');
  const [whatsappNum, setWhatsappNum] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [businessEmail, setBusinessEmail] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [openingHours, setOpeningHours] = useState('');
  const [footerLogoUrl, setFooterLogoUrl] = useState('');
  const [footerDescription, setFooterDescription] = useState('');
  const [facebookUrl, setFacebookUrl] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [footerStyle, setFooterStyle] = useState<FooterStyle>('wine');
  const [footerPromoText, setFooterPromoText] = useState('');
  const [defaultExpDays, setDefaultExpDays] = useState('14');
  const [syncingGas, setSyncingGas] = useState(false);
  const [cashierPwd, setCashierPwd] = useState('');
  const [savingCashierPwd, setSavingCashierPwd] = useState(false);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await api.getAdminDashboard();
      setData(res);
      setShopName(res.settings.shopName);
      setShopTagline(res.settings.shopTagline);
      setWhatsappNum(res.settings.whatsappShopNumber);
      setContactNumber(res.settings.contactNumber || '');
      setBusinessEmail(res.settings.businessEmail || '');
      setStoreAddress(res.settings.storeAddress);
      setOpeningHours(res.settings.openingHours || '');
      setFooterLogoUrl(res.settings.footerLogoUrl || '');
      setFooterDescription(res.settings.footerDescription || '');
      setFacebookUrl(res.settings.facebookUrl || '');
      setInstagramUrl(res.settings.instagramUrl || '');
      setYoutubeUrl(res.settings.youtubeUrl || '');
      setFooterStyle(res.settings.footerStyle || 'wine');
      setFooterPromoText(res.settings.footerPromoText || '');
      setDefaultExpDays(String(res.settings.defaultExpiryDays));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load admin workspace.';
      setLoadError(msg);
      notify(msg);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const filteredCustomers = useMemo(() => {
    if (!data) return [];
    const q = crmQuery.trim().toLowerCase();
    return data.customers.filter((c) => {
      if (segmentFilter !== 'ALL' && c.segment !== segmentFilter) return false;
      if (categoryFilter !== 'ALL' && (c.favoriteCategory || 'General') !== categoryFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.id.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
      );
    });
  }, [data, crmQuery, segmentFilter, categoryFilter]);

  const categoryGroups = useMemo(() => {
    const map = new Map<string, Customer[]>();
    for (const c of data?.customers || []) {
      const cat = c.favoriteCategory?.trim() || 'General';
      const list = map.get(cat) || [];
      list.push(c);
      map.set(cat, list);
    }
    return Array.from(map.entries()).map(([category, items]) => ({
      category,
      items,
      revenue: items.reduce((s, item) => s + item.totalSpent, 0),
    }));
  }, [data?.customers]);

  const filteredScratchCards = useMemo(() => {
    if (!data) return [];
    const q = scSearch.trim().toLowerCase();
    return (data.scratchCards || []).filter((sc) => {
      if (scStatusFilter !== 'ALL' && sc.status !== scStatusFilter) return false;
      if (!q) return true;
      return (
        sc.scratchCardCode.toLowerCase().includes(q) ||
        sc.customerId.toLowerCase().includes(q) ||
        (sc.customerName || '').toLowerCase().includes(q) ||
        (sc.redemptionTransactionId || '').toLowerCase().includes(q)
      );
    });
  }, [data, scSearch, scStatusFilter]);

  const filteredRedemptions = useMemo(() => {
    const list = data?.redemptions || [];
    const q = redemptionSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.transactionId.toLowerCase().includes(q) ||
        r.scratchCardCode.toLowerCase().includes(q) ||
        r.customerId.toLowerCase().includes(q) ||
        (r.customerName || '').toLowerCase().includes(q) ||
        r.redeemedByAdminId.toLowerCase().includes(q)
    );
  }, [data?.redemptions, redemptionSearch]);

  const inspectedCustomer: Customer | null = useMemo(() => {
    if (!data || !customerParamId) return null;
    const decoded = decodeURIComponent(customerParamId);
    return data.customers.find((c) => c.id === decoded) || null;
  }, [data, customerParamId]);

  const redemptionReport = useMemo(() => {
    const cards = data?.scratchCards || [];
    const cardByCode = new Map(cards.map((c) => [c.scratchCardCode, c]));
    const istDateFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' });
    const todayIst = istDateFmt.format(new Date());
    const monthIst = todayIst.slice(0, 7);

    const cardValueInr = (card: { rewardId: RewardId; maxDiscount?: number } | undefined, rewardValue?: string): number => {
      if (card) {
        if (card.rewardId === 'off50') return 50;
        if (card.rewardId === 'off100') return 100;
        if (card.rewardId === 'off150') return 150;
        if (card.maxDiscount && card.maxDiscount > 0) return card.maxDiscount;
      }
      const m = (rewardValue || '').match(/₹\s?(\d+)/);
      return m ? Number(m[1]) : 100;
    };

    const inPeriod = (iso: string | null | undefined) => {
      if (reportPeriod === 'ALL') return true;
      if (!iso) return false;
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return false;
      const ist = istDateFmt.format(d);
      return reportPeriod === 'DAILY' ? ist === todayIst : ist.startsWith(monthIst);
    };

    const q = reportSearch.trim().toLowerCase();
    const filteredCards = cards.filter((c) => inPeriod(c.issuedAt));
    const filteredRedemptionsList = (data?.redemptions || []).filter((r) => {
      if (!inPeriod(r.redeemedAt)) return false;
      if (!q) return true;
      return (
        r.customerId.toLowerCase().includes(q) ||
        r.scratchCardCode.toLowerCase().includes(q) ||
        r.transactionId.toLowerCase().includes(q) ||
        (r.customerName || '').toLowerCase().includes(q) ||
        r.redeemedByAdminId.toLowerCase().includes(q)
      );
    });

    let totalDiscountValue = 0;
    const byCashier = new Map<string, { actor: string; count: number; totalDiscount: number }>();
    for (const r of filteredRedemptionsList) {
      const matched = cardByCode.get(r.scratchCardCode);
      const val = cardValueInr(matched, r.rewardValue);
      totalDiscountValue += val;
      const existing = byCashier.get(r.redeemedByAdminId) || {
        actor: r.redeemedByAdminId,
        count: 0,
        totalDiscount: 0,
      };
      existing.count += 1;
      existing.totalDiscount += val;
      byCashier.set(r.redeemedByAdminId, existing);
    }

    return {
      totalGenerated: filteredCards.length,
      totalScratched: filteredCards.filter((c) => c.status === 'Scratched' || c.status === 'Redeemed').length,
      totalRedeemed: filteredRedemptionsList.length,
      totalExpired: filteredCards.filter((c) => c.status === 'Expired').length,
      totalDiscountValue,
      cashierBreakdown: Array.from(byCashier.values()).sort((a, b) => b.count - a.count),
      redemptions: filteredRedemptionsList,
    };
  }, [data, reportPeriod, reportSearch]);

  const enquiryLogs = useMemo(() => {
    return (data?.auditLogs || []).filter((log) => log.action === 'CONTACT_ENQUIRY');
  }, [data?.auditLogs]);

  const campaignLogs = useMemo(() => {
    return (data?.auditLogs || []).filter(
      (log) =>
        log.action.includes('CAMPAIGN') ||
        log.action.includes('COUPON') ||
        log.action.includes('SCRATCH') ||
        log.action.includes('OFFER')
    );
  }, [data?.auditLogs]);

  async function handleLogout() {
    try {
      await api.logoutAdmin();
    } catch {
      // ignore network error on logout
    }
    setAuthToken(null);
    onLogout();
    navigate(ROUTES.ADMIN_LOGIN);
  }

  function exportCustomersCsv() {
    if (!data) return;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['ID', 'Name', 'Phone', 'Email', 'City', 'Category', 'Segment', 'WhatsAppOptIn', 'Visits', 'TotalSpent'];
    const rows = data.customers.map((c) =>
      [c.id, c.name, c.phone, c.email || '', c.city, c.favoriteCategory, c.segment, c.whatsappOptIn, c.visitCount, c.totalSpent]
        .map(esc)
        .join(',')
    );
    const blob = new Blob([[headers.map(esc).join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pari-customers-${todayPlus(0)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Customer CRM CSV exported.');
  }

  function exportRedemptionsCsv() {
    if (!data) return;
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['Transaction ID', 'Scratch Card ID', 'Customer ID', 'Customer Name', 'Reward', 'Redeemed By', 'Redeemed At', 'Notes'];
    const rows = (data.redemptions || []).map((r) =>
      [r.transactionId, r.scratchCardCode, r.customerId, r.customerName || '', r.rewardValue, r.redeemedByAdminId, r.redeemedAt, r.notes || '']
        .map(esc)
        .join(',')
    );
    const blob = new Blob([[headers.map(esc).join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pari-redemptions-${todayPlus(0)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Redemption report CSV exported.');
  }

  async function handleAddCustomer(e: FormEvent) {
    e.preventDefault();
    const cleanPhone = newCustPhone.replace(/\D/g, '');
    if (newCustName.trim().length < 2) {
      notify('Please enter customer name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      notify('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setAddingCustomer(true);
    try {
      const res = await api.registerClubCustomer({
        name: newCustName.trim(),
        phone: cleanPhone,
        city: newCustCity.trim() || undefined,
        birthday: newCustBirthday || undefined,
        favoriteCategory: newCustCategory,
        whatsappOptIn: newCustOptIn,
      });
      notify(
        res.isReturning
          ? `Customer ${res.customer.name} (${res.customer.id}) updated.`
          : `Added ${res.customer.name} (${res.customer.id}) with card ${res.coupon.code}!`
      );
      setNewCustName('');
      setNewCustPhone('');
      setNewCustCity('');
      setNewCustBirthday('');
      await loadDashboard();
      navigate(adminCustomerDetailsPath(res.customer.id));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to add customer.');
    } finally {
      setAddingCustomer(false);
    }
  }

  async function runVerifyScratchCode(codeToCheck: string) {
    const raw = codeToCheck.trim();
    if (!raw) return;
    const urlMatch = raw.match(/\/verify-card\/([^/?#]+)/i);
    const extracted = urlMatch?.[1] ? decodeURIComponent(urlMatch[1]) : raw;
    const clean = /^parisc?-/i.test(extracted) ? extracted.toUpperCase() : extracted;

    setScVerifyLoading(true);
    try {
      const res = await api.verifyScratchCard(clean);
      setScVerifyResult(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to check scratch card.');
    } finally {
      setScVerifyLoading(false);
    }
  }

  async function executeConfirmedScratchRedeem() {
    const targetTokenOrCode = scVerifyResult?.card?.qrToken || scVerifyResult?.card?.scratchCardCode || scVerifyCode;
    if (!targetTokenOrCode) return;
    setScRedeeming(true);
    try {
      const res = await api.redeemScratchCard({
        code: targetTokenOrCode,
        token: scVerifyResult?.card?.qrToken,
        notes: scRedeemNotes.trim() || undefined,
      });
      setScVerifyResult(res);
      setScConfirmOpen(false);
      setScRedeemNotes('');
      notify(
        res.status === 'REDEEMED'
          ? `Redeemed! Transaction ID: ${res.redemption?.transactionId || ''}`
          : res.message
      );
      await loadDashboard();
    } catch (err) {
      setScConfirmOpen(false);
      notify(err instanceof Error ? err.message : 'Scratch card redemption failed.');
    } finally {
      setScRedeeming(false);
    }
  }

  async function handleCheckCoupon(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await api.verifyOrRedeemCoupon({
        code: verifyCode,
        staffName: redeemStaff || actor,
        confirmRedeem: false,
      });
      setVerifyResult(res);
      if (res.coupon) setRedeemBill(String(res.coupon.minSpend));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Verification error.');
    }
  }

  async function handleConfirmRedeem(e: FormEvent) {
    e.preventDefault();
    if (!verifyResult?.coupon) return;
    try {
      const res = await api.verifyOrRedeemCoupon({
        code: verifyResult.coupon.code,
        staffName: redeemStaff || actor,
        billAmount: Number(redeemBill),
        confirmRedeem: true,
      });
      setVerifyResult(res);
      notify(res.message);
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Redemption failed.');
    }
  }

  async function handleIssueCoupon(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await api.issueCoupon({
        customerName: issueName || 'Store Guest',
        customerPhone: issuePhone || undefined,
        rewardId: issueReward,
        expiryDate: issueExpiry,
      });
      setNewlyIssued(res.coupon);
      setIssueName('');
      setIssuePhone('');
      notify(`Issued card ${res.coupon.code}`);
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to issue card.');
    }
  }

  async function handleSaveCouponEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingCoupon) return;
    try {
      await api.updateCoupon(editingCoupon.code, {
        expiryDate: editExpiry,
        customerName: editName,
        rewardId: editingCoupon.scratched || editingCoupon.redeemed ? undefined : editReward,
      });
      setEditingCoupon(null);
      notify('Coupon updated.');
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.');
    }
  }

  async function handleAssignScratchCard(e: FormEvent) {
    e.preventDefault();
    try {
      if (scAssignMode === 'group') {
        const res = await api.bulkIssueScratchCards({
          targetSegment: scTargetSegment,
          rewardId: scReward,
          expiryDate: scExpiry,
        });
        notify(`Issued ${res.issued.length} scratch cards to ${scTargetSegment} customers.`);
      } else {
        const targetId = scCustomerId || data?.customers[0]?.id;
        if (!targetId) return;
        const res = await api.issueScratchCard({
          customerId: targetId,
          rewardId: scReward,
          expiryDate: scExpiry,
        });
        notify(`Assigned scratch card ${res.scratchCard.scratchCardCode} (${res.scratchCard.rewardValue})`);
      }
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to assign scratch card.');
    }
  }

  async function handleToggleCustomerBlock(customer: Customer) {
    setTogglingBlock(true);
    try {
      const res = await api.setCustomerBlocked(customer.id, !customer.isBlocked);
      notify(`${res.customer.name} marked ${res.customer.isBlocked ? 'Blocked' : 'Active'}.`);
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update customer status.');
    } finally {
      setTogglingBlock(false);
    }
  }

  async function handleInspectorIssueCoupon(customer: Customer) {
    try {
      const res = await api.issueCoupon({
        customerId: customer.id,
        customerName: customer.name,
        customerPhone: customer.phone,
        rewardId: inspectorCouponReward,
        expiryDate: todayPlus(14),
      });
      notify(`Coupon ${res.coupon.code} assigned to ${customer.name}`);
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to issue coupon.');
    }
  }

  async function handleInspectorIssueScratch(customer: Customer) {
    try {
      const res = await api.issueScratchCard({
        customerId: customer.id,
        rewardId: inspectorScratchReward,
        expiryDate: todayPlus(14),
      });
      notify(`Scratch card ${res.scratchCard.scratchCardCode} assigned to ${customer.name}`);
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to issue scratch card.');
    }
  }

  async function handleRecordPurchase(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await api.recordPurchase({
        customerPhone: purPhone,
        customerName: purName || undefined,
        invoiceNumber: purInvoice.trim() || undefined,
        amount: Number(purAmount),
        itemsSummary: purItems || 'Store Purchase',
        couponCode: purCoupon.trim() || undefined,
        rewardsEarned: purRewards.trim() || undefined,
        staffName: purStaff || actor,
      });
      setPurPhone('');
      setPurName('');
      setPurInvoice('');
      setPurAmount('');
      setPurItems('');
      setPurCoupon('');
      setPurRewards('');
      notify(`Recorded sale ${res.purchase.invoiceNumber || res.purchase.id} (₹${res.purchase.amount})`);
      await loadDashboard();
      if (section === 'sales-add') navigate(ROUTES.ADMIN_SALES);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not record purchase.');
    }
  }

  async function handleCreateCampaign(e: FormEvent) {
    e.preventDefault();
    try {
      await api.createCampaign({
        name: cmpName,
        title: cmpName,
        description: cmpDescription.trim() || undefined,
        category: cmpCategory,
        channel: cmpChannel,
        defaultRewardId: cmpReward,
        expiryDays: Number(cmpDays) || 14,
        allowDuplicateClaim: cmpAllowDuplicate,
        targetSegment: cmpTargetSegment,
        notifyCustomers: true,
      });
      setCmpName('');
      setCmpDescription('');
      notify('Promotional campaign created and published to Customer Portal.');
      await loadDashboard();
      if (section === 'whatsapp-campaigns-create') navigate(ROUTES.ADMIN_WHATSAPP_CAMPAIGNS);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create campaign.');
    }
  }

  async function handleToggleCampaign(id: string) {
    try {
      await api.toggleCampaign(id);
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Toggle failed.');
    }
  }

  async function handleSaveSettings(e: FormEvent) {
    e.preventDefault();
    try {
      await api.updateSettings({
        shopName,
        shopTagline,
        whatsappShopNumber: whatsappNum,
        contactNumber,
        businessEmail,
        storeAddress,
        openingHours,
        footerLogoUrl,
        footerDescription,
        facebookUrl,
        instagramUrl,
        youtubeUrl,
        footerStyle,
        footerPromoText,
        defaultExpiryDays: Number(defaultExpDays) || 14,
      });
      notify('Store, footer & contact settings saved.');
      await loadDashboard();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Settings update failed.');
    }
  }

  async function handleSyncGas() {
    setSyncingGas(true);
    try {
      const res = await api.syncToGoogleSheets();
      notify(res.synced ? 'Synced CRM records to Google Sheets.' : res.message || 'GAS not configured.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSyncingGas(false);
    }
  }

  async function handleSaveCashierPassword(e: FormEvent) {
    e.preventDefault();
    setSavingCashierPwd(true);
    try {
      const res = await api.setCashierPassword(cashierPwd);
      setCashierPwd('');
      notify(res.message);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update Cashier password.');
    } finally {
      setSavingCashierPwd(false);
    }
  }

  const shareOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://paricollection.netlify.app';
  const activeShopName = data?.settings.shopName || 'Pari Collection';

  const breadcrumbItems = useMemo(() => {
    const base = [{ label: 'Store Home', to: ROUTES.HOME }, { label: 'Admin', to: ROUTES.ADMIN_DASHBOARD }];
    if (section === 'dashboard') return base;
    if (section === 'customer-details') {
      return [...base, { label: 'Customers', to: ROUTES.ADMIN_CUSTOMERS }, { label: inspectedCustomer?.name || customerParamId || 'Profile' }];
    }
    return [...base, { label: meta.title }];
  }, [section, meta.title, inspectedCustomer?.name, customerParamId]);

  const sidebarContent = (
    <div className="space-y-4">
      <div className="px-3 pt-1 pb-3 border-b border-[#1F1419]/10">
        <div className="flex items-center gap-2.5">
          <BrandLogo src={data?.settings.footerLogoUrl} size="sm" alt={activeShopName} />
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#C2185B] truncate">ADMIN CRM</p>
            <p className="text-xs text-[#5C4650] truncate">
              {actor} ({role === 'super_admin' ? 'Owner' : 'Admin'})
            </p>
          </div>
        </div>
      </div>

      <nav className="space-y-2" aria-label="Admin Navigation">
        {SIDEBAR_GROUPS.map((group) => {
          const Icon = group.icon;
          const isOpen = openGroups[group.id] ?? true;
          return (
            <div key={group.id} className="space-y-1">
              <button
                type="button"
                onClick={() => setOpenGroups((prev) => ({ ...prev, [group.id]: !isOpen }))}
                className="w-full px-3 py-2 rounded-lg text-xs font-bold text-[#5C4650] hover:bg-[#FFF3F7] flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="w-3.5 h-3.5 text-[#C2185B]" />
                  <span>{group.label}</span>
                </span>
                {isOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </button>
              {isOpen && (
                <div className="pl-4 space-y-0.5">
                  {group.links.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        `block px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                          isActive
                            ? 'bg-[#C2185B] text-white'
                            : 'text-[#1F1419]/80 hover:bg-[#FFF3F7] hover:text-[#C2185B]'
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <div className="bg-[#FDF9FA] min-h-[85vh]">
      <PageMeta
        title={`${meta.title} – ${activeShopName} Admin`}
        description={meta.subtitle}
        noIndex
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-5 z-50 px-4 py-3 rounded-xl bg-[#1F1419] text-white text-sm font-medium shadow-xl"
        >
          {toast}
        </div>
      )}

      {/* Top Admin Header Bar */}
      <div className="bg-white border-b border-[#1F1419]/10 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 md:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden w-9 h-9 rounded-lg border border-[#1F1419]/15 flex items-center justify-center text-[#1F1419] cursor-pointer"
              aria-label="Open Admin Menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <Breadcrumbs items={breadcrumbItems} />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to={ROUTES.CASHIER_SCAN}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#C2185B] text-white text-xs font-semibold hover:bg-[#A01149] inline-flex items-center gap-1.5"
            >
              <Camera className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">QR Scanner</span>
            </Link>
            <button
              type="button"
              onClick={() => void loadDashboard()}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#1F1419]/15 bg-white text-xs font-semibold hover:border-[#C2185B] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#1F1419]/15 bg-white text-xs font-semibold text-[#A11A2B] hover:border-[#A11A2B] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] bg-white h-full overflow-y-auto p-4 border-r border-[#1F1419]/10 shadow-2xl">
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5C4650] cursor-pointer"
                aria-label="Close Menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {sidebarContent}
          </div>
          <div className="flex-1 bg-black/40" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      <div className="max-w-[1440px] mx-auto px-4 md:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3 bg-white border border-[#1F1419]/10 rounded-2xl p-4 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto">
          {sidebarContent}
        </aside>

        {/* Main Workspace Content */}
        <div className="lg:col-span-9 space-y-6">
          <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#1F1419]">{meta.title}</h1>
              <p className="text-xs text-[#5C4650] mt-0.5">{meta.subtitle}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to={ROUTES.ADMIN_CUSTOMERS_ADD}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#FFF3F7] border border-[#F3CDDB] text-xs font-semibold text-[#C2185B] inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add Customer
              </Link>
              <Link
                to={ROUTES.ADMIN_SCRATCH_CARDS_GENERATE}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#FFF9E6] border border-[#F0D78C] text-xs font-semibold text-[#634400] inline-flex items-center gap-1.5"
              >
                <TicketCheck className="w-3.5 h-3.5" /> Generate Cards
              </Link>
            </div>
          </div>

          {loading && !data ? (
            <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-12 text-center text-sm text-[#5C4650]">
              Loading {activeShopName} CRM workspace...
            </div>
          ) : loadError && !data ? (
            <div className="bg-[#FDF1F3] border border-[#F2C2C8] rounded-2xl p-8 text-center space-y-3">
              <p className="text-sm font-semibold text-[#A11A2B]">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadDashboard()}
                className="min-h-[40px] px-4 rounded-lg bg-[#C2185B] text-white text-xs font-semibold cursor-pointer"
              >
                Retry Loading
              </button>
            </div>
          ) : data ? (
            <>
              {/* 1. DASHBOARD OVERVIEW */}
              {section === 'dashboard' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {[
                      { label: 'Total Customers', value: String(data.kpis.totalCustomers), to: ROUTES.ADMIN_CUSTOMERS },
                      { label: 'WhatsApp Opt-In', value: String(data.kpis.whatsappOptInCount), to: ROUTES.ADMIN_WHATSAPP },
                      { label: 'Repeat Customers', value: String(data.kpis.repeatCustomers), to: ROUTES.ADMIN_CUSTOMER_SEGMENTS },
                      { label: 'Total Store Revenue', value: `₹${data.kpis.totalRevenue.toLocaleString('en-IN')}`, to: ROUTES.ADMIN_SALES },
                      { label: 'Coupons Issued', value: String(data.kpis.couponsIssued), to: ROUTES.ADMIN_COUPONS },
                      { label: 'Scratch Cards', value: String(data.scratchCards?.length || 0), to: ROUTES.ADMIN_SCRATCH_CARDS },
                      { label: 'Redeemed Cards', value: String(data.redemptions?.length || 0), to: ROUTES.ADMIN_REDEMPTIONS },
                      { label: 'Redemption Rate', value: `${data.kpis.redemptionRate}%`, to: ROUTES.ADMIN_REPORTS_REDEMPTIONS },
                    ].map((card) => (
                      <Link
                        key={card.label}
                        to={card.to}
                        className="bg-white border border-[#1F1419]/10 hover:border-[#C2185B]/50 rounded-2xl p-4 transition-colors"
                      >
                        <span className="text-xs text-[#7A626D] block mb-1">{card.label}</span>
                        <strong className="font-display text-2xl text-[#1F1419] tabular-nums">{card.value}</strong>
                      </Link>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-[#1F1419]">Recent Store Members</h2>
                        <Link to={ROUTES.ADMIN_CUSTOMERS} className="text-xs font-semibold text-[#C2185B]">
                          View All →
                        </Link>
                      </div>
                      <div className="divide-y divide-[#1F1419]/8">
                        {data.customers.slice(0, 5).map((c) => (
                          <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                            <div>
                              <Link to={adminCustomerDetailsPath(c.id)} className="font-bold text-[#1F1419] hover:text-[#C2185B]">
                                {c.name}
                              </Link>
                              <p className="text-[#7A626D] font-mono">
                                {c.id} · +91 {c.phone}
                              </p>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-[#FFF3F7] text-[#C2185B] font-semibold">
                              {c.segment}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-base font-bold text-[#1F1419]">Recent Counter Redemptions</h2>
                        <Link to={ROUTES.ADMIN_REDEMPTIONS} className="text-xs font-semibold text-[#C2185B]">
                          Open Desk →
                        </Link>
                      </div>
                      {(data.redemptions || []).length === 0 ? (
                        <p className="text-xs text-[#7A626D] py-4">No redemptions logged yet.</p>
                      ) : (
                        <div className="divide-y divide-[#1F1419]/8">
                          {(data.redemptions || []).slice(0, 5).map((r) => (
                            <div key={r.id} className="py-2.5 flex items-center justify-between text-xs">
                              <div>
                                <p className="font-mono font-bold text-[#C2185B]">{r.scratchCardCode}</p>
                                <p className="text-[#5C4650]">
                                  {r.customerName || r.customerId} · {r.rewardValue}
                                </p>
                              </div>
                              <span className="text-[#7A626D]">{r.redeemedByAdminId}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 2. CUSTOMERS */}
              {(section === 'customers' || section === 'customer-categories' || section === 'customer-segments') && (
                <div className="space-y-6">
                  {section === 'customer-categories' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                      <button
                        type="button"
                        onClick={() => setCategoryFilter('ALL')}
                        className={`p-4 rounded-xl border text-left cursor-pointer ${
                          categoryFilter === 'ALL'
                            ? 'bg-[#C2185B] text-white border-[#C2185B]'
                            : 'bg-white border-[#1F1419]/10 text-[#1F1419]'
                        }`}
                      >
                        <p className="text-xs opacity-80">All Categories</p>
                        <p className="text-xl font-bold tabular-nums">{data.customers.length}</p>
                      </button>
                      {categoryGroups.map((g) => (
                        <button
                          key={g.category}
                          type="button"
                          onClick={() => setCategoryFilter(g.category)}
                          className={`p-4 rounded-xl border text-left cursor-pointer ${
                            categoryFilter === g.category
                              ? 'bg-[#C2185B] text-white border-[#C2185B]'
                              : 'bg-white border-[#1F1419]/10 text-[#1F1419]'
                          }`}
                        >
                          <p className="text-xs opacity-80">{g.category}</p>
                          <p className="text-xl font-bold tabular-nums">{g.items.length} members</p>
                          <p className="text-[11px] opacity-80 tabular-nums">₹{g.revenue.toLocaleString('en-IN')} spend</p>
                        </button>
                      ))}
                    </div>
                  )}

                  {section === 'customer-segments' && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      {(['ALL', 'New', 'Repeat', 'VIP'] as const).map((seg) => {
                        const count =
                          seg === 'ALL'
                            ? data.customers.length
                            : data.customers.filter((c) => c.segment === seg).length;
                        return (
                          <button
                            key={seg}
                            type="button"
                            onClick={() => setSegmentFilter(seg)}
                            className={`p-4 rounded-xl border text-left cursor-pointer ${
                              segmentFilter === seg
                                ? 'bg-[#C2185B] text-white border-[#C2185B]'
                                : 'bg-white border-[#1F1419]/10 text-[#1F1419]'
                            }`}
                          >
                            <p className="text-xs opacity-80">{seg === 'ALL' ? 'All Segments' : `${seg} Tier`}</p>
                            <p className="text-xl font-bold tabular-nums">{count}</p>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <h2 className="text-lg font-bold text-[#1F1419]">
                        Customer Records ({filteredCustomers.length})
                      </h2>
                      <div className="flex flex-wrap gap-2">
                        <div className="relative">
                          <Search className="w-4 h-4 text-[#7A626D] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={crmQuery}
                            onChange={(e) => setCrmQuery(e.target.value)}
                            placeholder="Search name, phone, ID..."
                            className="min-h-[40px] pl-9 pr-3 rounded-lg border border-[#1F1419]/20 text-xs"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={exportCustomersCsv}
                          className="min-h-[40px] px-3.5 rounded-lg bg-[#FFF3F7] border border-[#F3CDDB] text-xs font-semibold text-[#C2185B] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" /> Export CSV
                        </button>
                      </div>
                    </div>

                    {filteredCustomers.length === 0 ? (
                      <p className="text-xs text-[#7A626D] py-6 text-center">No customers match this filter.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-[#1F1419]/10 text-left text-[#7A626D]">
                              <th className="py-2.5 px-3">Customer ID</th>
                              <th className="py-2.5 px-3">Name</th>
                              <th className="py-2.5 px-3">Mobile</th>
                              <th className="py-2.5 px-3">Category</th>
                              <th className="py-2.5 px-3">Segment</th>
                              <th className="py-2.5 px-3">Spent</th>
                              <th className="py-2.5 px-3">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#1F1419]/8">
                            {filteredCustomers.map((c) => (
                              <tr key={c.id}>
                                <td className="py-3 px-3 font-mono font-bold text-[#C2185B]">{c.id}</td>
                                <td className="py-3 px-3 font-semibold text-[#1F1419]">{c.name}</td>
                                <td className="py-3 px-3 font-mono tabular-nums">+91 {c.phone}</td>
                                <td className="py-3 px-3">{c.favoriteCategory || '—'}</td>
                                <td className="py-3 px-3">
                                  <span className="px-2 py-0.5 rounded bg-[#FFF3F7] text-[#C2185B] font-semibold">
                                    {c.segment}
                                  </span>
                                </td>
                                <td className="py-3 px-3 font-semibold tabular-nums">₹{c.totalSpent}</td>
                                <td className="py-3 px-3">
                                  <Link
                                    to={adminCustomerDetailsPath(c.id)}
                                    className="px-3 py-1.5 rounded-lg bg-[#1F1419] text-white font-semibold inline-block"
                                  >
                                    Inspect Profile
                                  </Link>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ADD CUSTOMER */}
              {section === 'customers-add' && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 max-w-2xl">
                  <h2 className="text-lg font-bold text-[#1F1419] mb-1">Register New Store Member</h2>
                  <p className="text-xs text-[#5C4650] mb-5">
                    Creates a unique Customer ID (e.g. PARI-001) and assigns a welcome Lucky Scratch Card automatically.
                  </p>
                  <form onSubmit={handleAddCustomer} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Full Name *</label>
                        <input
                          type="text"
                          required
                          value={newCustName}
                          onChange={(e) => setNewCustName(e.target.value)}
                          placeholder="e.g. Ananya Gupta"
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">WhatsApp Mobile (10 digits) *</label>
                        <input
                          type="tel"
                          required
                          maxLength={10}
                          value={newCustPhone}
                          onChange={(e) => setNewCustPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="9876543210"
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm font-mono tabular-nums"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Category Preference</label>
                        <select
                          value={newCustCategory}
                          onChange={(e) => setNewCustCategory(e.target.value)}
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm bg-white"
                        >
                          {['Female', 'Sarees', 'Suits', 'Kurtis', 'Dresses', 'Bridal'].map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">City</label>
                        <input
                          type="text"
                          value={newCustCity}
                          onChange={(e) => setNewCustCity(e.target.value)}
                          placeholder="e.g. Lucknow"
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Birthday (Optional)</label>
                        <input
                          type="date"
                          value={newCustBirthday}
                          onChange={(e) => setNewCustBirthday(e.target.value)}
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-medium text-[#1F1419]">
                      <input
                        type="checkbox"
                        checked={newCustOptIn}
                        onChange={(e) => setNewCustOptIn(e.target.checked)}
                        className="accent-[#C2185B]"
                      />
                      WhatsApp Offers Opt-In Enabled
                    </label>
                    <button
                      type="submit"
                      disabled={addingCustomer}
                      className="min-h-[44px] px-6 rounded-lg bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] disabled:opacity-60 cursor-pointer"
                    >
                      {addingCustomer ? 'Saving Customer...' : 'Create Customer & View Profile'}
                    </button>
                  </form>
                </div>
              )}

              {/* CUSTOMER DETAILS (/admin/customers/:id) */}
              {section === 'customer-details' && (
                <div className="space-y-6">
                  {!inspectedCustomer ? (
                    <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-8 text-center space-y-3">
                      <p className="text-sm font-semibold text-[#1F1419]">Customer ID "{customerParamId}" not found.</p>
                      <Link
                        to={ROUTES.ADMIN_CUSTOMERS}
                        className="inline-flex min-h-[40px] items-center px-4 rounded-lg bg-[#C2185B] text-white text-xs font-semibold"
                      >
                        Back to Customers
                      </Link>
                    </div>
                  ) : (
                    <>
                      <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <p className="text-xs font-mono font-bold text-[#C2185B]">{inspectedCustomer.id}</p>
                          <h2 className="font-display text-2xl font-bold text-[#1F1419]">{inspectedCustomer.name}</h2>
                          <p className="text-xs text-[#5C4650] tabular-nums">
                            +91 {inspectedCustomer.phone} · {inspectedCustomer.segment} Tier ·{' '}
                            {inspectedCustomer.city || 'No city'} · {inspectedCustomer.visitCount} visits · ₹
                            {inspectedCustomer.totalSpent} spent
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={togglingBlock}
                          onClick={() => void handleToggleCustomerBlock(inspectedCustomer)}
                          className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            inspectedCustomer.isBlocked
                              ? 'bg-[#15803D] text-white'
                              : 'border border-[#DC2626]/35 text-[#B91C1C] hover:bg-[#FDF1F3]'
                          }`}
                        >
                          {inspectedCustomer.isBlocked ? (
                            <>
                              <ShieldCheck className="w-4 h-4" /> Activate Account
                            </>
                          ) : (
                            <>
                              <Ban className="w-4 h-4" /> Block Customer
                            </>
                          )}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-5 space-y-3">
                          <p className="text-xs font-bold text-[#1F1419]">Assign Coupon</p>
                          <div className="flex gap-2">
                            <select
                              value={inspectorCouponReward}
                              onChange={(e) => setInspectorCouponReward(e.target.value as RewardId)}
                              className="flex-1 min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs bg-white"
                            >
                              {REWARD_OPTIONS.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => void handleInspectorIssueCoupon(inspectedCustomer)}
                              className="min-h-[40px] px-4 rounded-lg bg-[#C2185B] text-white text-xs font-semibold cursor-pointer"
                            >
                              Assign
                            </button>
                          </div>
                        </div>

                        <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-5 space-y-3">
                          <p className="text-xs font-bold text-[#1F1419]">Assign Scratch Card (PARISC)</p>
                          <div className="flex gap-2">
                            <select
                              value={inspectorScratchReward}
                              onChange={(e) => setInspectorScratchReward(e.target.value as RewardId | 'random')}
                              className="flex-1 min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs bg-white"
                            >
                              <option value="random">Random Weighted Reward</option>
                              {REWARD_OPTIONS.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => void handleInspectorIssueScratch(inspectedCustomer)}
                              className="min-h-[40px] px-4 rounded-lg bg-[#1F1419] text-white text-xs font-semibold cursor-pointer"
                            >
                              Assign
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-5 space-y-3">
                          <h3 className="text-sm font-bold text-[#1F1419]">Customer Scratch Cards</h3>
                          {(data.scratchCards || []).filter((s) => s.customerId === inspectedCustomer.id).length === 0 ? (
                            <p className="text-xs text-[#7A626D]">No PARISC scratch cards assigned yet.</p>
                          ) : (
                            (data.scratchCards || [])
                              .filter((s) => s.customerId === inspectedCustomer.id)
                              .map((sc) => (
                                <div key={sc.id} className="p-3 rounded-xl border border-[#1F1419]/10 text-xs flex items-center gap-3 justify-between">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <ScratchCardQrBadge
                                      qrValue={sc.qrToken || sc.scratchCardCode}
                                      size="xs"
                                      label={`View QR for ${sc.scratchCardCode}`}
                                      onClick={() => setQrPreviewCard(sc)}
                                    />
                                    <div className="min-w-0">
                                      <p className="font-mono font-bold text-[#C2185B]">{sc.scratchCardCode}</p>
                                      <p className="truncate">{sc.rewardTitle}</p>
                                    </div>
                                  </div>
                                  <span className="font-semibold shrink-0">{sc.status}</span>
                                </div>
                              ))
                          )}
                        </div>

                        <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-5 space-y-3">
                          <h3 className="text-sm font-bold text-[#1F1419]">Customer Purchases</h3>
                          {data.purchases.filter((p) => p.customerId === inspectedCustomer.id).length === 0 ? (
                            <p className="text-xs text-[#7A626D]">No store purchases logged yet.</p>
                          ) : (
                            data.purchases
                              .filter((p) => p.customerId === inspectedCustomer.id)
                              .map((p) => (
                                <div key={p.id} className="p-3 rounded-xl border border-[#1F1419]/10 text-xs flex justify-between">
                                  <div>
                                    <p className="font-semibold text-[#1F1419]">{p.itemsSummary}</p>
                                    <p className="text-[#7A626D]">{p.invoiceNumber || p.id}</p>
                                  </div>
                                  <strong className="tabular-nums">₹{p.amount}</strong>
                                </div>
                              ))
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* 3. WHATSAPP CRM */}
              {section === 'whatsapp' && (
                <WhatsAppStudio
                  customers={data.customers}
                  coupons={data.coupons}
                  settings={data.settings}
                  onRefresh={loadDashboard}
                  onNotify={notify}
                />
              )}

              {section === 'whatsapp-templates' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {WHATSAPP_TEMPLATE_LIBRARY.map((tpl) => (
                    <div key={tpl.id} className="bg-white border border-[#1F1419]/10 rounded-2xl p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded bg-[#FFF3F7] text-[#C2185B] text-xs font-bold">
                          {tpl.category}
                        </span>
                      </div>
                      <h2 className="text-base font-bold text-[#1F1419]">{tpl.title}</h2>
                      <p className="text-xs text-[#5C4650] bg-[#FDF9FA] p-3 rounded-xl border border-[#1F1419]/10 leading-relaxed">
                        {tpl.body}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(tpl.body).catch(() => undefined);
                            notify(`Copied "${tpl.title}" template.`);
                          }}
                          className="min-h-[36px] px-3 rounded-lg border border-[#1F1419]/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" /> Copy Template
                        </button>
                        <Link
                          to={ROUTES.ADMIN_WHATSAPP}
                          className="min-h-[36px] px-3 rounded-lg bg-[#C2185B] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" /> Use in Studio
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {(section === 'whatsapp-campaigns' || section === 'offers') && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-[#1F1419]">
                      Promotional Campaigns ({data.campaigns.length})
                    </h2>
                    <Link
                      to={ROUTES.ADMIN_WHATSAPP_CAMPAIGNS_CREATE}
                      className="min-h-[38px] px-4 rounded-lg bg-[#C2185B] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Create Campaign
                    </Link>
                  </div>
                  <div className="space-y-3">
                    {data.campaigns.map((c) => (
                      <div
                        key={c.id}
                        className="p-4 rounded-xl border border-[#1F1419]/10 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <strong className="text-sm text-[#1F1419]">{c.name}</strong>
                            <span className="px-2 py-0.5 rounded bg-[#FFF3F7] text-[#C2185B] text-[11px] font-bold">
                              {c.category || 'Festival'}
                            </span>
                          </div>
                          <p className="text-xs text-[#5C4650] mt-1">
                            {c.channel} · {c.expiryDays}d validity · Target: {c.targetSegment || 'ALL'} · Issued{' '}
                            {c.issuedCount} / Redeemed {c.redeemedCount}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleToggleCampaign(c.id)}
                          className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            c.active ? 'bg-[#128C4A] text-white' : 'bg-[#FFF3F7] text-[#5C4650]'
                          }`}
                        >
                          {c.active ? 'Active' : 'Paused'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {section === 'whatsapp-campaigns-create' && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 max-w-2xl">
                  <h2 className="text-lg font-bold text-[#1F1419] mb-4">Launch Promotional Campaign</h2>
                  <form onSubmit={handleCreateCampaign} className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Campaign Name</label>
                        <input
                          type="text"
                          required
                          value={cmpName}
                          onChange={(e) => setCmpName(e.target.value)}
                          placeholder="e.g. Diwali Silk Edit"
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Category</label>
                        <select
                          value={cmpCategory}
                          onChange={(e) => setCmpCategory(e.target.value as CampaignCategory)}
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm bg-white"
                        >
                          {(['Festival', 'Exclusive', 'Birthday', 'VIP', 'Limited-Time'] as CampaignCategory[]).map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Description</label>
                      <textarea
                        rows={2}
                        value={cmpDescription}
                        onChange={(e) => setCmpDescription(e.target.value)}
                        placeholder="Describe this offer for Customer Portal & Public Offers..."
                        className="w-full px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Channel</label>
                        <select
                          value={cmpChannel}
                          onChange={(e) => setCmpChannel(e.target.value as 'WhatsApp' | 'QR Counter' | 'In-Store')}
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm bg-white"
                        >
                          <option value="WhatsApp">WhatsApp</option>
                          <option value="QR Counter">QR Counter</option>
                          <option value="In-Store">In-Store</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Target Segment</label>
                        <select
                          value={cmpTargetSegment}
                          onChange={(e) => setCmpTargetSegment(e.target.value as 'ALL' | CustomerSegment)}
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm bg-white"
                        >
                          <option value="ALL">All Customers</option>
                          <option value="New">New</option>
                          <option value="Repeat">Repeat</option>
                          <option value="VIP">VIP</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Validity (Days)</label>
                        <input
                          type="number"
                          min={1}
                          value={cmpDays}
                          onChange={(e) => setCmpDays(e.target.value)}
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Default Reward</label>
                      <select
                        value={cmpReward}
                        onChange={(e) => setCmpReward(e.target.value as RewardId)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm bg-white"
                      >
                        {REWARD_OPTIONS.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-medium text-[#1F1419]">
                      <input
                        type="checkbox"
                        checked={cmpAllowDuplicate}
                        onChange={(e) => setCmpAllowDuplicate(e.target.checked)}
                        className="accent-[#C2185B]"
                      />
                      Allow repeat claims per customer
                    </label>
                    <button
                      type="submit"
                      className="min-h-[44px] px-6 rounded-lg bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] cursor-pointer"
                    >
                      Launch Campaign & Notify Customers
                    </button>
                  </form>
                </div>
              )}

              {section === 'whatsapp-history' && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                  <h2 className="text-lg font-bold text-[#1F1419]">
                    Campaign & Messaging Audit Log ({campaignLogs.length})
                  </h2>
                  {campaignLogs.length === 0 ? (
                    <p className="text-xs text-[#7A626D]">No campaign activity recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-[#1F1419]/8">
                      {campaignLogs.map((log) => (
                        <div key={log.id} className="py-3 text-xs">
                          <div className="flex justify-between gap-2">
                            <strong className="font-mono text-[#C2185B]">{log.action}</strong>
                            <span className="text-[#7A626D]">{new Date(log.createdAt).toLocaleString('en-IN')}</span>
                          </div>
                          <p className="text-[#1F1419] mt-0.5">
                            {log.actor} · {log.target} — {log.details}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {section === 'whatsapp-subscriptions' && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6">
                  <h2 className="text-lg font-bold text-[#1F1419] mb-4">
                    WhatsApp Newsletter Subscribers ({(data.newsletterSubscribers || []).length})
                  </h2>
                  {(data.newsletterSubscribers || []).length === 0 ? (
                    <p className="text-xs text-[#7A626D]">No newsletter subscribers yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-[#1F1419]/10 text-left text-[#7A626D]">
                            <th className="py-2 px-3">Name</th>
                            <th className="py-2 px-3">WhatsApp</th>
                            <th className="py-2 px-3">Status</th>
                            <th className="py-2 px-3">Source</th>
                            <th className="py-2 px-3">Consent Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1F1419]/8">
                          {(data.newsletterSubscribers || []).map((sub) => (
                            <tr key={sub.id}>
                              <td className="py-2.5 px-3 font-semibold">{sub.customerName}</td>
                              <td className="py-2.5 px-3 font-mono tabular-nums">+91 {sub.whatsappNumber}</td>
                              <td className="py-2.5 px-3 font-semibold">
                                {sub.unsubscribed ? (
                                  <span className="text-[#B91C1C]">Unsubscribed</span>
                                ) : (
                                  <span className="text-[#15803D]">Subscribed</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3">{sub.source}</td>
                              <td className="py-2.5 px-3 text-[#7A626D]">
                                {new Date(sub.consentTimestamp).toLocaleDateString('en-IN')}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* 4. COUPONS & SCRATCH CARDS */}
              {section === 'coupons' && (
                <div className="space-y-6">
                  <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-lg font-bold text-[#1F1419]">Verify & Redeem Store Coupon</h2>
                      <Link
                        to={ROUTES.ADMIN_COUPONS_CREATE}
                        className="min-h-[38px] px-4 rounded-lg bg-[#C2185B] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" /> Create Coupon
                      </Link>
                    </div>
                    <form onSubmit={handleCheckCoupon} className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        required
                        value={verifyCode}
                        onChange={(e) => setVerifyCode(e.target.value.toUpperCase())}
                        placeholder="Enter PARI-XXXXXX coupon code"
                        className="flex-1 min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 font-mono uppercase text-sm"
                      />
                      <button
                        type="submit"
                        className="min-h-[42px] px-5 rounded-lg bg-[#1F1419] text-white text-xs font-semibold cursor-pointer"
                      >
                        Verify Coupon
                      </button>
                    </form>
                    {verifyResult && (
                      <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 space-y-3 text-xs">
                        <p className="font-semibold text-[#1F1419]">{verifyResult.message}</p>
                        {verifyResult.coupon && verifyResult.status === 'valid' && (
                          <form onSubmit={handleConfirmRedeem} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="number"
                              required
                              min={verifyResult.coupon.minSpend}
                              value={redeemBill}
                              onChange={(e) => setRedeemBill(e.target.value)}
                              placeholder={`Bill ₹ (Min ${verifyResult.coupon.minSpend})`}
                              className="min-h-[38px] px-3 rounded-lg border border-[#1F1419]/20 bg-white"
                            />
                            <input
                              type="text"
                              value={redeemStaff}
                              onChange={(e) => setRedeemStaff(e.target.value)}
                              placeholder="Staff name"
                              className="min-h-[38px] px-3 rounded-lg border border-[#1F1419]/20 bg-white"
                            />
                            <button
                              type="submit"
                              className="min-h-[38px] px-4 rounded-lg bg-[#128C4A] text-white font-semibold cursor-pointer"
                            >
                              Mark Redeemed
                            </button>
                          </form>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6">
                    <h2 className="text-lg font-bold text-[#1F1419] mb-4">
                      Issued Coupons Ledger ({data.coupons.length})
                    </h2>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-[#1F1419]/10 text-left text-[#7A626D]">
                            <th className="py-2.5 px-3">Code</th>
                            <th className="py-2.5 px-3">Customer</th>
                            <th className="py-2.5 px-3">Reward</th>
                            <th className="py-2.5 px-3">Expiry</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#1F1419]/8">
                          {data.coupons.map((cp) => (
                            <tr key={cp.code}>
                              <td className="py-3 px-3 font-mono font-bold text-[#C2185B]">{cp.code}</td>
                              <td className="py-3 px-3">{cp.customerName}</td>
                              <td className="py-3 px-3">{cp.shortLabel} (Min ₹{cp.minSpend})</td>
                              <td className="py-3 px-3 tabular-nums">{cp.expiryDate}</td>
                              <td className="py-3 px-3 font-semibold">
                                {cp.redeemed ? 'Redeemed' : cp.scratched ? 'Scratched' : 'Unscratched'}
                              </td>
                              <td className="py-3 px-3 flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCoupon(cp);
                                    setEditExpiry(cp.expiryDate);
                                    setEditName(cp.customerName);
                                    setEditReward(cp.rewardId);
                                  }}
                                  className="px-2.5 py-1 rounded border border-[#1F1419]/20 font-semibold cursor-pointer"
                                >
                                  Edit
                                </button>
                                <Link
                                  to={scratchCardPath(cp.code)}
                                  className="px-2.5 py-1 rounded bg-[#FFF3F7] text-[#C2185B] font-semibold"
                                >
                                  Open
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {section === 'coupons-create' && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 max-w-xl space-y-4">
                  <h2 className="text-lg font-bold text-[#1F1419]">Issue Pre-Assigned Coupon / Card</h2>
                  <form onSubmit={handleIssueCoupon} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Customer Name *</label>
                      <input
                        type="text"
                        required
                        value={issueName}
                        onChange={(e) => setIssueName(e.target.value)}
                        placeholder="e.g. Meera Sharma"
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Mobile Number (Optional)</label>
                      <input
                        type="tel"
                        maxLength={10}
                        value={issuePhone}
                        onChange={(e) => setIssuePhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="9876543210"
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Pre-Assigned Reward</label>
                      <select
                        value={issueReward}
                        onChange={(e) => setIssueReward(e.target.value as RewardId)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm bg-white"
                      >
                        {REWARD_OPTIONS.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Expiry Date</label>
                      <input
                        type="date"
                        required
                        value={issueExpiry}
                        onChange={(e) => setIssueExpiry(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm tabular-nums"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full min-h-[44px] rounded-lg bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] cursor-pointer"
                    >
                      Generate Pre-Assigned Coupon
                    </button>
                  </form>

                  {newlyIssued && (
                    <div className="p-4 rounded-xl bg-[#FFF3F7] border border-[#F3CDDB] text-xs space-y-2.5">
                      <div>
                        <span className="text-[#7A626D] block">Newly Issued Card</span>
                        <strong className="font-mono text-sm text-[#C2185B]">{newlyIssued.code}</strong> ·{' '}
                        <span>{newlyIssued.rewardTitle}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Link
                          to={scratchCardPath(newlyIssued.code)}
                          className="px-3 py-1.5 rounded-lg bg-white border border-[#1F1419]/20 font-semibold inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Open Card
                        </Link>
                        <a
                          href={`https://wa.me/${newlyIssued.customerPhone ? `91${newlyIssued.customerPhone}` : ''}?text=${encodeURIComponent(
                            `Namaste ${newlyIssued.customerName}! Scratch your PARI COLLECTION gift card here: ${shareOrigin}/scratch/${encodeURIComponent(
                              newlyIssued.code
                            )}`
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-[#128C4A] text-white font-semibold inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> Send via WhatsApp
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {section === 'scratch-cards' && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h2 className="text-lg font-bold text-[#1F1419]">
                      PARISC Scratch Cards ({filteredScratchCards.length})
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={scSearch}
                        onChange={(e) => setScSearch(e.target.value)}
                        placeholder="Search code / customer..."
                        className="min-h-[38px] px-3 rounded-lg border border-[#1F1419]/20 text-xs"
                      />
                      <select
                        value={scStatusFilter}
                        onChange={(e) => setScStatusFilter(e.target.value as 'ALL' | ScratchCardStatus)}
                        className="min-h-[38px] px-3 rounded-lg border border-[#1F1419]/20 text-xs bg-white"
                      >
                        <option value="ALL">All Status</option>
                        <option value="Available">Available</option>
                        <option value="Scratched">Scratched</option>
                        <option value="Redeemed">Redeemed</option>
                        <option value="Expired">Expired</option>
                      </select>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#1F1419]/10 text-left text-[#7A626D]">
                          <th className="py-2.5 px-3">QR Code</th>
                          <th className="py-2.5 px-3">Card Code</th>
                          <th className="py-2.5 px-3">Customer</th>
                          <th className="py-2.5 px-3">Reward</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3">Verify Link</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1F1419]/8">
                        {filteredScratchCards.map((sc) => (
                          <tr key={sc.id}>
                            <td className="py-2 px-3">
                              <ScratchCardQrBadge
                                qrValue={sc.qrToken || sc.scratchCardCode}
                                size="xs"
                                label={`View QR for ${sc.scratchCardCode}`}
                                onClick={() => setQrPreviewCard(sc)}
                              />
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold text-[#C2185B]">{sc.scratchCardCode}</td>
                            <td className="py-2.5 px-3">
                              <Link to={adminCustomerDetailsPath(sc.customerId)} className="hover:underline font-semibold">
                                {sc.customerName || sc.customerId}
                              </Link>
                            </td>
                            <td className="py-2.5 px-3">{sc.rewardValue}</td>
                            <td className="py-2.5 px-3 font-semibold">{sc.status}</td>
                            <td className="py-2.5 px-3">
                              <div className="flex items-center gap-2">
                                <Link
                                  to={`/verify-card/${encodeURIComponent(sc.qrToken || sc.scratchCardCode)}`}
                                  className="px-2.5 py-1 rounded bg-[#FFF3F7] text-[#C2185B] font-semibold whitespace-nowrap"
                                >
                                  Verify QR
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => setQrPreviewCard(sc)}
                                  className="px-2.5 py-1 rounded border border-[#1F1419]/15 text-[#1F1419] hover:border-[#C2185B] font-semibold whitespace-nowrap cursor-pointer"
                                >
                                  View QR
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {section === 'scratch-cards-generate' && (
                <div className="space-y-6">
                  <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-lg font-bold text-[#1F1419]">
                        Assign Sequential PARISC-YYYYMM Scratch Cards
                      </h2>
                      <div className="inline-flex rounded-lg border border-[#1F1419]/15 p-1 bg-[#FDF9FA]">
                        <button
                          type="button"
                          onClick={() => setScAssignMode('single')}
                          className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                            scAssignMode === 'single' ? 'bg-[#C2185B] text-white' : 'text-[#5C4650]'
                          }`}
                        >
                          Single Customer
                        </button>
                        <button
                          type="button"
                          onClick={() => setScAssignMode('group')}
                          className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                            scAssignMode === 'group' ? 'bg-[#C2185B] text-white' : 'text-[#5C4650]'
                          }`}
                        >
                          Segment Group
                        </button>
                      </div>
                    </div>

                    <form onSubmit={handleAssignScratchCard} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                      {scAssignMode === 'single' ? (
                        <div>
                          <label className="block text-xs font-semibold mb-1">Customer</label>
                          <select
                            value={scCustomerId || data.customers[0]?.id || ''}
                            onChange={(e) => setScCustomerId(e.target.value)}
                            className="w-full min-h-[42px] px-3 rounded-lg border border-[#1F1419]/20 text-xs bg-white"
                          >
                            {data.customers.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.id} · {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div>
                          <label className="block text-xs font-semibold mb-1">Target Segment</label>
                          <select
                            value={scTargetSegment}
                            onChange={(e) => setScTargetSegment(e.target.value as 'ALL' | CustomerSegment)}
                            className="w-full min-h-[42px] px-3 rounded-lg border border-[#1F1419]/20 text-xs bg-white"
                          >
                            <option value="ALL">All Customers</option>
                            <option value="New">New</option>
                            <option value="Repeat">Repeat</option>
                            <option value="VIP">VIP</option>
                          </select>
                        </div>
                      )}
                      <div>
                        <label className="block text-xs font-semibold mb-1">Reward</label>
                        <select
                          value={scReward}
                          onChange={(e) => setScReward(e.target.value as RewardId | 'random')}
                          className="w-full min-h-[42px] px-3 rounded-lg border border-[#1F1419]/20 text-xs bg-white"
                        >
                          <option value="random">Random Weighted</option>
                          {REWARD_OPTIONS.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Expiry</label>
                        <input
                          type="date"
                          required
                          value={scExpiry}
                          onChange={(e) => setScExpiry(e.target.value)}
                          className="w-full min-h-[42px] px-3 rounded-lg border border-[#1F1419]/20 text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        className="min-h-[42px] px-4 rounded-lg bg-[#C2185B] text-white text-xs font-semibold cursor-pointer"
                      >
                        Generate Cards
                      </button>
                    </form>
                  </div>

                  <QrCounterStudio settings={data.settings} />
                </div>
              )}

              {section === 'redemptions' && (
                <div className="space-y-6">
                  <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-lg font-bold text-[#1F1419]">Scratch Card Verify & Redeem Desk</h2>
                      <Link
                        to={ROUTES.CASHIER_SCAN}
                        className="min-h-[38px] px-4 rounded-lg bg-[#1F1419] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Camera className="w-3.5 h-3.5" /> Open Camera QR Scanner
                      </Link>
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void runVerifyScratchCode(scVerifyCode);
                      }}
                      className="flex flex-col sm:flex-row gap-2"
                    >
                      <input
                        type="text"
                        required
                        value={scVerifyCode}
                        onChange={(e) => setScVerifyCode(e.target.value)}
                        placeholder="Enter PARISC-YYYYMM-XXXX or paste QR token URL"
                        className="flex-1 min-h-[42px] px-3 rounded-lg border border-[#1F1419]/20 text-sm font-mono"
                      />
                      <button
                        type="submit"
                        disabled={scVerifyLoading}
                        className="min-h-[42px] px-5 rounded-lg bg-[#C2185B] text-white text-xs font-semibold cursor-pointer"
                      >
                        {scVerifyLoading ? 'Checking...' : 'Check Card'}
                      </button>
                    </form>

                    {scVerifyResult && (
                      <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#F3CDDB] space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <strong className="text-sm text-[#1F1419]">{scVerifyResult.status}</strong>
                          <span className="font-mono text-[#C2185B]">{scVerifyResult.card?.scratchCardCode}</span>
                        </div>
                        <p className="text-[#5C4650]">{scVerifyResult.message}</p>
                        {scVerifyResult.status === 'VALID' && scVerifyResult.card && (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={scRedeemNotes}
                              onChange={(e) => setScRedeemNotes(e.target.value)}
                              placeholder="Optional counter note (e.g. Invoice #1042)"
                              className="w-full min-h-[38px] px-3 rounded-lg border border-[#1F1419]/20 bg-white"
                            />
                            <button
                              type="button"
                              onClick={() => setScConfirmOpen(true)}
                              className="min-h-[40px] px-5 rounded-lg bg-[#128C4A] text-white font-semibold cursor-pointer"
                            >
                              Redeem Reward ({scVerifyResult.card.rewardValue})
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="text-lg font-bold text-[#1F1419]">
                        Redemption Audit Ledger ({filteredRedemptions.length})
                      </h2>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={redemptionSearch}
                          onChange={(e) => setRedemptionSearch(e.target.value)}
                          placeholder="Search Tx ID, code, customer..."
                          className="min-h-[38px] px-3 rounded-lg border border-[#1F1419]/20 text-xs"
                        />
                        <button
                          type="button"
                          onClick={exportRedemptionsCsv}
                          className="min-h-[38px] px-3.5 rounded-lg bg-[#FFF3F7] border border-[#F3CDDB] text-xs font-semibold text-[#C2185B] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" /> CSV
                        </button>
                      </div>
                    </div>
                    {filteredRedemptions.length === 0 ? (
                      <p className="text-xs text-[#7A626D]">No redemption records match your search.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-[#1F1419]/10 text-left text-[#7A626D]">
                              <th className="py-2 px-3">Transaction ID</th>
                              <th className="py-2 px-3">Card Code</th>
                              <th className="py-2 px-3">Customer</th>
                              <th className="py-2 px-3">Reward</th>
                              <th className="py-2 px-3">Cashier</th>
                              <th className="py-2 px-3">Date</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#1F1419]/8">
                            {filteredRedemptions.map((r) => (
                              <tr key={r.id}>
                                <td className="py-2.5 px-3 font-mono font-semibold">{r.transactionId}</td>
                                <td className="py-2.5 px-3 font-mono font-bold text-[#C2185B]">{r.scratchCardCode}</td>
                                <td className="py-2.5 px-3">{r.customerName || r.customerId}</td>
                                <td className="py-2.5 px-3">{r.rewardValue}</td>
                                <td className="py-2.5 px-3">{r.redeemedByAdminId}</td>
                                <td className="py-2.5 px-3 text-[#7A626D]">
                                  {new Date(r.redeemedAt).toLocaleString('en-IN')}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 5. SALES & REWARDS */}
              {section === 'sales' && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-[#1F1419]">
                      Recent Store Sales ({data.purchases.length})
                    </h2>
                    <Link
                      to={ROUTES.ADMIN_SALES_ADD}
                      className="min-h-[38px] px-4 rounded-lg bg-[#C2185B] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Record Sale
                    </Link>
                  </div>
                  <div className="divide-y divide-[#1F1419]/8">
                    {data.purchases.map((p) => (
                      <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-4 text-xs">
                        <div>
                          <Link to={adminCustomerDetailsPath(p.customerId)} className="font-bold text-[#1F1419] hover:text-[#C2185B]">
                            {p.customerName}
                          </Link>{' '}
                          <span className="font-mono text-[#7A626D]">({p.invoiceNumber || p.id})</span>
                          <p className="text-[#5C4650]">{p.itemsSummary}</p>
                        </div>
                        <div className="text-right">
                          <strong className="text-sm text-[#1F1419] tabular-nums">₹{p.amount}</strong>
                          <p className="text-[#7A626D]">{new Date(p.createdAt).toLocaleDateString('en-IN')}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {section === 'sales-add' && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 max-w-2xl">
                  <h2 className="text-lg font-bold text-[#1F1419] mb-4">Record Walk-In Store Purchase</h2>
                  <form onSubmit={handleRecordPurchase} className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Customer Mobile (10 digits) *</label>
                        <input
                          type="tel"
                          maxLength={10}
                          required
                          value={purPhone}
                          onChange={(e) => setPurPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="9876543210"
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm font-mono tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Invoice Number</label>
                        <input
                          type="text"
                          value={purInvoice}
                          onChange={(e) => setPurInvoice(e.target.value)}
                          placeholder="e.g. INV-1042"
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm font-mono"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Customer Name (if new walk-in)</label>
                      <input
                        type="text"
                        value={purName}
                        onChange={(e) => setPurName(e.target.value)}
                        placeholder="e.g. Sunita Mehta"
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Bill Amount (₹) *</label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={purAmount}
                          onChange={(e) => setPurAmount(e.target.value)}
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Coupon Code (Optional)</label>
                        <input
                          type="text"
                          value={purCoupon}
                          onChange={(e) => setPurCoupon(e.target.value.toUpperCase())}
                          placeholder="PARI-XXXXXX"
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm font-mono uppercase"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Items Summary *</label>
                      <input
                        type="text"
                        required
                        value={purItems}
                        onChange={(e) => setPurItems(e.target.value)}
                        placeholder="e.g. Pink Silk Saree + Kurti Set"
                        className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold mb-1">Rewards Earned (Optional)</label>
                        <input
                          type="text"
                          value={purRewards}
                          onChange={(e) => setPurRewards(e.target.value)}
                          placeholder="e.g. Bonus Scratch Card"
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Recorded By *</label>
                        <input
                          type="text"
                          required
                          value={purStaff}
                          onChange={(e) => setPurStaff(e.target.value)}
                          className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                        />
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="min-h-[44px] px-6 rounded-lg bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] cursor-pointer"
                    >
                      Save Purchase Entry
                    </button>
                  </form>
                </div>
              )}

              {section === 'rewards' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {REWARD_OPTIONS.map((tier) => (
                    <div key={tier.id} className="bg-white border border-[#1F1419]/10 rounded-2xl p-5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-[#C2185B]">{tier.id}</span>
                        <span className="text-xs font-semibold text-[#634400] bg-[#FFF9E6] px-2.5 py-0.5 rounded">
                          Min ₹{tier.minSpend}
                        </span>
                      </div>
                      <h3 className="font-bold text-sm text-[#1F1419]">{tier.label}</h3>
                      <p className="text-xs text-[#5C4650]">{tier.summary}</p>
                    </div>
                  ))}
                </div>
              )}

              {section === 'loyalty' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(['New', 'Repeat', 'VIP'] as CustomerSegment[]).map((tier) => {
                    const members = data.customers.filter((c) => c.segment === tier);
                    const total = members.reduce((s, c) => s + c.totalSpent, 0);
                    return (
                      <div key={tier} className="bg-white border border-[#1F1419]/10 rounded-2xl p-5 space-y-2">
                        <div className="flex items-center justify-between">
                          <Award className="w-5 h-5 text-[#C2185B]" />
                          <span className="text-xs font-bold text-[#C2185B]">{tier} Tier</span>
                        </div>
                        <p className="font-display text-3xl font-bold text-[#1F1419] tabular-nums">{members.length}</p>
                        <p className="text-xs text-[#5C4650]">
                          Combined spend: <strong className="tabular-nums">₹{total.toLocaleString('en-IN')}</strong>
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* 6. REPORTS */}
              {section === 'reports' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {[
                    { title: 'Customer Growth Report', desc: 'Segment distribution, WhatsApp opt-in, and CSV export', to: ROUTES.ADMIN_REPORTS_CUSTOMERS },
                    { title: 'Campaign Performance Report', desc: 'Issued vs. redeemed ratio across campaigns', to: ROUTES.ADMIN_REPORTS_CAMPAIGNS },
                    { title: 'Coupon Utilization Report', desc: 'Active, scratched, redeemed, and expired coupons', to: ROUTES.ADMIN_REPORTS_COUPONS },
                    { title: 'Scratch Card Redemptions', desc: 'Daily, monthly, and cashier-wise analytics', to: ROUTES.ADMIN_REPORTS_REDEMPTIONS },
                    { title: 'Sales Revenue Report', desc: 'Total store sales and average order value', to: ROUTES.ADMIN_REPORTS_SALES },
                  ].map((r) => (
                    <Link
                      key={r.to}
                      to={r.to}
                      className="bg-white border border-[#1F1419]/10 hover:border-[#C2185B] rounded-2xl p-5 space-y-2 transition-colors"
                    >
                      <BarChart3 className="w-5 h-5 text-[#C2185B]" />
                      <h2 className="font-bold text-base text-[#1F1419]">{r.title}</h2>
                      <p className="text-xs text-[#5C4650]">{r.desc}</p>
                    </Link>
                  ))}
                </div>
              )}

              {section === 'reports-customers' && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-[#1F1419]">Customer Analytics</h2>
                    <button
                      type="button"
                      onClick={exportCustomersCsv}
                      className="min-h-[38px] px-4 rounded-lg bg-[#C2185B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Export Customers CSV
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10">
                      <span className="text-xs text-[#7A626D]">Total Members</span>
                      <strong className="block text-2xl font-display">{data.kpis.totalCustomers}</strong>
                    </div>
                    <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10">
                      <span className="text-xs text-[#7A626D]">WhatsApp Opt-In</span>
                      <strong className="block text-2xl font-display">{data.kpis.whatsappOptInCount}</strong>
                    </div>
                    <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10">
                      <span className="text-xs text-[#7A626D]">Repeat Members</span>
                      <strong className="block text-2xl font-display">{data.kpis.repeatCustomers}</strong>
                    </div>
                    <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10">
                      <span className="text-xs text-[#7A626D]">VIP Members</span>
                      <strong className="block text-2xl font-display">
                        {data.customers.filter((c) => c.segment === 'VIP').length}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {section === 'reports-campaigns' && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                  <h2 className="text-lg font-bold text-[#1F1419]">Campaign Conversion Metrics</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#1F1419]/10 text-left text-[#7A626D]">
                          <th className="py-2 px-3">Campaign</th>
                          <th className="py-2 px-3">Channel</th>
                          <th className="py-2 px-3">Issued</th>
                          <th className="py-2 px-3">Redeemed</th>
                          <th className="py-2 px-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1F1419]/8">
                        {data.campaigns.map((c) => (
                          <tr key={c.id}>
                            <td className="py-2.5 px-3 font-semibold">{c.name}</td>
                            <td className="py-2.5 px-3">{c.channel}</td>
                            <td className="py-2.5 px-3 tabular-nums">{c.issuedCount}</td>
                            <td className="py-2.5 px-3 tabular-nums">{c.redeemedCount}</td>
                            <td className="py-2.5 px-3 font-semibold">{c.active ? 'Active' : 'Paused'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {section === 'reports-coupons' && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                  <h2 className="text-lg font-bold text-[#1F1419]">Coupon Utilization Breakdown</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10">
                      <span className="text-xs text-[#7A626D]">Total Issued</span>
                      <strong className="block text-2xl font-display">{data.coupons.length}</strong>
                    </div>
                    <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10">
                      <span className="text-xs text-[#7A626D]">Scratched</span>
                      <strong className="block text-2xl font-display">{data.coupons.filter((c) => c.scratched).length}</strong>
                    </div>
                    <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10">
                      <span className="text-xs text-[#7A626D]">Redeemed</span>
                      <strong className="block text-2xl font-display">{data.coupons.filter((c) => c.redeemed).length}</strong>
                    </div>
                    <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10">
                      <span className="text-xs text-[#7A626D]">Redemption Rate</span>
                      <strong className="block text-2xl font-display">{data.kpis.redemptionRate}%</strong>
                    </div>
                  </div>
                </div>
              )}

              {section === 'reports-redemptions' && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex rounded-lg border border-[#1F1419]/15 p-1 bg-[#FDF9FA]">
                      {(['ALL', 'DAILY', 'MONTHLY'] as const).map((period) => (
                        <button
                          key={period}
                          type="button"
                          onClick={() => setReportPeriod(period)}
                          className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                            reportPeriod === period ? 'bg-[#C2185B] text-white' : 'text-[#5C4650]'
                          }`}
                        >
                          {period === 'ALL' ? 'All Time' : period === 'DAILY' ? 'Today (IST)' : 'This Month'}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={exportRedemptionsCsv}
                      className="min-h-[38px] px-4 rounded-lg bg-[#C2185B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {[
                      { label: 'Generated', value: redemptionReport.totalGenerated },
                      { label: 'Scratched', value: redemptionReport.totalScratched },
                      { label: 'Redeemed', value: redemptionReport.totalRedeemed },
                      { label: 'Expired', value: redemptionReport.totalExpired },
                      { label: 'Est. Discount Given', value: `₹${redemptionReport.totalDiscountValue}` },
                    ].map((s) => (
                      <div key={s.label} className="p-3.5 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10">
                        <span className="text-[11px] text-[#7A626D] block">{s.label}</span>
                        <strong className="text-lg font-display text-[#1F1419]">{s.value}</strong>
                      </div>
                    ))}
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-[#1F1419] mb-2">Cashier-wise Redemptions</h3>
                    {redemptionReport.cashierBreakdown.length === 0 ? (
                      <p className="text-xs text-[#7A626D]">No redemptions in selected period.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {redemptionReport.cashierBreakdown.map((cb) => (
                          <div key={cb.actor} className="p-3 rounded-xl border border-[#1F1419]/10 text-xs">
                            <p className="font-bold text-[#1F1419]">{cb.actor}</p>
                            <p className="text-[#5C4650]">
                              {cb.count} redemptions · ₹{cb.totalDiscount} value
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {section === 'reports-sales' && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                  <h2 className="text-lg font-bold text-[#1F1419]">Store Revenue Analytics</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10">
                      <span className="text-xs text-[#7A626D]">Total Sales Logged</span>
                      <strong className="block text-2xl font-display">₹{data.kpis.totalRevenue.toLocaleString('en-IN')}</strong>
                    </div>
                    <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10">
                      <span className="text-xs text-[#7A626D]">Average Order Value</span>
                      <strong className="block text-2xl font-display">₹{data.kpis.avgOrderValue}</strong>
                    </div>
                    <div className="p-4 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10">
                      <span className="text-xs text-[#7A626D]">Invoices Recorded</span>
                      <strong className="block text-2xl font-display">{data.purchases.length}</strong>
                    </div>
                  </div>
                </div>
              )}

              {/* 7. WEBSITE MANAGEMENT */}
              {(section === 'reviews' || section === 'faqs') && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                  <div className="p-4 rounded-xl bg-[#FFF9E6] border border-[#F0D78C] flex items-start gap-3">
                    <ShieldAlert className="w-5 h-5 text-[#92400E] shrink-0 mt-0.5" />
                    <div className="text-xs text-[#634400] space-y-1">
                      <p className="font-bold text-sm">
                        CMS Database Editing Coming Soon
                      </p>
                      <p>
                        {section === 'reviews' && 'Customer testimonials are currently displayed from curated store highlights. Database-backed review moderation is marked Coming Soon.'}
                        {section === 'faqs' && 'Frequently Asked Questions are currently served from verified store guidelines. Dynamic FAQ CMS editing is marked Coming Soon.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Link
                      to={section === 'reviews' ? ROUTES.REVIEWS : ROUTES.FAQ}
                      className="min-h-[40px] px-4 rounded-lg bg-[#C2185B] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> View Live Public Page
                    </Link>
                    <Link
                      to={ROUTES.ADMIN_SETTINGS}
                      className="min-h-[40px] px-4 rounded-lg border border-[#1F1419]/20 text-xs font-semibold inline-flex items-center"
                    >
                      Edit Store Contact & Footer Info
                    </Link>
                  </div>
                </div>
              )}

              {section === 'enquiries' && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-[#1F1419]">
                      Website Contact Enquiries ({enquiryLogs.length})
                    </h2>
                    <Link to={ROUTES.CONTACT} className="text-xs font-semibold text-[#C2185B]">
                      Open Public /contact →
                    </Link>
                  </div>
                  {enquiryLogs.length === 0 ? (
                    <div className="p-6 rounded-xl bg-[#FDF9FA] border border-[#1F1419]/10 text-center text-xs text-[#7A626D]">
                      No website enquiries submitted yet. Any messages submitted on /contact appear here automatically.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#1F1419]/8">
                      {enquiryLogs.map((enq) => (
                        <div key={enq.id} className="py-3.5 space-y-1 text-xs">
                          <div className="flex justify-between gap-2">
                            <strong className="text-sm text-[#1F1419]">{enq.actor}</strong>
                            <span className="text-[#7A626D]">{new Date(enq.createdAt).toLocaleString('en-IN')}</span>
                          </div>
                          <p className="font-mono text-[#C2185B]">{enq.target}</p>
                          <p className="text-[#5C4650] bg-[#FDF9FA] p-2.5 rounded-lg">{enq.details}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {section === 'pages' && (
                <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-[#1F1419]">
                      Public Pages Directory ({PUBLIC_PAGE_CATALOG.length})
                    </h2>
                    <Link to={ROUTES.SITEMAP} className="text-xs font-semibold text-[#C2185B]">
                      Open Public Sitemap →
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {PUBLIC_PAGE_CATALOG.map((page) => (
                      <Link
                        key={page.path}
                        to={page.path}
                        className="p-3.5 rounded-xl border border-[#1F1419]/10 hover:border-[#C2185B] flex items-center justify-between text-xs"
                      >
                        <div>
                          <strong className="text-[#1F1419] block">{page.label}</strong>
                          <span className="font-mono text-[#7A626D]">{page.path}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-[#FFF3F7] text-[#C2185B] font-semibold">
                          {page.includeInSitemap ? 'Indexed' : 'NoIndex'}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* 8. SETTINGS & FOOTER SETTINGS */}
              {(section === 'settings' || section === 'settings-footer') && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-6 bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                    <h2 className="text-lg font-bold text-[#1F1419]">
                      {section === 'settings-footer' ? 'Footer Appearance & Social Links' : 'Store & Footer Settings'}
                    </h2>
                    <form onSubmit={handleSaveSettings} className="space-y-3">
                      {section === 'settings' && (
                        <>
                          <div>
                            <label className="block text-xs font-semibold mb-1">Store Name</label>
                            <input
                              type="text"
                              value={shopName}
                              onChange={(e) => setShopName(e.target.value)}
                              className="w-full min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1">Tagline</label>
                            <input
                              type="text"
                              value={shopTagline}
                              onChange={(e) => setShopTagline(e.target.value)}
                              className="w-full min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-xs font-semibold mb-1">WhatsApp Shop Number</label>
                              <input
                                type="text"
                                value={whatsappNum}
                                onChange={(e) => setWhatsappNum(e.target.value)}
                                className="w-full min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs font-mono"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold mb-1">Contact Phone</label>
                              <input
                                type="text"
                                value={contactNumber}
                                onChange={(e) => setContactNumber(e.target.value)}
                                className="w-full min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs font-mono"
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-xs font-semibold mb-1">Business Email</label>
                              <input
                                type="email"
                                value={businessEmail}
                                onChange={(e) => setBusinessEmail(e.target.value)}
                                className="w-full min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-semibold mb-1">Default Expiry (Days)</label>
                              <input
                                type="number"
                                min={1}
                                value={defaultExpDays}
                                onChange={(e) => setDefaultExpDays(e.target.value)}
                                className="w-full min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1">Store Address</label>
                            <input
                              type="text"
                              value={storeAddress}
                              onChange={(e) => setStoreAddress(e.target.value)}
                              className="w-full min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold mb-1">Opening Hours</label>
                            <input
                              type="text"
                              value={openingHours}
                              onChange={(e) => setOpeningHours(e.target.value)}
                              className="w-full min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs"
                            />
                          </div>
                        </>
                      )}

                      <div>
                        <label className="block text-xs font-semibold mb-1">Footer Color Theme</label>
                        <select
                          value={footerStyle}
                          onChange={(e) => setFooterStyle(e.target.value as FooterStyle)}
                          className="w-full min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs bg-white"
                        >
                          <option value="wine">Deep Rose Wine</option>
                          <option value="charcoal">Velvet Charcoal</option>
                          <option value="plum">Royal Plum</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Footer Brand Description</label>
                        <textarea
                          rows={2}
                          value={footerDescription}
                          onChange={(e) => setFooterDescription(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-[#1F1419]/20 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Footer Promo Text</label>
                        <input
                          type="text"
                          value={footerPromoText}
                          onChange={(e) => setFooterPromoText(e.target.value)}
                          className="w-full min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Custom Footer Logo URL</label>
                        <input
                          type="url"
                          value={footerLogoUrl}
                          onChange={(e) => setFooterLogoUrl(e.target.value)}
                          placeholder="Leave blank to use default store logo"
                          className="w-full min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Facebook URL</label>
                        <input
                          type="url"
                          value={facebookUrl}
                          onChange={(e) => setFacebookUrl(e.target.value)}
                          placeholder="https://facebook.com/..."
                          className="w-full min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">Instagram URL</label>
                        <input
                          type="url"
                          value={instagramUrl}
                          onChange={(e) => setInstagramUrl(e.target.value)}
                          placeholder="https://instagram.com/..."
                          className="w-full min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold mb-1">YouTube URL (Shown only if configured)</label>
                        <input
                          type="url"
                          value={youtubeUrl}
                          onChange={(e) => setYoutubeUrl(e.target.value)}
                          placeholder="https://youtube.com/..."
                          className="w-full min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full min-h-[44px] rounded-lg bg-[#C2185B] text-white text-sm font-semibold hover:bg-[#A01149] cursor-pointer"
                      >
                        Save Settings
                      </button>
                    </form>
                  </div>

                  <div className="lg:col-span-6 space-y-6">
                    <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6 space-y-4">
                      <form onSubmit={handleSaveCashierPassword} className="space-y-2.5">
                        <p className="text-sm font-bold text-[#1F1419] flex items-center gap-1.5">
                          <KeyRound className="w-4 h-4 text-[#C2185B]" />
                          <span>Store Counter Cashier Passcode</span>
                        </p>
                        <p className="text-xs text-[#5C4650]">
                          Cashiers can sign in at <code className="font-mono">/cashier/login</code> to scan QR codes and confirm counter redemptions.
                        </p>
                        <div className="flex gap-2">
                          <input
                            type="password"
                            minLength={6}
                            required
                            value={cashierPwd}
                            onChange={(e) => setCashierPwd(e.target.value)}
                            placeholder="New cashier passcode (min 6 chars)"
                            className="flex-1 min-h-[40px] px-3 rounded-lg border border-[#1F1419]/20 text-xs"
                          />
                          <button
                            type="submit"
                            disabled={savingCashierPwd}
                            className="min-h-[40px] px-4 rounded-lg bg-[#1F1419] text-white text-xs font-semibold cursor-pointer"
                          >
                            {savingCashierPwd ? 'Saving...' : 'Save Passcode'}
                          </button>
                        </div>
                      </form>

                      <div className="pt-3 border-t border-[#1F1419]/10 text-xs space-y-1.5">
                        <p className="font-bold text-[#1F1419]">
                          Database Mode:{' '}
                          {data.settings.databaseMode === 'supabase' ? 'Supabase PostgreSQL (Live)' : 'Local JSON Store'}
                        </p>
                        <button
                          type="button"
                          disabled={syncingGas}
                          onClick={() => void handleSyncGas()}
                          className="min-h-[38px] px-4 rounded-lg bg-[#FFF9E6] border border-[#F0D78C] text-xs font-semibold text-[#634400] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${syncingGas ? 'animate-spin' : ''}`} />
                          {syncingGas ? 'Syncing...' : 'Sync Snapshot to Google Sheets'}
                        </button>
                      </div>
                    </div>

                    <div className="bg-white border border-[#1F1419]/10 rounded-2xl p-6">
                      <h2 className="text-base font-bold text-[#1F1419] mb-3">
                        System Audit Logs ({data.auditLogs.length})
                      </h2>
                      <div className="divide-y divide-[#1F1419]/8 max-h-96 overflow-y-auto">
                        {data.auditLogs.map((log) => (
                          <div key={log.id} className="py-2.5 text-xs">
                            <div className="flex justify-between gap-2">
                              <strong className="font-mono text-[#C2185B]">{log.action}</strong>
                              <span className="text-[#7A626D]">{new Date(log.createdAt).toLocaleString('en-IN')}</span>
                            </div>
                            <p className="text-[#1F1419]">
                              <strong>{log.actor}</strong> · {log.target} — {log.details}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>

      {/* Confirm Scratch Redemption Modal */}
      {scConfirmOpen && scVerifyResult?.card && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-xl font-bold text-[#1F1419]">Confirm Scratch Card Redemption</h3>
            <p className="text-xs text-[#5C4650]">
              Mark <strong>{scVerifyResult.card.scratchCardCode}</strong> ({scVerifyResult.card.rewardValue}) as
              redeemed? This is single-use and irreversible.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setScConfirmOpen(false)}
                className="min-h-[40px] px-4 rounded-lg border border-[#1F1419]/20 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={scRedeeming}
                onClick={() => void executeConfirmedScratchRedeem()}
                className="min-h-[40px] px-5 rounded-lg bg-[#128C4A] text-white text-xs font-semibold cursor-pointer"
              >
                {scRedeeming ? 'Redeeming...' : 'Confirm & Redeem'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Coupon Modal */}
      {editingCoupon && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-xl">
            <h3 className="text-lg font-bold text-[#1F1419] mb-4">Edit Coupon {editingCoupon.code}</h3>
            <form onSubmit={handleSaveCouponEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Customer Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={editExpiry}
                  onChange={(e) => setEditExpiry(e.target.value)}
                  required
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Assigned Reward</label>
                <select
                  value={editReward}
                  disabled={editingCoupon.scratched || editingCoupon.redeemed}
                  onChange={(e) => setEditReward(e.target.value as RewardId)}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#1F1419]/20 text-sm bg-white disabled:bg-gray-100"
                >
                  {REWARD_OPTIONS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCoupon(null)}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-[#1F1419]/20 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#C2185B] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Enlarged Scratch Card QR Modal */}
      {qrPreviewCard && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Scratch Card QR Code"
          onClick={() => setQrPreviewCard(null)}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl border border-[#F0D78C] p-6 shadow-xl space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#1F1419]">Unique Verification QR</h3>
              <button
                type="button"
                onClick={() => setQrPreviewCard(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5C4650] hover:bg-[#FCE4EC]/60 cursor-pointer"
                aria-label="Close QR modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex justify-center">
              <ScratchCardQrBadge qrValue={qrPreviewCard.qrToken || qrPreviewCard.scratchCardCode} size="lg" />
            </div>
            <div className="space-y-1">
              <p className="font-mono text-sm font-bold text-[#C2185B] tabular-nums">
                {qrPreviewCard.scratchCardCode}
              </p>
              <p className="text-xs font-semibold text-[#1F1419]">{qrPreviewCard.rewardValue}</p>
              <p className="text-xs text-[#5C4650]">
                {qrPreviewCard.customerName || qrPreviewCard.customerId} · {qrPreviewCard.status}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Link
                to={`/verify-card/${encodeURIComponent(qrPreviewCard.qrToken || qrPreviewCard.scratchCardCode)}`}
                onClick={() => setQrPreviewCard(null)}
                className="min-h-[40px] px-3 rounded-xl bg-[#C2185B] hover:bg-[#A01149] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Verify Now</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  void downloadScratchCardQrPng(qrPreviewCard, data?.settings?.shopName || 'Pari Collection').catch(() =>
                    notify('Unable to download QR image.')
                  );
                }}
                className="min-h-[40px] px-3 rounded-xl bg-[#FFF9E6] border border-[#F0D78C] text-[#634400] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download QR</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
