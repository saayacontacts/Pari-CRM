/**
 * PARI COLLECTION — Digital Scratch Card & Store Coupon Manager
 * Pure Vanilla ES6+ JavaScript (No frameworks, no external JS dependencies)
 */

const STORAGE_KEY = 'pari_collection_cards_v1';
const ACTIVE_CARD_KEY = 'pari_collection_active_card_v1';
const SCRATCH_THRESHOLD_PERCENT = 40;

const REWARD_CATALOG = [
  {
    id: 'off50',
    shortLabel: '₹50 OFF',
    title: '₹50 OFF on shopping above ₹499',
    minSpend: 499,
    note: 'Instant flat discount on ethnic & casual collections',
  },
  {
    id: 'off100',
    shortLabel: '₹100 OFF',
    title: '₹100 OFF on shopping above ₹999',
    minSpend: 999,
    note: 'Valid across kurtis, sarees, and festive wear',
  },
  {
    id: 'off150',
    shortLabel: '₹150 OFF',
    title: '₹150 OFF on shopping above ₹1499',
    minSpend: 1499,
    note: 'Premium boutique savings on festive & bridal edits',
  },
  {
    id: 'special_gift',
    shortLabel: 'Special Gift',
    title: 'Special Gift on shopping above ₹999',
    minSpend: 999,
    note: 'Complimentary curated boutique accessory with your bill',
  },
  {
    id: 'next_coupon',
    shortLabel: 'Next Visit Coupon',
    title: 'Next Shopping Discount Coupon',
    minSpend: 799,
    note: 'Enjoy ₹100 OFF on your next visit (shopping above ₹799)',
  },
];

/* --------------------------------------------------------------------------
   Date & Formatting Utilities
   -------------------------------------------------------------------------- */
function todayISO(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatDisplayDate(isoDate) {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatDateTime(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isCardExpired(card) {
  if (!card || !card.expiryDate) return false;
  return card.expiryDate < todayISO(0);
}

function getCardStatus(card) {
  if (card.redeemed) return 'redeemed';
  if (isCardExpired(card)) return 'expired';
  if (card.scratched) return 'ready';
  return 'unscratched';
}

function getRewardById(rewardId) {
  return REWARD_CATALOG.find((item) => item.id === rewardId) || REWARD_CATALOG[1];
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function generateUniqueCouponCode(existingCards) {
  const existingSet = new Set(existingCards.map((c) => c.couponCode));
  let code = '';
  do {
    const num = Math.floor(100000 + Math.random() * 900000);
    code = `PARI-${num}`;
  } while (existingSet.has(code));
  return code;
}

/* --------------------------------------------------------------------------
   Demo Card Registry (localStorage)
   -------------------------------------------------------------------------- */
function createSeedCards() {
  return [
    {
      couponCode: 'PARI-502481',
      rewardId: 'off100',
      customerName: 'WhatsApp VIP Guest',
      customerPhone: '',
      issuedAt: todayISO(0),
      expiryDate: todayISO(14),
      scratched: false,
      scratchedAt: null,
      redeemed: false,
      redeemedAt: null,
      redeemedBy: null,
      billAmount: null,
    },
    {
      couponCode: 'PARI-819304',
      rewardId: 'off150',
      customerName: 'Meera Nair',
      customerPhone: '919820112233',
      issuedAt: todayISO(-1),
      expiryDate: todayISO(12),
      scratched: false,
      scratchedAt: null,
      redeemed: false,
      redeemedAt: null,
      redeemedBy: null,
      billAmount: null,
    },
    {
      couponCode: 'PARI-447210',
      rewardId: 'special_gift',
      customerName: 'Riya Kapoor',
      customerPhone: '919811223344',
      issuedAt: todayISO(-2),
      expiryDate: todayISO(10),
      scratched: false,
      scratchedAt: null,
      redeemed: false,
      redeemedAt: null,
      redeemedBy: null,
      billAmount: null,
    },
    {
      couponCode: 'PARI-291045',
      rewardId: 'off50',
      customerName: 'Pooja Verma',
      customerPhone: '',
      issuedAt: todayISO(-3),
      expiryDate: todayISO(9),
      scratched: true,
      scratchedAt: new Date(Date.now() - 86400000).toISOString(),
      redeemed: false,
      redeemedAt: null,
      redeemedBy: null,
      billAmount: null,
    },
    {
      couponCode: 'PARI-660118',
      rewardId: 'next_coupon',
      customerName: 'Kavita Joshi',
      customerPhone: '',
      issuedAt: todayISO(-5),
      expiryDate: todayISO(7),
      scratched: true,
      scratchedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      redeemed: true,
      redeemedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      redeemedBy: 'Aarti (Billing Desk)',
      billAmount: 1450,
    },
  ];
}

function loadCards() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedCards();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const seed = createSeedCards();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    return createSeedCards();
  }
}

function saveCards(cards) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
}

function resolveActiveCard(cards) {
  const params = new URLSearchParams(window.location.search);
  const queryCode = params.get('card')?.trim().toUpperCase();

  if (queryCode) {
    const match = cards.find((c) => c.couponCode.toUpperCase() === queryCode);
    if (match) {
      localStorage.setItem(ACTIVE_CARD_KEY, match.couponCode);
      return { card: match, missingQueryCode: null };
    }
    // Keep current active card if query code wasn't found in this browser's demo store
    const fallbackCode = localStorage.getItem(ACTIVE_CARD_KEY);
    const fallback = cards.find((c) => c.couponCode === fallbackCode) || cards[0];
    return { card: fallback, missingQueryCode: queryCode };
  }

  const savedActiveCode = localStorage.getItem(ACTIVE_CARD_KEY);
  const existingActive = cards.find((c) => c.couponCode === savedActiveCode);
  if (existingActive) {
    return { card: existingActive, missingQueryCode: null };
  }

  const initialCard = cards.find((c) => !c.scratched && !isCardExpired(c)) || cards[0];
  localStorage.setItem(ACTIVE_CARD_KEY, initialCard.couponCode);
  return { card: initialCard, missingQueryCode: null };
}

/* --------------------------------------------------------------------------
   Application State
   -------------------------------------------------------------------------- */
let cards = loadCards();
const initialResolved = resolveActiveCard(cards);
let activeCardCode = initialResolved.card.couponCode;
let currentFilter = 'all';
let currentSearch = '';
let lastVerifiedCode = null;
let lastIssuedInviteCode = null;

/* --------------------------------------------------------------------------
   DOM References
   -------------------------------------------------------------------------- */
const customerView = document.getElementById('customer-view');
const adminView = document.getElementById('admin-view');
const navLinks = document.querySelectorAll('[data-nav-view]');
const mobileNavBtns = document.querySelectorAll('[data-mobile-view]');
const headerVerifyBtn = document.getElementById('header-verify-btn');
const backToCustomerBtn = document.getElementById('back-to-customer-btn');

const scratchStage = document.getElementById('scratch-stage');
const scratchCanvas = document.getElementById('scratch-canvas');
const scratchPercentEl = document.getElementById('scratch-percent');
const scratchProgressBar = document.getElementById('scratch-progress-bar');
const scratchInstructionEl = document.getElementById('scratch-instruction');
const accessibleRevealBtn = document.getElementById('accessible-reveal-btn');

const giftBoxVisual = document.getElementById('gift-box-visual');
const giftBoxCaption = document.getElementById('gift-box-caption');

const metaRecipient = document.getElementById('meta-recipient');
const metaIssuedDate = document.getElementById('meta-issued-date');

const congratsHeading = document.getElementById('congrats-heading');
const rewardHighlight = document.getElementById('reward-highlight');
const rewardDescription = document.getElementById('reward-description');
const couponCodeDisplay = document.getElementById('coupon-code-display');
const minSpendDisplay = document.getElementById('min-spend-display');
const expiryDateDisplay = document.getElementById('expiry-date-display');
const customerStatusStrip = document.getElementById('customer-status-strip');
const customerStatusText = document.getElementById('customer-status-text');
const copyCodeBtn = document.getElementById('copy-code-btn');
const whatsappShareBtn = document.getElementById('whatsapp-share-btn');

const rewardsCatalogGrid = document.getElementById('rewards-catalog-grid');
const confettiCanvas = document.getElementById('confetti-canvas');
const toastContainer = document.getElementById('toast-container');

// Admin DOM
const kpiTotal = document.getElementById('kpi-total');
const kpiUnscratched = document.getElementById('kpi-unscratched');
const kpiReady = document.getElementById('kpi-ready');
const kpiRedeemed = document.getElementById('kpi-redeemed');

const verifyCouponForm = document.getElementById('verify-coupon-form');
const verifyCodeInput = document.getElementById('verify-code-input');
const verifyResultBox = document.getElementById('verify-result-box');

const issueCardForm = document.getElementById('issue-card-form');
const issueRewardSelect = document.getElementById('issue-reward-select');
const issueExpiryInput = document.getElementById('issue-expiry-input');
const issueCustomerName = document.getElementById('issue-customer-name');
const issueCustomerPhone = document.getElementById('issue-customer-phone');
const issuedLinkBox = document.getElementById('issued-link-box');
const newlyIssuedCode = document.getElementById('newly-issued-code');
const newlyIssuedReward = document.getElementById('newly-issued-reward');
const copyInviteLinkBtn = document.getElementById('copy-invite-link-btn');
const previewIssuedCardBtn = document.getElementById('preview-issued-card-btn');
const sendInviteWaBtn = document.getElementById('send-invite-wa-btn');

const ledgerSearchInput = document.getElementById('ledger-search-input');
const filterTabBtns = document.querySelectorAll('.filter-tab');
const ledgerTbody = document.getElementById('ledger-tbody');
const ledgerEmpty = document.getElementById('ledger-empty');
const exportCsvBtn = document.getElementById('export-csv-btn');
const resetDemoBtn = document.getElementById('reset-demo-btn');

const editCardModal = document.getElementById('edit-card-modal');
const closeEditModalBtn = document.getElementById('close-edit-modal-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');
const editCardForm = document.getElementById('edit-card-form');
const editCodeHidden = document.getElementById('edit-code-hidden');
const editCodeReadonly = document.getElementById('edit-code-readonly');
const editRewardSelect = document.getElementById('edit-reward-select');
const editRewardHint = document.getElementById('edit-reward-hint');
const editExpiryInput = document.getElementById('edit-expiry-input');
const editCustomerInput = document.getElementById('edit-customer-input');

/* --------------------------------------------------------------------------
   Toast Feedback
   -------------------------------------------------------------------------- */
function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 3200);
}

/* --------------------------------------------------------------------------
   View Switching & Navigation
   -------------------------------------------------------------------------- */
function switchView(viewName, scrollTargetId = null) {
  const isAdmin = viewName === 'admin';
  customerView.hidden = isAdmin;
  adminView.hidden = !isAdmin;

  navLinks.forEach((link) => {
    const target = link.getAttribute('data-nav-view');
    const linkScroll = link.getAttribute('data-scroll-target');
    if (isAdmin) {
      link.classList.toggle('is-active', target === 'admin');
    } else {
      link.classList.toggle(
        'is-active',
        target === 'customer' && (!scrollTargetId ? !linkScroll : linkScroll === scrollTargetId)
      );
    }
  });

  mobileNavBtns.forEach((btn) => {
    const target = btn.getAttribute('data-mobile-view');
    const btnScroll = btn.getAttribute('data-scroll');
    if (isAdmin) {
      btn.classList.toggle('is-active', target === 'admin');
    } else {
      btn.classList.toggle(
        'is-active',
        target === 'customer' && (!scrollTargetId || btnScroll === scrollTargetId)
      );
    }
  });

  if (isAdmin) {
    renderAdminDashboard();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    renderCustomerCard();
    if (scrollTargetId) {
      const targetEl = document.getElementById(scrollTargetId);
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }
}

navLinks.forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    const view = link.getAttribute('data-nav-view') || 'customer';
    const scrollTarget = link.getAttribute('data-scroll-target') || null;
    switchView(view, scrollTarget);
  });
});

mobileNavBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const view = btn.getAttribute('data-mobile-view') || 'customer';
    const scrollTarget = btn.getAttribute('data-scroll') || null;
    switchView(view, scrollTarget);
  });
});

headerVerifyBtn.addEventListener('click', () => {
  switchView('admin');
  verifyCodeInput.focus();
});

backToCustomerBtn.addEventListener('click', () => {
  switchView('customer');
});

/* --------------------------------------------------------------------------
   Render Static Rewards Catalog
   -------------------------------------------------------------------------- */
function renderRewardsCatalog() {
  rewardsCatalogGrid.innerHTML = REWARD_CATALOG.map(
    (reward) => `
      <article class="reward-tier-card">
        <div>
          <span class="tier-highlight">${escapeHtml(reward.shortLabel)}</span>
          <p class="tier-desc">${escapeHtml(reward.title)}</p>
        </div>
        <div class="tier-meta">
          <span class="tabular-nums">Min. shopping: ₹${reward.minSpend}</span>
          <span aria-hidden="true"> · </span>
          <span>Offline Store Only</span>
        </div>
      </article>
    `
  ).join('');
}

/* --------------------------------------------------------------------------
   WhatsApp Message Builders
   -------------------------------------------------------------------------- */
function buildCustomerWhatsAppUrl(card) {
  const reward = getRewardById(card.rewardId);
  const message = [
    `*PARI COLLECTION — Lucky Shopping Reward*`,
    `Congratulations! My Pari Collection gift is ready!`,
    ``,
    `Reward: *${reward.title}*`,
    `Coupon Code: *${card.couponCode}*`,
    `Minimum Shopping: ₹${reward.minSpend}`,
    `Valid Until: ${formatDisplayDate(card.expiryDate)}`,
    `Redemption: *Offline Store Only*`,
    ``,
    `Visit Pari Collection boutique to shop & redeem!`,
  ].join('\n');

  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

function buildAdminInviteWhatsAppUrl(card) {
  const reward = getRewardById(card.rewardId);
  const cardUrl = buildShareableCardUrl(card.couponCode);
  const greeting = card.customerName ? `Namaste ${card.customerName},` : 'Namaste!';
  const message = [
    `${greeting}`,
    `You have received a *PARI COLLECTION Lucky Shopping Scratch Card*!`,
    ``,
    `Tap below to scratch and reveal your exclusive offline boutique reward:`,
    `${cardUrl}`,
    ``,
    `Coupon Valid Until: ${formatDisplayDate(card.expiryDate)}`,
    `Minimum Shopping: ₹${reward.minSpend} (Offline Store Only)`,
  ].join('\n');

  const cleanPhone = (card.customerPhone || '').replace(/\D/g, '');
  if (cleanPhone.length >= 10) {
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  }
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

function buildShareableCardUrl(couponCode) {
  const url = new URL(window.location.href);
  url.searchParams.set('card', couponCode);
  url.hash = '';
  return url.toString();
}

/* --------------------------------------------------------------------------
   Confetti Animation (Lightweight HTML5 Canvas)
   -------------------------------------------------------------------------- */
function launchConfetti() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  const ctx = confettiCanvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  confettiCanvas.width = window.innerWidth * dpr;
  confettiCanvas.height = window.innerHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const colors = ['#c2185b', '#f5b700', '#ffffff', '#f48fb1', '#ffd54f'];
  const particles = Array.from({ length: 85 }, () => ({
    x: window.innerWidth * (0.2 + Math.random() * 0.6),
    y: window.innerHeight * 0.32 + (Math.random() * 40 - 20),
    vx: (Math.random() - 0.5) * 11,
    vy: -Math.random() * 11 - 3,
    size: 6 + Math.random() * 6,
    rotation: Math.random() * Math.PI * 2,
    vRot: (Math.random() - 0.5) * 0.25,
    color: colors[Math.floor(Math.random() * colors.length)],
    alpha: 1,
  }));

  let frameCount = 0;
  function step() {
    frameCount += 1;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    let alive = 0;
    for (const p of particles) {
      p.vy += 0.32;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.vRot;
      if (frameCount > 65) {
        p.alpha = Math.max(0, p.alpha - 0.025);
      }

      if (p.alpha > 0 && p.y < window.innerHeight + 30) {
        alive += 1;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
        ctx.restore();
      }
    }

    if (alive > 0 && frameCount < 150) {
      requestAnimationFrame(step);
    } else {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  requestAnimationFrame(step);
}

/* --------------------------------------------------------------------------
   HTML5 Canvas Realistic Silver Metallic Scratch Coating
   -------------------------------------------------------------------------- */
let isScratching = false;
let lastPoint = null;
let moveCounter = 0;

function drawSilverMetallicFoil() {
  const rect = scratchStage.getBoundingClientRect();
  const width = Math.max(Math.round(rect.width), 280);
  const height = Math.max(Math.round(rect.height), 360);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  scratchCanvas.width = width * dpr;
  scratchCanvas.height = height * dpr;

  const ctx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'source-over';

  // 1. Brushed Silver Metallic Base Gradient
  const silverGrad = ctx.createLinearGradient(0, 0, width, height);
  silverGrad.addColorStop(0, '#c8cdd4');
  silverGrad.addColorStop(0.22, '#eef1f5');
  silverGrad.addColorStop(0.45, '#b2b8c2');
  silverGrad.addColorStop(0.68, '#f6f8fa');
  silverGrad.addColorStop(0.85, '#c1c7d0');
  silverGrad.addColorStop(1, '#dde1e7');
  ctx.fillStyle = silverGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Subtle Brushed Metal Horizontal Grain
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1;
  for (let y = 3; y < height; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // 3. Diagonal Metallic Sheen Highlight
  const sheen = ctx.createLinearGradient(width * 0.1, 0, width * 0.9, height);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(0.46, 'rgba(255, 255, 255, 0.34)');
  sheen.addColorStop(0.54, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, width, height);

  // 4. Micro Metallic Foil Specks
  for (let i = 0; i < 180; i += 1) {
    const sx = (i * 73) % width;
    const sy = (i * 41) % height;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(110,118,130,0.22)';
    ctx.fillRect(sx, sy, 1.5, 1.5);
  }

  // 5. Etched Inner Boutique Frame
  ctx.strokeStyle = 'rgba(92, 98, 108, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(14, 14, width - 28, height - 28);

  // 6. Required Scratch Card Typography on the Metallic Layer
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Brand Title
  ctx.fillStyle = '#3b242d';
  ctx.font = '700 22px "Playfair Display", Georgia, serif';
  ctx.fillText('PARI COLLECTION', width / 2, height * 0.34);

  // Subtitle
  ctx.fillStyle = '#5a434d';
  ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Lucky Shopping Scratch Card', width / 2, height * 0.44);

  // Divider line
  ctx.strokeStyle = 'rgba(194, 24, 91, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 44, height * 0.51);
  ctx.lineTo(width / 2 + 44, height * 0.51);
  ctx.stroke();

  // Main Prompt
  ctx.fillStyle = '#8e1042';
  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Scratch Here & Win a Shopping Reward!', width / 2, height * 0.60);

  // Touch/mouse hint
  ctx.fillStyle = '#545b66';
  ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Use your finger or mouse to rub off the silver foil', width / 2, height * 0.69);
}

function getCanvasPoint(event) {
  const rect = scratchCanvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
  };
}

function eraseAtPoint(x, y) {
  const ctx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'destination-out';

  const radius = 23;
  if (lastPoint) {
    const dx = x - lastPoint.x;
    const dy = y - lastPoint.y;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(dist / 6));
    for (let i = 0; i <= steps; i += 1) {
      const ix = lastPoint.x + (dx * i) / steps;
      const iy = lastPoint.y + (dy * i) / steps;
      ctx.beginPath();
      ctx.arc(ix, iy, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  lastPoint = { x, y };
}

function computeScratchedPercentage() {
  const ctx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return 0;

  const { width, height } = scratchCanvas;
  if (width === 0 || height === 0) return 0;

  const imageData = ctx.getImageData(0, 0, width, height).data;
  let cleared = 0;
  let sampled = 0;
  const stride = 16; // fast sampling every 16 pixels

  for (let i = 3; i < imageData.length; i += 4 * stride) {
    sampled += 1;
    if (imageData[i] < 128) {
      cleared += 1;
    }
  }

  if (sampled === 0) return 0;
  return Math.round((cleared / sampled) * 100);
}

function updateScratchProgressUI(percent) {
  const clamped = Math.min(100, Math.max(0, percent));
  scratchPercentEl.textContent = `${clamped}%`;
  scratchProgressBar.style.width = `${clamped}%`;
}

function completeReveal(card, triggerCelebration = true) {
  if (!card.scratched) {
    card.scratched = true;
    card.scratchedAt = new Date().toISOString();
    saveCards(cards);
  }

  scratchCanvas.classList.add('is-revealed');
  updateScratchProgressUI(100);
  scratchInstructionEl.textContent = 'Reward unlocked';
  accessibleRevealBtn.hidden = true;

  giftBoxVisual.classList.add('is-opened');
  giftBoxCaption.textContent = 'Reward unwrapped! Show this code at our store.';

  if (triggerCelebration) {
    launchConfetti();
    showToast('Congratulations! Your Pari Collection Gift is Ready!');
  }
}

scratchCanvas.addEventListener('pointerdown', (event) => {
  const card = getActiveCard();
  if (!card || card.scratched) return;

  isScratching = true;
  lastPoint = null;
  scratchCanvas.setPointerCapture(event.pointerId);
  const pt = getCanvasPoint(event);
  eraseAtPoint(pt.x, pt.y);
});

scratchCanvas.addEventListener('pointermove', (event) => {
  if (!isScratching) return;
  const card = getActiveCard();
  if (!card || card.scratched) return;

  const pt = getCanvasPoint(event);
  eraseAtPoint(pt.x, pt.y);

  moveCounter += 1;
  if (moveCounter % 5 === 0) {
    const pct = computeScratchedPercentage();
    updateScratchProgressUI(pct);
    if (pct >= SCRATCH_THRESHOLD_PERCENT) {
      isScratching = false;
      lastPoint = null;
      completeReveal(card, true);
    }
  }
});

function handlePointerFinish() {
  if (!isScratching) return;
  isScratching = false;
  lastPoint = null;

  const card = getActiveCard();
  if (!card || card.scratched) return;

  const pct = computeScratchedPercentage();
  updateScratchProgressUI(pct);
  if (pct >= SCRATCH_THRESHOLD_PERCENT) {
    completeReveal(card, true);
  }
}

scratchCanvas.addEventListener('pointerup', handlePointerFinish);
scratchCanvas.addEventListener('pointercancel', handlePointerFinish);

accessibleRevealBtn.addEventListener('click', () => {
  const card = getActiveCard();
  if (!card || card.scratched) return;
  completeReveal(card, true);
});

/* --------------------------------------------------------------------------
   Render Active Customer Scratch Card
   -------------------------------------------------------------------------- */
function getActiveCard() {
  return cards.find((c) => c.couponCode === activeCardCode) || cards[0];
}

function renderCustomerCard() {
  const card = getActiveCard();
  if (!card) return;

  const reward = getRewardById(card.rewardId);
  const status = getCardStatus(card);

  // Meta Line
  metaRecipient.textContent = card.customerName ? `For ${card.customerName}` : 'Boutique Guest Card';
  metaIssuedDate.textContent = `Issued ${formatDisplayDate(card.issuedAt)}`;

  // Reward Underlay Details
  congratsHeading.textContent = 'Congratulations! Your Pari Collection Gift is Ready!';
  rewardHighlight.textContent = reward.shortLabel;
  rewardDescription.textContent = reward.title;
  couponCodeDisplay.textContent = card.couponCode;
  minSpendDisplay.textContent = `₹${reward.minSpend}`;
  expiryDateDisplay.textContent = formatDisplayDate(card.expiryDate);

  // Status Strip
  customerStatusStrip.classList.remove('is-redeemed', 'is-expired');
  if (status === 'redeemed') {
    customerStatusStrip.classList.add('is-redeemed');
    customerStatusText.textContent = `Redeemed on ${formatDateTime(card.redeemedAt)}`;
  } else if (status === 'expired') {
    customerStatusStrip.classList.add('is-expired');
    customerStatusText.textContent = 'Coupon Expired';
  } else {
    customerStatusText.textContent = 'Ready to Redeem at Store Counter';
  }

  // WhatsApp Share URL
  whatsappShareBtn.href = buildCustomerWhatsAppUrl(card);

  // Scratch Coating State
  if (card.scratched) {
    scratchCanvas.classList.add('is-revealed');
    updateScratchProgressUI(100);
    scratchInstructionEl.textContent = 'Reward unlocked';
    accessibleRevealBtn.hidden = true;
    giftBoxVisual.classList.add('is-opened');
    giftBoxCaption.textContent = 'Reward unwrapped! Show this code at our store.';
  } else {
    scratchCanvas.classList.remove('is-revealed');
    updateScratchProgressUI(0);
    scratchInstructionEl.textContent = 'Scratch at least 40% to unlock';
    accessibleRevealBtn.hidden = false;
    giftBoxVisual.classList.remove('is-opened');
    giftBoxCaption.textContent = 'Pre-assigned boutique reward sealed inside';
    // Redraw silver metallic foil cleanly after layout settles
    requestAnimationFrame(() => drawSilverMetallicFoil());
  }
}

copyCodeBtn.addEventListener('click', async () => {
  const card = getActiveCard();
  if (!card) return;
  try {
    await navigator.clipboard.writeText(card.couponCode);
    showToast(`Copied coupon code ${card.couponCode}`);
  } catch {
    showToast(`Coupon Code: ${card.couponCode}`);
  }
});

/* --------------------------------------------------------------------------
   Admin & Store Management Functions
   -------------------------------------------------------------------------- */
function populateRewardSelects() {
  const optionsHtml = REWARD_CATALOG.map(
    (r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.title)}</option>`
  ).join('');
  issueRewardSelect.innerHTML = optionsHtml;
  editRewardSelect.innerHTML = optionsHtml;
  issueExpiryInput.value = todayISO(14);
}

function renderAdminKPIs() {
  const total = cards.length;
  const unscratched = cards.filter((c) => getCardStatus(c) === 'unscratched').length;
  const ready = cards.filter((c) => getCardStatus(c) === 'ready').length;
  const redeemed = cards.filter((c) => getCardStatus(c) === 'redeemed').length;

  kpiTotal.textContent = String(total);
  kpiUnscratched.textContent = String(unscratched);
  kpiReady.textContent = String(ready);
  kpiRedeemed.textContent = String(redeemed);
}

function renderVerifyResult(codeQuery) {
  const normalized = codeQuery.trim().toUpperCase();
  lastVerifiedCode = normalized;
  const card = cards.find((c) => c.couponCode.toUpperCase() === normalized);

  verifyResultBox.hidden = false;
  verifyResultBox.classList.remove('is-valid', 'is-redeemed', 'is-invalid', 'is-warning');

  if (!card) {
    verifyResultBox.classList.add('is-invalid');
    verifyResultBox.innerHTML = `
      <p class="verify-status-title">Coupon Not Found</p>
      <p class="panel-desc" style="margin-bottom:0;">No issued card matches <strong>${escapeHtml(normalized)}</strong> in this store ledger.</p>
    `;
    return;
  }

  const reward = getRewardById(card.rewardId);
  const status = getCardStatus(card);

  const detailsMarkup = `
    <div class="verify-details">
      <div><span class="ticket-label">Coupon Code</span><strong class="tabular-nums">${escapeHtml(card.couponCode)}</strong></div>
      <div><span class="ticket-label">Customer</span><strong>${escapeHtml(card.customerName || 'Guest')}</strong></div>
      <div><span class="ticket-label">Assigned Reward</span><strong>${escapeHtml(reward.title)}</strong></div>
      <div><span class="ticket-label">Min. Shopping</span><strong class="tabular-nums">₹${reward.minSpend}</strong></div>
      <div><span class="ticket-label">Valid Until</span><strong class="tabular-nums">${escapeHtml(formatDisplayDate(card.expiryDate))}</strong></div>
      <div><span class="ticket-label">Card Scratched</span><strong>${card.scratched ? 'Yes' : 'Not Yet'}</strong></div>
    </div>
  `;

  if (status === 'redeemed') {
    verifyResultBox.classList.add('is-redeemed');
    verifyResultBox.innerHTML = `
      <p class="verify-status-title">Already Redeemed — Duplicate Blocked</p>
      ${detailsMarkup}
      <p class="panel-desc" style="margin-bottom:0;">
        Redeemed on <strong>${escapeHtml(formatDateTime(card.redeemedAt))}</strong>
        ${card.redeemedBy ? ` by ${escapeHtml(card.redeemedBy)}` : ''}
        ${card.billAmount ? ` · Bill ₹${escapeHtml(card.billAmount)}` : ''}.
      </p>
    `;
    return;
  }

  if (status === 'expired') {
    verifyResultBox.classList.add('is-warning');
    verifyResultBox.innerHTML = `
      <p class="verify-status-title">Coupon Expired</p>
      ${detailsMarkup}
      <p class="panel-desc" style="margin-bottom:0;">
        This coupon expired on ${escapeHtml(formatDisplayDate(card.expiryDate))}. Update expiry date in the ledger if extending as a courtesy.
      </p>
    `;
    return;
  }

  // Valid (either ready or unscratched at counter)
  verifyResultBox.classList.add('is-valid');
  verifyResultBox.innerHTML = `
    <p class="verify-status-title">Valid Offline Store Coupon (${status === 'ready' ? 'Revealed & Ready' : 'Issued — Unscratched'})</p>
    ${detailsMarkup}
    <form id="confirm-redeem-form" class="verify-redeem-form">
      <div class="field-group">
        <label for="redeem-staff-input" class="field-label">Staff Name</label>
        <input type="text" id="redeem-staff-input" class="text-input" placeholder="e.g. Aarti" required />
      </div>
      <div class="field-group">
        <label for="redeem-bill-input" class="field-label">Bill Amount (₹, Min ₹${reward.minSpend})</label>
        <input type="number" id="redeem-bill-input" class="text-input tabular-nums" min="${reward.minSpend}" value="${reward.minSpend}" required />
      </div>
      <button type="submit" class="btn btn-primary">Verify &amp; Mark Redeemed</button>
    </form>
  `;

  const confirmRedeemForm = document.getElementById('confirm-redeem-form');
  confirmRedeemForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const staffName = document.getElementById('redeem-staff-input').value.trim();
    const billValue = Number(document.getElementById('redeem-bill-input').value);

    // Re-check atomic state before redeeming
    if (card.redeemed) {
      showToast('This coupon has already been redeemed.');
      renderVerifyResult(card.couponCode);
      return;
    }

    if (billValue < reward.minSpend) {
      showToast(`Minimum shopping amount for this coupon is ₹${reward.minSpend}.`);
      return;
    }

    card.scratched = true;
    card.scratchedAt = card.scratchedAt || new Date().toISOString();
    card.redeemed = true;
    card.redeemedAt = new Date().toISOString();
    card.redeemedBy = staffName || 'Store Staff';
    card.billAmount = billValue;

    saveCards(cards);
    showToast(`Coupon ${card.couponCode} redeemed successfully.`);
    renderAdminDashboard();
    renderVerifyResult(card.couponCode);
    if (card.couponCode === activeCardCode) {
      renderCustomerCard();
    }
  });
}

verifyCouponForm.addEventListener('submit', (event) => {
  event.preventDefault();
  renderVerifyResult(verifyCodeInput.value);
});

issueCardForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const rewardId = issueRewardSelect.value;
  const expiryDate = issueExpiryInput.value || todayISO(14);
  const customerName = issueCustomerName.value.trim();
  const customerPhone = issueCustomerPhone.value.trim();

  const newCard = {
    couponCode: generateUniqueCouponCode(cards),
    rewardId,
    customerName: customerName || 'WhatsApp Guest',
    customerPhone,
    issuedAt: todayISO(0),
    expiryDate,
    scratched: false,
    scratchedAt: null,
    redeemed: false,
    redeemedAt: null,
    redeemedBy: null,
    billAmount: null,
  };

  cards.unshift(newCard);
  saveCards(cards);
  lastIssuedInviteCode = newCard.couponCode;

  const reward = getRewardById(newCard.rewardId);
  newlyIssuedCode.textContent = newCard.couponCode;
  newlyIssuedReward.textContent = reward.title;
  sendInviteWaBtn.href = buildAdminInviteWhatsAppUrl(newCard);
  issuedLinkBox.hidden = false;

  issueCustomerName.value = '';
  issueCustomerPhone.value = '';
  showToast(`Issued pre-assigned card ${newCard.couponCode}`);
  renderAdminDashboard();
});

copyInviteLinkBtn.addEventListener('click', async () => {
  if (!lastIssuedInviteCode) return;
  const link = buildShareableCardUrl(lastIssuedInviteCode);
  try {
    await navigator.clipboard.writeText(link);
    showToast('Shareable scratch card link copied.');
  } catch {
    showToast(link);
  }
});

previewIssuedCardBtn.addEventListener('click', () => {
  if (!lastIssuedInviteCode) return;
  openCardInCustomerView(lastIssuedInviteCode);
});

function openCardInCustomerView(couponCode) {
  activeCardCode = couponCode;
  localStorage.setItem(ACTIVE_CARD_KEY, couponCode);
  const nextUrl = new URL(window.location.href);
  nextUrl.searchParams.set('card', couponCode);
  window.history.replaceState({}, '', nextUrl.toString());
  switchView('customer', 'scratch-section');
}

/* --------------------------------------------------------------------------
   Ledger Table Rendering, Filtering & Editing
   -------------------------------------------------------------------------- */
function renderLedgerTable() {
  const query = currentSearch.trim().toLowerCase();

  const filtered = cards.filter((card) => {
    const status = getCardStatus(card);
    if (currentFilter !== 'all' && status !== currentFilter) {
      return false;
    }
    if (!query) return true;
    const reward = getRewardById(card.rewardId);
    return (
      card.couponCode.toLowerCase().includes(query) ||
      (card.customerName || '').toLowerCase().includes(query) ||
      reward.title.toLowerCase().includes(query)
    );
  });

  if (filtered.length === 0) {
    ledgerTbody.innerHTML = '';
    ledgerEmpty.hidden = false;
    return;
  }

  ledgerEmpty.hidden = true;
  ledgerTbody.innerHTML = filtered
    .map((card) => {
      const reward = getRewardById(card.rewardId);
      const status = getCardStatus(card);
      const statusMap = {
        unscratched: { label: 'Unscratched', cls: 'status-unscratched' },
        ready: { label: 'Ready', cls: 'status-ready' },
        redeemed: { label: 'Redeemed', cls: 'status-redeemed' },
        expired: { label: 'Expired', cls: 'status-expired' },
      };
      const statusMeta = statusMap[status];

      const redemptionText = card.redeemed
        ? `${escapeHtml(formatDateTime(card.redeemedAt))}${card.redeemedBy ? ` · ${escapeHtml(card.redeemedBy)}` : ''}`
        : '—';

      return `
        <tr>
          <td class="code-cell tabular-nums">${escapeHtml(card.couponCode)}</td>
          <td>${escapeHtml(card.customerName || 'Guest')}</td>
          <td>${escapeHtml(reward.shortLabel)}</td>
          <td class="tabular-nums">₹${reward.minSpend}</td>
          <td class="tabular-nums">${escapeHtml(formatDisplayDate(card.expiryDate))}</td>
          <td><span class="status-label ${statusMeta.cls}">${statusMeta.label}</span></td>
          <td>${redemptionText}</td>
          <td>
            <div class="row-actions">
              <button type="button" class="table-btn table-btn-primary" data-action="verify" data-code="${escapeHtml(card.couponCode)}">
                Verify
              </button>
              <button type="button" class="table-btn" data-action="edit" data-code="${escapeHtml(card.couponCode)}">
                Edit
              </button>
              <button type="button" class="table-btn" data-action="open" data-code="${escapeHtml(card.couponCode)}">
                Open Card
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

ledgerTbody.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-action]');
  if (!btn) return;
  const action = btn.getAttribute('data-action');
  const code = btn.getAttribute('data-code');
  if (!code) return;

  if (action === 'verify') {
    verifyCodeInput.value = code;
    renderVerifyResult(code);
    verifyCouponForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } else if (action === 'open') {
    openCardInCustomerView(code);
  } else if (action === 'edit') {
    openEditModal(code);
  }
});

filterTabBtns.forEach((tab) => {
  tab.addEventListener('click', () => {
    currentFilter = tab.getAttribute('data-filter') || 'all';
    filterTabBtns.forEach((t) => {
      const active = t === tab;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    renderLedgerTable();
  });
});

ledgerSearchInput.addEventListener('input', (event) => {
  currentSearch = event.target.value;
  renderLedgerTable();
});

/* Edit Modal */
function openEditModal(couponCode) {
  const card = cards.find((c) => c.couponCode === couponCode);
  if (!card) return;

  editCodeHidden.value = card.couponCode;
  editCodeReadonly.textContent = card.couponCode;
  editRewardSelect.value = card.rewardId;
  editExpiryInput.value = card.expiryDate;
  editCustomerInput.value = card.customerName || '';

  if (card.scratched || card.redeemed) {
    editRewardSelect.disabled = true;
    editRewardHint.textContent = 'Reward locked because this card has already been scratched or redeemed.';
  } else {
    editRewardSelect.disabled = false;
    editRewardHint.textContent = 'Only unscratched cards allow changing the pre-assigned reward.';
  }

  editCardModal.hidden = false;
}

function closeEditModal() {
  editCardModal.hidden = true;
}

closeEditModalBtn.addEventListener('click', closeEditModal);
cancelEditBtn.addEventListener('click', closeEditModal);
editCardModal.addEventListener('click', (event) => {
  if (event.target === editCardModal) closeEditModal();
});

editCardForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const code = editCodeHidden.value;
  const card = cards.find((c) => c.couponCode === code);
  if (!card) return;

  if (!card.scratched && !card.redeemed) {
    card.rewardId = editRewardSelect.value;
  }
  card.expiryDate = editExpiryInput.value || card.expiryDate;
  card.customerName = editCustomerInput.value.trim() || 'Guest';

  saveCards(cards);
  closeEditModal();
  showToast(`Updated record ${card.couponCode}`);
  renderAdminDashboard();
  if (lastVerifiedCode === card.couponCode) {
    renderVerifyResult(card.couponCode);
  }
  if (activeCardCode === card.couponCode) {
    renderCustomerCard();
  }
});

/* CSV Export & Demo Reset */
exportCsvBtn.addEventListener('click', () => {
  const headers = [
    'Coupon Code',
    'Customer Name',
    'Reward',
    'Min Spend (INR)',
    'Issued Date',
    'Expiry Date',
    'Scratched',
    'Status',
    'Redeemed At',
    'Redeemed By',
    'Bill Amount (INR)',
  ];

  const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const rows = cards.map((card) => {
    const reward = getRewardById(card.rewardId);
    return [
      card.couponCode,
      card.customerName || 'Guest',
      reward.title,
      reward.minSpend,
      card.issuedAt,
      card.expiryDate,
      card.scratched ? 'Yes' : 'No',
      getCardStatus(card),
      card.redeemedAt || '',
      card.redeemedBy || '',
      card.billAmount ?? '',
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csvContent = [headers.map(escapeCsv).join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `pari-collection-coupons-${todayISO(0)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast('Exported coupon ledger CSV.');
});

resetDemoBtn.addEventListener('click', () => {
  cards = createSeedCards();
  saveCards(cards);
  activeCardCode = cards[0].couponCode;
  localStorage.setItem(ACTIVE_CARD_KEY, activeCardCode);
  const cleanUrl = new URL(window.location.href);
  cleanUrl.searchParams.delete('card');
  window.history.replaceState({}, '', cleanUrl.toString());

  verifyResultBox.hidden = true;
  issuedLinkBox.hidden = true;
  renderAdminDashboard();
  renderCustomerCard();
  showToast('Demo coupon records reset.');
});

function renderAdminDashboard() {
  renderAdminKPIs();
  renderLedgerTable();
}

/* --------------------------------------------------------------------------
   Responsive Canvas Resize Guard (only redraws if unscratched)
   -------------------------------------------------------------------------- */
let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const card = getActiveCard();
    if (!customerView.hidden && card && !card.scratched) {
      drawSilverMetallicFoil();
    }
  }, 180);
});

/* --------------------------------------------------------------------------
   Initial Boot
   -------------------------------------------------------------------------- */
populateRewardSelects();
renderRewardsCatalog();
renderCustomerCard();

if (initialResolved.missingQueryCode) {
  showToast(
    `Card ${initialResolved.missingQueryCode} not found in this browser's demo storage. Showing your active card.`
  );
}
