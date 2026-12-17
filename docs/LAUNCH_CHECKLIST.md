# Bingo Royale — Production & Google Play Launch Checklist

This checklist covers every technical and manual step required to launch Bingo Royale cleanly on the Web (Google Search) and Google Play Store.

---

## 1. Domain & Hosting Setup
- [ ] Purchase custom domain (e.g., `bingoroyale.com` or `bingoroyale.in`).
- [ ] Point Frontend (Vercel) and/or Backend WebSocket server (Render/Railway/Fly.io) to your domain over HTTPS.
- [ ] Replace `REPLACE_WITH_YOUR_DOMAIN.com` placeholders in:
  - `.env` / hosting environment variables
  - `android/app/src/main/AndroidManifest.xml` (`android:host`)
  - `public/privacy.html` & `src/pages/PrivacyPage.tsx` (contact email)

---

## 2. Production Environment Variables
### Backend (`server/`)
- `NODE_ENV=production`
- `CLIENT_URL=https://yourdomain.com,https://www.yourdomain.com` *(wildcard `*` is blocked in production)*
- `PORT=3000` (or platform-injected `PORT`)
- Optional `REDIS_URL` if running multiple server instances

### Frontend (`vite build`)
- `VITE_SERVER_URL=https://api.yourdomain.com` *(or Render backend URL)*
- `VITE_SITE_URL=https://yourdomain.com` *(populates canonical URLs, `sitemap.xml`, `robots.txt`, `llms.txt`, and Open Graph cards)*
- Optional `VITE_ANALYTICS_SCRIPT_URL` + `VITE_ANALYTICS_WEBSITE_ID` (Umami) or `VITE_CF_BEACON_TOKEN` (Cloudflare Web Analytics) — automatically disabled in Local/Hotspot mode.
- Optional `VITE_SENTRY_DSN` — disabled if empty; fails silently offline.

---

## 3. Uptime Monitoring (Prevent Cold Starts)
- [ ] Create a free **UptimeRobot** (or Better Stack) HTTP(s) monitor.
- [ ] Target URL: `https://your-backend-domain.com/health`
- [ ] Expected response: HTTP `200` with `{"status":"ok"}`.
- [ ] Interval: every 5–10 minutes (prevents free-tier Render services from sleeping).

---

## 4. Google Search Console & SEO Verification
- [ ] Verify domain ownership in **Google Search Console**.
- [ ] Submit sitemap: `https://yourdomain.com/sitemap.xml`.
- [ ] Verify crawler endpoints return HTTP `200`:
  - `/robots.txt`
  - `/sitemap.xml`
  - `/llms.txt` & `/llms-full.txt`
  - `/how-to-play.html`
  - `/privacy` and `/privacy.html`
- [ ] Request indexing for `/` and `/how-to-play.html`.
- [ ] Test social previews (`og-image.png`) on WhatsApp / Facebook Sharing Debugger / X Card Validator.

---

## 5. Android Release Keystore, SHA-256 & Deep Links
- [ ] Ensure **JDK 17+** (`JAVA_HOME`) and **Android SDK** are installed on your build machine. *(Note: Never commit `.jks` / `.keystore` / `keystore.properties` to Git!)*
- [ ] Generate release keystore outside the repo:
  ```bash
  keytool -genkey -v -keystore ~/bingo-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias bingo_key
  ```
- [ ] Extract SHA-256 fingerprint for Android App Links:
  ```bash
  keytool -list -v -keystore ~/bingo-release.jks -alias bingo_key
  ```
- [ ] Paste the release SHA-256 fingerprint into `public/.well-known/assetlinks.json` (replacing `REPLACE_WITH_RELEASE_SHA256`) and verify `https://yourdomain.com/.well-known/assetlinks.json` loads in browser.
- [ ] Build signed App Bundle (`.aab`) using env vars or `android/gradle.properties` (never committed):
  ```bash
  npm run build
  npx cap sync android
  cd android
  ./gradlew bundleRelease
  ```
  Output: `android/app/build/outputs/bundle/release/app-release.aab`

---

## 6. Google Play Console Submission Requirements
- [ ] **Privacy Policy URL:** `https://yourdomain.com/privacy` (or `/privacy.html`).
- [ ] **Data Safety Form:** Declare ephemeral room activity / local-only device storage; optional privacy-friendly web analytics (never enabled in offline/local mode). No PII (email/phone/location) collected.
- [ ] **Content Rating (IARC):** Board Game / Casual (`Real-money gambling: NO`, `Simulated gambling: NO`).
- [ ] **Target Audience:** Select `13+` / `16+` / `18+` (avoids Families policy complications unless explicitly targeting kids).
- [ ] **Foreground Service Declaration:** `Special Use` — *"Maintains the local peer-to-peer Wi-Fi multiplayer game server while hosting an offline Bingo match."*
- [ ] **Store Graphics:**
  - App Icon: `512x512` PNG (`android/app/src/main/playstore-icon-512.png`)
  - Feature Graphic: **1024 × 500** PNG/JPG
  - Phone Screenshots: **4 to 8** high-resolution screenshots showing Mode Selection, Lobby, 5x5 Gameplay, and Victory screen.
- [ ] **Closed Testing (New Personal Play Console Accounts):**
  - If your Google Play Developer account is a new personal account (created after Nov 2023), recruit **at least 12 opted-in testers** for **14 continuous days** of Closed Testing before applying for Production access.
