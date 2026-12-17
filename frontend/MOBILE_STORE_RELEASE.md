# TradeWise Pro — Commercial Launch Guide (Google Play Store & Apple App Store)

TradeWise Pro includes built-in store-compliance and client-reliability foundations:
- **Capacitor Native Shell Config** (`capacitor.config.json`) + **PWA Manifest** (`public/manifest.json`)
- **Native-Style Mobile Bottom Tab Bar** (`< 768px`) with iOS/Android safe-area insets (`env(safe-area-inset-*)`)
- **Mandatory In-App Account Deletion** (`DELETE /api/auth/account` + Settings → Account & Privacy → Delete Account) — required by **Apple Guideline 5.1.1(v)** and **Google Play Data Deletion Policy**
- **Personal Data Export** (`GET /api/auth/export`) & **Password Change** (`PATCH /api/auth/password`)
- **Public Legal & Support Pages** built in: `/privacy`, `/terms`, `/support`
- **Client Reliability:** React `ErrorBoundary` crash recovery screen, live `OfflineBanner`, automatic expired-JWT handling, and native mobile CORS (`capacitor://localhost`, `https://localhost`) enabled on the Express backend.

---

## 1. Choose How You Will Sell & Monetize

### Option A: Paid App (Simplest & Fastest to Launch)
- Set a one-time download price in **Google Play Console** and **App Store Connect** (e.g., ₹299 / \$4.99).
- **Zero extra payment code required** — Apple and Google handle checkout, taxes/GST/VAT, refunds, and monthly payouts to your bank account.
- Enroll in the **Apple App Store Small Business Program** and **Google Play 15% tier** so you keep **85%** of revenue (instead of 70%) on your first \$1M/year.

### Option B: Free Download + Monthly/Annual Pro Subscription (Recurring Revenue)
- Both Apple and Google **require** using **Apple In-App Purchase (StoreKit)** and **Google Play Billing** for digital subscriptions unlocked inside iOS/Android apps.
- Recommended integration: **RevenueCat** (`@revenuecat/purchases-capacitor`) — one SDK handles both iOS StoreKit and Google Play Billing, receipt validation, and subscription status webhooks.
- *(Note: External checkout gateways like Razorpay/Stripe can be used for your **web** SaaS version, but do not link to external payment checkout inside iOS/Android binaries unless following store-specific regional entitlements.)*

---

## 2. Commercial Market-Data Licensing (Important!)

Before selling to paying customers:
- **Do NOT use a personal free-tier API key to serve multiple paying customers** (free keys violate vendor commercial redistribution terms and hit rate limits quickly).
- **Recommended commercial approach:**
  1. Purchase a **Commercial / Redistribution Market-Data Plan** (e.g., Twelve Data Enterprise, NSE/BSE authorised data vendor, or Financial Modeling Prep Commercial) and configure that key on your cloud backend (`MARKET_DATA_PROVIDER` + `MARKET_DATA_API_KEY`) so paying customers see live/delayed quotes immediately with zero setup.
  2. Keep the built-in **Encrypted BYOK (Settings → Market Data Provider)** option for power users who prefer their own data key.

---

## 3. Deploy Your Production HTTPS Cloud Stack

Mobile apps on iOS and Android **cannot** connect to `localhost`:
1. Host **MongoDB** on **MongoDB Atlas** (enable automated daily backups + TLS).
2. Host `java-engine/` (Docker) on a private internal network (Render / Railway / AWS ECS / DigitalOcean App Platform).
3. Host `backend/` (Docker) behind a public **HTTPS** domain such as `https://api.yourdomain.com`.
   - Set strong production secrets: `JWT_SECRET` (64+ random chars), `NODE_ENV=production`, `CORS_ORIGIN=https://yourdomain.com,https://app.yourdomain.com`.
4. Host the web frontend at `https://yourdomain.com` so your store listing URLs work publicly:
   - Privacy Policy URL: `https://yourdomain.com/privacy`
   - Support URL: `https://yourdomain.com/support`
   - Terms & Risk Disclosures URL: `https://yourdomain.com/terms`
5. Create `frontend/.env.production`:
   ```env
   VITE_API_BASE_URL=https://api.yourdomain.com/api
   ```

---

## 4. Generate Native Android & iOS Projects (Capacitor)

```powershell
cd "C:\Users\HP\.gemini\antigravity\scratch\tradewise-pro\frontend"
npm run mobile:init
npm run build
npm run mobile:add:android
```
*(Run `npm run mobile:add:ios` on macOS with Xcode installed, or use a cloud macOS CI builder such as Codemagic / Ionic Appflow / GitHub Actions `macos-latest` if you are on Windows.)*

After any future UI change, sync both platforms with:
```powershell
npm run mobile:sync
```

---

## 5. Publish to Google Play Store (Android `.aab`)

1. Register a **Google Play Developer Account** (\$25 one-time fee).
2. Open the Android project in **Android Studio**:
   ```powershell
   npm run mobile:open:android
   ```
3. Generate PNG app icons (512×512 store icon + adaptive mipmap icons) from `public/favicon.svg`.
4. In Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)** and back up your `.jks` signing keystore safely.
5. In **Google Play Console**:
   - Upload the signed `.aab`.
   - Set **Category:** Finance (or Education).
   - Add **Privacy Policy URL** (`https://yourdomain.com/privacy`) and **Account Deletion URL** (`https://yourdomain.com/support`).
   - Complete **Data Safety** (Account info: Name/Email; User content: Paper trades/Journals; Encrypted in transit; Users can request/perform deletion in-app; No third-party ad tracking).
   - Complete **Content Rating** & **Closed Testing** (for new personal developer accounts, Google Play requires 12–20 testers opted-in for 14 days before Production access).
   - Submit for Production review.

---

## 6. Publish to Apple App Store (iOS `.ipa`)

1. Enroll in the **Apple Developer Program** (\$99/year).
2. On macOS with **Xcode** (or Codemagic CI):
   ```bash
   npm run mobile:add:ios
   npm run mobile:sync
   npm run mobile:open:ios
   ```
3. Configure your **Signing Team**, **Bundle ID** (`com.tradewisepro.app`), **Version (`1.0.0`)**, and **1024×1024 App Icon** (no transparency).
4. Select **Any iOS Device (arm64)** → **Product → Archive** → **Distribute App → App Store Connect**.
5. In **App Store Connect**:
   - Upload screenshots for iPhone 6.7" and iPad (if supported).
   - Enter Privacy Policy URL (`https://yourdomain.com/privacy`) and Support URL (`https://yourdomain.com/support`).
   - Fill out **App Privacy** nutrition labels matching `/privacy`.
   - **Important for App Review Notes:** Provide a working **Demo Account** (email + password) and clearly explain that TradeWise Pro is an **educational technical-analysis and simulated paper-trading app** with zero live brokerage execution and zero guaranteed trading signals.
   - Test with **TestFlight**, then click **Submit for Review**.
