# PARI COLLECTION — Digital Scratch Card & Offline Store Coupon App

A mobile-first, lightweight interactive Digital Scratch Card web app built with **pure HTML5, CSS3, and Vanilla JavaScript** for **Pari Collection** (women's fashion boutique) to support WhatsApp marketing and offline store customer acquisition.

---

## Key Features

- **HTML5 Canvas Metallic Scratch Card**: Realistic brushed-silver foil coating supporting both mobile touch (`PointerEvents` with `touch-action: none`) and desktop mouse scratching. Reveals the pre-assigned reward once **at least 40%** of the card is scratched.
- **Pre-Assigned Reward System**: Rewards are assigned before a card is issued (stored per coupon code), rather than randomly regenerated on page reload.
  - `₹50 OFF on shopping above ₹499`
  - `₹100 OFF on shopping above ₹999`
  - `₹150 OFF on shopping above ₹1499`
  - `Special Gift on shopping above ₹999`
  - `Next Shopping Discount Coupon`
- **Unique Coupons & Offline Store Enforcement**: Generates unique `PARI-XXXXXX` codes with expiry dates, minimum shopping amounts, and clear `Offline Store Only` labeling.
- **WhatsApp Marketing Integration**: Prefilled `wa.me` share links containing the reward details, minimum spend, coupon code, and expiry date, plus direct WhatsApp invite links from the Admin portal.
- **Store Admin & Counter Verification**: Issue new pre-assigned cards, edit unscratched card rewards/expiry dates, verify coupon codes at the billing counter, block duplicate redemptions, and export CSV reports.

---

## Project Structure

- `index.html` — Semantic HTML5 application shell (Customer Scratch Card view + Store Admin view)
- `src/styles.css` — Pure CSS3 boutique styling (pink, marigold yellow, and white palette, animated gift box, responsive layout)
- `src/app.js` — Vanilla ES6+ JavaScript (HTML5 Canvas scratch engine, confetti burst, `localStorage` demo ledger, WhatsApp message builder, CSV export)
- `netlify.toml` — Free Netlify static hosting configuration

---

## Free Netlify Deployment Instructions

### Method 1: Netlify Drop (Fastest — No Git Required)
1. Install dependencies and build the static bundle locally:
   ```bash
   npm install
   npm run build
   ```
2. Open [Netlify Drop](https://app.netlify.com/drop) in your browser (free Netlify account).
3. Drag and drop the generated `dist/` folder into the upload area.
4. Your site will be live on a free `https://<your-site>.netlify.app` URL within seconds.

### Method 2: Git-Connected Netlify Deploy (Recommended for Updates)
1. Push this project folder to a GitHub, GitLab, or Bitbucket repository.
2. Log in to [Netlify](https://app.netlify.com/) and click **Add new site → Import an existing project**.
3. Select your repository. Netlify will automatically read `netlify.toml`:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
4. Click **Deploy site**.

---

## Demo Mode vs. Production Security Notice

- **Current Demo Implementation (`localStorage`)**: All issued cards, scratch states, and redemption records are stored in the browser's `localStorage` (`pari_collection_cards_v1`). This allows instant, zero-cost static hosting and interactive demonstrations without a backend or database.
- **Production Security Limitation**: Client-side JavaScript alone **cannot** securely prevent coupon manipulation, DevTools storage edits, or duplicate redemption across separate customer phones and store billing devices.
- **Production Upgrade Path**: Before running a live multi-device store campaign, replace `localStorage` reads/writes in `src/app.js` with authenticated API calls to a server-side database (e.g., Netlify Functions + PostgreSQL/Supabase or Firestore) that validates staff permissions, looks up pre-issued codes server-side, and enforces atomic single-use redemption locks.
