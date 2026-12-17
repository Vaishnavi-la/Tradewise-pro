# TradeWise Pro — Complete Cloud Upload & App Store Deployment Guide

Follow these 5 steps in order to upload TradeWise Pro to the cloud (live HTTPS web app + API) and then publish to **Google Play Store** and **Apple App Store**.

---

## Step 1: Push Your Project to GitHub (5 Minutes)

1. Go to [https://github.com/new](https://github.com/new) and create a **Private** repository named `tradewise-pro` (do **not** add a README or `.gitignore` — they already exist in your folder).
2. Run these commands in PowerShell:

```powershell
cd "C:\Users\HP\.gemini\antigravity\scratch\tradewise-pro"
git branch -M main
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/tradewise-pro.git
git push -u origin main
```

---

## Step 2: Create Your Cloud Database on MongoDB Atlas (Free Tier Available)

1. Sign up at [https://www.mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas) and create a cluster (select a region close to your users, e.g., **Mumbai `ap-south-1`** for India).
2. Create a database user (save the username & password).
3. Under **Network Access**, allow access from Render (or `0.0.0.0/0` with strong username/password).
4. Click **Connect → Drivers** and copy your connection string, e.g.:
   `mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/tradewise_pro?retryWrites=true&w=majority`

---

## Step 3: Deploy Backend + Java Calculation Engine to Render (One-Click Blueprint)

This repository already contains a ready-made **`render.yaml`** Blueprint that deploys **both** your private Java Spring Boot Calculation Engine and your public HTTPS Express API together:

1. Sign up at [https://dashboard.render.com](https://dashboard.render.com) and connect your GitHub account.
2. Click **New + → Blueprint** and select your `tradewise-pro` repository.
3. Render automatically reads `render.yaml` and prompts you for 3 environment values:
   - `MONGODB_URI` → paste your MongoDB Atlas connection string from Step 2
   - `CORS_ORIGIN` → your Vercel web URL (you can set `https://tradewise-pro.vercel.app` now and update it after Step 4)
   - `MARKET_DATA_API_KEY` → your commercial market-data key (or leave blank and add it later inside **Settings → Market Data Provider**)
4. Click **Apply** — Render builds both Docker services and gives you a live HTTPS API URL like:
   `https://tradewise-backend.onrender.com`
5. Verify it works by opening:
   `https://tradewise-backend.onrender.com/api/health`

*(Alternative: You can also deploy everything on one VPS like DigitalOcean / AWS EC2 using `docker compose -f docker-compose.prod.yml up -d --build`.)*

---

## Step 4: Deploy Web Frontend to Vercel (Free HTTPS Website + Store Legal URLs)

1. Sign up at [https://vercel.com](https://vercel.com) and click **Add New → Project**.
2. Import your `tradewise-pro` GitHub repository.
3. Configure:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Environment Variable:**
     - Name: `VITE_API_BASE_URL`
     - Value: `https://tradewise-backend.onrender.com/api` *(use your exact Render URL from Step 3)*
4. Click **Deploy**. Vercel gives you a live HTTPS site such as `https://tradewise-pro.vercel.app` (or connect your custom domain like `https://tradewisepro.app`).
5. Go back to **Render → `tradewise-backend` → Environment** and set `CORS_ORIGIN` to your exact Vercel URL (`https://tradewise-pro.vercel.app`).

Your required App Store / Play Store public URLs are now live:
- Privacy Policy: `https://yourdomain.com/privacy`
- Terms & Risk Disclosures: `https://yourdomain.com/terms`
- Help & Support: `https://yourdomain.com/support`

---

## Step 5: Package & Upload to Google Play Store & Apple App Store

1. Create `frontend/.env.production` with your live Render HTTPS API URL:
   ```env
   VITE_API_BASE_URL=https://tradewise-backend.onrender.com/api
   ```
2. Build & generate native mobile projects:
   ```powershell
   cd "C:\Users\HP\.gemini\antigravity\scratch\tradewise-pro\frontend"
   npm run mobile:init
   npm run build
   npm run mobile:add:android
   npm run mobile:open:android
   ```
3. **Google Play Store:** In Android Studio, click **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)**, then upload the `.aab` in **Google Play Console** (\$25 one-time fee).
4. **Apple App Store:** On a Mac with Xcode (or cloud macOS CI such as **Codemagic**), run `npm run mobile:add:ios` → `npm run mobile:sync` → Archive in Xcode → upload to **App Store Connect** (\$99/year).

See `frontend/MOBILE_STORE_RELEASE.md` for full store review checklist & monetization options (Paid App vs RevenueCat Subscriptions).
