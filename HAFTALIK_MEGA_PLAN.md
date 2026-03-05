# 🦅 HOUSE MOBILE — SUPER-APP MVP MEGA REJASI (V3.1)
> **Holat:** To'liq texnik yo'l xaritasi — Blogger Ekotizimi + Monetizatsiya
> **Sana:** 5-Mart — 11-Mart 2026
> **Strategiya:** Blogger Dashboard → Post Monetizatsiya → Reel Boost → Admin Nazorat

---

## 📅 DUSHANBA (03/05) — AUTENTIFIKATSIYA VA XAVFSIZLIK ✅ YAKUNLANDI

### 1.1 SMS OTP Tizimi ✅
- [x] **DevSMS/Eskiz Integratsiyasi:** `smsOtp.ts` orqali API ulanishi
- [x] **OTP Logikasi:** 6 xonali kod, 5 daqiqa amal qilish muddati
- [x] **Resend Timer:** 60 soniyali kutish taymeri

### 1.2 OAuth Integratsiyasi ✅
- [x] **Google Sign-In:** Supabase OAuth orqali 1-click kirish
- [x] **AuthCallback Sahifasi:** Redirect'dan keyin foydalanuvchini tanish

### 1.3 UI/UX va Xavfsizlik ✅
- [x] **SMS Tab UI:** Auth sahifasida telefon kiritish paneli
- [x] **Brute-force Himoya:** 5 ta noto'g'ri urinish → 5 daqiqa blok

---

## 📅 SESHANBA (03/06) — BLOGGER DASHBOARD 🏗️

> **Maqsad:** Blogerlarga `/blogger/*` alohida, mustaqil panel — seller panelidan to'liq ajratilgan

### 2.1 Database Schema
- [ ] **`blogger_monetization_applications`** jadval: ariza (status, payment_method, payment_account, bank_name, admin_note)
- [ ] **`blogger_earnings`** jadval: daromad logi (campaign_id, views_count, amount, status: pending|paid)
- [ ] **`blogger_payout_requests`** jadval: payout so'rovlari (amount, payment_method, status, processed_by)

### 2.2 Blogger Layout & Navigation
- [ ] **`BloggerLayout.tsx`** — SellerLayout.tsx pattern bo'yicha sidebar + header
- [ ] **`BloggerSidebar.tsx`** — 5 ta nav item: Dashboard, Kontent, Analitika, Daromad, Sozlamalar
- [ ] **`BloggerHeader.tsx`** — avatar, xabarnomalar, tezkor harakatlar
- [ ] **`Sidebar.tsx`** yangilash — blogger uchun `/blogger/dashboard`, seller uchun `/seller/dashboard` alohida

### 2.3 Blogger Sahifalari (5 ta)
- [ ] **`BloggerDashboard.tsx`** — Umumiy stats: views, likes, earnings, followers, top postlar (Recharts)
- [ ] **`BloggerContent.tsx`** — Barcha postlar + reels ro'yxati, har biri uchun view/like/daromad
- [ ] **`BloggerAnalytics.tsx`** — Per-post analytics: views trend grafigi, traffic manba
- [ ] **`BloggerEarnings.tsx`** — Daromad tarixi jadval + Payout so'rovi formi (payment_method, account, amount)
- [ ] **`BloggerSettings.tsx`** — **Monetizatsiya ariza bo'limi** (ariza tashlash, holat ko'rish) + profil sozlamalari

### 2.4 State & API
- [ ] **`bloggerStore.ts`** — content, earnings, analytics, monetization holati
- [ ] **`blogger.ts`** API service — `getMyPosts()`, `getMyReels()`, `getPostAnalytics()`, `getEarnings()`, `requestPayout()`, `applyForMonetization()`
- [ ] **`App.tsx`** — `/blogger/*` routelar: `ProtectedRoute role=['blogger', 'super_admin']`

---

## 📅 CHORSHANBA (03/07) — MONETIZATSIYA BACKEND ⚙️

> **Maqsad:** Ikki tizim uchun DB + API: Post Ads (blogger daromadi) + Reel Boost (Instagram kabi)

### 3.1 Platform Sozlamalari (Admin boshqaradi)
- [ ] **`monetization_platform_settings`** jadval:
  - Post Ad: `post_ad_cpv_rate`, `post_ad_platform_fee_percent`, `post_ad_min_views`, `post_ad_is_active`
  - Reel Boost: `reel_boost_cpv_rate`, `reel_boost_platform_fee_percent`, `reel_boost_min_views`, `reel_boost_is_active`

### 3.2 Kampaniyalar va Ko'rishlar
- [ ] **`ad_campaigns`** jadval: seller_id, product_id, `campaign_type` (post_ad|reel_boost), target (age_min/max, gender, categories[]), total_views, remaining_views, cpv_rate (snapshot), base_cost, platform_fee, total_cost, status
- [ ] **`ad_views`** jadval: campaign_id, content_type (post|reel), content_id, blogger_id, viewer_id — `UNIQUE(campaign_id, viewer_id, content_id)` fraud prevention
- [ ] **DB Trigger** — har view INSERT da: `remaining_views -= 1`, `0` bo'lsa `status = 'completed'`, blogger earnings oshirish

### 3.3 Frontend API Servicelari
- [ ] **`ads.ts`** — `getPlatformSettings()`, `createPostAdCampaign()`, `createReelBoostCampaign()`, `getMyCampaigns()`, `pauseCampaign()`, `resumeCampaign()`
- [ ] **`adViews.ts`** — `getActiveAdForPost(postId)`, `trackAdView(campaignId, contentId, contentType, bloggerId?)`

---

## 📅 PAYSHANBA (03/08) — ADS UI + ADMIN PANEL 🎨

> **Maqsad:** Post'da reklama overlay + Reel Boost modal + Seller ads panel + Admin monetizatsiya markazi

### 4.1 Post Sahifasida Reklama
- [ ] **`PostAdPanel.tsx`** — Yangi komponent: o'ng tomonda (desktop) yoki pastda (mobile) ingichka reklama paneli, mahsulot rasm/nom/narx, 2s visible → `trackAdView()`, dismiss tugmasi
- [ ] **Post detail sahifa** — `getActiveAdForPost()` call va `<PostAdPanel>` integrate

### 4.2 Reel Boost UI
- [ ] **`ReelBoostModal.tsx`** — Target sozlamalari (yosh oralig'i, jinsi, kategoriya), views soni, live narx hisoblash
- [ ] **`ReelCard.tsx`** yangilash — "..." sheet menu'ga "Reelni Reklamalash" qo'shish (faqat reel egasiga)

### 4.3 Seller Ads Panel
- [ ] **`SellerAds.tsx`** — Barcha kampaniyalar (post_ad | reel_boost tablar), status badge, views progress bar, pause/resume/delete actions
- [ ] **`CreateAdCampaign.tsx`** — 2 tab wizard:
  - **Tab 1 Post Reklama:** mahsulot tanlash → views kiritish → live narx (base + fee%) → to'lov
  - **Tab 2 Reel Boost:** reel tanlash → target → views → narx → to'lov
- [ ] **`SellerSidebar.tsx`** — "Reklamalar" `/seller/ads` link qo'shish
- [ ] **`App.tsx`** — `/seller/ads`, `/seller/ads/create` routelar

### 4.4 Admin Monetizatsiya Boshqaruv Markazi (`/admin/monetization`)
- [ ] **`MonetizationAdmin.tsx`** — 5 ta tab:
  - **Tab 1 Sozlamalar:** Post Ad CPV narxi, Reel Boost CPV narxi, platform fee%, global on/off togglelar
  - **Tab 2 Blogger Nazorati:** barcha monetizatsiya blogger ro'yxati, har biri uchun alohida toggle (on/off), daromad ko'rish
  - **Tab 3 Kampaniyalar:** barcha kampaniyalar jadvali, filter (status/type/sana), pause/stop/note actions
  - **Tab 4 Payout So'rovlari:** blogger_payout_requests, "To'landi" / "Rad etish + izoh" tugmalari
  - **Tab 5 Analytics:** jami daromad (bugun/oy/jami), aktiv kampaniyalar, top 5 blogger, Recharts grafiklari
- [ ] **`AdminSidebar.tsx`** — "Monetizatsiya" `/admin/monetization` link qo'shish

---

## 📅 JUMA (03/09) — TO'LOV TIZIMI 💳

> **Maqsad:** Payme/Click backend + Ads to'lov oqimi

### 5.1 Webhook Backend (`house-ai`)
- [ ] **`payments.py`** yangi router: `POST /payments/payme` (CheckPerform, Perform, Cancel), `POST /payments/click` (Prepare, Complete)
- [ ] **`POST /payments/ads/activate`** — Kampaniya to'lov tasdiqlash → `status: active`
- [ ] **Xavfsizlik:** IP whitelist + HMAC signature verification

### 5.2 Ads Payment Flow
- [ ] **Kampaniya yaratish:** `status: draft` → to'lov URL ochiladi → to'lov tasdiqlangach `status: active`
- [ ] **Frontend polling** (10s interval) — "To'lov kutilmoqda..." → "Reklama aktivlashdi!" toast

### 5.3 Escrow va Wallet
- [ ] **`SellerWallet.tsx`** — "Reklamalar" tab: sarflangan summa, har kampaniya uchun xarajat tarixi
- [ ] **Blogger Wallet** — `BloggerEarnings.tsx`'da payout so'rovi va to'lov tarixi

---

## 📅 SHANBA (03/10) — MAHSULOT VA SOCIAL FEATURES ⭐

### 6.1 Sharhlar va Ijtimoiy Isbot
- [ ] **Review formi** (`ProductDetail.tsx`) — rasmli sharh, faqat xaridorlar (`is_verified = true`)
- [ ] **DB trigger** — `avg_rating` avtomatik hisoblash va `products.rating` yangilash
- [ ] **"Foydali" like** — sharhga like/unlike

### 6.2 Mahsulot Variantlari UI
- [ ] **Variant Selector** (`ProductDetail.tsx`) — Rang/Xotira/Hajm tanlash (Framer Motion smooth price update)
- [ ] **Stok ko'rsatish** — har variant uchun "Mavjud" / "Tugagan" badge

### 6.3 Qidiruv va Filtr
- [ ] **PostgreSQL FTS** (`Search.tsx`) — `search_vector` orqali real-time qidiruv
- [ ] **Advanced Filters** — narx slider, kategoriya, brend, holat (yangi/ishlatilgan)

### 6.4 SEO
- [ ] **Dynamic OG tags** — har product/post sahifasi uchun Google va Telegram preview
- [ ] **Custom Domain** — `housemobile.uz` SSL sozlash

---

## 📅 YAKSHANBA (03/11) — TEST VA INVESTOR DEMO 🎯

### 7.1 End-to-End Sinov Yo'llari

**Blogger oqimi:**
- [ ] `/blogger/settings` → monetizatsiya ariza → Admin tasdiqlash → `/blogger/earnings` daromad

**Post Monetizatsiya:**
- [ ] Seller `/seller/ads/create` → mahsulot + 5000 views → 57,500 UZS to'lov → `active` → post'da reklama → `ad_views` log → blogger daromad oshishi

**Reel Boost:**
- [ ] User/Seller reelni boost → target → to'lov → ko'rishlar oshishi → admin monitoring

**Admin Nazorat:**
- [ ] CPV narx o'zgartirish → yangi kampaniyaga ta'siri
- [ ] Bloger monetizatsiya off → o'sha bloger postida reklama yo'qligi
- [ ] Global off → barcha postlarda reklama to'xtashi

### 7.2 Performance
- [ ] Reels'da boost query N+1 yo'qligi
- [ ] `getActiveAdForPost` — indexed Supabase query (<100ms)
- [ ] Lighthouse: Performance 90+

### 7.3 Investor Demo Polish
- [ ] Admin monetizatsiya analytics grafiklari (daromad trend)
- [ ] Blogger dashboard professional ko'rinish
- [ ] Barcha dark-mode pixel-perfect tekshiruv

---

## 🛡️ HAFTALIK QUALITY STANDARTLARI
- **Fraud:** `ad_views` UNIQUE constraint — 1 user 1x view/content
- **Security:** Kampaniya faqat tasdiqlangan to'lovdan keyin `active`
- **CPV Snapshot:** Admin narx o'zgarishi faqat yangi kampaniyalarga ta'sir qiladi
- **Xatolik:** 0 ta (Sentry kuzatuvi)
- **Tezlik:** Lighthouse Performance 90+
- **Dizayn:** Premium dark-mode, smooth animatsiyalar
