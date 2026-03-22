# HOUSE MOBILE — COMPLETE ADMIN PANEL SUPER APP IMPLEMENTATION PROMPT

> **Role:** You are a senior full-stack engineer building a production-grade admin panel for House Mobile — Uzbekistan's first marketplace + social commerce + blogger monetization platform. You write clean, type-safe, performant React code. You never guess — you read existing code first, follow established patterns, and test everything.

---

## STRICT RULES — NEVER VIOLATE

1. **READ BEFORE WRITE** — Always read existing files before modifying. Study import patterns, component structures, and naming conventions used throughout the codebase.
2. **ZERO ERRORS** — No TypeScript errors, no runtime exceptions, no console warnings. Every file must compile cleanly.
3. **`role` IS A RESERVED KEYWORD IN POSTGREST** — NEVER use `.select('...role...')` or `.eq('role', '...')`. Always use `supabase.rpc('get_profiles_with_role', { role_filter: '...' })` to query by role. This RPC function already exists (see migration 024).
4. **`profiles` TABLE COLUMNS** — The `profiles` table has: `id, full_name, username, phone, avatar_url, updated_at, is_blocked, role`. It does **NOT** have `email` or `created_at` — never query these columns.
5. **SERVER-SIDE PAGINATION** — All lists with potentially 100+ items must use `.select('...', { count: 'exact' }).range(from, to)`. Never fetch all rows.
6. **ADMIN IS DARK-MODE ONLY** — Use hardcoded dark theme colors. No light mode toggle needed.
7. **LANGUAGE IS UZBEK** — All UI text (labels, buttons, headings, toasts, empty states) must be in Uzbek (O'zbek tili). No English in the UI.
8. **REUSE EXISTING COMPONENTS** — Use `AdminPagination`, `ExportModal`, `StatsCard`, `AdminLayout`, `AdminSidebar` instead of building new ones.
9. **NO UNNECESSARY ABSTRACTION** — Write straightforward code. No premature DRY. Three similar lines is better than a utility function used once.
10. **EVERY NEW TABLE NEEDS RLS** — Row Level Security policies are mandatory. Admin/super_admin roles get full access; regular users get scoped read access.

---

## PROJECT CONTEXT

### Tech Stack

| Technology | Version | Purpose |
|---|---|---|
| React | 18.3.1 | Frontend framework |
| TypeScript | 5.x | Type safety |
| Vite | 5.x | Build tool |
| Tailwind CSS | 3.x | Styling |
| Zustand | 5.x | Client state (15 stores) |
| TanStack Query | 5.83 | Server state + caching |
| Supabase | 2.89 | Database + Auth + Storage + Realtime |
| React Router | 6.30 | Routing |
| Recharts | 2.x | Charts |
| Lucide React | — | Icons |
| sonner | — | Toast notifications |
| date-fns | — | Date formatting (uz locale) |
| jsPDF + autoTable | — | PDF export |
| XLSX (SheetJS) | — | Excel export |
| shadcn/ui (Radix) | — | UI primitives |

### Design System

```
COLORS:
  Page background:   #070d1a
  Card background:   #0e1829
  Primary accent:    #3C50E0  (indigo — use sparingly, mainly for primary actions)
  Border:            border-white/[0.08]
  Hover:             bg-white/[0.04]
  Active:            bg-white/[0.06]

TEXT:
  Primary:           text-slate-100
  Secondary:         text-slate-400
  Passive:           text-slate-600
  Very passive:      text-slate-700

STATUS COLORS (only for status badges, not general UI):
  Success:           emerald-400/500  (bg-emerald-500/10, border-emerald-500/20)
  Danger:            red-400/500      (bg-red-500/10, border-red-500/20)
  Warning:           amber-400/500    (bg-amber-500/10, border-amber-500/20)
  Info:              blue-400/500     (bg-blue-500/10, border-blue-500/20)

RADII:
  Cards:             rounded-2xl
  Buttons:           rounded-xl
  Badges:            rounded-lg or rounded-full
  Inputs:            rounded-xl

TYPOGRAPHY:
  Headings:          font-black
  Labels:            font-bold
  Body:              font-medium
  Small text:        text-[10px] to text-[13px]

RESPONSIVE PATTERN:
  Desktop table:     hidden lg:block
  Mobile list:       lg:hidden
  Modals:            full screen on mobile, centered on desktop
```

### Supabase Critical Rules

```
1. "role" — PostgREST RESERVED KEYWORD
   NEVER use .select('...role...') or .eq('role', '...')
   ONLY use: supabase.rpc('get_profiles_with_role', { role_filter: '...' })

2. profiles TABLE COLUMNS:
   EXISTS: id, full_name, username, phone, avatar_url, updated_at, is_blocked, role
   MISSING: email, created_at — NEVER query these columns

3. Server-side pagination:
   .select('...', { count: 'exact' }).range(from, to)

4. RLS policy required on every new table

5. Storage: supabase.storage.from('bucket_name')

6. Realtime: supabase.channel('channel_name').on('postgres_changes', ...)
```

---

## EXISTING ADMIN STRUCTURE

### Current Sidebar Navigation

```
Dashboard                         → /admin
Foydalanuvchilar
  ├─ Barcha userlar               → /admin/users
  ├─ Arizalar                     → /admin/applications
  ├─ Badgelar                     → /admin/badges
  └─ Supervisorlar                → /admin/supervisors
Kontent
  ├─ Mahsulotlar                  → /admin/products
  ├─ Reels                        → /admin/reels
  ├─ Yangiliklar                  → /admin/news
  └─ Moderatsiya                  → /admin/moderation
Savdo & Moliya
  ├─ Buyurtmalar                  → /admin/orders
  ├─ Hisobotlar                   → /admin/financial
  ├─ Monetizatsiya                → /admin/monetization
  ├─ Marketing                    → /admin/marketing
  └─ Harajatlar                   → /admin/expenses
Analitika
  ├─ Umumiy                       → /admin/analytics
  ├─ Qidiruv                      → /admin/search-analytics
  └─ CRM                          → /admin/crm
Tizim
  ├─ Fraud & Xavfsizlik           → /admin/fraud
  ├─ System Health                → /admin/system-health
  ├─ Audit Log                    → /admin/audit-log
  ├─ Bildirishnomalar             → /admin/notifications
  ├─ Push / SMS                   → /admin/push-sms
  ├─ Xabarlar                     → /admin/messages
  ├─ Yordam                       → /admin/support
  └─ Sozlamalar                   → /admin/settings
```

### Existing Database Tables (DO NOT MODIFY these tables' structure)

```
CORE:            products, profiles, orders, stories, story_views
REVIEWS:         product_reviews (rating, comment, images, is_verified)
ADS:             ad_campaigns, ad_views, ad_requests
BLOGGER:         blogger_earnings, blogger_payout_requests,
                 blogger_monetization_applications
MONETIZATION:    monetization_platform_settings, product_promotions,
                 seller_campaigns
SYSTEM:          feature_flags, supervisor_audit_logs, content_reports,
                 fraud_alerts, system_health_logs, daily_metrics_summary
USER:            user_badges, badges, user_interests, user_blocks,
                 content_blocks, role_applications
OTHER:           push_campaigns, push_subscriptions, referrals,
                 referral_settings, telegram_users, sms_otps
```

### Existing Reusable Components

```
AdminPagination     — Server-side pagination (total, page, pageSize, callbacks)
ExportModal         — Excel/PDF/Word export dialog (monochrome design)
AdminSidebar        — Navigation sidebar
AdminLayout         — Admin page layout wrapper
AdminHeader         — Header (search + notifications + profile)
StatsCard           — Statistics card component
```

### Existing API Services (38 files in frontend/src/services/api/)

```
Key services:
  products.ts         — Product CRUD (30K lines, largest service)
  orders.ts           — Order management
  blogger.ts          — Blogger functions
  supervisor.ts       — Supervisor functions
  applications.ts     — Application management
  badges.ts           — Badge management
  expenses.ts         — Expenses
  marketing.ts        — Marketing
  featureFlags.ts     — Feature flags
  payments.ts         — Payments
  smsOtp.ts           — SMS verification
  platformSettings.ts — Platform settings
  exportUtils.ts      — Export utility (Excel/PDF/Word generation)
```

---

## TASK 0: CRITICAL BUG FIXES (DO THESE FIRST)

### 0.1 — Remove User-to-User Messaging

**Problem:** Users can currently send messages to each other via the StoreProfile page. This must be removed — only admin can send notifications to users.

**File: `frontend/src/pages/StoreProfile.tsx`**

Changes needed:
1. **Remove** the "Xabar yuborish" (Send Message) button — exists in both mobile (around line 215-221) and desktop (around line 276-282) sections
2. **Remove** the message dialog/modal (around lines 479-504)
3. **Remove** the `handleSendMessage()` function (around lines 97-121)
4. **Remove** all message-related state variables and imports
5. **Make the existing "Obuna bo'lish" (Follow/Subscribe) button FULL WIDTH** — it currently shares the row with the message button. Make it span the full width like Instagram's follow button:
   - Mobile: `w-full` button spanning entire container
   - Desktop: same pattern, full-width prominent follow button

**File: `frontend/src/App.tsx`**

Changes needed:
1. Remove the `/messages` route for regular users (around lines 342-343)
2. Keep `/admin/messages` if it exists — admin messaging stays

**File: `frontend/src/pages/Messages.tsx`**

1. This page should no longer be accessible to regular users. Either remove the route or add a redirect.

### 0.2 — Fix .env Security Issue

**Problem:** The `.env` file is committed to git with production Supabase credentials.

**Action:**
1. Add `.env` to `.gitignore` if not already there
2. Create `.env.example` with placeholder values (no real credentials)
3. Do NOT run `git rm --cached .env` — inform the user that this requires rotating the exposed credentials in Supabase dashboard

### 0.3 — Fix Missing Database Tables Referenced in Code

**Problem:** `frontend/src/services/api/escrow.ts` references tables that do NOT exist in the database: `seller_wallets`, `transactions`, `escrow_accounts`, `disputes`.

**Action:** These tables are aspirational code. Either:
- Create the missing tables (if escrow is being implemented now), OR
- Add clear comments/TODO markers in escrow.ts noting these tables don't exist yet
- The withdrawal and refund tables below (migrations 029, 030) partially replace this escrow concept

---

## TASK 1: NEW DATABASE MIGRATIONS

Run each migration in Supabase SQL Editor, in order.

### Migration 025: categories

**Purpose:** Replace hardcoded product categories (currently 7 English strings in `constants.ts`) with a proper 2-level tree structure. Supports i18n (uz/ru/en), per-category commission rates, and product count tracking.

```sql
CREATE TABLE IF NOT EXISTS categories (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_uz       text NOT NULL,
  name_ru       text,
  name_en       text,
  slug          text UNIQUE NOT NULL,
  parent_id     uuid REFERENCES categories(id) ON DELETE SET NULL,
  icon          text,            -- emoji or URL
  image_url     text,
  commission    numeric NOT NULL DEFAULT 10,   -- category commission %
  sort_order    int NOT NULL DEFAULT 0,
  is_active     boolean NOT NULL DEFAULT true,
  product_count int NOT NULL DEFAULT 0,        -- updated via trigger
  created_at    timestamptz DEFAULT now(),
  updated_at    timestamptz DEFAULT now()
);

CREATE INDEX idx_categories_parent ON categories(parent_id);
CREATE INDEX idx_categories_slug ON categories(slug);
CREATE INDEX idx_categories_active ON categories(is_active) WHERE is_active = true;

-- Add foreign key to products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS
  category_fk uuid REFERENCES categories(id) ON DELETE SET NULL;

-- Auto-migrate existing category strings to new table
CREATE OR REPLACE FUNCTION migrate_product_categories()
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  cat_name text;
  cat_id uuid;
BEGIN
  FOR cat_name IN SELECT DISTINCT category FROM products WHERE category IS NOT NULL
  LOOP
    INSERT INTO categories (name_uz, slug)
    VALUES (cat_name, lower(replace(replace(cat_name, ' ', '-'), '''', '')))
    ON CONFLICT (slug) DO NOTHING
    RETURNING id INTO cat_id;

    IF cat_id IS NULL THEN
      SELECT id INTO cat_id FROM categories
      WHERE slug = lower(replace(replace(cat_name, ' ', '-'), '''', ''));
    END IF;

    UPDATE products SET category_fk = cat_id WHERE category = cat_name;
  END LOOP;
END;
$$;

-- RPC for safe category deletion with product handling
CREATE OR REPLACE FUNCTION delete_category_with_action(
  p_category_id uuid,
  p_action text,           -- 'delete_products' | 'uncategorize' | 'move'
  p_target_id uuid DEFAULT NULL  -- only for 'move'
)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF p_action = 'delete_products' THEN
    DELETE FROM products WHERE category_fk = p_category_id;
  ELSIF p_action = 'uncategorize' THEN
    UPDATE products SET category_fk = NULL, category = NULL
    WHERE category_fk = p_category_id;
  ELSIF p_action = 'move' AND p_target_id IS NOT NULL THEN
    UPDATE products SET category_fk = p_target_id
    WHERE category_fk = p_category_id;
  END IF;

  DELETE FROM categories WHERE id = p_category_id;
END;
$$;

-- RLS
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "categories_read_all" ON categories FOR SELECT USING (true);
CREATE POLICY "categories_admin_write" ON categories FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
```

**After running:** Execute `SELECT migrate_product_categories();` to migrate existing product category strings.

---

### Migration 026: promo_codes

**Purpose:** Platform-level and seller-level promotional codes. Admin creates platform-wide promos; sellers create promos for their own products only. Supports: percentage, fixed amount, free delivery, first-order discounts. Per-user usage limits. Category and product targeting.

```sql
CREATE TABLE IF NOT EXISTS promo_codes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code            text UNIQUE NOT NULL,
  type            text NOT NULL CHECK (type IN ('percent','fixed','free_delivery','first_order')),
  value           numeric NOT NULL CHECK (value > 0),
  min_order       numeric DEFAULT 0,
  max_uses        int,                    -- NULL = unlimited
  used_count      int NOT NULL DEFAULT 0,
  per_user_limit  int NOT NULL DEFAULT 1,
  category_ids    uuid[],                 -- NULL = all categories
  seller_id       uuid REFERENCES profiles(id) ON DELETE CASCADE,
  product_id      uuid REFERENCES products(id) ON DELETE SET NULL,
  starts_at       timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz,
  is_active       boolean NOT NULL DEFAULT true,
  created_by      uuid NOT NULL REFERENCES profiles(id),
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS promo_code_uses (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_id     uuid NOT NULL REFERENCES promo_codes(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES profiles(id),
  order_id    uuid REFERENCES orders(id),
  discount    numeric NOT NULL,
  used_at     timestamptz DEFAULT now()
);

CREATE INDEX idx_promo_codes_code ON promo_codes(code);
CREATE INDEX idx_promo_codes_active ON promo_codes(is_active, starts_at, expires_at);
CREATE INDEX idx_promo_code_uses_user ON promo_code_uses(code_id, user_id);

-- RPC to apply a promo code (validates all limits, calculates discount)
CREATE OR REPLACE FUNCTION apply_promo_code(
  p_code text,
  p_user_id uuid,
  p_order_total numeric,
  p_category_id uuid DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_promo promo_codes%ROWTYPE;
  v_user_uses int;
  v_discount numeric;
BEGIN
  SELECT * INTO v_promo FROM promo_codes
  WHERE code = upper(p_code) AND is_active = true;

  IF v_promo IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Promo kod topilmadi');
  END IF;

  IF v_promo.expires_at IS NOT NULL AND now() > v_promo.expires_at THEN
    RETURN jsonb_build_object('success', false, 'error', 'Promo kod muddati tugagan');
  END IF;
  IF now() < v_promo.starts_at THEN
    RETURN jsonb_build_object('success', false, 'error', 'Promo kod hali boshlanmagan');
  END IF;

  IF v_promo.max_uses IS NOT NULL AND v_promo.used_count >= v_promo.max_uses THEN
    RETURN jsonb_build_object('success', false, 'error', 'Promo kod limiti tugagan');
  END IF;

  SELECT COUNT(*) INTO v_user_uses FROM promo_code_uses
  WHERE code_id = v_promo.id AND user_id = p_user_id;
  IF v_user_uses >= v_promo.per_user_limit THEN
    RETURN jsonb_build_object('success', false, 'error', 'Siz bu promo kodni ishlatib bo''lgansiz');
  END IF;

  IF p_order_total < v_promo.min_order THEN
    RETURN jsonb_build_object('success', false, 'error',
      format('Minimal buyurtma: %s so''m', v_promo.min_order));
  END IF;

  IF v_promo.category_ids IS NOT NULL AND p_category_id IS NOT NULL
     AND NOT (p_category_id = ANY(v_promo.category_ids)) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Bu kategoriya uchun ishlamaydi');
  END IF;

  IF v_promo.type = 'percent' THEN
    v_discount := p_order_total * v_promo.value / 100;
  ELSIF v_promo.type = 'fixed' THEN
    v_discount := LEAST(v_promo.value, p_order_total);
  ELSIF v_promo.type = 'free_delivery' THEN
    v_discount := 0;
  ELSIF v_promo.type = 'first_order' THEN
    v_discount := p_order_total * v_promo.value / 100;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'discount', v_discount,
    'type', v_promo.type,
    'promo_id', v_promo.id
  );
END;
$$;

-- RLS
ALTER TABLE promo_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "promo_admin_all" ON promo_codes FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
CREATE POLICY "promo_seller_own" ON promo_codes FOR ALL
  USING (seller_id = auth.uid());
CREATE POLICY "promo_read_active" ON promo_codes FOR SELECT
  USING (is_active = true AND (expires_at IS NULL OR expires_at > now()));

ALTER TABLE promo_code_uses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "promo_uses_admin" ON promo_code_uses FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
```

---

### Migration 027: flash_sales

**Purpose:** Time-limited flash sales with countdown timers. Both admin and sellers can create. Products get automatic discounted prices during the sale window.

```sql
CREATE TABLE IF NOT EXISTS flash_sales (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title          text NOT NULL,
  description    text,
  discount_pct   numeric NOT NULL CHECK (discount_pct > 0 AND discount_pct <= 90),
  starts_at      timestamptz NOT NULL,
  ends_at        timestamptz NOT NULL CHECK (ends_at > starts_at),
  is_active      boolean NOT NULL DEFAULT true,
  seller_id      uuid REFERENCES profiles(id),  -- NULL = admin-created
  created_by     uuid NOT NULL REFERENCES profiles(id),
  created_at     timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS flash_sale_products (
  flash_sale_id  uuid NOT NULL REFERENCES flash_sales(id) ON DELETE CASCADE,
  product_id     uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  original_price numeric,     -- price snapshot at time of adding
  sale_price     numeric,     -- auto: original * (1 - discount_pct/100)
  sold_count     int NOT NULL DEFAULT 0,
  PRIMARY KEY(flash_sale_id, product_id)
);

CREATE INDEX idx_flash_sales_active ON flash_sales(is_active, starts_at, ends_at);

-- RLS
ALTER TABLE flash_sales ENABLE ROW LEVEL SECURITY;
CREATE POLICY "flash_read_all" ON flash_sales FOR SELECT USING (true);
CREATE POLICY "flash_admin_write" ON flash_sales FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
CREATE POLICY "flash_seller_own" ON flash_sales FOR ALL
  USING (seller_id = auth.uid());

ALTER TABLE flash_sale_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "flash_products_read" ON flash_sale_products FOR SELECT USING (true);
CREATE POLICY "flash_products_admin" ON flash_sale_products FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
```

---

### Migration 028: banners

**Purpose:** Homepage carousel banners. Separate images for mobile and desktop. Admin-managed only. Supports internal/external links, product/category targeting, and scheduling.

```sql
CREATE TABLE IF NOT EXISTS banners (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title          text,
  subtitle       text,
  image_desktop  text NOT NULL,
  image_mobile   text,                  -- NULL = use desktop image
  link_url       text,
  link_type      text DEFAULT 'internal'
                 CHECK (link_type IN ('internal','external','product','category')),
  link_target_id uuid,                  -- product_id or category_id
  platform       text NOT NULL DEFAULT 'both'
                 CHECK (platform IN ('desktop','mobile','both')),
  sort_order     int NOT NULL DEFAULT 0,
  starts_at      timestamptz DEFAULT now(),
  ends_at        timestamptz,           -- NULL = permanent
  is_active      boolean NOT NULL DEFAULT true,
  click_count    int NOT NULL DEFAULT 0,
  created_by     uuid REFERENCES profiles(id),
  created_at     timestamptz DEFAULT now(),
  updated_at     timestamptz DEFAULT now()
);

CREATE INDEX idx_banners_active ON banners(is_active, sort_order)
  WHERE is_active = true;

-- RLS
ALTER TABLE banners ENABLE ROW LEVEL SECURITY;
CREATE POLICY "banners_read_active" ON banners FOR SELECT
  USING (is_active = true AND (ends_at IS NULL OR ends_at > now()));
CREATE POLICY "banners_admin_all" ON banners FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
```

**Supabase Storage:** Create a `banners` bucket for banner images.

---

### Migration 029: withdrawals

**Purpose:** Seller and blogger withdrawal requests. The user initiates a withdrawal → receives SMS verification code → enters code → funds are processed. Admin only monitors and handles problematic requests.

```sql
CREATE TABLE IF NOT EXISTS withdrawals (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL REFERENCES profiles(id),
  user_type      text NOT NULL CHECK (user_type IN ('seller','blogger')),
  amount         numeric NOT NULL CHECK (amount > 0),
  currency       text NOT NULL DEFAULT 'UZS',
  card_number    text NOT NULL,
  card_holder    text,
  bank_name      text,
  status         text NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending','sms_sent','sms_verified',
                        'processing','completed','failed','cancelled')),
  sms_code       text,
  sms_verified   boolean NOT NULL DEFAULT false,
  sms_sent_at    timestamptz,
  sms_expires_at timestamptz,
  processed_at   timestamptz,
  completed_at   timestamptz,
  failure_reason text,
  admin_note     text,
  created_at     timestamptz DEFAULT now()
);

CREATE INDEX idx_withdrawals_user ON withdrawals(user_id, created_at DESC);
CREATE INDEX idx_withdrawals_status ON withdrawals(status) WHERE status IN ('pending','sms_sent','processing');

-- RPC: Request withdrawal (generates SMS code)
CREATE OR REPLACE FUNCTION request_withdrawal(
  p_user_id uuid,
  p_amount numeric,
  p_card_number text,
  p_card_holder text DEFAULT NULL,
  p_user_type text DEFAULT 'seller'
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_code text;
  v_id uuid;
BEGIN
  v_code := lpad(floor(random() * 1000000)::text, 6, '0');

  INSERT INTO withdrawals (user_id, user_type, amount, card_number, card_holder, sms_code, status, sms_sent_at, sms_expires_at)
  VALUES (p_user_id, p_user_type, p_amount, p_card_number, p_card_holder, v_code, 'sms_sent', now(), now() + interval '5 minutes')
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('success', true, 'withdrawal_id', v_id, 'sms_code', v_code);
END;
$$;

-- RPC: Verify withdrawal SMS code
CREATE OR REPLACE FUNCTION verify_withdrawal_sms(
  p_withdrawal_id uuid,
  p_code text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_w withdrawals%ROWTYPE;
BEGIN
  SELECT * INTO v_w FROM withdrawals WHERE id = p_withdrawal_id;

  IF v_w IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'So''rov topilmadi');
  END IF;

  IF v_w.sms_expires_at < now() THEN
    RETURN jsonb_build_object('success', false, 'error', 'SMS kod muddati o''tgan');
  END IF;

  IF v_w.sms_code != p_code THEN
    RETURN jsonb_build_object('success', false, 'error', 'Noto''g''ri kod');
  END IF;

  UPDATE withdrawals
  SET sms_verified = true, status = 'processing'
  WHERE id = p_withdrawal_id;

  RETURN jsonb_build_object('success', true);
END;
$$;

-- RLS
ALTER TABLE withdrawals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "withdrawals_own" ON withdrawals FOR SELECT
  USING (user_id = auth.uid());
CREATE POLICY "withdrawals_insert_own" ON withdrawals FOR INSERT
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "withdrawals_admin" ON withdrawals FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin','supervisor')
  ));
```

---

### Migration 030: refunds

**Purpose:** Refund system. After delivery, the buyer has a 3-day window to request a refund. On approval: 30% deduction goes to seller, 70% returns to buyer. Admin reviews and approves/rejects.

```sql
CREATE TABLE IF NOT EXISTS refunds (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id        uuid NOT NULL REFERENCES orders(id),
  buyer_id        uuid NOT NULL REFERENCES profiles(id),
  seller_id       uuid NOT NULL REFERENCES profiles(id),
  product_id      uuid REFERENCES products(id),

  -- Financials
  order_amount    numeric NOT NULL,
  deduction_pct   numeric NOT NULL DEFAULT 30,
  deduction_amt   numeric NOT NULL,         -- order_amount * deduction_pct / 100
  seller_gets     numeric NOT NULL,         -- deduction_amt (goes to seller)
  buyer_gets      numeric NOT NULL,         -- order_amount - deduction_amt (returned to buyer)

  -- Reason and evidence
  reason          text NOT NULL,
  reason_category text CHECK (reason_category IN
                  ('defective','wrong_item','not_as_described','changed_mind','other')),
  images          text[] DEFAULT '{}',

  -- Status
  status          text NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','approved','rejected','expired')),
  reviewed_by     uuid REFERENCES profiles(id),
  reviewer_note   text,

  -- Deadlines
  order_delivered_at  timestamptz,
  refund_deadline     timestamptz,          -- delivered_at + 3 days
  created_at          timestamptz DEFAULT now(),
  updated_at          timestamptz DEFAULT now()
);

CREATE INDEX idx_refunds_status ON refunds(status);
CREATE INDEX idx_refunds_buyer ON refunds(buyer_id, created_at DESC);
CREATE INDEX idx_refunds_seller ON refunds(seller_id, created_at DESC);
CREATE INDEX idx_refunds_order ON refunds(order_id);

-- RPC: Process refund (approve or reject)
CREATE OR REPLACE FUNCTION process_refund(
  p_refund_id uuid,
  p_action text,        -- 'approve' | 'reject'
  p_reviewer_id uuid,
  p_note text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_refund refunds%ROWTYPE;
BEGIN
  SELECT * INTO v_refund FROM refunds WHERE id = p_refund_id;

  IF v_refund IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Refund topilmadi');
  END IF;

  IF v_refund.status != 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Bu so''rov allaqachon ko''rib chiqilgan');
  END IF;

  IF p_action = 'approve' THEN
    UPDATE refunds SET
      status = 'approved',
      reviewed_by = p_reviewer_id,
      reviewer_note = p_note,
      updated_at = now()
    WHERE id = p_refund_id;

    UPDATE orders SET status = 'refunded' WHERE id = v_refund.order_id;

  ELSIF p_action = 'reject' THEN
    UPDATE refunds SET
      status = 'rejected',
      reviewed_by = p_reviewer_id,
      reviewer_note = p_note,
      updated_at = now()
    WHERE id = p_refund_id;
  END IF;

  RETURN jsonb_build_object('success', true, 'status', p_action || 'd');
END;
$$;

-- Auto-expire overdue refund requests (for cron/scheduled function)
CREATE OR REPLACE FUNCTION expire_old_refunds()
RETURNS void LANGUAGE sql SECURITY DEFINER AS $$
  UPDATE refunds
  SET status = 'expired', updated_at = now()
  WHERE status = 'pending'
    AND refund_deadline IS NOT NULL
    AND refund_deadline < now();
$$;

-- RLS
ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "refunds_buyer_own" ON refunds FOR SELECT
  USING (buyer_id = auth.uid());
CREATE POLICY "refunds_seller_own" ON refunds FOR SELECT
  USING (seller_id = auth.uid());
CREATE POLICY "refunds_buyer_insert" ON refunds FOR INSERT
  WITH CHECK (buyer_id = auth.uid());
CREATE POLICY "refunds_admin" ON refunds FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid()
    AND role IN ('admin','super_admin','supervisor')
  ));
```

---

### Migration 031: regions

**Purpose:** Uzbekistan's 14 regions + Tashkent city. Used for geographic analytics and platform coverage tracking.

```sql
CREATE TABLE IF NOT EXISTS regions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_uz     text NOT NULL,
  name_ru     text,
  code        text UNIQUE NOT NULL,
  is_active   boolean NOT NULL DEFAULT true,
  sort_order  int NOT NULL DEFAULT 0,
  created_at  timestamptz DEFAULT now()
);

-- Seed data: all 14 regions of Uzbekistan + Tashkent city
INSERT INTO regions (name_uz, name_ru, code, sort_order) VALUES
  ('Toshkent shahri',      'г. Ташкент',          'tashkent_city',   1),
  ('Toshkent viloyati',    'Ташкентская обл.',     'tashkent',        2),
  ('Samarqand viloyati',   'Самаркандская обл.',   'samarkand',       3),
  ('Farg''ona viloyati',   'Ферганская обл.',      'fergana',         4),
  ('Andijon viloyati',     'Андижанская обл.',     'andijan',         5),
  ('Namangan viloyati',    'Наманганская обл.',    'namangan',        6),
  ('Buxoro viloyati',      'Бухарская обл.',       'bukhara',         7),
  ('Xorazm viloyati',      'Хорезмская обл.',      'khorezm',         8),
  ('Qashqadaryo viloyati', 'Кашкадарьинская обл.', 'kashkadarya',     9),
  ('Surxondaryo viloyati', 'Сурхандарьинская обл.','surkhandarya',    10),
  ('Jizzax viloyati',      'Джизакская обл.',      'jizzakh',         11),
  ('Sirdaryo viloyati',    'Сырдарьинская обл.',   'syrdarya',        12),
  ('Navoiy viloyati',      'Навоийская обл.',      'navoi',           13),
  ('Qoraqalpog''iston R.', 'Каракалпакстан',       'karakalpakstan',  14)
ON CONFLICT (code) DO NOTHING;

-- Add region_id to profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS
  region_id uuid REFERENCES regions(id) ON DELETE SET NULL;

CREATE INDEX idx_profiles_region ON profiles(region_id);

-- RLS
ALTER TABLE regions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "regions_read_all" ON regions FOR SELECT USING (true);
CREATE POLICY "regions_admin_write" ON regions FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
```

---

### Migration 032: banned_words

**Purpose:** Profanity filter. Reviews and comments containing banned words are automatically blocked via a database trigger.

```sql
CREATE TABLE IF NOT EXISTS banned_words (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  word      text UNIQUE NOT NULL,
  added_by  uuid REFERENCES profiles(id),
  added_at  timestamptz DEFAULT now()
);

-- RPC: Check text for banned words
CREATE OR REPLACE FUNCTION check_content_profanity(p_text text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$
  SELECT EXISTS (
    SELECT 1 FROM banned_words
    WHERE p_text ILIKE '%' || word || '%'
  );
$$;

-- Trigger: block reviews containing banned words
CREATE OR REPLACE FUNCTION trg_check_review_profanity()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF check_content_profanity(NEW.comment) THEN
    RAISE EXCEPTION 'Sharh taqiqlangan so''zlarni o''z ichiga oladi';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER check_review_before_insert
  BEFORE INSERT OR UPDATE ON product_reviews
  FOR EACH ROW EXECUTE FUNCTION trg_check_review_profanity();

-- RLS
ALTER TABLE banned_words ENABLE ROW LEVEL SECURITY;
CREATE POLICY "banned_words_admin" ON banned_words FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
CREATE POLICY "banned_words_read" ON banned_words FOR SELECT USING (true);
```

---

### Migration 033: seller_documents

**Purpose:** Seller verification documents — INN, passport, license, certificates. Sellers upload; admin reviews and approves/rejects.

```sql
CREATE TABLE IF NOT EXISTS seller_documents (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type          text NOT NULL CHECK (type IN ('inn','passport','license','certificate','other')),
  file_url      text NOT NULL,
  file_name     text,
  file_size     int,
  status        text NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','approved','rejected')),
  reviewed_by   uuid REFERENCES profiles(id),
  reviewed_at   timestamptz,
  reject_reason text,
  created_at    timestamptz DEFAULT now()
);

CREATE INDEX idx_seller_docs_seller ON seller_documents(seller_id);
CREATE INDEX idx_seller_docs_status ON seller_documents(status);

-- RLS
ALTER TABLE seller_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "seller_docs_own" ON seller_documents FOR SELECT
  USING (seller_id = auth.uid());
CREATE POLICY "seller_docs_insert_own" ON seller_documents FOR INSERT
  WITH CHECK (seller_id = auth.uid());
CREATE POLICY "seller_docs_admin" ON seller_documents FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
```

**Supabase Storage:** Create a `seller-documents` bucket (private, admin-only read).

---

### Migration 034: product_reviews_extend

**Purpose:** Add moderation columns to the existing `product_reviews` table for admin review management.

```sql
ALTER TABLE product_reviews
  ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_flagged boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS flag_reason text,
  ADD COLUMN IF NOT EXISTS hidden_by uuid REFERENCES profiles(id),
  ADD COLUMN IF NOT EXISTS hidden_at timestamptz,
  ADD COLUMN IF NOT EXISTS admin_note text;

CREATE INDEX idx_reviews_flagged ON product_reviews(is_flagged) WHERE is_flagged = true;
CREATE INDEX idx_reviews_hidden ON product_reviews(is_hidden) WHERE is_hidden = true;

-- Update RLS: regular users see non-hidden reviews; admin sees all
DROP POLICY IF EXISTS "reviews_select_all" ON product_reviews;
CREATE POLICY "reviews_select_visible" ON product_reviews FOR SELECT
  USING (
    is_hidden = false
    OR auth.uid() IN (SELECT id FROM profiles WHERE role IN ('admin','super_admin','supervisor'))
    OR user_id = auth.uid()
  );

CREATE POLICY "reviews_admin_all" ON product_reviews FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
```

---

### Migration 035: platform_config_extend

**Purpose:** Extend the existing `monetization_platform_settings` singleton table to serve as the complete platform configuration store.

```sql
ALTER TABLE monetization_platform_settings
  -- Refund settings
  ADD COLUMN IF NOT EXISTS refund_window_days int NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS refund_deduction_pct numeric NOT NULL DEFAULT 30,

  -- Default platform commission
  ADD COLUMN IF NOT EXISTS default_commission_pct numeric NOT NULL DEFAULT 10,

  -- Content limits
  ADD COLUMN IF NOT EXISTS max_product_images int NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS max_reel_duration_sec int NOT NULL DEFAULT 180,
  ADD COLUMN IF NOT EXISTS max_review_length int NOT NULL DEFAULT 500,
  ADD COLUMN IF NOT EXISTS profanity_filter_enabled boolean NOT NULL DEFAULT true,

  -- Minimums
  ADD COLUMN IF NOT EXISTS min_product_price numeric NOT NULL DEFAULT 1000,
  ADD COLUMN IF NOT EXISTS min_withdrawal_amount numeric NOT NULL DEFAULT 50000,

  -- System
  ADD COLUMN IF NOT EXISTS maintenance_mode boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS maintenance_message text DEFAULT 'Tizim yangilanmoqda. Iltimos, biroz kuting.',
  ADD COLUMN IF NOT EXISTS ios_min_version text DEFAULT '1.0.0',
  ADD COLUMN IF NOT EXISTS android_min_version text DEFAULT '1.0.0',
  ADD COLUMN IF NOT EXISTS force_update boolean NOT NULL DEFAULT false,

  -- New user bonus
  ADD COLUMN IF NOT EXISTS new_user_bonus numeric NOT NULL DEFAULT 0;
```

---

## TASK 2: UPDATE SIDEBAR NAVIGATION

**File:** `frontend/src/components/admin/AdminSidebar.tsx`

Update the sidebar nav items to include all new sections. The new structure:

```
Dashboard                              → /admin

Foydalanuvchilar
  ├─ Barcha userlar                    → /admin/users
  ├─ Arizalar                          → /admin/applications
  ├─ Badgelar                          → /admin/badges
  └─ Supervisorlar                     → /admin/supervisors

Sotuvchilar (NEW GROUP)
  ├─ Sotuvchilar ro'yxati              → /admin/sellers
  ├─ Kategoriyalar                     → /admin/categories
  └─ Bloggerlar                        → /admin/bloggers

Kontent
  ├─ Mahsulotlar                       → /admin/products
  ├─ Reels                             → /admin/reels
  ├─ Yangiliklar                       → /admin/news
  ├─ Moderatsiya                       → /admin/moderation
  └─ Sharhlar (NEW)                    → /admin/reviews

Savdo & Moliya
  ├─ Buyurtmalar                       → /admin/orders
  ├─ Hisobotlar                        → /admin/financial
  ├─ Reklama kampaniyalar (NEW)        → /admin/ad-campaigns
  ├─ Refundlar (NEW)                   → /admin/refunds
  ├─ Pul yechish (NEW)                → /admin/withdrawals
  ├─ Monetizatsiya                     → /admin/monetization
  ├─ Marketing                         → /admin/marketing
  └─ Harajatlar                        → /admin/expenses

Savdo Vositalari (NEW GROUP)
  ├─ Promo kodlar                      → /admin/promo-codes
  ├─ Flash Sale                        → /admin/flash-sales
  └─ Bannerlar                         → /admin/banners

Analitika
  ├─ Umumiy                            → /admin/analytics
  ├─ Qidiruv                           → /admin/search-analytics
  ├─ Mintaqalar (NEW)                  → /admin/regions
  └─ CRM                               → /admin/crm

Tizim
  ├─ Fraud & Xavfsizlik               → /admin/fraud
  ├─ System Health                     → /admin/system-health
  ├─ Audit Log                         → /admin/audit-log
  ├─ Bildirishnomalar                  → /admin/notifications
  ├─ Push / SMS                        → /admin/push-sms
  ├─ Sozlamalar (NEW)                 → /admin/config
  └─ Yordam                            → /admin/support
```

**Note:** Remove `Xabarlar → /admin/messages` from sidebar (user messaging is removed). Remove old `Sozlamalar → /admin/settings` and replace with `→ /admin/config`.

---

## TASK 3: UPDATE ROUTING

**File:** `frontend/src/App.tsx`

### Add lazy imports:
```tsx
const SellersAdmin = lazy(() => import('./pages/admin/SellersAdmin'));
const SellerDetail = lazy(() => import('./pages/admin/SellerDetail'));
const CategoriesAdmin = lazy(() => import('./pages/admin/CategoriesAdmin'));
const ReviewsAdmin = lazy(() => import('./pages/admin/ReviewsAdmin'));
const PromoCodesAdmin = lazy(() => import('./pages/admin/PromoCodesAdmin'));
const FlashSalesAdmin = lazy(() => import('./pages/admin/FlashSalesAdmin'));
const BannersAdmin = lazy(() => import('./pages/admin/BannersAdmin'));
const BloggersAdmin = lazy(() => import('./pages/admin/BloggersAdmin'));
const BloggerDetail = lazy(() => import('./pages/admin/BloggerDetail'));
const AdCampaignsAdmin = lazy(() => import('./pages/admin/AdCampaignsAdmin'));
const WithdrawalsAdmin = lazy(() => import('./pages/admin/WithdrawalsAdmin'));
const RefundsAdmin = lazy(() => import('./pages/admin/RefundsAdmin'));
const RegionsAdmin = lazy(() => import('./pages/admin/RegionsAdmin'));
const PlatformConfig = lazy(() => import('./pages/admin/PlatformConfig'));
```

### Add routes (inside admin layout, after existing routes):
```tsx
<Route path="sellers" element={<SellersAdmin />} />
<Route path="sellers/:id" element={<SellerDetail />} />
<Route path="categories" element={<CategoriesAdmin />} />
<Route path="reviews" element={<ReviewsAdmin />} />
<Route path="promo-codes" element={<PromoCodesAdmin />} />
<Route path="flash-sales" element={<FlashSalesAdmin />} />
<Route path="banners" element={<BannersAdmin />} />
<Route path="bloggers" element={<BloggersAdmin />} />
<Route path="bloggers/:id" element={<BloggerDetail />} />
<Route path="ad-campaigns" element={<AdCampaignsAdmin />} />
<Route path="withdrawals" element={<WithdrawalsAdmin />} />
<Route path="refunds" element={<RefundsAdmin />} />
<Route path="regions" element={<RegionsAdmin />} />
<Route path="config" element={<PlatformConfig />} />
```

### Remove:
- The `/messages` route for regular users (keep admin notification routes)

---

## TASK 4: BUILD 14 NEW ADMIN PAGES

### Page 1: SellersAdmin.tsx — Sellers List

**Route:** `/admin/sellers`

**Data source:**
```
supabase.rpc('get_profiles_with_role', { role_filter: 'seller' })
+ orders table: per-seller COUNT(*), SUM(total_price) for GMV
```

**Top section — 4 Stats cards:**
- Jami sellerlar (total count)
- Faol sellerlar (is_blocked = false)
- Bloklangan (is_blocked = true)
- Bu oy qo'shilgan (updated_at within last 30 days)

**Filters:**
- Search: name, username, phone (debounce 300ms)
- Tab filters: Barchasi | Faol | Bloklangan | Yangi (30 days)
- Sort: GMV ↓ | Orders ↓ | Newest ↓ | Oldest ↓
- Export button → ExportModal

**Desktop table (hidden lg:block):**
| # | Avatar + Name + Username | Phone | Orders | GMV | Status | Actions |

**Mobile list (lg:hidden):**
Each seller: avatar | name + username | order count | GMV | status badge | "→" button

**Actions:**
- "Batafsil" → navigate(`/admin/sellers/${id}`)
- Block/Unblock — inline toggle with confirm modal
- Pagination: AdminPagination component

---

### Page 2: SellerDetail.tsx — Seller Detail

**Route:** `/admin/sellers/:id`

**Data sources:**
1. profiles via RPC (seller info)
2. role_applications (business_name, business_description)
3. orders (sales stats)
4. products (product list)
5. withdrawals (withdrawal history)
6. seller_documents (uploaded documents)

**Hero card:**
- Left: large avatar (80px), name, @username, phone
- Right: status badge (Active/Blocked), join date, "Profil →" link
- Bottom row: 4 mini stats — Total orders | GMV | Balance | Commission %

**6 Tabs:**

**Tab 1 — Info:** InfoRow component with all profile fields + business name from role_applications + seller ID with copy button

**Tab 2 — Products:** Table with #, image, name, category, price, views, status. Server-side pagination. "View all →" button.

**Tab 3 — Orders:** Table with #, order number, customer, amount, date, status. Status badges: pending (amber) → processing (blue) → shipped (indigo) → delivered (emerald) → cancelled (red).

**Tab 4 — Finance:** 4 InfoCards (total revenue, current balance, paid out, commission %). Commission rate editor (individual override vs platform default). Withdrawal history table.

**Tab 5 — Documents:** seller_documents table. Each doc: type badge, file preview (image or download link), upload date, status badge. Actions: "Approve" (green) | "Reject" (red, with reason input).

**Tab 6 — Settings:** Block toggle + reason textarea. Commission % override. "Featured seller" toggle. DANGER ZONE: "Remove seller role" with confirm modal.

---

### Page 3: CategoriesAdmin.tsx — Categories Management

**Route:** `/admin/categories`

**Layout:**
- Desktop: 2-panel (lg:flex) — left panel (w-80) category tree, right panel (flex-1) edit form
- Mobile: tab switching (List | Edit)

**Left panel — Category tree:**
```
📱 Elektronika (45)          [≡] [✓]
  ├─ Telefonlar (32)         [≡] [✓]
  ├─ Noutbuklar (8)          [≡] [✓]
  └─ Aksessuarlar (5)        [≡] [✓]
👕 Kiyim-kechak (120)        [≡] [✓]
  ├─ Erkaklar (60)           [≡] [✓]
  └─ Ayollar (60)            [≡] [✓]
```
- Drag handle (≡) for reordering
- Active toggle (✓)
- Click → edit in right panel
- "+" button for new category
- Product count next to each category

**Right panel — Edit form:**
Fields: Name UZ (required), Name RU, Name EN, Slug (auto-generate), Icon (emoji), Image (Supabase storage upload), Parent category (select), Commission %, Sort order, Active toggle.

**Delete modal:** When deleting a category with products, offer 3 options:
1. Delete all products
2. Uncategorize products
3. Move products to another category (dropdown)

Uses `delete_category_with_action` RPC.

---

### Page 4: ReviewsAdmin.tsx — Reviews Moderation

**Route:** `/admin/reviews`

**Data:** `product_reviews` joined with `profiles` (reviewer) and `products` (product name + image)

**Stats (4 cards):** Total reviews | Flagged reviews | Hidden reviews | Average rating (1 decimal)

**Filter tabs:** All | Flagged | Hidden | 1★ | 2★ | 3★ | 4★ | 5★

**Desktop table:**
| # | Product | User | Rating | Review text | Date | Status | Actions |

**Review detail modal:** Full review text, images grid, product link, user link, large star rating. Actions: Hide | Show | Delete | Warn user.

**Banned Words tab (separate tab within the page):**
- Banned words displayed as chips/tags
- Input + Enter to add new word to `banned_words` table
- × button on each chip to delete
- Note: "These words are automatically filtered when reviews are submitted"

---

### Page 5: PromoCodesAdmin.tsx — Promo Codes

**Route:** `/admin/promo-codes`

**Stats (3 cards):** Active codes count | Total uses (SUM used_count) | Total discount given (SUM from promo_code_uses)

**Desktop table:**
| # | Code | Type | Discount | Scope | Used/Limit | Dates | Status | Actions |

**Type badges:** percent → indigo | fixed → emerald | free_delivery → amber | first_order → purple

**Create panel (right side or modal):**
Fields: Code (with auto-generate button), Type (radio), Amount, Categories (multi-select), Product (search), Min order, Usage limit, Per-user limit, Start date, End date.

---

### Page 6: FlashSalesAdmin.tsx — Flash Sales

**Route:** `/admin/flash-sales`

**Active flash sale banner (if exists):**
- Title, discount %, product count
- Live countdown timer (hours:minutes:seconds via setInterval 1000ms)
- Progress bar: sold / total products
- Stop button

**Table:** # | Name | Discount | Products | Start | End | Status | Actions

**Status badges:** scheduled → blue | active → green (pulsating dot) | ended → slate | cancelled → red

**Create modal:** Title, description, discount %, start/end datetime, product search + add (with price preview showing original → sale price).

---

### Page 7: BannersAdmin.tsx — Banner Management

**Route:** `/admin/banners`

**Preview section:** Desktop/Mobile toggle. Live carousel preview of active banners.

**Banner list:** Drag & drop reordering. Each: thumbnail | title | platform badge | date range | click count | active toggle. Actions: Edit | Delete.

**Create/Edit modal:** Title, subtitle, desktop image upload (1920×400 recommended), mobile image upload (375×200, optional), link URL, link type (internal/external/product/category), platform (all/desktop/mobile), schedule start/end.

**Storage:** Upload to `banners` Supabase bucket.

---

### Page 8: BloggersAdmin.tsx — Bloggers List

**Route:** `/admin/bloggers`

**Data:**
```
supabase.rpc('get_profiles_with_role', { role_filter: 'blogger' })
+ products (video content count, total views)
+ blogger_earnings (revenue stats)
```

**Stats (6 cards):** Total bloggers | Gold tier | Silver tier | Bronze tier | Active campaigns | This month paid amount

**Tier calculation formula:**
```
Gold:    total_views > 1,000,000  AND  video_count > 50  AND  total_likes > 50,000
Silver:  total_views > 100,000   AND  video_count > 20  AND  total_likes > 10,000
Bronze:  total_views > 10,000    AND  video_count > 5   AND  total_likes > 1,000
Default: everything else
```

**Desktop table:**
| # | Avatar+Name | Tier | Videos | Views | CPV | Balance | Paid | Monetization | Actions |

**Tier badge colors:** Gold: amber | Silver: slate-300 | Bronze: orange

---

### Page 9: BloggerDetail.tsx — Blogger Detail

**Route:** `/admin/bloggers/:id`

**Hero card:** Avatar (80px) + name + @username + tier badge + monetization status + join date

**5 Tabs:**

**Tab 1 — Statistics:** 4 InfoCards (total views, total videos, avg views/video, engagement rate). 30-day views chart (AreaChart). Top 5 videos table.

**Tab 2 — Campaigns:** Ad campaigns assigned to this blogger. Table: campaign name, advertiser, views, revenue, status.

**Tab 3 — Earnings:** blogger_earnings table. Table: date, source (campaign/views), views, amount. Bottom summary: total earned | total paid | remaining balance.

**Tab 4 — Withdrawals:** blogger_payout_requests + withdrawals. Table: date, amount, card, status badge.

**Tab 5 — Settings:** CPV rate (default vs individual override). Monetization toggle. Tier override (Gold/Silver/Bronze/Auto). DANGER ZONE: "Remove blogger role".

---

### Page 10: AdCampaignsAdmin.tsx — Ad Campaigns

**Route:** `/admin/ad-campaigns`

**Data:** `ad_campaigns` joined with profiles (advertiser) and products

**Stats (4 cards):** Pending approval | Active campaigns | Completed | Platform revenue (SUM platform_fee)

**Filter tabs:** Pending | Active | Completed | Rejected | All

**Desktop table:**
| # | Campaign | Advertiser | Target views | Remaining | Amount | Status | Actions |

**Each row has a mini progress bar:** remaining views / target views

**Campaign detail (modal or separate page):**
1. Campaign info: name, description, video/image preview, linked product
2. Financial breakdown: target views, CPV rate, base price, platform commission %, total paid
3. Distribution table: which bloggers got how many views, their share, their revenue
4. Control buttons: Pending → [Approve] [Reject + reason] | Active → [Pause] [Stop] | Paused → [Resume]
5. Admin notes textarea

---

### Page 11: WithdrawalsAdmin.tsx — Withdrawal Monitoring

**Route:** `/admin/withdrawals`

**IMPORTANT:** Withdrawals are AUTOMATIC (seller/blogger initiates + SMS verification). This page is for MONITORING only. Admin intervenes only for failed/problematic requests.

**Stats (4 cards):** Today completed (count + amount) | Pending/Problematic count | This month total | Average withdrawal amount

**Filter tabs:** All | Seller | Blogger | Problematic (failed status)

**Desktop table:**
| # | User | Type | Amount | Card | SMS verified | Date | Status | Actions |

**Status badges:** pending → amber | sms_sent → blue | sms_verified → indigo | processing → purple | completed → green | failed → red | cancelled → slate

**Problematic request actions:** Mark as completed (manual) | Reject + reason | Resend SMS | Add admin note

---

### Page 12: RefundsAdmin.tsx — Refund Management

**Route:** `/admin/refunds`

**Stats (4 cards):** Pending (amber bg) | Approved today (emerald) | Rejected today (red) | Total refunded amount (SUM of approved)

**Filter tabs:** Pending | Approved | Rejected | Expired | All

**Desktop table:**
| # | Order | Buyer | Seller | Amount | 30% deduction | Buyer gets | Requested | Time left | Status | Actions |

**Time left column color coding:**
- 3 days > remaining > 1 day → green
- 1 day > remaining > 0 → amber (needs quick review)
- 0 = expired → red "O'tgan"

**Refund detail modal:**
- Order info: order number, product, purchase price, purchase date, delivery date, refund deadline
- Parties: buyer name, seller name
- Reason: text + category badge + evidence images
- Financial breakdown: order amount → 30% deduction (goes to seller) → 70% returned to buyer
- Admin note textarea
- Action buttons: [Reject] [Approve]

Uses `process_refund` RPC.

---

### Page 13: RegionsAdmin.tsx — Regions/Geography

**Route:** `/admin/regions`

**Layout:** 2-column (lg:grid-cols-2)

**Left column — Region list:**
All 14 regions + Tashkent city. Each: name | user count | seller count | order count | active toggle. Click → show detail in right column.

**Right column — Selected region detail:**
```
📍 Toshkent shahri (г. Ташкент)

Statistics:
  Users:              12,450
  Sellers:            340
  Bloggers:           45
  Orders (30 days):   8,200
  GMV (30 days):      2.4B so'm

[30-day orders chart — AreaChart]
```

---

### Page 14: PlatformConfig.tsx — Platform Configuration

**Route:** `/admin/config`

**Data:** `monetization_platform_settings` (singleton table, id=1)

**4 Tabs:**

**Tab 1 — Finance:**
- Platform commission % (default)
- CPV base rate (UZS per view)
- Blogger platform commission %
- Refund window (days)
- Refund deduction %
- Minimum withdrawal amount (UZS)
- Minimum product price (UZS)
- Per-category commission overrides
- Save button

**Tab 2 — System:**
- Maintenance mode: large toggle (red when on), message textarea
- App version: iOS min, Android min, force update toggle
- New user bonus amount
- Save button

**Tab 3 — Content:**
- Max product images
- Reels max duration (seconds)
- Max review length (characters)
- Profanity filter toggle
- Link to banned words management (→ /admin/reviews)
- Save button

**Tab 4 — SMS Templates:**
- Withdrawal SMS template (with {amount}, {code} placeholders)
- Refund SMS template (with {amount}, {status})
- Application approved template (with {type})
- Save button

---

## TASK 5: MODIFY EXISTING PAGES

### 5.1 Dashboard.tsx — Add Period Filter

**Current problem:** Only shows 30-day data.

**Solution:** Add period filter in header:
```
[7 kun] [30 kun] [90 kun] [Custom ▾]
```

All stats and charts recalculate based on selected period.
State: `const [period, setPeriod] = useState<7|30|90|'custom'>(30)`
Custom: date range picker (start date, end date).

### 5.2 OrdersAdmin.tsx — Status Update

**Current problem:** No way to change order status from admin panel.

**Solution:** Make status badge a clickable dropdown:
```
[Shipped ▾]
  ├─ Pending
  ├─ Processing
  ├─ Shipped      ← current
  ├─ Delivered
  └─ Cancelled
```
On select: `supabase.from('orders').update({ status: newStatus }).eq('id', orderId)`
Show toast: "Buyurtma holati yangilandi"

### 5.3 UsersList.tsx — Region Filter + Bulk Actions

Add:
- Region filter dropdown (from `regions` table)
- Checkbox on each row for bulk selection
- Bulk action buttons: "Bloklash" | "Aktivlashtirish" (for selected users)

### 5.4 StoreProfile.tsx — Remove Message, Full-Width Follow

(See Task 0.1 for full details)
- Remove all message-related code
- Make Follow/Subscribe button full-width (Instagram-style)

---

## TASK 6: SUPABASE REALTIME NOTIFICATIONS

Set up Supabase Realtime WebSocket subscriptions in the admin panel for live updates:

**Channels to subscribe to:**
1. `orders` — new orders, status changes → update Dashboard stats + OrdersAdmin list
2. `refunds` — new refund requests → badge count on sidebar, toast notification
3. `withdrawals` — new/failed withdrawals → badge count, toast
4. `ad_campaigns` — new campaign requests → badge count
5. `role_applications` — new seller/blogger applications → badge count

**Implementation pattern:**
```tsx
useEffect(() => {
  const channel = supabase
    .channel('admin-orders')
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'orders'
    }, (payload) => {
      // Update local state or invalidate TanStack Query
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      toast.info('Yangi buyurtma kelib tushdi');
    })
    .subscribe();

  return () => { supabase.removeChannel(channel); };
}, []);
```

---

## TASK 7: DEPLOYMENT PREPARATION

### Frontend → Vercel
- Ensure `vite.config.ts` has correct build settings
- All environment variables set in Vercel dashboard (not committed to code)
- `vercel.json` rewrites for SPA routing

### house-ai → Railway
- Python FastAPI service
- Environment variables in Railway dashboard
- Health check endpoint

### telegram-bot → Railway
- TypeScript + Grammy
- Environment variables in Railway dashboard

### Database → Supabase Cloud
- All migrations run in SQL Editor
- RLS policies verified
- Storage buckets created (banners, seller-documents)

---

## IMPLEMENTATION ORDER (37 STEPS)

```
STEP  FILE/ACTION                        DESCRIPTION
────  ─────────────────────────────────  ──────────────────────────────────
  1   .env / .gitignore                  Fix exposed credentials (Task 0.2)
  2   StoreProfile.tsx                   Remove user messaging (Task 0.1)
  3   App.tsx                            Remove /messages route (Task 0.1)
  4   025_categories.sql                 Categories table + RPC
  5   026_promo_codes.sql                Promo codes + validation RPC
  6   027_flash_sales.sql                Flash sale tables
  7   028_banners.sql                    Banner table
  8   029_withdrawals.sql                Withdrawals + SMS RPC
  9   030_refunds.sql                    Refunds + process RPC
 10   031_regions.sql                    Regions + seed data
 11   032_banned_words.sql               Profanity filter + trigger
 12   033_seller_documents.sql           Seller documents
 13   034_product_reviews_extend.sql     Review moderation columns
 14   035_platform_config_extend.sql     Platform config extension
 15   migrate_product_categories()       Run migration function
 16   AdminSidebar.tsx                   Update sidebar navigation
 17   App.tsx                            Add 14 new routes + lazy imports
 18   SellersAdmin.tsx                   Sellers list page
 19   SellerDetail.tsx                   Seller detail (6 tabs)
 20   CategoriesAdmin.tsx                Categories (2-panel tree)
 21   ReviewsAdmin.tsx                   Reviews + banned words
 22   PromoCodesAdmin.tsx                Promo codes CRUD
 23   FlashSalesAdmin.tsx                Flash sales + countdown
 24   BannersAdmin.tsx                   Banners + preview + drag
 25   BloggersAdmin.tsx                  Bloggers list
 26   BloggerDetail.tsx                  Blogger detail (5 tabs)
 27   AdCampaignsAdmin.tsx               Ad campaigns management
 28   WithdrawalsAdmin.tsx               Withdrawal monitoring
 29   RefundsAdmin.tsx                   Refund management
 30   RegionsAdmin.tsx                   Region analytics
 31   PlatformConfig.tsx                 Platform settings (4 tabs)
 32   Dashboard.tsx                      Add period filter
 33   OrdersAdmin.tsx                    Status update dropdown
 34   UsersList.tsx                      Region filter + bulk actions
 35   Realtime subscriptions             WebSocket channels setup
 36   Storage buckets                    Create banners + seller-documents
 37   Final QA                           TypeScript check, build, test all routes
```

---

## CODE QUALITY CHECKLIST

```
1. READ BEFORE WRITE
   Always read existing files before modifying.
   Study import patterns, component structures, naming conventions.

2. ZERO ERRORS
   - TypeScript errors: 0
   - Runtime errors: 0
   - Console warnings: 0
   - Avoid "any" types (allowed for Supabase responses only)

3. CLEAN CODE
   - Professional, readable code
   - Each function does one thing
   - No over-abstraction — simple and clear
   - Server state: TanStack Query | Client state: useState

4. PERFORMANCE
   - Large lists: ALWAYS server-side pagination (.range() + count:'exact')
   - Query: staleTime: 60_000 (1 minute cache)
   - Images: loading="lazy"
   - Search debounce: 300ms

5. RESPONSIVE
   - Desktop table: hidden lg:block
   - Mobile list: lg:hidden
   - Modals: full screen on mobile, centered on desktop

6. SECURITY
   - RLS policy on every new table
   - Input sanitization (prevent XSS)
   - Parameterized queries only (Supabase handles this)

7. UX
   - Loading: skeleton shimmer (animate-pulse)
   - Empty state: icon + text + action button
   - Error: toast.error() + retry button
   - Confirm modal: for all destructive actions

8. CONSISTENCY
   - Reuse existing components: AdminPagination, ExportModal, StatsCard
   - Use existing design tokens (colors, radii, spacing)
   - Import order: react → external libs → internal → components → utils
```

---

## SUPABASE SQL EDITOR EXECUTION ORDER

Run migrations sequentially in Supabase SQL Editor:

```
ORDER:
1.  025_categories.sql        — Run first, then call migrate_product_categories()
2.  026_promo_codes.sql
3.  027_flash_sales.sql
4.  028_banners.sql
5.  029_withdrawals.sql
6.  030_refunds.sql
7.  031_regions.sql
8.  032_banned_words.sql
9.  033_seller_documents.sql
10. 034_product_reviews_extend.sql
11. 035_platform_config_extend.sql

THEN: SELECT migrate_product_categories();
```

**Create Supabase Storage buckets:**
1. `banners` — public read, admin write
2. `seller-documents` — private, admin-only read

---

## FINAL VERIFICATION CHECKLIST

Before considering the project complete:

- [ ] All 11 database migrations executed successfully
- [ ] `migrate_product_categories()` ran without errors
- [ ] Storage buckets created (banners, seller-documents)
- [ ] User-to-user messaging completely removed from StoreProfile
- [ ] `/messages` route removed for regular users
- [ ] Follow button is full-width on StoreProfile
- [ ] `.env` in `.gitignore`, `.env.example` created
- [ ] AdminSidebar updated with all new sections
- [ ] All 14 new routes added to App.tsx
- [ ] All 14 new pages built and rendering correctly
- [ ] Dashboard period filter working
- [ ] OrdersAdmin status update dropdown working
- [ ] UsersList region filter + bulk actions working
- [ ] Realtime subscriptions set up for orders, refunds, withdrawals, campaigns, applications
- [ ] `npm run build` — zero TypeScript errors
- [ ] All pages tested on mobile viewport (375px)
- [ ] All pages tested on desktop viewport (1440px)
- [ ] ExportModal working on all pages with data
- [ ] Server-side pagination working on all list pages
- [ ] Empty states showing correctly when no data
- [ ] Loading skeletons showing during data fetch
- [ ] All destructive actions have confirm modals
- [ ] No `console.log` left in production code

---

---

# PART II: LEGAL AGREEMENTS & POLICIES

> All legal documents below must be written in **English** as the authoritative version. Uzbek and Russian translations will be provided as supplementary documents. Each agreement must be displayed to the user at the relevant point in the app (registration, seller application, blogger application, checkout, etc.) and the user must explicitly accept (checkbox + confirm button) before proceeding. Every acceptance must be logged with timestamp, user ID, document version, and IP address in a `legal_acceptances` database table.

---

## DATABASE: Legal Acceptances Table

**Migration 036: legal_acceptances.sql**

```sql
CREATE TABLE IF NOT EXISTS legal_acceptances (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  document_type   text NOT NULL CHECK (document_type IN (
    'terms_of_service',
    'privacy_policy',
    'seller_agreement',
    'blogger_agreement',
    'refund_policy',
    'escrow_terms',
    'community_guidelines',
    'ip_policy'
  )),
  document_version text NOT NULL,       -- e.g. '1.0.0', '1.1.0'
  accepted_at     timestamptz NOT NULL DEFAULT now(),
  ip_address      text,
  user_agent      text,
  revoked_at      timestamptz           -- NULL = still active
);

CREATE INDEX idx_legal_user ON legal_acceptances(user_id, document_type);
CREATE INDEX idx_legal_version ON legal_acceptances(document_type, document_version);

ALTER TABLE legal_acceptances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "legal_own" ON legal_acceptances FOR SELECT
  USING (user_id = auth.uid());
CREATE POLICY "legal_insert_own" ON legal_acceptances FOR INSERT
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "legal_admin" ON legal_acceptances FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
```

---

## DOCUMENT 1: TERMS OF SERVICE (Foydalanish shartlari)

**Version:** 1.0.0
**Displayed at:** User registration (mandatory acceptance)
**Admin page:** `/admin/config` → Tab 5: Legal Documents (version management, view acceptance stats)

```
HOUSE MOBILE — TERMS OF SERVICE

Last Updated: [DATE]
Effective Date: [DATE]
Document Version: 1.0.0

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. INTRODUCTION AND ACCEPTANCE

1.1. These Terms of Service ("Terms", "Agreement") constitute a legally
     binding agreement between you ("User", "you", "your") and House Mobile
     LLC ("House Mobile", "Platform", "we", "us", "our"), governing your
     access to and use of the House Mobile marketplace platform, including
     but not limited to the website, mobile application, APIs, and all
     related services (collectively, the "Service").

1.2. By creating an account, accessing, or using any part of the Service,
     you acknowledge that you have read, understood, and agree to be bound
     by these Terms in their entirety. If you do not agree to these Terms,
     you must not access or use the Service.

1.3. These Terms apply to all users of the Service, including but not
     limited to buyers, sellers, bloggers, visitors, and any other persons
     who access or use the Service in any capacity.

1.4. House Mobile reserves the right to update, modify, or replace any
     part of these Terms at any time. Users will be notified of material
     changes via push notification and email at least fourteen (14) calendar
     days before the changes take effect. Continued use of the Service
     after the effective date of any modifications constitutes acceptance
     of the updated Terms.

1.5. Supplementary agreements, including but not limited to the Privacy
     Policy, Seller Agreement, Blogger Agreement, Refund & Return Policy,
     Escrow & Payment Terms, Community Guidelines, and Intellectual
     Property Policy, form an integral part of these Terms and are
     incorporated herein by reference.


2. ELIGIBILITY AND ACCOUNT REGISTRATION

2.1. GENERAL USERS (BUYERS):
     There is no minimum age restriction for creating a buyer account on
     House Mobile. Users of any age may browse products, make purchases,
     and use general platform features. However, users under the age of 16
     are encouraged to use the platform under parental or guardian
     supervision. By using the Service, you represent that you have the
     legal capacity to enter into this Agreement, or that your parent or
     legal guardian has reviewed and accepted these Terms on your behalf.

2.2. SELLERS:
     To register as a seller on House Mobile, you must be at least sixteen
     (16) years of age. Users between the ages of 16 and 18 may register
     as sellers only with verifiable written consent from a parent or legal
     guardian. Seller applicants must provide accurate personal
     identification documents as specified in Section 3.

2.3. BLOGGERS:
     To register as a blogger on House Mobile, you must be at least sixteen
     (16) years of age. The same parental consent requirements as sellers
     apply to bloggers aged 16-17.

2.4. ACCOUNT CREATION:
     a) One phone number may be associated with only one (1) account.
        Attempting to create multiple accounts using the same phone number
        is prohibited and will result in account suspension.
     b) One email address may be associated with multiple accounts,
        however each account must have a unique phone number.
     c) Currently, accounts are created using phone number entry only.
        In future updates, SMS-based phone verification may be implemented,
        at which point users will be required to verify ownership of their
        phone number via a one-time SMS code.
     d) You are solely responsible for maintaining the confidentiality of
        your account credentials and for all activities that occur under
        your account.
     e) You must immediately notify House Mobile of any unauthorized use
        of your account or any other breach of security.
     f) House Mobile will not be liable for any loss or damage arising
        from your failure to maintain the security of your account.

2.5. ACCOUNT INFORMATION ACCURACY:
     You agree to provide accurate, current, and complete information
     during registration and to update such information as necessary.
     Providing false, misleading, or fraudulent information is grounds
     for immediate account termination.


3. USER DATA AND IDENTITY VERIFICATION

3.1. GENERAL USER DATA COLLECTED:
     Upon registration, the following information is collected:
     - Full legal name
     - Phone number (unique per account)
     - Profile photo (optional)
     - Username (optional)

3.2. SELLER IDENTITY VERIFICATION:
     Seller applicants must provide the following during the application
     process:
     a) Personal Information:
        - Full legal name (first name, last name, patronymic)
        - Date of birth
        - Phone number
        - Email address (optional)
        - Residential address (region, city, street, house/apartment)
     b) Identification Document:
        - Passport or national ID card (photograph of both sides)
        - Passport series and number
        - Date of issue and expiration
        - Issuing authority
     c) Business Information:
        - Store/business name
        - Business description
        - Product categories to be sold
        - Estimated monthly sales volume
        - Source of products (manufacturer, distributor, own production)
     d) Financial Information:
        - Bank card number for receiving payments
        - Card holder name
        - Bank name

     All seller identity documents are stored securely and reviewed by
     House Mobile administrators. False or fraudulent documents will
     result in immediate application rejection and a permanent ban from
     the platform.

3.3. BLOGGER IDENTITY VERIFICATION:
     Blogger applicants must provide:
     a) Full legal name
     b) Date of birth (must be 16+)
     c) Phone number
     d) Brief bio / content description
     e) Links to existing social media profiles (optional)
     f) Content category/niche

3.4. The application interface must be designed to be:
     - Clean, simple, and intuitive
     - Step-by-step (multi-step form, not one long page)
     - Mobile-friendly with large touch targets
     - Non-intimidating — collect maximum information without
       overwhelming the user
     - Fields organized logically: personal → business → documents
     - Clear progress indicators (Step 1 of 4, Step 2 of 4, etc.)


4. PLATFORM ROLE AND LIABILITY

4.1. House Mobile operates exclusively as an intermediary marketplace
     platform. House Mobile does not manufacture, own, store, ship, or
     sell any products listed on the platform. All products are listed,
     sold, and fulfilled by independent third-party sellers.

4.2. House Mobile does not guarantee, warrant, or endorse:
     a) The quality, safety, legality, or authenticity of any product
     b) The accuracy of product descriptions, images, or pricing
     c) The ability of sellers to complete transactions
     d) The ability of buyers to pay for purchases
     e) That any user's content is accurate, complete, or truthful

4.3. House Mobile's role is limited to:
     a) Providing the technological platform and infrastructure
     b) Facilitating communication between buyers and sellers
     c) Processing payments through escrow
     d) Providing dispute resolution services
     e) Enforcing platform rules and policies
     f) Moderating content as described in the Community Guidelines

4.4. TO THE MAXIMUM EXTENT PERMITTED BY LAW, House Mobile shall not be
     liable for any direct, indirect, incidental, special, consequential,
     or punitive damages arising out of or in connection with the use of
     the Service, including but not limited to damages for loss of profits,
     data, use, goodwill, or other intangible losses.


5. PROHIBITED ACTIVITIES

5.1. Users shall not:
     a) Create multiple accounts using the same phone number
     b) Use the Service for any illegal or unauthorized purpose
     c) Violate any applicable local, national, or international law
     d) Impersonate any person or entity, or falsely state or misrepresent
        your identity or affiliation
     e) Interfere with, disrupt, or attempt to gain unauthorized access to
        the Service, servers, or networks connected to the Service
     f) Upload, transmit, or distribute any viruses, malware, or other
        harmful code
     g) Engage in any form of automated data collection (scraping, bots)
        without explicit written permission
     h) Manipulate prices, reviews, ratings, or search results
     i) Engage in money laundering, fraud, or any other financial crime
     j) Harass, threaten, or intimidate other users
     k) Post or distribute spam, unsolicited advertisements, or
        promotional materials
     l) Attempt to circumvent any security measures or access controls
     m) Use the Service to distribute prohibited content as defined in
        the Community Guidelines

5.2. SELLER-SPECIFIC PROHIBITIONS:
     a) Listing products that are prohibited under Section 7
     b) Providing false or misleading product descriptions
     c) Artificially inflating prices or creating fake discounts
     d) Creating fake reviews or incentivizing fake reviews
     e) Shipping products that do not match the listing
     f) Failure to fulfill orders within the specified timeframe
     g) Operating multiple seller accounts
     h) Selling products without proper authorization or licensing

5.3. BLOGGER-SPECIFIC PROHIBITIONS:
     a) Publishing plagiarized or stolen content
     b) Creating misleading or deceptive content
     c) Using automated tools to inflate views, likes, or engagement
     d) Accepting external advertising without platform approval
     e) Publishing content that violates the Community Guidelines


6. ACCOUNT VIOLATIONS AND ENFORCEMENT

6.1. VIOLATION TIERS:
     House Mobile enforces a progressive disciplinary system:

     TIER 1 — WARNING:
     For first-time, minor violations (e.g., borderline content, minor
     policy infraction, accidental rule breaking):
     - Formal written warning sent via push notification and in-app message
     - Warning is permanently recorded on the user's account
     - The violating content is removed or corrected
     - User must acknowledge the warning within 72 hours

     TIER 2 — RESTRICTED ACCESS (7-DAY SUSPENSION):
     For second violations or more serious first offenses:
     - The user's account enters "restricted mode" for seven (7) calendar
       days
     - During restriction, the user CANNOT:
       * Post comments or reviews
       * Express opinions or rate products
       * List or sell products (sellers)
       * Upload videos or stories (bloggers)
       * Create new listings
       * Send any communications through the platform
     - During restriction, the user CAN:
       * Browse products and content
       * Complete existing orders (as buyer)
       * Fulfill existing orders (as seller)
       * Withdraw earned funds
     - A second warning is permanently recorded on the account

     TIER 3 — PERMANENT BAN:
     For third violations:
     - Account is permanently suspended
     - All active listings are removed
     - Pending seller earnings are held for 90 days to resolve any
       disputes, then released to the user's registered bank card
     - The user's phone number is blacklisted from creating new accounts
     - This action is irreversible

6.2. IMMEDIATE PERMANENT BAN (NO WARNINGS):
     The following violations result in immediate permanent ban without
     prior warnings:
     a) Fraud or attempted fraud of any kind
     b) Selling counterfeit, fake, or stolen goods
     c) Identity theft or use of fraudulent documents
     d) Distribution of illegal content (as defined by the laws of the
        Republic of Uzbekistan)
     e) Money laundering or financial crimes
     f) Severe harassment, threats of violence, or doxxing
     g) Attempting to hack, exploit, or compromise the platform
     h) Creating accounts to circumvent a previous ban
     i) Any activity that poses imminent danger to other users

6.3. APPEALS:
     Users who believe their account action was made in error may submit
     an appeal through the in-app support system within thirty (30) days
     of the action. Appeals are reviewed by a senior administrator and a
     final decision is communicated within fourteen (14) business days.
     The decision on appeal is final and binding.


7. PROHIBITED PRODUCTS AND CONTENT

7.1. The following products are strictly prohibited from being listed or
     sold on House Mobile:

     WEAPONS AND DANGEROUS ITEMS:
     - Firearms, ammunition, and explosives
     - Knives and bladed weapons (except kitchen/utility knives)
     - Pepper spray, tasers, and self-defense weapons
     - Military equipment and tactical gear
     - Fireworks and pyrotechnics

     DRUGS AND SUBSTANCES:
     - Narcotic drugs and psychotropic substances
     - Prescription medications (without proper licensing)
     - Anabolic steroids
     - Drug paraphernalia
     - Substances that mimic the effects of illegal drugs

     ADULT CONTENT:
     - Pornographic materials of any kind
     - Sex toys and adult novelty items
     - Explicit or sexually suggestive content involving minors

     COUNTERFEIT AND UNAUTHORIZED:
     - Counterfeit branded products (fake Nike, Adidas, Apple, etc.)
     - Unauthorized replicas or knockoffs
     - Products that infringe on trademarks, patents, or copyrights
     - Pirated software, media, or digital content

     LIVING BEINGS:
     - Live animals (any species)
     - Animal parts (ivory, fur from endangered species)
     - Human organs, blood, or bodily fluids
     - Human remains

     RESTRICTED AND REGULATED:
     - Tobacco products and e-cigarettes
     - Alcohol and alcoholic beverages
     - Gambling equipment and lottery tickets
     - Government-issued documents (IDs, passports, diplomas)
     - Currency (counterfeit or real) and financial instruments
     - Classified or confidential information

     OFF-PLATFORM ITEMS:
     - Products and content that do not fit the platform's categories
       and theme (House Mobile focuses on electronics, gadgets, and
       related accessories)
     - Services (House Mobile is a product marketplace, not a service
       marketplace)
     - Real estate
     - Vehicles (cars, motorcycles, etc.)

7.2. House Mobile reserves the right to remove any product listing that
     it deems, in its sole discretion, to be inappropriate, offensive,
     illegal, or otherwise in violation of these Terms, even if the
     product is not explicitly listed in Section 7.1.

7.3. Sellers who list prohibited products will face enforcement action
     as described in Section 6.


8. DISPUTE RESOLUTION

8.1. All disputes arising from or relating to the use of the Service
     shall be resolved exclusively through House Mobile's internal dispute
     resolution process. Users agree to submit all disputes to House Mobile
     administration for resolution before pursuing any external remedies.

8.2. DISPUTE RESOLUTION PROCESS:
     a) The aggrieved party submits a dispute through the in-app support
        system, providing all relevant details, evidence (screenshots,
        photos), and a description of the desired resolution.
     b) House Mobile assigns a support administrator to the case within
        twenty-four (24) hours.
     c) The administrator reviews the dispute, contacts both parties if
        necessary, and examines all available evidence.
     d) A decision is rendered within seven (7) business days of the
        dispute submission.
     e) Both parties are notified of the decision via push notification
        and in-app message.

8.3. BINDING DECISION:
     The administrator's decision is final and binding on both parties
     within the scope of the platform. Financial adjustments (refunds,
     credits, etc.) are executed automatically upon decision.

8.4. EXTERNAL REMEDIES:
     Nothing in these Terms prevents any party from seeking remedies
     available under the laws of the Republic of Uzbekistan through the
     appropriate courts. However, users agree to exhaust the internal
     dispute resolution process before initiating legal proceedings.


9. MODIFICATIONS TO THE SERVICE

9.1. House Mobile reserves the right to modify, suspend, or discontinue
     any part of the Service at any time, with or without notice.

9.2. House Mobile shall not be liable to you or any third party for any
     modification, suspension, or discontinuance of the Service.


10. TERMINATION

10.1. You may terminate your account at any time by contacting support
      or through account settings.

10.2. Upon termination:
      a) Your account will be deactivated
      b) Your profile will no longer be visible to other users
      c) Any pending transactions must be completed before termination
      d) Seller/blogger earnings will be processed within 30 days
      e) Personal data will be retained for 30 days, then deleted
         (except financial records retained for 5 years per legal
         requirements)

10.3. House Mobile may terminate your account at any time for violation
      of these Terms, as described in Section 6.


11. GOVERNING LAW

11.1. These Terms shall be governed by and construed in accordance with
      the laws of the Republic of Uzbekistan.

11.2. Any legal proceedings arising out of these Terms shall be brought
      in the courts of the Republic of Uzbekistan.


12. CONTACT INFORMATION

For questions or concerns about these Terms of Service:
- In-app: Support → Help Center
- Email: legal@housemobile.uz
- Phone: [Support phone number]
- Address: [Company legal address, Uzbekistan]

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

By clicking "I Accept" or by using the Service, you acknowledge that
you have read, understood, and agree to be bound by these Terms of
Service and all incorporated policies.

[  ] I have read and agree to the Terms of Service
                                            [Accept and Continue]
```

---

## DOCUMENT 2: PRIVACY POLICY (Maxfiylik siyosati)

**Version:** 1.0.0
**Displayed at:** User registration (mandatory acceptance, shown together with Terms of Service)
**Admin page:** `/admin/config` → Tab 5: Legal Documents

```
HOUSE MOBILE — PRIVACY POLICY

Last Updated: [DATE]
Effective Date: [DATE]
Document Version: 1.0.0

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. INTRODUCTION

1.1. This Privacy Policy ("Policy") describes how House Mobile LLC
     ("House Mobile", "we", "us", "our") collects, uses, stores,
     shares, and protects your personal information when you use the
     House Mobile marketplace platform, including the website, mobile
     application, and all related services (the "Service").

1.2. This Policy is issued in compliance with the Law of the Republic
     of Uzbekistan "On Personal Data" (No. ZRU-547, dated July 2, 2019)
     and other applicable data protection legislation.

1.3. By using the Service, you consent to the collection and use of your
     personal data as described in this Policy.


2. INFORMATION WE COLLECT

2.1. INFORMATION YOU PROVIDE DIRECTLY:

     a) Account Registration Data:
        - Full legal name (first name, last name)
        - Phone number (mandatory, unique per account)
        - Email address (optional)
        - Profile photo (optional)
        - Username (optional)

     b) Seller Application Data (in addition to above):
        - Full legal name including patronymic
        - Date of birth
        - Residential address (region, city, street, house/apartment)
        - Passport/ID number, series, issue date, expiration, issuing
          authority
        - Passport/ID photograph (both sides)
        - Store/business name and description
        - Product categories and estimated sales volume
        - Product source information
        - Bank card number, card holder name, bank name

     c) Blogger Application Data:
        - Full legal name
        - Date of birth
        - Bio and content description
        - Social media profile links
        - Content category/niche

     d) Transaction Data:
        - Purchase history (products, prices, dates, quantities)
        - Shipping addresses
        - Payment method details (tokenized, we do not store full
          card numbers)
        - Refund and dispute history

     e) Content You Create:
        - Product listings (titles, descriptions, images, videos)
        - Reviews and ratings
        - Stories and reels
        - Comments and messages to support

     f) Support Communications:
        - Messages sent to customer support
        - Feedback and survey responses

2.2. INFORMATION COLLECTED AUTOMATICALLY:

     a) Device Information:
        - Device type, model, and manufacturer
        - Operating system and version
        - Unique device identifiers (device ID, advertising ID)
        - Screen resolution and browser type

     b) Usage Data:
        - Pages and products viewed
        - Search queries
        - Time spent on pages
        - Click patterns and navigation paths
        - Features used and frequency of use
        - App version and crash reports

     c) Network Information:
        - IP address
        - Internet service provider
        - Connection type (Wi-Fi, mobile data)

     d) Location Data:
        - Approximate location based on IP address (always collected)
        - Precise GPS location (only with explicit user permission,
          used for delivery address suggestions and regional analytics)

     e) Cookies and Tracking Technologies:
        - Authentication cookies (session management)
        - Analytics cookies (Google Analytics, Mixpanel, or equivalent)
        - Advertising tracking identifiers
        - Local storage and session storage data

2.3. INFORMATION FROM THIRD PARTIES:

     a) Payment processors (transaction status, payment confirmation)
     b) SMS verification services (verification status)
     c) Social media platforms (if user links social accounts)


3. HOW WE USE YOUR INFORMATION

3.1. We use your personal data for the following purposes:

     a) SERVICE PROVISION:
        - Creating and managing your account
        - Processing transactions and payments
        - Facilitating communication between buyers and sellers
        - Providing customer support
        - Sending order updates and delivery notifications

     b) PLATFORM IMPROVEMENT:
        - Analyzing usage patterns to improve the Service
        - Developing new features and functionality
        - Debugging and fixing technical issues
        - Conducting internal research and analytics

     c) SAFETY AND SECURITY:
        - Verifying user identities (sellers and bloggers)
        - Detecting and preventing fraud, abuse, and violations
        - Enforcing our Terms of Service and policies
        - Protecting the rights, property, and safety of users

     d) PERSONALIZATION:
        - Customizing product recommendations
        - Personalizing search results
        - Tailoring content and advertisements
        - Providing region-specific features and pricing

     e) COMMUNICATIONS:
        - Sending push notifications about orders and updates
        - Sending email notifications about account activities
        - Sending marketing and promotional communications
          (with user consent, opt-out available)
        - Notifying users of policy changes

     f) LEGAL COMPLIANCE:
        - Complying with applicable laws and regulations
        - Responding to lawful requests from government authorities
        - Maintaining financial records as required by law

     g) STATISTICAL AND ANALYTICAL PURPOSES:
        - Aggregated, anonymized analytics for business decisions
        - Regional usage statistics
        - Market trend analysis
        - Platform performance metrics
        Seller personal data (passport information, personal details)
        may be used in aggregated, anonymized form for statistical
        analysis and platform improvement purposes.


4. HOW WE SHARE YOUR INFORMATION

4.1. We share your personal data only with your consent and only with
     the following categories of third parties, solely for the purposes
     of providing the Service:

     a) PAYMENT PROCESSORS:
        - Click, Payme, Uzcard, and other payment service providers
        - Shared data: transaction amounts, card tokens, user ID
        - Purpose: processing payments, refunds, and withdrawals

     b) SMS SERVICE PROVIDERS:
        - Shared data: phone number, verification codes
        - Purpose: phone verification, withdrawal confirmation,
          order notifications

     c) DELIVERY SERVICES (future integration):
        - Shared data: recipient name, delivery address, phone number,
          order details
        - Purpose: order fulfillment and delivery tracking

4.2. We DO NOT sell, rent, or trade your personal data to third parties
     for their own marketing or advertising purposes.

4.3. We may disclose your information if required by law, court order,
     or government request, or if we believe disclosure is necessary to:
     a) Comply with legal obligations
     b) Protect the rights, property, or safety of House Mobile, its
        users, or the public
     c) Detect, prevent, or address fraud, security, or technical issues


5. DATA RETENTION

5.1. ACTIVE ACCOUNTS:
     Personal data is retained for as long as your account remains active
     and you continue to use the Service.

5.2. DELETED ACCOUNTS:
     Upon account deletion:
     a) Profile data (name, avatar, username, bio) is deleted within
        thirty (30) calendar days
     b) Reviews and public content are anonymized (author shown as
        "Deleted User") but the content itself is retained
     c) Transaction and order history is retained for the duration
        required by law

5.3. FINANCIAL RECORDS:
     Financial transaction records, invoices, payment details, and tax-
     related information are retained for a minimum of five (5) years
     after the transaction date, as required by the tax legislation of
     the Republic of Uzbekistan.

5.4. LEGAL HOLDS:
     If data is subject to a legal hold, investigation, or dispute, it
     will be retained until the matter is fully resolved, regardless of
     the retention periods stated above.

5.5. SELLER DOCUMENTS:
     Passport and identification documents submitted by sellers are
     retained for the duration of the seller's active status plus one
     (1) year after account deactivation or seller role removal.


6. DATA SECURITY

6.1. We implement industry-standard technical and organizational security
     measures to protect your personal data, including:
     a) Encryption of data in transit (TLS/SSL)
     b) Encryption of sensitive data at rest
     c) Access controls and authentication mechanisms
     d) Regular security audits and vulnerability assessments
     e) Employee access limited to need-to-know basis
     f) Secure data centers provided by Supabase (cloud infrastructure)

6.2. Despite our security measures, no method of transmission over the
     Internet or electronic storage is 100% secure. We cannot guarantee
     absolute security of your data.

6.3. In the event of a data breach that affects your personal data, we
     will notify affected users within seventy-two (72) hours of
     discovering the breach, in accordance with applicable law.


7. YOUR RIGHTS

7.1. Under applicable data protection laws, you have the following rights:

     a) RIGHT TO ACCESS:
        You may request a copy of all personal data we hold about you.
        This can be done through Profile → Settings → Download My Data.
        The data export will be provided in a machine-readable format
        (JSON or CSV) within seven (7) business days.

     b) RIGHT TO CORRECTION:
        You may update or correct your personal data at any time through
        your account settings or by contacting support.

     c) RIGHT TO DELETION:
        You may request deletion of your account and associated personal
        data. Deletion will be completed within thirty (30) days, subject
        to the retention requirements in Section 5.

     d) RIGHT TO RESTRICT PROCESSING:
        You may request that we limit the processing of your data in
        certain circumstances.

     e) RIGHT TO OBJECT:
        You may object to the processing of your data for marketing
        purposes at any time by adjusting notification settings or
        contacting support.

     f) RIGHT TO WITHDRAW CONSENT:
        You may withdraw consent for data processing at any time. Note
        that withdrawing consent may affect your ability to use certain
        features of the Service.

7.2. To exercise any of these rights, contact us through:
     - In-app: Profile → Settings → Privacy
     - Email: privacy@housemobile.uz

7.3. We will respond to all rights requests within fourteen (14) business
     days.


8. CHILDREN'S PRIVACY

8.1. House Mobile does not have a minimum age requirement for general
     account creation. However, we are committed to protecting the
     privacy of children.

8.2. We do not knowingly collect sensitive personal data from users under
     the age of 16 beyond what is necessary for basic account functionality
     (name, phone number, profile photo).

8.3. Seller and blogger features require users to be at least 16 years
     old and involve additional identity verification.

8.4. If we become aware that we have collected personal data from a child
     under 13 without parental consent, we will take steps to delete that
     information promptly.


9. INTERNATIONAL DATA TRANSFERS

9.1. Your data is stored on servers operated by Supabase, which may be
     located outside the Republic of Uzbekistan.

9.2. When data is transferred internationally, we ensure adequate
     safeguards are in place, including contractual obligations with
     our service providers.


10. CHANGES TO THIS POLICY

10.1. We may update this Privacy Policy from time to time. Users will be
      notified of material changes via push notification and email at
      least fourteen (14) calendar days before the changes take effect.

10.2. The "Last Updated" date at the top of this Policy indicates when
      it was most recently revised.


11. CONTACT INFORMATION

Data Protection Officer:
- Email: privacy@housemobile.uz
- Phone: [Support phone number]
- Address: [Company legal address, Uzbekistan]

Supervisory Authority:
- State Inspectorate for Supervision of Communications,
  Informatization and Telecommunications Technologies
  of the Republic of Uzbekistan

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

[  ] I have read and agree to the Privacy Policy
                                            [Accept and Continue]
```

---

## DOCUMENT 3: SELLER AGREEMENT (Sotuvchi shartnomasi)

**Version:** 1.0.0
**Displayed at:** Seller application form (Step 4: Review & Accept, before final submission)
**Must accept before:** Application is submitted for review

```
HOUSE MOBILE — SELLER AGREEMENT

Last Updated: [DATE]
Effective Date: [DATE]
Document Version: 1.0.0

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. PARTIES AND SCOPE

1.1. This Seller Agreement ("Agreement") is entered into between you
     ("Seller", "you", "your") and House Mobile LLC ("House Mobile",
     "Platform", "we", "us"), establishing the terms and conditions
     under which you may list and sell products on the House Mobile
     marketplace platform.

1.2. This Agreement supplements and is subject to the House Mobile
     Terms of Service, which are incorporated herein by reference.
     In the event of any conflict between this Agreement and the Terms
     of Service, the more specific provision shall prevail.

1.3. By submitting a seller application and clicking "I Accept", you
     agree to be bound by this Agreement in its entirety.


2. ELIGIBILITY AND REGISTRATION

2.1. MINIMUM AGE:
     You must be at least sixteen (16) years of age to register as a
     seller. If you are between 16 and 18 years of age, you must have
     verifiable written consent from a parent or legal guardian.

2.2. SELLER TYPE:
     Currently, House Mobile accepts only individual sellers (jismoniy
     shaxs). Business entities (YaTT, OOO/MChJ) may be supported in
     future updates.

2.3. REQUIRED DOCUMENTATION:
     To complete the seller registration, you must provide:

     a) Personal Identification:
        - Full legal name (first name, last name, patronymic)
        - Date of birth
        - Passport or national ID card:
          * Clear photograph of the front side
          * Clear photograph of the back side
          * Passport series and number
          * Date of issue
          * Date of expiration
          * Issuing authority
        - Residential address:
          * Region/viloyat
          * City/district
          * Street name
          * House number
          * Apartment number (if applicable)
          * Postal code

     b) Business Information:
        - Store name (will be displayed publicly)
        - Store description (what you sell, your specialization)
        - Product categories you intend to sell
        - Estimated number of products to list
        - Estimated monthly sales volume (in UZS)
        - Source of products:
          * Own production/manufacturing
          * Authorized distributor
          * Wholesale purchase
          * Import
          * Other (specify)

     c) Financial Information:
        - Bank card number (for receiving payments)
        - Card holder name (must match seller identity)
        - Bank name
        - Note: Card information is used solely for disbursement of
          seller earnings. House Mobile does not store full card
          numbers in plain text.

2.4. VERIFICATION PROCESS:
     a) Submitted documents are reviewed by House Mobile administrators
        within five (5) business days.
     b) House Mobile may request additional documentation or
        clarification during the review process.
     c) Applications may be approved, rejected, or placed on hold
        pending additional information.
     d) Approved sellers receive notification via push notification
        and can immediately begin listing products.
     e) Rejected applicants are notified of the reason and may reapply
        after thirty (30) days, addressing the stated concerns.

2.5. FALSE DOCUMENTATION:
     Providing false, forged, or fraudulent identification documents
     or business information will result in:
     a) Immediate rejection of the seller application
     b) Permanent ban from the platform (all accounts)
     c) Referral to law enforcement authorities if criminal fraud is
        suspected
     d) Forfeiture of any pending earnings


3. PRODUCT LISTINGS

3.1. LISTING REQUIREMENTS:
     All product listings must include:
     a) Accurate product title in Uzbek language
     b) Detailed product description (materials, dimensions, features)
     c) At least one (1) clear product photograph
     d) Accurate pricing in UZS (Uzbek soʻm)
     e) Correct product category
     f) Available quantity/stock information
     g) Condition (new or used, if applicable)

3.2. LISTING ACCURACY:
     a) All product information must be truthful and not misleading
     b) Product photographs must accurately represent the actual product
     c) Prices must include all applicable charges (excluding delivery)
     d) Discounts and promotions must reflect genuine price reductions
        (inflating original prices to create false discounts is prohibited)

3.3. PROHIBITED PRODUCTS:
     Sellers must not list products prohibited under Section 7 of the
     Terms of Service. Additionally, sellers must not list:
     a) Products they do not currently possess or cannot fulfill
     b) Products that require special licenses or permits unless the
        seller holds such documentation
     c) Products subject to recall or safety warnings
     d) Products that violate any applicable laws of the Republic of
        Uzbekistan

3.4. CONTENT OWNERSHIP:
     a) You retain full copyright and intellectual property rights over
        all content (photographs, descriptions, videos) you upload to
        the platform.
     b) By uploading content, you grant House Mobile a non-exclusive,
        worldwide, royalty-free, transferable license to use, reproduce,
        display, distribute, and modify your content solely for the
        purposes of operating, promoting, and improving the Service.
     c) This license survives account termination only for content that
        has been shared, reposted, or used in completed transactions.
     d) You represent and warrant that you own or have the necessary
        rights to all content you upload, and that such content does not
        infringe on any third party's rights.


4. PRICING AND COMMISSIONS

4.1. PRODUCT PRICING:
     a) Sellers set their own product prices in UZS
     b) The minimum product price is determined by the platform
        configuration (currently 1,000 UZS) and may be adjusted
     c) Prices displayed to buyers include the seller's set price;
        delivery fees are calculated separately

4.2. PLATFORM COMMISSION:
     a) House Mobile charges a commission on each completed sale
     b) The default commission rate is set in the platform configuration
        (currently 10%) and may vary by product category
     c) Commission is calculated on the total product price (excluding
        delivery fees)
     d) Commission is automatically deducted from the seller's earnings
        before disbursement

4.3. COMMISSION CHANGES:
     a) House Mobile reserves the right to modify commission rates at
        any time
     b) Sellers will be notified of commission rate changes at least
        seven (7) calendar days before the new rate takes effect
     c) Notification will be sent via push notification and email
     d) If a seller disagrees with the new commission rate, they may
        terminate their seller account as described in Section 9
     e) Continuing to sell after the effective date constitutes
        acceptance of the new rate

4.4. CATEGORY-SPECIFIC COMMISSION:
     Different product categories may have different commission rates.
     The applicable rate for each category is visible in the seller
     dashboard and may be viewed at any time.


5. ORDERS AND FULFILLMENT

5.1. ORDER ACCEPTANCE:
     a) When a buyer places an order, the seller receives a notification
     b) Sellers must acknowledge the order within twenty-four (24) hours
     c) Failure to acknowledge orders may result in automatic cancellation
        and negative impact on seller metrics

5.2. FULFILLMENT OBLIGATIONS:
     a) Sellers must ship products within the timeframe specified at
        the time of listing (default: 3 business days)
     b) Products shipped must exactly match the listing (description,
        images, specifications)
     c) Products must be adequately packaged to prevent damage during
        transit
     d) Sellers must provide tracking information when available

5.3. CANCELLATION BY SELLER:
     a) Sellers may cancel an order before shipment with a valid reason
     b) Frequent cancellations (more than 10% of orders) will trigger
        a review and may result in account restrictions
     c) Cancellation after shipment requires mutual agreement with the
        buyer and platform approval


6. PAYMENTS AND WITHDRAWALS

6.1. ESCROW SYSTEM:
     a) All buyer payments are held in escrow by House Mobile
     b) Funds flow: Buyer pays → Escrow hold → Product delivered →
        3-day refund window expires → Funds released to seller balance
     c) Sellers do not receive payment until the refund window has
        closed without a refund request

6.2. SELLER BALANCE:
     a) Completed transaction amounts (minus commission) are credited
        to the seller's platform balance
     b) The seller balance is visible in the seller dashboard in
        real-time

6.3. WITHDRAWAL PROCESS:
     a) Sellers may withdraw any amount from their balance via SMS
        verification
     b) Withdrawal steps:
        1. Seller initiates withdrawal request (amount + card number)
        2. SMS verification code is sent to seller's registered phone
        3. Seller enters the code within 5 minutes
        4. For amounts up to 1,000,000 UZS: withdrawal is processed
           automatically
        5. For amounts exceeding 1,000,000 UZS: withdrawal requires
           administrator approval (admin reviews and approves/rejects
           within 1-3 business days)
     c) Processing time: 1-3 business days after verification/approval
     d) Funds are transferred to the bank card registered in the
        seller's profile

6.4. WITHDRAWAL HOLDS:
     House Mobile may place a temporary hold on withdrawals if:
     a) There are unresolved disputes or refund requests
     b) Suspicious activity is detected on the account
     c) The seller's identity verification is under review
     d) A legal hold or government request requires it

6.5. CURRENCY:
     All transactions, balances, and withdrawals are in UZS (Uzbek soʻm).


7. REFUNDS AND RETURNS

7.1. Sellers are subject to the House Mobile Refund & Return Policy
     (Document 5).

7.2. KEY POINTS FOR SELLERS:
     a) Buyers have three (3) calendar days after delivery to request
        a refund
     b) If a refund is approved:
        - 70% of the order amount is returned to the buyer
        - 30% of the order amount is retained by the seller as
          compensation for fulfillment costs
     c) For damaged or defective products, the support team determines
        the refund split (100% buyer refund or standard 30% seller
        retention)
     d) Refund decisions are made by House Mobile support and are
        binding on both parties

7.3. RETURN SHIPPING:
     a) The buyer is responsible for return shipping costs unless the
        product was damaged, defective, or did not match the listing
     b) In cases of seller fault (wrong item, damaged, not as
        described), the seller bears all return shipping costs


8. PRODUCT QUALITY AND RESPONSIBILITY

8.1. SELLER RESPONSIBILITY:
     The seller is fully responsible for:
     a) The quality, safety, and legality of all products listed
     b) The accuracy of all product descriptions and images
     c) Compliance with applicable product safety standards
     d) Providing any required product documentation (warranties,
        certificates of conformity, user manuals)

8.2. PLATFORM INSPECTION RIGHT:
     a) House Mobile reserves the right to inspect, test, or request
        samples of any product listed on the platform
     b) If a product is found to be unsafe, counterfeit, or not as
        described, House Mobile may remove the listing and take
        enforcement action
     c) Sellers must cooperate with any inspection requests within
        five (5) business days

8.3. PRODUCT LIABILITY:
     a) The seller bears full liability for any harm, damage, or loss
        caused by their products
     b) House Mobile is not liable for product defects, injuries, or
        damages resulting from products sold by sellers
     c) Sellers agree to indemnify and hold harmless House Mobile from
        any claims arising from their products


9. ACCOUNT TERMINATION

9.1. VOLUNTARY TERMINATION:
     a) Sellers may terminate their seller status at any time by
        submitting a request through the seller dashboard
     b) A thirty (30) calendar day notice period is required
     c) During the notice period:
        - All existing orders must be fulfilled or cancelled with
          buyer agreement
        - No new listings may be created
        - Existing listings will be gradually delisted
     d) After the notice period:
        - All remaining earnings will be processed for withdrawal
        - Seller status is removed from the account
        - The user account remains active as a regular buyer

9.2. INVOLUNTARY TERMINATION:
     House Mobile may terminate seller status immediately for:
     a) Violations described in Section 6 of the Terms of Service
     b) Repeated quality complaints (more than 20% negative reviews)
     c) Consistent failure to fulfill orders
     d) Fraudulent activity of any kind
     e) Providing false or fraudulent documentation

9.3. POST-TERMINATION:
     a) Pending earnings are held for ninety (90) days to resolve any
        outstanding disputes or refund requests
     b) After the 90-day period, remaining earnings are disbursed to
        the seller's registered bank card
     c) Product listings are permanently removed
     d) Seller data is retained as described in the Privacy Policy


10. REPRESENTATIONS AND WARRANTIES

10.1. By accepting this Agreement, you represent and warrant that:
      a) All information provided is accurate, current, and complete
      b) You have the legal right to sell the products you list
      c) Your products comply with all applicable laws and regulations
      d) You will fulfill all orders promptly and accurately
      e) You will respond to buyer inquiries within 24 hours
      f) You will maintain adequate inventory for listed products
      g) You understand and accept the commission structure
      h) You are at least 16 years of age (with parental consent if
         under 18)


11. LIMITATION OF LIABILITY

11.1. House Mobile's total liability to the seller under this Agreement
      shall not exceed the total commissions paid by the seller in the
      twelve (12) months preceding the claim.

11.2. House Mobile shall not be liable for:
      a) Loss of sales or business opportunities
      b) Service interruptions or downtime
      c) Actions of buyers or other users
      d) Changes in market conditions or competition


12. GOVERNING LAW

12.1. This Agreement is governed by the laws of the Republic of
      Uzbekistan.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

By clicking "I Accept", you confirm that you have read, understood,
and agree to all terms of this Seller Agreement, and that all
information provided in your application is truthful and accurate.

[  ] I have read and agree to the Seller Agreement
[  ] I confirm that all information provided is accurate and I am at
     least 16 years of age

                                    [Submit Application]
```

---

## DOCUMENT 4: BLOGGER AGREEMENT (Blogger shartnomasi)

**Version:** 1.0.0
**Displayed at:** Blogger application form (final step, before submission)
**Must accept before:** Application is submitted for review

```
HOUSE MOBILE — BLOGGER AGREEMENT

Last Updated: [DATE]
Effective Date: [DATE]
Document Version: 1.0.0

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. PARTIES AND SCOPE

1.1. This Blogger Agreement ("Agreement") is entered into between you
     ("Blogger", "Content Creator", "you", "your") and House Mobile LLC
     ("House Mobile", "Platform", "we", "us"), establishing the terms
     under which you may create content, participate in the monetization
     program, and earn revenue on the House Mobile platform.

1.2. This Agreement supplements the Terms of Service, which are
     incorporated herein by reference.


2. ELIGIBILITY

2.1. MINIMUM AGE:
     You must be at least sixteen (16) years of age. Bloggers aged 16-17
     must have parental or guardian consent.

2.2. REGISTRATION:
     Blogger applicants must provide:
     a) Full legal name
     b) Date of birth
     c) Phone number
     d) Brief biography and content description
     e) Content category/niche
     f) Links to existing social media profiles (optional but
        recommended)

2.3. APPROVAL:
     a) Applications are reviewed within five (5) business days
     b) House Mobile evaluates content quality, niche relevance, and
        platform fit
     c) Approval is at House Mobile's sole discretion


3. CONTENT CREATION

3.1. ORIGINAL CONTENT REQUIREMENT:
     a) ALL content uploaded to House Mobile must be original and created
        by you
     b) Plagiarism, copying, re-uploading, or using other creators'
        content without explicit written permission is strictly
        prohibited
     c) Using stock footage, images, or music requires proper licensing
        and attribution
     d) AI-generated content must be clearly labeled as such

3.2. CONTENT STANDARDS:
     All content must meet the following standards:
     a) Clear video/image quality (minimum 720p for video)
     b) Relevant to the platform's focus (products, reviews, lifestyle,
        technology)
     c) Accurate and truthful — no false claims about products
     d) Respectful to all individuals, groups, and communities

3.3. CONTENT OWNERSHIP:
     a) You retain full copyright ownership of all content you create
        and upload
     b) You grant House Mobile a non-exclusive, worldwide, royalty-free,
        sublicensable license to use, display, distribute, reproduce,
        and modify your content for the purposes of operating, promoting,
        and improving the platform
     c) This license is necessary for House Mobile to display your
        content to users, include it in promotional materials, and
        distribute advertisements alongside it
     d) You may request removal of your content at any time, subject
        to any active advertising campaign obligations


4. PROHIBITED CONTENT

4.1. The following content is strictly prohibited on House Mobile.
     Creating, uploading, or distributing such content will result in
     enforcement action up to and including permanent ban and referral
     to law enforcement.

     VIOLENCE AND HARM:
     - Graphic violence, gore, or depictions of physical harm
     - Content promoting, glorifying, or inciting violence
     - Threats of violence against any person or group
     - Self-harm or suicide promotion or instruction
     - Bullying, harassment, or intimidation of any person
     - Content depicting or promoting animal cruelty

     SEXUAL AND EXPLICIT:
     - Pornographic or sexually explicit content
     - Nudity (except in educational or artistic context, with
       appropriate warnings)
     - Sexual solicitation or exploitation
     - ANY sexual content involving minors (zero tolerance —
       immediate permanent ban and law enforcement referral)

     ILLEGAL ACTIVITIES:
     - Content promoting or instructing illegal drug use, production,
       or distribution
     - Content promoting or facilitating any criminal activity
     - Content instructing how to create weapons, explosives, or
       other dangerous items
     - Content promoting or facilitating human trafficking
     - Content promoting illegal gambling

     MISINFORMATION AND DECEPTION:
     - Deliberately false or misleading information
     - Fake news or fabricated stories presented as fact
     - Misleading product reviews (paid reviews without disclosure,
       false claims)
     - Deepfakes or manipulated media intended to deceive
     - Health misinformation (false medical claims, miracle cures)

     POLITICAL AND EXTREMIST:
     - Political propaganda or campaigning
     - Content promoting extremist ideologies
     - Hate speech targeting any race, ethnicity, religion, gender,
       sexual orientation, disability, or national origin
     - Content promoting terrorism or terrorist organizations
     - Content promoting separatism or undermining national sovereignty

     BRAND AND COMMERCIAL:
     - Defaming, attacking, or making false claims about other brands,
       companies, or individuals
     - Unauthorized use of trademarks, logos, or copyrighted material
     - Promoting competing platforms or marketplaces
     - Spam or repetitive promotional content

     PRIVACY VIOLATIONS:
     - Exposing private personal information of others (doxxing)
     - Recording or sharing content of individuals without consent
     - Sharing confidential business or government information

     CHILD SAFETY:
     - Any content exploiting, sexualizing, or endangering children
     - Content that could be used to groom or manipulate minors
     - Inappropriately involving children in adult-themed content

4.2. LEGAL CONSEQUENCES WARNING:
     Bloggers who create content promoting illegal activities, including
     but not limited to drug trafficking, violence, terrorism, child
     exploitation, or fraud, may face not only platform sanctions but
     also criminal prosecution under the laws of the Republic of
     Uzbekistan. House Mobile cooperates fully with law enforcement
     agencies, including the Ministry of Internal Affairs (MVD) and the
     State Security Service (SGB), and will provide user data and content
     evidence upon lawful request. Violations of criminal law may result
     in:
     - Criminal investigation by internal affairs authorities
     - Prosecution under applicable articles of the Criminal Code of
       the Republic of Uzbekistan
     - Fines, imprisonment, or other penalties as determined by law
     - Civil liability for damages caused to affected parties

     House Mobile reserves the right to proactively report suspected
     criminal activity to the relevant authorities without prior notice
     to the user.


5. MONETIZATION

5.1. ELIGIBILITY FOR MONETIZATION:
     To qualify for the monetization program, bloggers must meet the
     following minimum thresholds:
     a) At least five (5) published videos on the platform
     b) At least one thousand (1,000) total video views
     c) Account in good standing (no active warnings or restrictions)
     d) Approved blogger application
     e) Acceptance of this Agreement

5.2. CPV (COST PER VIEW) MODEL:
     a) Bloggers earn revenue based on a CPV (cost per view) model
     b) The base CPV rate is set by House Mobile and is visible in the
        blogger dashboard
     c) Individual bloggers may receive higher CPV rates based on their
        tier (Gold, Silver, Bronze) and performance metrics

5.3. TIER SYSTEM:
     Bloggers are classified into tiers based on performance:

     GOLD TIER:
     - Requirements: 1,000,000+ total views AND 50+ videos AND
       50,000+ total likes
     - Benefits: highest CPV rate, priority ad placement, dedicated
       support

     SILVER TIER:
     - Requirements: 100,000+ total views AND 20+ videos AND
       10,000+ total likes
     - Benefits: elevated CPV rate, standard ad placement

     BRONZE TIER:
     - Requirements: 10,000+ total views AND 5+ videos AND
       1,000+ total likes
     - Benefits: base CPV rate, standard features

     Tiers are recalculated monthly. Bloggers who no longer meet the
     requirements for their current tier will be downgraded.

5.4. CPV RATE CHANGES:
     a) House Mobile reserves the right to modify CPV rates at any time
     b) Changes are communicated via push notification and in-app
        dashboard update
     c) New rates apply to views earned after the effective date
     d) Views earned before the rate change are compensated at the
        previous rate

5.5. ADVERTISING REVENUE:
     a) Bloggers earn additional revenue from advertisements displayed
        alongside their content
     b) Revenue from advertisements is distributed proportionally based
        on the number of views each blogger's content receives during
        the campaign period
     c) Bloggers may NOT independently accept or display advertising
        from external sources. All advertising must be facilitated
        through the House Mobile platform
     d) Violation of this rule (accepting external ads without platform
        approval) will result in:
        - Removal of the unauthorized advertisement
        - Forfeiture of earnings from the affected content
        - Warning or account restriction per the enforcement policy


6. PAYMENTS AND WITHDRAWALS

6.1. EARNINGS:
     a) All earnings are accumulated in the blogger's platform balance
     b) Earnings are calculated and credited within 48 hours of the
        views/engagement occurring
     c) Earnings are visible in real-time in the blogger dashboard

6.2. WITHDRAWAL PROCESS:
     a) Bloggers may withdraw any amount from their balance
     b) Withdrawal is processed via SMS verification:
        1. Blogger initiates withdrawal (amount + card number)
        2. SMS code sent to registered phone number
        3. Code must be entered within 5 minutes
        4. For amounts up to 1,000,000 UZS: automatic processing
        5. For amounts exceeding 1,000,000 UZS: requires administrator
           approval (reviewed within 1-3 business days)
     c) Processing time: 1-3 business days after verification/approval
     d) Funds transferred to the registered bank card

6.3. TAX OBLIGATIONS:
     a) Bloggers are solely responsible for reporting and paying any
        taxes owed on earnings received through the platform
     b) House Mobile does not withhold taxes on behalf of bloggers
     c) House Mobile may provide annual earnings summaries for tax
        reporting purposes upon request


7. RELATIONSHIP

7.1. INDEPENDENT CONTRACTOR:
     a) Bloggers are independent contractors, not employees, agents,
        or representatives of House Mobile
     b) This Agreement does not create an employment, partnership,
        joint venture, or agency relationship
     c) Bloggers are not entitled to employee benefits, insurance,
        or protections
     d) Bloggers are responsible for their own equipment, internet
        connection, and production costs


8. TERMINATION

8.1. VOLUNTARY TERMINATION:
     a) Bloggers may terminate their blogger status at any time
     b) Pending earnings will be processed for withdrawal within
        thirty (30) days
     c) Active advertising campaign obligations must be fulfilled
        before termination takes effect
     d) The user account remains active as a regular user

8.2. INVOLUNTARY TERMINATION:
     House Mobile may terminate blogger status for:
     a) Violation of content guidelines (Section 4)
     b) Fraudulent view/engagement manipulation
     c) Accepting unauthorized external advertising
     d) Consistent low-quality content
     e) Account violations as described in the Terms of Service

8.3. POST-TERMINATION:
     a) Published content may remain on the platform unless the
        blogger requests removal
     b) Revenue earned prior to termination will be paid out
     c) Active advertising campaigns will be reassigned


9. REPRESENTATIONS AND WARRANTIES

9.1. By accepting this Agreement, you represent and warrant that:
     a) You are at least 16 years of age
     b) All content you create is original
     c) You will comply with all content guidelines
     d) You understand the monetization structure and CPV model
     e) You will not engage in view manipulation or fraud
     f) You understand the legal consequences of publishing
        prohibited content


10. GOVERNING LAW

10.1. This Agreement is governed by the laws of the Republic of
      Uzbekistan.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

By clicking "I Accept", you confirm that you have read and understood
all terms of this Blogger Agreement, including the legal consequences
outlined in Section 4.2 regarding prohibited content.

[  ] I have read and agree to the Blogger Agreement
[  ] I understand that creating prohibited content may result in
     criminal prosecution under the laws of Uzbekistan
[  ] I confirm that I am at least 16 years of age

                                    [Submit Application]
```

---

## DOCUMENT 5: REFUND & RETURN POLICY (Qaytarish siyosati)

**Version:** 1.0.0
**Displayed at:** Checkout page (summary section, as a link "Refund Policy"), Seller Agreement (reference), Order confirmation page
**Always accessible at:** Footer → "Qaytarish siyosati" link

```
HOUSE MOBILE — REFUND & RETURN POLICY

Last Updated: [DATE]
Effective Date: [DATE]
Document Version: 1.0.0

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. OVERVIEW

1.1. This Refund & Return Policy ("Policy") outlines the terms and
     conditions under which buyers may request refunds for products
     purchased on the House Mobile marketplace.

1.2. House Mobile is committed to ensuring buyer satisfaction while
     maintaining fairness for sellers. This Policy balances the
     interests of both parties.

1.3. All products sold on House Mobile (electronic devices and gadgets)
     are eligible for return and refund under the conditions described
     below.


2. REFUND ELIGIBILITY

2.1. REFUND WINDOW:
     Buyers may request a refund within three (3) calendar days after
     the delivery date. The delivery date is determined by:
     a) The date the delivery service marks the package as delivered, OR
     b) The date the buyer confirms receipt in the app, whichever
        comes first

2.2. ELIGIBLE REASONS FOR REFUND:
     a) DEFECTIVE PRODUCT:
        The product is defective, broken, or does not function as
        described. This includes:
        - Dead on arrival (DOA)
        - Manufacturing defects
        - Missing components or accessories
        - Battery or power issues
        - Screen defects (dead pixels, cracks from manufacturing)

     b) WRONG ITEM:
        The product received is different from what was ordered.
        This includes:
        - Different model or variant
        - Different color or specification
        - Completely different product

     c) NOT AS DESCRIBED:
        The product significantly differs from the listing description.
        This includes:
        - Materially different specifications
        - Condition worse than described (e.g., listed as "new" but
          clearly used)
        - Missing features advertised in the listing
        - Significant cosmetic differences not shown in photos

     d) CHANGED MIND:
        The buyer no longer wants the product. Standard deduction
        applies (see Section 3).

     e) OTHER:
        Any other reason not listed above. The buyer must provide a
        detailed explanation, which will be reviewed by support.

2.3. EVIDENCE REQUIREMENTS:
     To support a refund request, buyers should provide:
     a) Clear photographs of the product showing the issue
     b) Photographs of the packaging (especially if damaged)
     c) Video evidence (for functionality issues)
     d) Comparison with the original listing (for "not as described")
     e) A written description of the issue

     Evidence is not mandatory but significantly strengthens the
     refund request and speeds up processing.


3. REFUND AMOUNTS

3.1. STANDARD REFUND (buyer-initiated, non-defective):
     When a refund is approved for reasons such as "changed mind" or
     general dissatisfaction:
     - 70% of the order amount is returned to the buyer
     - 30% of the order amount is retained by the seller as
       compensation for packaging, shipping preparation, and
       fulfillment costs

3.2. FULL REFUND (seller-fault):
     When the issue is determined to be the seller's fault (defective,
     wrong item, not as described, damaged in shipping due to poor
     packaging), the support team may award:
     - 100% refund to the buyer
     - Seller bears the full cost

3.3. REFUND DETERMINATION:
     a) All refund requests are reviewed by the House Mobile support team
     b) Support examines the evidence, order details, and seller/buyer
        history
     c) Support determines whether to apply:
        - Standard refund (70% buyer / 30% seller)
        - Full refund (100% buyer)
        - Refund rejection
     d) The support team's decision is final and binding on both parties
     e) Complex cases may be escalated to a senior administrator

3.4. REFUND METHOD:
     Refunds are processed to the original payment method used for the
     purchase. Processing time is 3-5 business days after approval.


4. RETURN PROCESS

4.1. RETURN SHIPPING:
     a) For standard refunds (changed mind): buyer pays return shipping
     b) For seller-fault refunds: seller pays return shipping
     c) Return shipping method is coordinated between buyer and seller
        through the platform
     d) Products must be returned in their original packaging when
        possible

4.2. RETURN CONDITION:
     Products must be returned in the same condition as received:
     a) All original accessories, manuals, and components included
     b) Original packaging (when possible)
     c) No additional damage beyond what was reported
     d) Products that are returned in significantly worse condition
        than received may have the refund reduced or denied

4.3. RETURN VERIFICATION:
     a) Seller has 48 hours to inspect the returned product
     b) If the seller confirms the issue, refund is finalized
     c) If the seller disputes the return condition, the case is
        escalated to support


5. EXPIRED REFUND REQUESTS

5.1. Refund requests submitted after the 3-day window are automatically
     marked as "expired" and cannot be processed.

5.2. EXCEPTIONS:
     The following situations may qualify for an extended refund window:
     a) Hidden defects discovered after the 3-day window but within
        30 days of delivery (manufacturing defects not visible upon
        initial inspection)
     b) Safety issues discovered at any time
     These exceptions require support team approval and additional
     documentation.


6. NON-REFUNDABLE SITUATIONS

6.1. Refunds will not be granted in the following situations:
     a) Refund requested after the 3-day window (except as noted in
        Section 5.2)
     b) Product damage caused by the buyer (drops, water damage, etc.)
     c) Normal wear and tear
     d) Buyer's failure to follow product instructions or guidelines
     e) Products modified or altered by the buyer
     f) Incomplete returns (missing accessories or components)
     g) Products where the buyer has removed protective seals or
        warranty stickers (unless to inspect for defects)

6.2. FRAUDULENT REFUND REQUESTS:
     Submitting false or fraudulent refund requests (claiming defects
     that don't exist, returning different products, etc.) will result
     in:
     a) Refund denial
     b) Warning or account restriction per the Terms of Service
     c) Potential permanent ban for repeat offenders


7. DISPUTE ESCALATION

7.1. If either party disagrees with the refund decision:
     a) Submit an appeal through the support system within 7 days
     b) A senior administrator reviews the appeal
     c) Additional evidence may be requested from both parties
     d) Final decision is communicated within 5 business days
     e) The appeal decision is final and binding

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

## DOCUMENT 6: ESCROW & PAYMENT TERMS (Escrow va to'lov shartlari)

**Version:** 1.0.0
**Displayed at:** Checkout page (link in payment section), Seller Agreement (reference)

```
HOUSE MOBILE — ESCROW & PAYMENT TERMS

Last Updated: [DATE]
Effective Date: [DATE]
Document Version: 1.0.0

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. ESCROW SERVICE

1.1. House Mobile operates an escrow service for all marketplace
     transactions to protect both buyers and sellers.

1.2. ESCROW FLOW:

     STEP 1 — PURCHASE:
     Buyer places an order and makes payment. Payment is captured
     and held in escrow by House Mobile. The buyer's payment method
     is charged immediately.

     STEP 2 — FULFILLMENT:
     Seller receives order notification and ships the product.
     Funds remain in escrow during shipping and delivery.

     STEP 3 — DELIVERY:
     Product is delivered to the buyer. The 3-day refund window
     begins from the delivery date.

     STEP 4 — REFUND WINDOW:
     For three (3) calendar days after delivery, the buyer may
     request a refund. During this period, funds remain in escrow.

     STEP 5 — RELEASE:
     If no refund is requested within the 3-day window, funds
     (minus platform commission) are automatically released to the
     seller's platform balance.

     STEP 6 — WITHDRAWAL:
     Seller may withdraw funds from their balance at any time via
     SMS verification. Amounts over 1,000,000 UZS require admin
     approval.

1.3. ESCROW TIMELINE:
     - Order placed: Day 0 (funds captured)
     - Seller ships: Day 0-3 (seller must ship within 3 business days)
     - Delivery: Day 3-7 (typical delivery time)
     - Refund window: 3 days after delivery
     - Funds release: automatic after refund window closes
     - Total escrow period: typically 6-13 days

1.4. ESCROW CANCELLATION:
     If the seller fails to ship within the specified timeframe, the
     order is automatically cancelled and the full amount is refunded
     to the buyer.


2. ACCEPTED PAYMENT METHODS

2.1. House Mobile currently accepts the following payment methods:
     a) Click — mobile payment system
     b) Payme — mobile payment system
     c) Uzcard — national bank card system

2.2. All payments are processed in UZS (Uzbek soʻm).

2.3. House Mobile does not accept:
     a) Cash on delivery (COD)
     b) Bank wire transfers
     c) Cryptocurrency
     d) International credit cards (Visa, Mastercard) — may be added
        in future updates

2.4. PAYMENT SECURITY:
     a) House Mobile does not store full card numbers
     b) All payment data is tokenized and encrypted
     c) Payments are processed through certified payment gateways
     d) All transactions use TLS/SSL encryption


3. PLATFORM COMMISSION

3.1. House Mobile charges a commission on each completed transaction.

3.2. COMMISSION CALCULATION:
     Commission = Product Price × Commission Rate (%)
     - Commission is deducted from the seller's earnings
     - Buyers pay the listed price (no additional platform fees)
     - Delivery fees are separate and not subject to commission

3.3. COMMISSION RATES:
     - Default rate: as set in platform configuration (currently 10%)
     - Category-specific rates may apply
     - Individual seller rates may be negotiated for high-volume sellers
     - Current rates are always visible in the seller dashboard


4. WITHDRAWAL TERMS

4.1. WITHDRAWAL LIMITS:
     a) Minimum withdrawal: no minimum (any amount can be withdrawn)
     b) Up to 1,000,000 UZS: automatic processing after SMS verification
     c) Over 1,000,000 UZS: requires administrator approval
     d) Maximum daily withdrawal: no limit (subject to balance availability)

4.2. PROCESSING TIMES:
     a) SMS verification: code valid for 5 minutes
     b) Automatic withdrawals (≤1M UZS): 1-3 business days
     c) Admin-approved withdrawals (>1M UZS): 1-3 business days after
        admin approval (approval typically within 24 hours)

4.3. FAILED WITHDRAWALS:
     If a withdrawal fails (incorrect card number, card expired, bank
     rejection), the funds are returned to the seller's platform balance
     and the seller is notified.


5. CURRENCY AND TAXES

5.1. All platform transactions are conducted in UZS.

5.2. Sellers and bloggers are responsible for their own tax obligations
     arising from earnings on the platform.

5.3. House Mobile does not provide tax advice and recommends consulting
     a qualified tax professional.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

## DOCUMENT 7: COMMUNITY GUIDELINES (Hamjamiyat qoidalari)

**Version:** 1.0.0
**Displayed at:** Registration (reference link), Report content modal, Help center
**Always accessible at:** Footer → "Hamjamiyat qoidalari" link

```
HOUSE MOBILE — COMMUNITY GUIDELINES

Last Updated: [DATE]
Effective Date: [DATE]
Document Version: 1.0.0

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. PURPOSE

1.1. These Community Guidelines establish the standards of behavior
     expected from all House Mobile users, including buyers, sellers,
     and bloggers. Our goal is to maintain a safe, respectful, and
     trustworthy marketplace.


2. CORE PRINCIPLES

2.1. RESPECT: Treat all users with dignity and courtesy.
2.2. HONESTY: Be truthful in all interactions and content.
2.3. SAFETY: Do not engage in activities that could harm others.
2.4. COMPLIANCE: Follow all applicable laws and platform policies.


3. REVIEWS AND RATINGS

3.1. AUTHENTIC REVIEWS:
     a) Reviews must reflect genuine experiences with the product
     b) Reviews must be written by the actual buyer of the product
     c) Reviews should be helpful, informative, and constructive

3.2. PROHIBITED REVIEW PRACTICES:
     a) Writing fake reviews (positive or negative)
     b) Paying for or incentivizing reviews
     c) Sellers reviewing their own products
     d) Pressuring buyers to leave or modify reviews
     e) Exchanging reviews (reviewing each other's products)
     f) Copy-pasting the same review across multiple products
     g) Reviews containing personally identifiable information of
        other users

3.3. PROFANITY FILTER:
     a) Reviews containing profanity, slurs, or offensive language
        are automatically filtered and blocked
     b) A database of banned words is maintained and updated by
        administrators
     c) Reviews flagged by the automated filter are reviewed by a
        human moderator

3.4. REVIEW ENFORCEMENT:
     Violations of review guidelines result in:
     - 1st offense: Review removed + formal warning
     - 2nd offense: Review removed + 7-day restriction on writing
       reviews
     - 3rd offense: Permanent loss of review privileges + account
       review


4. SPAM AND ADVERTISING

4.1. The following are prohibited:
     a) Unsolicited advertising or promotional messages
     b) Repetitive posting of the same content
     c) Links to external websites or competing platforms
     d) Chain messages or pyramid scheme promotions
     e) Mass-produced or automated content

4.2. ENFORCEMENT:
     Spam content is removed immediately upon detection. Users who
     engage in spam activities are subject to the progressive
     enforcement policy (warning → restriction → ban).


5. REPORTING

5.1. Users may report any content or behavior that violates these
     guidelines using the in-app report function.

5.2. REPORT PROCESS:
     a) User selects "Report" on the content or profile
     b) User selects the violation category
     c) User provides additional details (optional)
     d) Report is reviewed within 24 hours
     e) Action is taken based on investigation findings
     f) Reporter is notified of the outcome

5.3. FALSE REPORTS:
     Submitting false or malicious reports is a violation of these
     guidelines and may result in enforcement action against the
     reporter.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

## DOCUMENT 8: INTELLECTUAL PROPERTY POLICY (Intellektual mulk siyosati)

**Version:** 1.0.0
**Displayed at:** Seller Agreement (reference), Help center
**Always accessible at:** Footer → "IP Policy" link

```
HOUSE MOBILE — INTELLECTUAL PROPERTY POLICY

Last Updated: [DATE]
Effective Date: [DATE]
Document Version: 1.0.0

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. OVERVIEW

1.1. House Mobile respects the intellectual property rights of all
     parties and expects its users to do the same. This Policy
     describes how House Mobile handles intellectual property matters,
     including counterfeit products, copyright infringement, and
     trademark violations.


2. COUNTERFEIT PRODUCTS

2.1. ZERO TOLERANCE:
     House Mobile has a zero-tolerance policy for counterfeit,
     fake, or unauthorized replica products. This includes:
     a) Products bearing trademarks without authorization
     b) Knockoffs designed to look like branded products
     c) Products with forged certificates of authenticity
     d) Products described as "inspired by" or "similar to" branded
        products when they use brand logos/designs

2.2. ENFORCEMENT:
     a) 1st offense: Immediate removal of the listing + formal warning
        to the seller. The seller must provide proof of authorization
        if they claim the product is genuine.
     b) 2nd offense: Immediate removal + 30-day suspension of all
        seller listings. All active listings are reviewed.
     c) 3rd offense: Permanent ban from the platform. All listings
        removed. Pending earnings held for 90 days.

2.3. BUYER PROTECTION:
     If a buyer receives a counterfeit product, they are entitled to
     a full refund (100%) regardless of the standard refund policy.
     The seller bears all costs.


3. COPYRIGHT INFRINGEMENT (TAKEDOWN PROCEDURE)

3.1. NOTICE AND TAKEDOWN:
     House Mobile follows a notice-and-takedown procedure similar to
     the DMCA framework:

     STEP 1 — NOTICE:
     The rights holder (or authorized representative) submits a
     takedown notice containing:
     a) Identification of the copyrighted work
     b) Identification of the infringing content (URL, listing ID)
     c) Contact information of the rights holder
     d) A statement of good faith belief that the use is unauthorized
     e) A statement, under penalty of perjury, that the information
        is accurate and the complainant is authorized to act
     f) Physical or electronic signature

     STEP 2 — REVIEW:
     House Mobile reviews the takedown notice within twenty-four (24)
     hours of receipt.

     STEP 3 — ACTION:
     If the notice is valid:
     a) The infringing content is removed within 24 hours
     b) The user who posted the content is notified
     c) A record of the takedown is maintained

     STEP 4 — COUNTER-NOTICE:
     The user may submit a counter-notice if they believe the
     takedown was made in error, containing:
     a) Identification of the removed content
     b) A statement of good faith belief that the removal was an error
     c) Consent to jurisdiction of courts in Uzbekistan
     d) Physical or electronic signature

     STEP 5 — RESTORATION:
     If a valid counter-notice is received and the rights holder does
     not initiate legal proceedings within 14 days, the content may
     be restored.

3.2. REPEAT INFRINGERS:
     Users who receive three (3) valid takedown notices will have their
     accounts permanently terminated.


4. TRADEMARK PROTECTION

4.1. Users must not:
     a) Use trademarks they do not own in product titles or descriptions
        in a way that implies authorization or affiliation
     b) Create store names that impersonate established brands
     c) Use brand logos in product images without authorization

4.2. LEGITIMATE USE:
     Users may reference trademarks for:
     a) Accurately describing compatibility (e.g., "compatible with
        iPhone 15")
     b) Describing the product's brand (for authorized resellers)
     c) Comparison purposes in reviews and blog content


5. REPORTING IP VIOLATIONS

5.1. IP violations can be reported through:
     a) In-app: Report button → "Intellectual Property Violation"
     b) Email: ip@housemobile.uz
     c) For formal takedown notices: legal@housemobile.uz

5.2. All reports are reviewed within 24 hours.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

## LEGAL DOCUMENTS — IMPLEMENTATION NOTES

### Where Each Document Is Displayed:

| Document | Display Location | Acceptance Required |
|---|---|---|
| Terms of Service | Registration form | Yes — checkbox + confirm |
| Privacy Policy | Registration form | Yes — checkbox + confirm |
| Seller Agreement | Seller application (Step 4) | Yes — 2 checkboxes + submit |
| Blogger Agreement | Blogger application (final step) | Yes — 3 checkboxes + submit |
| Refund Policy | Checkout page (link), order page, footer | No — informational |
| Escrow Terms | Checkout page (link), seller dashboard | No — informational |
| Community Guidelines | Registration (link), report modal, footer | No — informational |
| IP Policy | Seller dashboard, footer, help center | No — informational |

### Admin Management:

Add to **PlatformConfig.tsx** a new **Tab 5 — Legal Documents**:
```
Document               Version    Accepted By    Last Updated    Actions
Terms of Service        1.0.0     12,450 users   2026-03-22     [Edit] [View]
Privacy Policy          1.0.0     12,450 users   2026-03-22     [Edit] [View]
Seller Agreement        1.0.0     340 sellers    2026-03-22     [Edit] [View]
Blogger Agreement       1.0.0     45 bloggers    2026-03-22     [Edit] [View]
Refund Policy           1.0.0     — (info only)  2026-03-22     [Edit] [View]
Escrow Terms            1.0.0     — (info only)  2026-03-22     [Edit] [View]
Community Guidelines    1.0.0     — (info only)  2026-03-22     [Edit] [View]
IP Policy               1.0.0     — (info only)  2026-03-22     [Edit] [View]

When version is incremented, all users must re-accept on next login.
```

### Version Management:
- Each document has a semantic version (e.g., 1.0.0)
- When a document is updated, the version is incremented
- Users who accepted a previous version must re-accept the new version
  upon their next login (modal prompt with summary of changes)
- All acceptances are logged in the `legal_acceptances` table with
  timestamp, version, IP, and user agent

---

# PART III: SEO STRATEGY

> SEO implementation for House Mobile to maximize organic search visibility on Google.uz, Google.com, and Yandex.

---

## SEO TASK 1: TECHNICAL SEO FOUNDATION

### 1.1 — Pre-rendering (NOT SSR)

**Decision:** Use pre-rendering (react-snap or prerender.io) instead of migrating to Next.js. This provides good SEO with minimal codebase changes.

**Implementation:**

```bash
npm install react-snap --save-dev
```

**package.json:**
```json
{
  "scripts": {
    "postbuild": "react-snap"
  },
  "reactSnap": {
    "source": "dist",
    "minifyHtml": { "collapseWhitespace": false },
    "skipThirdPartyRequests": true,
    "puppeteerArgs": ["--no-sandbox"],
    "include": [
      "/",
      "/products",
      "/products/category/electronics",
      "/products/category/phones",
      "/blog",
      "/about",
      "/terms",
      "/privacy",
      "/refund-policy"
    ]
  }
}
```

**Key pages to pre-render:**
- Homepage (`/`)
- Product listing pages (`/products`, `/products/category/*`)
- Individual product pages (`/product/:slug`) — dynamic, use prerender.io service
- Blog/news pages (`/blog`, `/blog/:slug`)
- Legal pages (`/terms`, `/privacy`, `/refund-policy`, etc.)
- About page (`/about`)

**Pages to NOT pre-render (noindex):**
- All admin pages (`/admin/*`)
- User profile settings (`/settings/*`)
- Cart and checkout (`/cart`, `/checkout`)
- Auth pages (`/login`, `/register`)

### 1.2 — SEO-Friendly URLs (Slug-Based)

**Current:** `/product/abc123-uuid`
**Target:** `/product/iphone-15-pro-max-256gb`

**Implementation:**

Add `slug` column to products table:
```sql
-- Migration 037: product_slugs.sql
ALTER TABLE products ADD COLUMN IF NOT EXISTS
  slug text UNIQUE;

CREATE INDEX idx_products_slug ON products(slug);

-- Auto-generate slugs for existing products
CREATE OR REPLACE FUNCTION generate_product_slug(p_title text, p_id uuid)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  v_slug text;
  v_count int;
BEGIN
  v_slug := lower(regexp_replace(
    regexp_replace(p_title, '[^a-zA-Z0-9\s-]', '', 'g'),
    '\s+', '-', 'g'
  ));

  -- Handle duplicates
  SELECT COUNT(*) INTO v_count FROM products
  WHERE slug = v_slug AND id != p_id;

  IF v_count > 0 THEN
    v_slug := v_slug || '-' || substr(p_id::text, 1, 8);
  END IF;

  RETURN v_slug;
END;
$$;

-- Generate slugs for all existing products
UPDATE products SET slug = generate_product_slug(title, id)
WHERE slug IS NULL;
```

**Frontend route change:**
```tsx
// Before:
<Route path="/product/:id" element={<ProductDetail />} />

// After (support both for backwards compatibility):
<Route path="/product/:slug" element={<ProductDetail />} />
```

**Product query change:**
```tsx
// Try slug first, fall back to UUID
const { slug } = useParams();
const isUUID = /^[0-9a-f]{8}-/.test(slug);
const query = isUUID
  ? supabase.from('products').select('*').eq('id', slug)
  : supabase.from('products').select('*').eq('slug', slug);
```

### 1.3 — Sitemap & robots.txt

**robots.txt** (place in `public/robots.txt`):
```
User-agent: *
Allow: /
Disallow: /admin/
Disallow: /settings/
Disallow: /cart
Disallow: /checkout
Disallow: /login
Disallow: /register
Disallow: /api/

Sitemap: https://housemobile.uz/sitemap.xml
```

**Sitemap generation:**
Create a scheduled function (Supabase Edge Function or external cron) that generates `sitemap.xml` daily:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://housemobile.uz/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>https://housemobile.uz/products</loc>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>
  <!-- Dynamic: all active products -->
  <url>
    <loc>https://housemobile.uz/product/iphone-15-pro-max</loc>
    <lastmod>2026-03-22</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <!-- Dynamic: all categories -->
  <!-- Dynamic: all blog posts -->
  <!-- Static: legal pages -->
</urlset>
```

---

## SEO TASK 2: ON-PAGE SEO

### 2.1 — Meta Tags Component

Create a reusable `SEOHead` component using `react-helmet-async`:

```bash
npm install react-helmet-async
```

```tsx
// frontend/src/components/SEOHead.tsx
import { Helmet } from 'react-helmet-async';

interface SEOHeadProps {
  title: string;
  description: string;
  canonical?: string;
  ogImage?: string;
  ogType?: 'website' | 'product' | 'article';
  noindex?: boolean;
  structuredData?: object;
}

export function SEOHead({
  title,
  description,
  canonical,
  ogImage,
  ogType = 'website',
  noindex = false,
  structuredData
}: SEOHeadProps) {
  const fullTitle = `${title} | House Mobile`;
  const siteUrl = 'https://housemobile.uz';

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      {noindex && <meta name="robots" content="noindex, nofollow" />}
      {canonical && <link rel="canonical" href={`${siteUrl}${canonical}`} />}

      {/* Open Graph */}
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content={ogType} />
      {canonical && <meta property="og:url" content={`${siteUrl}${canonical}`} />}
      {ogImage && <meta property="og:image" content={ogImage} />}
      <meta property="og:site_name" content="House Mobile" />
      <meta property="og:locale" content="uz_UZ" />
      <meta property="og:locale:alternate" content="ru_RU" />

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      {ogImage && <meta name="twitter:image" content={ogImage} />}

      {/* hreflang */}
      {canonical && (
        <>
          <link rel="alternate" hrefLang="uz" href={`${siteUrl}${canonical}`} />
          <link rel="alternate" hrefLang="ru" href={`${siteUrl}/ru${canonical}`} />
          <link rel="alternate" hrefLang="en" href={`${siteUrl}/en${canonical}`} />
          <link rel="alternate" hrefLang="x-default" href={`${siteUrl}${canonical}`} />
        </>
      )}

      {/* Structured Data */}
      {structuredData && (
        <script type="application/ld+json">
          {JSON.stringify(structuredData)}
        </script>
      )}
    </Helmet>
  );
}
```

### 2.2 — Page-Specific SEO Implementation

**Homepage:**
```tsx
<SEOHead
  title="House Mobile — O'zbekistonning eng yirik onlayn bozori"
  description="Telefonlar, noutbuklar, aksessuarlar va boshqa elektronikalarni eng yaxshi narxlarda xarid qiling. Tezkor yetkazib berish. Ishonchli sotuvchilar."
  canonical="/"
  ogImage="/og-home.jpg"
  structuredData={{
    "@context": "https://schema.org",
    "@type": "Organization",
    "name": "House Mobile",
    "url": "https://housemobile.uz",
    "logo": "https://housemobile.uz/logo.png",
    "description": "O'zbekistonning eng yirik elektronika marketplace platformasi",
    "address": {
      "@type": "PostalAddress",
      "addressCountry": "UZ"
    },
    "sameAs": ["https://t.me/housemobile", "https://instagram.com/housemobile"]
  }}
/>
```

**Product page:**
```tsx
<SEOHead
  title={`${product.title} — ${product.category}`}
  description={product.description?.slice(0, 160)}
  canonical={`/product/${product.slug}`}
  ogImage={product.images?.[0]}
  ogType="product"
  structuredData={{
    "@context": "https://schema.org",
    "@type": "Product",
    "name": product.title,
    "description": product.description,
    "image": product.images,
    "brand": { "@type": "Brand", "name": product.brand || "House Mobile" },
    "offers": {
      "@type": "Offer",
      "url": `https://housemobile.uz/product/${product.slug}`,
      "priceCurrency": "UZS",
      "price": product.price,
      "availability": product.in_stock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      "seller": { "@type": "Organization", "name": product.seller_name }
    },
    "aggregateRating": product.avg_rating ? {
      "@type": "AggregateRating",
      "ratingValue": product.avg_rating,
      "reviewCount": product.review_count
    } : undefined,
    "review": product.reviews?.map(r => ({
      "@type": "Review",
      "author": { "@type": "Person", "name": r.author_name },
      "reviewRating": {
        "@type": "Rating",
        "ratingValue": r.rating,
        "bestRating": 5
      },
      "reviewBody": r.comment,
      "datePublished": r.created_at
    }))
  }}
/>
```

**Category page:**
```tsx
<SEOHead
  title={`${category.name_uz} — House Mobile`}
  description={category.seo_description || `${category.name_uz} kategoriyasidagi barcha mahsulotlar. Eng yaxshi narxlar va tezkor yetkazib berish.`}
  canonical={`/products/category/${category.slug}`}
  ogImage={category.image_url}
/>
```

**Blog/News page:**
```tsx
<SEOHead
  title={article.title}
  description={article.excerpt?.slice(0, 160)}
  canonical={`/blog/${article.slug}`}
  ogImage={article.cover_image}
  ogType="article"
  structuredData={{
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": article.title,
    "image": article.cover_image,
    "datePublished": article.published_at,
    "dateModified": article.updated_at,
    "author": { "@type": "Organization", "name": "House Mobile" }
  }}
/>
```

**Admin pages (all):**
```tsx
<SEOHead title="Admin Panel" description="" noindex={true} />
```

### 2.3 — Category SEO Descriptions

Add `seo_description` column to categories:
```sql
ALTER TABLE categories ADD COLUMN IF NOT EXISTS
  seo_description text;
```

Admin can write SEO descriptions for each category in CategoriesAdmin.tsx edit form — a textarea field below the regular description.

### 2.4 — Language Tags

**Primary language:** Uzbek (uz)
**Alternative languages:** Russian (ru) — secondary, English (en) — additional

hreflang tags are included in the `SEOHead` component above. English is treated as an additional/supplementary language, not a primary one.

---

## SEO TASK 3: CONTENT SEO

### 3.1 — Blog/News SEO

Enhance the existing news/blog system:
- Add `slug`, `meta_title`, `meta_description`, `og_image` columns to the news/blog table
- Admin can set custom SEO fields per blog post
- Auto-generate meta description from first 160 characters if not set
- Proper heading hierarchy (h1, h2, h3) in blog content

### 3.2 — Category Landing Pages

Each category page should have:
- H1 tag with category name
- Admin-written SEO description (200+ words, keyword-rich)
- Product count
- Subcategory links
- Breadcrumb navigation with structured data

### 3.3 — Title Tag Format

| Page Type | Title Format |
|---|---|
| Homepage | `House Mobile — O'zbekistonning eng yirik onlayn bozori` |
| Product | `{Product Name} — {Category} \| House Mobile` |
| Category | `{Category Name} — House Mobile` |
| Blog Post | `{Article Title} \| House Mobile` |
| Seller Store | `{Store Name} — House Mobile do'koni` |
| Legal Pages | `{Document Name} \| House Mobile` |

---

## SEO TASK 4: PERFORMANCE SEO

### 4.1 — Image Optimization

**WebP conversion:**
- Use Supabase image transformation or a CDN with auto-format
- Serve WebP to browsers that support it, JPEG fallback
- Implement srcset for responsive images:

```tsx
<img
  src={getImageUrl(product.image, { width: 400, format: 'webp' })}
  srcSet={`
    ${getImageUrl(product.image, { width: 200, format: 'webp' })} 200w,
    ${getImageUrl(product.image, { width: 400, format: 'webp' })} 400w,
    ${getImageUrl(product.image, { width: 800, format: 'webp' })} 800w
  `}
  sizes="(max-width: 640px) 200px, (max-width: 1024px) 400px, 800px"
  loading="lazy"
  alt={product.title}
/>
```

**Lazy loading:** All images below the fold use `loading="lazy"`.

### 4.2 — Core Web Vitals Targets

| Metric | Target | Strategy |
|---|---|---|
| LCP (Largest Contentful Paint) | < 2.5s | Pre-render critical pages, optimize hero images, preload fonts |
| FID (First Input Delay) | < 100ms | Code splitting, defer non-critical JS, use `React.lazy()` |
| CLS (Cumulative Layout Shift) | < 0.1 | Set explicit width/height on images, reserve space for dynamic content |

**Implementation checklist:**
- [ ] Pre-render homepage and category pages
- [ ] Preload critical fonts: `<link rel="preload" href="/font.woff2" as="font" crossorigin>`
- [ ] Preload hero image on homepage
- [ ] Code-split all routes with `React.lazy()`
- [ ] Set `width` and `height` attributes on all `<img>` tags
- [ ] Use `content-visibility: auto` for below-fold sections
- [ ] Minify and compress all assets (Vite handles this)
- [ ] Enable gzip/brotli compression on Vercel

---

## SEO IMPLEMENTATION ORDER

```
STEP  TASK                              DESCRIPTION
────  ─────────────────────────────────  ──────────────────────────────────
 38   react-helmet-async                 Install and configure
 39   SEOHead.tsx                        Create reusable SEO component
 40   037_product_slugs.sql              Add slug column + generate slugs
 41   Product routes                     Update to slug-based URLs
 42   robots.txt                         Create in public/
 43   Sitemap generation                 Supabase Edge Function or cron
 44   Homepage SEO                       Meta tags + Organization schema
 45   Product page SEO                   Meta tags + Product schema
 46   Category page SEO                  Meta tags + seo_description field
 47   Blog page SEO                      Meta tags + Article schema
 48   Admin noindex                      Add noindex to all admin pages
 49   Image optimization                 WebP + srcset + lazy loading
 50   react-snap                         Pre-rendering setup
 51   Core Web Vitals audit              Lighthouse audit + fixes
```

---

---

# PART IV: PLATFORM FEATURES & IMPROVEMENTS

> This section covers all additional platform features, user-facing improvements, seller tools, and infrastructure upgrades needed to make House Mobile a production-grade super app.

---

## TASK 8: NOTIFICATION SYSTEM

### 8.1 — Database: Notifications Table

**Migration 038: notifications.sql**

```sql
CREATE TABLE IF NOT EXISTS notifications (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  type            text NOT NULL CHECK (type IN (
    'order_status',        -- Buyurtma holati o'zgardi
    'refund_result',       -- Refund natijasi (tasdiqlandi/rad etildi)
    'application_result',  -- Ariza natijasi (seller/blogger)
    'new_promo',           -- Yangi promo kod
    'withdrawal_status',   -- Pul yechish holati
    'new_follower',        -- Yangi follower
    'new_review',          -- Mahsulotga sharh yozildi
    'price_drop',          -- Sevimli mahsulot narxi tushdi
    'low_stock',           -- Kam qolgan zaxira (seller uchun)
    'system',              -- Tizim bildirishnomalari
    'abandoned_cart'       -- Savatda mahsulot qoldi
  )),
  title           text NOT NULL,
  body            text NOT NULL,
  data            jsonb DEFAULT '{}',     -- { order_id, product_id, etc. }
  link            text,                    -- In-app navigation path
  is_read         boolean NOT NULL DEFAULT false,
  is_push_sent    boolean NOT NULL DEFAULT false,
  created_at      timestamptz DEFAULT now()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications(user_id, is_read)
  WHERE is_read = false;

-- Notification preferences
CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id         uuid PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  order_status    boolean NOT NULL DEFAULT true,
  refund_result   boolean NOT NULL DEFAULT true,
  application     boolean NOT NULL DEFAULT true,
  new_promo       boolean NOT NULL DEFAULT true,
  withdrawal      boolean NOT NULL DEFAULT true,
  new_follower    boolean NOT NULL DEFAULT true,
  new_review      boolean NOT NULL DEFAULT true,
  price_drop      boolean NOT NULL DEFAULT true,
  low_stock       boolean NOT NULL DEFAULT true,
  system          boolean NOT NULL DEFAULT true,
  abandoned_cart  boolean NOT NULL DEFAULT true,
  push_enabled    boolean NOT NULL DEFAULT true,
  updated_at      timestamptz DEFAULT now()
);

-- RLS
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notifications_own" ON notifications FOR SELECT
  USING (user_id = auth.uid());
CREATE POLICY "notifications_own_update" ON notifications FOR UPDATE
  USING (user_id = auth.uid());
CREATE POLICY "notifications_admin_insert" ON notifications FOR INSERT
  WITH CHECK (true);  -- Server-side triggers insert

ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notif_prefs_own" ON notification_preferences FOR ALL
  USING (user_id = auth.uid());
```

### 8.2 — Notification Events

| Event | Trigger | Push Notification | Title (UZ) | Link |
|---|---|---|---|---|
| Order status change | orders UPDATE | Yes | "Buyurtmangiz holati: {status}" | /my-orders/{id} |
| Refund approved/rejected | refunds UPDATE | Yes | "Refund so'rovingiz {status}" | /my-orders/{id} |
| Application approved | role_applications UPDATE | Yes | "Arizangiz tasdiqlandi!" | /profile |
| New promo code | promo_codes INSERT | No (in-app only) | "Yangi promo kod: {code}" | /promo |
| Withdrawal status | withdrawals UPDATE | Yes | "Pul yechish: {status}" | /wallet |
| New follower | follows INSERT | No (in-app only) | "{name} sizga obuna bo'ldi" | /profile/{id} |
| New review | product_reviews INSERT | No (in-app only) | "{name} mahsulotingizga sharh yozdi" | /product/{id} |
| Price drop | products UPDATE (price decreased) | No (in-app only) | "{product} narxi tushdi!" | /product/{id} |
| Low stock | products UPDATE (stock < 5) | No (in-app only) | "{product} zaxirasi kam qoldi" | /seller/products |
| Abandoned cart | Cron (24h after cart update) | Yes | "Savatingizda mahsulot qoldi" | /cart |

### 8.3 — Push Notifications (Only for critical events)

Push notifications are sent ONLY for:
- Order status changes (paid, shipped, delivered)
- Refund results
- Application results
- Withdrawal status
- Abandoned cart (24h later)

All other notifications are in-app only (bell icon → dropdown/page).

### 8.4 — Notification Preferences Page

**Route:** `/settings/notifications`

Each notification type has an individual toggle:
```
Buyurtma holati         [═══✓═══]
Refund natijasi         [═══✓═══]
Ariza natijasi          [═══✓═══]
Yangi promo kod         [═══✓═══]
Pul yechish holati      [═══✓═══]
Yangi follower          [═══ ═══]  ← user turned off
Mahsulotga sharh        [═══✓═══]
Narx tushishi           [═══✓═══]
Kam qolgan zaxira       [═══✓═══]
Tizim                   [═══✓═══]
Savatdagi mahsulot      [═══✓═══]

Push bildirishnomalar   [═══✓═══]  ← master toggle
```

### 8.5 — Frontend: Notification Bell

In `AdminHeader.tsx` and user navbar:
- Bell icon with unread count badge (red dot with number)
- Click → dropdown with recent 10 notifications
- "Hammasini ko'rish" link → `/notifications` full page
- "Hammasini o'qilgan deb belgilash" button
- Each notification: icon (by type) + title + time ago + read/unread indicator

---

## TASK 9: SEARCH & DISCOVERY

### 9.1 — Autocomplete Search

```tsx
// Debounced search with suggestions
const [query, setQuery] = useState('');
const [suggestions, setSuggestions] = useState([]);

// As user types (debounce 300ms):
// 1. Search products by title (ILIKE '%query%', limit 5)
// 2. Search categories by name (ILIKE '%query%', limit 3)
// 3. Search sellers by store name (limit 2)
// Show grouped dropdown: Products | Categories | Sellers
```

**Suggestion dropdown design:**
```
┌─────────────────────────────────────┐
│ 🔍 iphone                          │
├─────────────────────────────────────┤
│ MAHSULOTLAR                        │
│  📱 iPhone 15 Pro Max 256GB        │
│  📱 iPhone 15 Pro 128GB            │
│  📱 iPhone 14 Plus                 │
├─────────────────────────────────────┤
│ KATEGORIYALAR                      │
│  📂 Telefonlar                     │
├─────────────────────────────────────┤
│ DO'KONLAR                          │
│  🏪 Apple Store UZ                 │
└─────────────────────────────────────┘
```

### 9.2 — Search Filters

**Filter sidebar/bottom sheet:**
```
Narx oralig'i:    [100,000] — [50,000,000] so'm   (range slider)
Kategoriya:       [Multi-select dropdown]
Reyting:          ⭐ 4+ | ⭐ 3+ | ⭐ 2+ | Barchasi
Holat:            ○ Yangi  ○ Ishlatilgan  ○ Barchasi
Tartiblash:       Eng arzon ↑ | Eng qimmat ↓ | Mashhur ↓ | Yangi ↓ | Reyting ↓
Yetkazish:        [  ] Tezkor yetkazish
```

- Desktop: left sidebar with filters
- Mobile: bottom sheet (filter icon button → slide up)
- URL params: `/products?q=iphone&min=100000&max=5000000&category=phones&rating=4&sort=popular`
- Filters persist in URL for shareable/bookmarkable search results

### 9.3 — Recommendation Engine (Simple Collaborative Filtering)

**"Siz ko'rgan mahsulotlarga o'xshash" section on product page:**
```sql
-- Products in same category, sorted by views, excluding current
SELECT * FROM products
WHERE category_fk = :current_category
  AND id != :current_id
  AND is_active = true
ORDER BY views DESC
LIMIT 8;
```

**"Ko'p sotilayotgan" section on homepage:**
```sql
-- Most ordered products in last 30 days
SELECT p.*, COUNT(o.id) as order_count
FROM products p
JOIN orders o ON o.product_id = p.id
WHERE o.created_at > now() - interval '30 days'
  AND o.status != 'cancelled'
GROUP BY p.id
ORDER BY order_count DESC
LIMIT 12;
```

**"Sizga yoqishi mumkin" (personalized, based on user browsing history):**
- Track recently viewed products in localStorage
- Find categories user browses most
- Show popular products from those categories

---

## TASK 10: SELLER DASHBOARD

### 10.1 — Database: Seller-Specific Views

No new tables needed — seller dashboard uses existing tables (orders, products, withdrawals, product_reviews) filtered by seller_id.

### 10.2 — Seller Dashboard Page

**Route:** `/seller/dashboard` (accessible to users with role='seller')
**Layout:** Same dark theme as admin, but simplified

**Top Stats (6 cards):**
```
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ 📦 Bugungi    │ │ 💰 Umumiy     │ │ 💳 Balans     │
│ buyurtmalar  │ │ daromad      │ │              │
│    12 ta     │ │  45.2M so'm  │ │  2.3M so'm   │
└──────────────┘ └──────────────┘ └──────────────┘
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ ⭐ O'rtacha   │ │ 🛍 Mahsulotlar│ │ 📊 Bu oy     │
│ reyting      │ │              │ │ sotilgan     │
│    4.6 / 5   │ │    85 ta     │ │  142 ta      │
└──────────────┘ └──────────────┘ └──────────────┘
```

**30-day sales chart (AreaChart):**
- X axis: days
- Y axis: revenue (UZS)
- Hover: exact amount per day

**Recent orders table (last 10):**
| # | Buyurtma | Mijoz | Mahsulot | Summa | Sana | Holat | Amal |
|---|---|---|---|---|---|---|---|
| 1 | #A1234 | Ism | iPhone 15 | 15M | 2 soat | Yangi | [Qabul qilish] |

**Seller can update order status:**
- Yangi → Tayyorlanmoqda → Yo'lga chiqdi → (buyer confirms delivery)
- Each status change sends notification to buyer

**Top 5 products (by revenue):**
| # | Rasm | Nomi | Sotilgan | Daromad | Reyting |
|---|---|---|---|---|---|

**Recent reviews (last 5):**
- Product name + star rating + review text + buyer name + date

**Quick actions:**
- "Yangi mahsulot qo'shish" button
- "Pul yechish" button
- "Barcha buyurtmalar" link
- "Barcha mahsulotlar" link

### 10.3 — Seller Order Management

**Route:** `/seller/orders`

Seller can:
- View all their orders (server-side pagination)
- Filter by status
- Update order status:
  - `pending` → `processing` (Qabul qilish)
  - `processing` → `shipped` (Jo'natildi — can add tracking note)
  - Cannot mark as `delivered` (buyer or system confirms)
  - Can `cancel` with reason (before shipping only)
- Add notes visible to buyer (e.g., tracking info, delivery estimate)

### 10.4 — Seller Products Management

**Route:** `/seller/products`

Seller can:
- View all their products with stats (views, orders, revenue, stock)
- Edit products (price, description, images, stock)
- Activate/deactivate products
- See low-stock warnings
- Sort by: newest, most sold, lowest stock, highest revenue

### 10.5 — Seller Wallet

**Route:** `/seller/wallet`

- Current balance (large display)
- Withdrawal button → withdrawal flow (amount → SMS → confirm)
- Amounts over 1,000,000 UZS → "Admin tasdiqlashini kutish" status
- Transaction history: date | type (sale/withdrawal/refund) | amount | status
- Monthly earnings chart (BarChart)

---

## TASK 11: ORDER TRACKING

### 11.1 — Order Timeline Component

Buyer sees a visual timeline for each order:

```
  ✅ Buyurtma qabul qilindi        22.03.2026  14:30
  │
  ✅ Seller tayyorlamoqda           22.03.2026  15:00
  │   "Mahsulot tayyorlanmoqda, bugun jo'natiladi"
  │
  ✅ Yo'lga chiqdi                  22.03.2026  18:00
  │   "Toshkent shahriga yo'naltirildi"
  │
  ⏳ Yetkazilmoqda                  kutilmoqda
  │
  ○ Yetkazildi                      —
  │
  ○ Refund muddati (3 kun)          —
```

Each step: icon (✅ done, ⏳ in progress, ○ pending) + title + date/time + optional note from seller

### 11.2 — Delivery Estimate

Seller sets delivery estimate when listing product:
- Tezkor (1-2 kun)
- Standart (3-5 kun)
- Uzoq (7-14 kun)

Shown on product page and order tracking.

### 11.3 — Database: Order Notes

```sql
-- Migration 039: order_tracking.sql
CREATE TABLE IF NOT EXISTS order_notes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  author_id   uuid NOT NULL REFERENCES profiles(id),
  author_type text NOT NULL CHECK (author_type IN ('seller','admin','system')),
  note        text NOT NULL,
  status_at   text,           -- which status this note was added at
  created_at  timestamptz DEFAULT now()
);

CREATE INDEX idx_order_notes_order ON order_notes(order_id, created_at);

ALTER TABLE order_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "order_notes_read" ON order_notes FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM orders WHERE id = order_id AND (buyer_id = auth.uid() OR seller_id = auth.uid()))
    OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin'))
  );
CREATE POLICY "order_notes_seller_insert" ON order_notes FOR INSERT
  WITH CHECK (author_id = auth.uid());

-- Add delivery estimate to products
ALTER TABLE products ADD COLUMN IF NOT EXISTS
  delivery_estimate text DEFAULT 'standard'
  CHECK (delivery_estimate IN ('fast','standard','slow'));
```

---

## TASK 12: PRODUCT VARIANTS

### 12.1 — Database: Variants Table

```sql
-- Migration 040: product_variants.sql
CREATE TABLE IF NOT EXISTS product_variants (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id      uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  color           text,             -- "Qora", "Oq", "Ko'k"
  color_hex       text,             -- "#000000" for visual swatch
  storage         text,             -- "128GB", "256GB", "512GB", "1TB"
  size            text,             -- "S", "M", "L", "XL" (future use)
  price           numeric NOT NULL,
  compare_price   numeric,          -- original price (for discount display)
  stock           int NOT NULL DEFAULT 0,
  sku             text,             -- seller's internal SKU
  is_active       boolean NOT NULL DEFAULT true,
  sort_order      int NOT NULL DEFAULT 0,
  created_at      timestamptz DEFAULT now()
);

CREATE INDEX idx_variants_product ON product_variants(product_id);

ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "variants_read_all" ON product_variants FOR SELECT USING (true);
CREATE POLICY "variants_seller_write" ON product_variants FOR ALL
  USING (EXISTS (
    SELECT 1 FROM products WHERE id = product_id AND user_id = auth.uid()
  ));
CREATE POLICY "variants_admin_write" ON product_variants FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin','super_admin')
  ));
```

### 12.2 — Product Page Variant Selector

```
Rang:     [⚫ Qora] [⚪ Oq] [🔵 Ko'k]    ← color swatches
Xotira:   [128GB] [256GB] [512GB]          ← toggle buttons

Narx:     15,000,000 so'm                  ← updates based on selection
Qoldiq:   12 ta                            ← stock of selected variant
```

- When seller adds a product, they can add variants (color + storage combinations)
- Each variant has its own price and stock
- If product has no variants, it behaves as a single product (backwards compatible)
- Product listing page shows "from X so'm" if variants have different prices

### 12.3 — Seller Variant Management

In product edit form, a "Variantlar" section:
```
Variantlar
  ┌─────────┬──────────┬────────────────┬────────┬───────┐
  │ Rang    │ Xotira   │ Narx           │ Zaxira │ Amal  │
  ├─────────┼──────────┼────────────────┼────────┼───────┤
  │ Qora    │ 128GB    │ 15,000,000     │ 12     │ [🗑]  │
  │ Qora    │ 256GB    │ 18,000,000     │ 8      │ [🗑]  │
  │ Oq      │ 128GB    │ 15,000,000     │ 5      │ [🗑]  │
  │ Oq      │ 256GB    │ 18,000,000     │ 3      │ [🗑]  │
  └─────────┴──────────┴────────────────┴────────┴───────┘
  [+ Variant qo'shish]
```

---

## TASK 13: INVENTORY MANAGEMENT (STOCK)

### 13.1 — Stock Tracking

**For sellers (role='seller'):**
- When adding a product, seller enters stock quantity
- When a variant is used, stock is per-variant
- When order is placed, stock is decremented automatically
- When order is cancelled/refunded, stock is restored

**For regular users:**
- Regular users listing products (not sellers) are NOT asked for stock
- Their products show as "available" without stock tracking

```sql
-- Add stock to products (for non-variant products)
ALTER TABLE products ADD COLUMN IF NOT EXISTS
  stock int;  -- NULL = unlimited (regular user), 0+ = tracked (seller)

-- Trigger: decrement stock on order
CREATE OR REPLACE FUNCTION trg_decrement_stock()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status = 'paid' AND OLD.status = 'pending' THEN
    -- Decrement product stock (if tracked)
    UPDATE products SET stock = stock - 1
    WHERE id = NEW.product_id AND stock IS NOT NULL AND stock > 0;

    -- Decrement variant stock (if applicable)
    IF NEW.variant_id IS NOT NULL THEN
      UPDATE product_variants SET stock = stock - 1
      WHERE id = NEW.variant_id AND stock > 0;
    END IF;
  END IF;

  -- Restore stock on cancellation
  IF NEW.status = 'cancelled' AND OLD.status IN ('paid','processing') THEN
    UPDATE products SET stock = stock + 1
    WHERE id = NEW.product_id AND stock IS NOT NULL;

    IF NEW.variant_id IS NOT NULL THEN
      UPDATE product_variants SET stock = stock + 1
      WHERE id = NEW.variant_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER order_stock_trigger
  AFTER UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION trg_decrement_stock();

-- Add variant_id to orders
ALTER TABLE orders ADD COLUMN IF NOT EXISTS
  variant_id uuid REFERENCES product_variants(id) ON DELETE SET NULL;
```

### 13.2 — Low Stock Notifications

When stock drops below 5:
```sql
-- Trigger: notify seller on low stock
CREATE OR REPLACE FUNCTION trg_low_stock_notify()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.stock IS NOT NULL AND NEW.stock < 5 AND NEW.stock >= 0
     AND (OLD.stock IS NULL OR OLD.stock >= 5) THEN
    INSERT INTO notifications (user_id, type, title, body, link)
    VALUES (
      NEW.user_id,
      'low_stock',
      'Kam qolgan zaxira',
      format('%s mahsulotingizda faqat %s ta qoldi', NEW.title, NEW.stock),
      '/seller/products'
    );
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER product_low_stock_trigger
  AFTER UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION trg_low_stock_notify();
```

### 13.3 — Out of Stock Display

On product page, when stock = 0:
- "Tugagan" badge (red) replaces "Sotib olish" button
- "Narx tushganda xabar berish" button shown
- Product still visible but not purchasable

---

## TASK 14: SELLER RATING & REPUTATION

### 14.1 — Seller Rating Calculation

```sql
-- View: seller metrics (computed, not stored)
CREATE OR REPLACE VIEW seller_metrics AS
SELECT
  p.id as seller_id,
  p.full_name,
  p.username,
  COALESCE(AVG(pr.rating), 0) as avg_rating,
  COUNT(DISTINCT pr.id) as review_count,
  COUNT(DISTINCT prod.id) as product_count,
  COUNT(DISTINCT o.id) as total_orders,
  COUNT(DISTINCT CASE WHEN o.status = 'delivered' THEN o.id END) as completed_orders,
  COUNT(DISTINCT CASE WHEN o.status = 'cancelled' THEN o.id END) as cancelled_orders,
  CASE
    WHEN COUNT(DISTINCT o.id) > 0
    THEN ROUND(
      COUNT(DISTINCT CASE WHEN o.status = 'delivered' THEN o.id END)::numeric /
      COUNT(DISTINCT o.id) * 100, 1
    )
    ELSE 0
  END as fulfillment_rate
FROM profiles p
LEFT JOIN products prod ON prod.user_id = p.id
LEFT JOIN product_reviews pr ON pr.product_id = prod.id
LEFT JOIN orders o ON o.seller_id = p.id
WHERE p.role = 'seller'
GROUP BY p.id, p.full_name, p.username;
```

**Displayed on seller's store profile:**
```
⭐ 4.6 (234 ta sharh)  ·  98% buyurtma bajarish  ·  ✓ Tasdiqlangan
```

### 14.2 — Verified Seller Badge

Sellers who have:
- Approved passport/ID documents in `seller_documents`
- At least 10 completed orders
- Fulfillment rate > 90%
- Average rating > 3.5

Get a ✓ verified badge shown on:
- Product listings
- Store profile page
- Search results
- Seller name anywhere it appears

---

## TASK 15: CART & CHECKOUT REDESIGN

### 15.1 — Cart Page Redesign

**Requirements:**
- Professional, clean, responsive design
- Desktop: 2-column layout (cart items left, order summary right)
- Mobile: single column, order summary sticky at bottom
- Multi-seller support: items grouped by seller with clear separation

**Desktop layout:**
```
┌────────────────────────────────────────┐ ┌──────────────────────┐
│ SAVAT (3 ta mahsulot)                  │ │ BUYURTMA XULOSASI    │
│                                        │ │                      │
│ 🏪 TechStore UZ                        │ │ Mahsulotlar (3):     │
│ ┌────────────────────────────────────┐ │ │    48,500,000 so'm   │
│ │ [img] iPhone 15 Pro 256GB         │ │ │                      │
│ │       Qora · 256GB                │ │ │ Yetkazish:           │
│ │       15,000,000 so'm    [-] 1 [+]│ │ │    Bepul             │
│ │                           [🗑]    │ │ │                      │
│ ├────────────────────────────────────┤ │ │ Promo kod:           │
│ │ [img] AirPods Pro                 │ │ │ [________] [Qo'llash]│
│ │       3,500,000 so'm     [-] 1 [+]│ │ │                      │
│ │                           [🗑]    │ │ │ ━━━━━━━━━━━━━━━━━━━  │
│ └────────────────────────────────────┘ │ │ JAMI:                │
│                                        │ │ 48,500,000 so'm      │
│ 🏪 GadgetWorld                         │ │                      │
│ ┌────────────────────────────────────┐ │ │ [Buyurtma berish →]  │
│ │ [img] Samsung Galaxy S24          │ │ │                      │
│ │       Oq · 128GB                  │ │ │ 🛡 Xavfsiz to'lov   │
│ │       30,000,000 so'm    [-] 1 [+]│ │ │ 🔄 3 kun ichida      │
│ │                           [🗑]    │ │ │    qaytarish mumkin   │
│ └────────────────────────────────────┘ │ └──────────────────────┘
└────────────────────────────────────────┘
```

**Mobile layout:**
```
┌──────────────────────────────────┐
│ SAVAT (3 ta mahsulot)            │
│                                  │
│ 🏪 TechStore UZ                  │
│ ┌──────────────────────────────┐ │
│ │ [img] iPhone 15 Pro 256GB   │ │
│ │ Qora · 256GB                │ │
│ │ 15,000,000 so'm  [-] 1 [+] │ │
│ └──────────────────────────────┘ │
│ ... more items                   │
│                                  │
│ ┌──────────────────────────────┐ │
│ │ Promo kod: [_____] [Qo'lla] │ │
│ └──────────────────────────────┘ │
│                                  │
│ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│ JAMI: 48,500,000 so'm           │
│ [      Buyurtma berish →       ] │
└──────────────────────────────────┘
```

### 15.2 — Saved Addresses

```sql
-- Migration 041: user_addresses.sql
CREATE TABLE IF NOT EXISTS user_addresses (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  label       text NOT NULL DEFAULT 'Uy',     -- "Uy", "Ish", "Boshqa"
  full_name   text NOT NULL,
  phone       text NOT NULL,
  region_id   uuid REFERENCES regions(id),
  city        text NOT NULL,
  street      text NOT NULL,
  house       text,
  apartment   text,
  postal_code text,
  is_default  boolean NOT NULL DEFAULT false,
  created_at  timestamptz DEFAULT now()
);

CREATE INDEX idx_addresses_user ON user_addresses(user_id);

ALTER TABLE user_addresses ENABLE ROW LEVEL SECURITY;
CREATE POLICY "addresses_own" ON user_addresses FOR ALL
  USING (user_id = auth.uid());
```

**Checkout address selection:**
```
Yetkazish manzili:
  ● 🏠 Uy — Toshkent sh., Chilonzor t., ... (default)
  ○ 🏢 Ish — Toshkent sh., Yakkasaroy t., ...
  ○ [+ Yangi manzil qo'shish]
```

### 15.3 — Abandoned Cart Recovery

- Track last cart update timestamp in localStorage
- After 24 hours of no activity, send push notification:
  - Title: "Savatingizda mahsulot qoldi"
  - Body: "{product_name} va yana {n} ta mahsulot sizni kutmoqda"
  - Link: /cart
- Only send once per cart state (don't spam)

---

## TASK 16: INVOICE / RECEIPT (PDF)

### 16.1 — Order Receipt PDF

Generate professional PDF receipt using jsPDF (already installed):

**Receipt design (bank-level professional):**
```
┌─────────────────────────────────────────────┐
│                HOUSE MOBILE                  │
│           XARID KVITANSIYASI                │
│                                              │
│ Kvitansiya raqami: #INV-2026-00001          │
│ Sana: 22.03.2026  14:30                     │
│ Buyurtma: #ORD-A1B2C3                       │
├─────────────────────────────────────────────┤
│                                              │
│ XARIDOR:                                    │
│ Ism Familiya                                │
│ +998 90 123 45 67                           │
│ Toshkent sh., Chilonzor t., ...             │
│                                              │
│ SOTUVCHI:                                   │
│ TechStore UZ                                │
│ @techstore_uz                               │
│                                              │
├─────────────────────────────────────────────┤
│ # │ Mahsulot           │ Soni │ Narx        │
│───│────────────────────│──────│─────────────│
│ 1 │ iPhone 15 Pro      │  1   │ 15,000,000  │
│   │ Qora, 256GB        │      │             │
│ 2 │ AirPods Pro        │  1   │  3,500,000  │
├─────────────────────────────────────────────┤
│                                              │
│           Mahsulotlar:    18,500,000 so'm    │
│           Yetkazish:          Bepul          │
│           Promo (HOUSE10):   -1,850,000 so'm │
│           ─────────────────────────────────  │
│           JAMI TO'LANGAN:  16,650,000 so'm   │
│                                              │
├─────────────────────────────────────────────┤
│ To'lov usuli: Click                         │
│ To'lov holati: ✓ To'langan                  │
│ Tranzaksiya ID: TXN-XYZ789                  │
├─────────────────────────────────────────────┤
│                                              │
│ Qaytarish: Yetkazilgandan 3 kun ichida      │
│ Qo'llab-quvvatlash: support@housemobile.uz  │
│                                              │
│         House Mobile LLC © 2026              │
│        O'zbekiston Respublikasi              │
└─────────────────────────────────────────────┘
```

**Access:**
- Buyer: My Orders → order detail → "Kvitansiyani yuklab olish" button
- Admin: OrdersAdmin → order detail → "PDF" button
- Auto-generated after payment confirmation

---

## TASK 17: SUPPORT TICKETING SYSTEM

### 17.1 — Database: Support Tickets

```sql
-- Migration 042: support_tickets.sql
CREATE TABLE IF NOT EXISTS support_tickets (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number   text UNIQUE NOT NULL,     -- ST-2026-00001
  user_id         uuid NOT NULL REFERENCES profiles(id),
  category        text NOT NULL CHECK (category IN (
    'order_issue',      -- Buyurtma muammosi
    'refund_request',   -- Refund so'rovi
    'product_complaint',-- Mahsulot shikoyati
    'account_issue',    -- Akkaunt muammosi
    'seller_complaint', -- Sotuvchiga shikoyat
    'suggestion',       -- Taklif
    'bug_report',       -- Xatolik xabari
    'other'             -- Boshqa
  )),
  subject         text NOT NULL,
  status          text NOT NULL DEFAULT 'open'
                  CHECK (status IN ('open','in_progress','waiting_user',
                         'resolved','closed')),
  priority        text NOT NULL DEFAULT 'normal'
                  CHECK (priority IN ('low','normal','high','urgent')),
  assigned_to     uuid REFERENCES profiles(id),  -- admin/supervisor
  related_order   uuid REFERENCES orders(id),
  related_product uuid REFERENCES products(id),
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now(),
  resolved_at     timestamptz
);

CREATE TABLE IF NOT EXISTS support_messages (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id   uuid NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
  sender_id   uuid NOT NULL REFERENCES profiles(id),
  sender_type text NOT NULL CHECK (sender_type IN ('user','admin','system')),
  message     text NOT NULL,
  attachments text[] DEFAULT '{}',    -- image URLs
  created_at  timestamptz DEFAULT now()
);

CREATE INDEX idx_tickets_user ON support_tickets(user_id, created_at DESC);
CREATE INDEX idx_tickets_status ON support_tickets(status);
CREATE INDEX idx_tickets_assigned ON support_tickets(assigned_to);
CREATE INDEX idx_messages_ticket ON support_messages(ticket_id, created_at);

-- Auto-generate ticket number
CREATE OR REPLACE FUNCTION generate_ticket_number()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_count int;
BEGIN
  SELECT COUNT(*) + 1 INTO v_count FROM support_tickets;
  NEW.ticket_number := 'ST-' || to_char(now(), 'YYYY') || '-' ||
                        lpad(v_count::text, 5, '0');
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_ticket_number
  BEFORE INSERT ON support_tickets
  FOR EACH ROW EXECUTE FUNCTION generate_ticket_number();

-- RLS
ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tickets_own" ON support_tickets FOR SELECT
  USING (user_id = auth.uid());
CREATE POLICY "tickets_insert_own" ON support_tickets FOR INSERT
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "tickets_admin" ON support_tickets FOR ALL
  USING (EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid()
    AND role IN ('admin','super_admin','supervisor')
  ));

ALTER TABLE support_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "messages_ticket_access" ON support_messages FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM support_tickets
    WHERE id = ticket_id AND (user_id = auth.uid()
      OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid()
                 AND role IN ('admin','super_admin','supervisor')))
  ));
CREATE POLICY "messages_insert" ON support_messages FOR INSERT
  WITH CHECK (sender_id = auth.uid());
```

### 17.2 — User Support Interface

**Route:** `/support`

**User view:**
```
┌──────────────────────────────────────────┐
│ 📞 Qo'llab-quvvatlash                    │
│                                          │
│ [Yangi so'rov yuborish]                  │
│                                          │
│ Mening so'rovlarim:                      │
│ ┌──────────────────────────────────────┐ │
│ │ #ST-2026-00042                      │ │
│ │ Buyurtma yetkazilmadi               │ │
│ │ 📦 Buyurtma muammosi · ⏳ Jarayonda │ │
│ │ 2 soat oldin                        │ │
│ └──────────────────────────────────────┘ │
│ ┌──────────────────────────────────────┐ │
│ │ #ST-2026-00038                      │ │
│ │ Mahsulot tavsifga mos kelmaydi      │ │
│ │ 📋 Mahsulot shikoyati · ✅ Hal qilindi│ │
│ │ 3 kun oldin                         │ │
│ └──────────────────────────────────────┘ │
│                                          │
│ ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │
│ Ko'p so'raladigan savollar (FAQ)         │
│ ▸ Buyurtmani qanday bekor qilaman?      │
│ ▸ Refund qanday ishlaydi?               │
│ ▸ Pul yechish muddati qancha?           │
│ ▸ Seller bo'lish uchun nima kerak?       │
│ ▸ Blogger monetizatsiyasi qanday ishlaydi?│
└──────────────────────────────────────────┘
```

**Ticket detail (chat-style):**
```
#ST-2026-00042 — Buyurtma yetkazilmadi
Holat: ⏳ Jarayonda  |  Kategoriya: Buyurtma muammosi

┌──────────────────────────────────────────┐
│ 👤 Siz — 2 soat oldin                    │
│ Buyurtma #A1234 3 kun oldin berilgan edi │
│ lekin hali yetkazilmadi. Tracking ham    │
│ yangilanmayapti.                         │
│ [📷 screenshot.jpg]                      │
├──────────────────────────────────────────┤
│ 🛡 Support — 1 soat oldin                │
│ Assalomu alaykum! So'rovingizni ko'rib   │
│ chiqamiz. Seller bilan bog'lanamiz.      │
├──────────────────────────────────────────┤
│ 🛡 Support — 30 daqiqa oldin             │
│ Seller mahsulotni bugun jo'natganini     │
│ tasdiqladi. 1-2 kun ichida yetkaziladi.  │
└──────────────────────────────────────────┘

[Xabar yozing...                    ] [📎] [➤]
```

### 17.3 — Admin Support Page

**Route:** `/admin/support` (already in sidebar)

- All tickets with filters: Open | In Progress | Waiting User | Resolved | All
- Assign to supervisor
- Priority badges (urgent = red, high = amber, normal = blue, low = slate)
- Response time tracking
- Bulk close resolved tickets

---

## TASK 18: RECENTLY VIEWED & COMPARISON

### 18.1 — Recently Viewed Products

Store in localStorage (no database needed):
```tsx
// Max 20 products, newest first
const STORAGE_KEY = 'recently_viewed';

function addToRecentlyViewed(productId: string) {
  const items = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  const filtered = items.filter((id: string) => id !== productId);
  filtered.unshift(productId);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered.slice(0, 20)));
}
```

Display as horizontal carousel on:
- Homepage (bottom section)
- Product page (below product details)
- Cart page (below cart items)

Title: "Oxirgi ko'rilgan mahsulotlar"

### 18.2 — Product Comparison

**Route:** `/compare?ids=uuid1,uuid2,uuid3`

**Comparison table (side-by-side):**
```
┌───────────────┬───────────────┬───────────────┐
│ [img]         │ [img]         │ [img]         │
│ iPhone 15 Pro │ Samsung S24   │ Pixel 8 Pro   │
│ 15,000,000    │ 12,000,000    │ 10,000,000    │
├───────────────┼───────────────┼───────────────┤
│ SPETSIFIKATSIYA                               │
├───────────────┼───────────────┼───────────────┤
│ Kategoriya    │ Kategoriya    │ Kategoriya    │
│ Telefonlar    │ Telefonlar    │ Telefonlar    │
├───────────────┼───────────────┼───────────────┤
│ Reyting       │ Reyting       │ Reyting       │
│ ⭐ 4.8 (120)  │ ⭐ 4.5 (85)   │ ⭐ 4.6 (42)   │
├───────────────┼───────────────┼───────────────┤
│ Seller        │ Seller        │ Seller        │
│ TechStore ✓   │ GadgetWorld   │ PixelShop     │
├───────────────┼───────────────┼───────────────┤
│ Yetkazish     │ Yetkazish     │ Yetkazish     │
│ 1-2 kun       │ 3-5 kun       │ 1-2 kun       │
├───────────────┼───────────────┼───────────────┤
│ [Sotib olish] │ [Sotib olish] │ [Sotib olish] │
│ [Olib tashlash]│[Olib tashlash]│[Olib tashlash]│
└───────────────┴───────────────┴───────────────┘
```

- Max 4 products in comparison
- "Solishtirish" button on product cards (adds to comparison bar)
- Floating comparison bar at bottom: "[2 ta mahsulot] [Solishtirish →]"
- Store comparison list in localStorage

---

## TASK 19: PRICE DROP NOTIFICATION (Favorites)

### 19.1 — Wishlist Enhancement

When a product in user's favorites has its price reduced:

```sql
-- Trigger: price drop notification
CREATE OR REPLACE FUNCTION trg_price_drop_notify()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.price < OLD.price THEN
    INSERT INTO notifications (user_id, type, title, body, link, data)
    SELECT
      f.user_id,
      'price_drop',
      'Narx tushdi!',
      format('%s — %s so''mdan %s so''mga tushdi',
        NEW.title,
        to_char(OLD.price, 'FM999,999,999'),
        to_char(NEW.price, 'FM999,999,999')),
      '/product/' || NEW.id,
      jsonb_build_object(
        'product_id', NEW.id,
        'old_price', OLD.price,
        'new_price', NEW.price
      )
    FROM favorites f
    WHERE f.product_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER product_price_drop_trigger
  AFTER UPDATE ON products
  FOR EACH ROW
  WHEN (NEW.price < OLD.price)
  EXECUTE FUNCTION trg_price_drop_notify();
```

---

## TASK 20: ONBOARDING

### 20.1 — New User Onboarding (3 slides)

Shown only once (after first registration):

**Slide 1:**
```
[illustration: shopping]
House Mobile ga xush kelibsiz!

O'zbekistonning eng yirik onlayn bozorida
eng yaxshi elektronikalarni toping.
```

**Slide 2:**
```
[illustration: secure payment]
Xavfsiz xarid qiling

To'lovlar escrow tizimi orqali himoyalangan.
3 kun ichida qaytarish kafolati.
```

**Slide 3:**
```
[illustration: social/community]
Bloggerlarni kuzating

Videolar ko'ring, sharhlar o'qing,
eng yaxshi mahsulotlarni tanlang.

[Boshlash →]
```

Store `onboarding_seen: true` in localStorage.

### 20.2 — New Seller Onboarding

When seller's application is approved and they first access seller dashboard:

**Step-by-step guide overlay:**
1. "Bu sizning dashboard — sotuvlaringizni bu yerda kuzating" → highlight stats
2. "Birinchi mahsulotingizni qo'shing" → highlight "Yangi mahsulot" button
3. "Buyurtmalarni bu yerda boshqaring" → highlight orders section
4. "Balansingizni bu yerda ko'ring va pul yeching" → highlight wallet

Dismissible, won't show again. Store in localStorage.

---

## TASK 21: ANALYTICS INTEGRATION

### 21.1 — Google Analytics 4

```tsx
// frontend/src/lib/analytics.ts
export function initGA() {
  const script = document.createElement('script');
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  script.async = true;
  document.head.appendChild(script);

  window.dataLayer = window.dataLayer || [];
  window.gtag = function() { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID);
}

// Track events
export function trackEvent(name: string, params?: Record<string, any>) {
  window.gtag?.('event', name, params);
}
```

### 21.2 — Conversion Funnel Tracking

Track these events:
```
view_item        → User views a product
add_to_cart      → User adds to cart
begin_checkout   → User starts checkout
add_payment_info → User enters payment
purchase         → Order completed
```

```tsx
// On product page view:
trackEvent('view_item', { item_id: product.id, item_name: product.title, price: product.price });

// On add to cart:
trackEvent('add_to_cart', { item_id: product.id, price: product.price, quantity: 1 });

// On checkout:
trackEvent('begin_checkout', { value: cartTotal, items: cartItems.length });

// On purchase complete:
trackEvent('purchase', { transaction_id: orderId, value: total, currency: 'UZS' });
```

---

## TASK 22: ERROR MONITORING (Sentry)

```bash
npm install @sentry/react
```

```tsx
// frontend/src/main.tsx
import * as Sentry from '@sentry/react';

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.MODE,
  tracesSampleRate: 0.1,  // 10% of transactions
  replaysSessionSampleRate: 0.01,
  replaysOnErrorSampleRate: 1.0,
});
```

Also add Error Boundary:
```tsx
// Wrap App in Sentry.ErrorBoundary
<Sentry.ErrorBoundary fallback={<ErrorFallbackPage />}>
  <App />
</Sentry.ErrorBoundary>
```

---

## TASK 23: SECURITY HARDENING

### 23.1 — Brute Force Protection

```sql
-- Migration 043: login_attempts.sql
CREATE TABLE IF NOT EXISTS login_attempts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone       text NOT NULL,
  ip_address  text,
  success     boolean NOT NULL DEFAULT false,
  attempted_at timestamptz DEFAULT now()
);

CREATE INDEX idx_login_attempts_phone ON login_attempts(phone, attempted_at DESC);

-- Check if phone is blocked (5 failures in last 3 minutes)
CREATE OR REPLACE FUNCTION is_login_blocked(p_phone text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER AS $$
  SELECT COUNT(*) >= 5
  FROM login_attempts
  WHERE phone = p_phone
    AND success = false
    AND attempted_at > now() - interval '3 minutes';
$$;
```

### 23.2 — Rate Limiting

Supabase built-in rate limiting + frontend debounce (300ms on search, 1000ms on form submissions).

### 23.3 — Accessibility Basics

- All `<img>` tags have `alt` attributes
- All interactive elements are keyboard navigable (tab order)
- Color contrast meets WCAG AA (4.5:1 for text)
- Focus indicators visible on all interactive elements
- Semantic HTML (proper heading hierarchy, landmarks)
- aria-labels on icon-only buttons

---

## TASK 24: STATIC PAGES (Complete Rewrite)

### 24.1 — Pages to Create/Rewrite

All static pages must be rewritten from scratch with professional, clean, simple design.

| Page | Route | Description |
|---|---|---|
| Biz haqimizda | /about | Company mission, team, vision |
| Qanday ishlaydi | /how-it-works | Step-by-step: buy, sell, earn |
| Ko'p so'raladigan savollar | /faq | Categorized FAQ (accordion) |
| Bog'lanish | /contact | Contact form, phone, email, address, map |
| Sotuvchi bo'lish | /become-seller | Benefits, requirements, CTA |
| Blogger bo'lish | /become-blogger | Benefits, tiers, monetization, CTA |
| Foydalanish shartlari | /terms | Terms of Service (from legal docs) |
| Maxfiylik siyosati | /privacy | Privacy Policy (from legal docs) |
| Qaytarish siyosati | /refund-policy | Refund & Return Policy |
| Hamjamiyat qoidalari | /community | Community Guidelines |

**Design requirements:**
- Clean, minimal, professional
- Mobile-first responsive
- Consistent with platform branding
- Large readable text (16px+ body)
- Proper heading hierarchy for SEO
- No unnecessary animations or decorations
- Simple, understandable Uzbek language

---

## TASK 25: SOCIAL FEATURES

### 25.1 — Share Product

Share button on product pages with options:
- Telegram (most popular in UZ)
- Instagram (copy link for stories)
- WhatsApp
- Copy link

```tsx
const shareUrl = `https://housemobile.uz/product/${product.slug}`;
const shareText = `${product.title} — ${formatPrice(product.price)} | House Mobile`;

// Telegram:
window.open(`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`);

// WhatsApp:
window.open(`https://wa.me/?text=${encodeURIComponent(shareText + ' ' + shareUrl)}`);

// Copy link:
navigator.clipboard.writeText(shareUrl);
toast.success("Havola nusxalandi");
```

### 25.2 — Following Feed

**Route:** `/feed`

Shows content from followed sellers and bloggers:
- New product listings from followed sellers
- New videos/reels from followed bloggers
- Chronological order (newest first)
- Infinite scroll pagination

```
┌──────────────────────────────────────────┐
│ 📡 Yangiliklar                           │
│                                          │
│ 🏪 TechStore UZ · 2 soat oldin          │
│ Yangi mahsulot qo'shdi                  │
│ ┌──────────────────────────────────────┐ │
│ │ [img] iPhone 15 Pro Max             │ │
│ │ 15,000,000 so'm                     │ │
│ │ [Ko'rish →]                         │ │
│ └──────────────────────────────────────┘ │
│                                          │
│ 🎬 @blogger_name · 5 soat oldin         │
│ Yangi video                             │
│ ┌──────────────────────────────────────┐ │
│ │ [video thumbnail]                   │ │
│ │ "iPhone 15 vs Samsung S24 — qaysi   │ │
│ │  biri yaxshiroq?"                   │ │
│ │ 👁 12.4K · ❤️ 890                   │ │
│ └──────────────────────────────────────┘ │
│                                          │
│ [loading more...]                        │
└──────────────────────────────────────────┘
```

---

## TASK 26: INTERNATIONALIZATION (i18n)

### 26.1 — Setup i18next

```bash
npm install i18next react-i18next i18next-browser-languagedetector
```

```tsx
// frontend/src/lib/i18n.ts
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import uz from '../locales/uz.json';
import ru from '../locales/ru.json';
import en from '../locales/en.json';

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      uz: { translation: uz },
      ru: { translation: ru },
      en: { translation: en },
    },
    fallbackLng: 'uz',
    interpolation: { escapeValue: false },
  });

export default i18n;
```

**Language structure (uz.json example):**
```json
{
  "common": {
    "search": "Qidirish",
    "cart": "Savat",
    "profile": "Profil",
    "login": "Kirish",
    "register": "Ro'yxatdan o'tish",
    "save": "Saqlash",
    "cancel": "Bekor qilish",
    "delete": "O'chirish",
    "edit": "Tahrirlash",
    "loading": "Yuklanmoqda...",
    "error": "Xatolik yuz berdi",
    "success": "Muvaffaqiyatli",
    "confirm": "Tasdiqlash"
  },
  "product": {
    "addToCart": "Savatga qo'shish",
    "buyNow": "Hozir sotib olish",
    "outOfStock": "Tugagan",
    "reviews": "Sharhlar",
    "similar": "O'xshash mahsulotlar",
    "compare": "Solishtirish",
    "share": "Ulashish"
  },
  "order": {
    "myOrders": "Mening buyurtmalarim",
    "status": {
      "pending": "Kutilmoqda",
      "processing": "Tayyorlanmoqda",
      "shipped": "Yo'lda",
      "delivered": "Yetkazildi",
      "cancelled": "Bekor qilingan"
    }
  }
}
```

**Languages: uz (primary), ru (secondary), en (additional)**

### 26.2 — Language Switcher

In user settings and footer:
```
🌐 Til: [O'zbekcha ▾]
         ├─ O'zbekcha
         ├─ Русский
         └─ English
```

Store preference in localStorage + profile (if logged in).

---

## TASK 27: PWA (Progressive Web App)

### 27.1 — PWA Configuration

**vite.config.ts:**
```bash
npm install vite-plugin-pwa
```

```tsx
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'House Mobile',
        short_name: 'House Mobile',
        description: "O'zbekistonning eng yirik onlayn bozori",
        theme_color: '#070d1a',
        background_color: '#070d1a',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512-maskable.png', sizes: '512x512',
            type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*supabase.*\/storage/,
            handler: 'CacheFirst',
            options: { cacheName: 'images', expiration: { maxEntries: 100 } }
          }
        ]
      }
    })
  ]
});
```

---

## TASK 28: CI/CD PIPELINE

### 28.1 — GitHub Actions

```yaml
# .github/workflows/deploy.yml
name: Build & Deploy

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'npm'
          cache-dependency-path: frontend/package-lock.json

      - name: Install dependencies
        working-directory: frontend
        run: npm ci

      - name: TypeScript check
        working-directory: frontend
        run: npx tsc --noEmit

      - name: Lint
        working-directory: frontend
        run: npm run lint

      - name: Build
        working-directory: frontend
        run: npm run build
        env:
          VITE_SUPABASE_URL: ${{ secrets.VITE_SUPABASE_URL }}
          VITE_SUPABASE_ANON_KEY: ${{ secrets.VITE_SUPABASE_ANON_KEY }}

      - name: Deploy to Vercel
        if: github.ref == 'refs/heads/main' && github.event_name == 'push'
        uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          working-directory: frontend
```

---

---

# PART V: SELLER & BLOGGER DASHBOARD — DETAILED DESIGN SPECIFICATIONS

> Design philosophy: Dark theme (consistent with admin panel), clean and professional, mobile-first. Every screen must look premium on a 375px phone screen. Seller and Blogger dashboards share the same layout system but have different content.

---

## SELLER DASHBOARD DESIGN SYSTEM

### Layout Architecture

**Desktop (≥1024px):**
```
┌──────────┬────────────────────────────────────────────┐
│          │                                            │
│  SIDEBAR │          MAIN CONTENT AREA                 │
│  (w-60)  │          (flex-1, p-6)                     │
│          │                                            │
│  ┌─────┐ │                                            │
│  │ Logo│ │                                            │
│  └─────┘ │                                            │
│          │                                            │
│  Dashboard│                                            │
│  Buyurtma│                                            │
│  Mahsulot│                                            │
│  Hamyon  │                                            │
│  Sozlama │                                            │
│          │                                            │
│          │                                            │
│          │                                            │
│  ┌─────┐ │                                            │
│  │User │ │                                            │
│  │Info │ │                                            │
│  └─────┘ │                                            │
└──────────┴────────────────────────────────────────────┘
```

**Mobile (<1024px):**
```
┌──────────────────────────────────────────┐
│ ☰  SELLER DASHBOARD       🔔  👤        │  ← Header with hamburger
├──────────────────────────────────────────┤
│                                          │
│           MAIN CONTENT AREA              │
│           (full width, px-4)             │
│                                          │
│                                          │
└──────────────────────────────────────────┘

Hamburger (☰) opens left drawer:
┌──────────────┐
│ ┌──────────┐ │
│ │  Avatar  │ │
│ │  Ism     │ │
│ │  @user   │ │
│ └──────────┘ │
│              │
│ 📊 Dashboard │
│ 📦 Buyurtma  │
│ 🛍 Mahsulot  │
│ 💳 Hamyon    │
│ ⚙️ Sozlamalar│
│              │
│ ─────────── │
│ ← Ilovaga   │
│   qaytish   │
└──────────────┘
```

**Theme:**
```
Background:     #070d1a (same as admin)
Card:           #0e1829
Border:         border-white/[0.08]
Primary text:   text-slate-100
Secondary:      text-slate-400
Accent:         #3C50E0 (indigo, used sparingly)

The sidebar uses the same dark styling as AdminSidebar.
Navigation items: icon + label, active state = bg-white/[0.06] + accent left border
```

---

### SELLER PAGE 1: Dashboard (/seller/dashboard)

**Top section — Stats cards (horizontal scroll on mobile):**

```
Mobile (swipeable horizontal scroll):
←  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  →
   │📦 Bugungi │ │💰 Umumiy  │ │💳 Balans  │ │⭐ Reyting │ │🛍 Mahsulot│ │📊 Bu oy  │
   │buyurtmalar│ │daromad   │ │          │ │          │ │lar       │ │sotilgan  │
   │   12 ta   │ │ 45.2M    │ │ 2.3M     │ │ 4.6/5    │ │  85 ta   │ │ 142 ta   │
   └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘ └──────────┘

Desktop (2 rows × 3 columns):
┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐
│ 📦 Bugungi        │ │ 💰 Umumiy daromad │ │ 💳 Joriy balans   │
│ buyurtmalar      │ │                  │ │                  │
│                  │ │                  │ │                  │
│     12 ta        │ │  45,200,000 so'm │ │   2,300,000 so'm │
│ ↑ 3 ta kechaga   │ │ ↑ 12% o'tgan oyga│ │                  │
│   nisbatan       │ │   nisbatan       │ │ [Pul yechish →]  │
└──────────────────┘ └──────────────────┘ └──────────────────┘
┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐
│ ⭐ O'rtacha       │ │ 🛍 Mahsulotlar    │ │ 📊 Bu oy sotilgan│
│ reyting          │ │                  │ │                  │
│                  │ │                  │ │                  │
│    4.6 / 5       │ │     85 ta        │ │     142 ta       │
│ 234 ta sharh     │ │ 3 ta kam zaxira  │ │ ↑ 18% o'tgan oyga│
└──────────────────┘ └──────────────────┘ └──────────────────┘
```

Each card:
- bg-[#0e1829] rounded-2xl border border-white/[0.08]
- Icon + label at top (text-slate-500, text-[11px], font-bold, uppercase)
- Value in center (text-slate-100, text-[22px], font-black)
- Comparison/subtitle at bottom (text-emerald-400 for positive, text-red-400 for negative)
- Balance card has a small "Pul yechish →" link in accent color

**Quick actions (below stats, horizontal row):**
```
┌─────────────────────────────────────────────────────────────┐
│ [+ Yangi mahsulot]    [📋 Barcha buyurtmalar]    [💳 Pul yechish] │
└─────────────────────────────────────────────────────────────┘
```
- 3 buttons in a row (desktop) or horizontal scroll (mobile)
- Each: bg-white/[0.04] border border-white/[0.08] rounded-xl px-4 py-2.5
- Icon + text, text-[12px] font-bold text-slate-300
- Hover: bg-white/[0.08]

**30-day sales chart (AreaChart):**
```
┌──────────────────────────────────────────────────────┐
│ Savdo statistikasi                    [7K] [30K] [90K] │
│                                                      │
│     ╭──╮                                             │
│    ╱    ╲         ╭──╮                               │
│   ╱      ╲       ╱    ╲    ╭─╮                       │
│  ╱        ╲─────╱      ╲──╱   ╲                      │
│ ╱                              ╲────                 │
│▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓             │
│ 22.02          07.03          22.03                   │
│                                                      │
│ Hover tooltip: "08.03.2026 — 1,450,000 so'm"        │
└──────────────────────────────────────────────────────┘
```
- Recharts AreaChart
- Fill: gradient from accent (opacity 0.15) to transparent
- Stroke: accent color (#3C50E0)
- Period selector: 7 kun / 30 kun / 90 kun (small toggle buttons top-right)
- Card: bg-[#0e1829] rounded-2xl border border-white/[0.08] p-5
- Mobile: full width, same height

**Recent orders (compact list, last 5):**
```
┌──────────────────────────────────────────────────────────────┐
│ Oxirgi buyurtmalar                        [Barchasini ko'rish →] │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│ #A1B2C3  iPhone 15 Pro · Ism Familiya                       │
│ 15,000,000 so'm                     2 soat oldin  🟡 Yangi  │
│ ─────────────────────────────────────────────────────────── │
│ #D4E5F6  AirPods Pro · Boshqa Ism                           │
│ 3,500,000 so'm                      5 soat oldin  🔵 Tayyor │
│ ─────────────────────────────────────────────────────────── │
│ #G7H8I9  MacBook Air · Ism                                  │
│ 22,000,000 so'm                     kecha         🟣 Yo'lda │
│ ─────────────────────────────────────────────────────────── │
│ #J1K2L3  Samsung Watch · Ism                                │
│ 4,200,000 so'm                      kecha         🟢 Yetdi  │
│ ─────────────────────────────────────────────────────────── │
│ #M4N5O6  USB-C kabel · Ism                                  │
│ 85,000 so'm                         2 kun oldin   🟢 Yetdi  │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```
- Each row: order number + product + customer (left), price + time + status badge (right)
- Status badges: 🟡 Yangi (amber), 🔵 Tayyorlanmoqda (blue), 🟣 Yo'lda (purple), 🟢 Yetkazildi (emerald), 🔴 Bekor (red)
- Compact: no borders between items, just subtle separator line
- Click any row → navigate to /seller/orders/:id
- "Barchasini ko'rish →" link top-right → /seller/orders

**Top 5 products (by revenue, compact list):**
```
┌──────────────────────────────────────────────────────────────┐
│ Eng ko'p sotilgan                     [Barcha mahsulotlar →] │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│ 1  [📱] iPhone 15 Pro Max            142 ta    32.4M so'm   │
│ 2  [📱] iPhone 15 Pro                 89 ta    18.2M so'm   │
│ 3  [🎧] AirPods Pro 2                 67 ta     5.8M so'm   │
│ 4  [⌚] Apple Watch Ultra              34 ta     4.1M so'm   │
│ 5  [💻] MacBook Air M3                12 ta     3.6M so'm   │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

**Recent reviews (last 3):**
```
┌──────────────────────────────────────────────────────────────┐
│ Oxirgi sharhlar                                              │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│ ⭐⭐⭐⭐⭐  iPhone 15 Pro · @user_name · 3 soat oldin        │
│ "Zo'r telefon, juda tez yetkazib berishdi. Rahmat!"         │
│ ─────────────────────────────────────────────────────────── │
│ ⭐⭐⭐⭐   AirPods Pro · @buyer123 · kecha                   │
│ "Yaxshi, lekin qutisi biroz ezilgan edi"                    │
│ ─────────────────────────────────────────────────────────── │
│ ⭐⭐⭐⭐⭐  MacBook Air · @another · 2 kun oldin             │
│ "Mukammal! Original, kafolat bilan. Tavsiya qilaman"        │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

---

### SELLER PAGE 2: Buyurtmalar (/seller/orders)

**Header with filters:**
```
┌──────────────────────────────────────────────────────────────┐
│ Buyurtmalar                                    [🔍 Qidirish] │
│                                                              │
│ [Barchasi] [Yangi ●3] [Tayyorlanmoqda] [Yo'lda] [Yetkazildi] [Bekor] │
└──────────────────────────────────────────────────────────────┘
```
- Active tab: bg-white/[0.08] text-slate-100
- "Yangi" tab shows unread count badge (red dot with number)

**Desktop: Table view (hidden lg:block)**
```
┌────┬──────────────┬──────────────┬────────────────┬────────────┬──────────┬──────────┐
│ #  │ Buyurtma     │ Mijoz        │ Mahsulot       │ Summa      │ Sana     │ Holat    │
├────┼──────────────┼──────────────┼────────────────┼────────────┼──────────┼──────────┤
│ 1  │ #A1B2C3      │ Ism Familiya │ iPhone 15 Pro  │ 15,000,000 │ 2 soat   │ [Yangi▾] │
│ 2  │ #D4E5F6      │ Boshqa Ism   │ AirPods Pro    │  3,500,000 │ 5 soat   │ [Tayyor▾]│
│ 3  │ #G7H8I9      │ Ism          │ MacBook Air    │ 22,000,000 │ kecha    │ [Yo'lda▾]│
└────┴──────────────┴──────────────┴────────────────┴────────────┴──────────┴──────────┘
```

**Status dropdown (click on status badge):**
```
[Yangi ▾]
  ├─ ✓ Yangi               ← current
  ├─ → Tayyorlanmoqda      ← click to change
  ├─ → Yo'lga chiqdi
  └─ ✕ Bekor qilish
```
- Each option shows an arrow (→) for forward transitions
- Current status has a checkmark (✓)
- "Bekor qilish" is red text
- Changing status → confirm modal with optional note input:
  ```
  ┌──────────────────────────────────────┐
  │ Holatni o'zgartirish                 │
  │                                      │
  │ Yangi → Tayyorlanmoqda               │
  │                                      │
  │ Izoh (ixtiyoriy):                    │
  │ [Mahsulot tayyorlanmoqda, bugun     ]│
  │ [jo'natiladi                        ]│
  │                                      │
  │ [Bekor qilish]      [Tasdiqlash]     │
  └──────────────────────────────────────┘
  ```

**Mobile: Card list (lg:hidden)**
```
┌──────────────────────────────────────┐
│ #A1B2C3 · 2 soat oldin              │
│ iPhone 15 Pro                        │
│ Ism Familiya · +998 90 123 45 67    │
│ 15,000,000 so'm          🟡 Yangi   │
│                          [Batafsil →]│
└──────────────────────────────────────┘
```

**Order detail page (/seller/orders/:id):**

```
┌──────────────────────────────────────────────────────────────┐
│ ← Buyurtma #A1B2C3                          🟡 Yangi        │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│ MAHSULOT                                                     │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ [📱 img]  iPhone 15 Pro Max 256GB                       │ │
│ │           Qora · 256GB                                  │ │
│ │           1 dona × 15,000,000 so'm                      │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
│ MIJOZ                                                        │
│ Ism Familiya                                                 │
│ +998 90 123 45 67                                            │
│ Toshkent sh., Chilonzor t., 7-mavze, 12-uy, 45-xonadon     │
│                                                              │
│ BUYURTMA TARIXI (Timeline)                                   │
│                                                              │
│   ✅ Buyurtma qabul qilindi          22.03.2026  14:30       │
│   │                                                          │
│   ⏳ Tayyorlash kutilmoqda            —                      │
│   │                                                          │
│   ○ Yo'lga chiqdi                     —                      │
│   │                                                          │
│   ○ Yetkazildi                        —                      │
│                                                              │
│ IZOH QO'SHISH                                                │
│ [Mahsulot tayyorlanmoqda...                              ]   │
│                                                              │
│ AMALLAR                                                      │
│ ┌────────────────────┐ ┌────────────────────────┐            │
│ │  ✕ Bekor qilish    │ │  → Tayyorlanmoqda      │            │
│ └────────────────────┘ └────────────────────────┘            │
│                                                              │
│ MOLIYA                                                       │
│ Mahsulot narxi:       15,000,000 so'm                        │
│ Platform komissiyasi:  -1,500,000 so'm (10%)                 │
│ Sizga tushadi:        13,500,000 so'm                        │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

---

### SELLER PAGE 3: Mahsulotlar (/seller/products)

**Header:**
```
┌──────────────────────────────────────────────────────────────┐
│ Mahsulotlar (85 ta)                       [+ Yangi mahsulot] │
│                                                              │
│ [🔍 Qidirish...]     Tartiblash: [Eng yangi ▾]              │
└──────────────────────────────────────────────────────────────┘
```

**Desktop: Table (hidden lg:block)**
```
┌────┬──────────────────┬────────────┬────────────┬────────┬────────────┬──────┐
│ #  │ Mahsulot         │ Narx       │ Zaxira     │ Ko'rish│ Sotilgan   │ Amal │
├────┼──────────────────┼────────────┼────────────┼────────┼────────────┼──────┤
│ 1  │ [img] iPhone 15  │ 15,000,000 │ ████░ 12   │ 4,200  │ 142 ta     │ [✏️]  │
│ 2  │ [img] AirPods    │  3,500,000 │ █░░░░  3   │ 2,100  │  67 ta     │ [✏️]  │
│ 3  │ [img] MacBook    │ 22,000,000 │ ░░░░░  0   │   890  │  12 ta     │ [✏️]  │
└────┴──────────────────┴────────────┴────────────┴────────┴────────────┴──────┘
```

**Stock progress bar colors:**
- Stock > 10: green (bg-emerald-500)
- Stock 5-10: amber (bg-amber-500)
- Stock 1-4: red (bg-red-500)
- Stock 0: red text "Tugagan" badge, row slightly dimmed

**Mobile: Card list (lg:hidden)**
```
┌──────────────────────────────────────┐
│ [📱] iPhone 15 Pro Max              │
│ 15,000,000 so'm                     │
│ Zaxira: ████░ 12 ta                 │
│ 👁 4,200 · 📦 142 sotilgan          │
│                          [Tahrirlash]│
└──────────────────────────────────────┘
```

**Add product (multi-step form, 4 steps):**

```
Step indicator:
  [1 Ma'lumotlar] → [2 Rasmlar] → [3 Variantlar] → [4 Tekshirish]
   ●──────────────────○──────────────────○──────────────────○
```

**Step 1 — Ma'lumotlar:**
```
Mahsulot nomi *        [iPhone 15 Pro Max 256GB              ]
Tavsif *               [Yangi, original, kafolat bilan.      ]
                       [A17 Pro chip, 48MP kamera...         ]
Kategoriya *           [Telefonlar                         ▾ ]
Narx (so'm) *          [15,000,000                           ]
Eski narx (ixtiyoriy)  [18,000,000                           ]
Yetkazish muddati *    ○ Tezkor (1-2 kun)
                       ● Standart (3-5 kun)
                       ○ Uzoq (7-14 kun)
Zaxira soni *          [25                                   ]
  (Seller bo'lganligi uchun so'raladi)

                                              [Keyingi qadam →]
```

**Step 2 — Rasmlar:**
```
┌─────────────────────────────────────────────────────┐
│                                                     │
│  ┌──────────────┐  ┌─────────┐  ┌─────────┐       │
│  │              │  │         │  │         │       │
│  │  ASOSIY RASM │  │  Rasm 2 │  │  Rasm 3 │       │
│  │  (drag here) │  │         │  │         │       │
│  │    400×400   │  │ 200×200 │  │ 200×200 │       │
│  │              │  │   [×]   │  │   [×]   │       │
│  └──────────────┘  └─────────┘  └─────────┘       │
│                                                     │
│  ┌─────────┐  ┌─────────┐                          │
│  │   [+]   │  │   [+]   │  Maks 10 ta rasm        │
│  │  Qo'shish│  │         │                          │
│  └─────────┘  └─────────┘                          │
│                                                     │
│  📎 Rasm yuklang yoki shu yerga tashlang            │
│  PNG, JPG, WebP · Maks 5MB                          │
│                                                     │
│  [← Orqaga]                        [Keyingi qadam →]│
└─────────────────────────────────────────────────────┘
```

**Step 3 — Variantlar:**
```
┌─────────────────────────────────────────────────────┐
│ Variantlar                                          │
│                                                     │
│ [✓] Bu mahsulotda variantlar bor                    │
│                                                     │
│ ┌────────┬──────────┬─────────────┬────────┬──────┐│
│ │ Rang   │ Xotira   │ Narx        │ Zaxira │      ││
│ ├────────┼──────────┼─────────────┼────────┼──────┤│
│ │ [Qora ]│ [128GB  ]│ [15,000,000]│ [12   ]│ [🗑] ││
│ │ [Qora ]│ [256GB  ]│ [18,000,000]│ [ 8   ]│ [🗑] ││
│ │ [Oq   ]│ [128GB  ]│ [15,000,000]│ [ 5   ]│ [🗑] ││
│ │ [Oq   ]│ [256GB  ]│ [18,000,000]│ [ 3   ]│ [🗑] ││
│ └────────┴──────────┴─────────────┴────────┴──────┘│
│                                                     │
│ [+ Variant qo'shish]                                │
│                                                     │
│ Rang uchun HEX:  Qora [#000000]  Oq [#FFFFFF]      │
│                                                     │
│ [← Orqaga]                        [Keyingi qadam →] │
└─────────────────────────────────────────────────────┘
```

**Step 4 — Tekshirish (Review before publish):**
```
┌─────────────────────────────────────────────────────┐
│ Tekshirish va nashr qilish                          │
│                                                     │
│ ┌──────────────┐  iPhone 15 Pro Max 256GB           │
│ │  [asosiy     │  Kategoriya: Telefonlar            │
│ │   rasm]      │  Yetkazish: Standart (3-5 kun)     │
│ │              │                                    │
│ └──────────────┘  Narx: 15,000,000 so'm             │
│                   Eski narx: 18,000,000 so'm (-17%) │
│                                                     │
│ Tavsif:                                             │
│ Yangi, original, kafolat bilan. A17 Pro chip...     │
│                                                     │
│ Rasmlar: 5 ta ✓                                     │
│ Variantlar: 4 ta (2 rang × 2 xotira)               │
│ Jami zaxira: 28 ta                                  │
│                                                     │
│ [← Orqaga]                      [✓ Nashr qilish]    │
└─────────────────────────────────────────────────────┘
```

---

### SELLER PAGE 4: Hamyon (/seller/wallet)

**Balance hero card:**
```
┌──────────────────────────────────────────────────────────────┐
│                                                              │
│  ┌────────────────────────────────────────────────────────┐  │
│  │                                                        │  │
│  │         Joriy balans                                   │  │
│  │                                                        │  │
│  │         2,300,000 so'm                                 │  │
│  │                                                        │  │
│  │  Umumiy daromad          Yechib olingan                │  │
│  │  45,200,000 so'm        42,900,000 so'm               │  │
│  │                                                        │  │
│  │              [ 💳 Pul yechish ]                        │  │
│  │                                                        │  │
│  └────────────────────────────────────────────────────────┘  │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

Card design:
- bg-gradient-to-br from-[#0e1829] to-[#131f33]
- Large balance number: text-[28px] font-black text-slate-100
- Sub-stats: text-[13px] text-slate-400
- "Pul yechish" button: bg-white/[0.10] border border-white/[0.15] rounded-xl

**Withdrawal flow (Bottom sheet on mobile, Modal on desktop):**

```
STEP 1:
┌──────────────────────────────────────┐
│ Pul yechish                     [×] │
├──────────────────────────────────────┤
│                                      │
│ Mavjud balans: 2,300,000 so'm       │
│                                      │
│ Summa *                              │
│ [500,000                        ] so'm│
│                                      │
│ Karta raqami *                       │
│ [8600  1234  5678  9012         ]    │
│                                      │
│ Karta egasi                          │
│ [ISM FAMILIYA                   ]    │
│                                      │
│ ⓘ 1,000,000 so'mdan ortiq summa     │
│   admin tasdiqlashini talab qiladi   │
│                                      │
│ [          SMS yuborish →          ] │
│                                      │
└──────────────────────────────────────┘

STEP 2:
┌──────────────────────────────────────┐
│ SMS tasdiqlash                  [×] │
├──────────────────────────────────────┤
│                                      │
│ +998 90 *** ** 67 raqamiga           │
│ 6 xonali kod yuborildi              │
│                                      │
│       ┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐ ┌──┐│
│       │  │ │  │ │  │ │  │ │  │ │  │ │
│       └──┘ └──┘ └──┘ └──┘ └──┘ └──┘│
│                                      │
│       Kod 4:32 da tugaydi            │
│                                      │
│ [Qayta yuborish]                     │
│                                      │
│ [         Tasdiqlash →             ] │
│                                      │
└──────────────────────────────────────┘

STEP 3a (≤ 1M so'm — auto):
┌──────────────────────────────────────┐
│                                      │
│              ✅                       │
│                                      │
│      Muvaffaqiyatli!                 │
│                                      │
│      500,000 so'm                    │
│      8600 **** 9012 kartaga          │
│                                      │
│      1-3 ish kuni ichida             │
│      kartangizga tushadi             │
│                                      │
│ [            Yopish              ]   │
│                                      │
└──────────────────────────────────────┘

STEP 3b (> 1M so'm — admin approval):
┌──────────────────────────────────────┐
│                                      │
│              ⏳                       │
│                                      │
│      So'rov qabul qilindi           │
│                                      │
│      2,300,000 so'm                  │
│      8600 **** 9012 kartaga          │
│                                      │
│      Admin tasdiqlashini kutish      │
│      kerak (odatda 24 soat ichida)   │
│                                      │
│ [            Yopish              ]   │
│                                      │
└──────────────────────────────────────┘
```

**Transaction history (grouped by month):**
```
┌──────────────────────────────────────────────────────────────┐
│ Tranzaksiya tarixi                                           │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│ MART 2026                                                    │
│                                                              │
│ 💰  iPhone 15 Pro sotildi             +13,500,000 so'm      │
│     Komissiya: -1,500,000 (10%)        22.03 · 14:30        │
│ ─────────────────────────────────────────────────────────── │
│ 💳  Pul yechildi (8600 **** 9012)      -2,000,000 so'm      │
│     Holat: ✅ Bajarildi                 20.03 · 10:15        │
│ ─────────────────────────────────────────────────────────── │
│ 🔄  Refund: AirPods Pro                -3,150,000 so'm      │
│     Holat: Tasdiqlangan                 18.03 · 16:45        │
│ ─────────────────────────────────────────────────────────── │
│ 💰  AirPods Pro sotildi                +3,150,000 so'm      │
│     Komissiya: -350,000 (10%)           15.03 · 09:20        │
│                                                              │
│ FEVRAL 2026                                                  │
│ ...                                                          │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

Transaction row design:
- Icon by type: 💰 green for sales, 💳 blue for withdrawal, 🔄 amber for refund
- Amount: text-emerald-400 for positive (+), text-red-400 for negative (-)
- Subtitle: text-slate-500, text-[11px]
- Date: text-slate-600, right-aligned

---

## BLOGGER DASHBOARD DESIGN SYSTEM

### Layout

**Same layout as Seller Dashboard:**
- Desktop: dark sidebar (w-60) + main content
- Mobile: hamburger (☰) + left drawer
- Same theme colors (#070d1a, #0e1829)

**Blogger sidebar items:**
```
📊 Dashboard          → /blogger/dashboard
🎬 Videolarim         → /blogger/videos
💰 Daromad            → /blogger/earnings
📢 Kampaniyalar       → /blogger/campaigns
⚙️ Sozlamalar         → /blogger/settings

─────────────
← Ilovaga qaytish
```

---

### BLOGGER PAGE 1: Dashboard (/blogger/dashboard)

**Stats cards (horizontal scroll on mobile, 2×2 grid on desktop):**
```
┌──────────────────┐ ┌──────────────────┐
│ 👁 Jami ko'rishlar│ │ 💰 Bu oy daromad  │
│                  │ │                  │
│   2,450,000      │ │   850,000 so'm   │
│ ↑ 15% o'tgan oyga│ │ ↑ 22% o'tgan oyga│
└──────────────────┘ └──────────────────┘
┌──────────────────┐ ┌──────────────────┐
│ 🎬 Videolar soni  │ │ 🏆 Daraja         │
│                  │ │                  │
│     85 ta        │ │   🥈 SILVER       │
│ 3 ta bu oy      │ │ ████████░░ 80%   │
│                  │ │ Gold gacha: 20%  │
└──────────────────┘ └──────────────────┘
```

**Tier progress card (inside the Daraja stats card):**
- Progress bar showing how close to next tier
- Below progress bar: "Gold darajaga 200,000 ko'rish qoldi"
- Tier badge colors:
  - Gold: bg-amber-500/10 text-amber-400 border-amber-500/20
  - Silver: bg-slate-400/10 text-slate-300 border-slate-400/20
  - Bronze: bg-orange-600/10 text-orange-400 border-orange-600/20

**30-day views chart (AreaChart):**
```
Same design as seller chart, but tracking views instead of revenue.
Y-axis: views (1K, 5K, 10K, etc.)
Fill gradient: purple/violet theme to differentiate from seller blue
```

**Top 5 videos (compact list):**
```
┌──────────────────────────────────────────────────────────────┐
│ Eng mashhur videolarim                                       │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│ 1  [🖼 thumb]  iPhone 15 vs Samsung S24      👁 45,200       │
│               3 hafta oldin                  ❤️ 2,300        │
│ ─────────────────────────────────────────────────────────── │
│ 2  [🖼 thumb]  Eng yaxshi aksessuarlar       👁 32,100       │
│               1 oy oldin                     ❤️ 1,800        │
│ ─────────────────────────────────────────────────────────── │
│ 3  [🖼 thumb]  MacBook Air M3 — 30 kun       👁 28,500       │
│               2 oy oldin                     ❤️ 1,500        │
│ ─────────────────────────────────────────────────────────── │
│ 4  [🖼 thumb]  AirPods Pro 2 review          👁 21,300       │
│               2 oy oldin                     ❤️ 980          │
│ ─────────────────────────────────────────────────────────── │
│ 5  [🖼 thumb]  Budget telefonlar TOP 5       👁 18,700       │
│               3 oy oldin                     ❤️ 750          │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

---

### BLOGGER PAGE 2: Videolarim (/blogger/videos)

**Grid layout:**
```
Mobile (2 columns):
┌─────────────────┐ ┌─────────────────┐
│ [video thumb   ]│ │ [video thumb   ]│
│         👁 45.2K│ │         👁 32.1K│
│         ❤️ 2.3K │ │         ❤️ 1.8K │
├─────────────────┤ ├─────────────────┤
│ iPhone 15 vs    │ │ Eng yaxshi      │
│ Samsung S24     │ │ aksessuarlar    │
│ 3 hafta oldin   │ │ 1 oy oldin      │
└─────────────────┘ └─────────────────┘

Desktop (3-4 columns):
Same cards but wider, more columns
```

Video card design:
- Thumbnail: rounded-xl, aspect-video (16:9)
- Stats overlay: bottom-right of thumbnail, bg-black/60 rounded-md px-1.5 py-0.5
  - 👁 view count + ❤️ like count (text-[10px] font-bold text-white)
- Title below: text-[13px] font-bold text-slate-200, 2-line clamp
- Date: text-[11px] text-slate-500

**Video detail page (/blogger/videos/:id):**
```
┌──────────────────────────────────────────────────────────────┐
│ ← Videolarim                                                │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │                                                          │ │
│ │                   [VIDEO PREVIEW]                        │ │
│ │                     ▶ Play                               │ │
│ │                                                          │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
│ iPhone 15 vs Samsung S24 — qaysi biri yaxshiroq?            │
│ 3 hafta oldin · 📅 01.03.2026                                │
│                                                              │
│ STATISTIKA                                                   │
│ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐        │
│ │👁 Ko'rish │ │❤️ Like    │ │💬 Sharh   │ │📤 Ulashish│        │
│ │  45,200  │ │  2,300   │ │    89    │ │   120    │        │
│ └──────────┘ └──────────┘ └──────────┘ └──────────┘        │
│                                                              │
│ DAROMAD                                                      │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ View daromad:        45,200 × 10 UZS =    452,000 so'm  │ │
│ │ Kampaniya daromad:   "iPhone reklama"  =    650,000 so'm │ │
│ │ ──────────────────────────────────────────────────────── │ │
│ │ JAMI:                                   1,102,000 so'm  │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
│ KAMPANIYALAR (agar bu videoda reklama bo'lsa)               │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ 📢 iPhone 15 Reklama · TechStore UZ                      │ │
│ │ ████████░░░░ 65% (65K/100K views) · 🟢 Aktiv             │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

---

### BLOGGER PAGE 3: Daromad (/blogger/earnings)

**Balance card (same style as seller wallet):**
```
┌────────────────────────────────────────────────────────────┐
│                                                            │
│         Joriy balans                                       │
│                                                            │
│         850,000 so'm                                       │
│                                                            │
│  Jami ishlangan          Yechib olingan                    │
│  3,200,000 so'm          2,350,000 so'm                   │
│                                                            │
│                [ 💳 Pul yechish ]                          │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

Withdrawal flow: **identical to seller** (bottom sheet, 3 steps, 1M+ admin approval).

**Earnings table:**
```
┌──────────────────────────────────────────────────────────────┐
│ Daromad tarixi                           Filtr: [Bu oy ▾]   │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│ 🔵  View daromad · 22.03.2026                                │
│     iPhone 15 vs Samsung S24                                 │
│     2,100 views × 10 UZS              +21,000 so'm          │
│ ─────────────────────────────────────────────────────────── │
│ 🟢  Kampaniya daromad · 20.03.2026                           │
│     "iPhone 15 Reklama" · TechStore UZ                       │
│     5,200 views × 0.001$/view          +52,000 so'm          │
│ ─────────────────────────────────────────────────────────── │
│ 🔴  Pul yechildi · 18.03.2026                                │
│     8600 **** 9012                     -500,000 so'm         │
│     Holat: ✅ Bajarildi                                      │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

Color coding:
- 🔵 View revenue = blue (bg-blue-500/10, text-blue-400)
- 🟢 Campaign revenue = green (bg-emerald-500/10, text-emerald-400)
- 🔴 Withdrawal = red (bg-red-500/10, text-red-400)

---

### BLOGGER PAGE 4: Kampaniyalar (/blogger/campaigns)

**Campaign cards:**
```
┌──────────────────────────────────────────────────────────────┐
│ Kampaniyalarim                                               │
│                                                              │
│ [Aktiv ●2] [Tugagan] [Barchasi]                              │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ 📢 iPhone 15 Reklama                        🟢 Aktiv     │ │
│ │ TechStore UZ                                             │ │
│ │                                                          │ │
│ │ Progress:                                                │ │
│ │ ████████████░░░░░░░░ 65,000 / 100,000 ko'rish           │ │
│ │                                                          │ │
│ │ 💰 Daromad: 650,000 so'm                                 │ │
│ │ 📅 01.03 — 31.03.2026                                    │ │
│ │ 💵 CPV: 0.001 $/view                                     │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ 📢 AirPods Pro Aksiya                       🟢 Aktiv     │ │
│ │ AudioShop UZ                                             │ │
│ │                                                          │ │
│ │ Progress:                                                │ │
│ │ ████████████████████ 50,000 / 50,000 ko'rish ✅          │ │
│ │                                                          │ │
│ │ 💰 Daromad: 500,000 so'm                                 │ │
│ │ 📅 15.03 — 25.03.2026                                    │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

Campaign card design:
- bg-[#0e1829] rounded-2xl border border-white/[0.08] p-4
- Progress bar: h-2 rounded-full bg-white/[0.06], fill with accent gradient
- 100% completed: progress bar turns green + ✅ checkmark
- Status badges: 🟢 Aktiv (emerald), ⏸ Pauzada (amber), ✅ Tugagan (slate), ❌ Bekor (red)

---

### BLOGGER PAGE 5: Sozlamalar (/blogger/settings)

**Sections (scrollable page with clear dividers):**

```
┌──────────────────────────────────────────────────────────────┐
│ Sozlamalar                                                   │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│ PROFIL                                                       │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ [Avatar]  Ism Familiya                                   │ │
│ │           @blogger_name                                  │ │
│ │           Bio: Tech blogger, gadget lover                │ │
│ │                                        [Tahrirlash →]    │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
│ MONETIZATSIYA                                                │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │                                                          │ │
│ │  Holat:          🟢 Aktiv                                │ │
│ │  Daraja:         🥈 Silver                               │ │
│ │  CPV stavka:     10 UZS / ko'rish                        │ │
│ │                                                          │ │
│ │  ┌──────────────────────────────────────────────────────┐ │ │
│ │  │ ℹ️ Sizning CPV stavkangiz Silver darajaga asoslangan.│ │ │
│ │  │ Gold darajaga chiqsangiz CPV stavka oshadi.          │ │ │
│ │  │                                                      │ │ │
│ │  │ Gold uchun kerak:                                    │ │ │
│ │  │ ✅ 50+ video (sizda: 85)                             │ │ │
│ │  │ ✅ 50,000+ likes (sizda: 52,300)                     │ │ │
│ │  │ ❌ 1,000,000+ views (sizda: 820,000)                 │ │ │
│ │  │                                                      │ │ │
│ │  │ ████████░░ 82% — Gold ga 180,000 view qoldi         │ │ │
│ │  └──────────────────────────────────────────────────────┘ │ │
│ │                                                          │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
│ BILDIRISHNOMALAR                                             │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ Yangi kampaniya              [═══✓═══]                   │ │
│ │ Daromad yangiliklari         [═══✓═══]                   │ │
│ │ Daraja o'zgarishi            [═══✓═══]                   │ │
│ │ Tizim bildirishnomalari      [═══✓═══]                   │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
│ YORDAM                                                       │
│ ┌──────────────────────────────────────────────────────────┐ │
│ │ 📖 Monetizatsiya qanday ishlaydi?              [→]      │ │
│ │ 📖 Daraja tizimi haqida                        [→]      │ │
│ │ 📖 Ko'p so'raladigan savollar                  [→]      │ │
│ │ 📧 Qo'llab-quvvatlash bilan bog'lanish         [→]      │ │
│ └──────────────────────────────────────────────────────────┘ │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

---

## SHARED COMPONENTS (Seller + Blogger)

### Withdrawal Bottom Sheet Component

Both seller and blogger use the **same withdrawal component** (`WithdrawalSheet.tsx`):

Props:
```tsx
interface WithdrawalSheetProps {
  open: boolean;
  onClose: () => void;
  balance: number;
  userType: 'seller' | 'blogger';
  defaultCard?: string;
  defaultCardHolder?: string;
}
```

Design: identical 3-step flow as documented in Seller Wallet section.
SMS code input: 6 individual boxes, auto-focus next, paste support.

### Dashboard Sidebar Component

Both dashboards share the **same sidebar component** (`DashboardSidebar.tsx`):

Props:
```tsx
interface DashboardSidebarProps {
  type: 'seller' | 'blogger';
  items: NavItem[];
  user: { name: string; username: string; avatar: string; };
}
```

### Stats Card Component

Shared horizontal-scroll stats card component (`DashboardStatsCard.tsx`):

```tsx
interface StatsCardProps {
  icon: ReactNode;
  label: string;
  value: string | number;
  subtitle?: string;
  trend?: { value: number; positive: boolean; };  // ↑ 12%
  action?: { label: string; href: string; };       // "Pul yechish →"
}
```

---

## ROUTING (App.tsx additions)

```tsx
// Seller Dashboard Routes
const SellerLayout = lazy(() => import('./layouts/SellerLayout'));
const SellerDashboard = lazy(() => import('./pages/seller/SellerDashboard'));
const SellerOrders = lazy(() => import('./pages/seller/SellerOrders'));
const SellerOrderDetail = lazy(() => import('./pages/seller/SellerOrderDetail'));
const SellerProducts = lazy(() => import('./pages/seller/SellerProducts'));
const SellerAddProduct = lazy(() => import('./pages/seller/SellerAddProduct'));
const SellerEditProduct = lazy(() => import('./pages/seller/SellerEditProduct'));
const SellerWallet = lazy(() => import('./pages/seller/SellerWallet'));
const SellerSettings = lazy(() => import('./pages/seller/SellerSettings'));

// Blogger Dashboard Routes
const BloggerLayout = lazy(() => import('./layouts/BloggerLayout'));
const BloggerDashboard = lazy(() => import('./pages/blogger/BloggerDashboard'));
const BloggerVideos = lazy(() => import('./pages/blogger/BloggerVideos'));
const BloggerVideoDetail = lazy(() => import('./pages/blogger/BloggerVideoDetail'));
const BloggerEarnings = lazy(() => import('./pages/blogger/BloggerEarnings'));
const BloggerCampaigns = lazy(() => import('./pages/blogger/BloggerCampaigns'));
const BloggerSettings = lazy(() => import('./pages/blogger/BloggerSettings'));

// Routes
<Route path="/seller" element={<ProtectedRoute role={['seller']}><SellerLayout /></ProtectedRoute>}>
  <Route index element={<Navigate to="/seller/dashboard" />} />
  <Route path="dashboard" element={<SellerDashboard />} />
  <Route path="orders" element={<SellerOrders />} />
  <Route path="orders/:id" element={<SellerOrderDetail />} />
  <Route path="products" element={<SellerProducts />} />
  <Route path="products/new" element={<SellerAddProduct />} />
  <Route path="products/:id/edit" element={<SellerEditProduct />} />
  <Route path="wallet" element={<SellerWallet />} />
  <Route path="settings" element={<SellerSettings />} />
</Route>

<Route path="/blogger" element={<ProtectedRoute role={['blogger']}><BloggerLayout /></ProtectedRoute>}>
  <Route index element={<Navigate to="/blogger/dashboard" />} />
  <Route path="dashboard" element={<BloggerDashboard />} />
  <Route path="videos" element={<BloggerVideos />} />
  <Route path="videos/:id" element={<BloggerVideoDetail />} />
  <Route path="earnings" element={<BloggerEarnings />} />
  <Route path="campaigns" element={<BloggerCampaigns />} />
  <Route path="settings" element={<BloggerSettings />} />
</Route>
```

---

---

# PART VI: REELS ALGORITHM & BLOGGER ECOSYSTEM — DETAILED SPECIFICATION

> This section covers the two most critical features for platform growth:
> 1. **Reels Recommendation Algorithm** — Instagram/YouTube-level content discovery
> 2. **Blogger Ecosystem** — Leaderboard, rankings, copyright protection, video tools
>
> Every database table, RPC function, frontend component, and scoring formula is specified below.

---

## A. REELS RECOMMENDATION ALGORITHM

### A.1 CURRENT STATE ANALYSIS

The current algorithm is a simple weighted score:
- Category match from user_interests: +0 to +20
- Recency: 7 days = +10, 30 days = +5
- Unviewed bonus: +3, already viewed: -1
- Popularity: views/1000 (capped +5)

**PROBLEMS:**
1. No watch time tracking — the #1 signal for YouTube/Instagram
2. No skip detection — can't distinguish "loved it" vs "scrolled past"
3. No replay tracking — replays indicate high-quality content
4. No share tracking in DB — shares are the strongest engagement signal
5. No "Not Interested" — users can't train the algorithm
6. No trending velocity — can't detect viral content
7. No creator quality score — all creators treated equally
8. No collaborative filtering — "users like you also watched"
9. No session diversity — same category content loops
10. No cold start strategy — new users get random content
11. Report/Block stored in localStorage, not DB

### A.2 NEW DATABASE TABLES

#### Table: video_engagement (Migration 044)
```sql
-- Tracks every video view session with granular engagement data
-- This is THE most important table for the recommendation algorithm
CREATE TABLE video_engagement (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
    video_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,

    -- Watch metrics (YouTube's core signals)
    watch_duration_ms INTEGER NOT NULL DEFAULT 0,     -- How long they watched (milliseconds)
    video_duration_ms INTEGER NOT NULL DEFAULT 0,     -- Total video length
    watch_percentage NUMERIC(5,2) DEFAULT 0,          -- Computed: watch/total * 100

    -- Engagement signals
    completed BOOLEAN DEFAULT FALSE,                   -- Watched 90%+ of video
    replayed BOOLEAN DEFAULT FALSE,                    -- Watched same video again
    replay_count INTEGER DEFAULT 0,                    -- How many times replayed
    skipped BOOLEAN DEFAULT FALSE,                     -- Left within first 2 seconds

    -- Interaction signals (denormalized for fast scoring)
    liked BOOLEAN DEFAULT FALSE,
    commented BOOLEAN DEFAULT FALSE,
    shared BOOLEAN DEFAULT FALSE,
    shared_platform TEXT,                               -- 'telegram', 'whatsapp', 'copy', 'native'
    saved BOOLEAN DEFAULT FALSE,                        -- Added to watch_later
    followed_creator BOOLEAN DEFAULT FALSE,             -- Followed after watching
    clicked_product BOOLEAN DEFAULT FALSE,              -- Tapped product link
    purchased_product BOOLEAN DEFAULT FALSE,            -- Actually bought the product

    -- Context
    source TEXT DEFAULT 'feed',                         -- 'feed', 'search', 'profile', 'share_link', 'trending'
    session_id UUID,                                    -- Group views by session
    device_type TEXT DEFAULT 'mobile',                  -- 'mobile', 'desktop', 'tablet'

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- One active session per user per video (updated on replay)
    UNIQUE(user_id, video_id, session_id)
);

-- Indexes for fast algorithm queries
CREATE INDEX idx_ve_user_id ON video_engagement(user_id);
CREATE INDEX idx_ve_video_id ON video_engagement(video_id);
CREATE INDEX idx_ve_created ON video_engagement(created_at DESC);
CREATE INDEX idx_ve_user_recent ON video_engagement(user_id, created_at DESC);
CREATE INDEX idx_ve_completed ON video_engagement(video_id) WHERE completed = TRUE;
CREATE INDEX idx_ve_skipped ON video_engagement(video_id) WHERE skipped = TRUE;
```

#### Table: content_signals (Migration 045)
```sql
-- Aggregated signals per video, updated by trigger
-- Pre-computed for fast scoring (avoid JOINs in hot path)
CREATE TABLE content_signals (
    video_id UUID PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,

    -- Volume metrics
    total_views INTEGER DEFAULT 0,
    unique_viewers INTEGER DEFAULT 0,
    total_watch_time_ms BIGINT DEFAULT 0,
    avg_watch_percentage NUMERIC(5,2) DEFAULT 0,

    -- Engagement rates (0.0 to 1.0)
    completion_rate NUMERIC(5,4) DEFAULT 0,        -- % of viewers who watched 90%+
    skip_rate NUMERIC(5,4) DEFAULT 0,              -- % of viewers who skipped in <2s
    like_rate NUMERIC(5,4) DEFAULT 0,              -- likes / unique_viewers
    comment_rate NUMERIC(5,4) DEFAULT 0,           -- comments / unique_viewers
    share_rate NUMERIC(5,4) DEFAULT 0,             -- shares / unique_viewers
    save_rate NUMERIC(5,4) DEFAULT 0,              -- saves / unique_viewers
    follow_rate NUMERIC(5,4) DEFAULT 0,            -- follows / unique_viewers
    purchase_rate NUMERIC(5,4) DEFAULT 0,          -- purchases / unique_viewers
    replay_rate NUMERIC(5,4) DEFAULT 0,            -- replays / unique_viewers

    -- Trending velocity (views in time windows)
    views_1h INTEGER DEFAULT 0,                     -- Views in last 1 hour
    views_6h INTEGER DEFAULT 0,                     -- Views in last 6 hours
    views_24h INTEGER DEFAULT 0,                    -- Views in last 24 hours
    views_7d INTEGER DEFAULT 0,                     -- Views in last 7 days
    trending_score NUMERIC(10,2) DEFAULT 0,         -- Computed trending velocity

    -- Quality score (0-100)
    quality_score NUMERIC(5,2) DEFAULT 50,          -- Overall content quality

    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_cs_trending ON content_signals(trending_score DESC);
CREATE INDEX idx_cs_quality ON content_signals(quality_score DESC);
```

#### Table: creator_scores (Migration 046)
```sql
-- Creator quality metrics, updated daily by cron/trigger
CREATE TABLE creator_scores (
    creator_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,

    -- Content metrics
    total_videos INTEGER DEFAULT 0,
    total_views BIGINT DEFAULT 0,
    total_likes BIGINT DEFAULT 0,
    total_shares BIGINT DEFAULT 0,
    total_comments BIGINT DEFAULT 0,
    total_followers INTEGER DEFAULT 0,

    -- Quality metrics (0.0 to 1.0)
    avg_completion_rate NUMERIC(5,4) DEFAULT 0,    -- Avg across all videos
    avg_watch_percentage NUMERIC(5,2) DEFAULT 0,
    consistency_score NUMERIC(5,4) DEFAULT 0,      -- Regular posting frequency
    growth_rate NUMERIC(8,4) DEFAULT 0,            -- Follower growth rate

    -- Engagement score (0-100)
    engagement_score NUMERIC(5,2) DEFAULT 50,       -- Weighted engagement

    -- Creator tier (computed from scores)
    tier TEXT DEFAULT 'bronze' CHECK (tier IN ('bronze', 'silver', 'gold', 'platinum')),

    -- Ranking
    rank_position INTEGER,                           -- Global ranking (1 = best)
    rank_previous INTEGER,                           -- Previous rank for arrows
    rank_change INTEGER DEFAULT 0,                   -- +2 means went up 2 places

    -- Activity
    last_upload_at TIMESTAMPTZ,
    avg_upload_interval_days NUMERIC(5,1),           -- Days between uploads
    active_days_30d INTEGER DEFAULT 0,               -- Days active in last 30 days

    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_crs_rank ON creator_scores(rank_position ASC);
CREATE INDEX idx_crs_tier ON creator_scores(tier);
CREATE INDEX idx_crs_engagement ON creator_scores(engagement_score DESC);
```

#### Table: user_feed_preferences (Migration 047)
```sql
-- Per-user algorithm tuning and negative signals
CREATE TABLE user_feed_preferences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,

    -- "Not Interested" signals
    video_id UUID REFERENCES products(id) ON DELETE CASCADE,
    creator_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    category TEXT,

    -- Signal type
    signal_type TEXT NOT NULL CHECK (signal_type IN (
        'not_interested',      -- User tapped "not interested" on a video
        'hide_creator',        -- User chose "don't show this creator"
        'hide_category',       -- User doesn't want this category
        'report',              -- User reported content
        'block_creator'        -- User blocked creator
    )),

    reason TEXT,               -- Optional reason for report
    created_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(user_id, video_id, signal_type)
);

CREATE INDEX idx_ufp_user ON user_feed_preferences(user_id);
CREATE INDEX idx_ufp_video ON user_feed_preferences(video_id);
CREATE INDEX idx_ufp_creator ON user_feed_preferences(creator_id);
```

#### Table: video_timestamps (Migration 048)
```sql
-- YouTube-style video chapters/timestamps
CREATE TABLE video_timestamps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    video_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    time_ms INTEGER NOT NULL,               -- Position in milliseconds
    label TEXT NOT NULL,                     -- Chapter title (e.g., "Intro", "Unboxing", "Camera Test")
    order_index INTEGER NOT NULL DEFAULT 0, -- Sort order
    created_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(video_id, time_ms)
);

CREATE INDEX idx_vt_video ON video_timestamps(video_id, order_index);
```

#### Table: content_reports (Migration 049)
```sql
-- Proper DB-backed report system (replacing localStorage)
CREATE TABLE content_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reporter_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    video_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    creator_id UUID REFERENCES profiles(id) ON DELETE SET NULL,

    reason TEXT NOT NULL CHECK (reason IN (
        'copyright',           -- Stolen content (CRITICAL)
        'spam',                -- Spam or misleading
        'inappropriate',       -- Inappropriate content
        'harassment',          -- Harassment or bullying
        'violence',            -- Violence or dangerous content
        'fake_product',        -- Fake product information
        'misleading_ad',       -- Hidden advertising
        'other'                -- Other reason
    )),

    description TEXT,          -- User's explanation
    evidence_urls TEXT[],      -- Screenshots or links to original

    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'reviewing', 'resolved', 'dismissed')),
    admin_notes TEXT,
    resolved_by UUID REFERENCES profiles(id),
    resolved_at TIMESTAMPTZ,
    action_taken TEXT,         -- 'warning', 'video_removed', 'creator_suspended', 'none'

    created_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(reporter_id, video_id)  -- One report per user per video
);

CREATE INDEX idx_cr_status ON content_reports(status) WHERE status = 'pending';
CREATE INDEX idx_cr_creator ON content_reports(creator_id);
CREATE INDEX idx_cr_reason ON content_reports(reason);
```

#### Table: copyright_claims (Migration 050)
```sql
-- Copyright protection system
CREATE TABLE copyright_claims (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    video_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    uploader_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,

    -- Detection method
    detection_type TEXT NOT NULL CHECK (detection_type IN (
        'auto_hash',           -- Automatic perceptual hash match
        'auto_duration',       -- Suspicious duration match with known content
        'user_report',         -- Another user reported copyright
        'creator_claim',       -- Original creator claimed ownership
        'admin_manual'         -- Admin detected manually
    )),

    -- Match details
    original_url TEXT,                -- Link to suspected original (YouTube URL etc.)
    similarity_score NUMERIC(5,2),    -- 0-100 match percentage
    matched_video_id UUID,            -- If matches another video on platform

    -- Status
    status TEXT DEFAULT 'pending' CHECK (status IN (
        'pending',             -- Awaiting review
        'confirmed',           -- Copyright violation confirmed
        'dismissed',           -- Not a violation
        'appealed'             -- Uploader appealed
    )),

    -- Actions
    action_taken TEXT,         -- 'video_removed', 'monetization_disabled', 'warning', 'strike'
    strike_count INTEGER DEFAULT 0,   -- Accumulated strikes for uploader

    -- Admin
    reviewed_by UUID REFERENCES profiles(id),
    reviewed_at TIMESTAMPTZ,
    admin_notes TEXT,

    -- Appeal
    appeal_reason TEXT,
    appeal_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_cc_uploader ON copyright_claims(uploader_id);
CREATE INDEX idx_cc_status ON copyright_claims(status) WHERE status = 'pending';
CREATE INDEX idx_cc_video ON copyright_claims(video_id);
```

#### Table: video_fingerprints (Migration 051)
```sql
-- Perceptual hashes for duplicate/copyright detection
CREATE TABLE video_fingerprints (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    video_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,

    -- Perceptual hash (computed from video frames)
    phash TEXT NOT NULL,                    -- 64-bit perceptual hash string
    duration_ms INTEGER,                    -- Video duration for quick matching
    frame_hashes TEXT[],                    -- Array of hashes at key frames (every 5s)

    -- Audio fingerprint (optional, for music detection)
    audio_hash TEXT,

    created_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(video_id)
);

CREATE INDEX idx_vf_phash ON video_fingerprints(phash);
CREATE INDEX idx_vf_duration ON video_fingerprints(duration_ms);
```

#### Table: blogger_leaderboard (Migration 052)
```sql
-- Monthly leaderboard snapshots
CREATE TABLE blogger_leaderboard (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    blogger_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,

    -- Period
    period_type TEXT NOT NULL CHECK (period_type IN ('weekly', 'monthly', 'all_time')),
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,

    -- Metrics for this period
    views_count BIGINT DEFAULT 0,
    likes_count BIGINT DEFAULT 0,
    shares_count BIGINT DEFAULT 0,
    comments_count BIGINT DEFAULT 0,
    followers_gained INTEGER DEFAULT 0,
    videos_posted INTEGER DEFAULT 0,
    earnings NUMERIC(12,2) DEFAULT 0,
    avg_watch_percentage NUMERIC(5,2) DEFAULT 0,

    -- Computed
    total_score NUMERIC(12,2) DEFAULT 0,     -- Weighted score for ranking
    rank_position INTEGER NOT NULL,

    created_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(blogger_id, period_type, period_start)
);

CREATE INDEX idx_bl_period ON blogger_leaderboard(period_type, period_start, rank_position);
CREATE INDEX idx_bl_blogger ON blogger_leaderboard(blogger_id, period_type);
```

### A.3 THE RECOMMENDATION ALGORITHM — SCORING FORMULA

```
                    ┌──────────────────────────────────────────┐
                    │     HOUSE MOBILE REELS ALGORITHM v2      │
                    │     (Instagram + YouTube Hybrid)         │
                    └──────────────────────────────────────────┘

For each candidate video, compute a RELEVANCE SCORE (0-100+):

═══════════════════════════════════════════════════════════════
SIGNAL                  WEIGHT    MAX POINTS    DESCRIPTION
═══════════════════════════════════════════════════════════════

── ENGAGEMENT PREDICTION (50% of total score) ──

Watch Time Match        ×3.0      +15          If user typically watches
                                               videos of this length/category
                                               to completion

Category Affinity       ×2.5      +12          Score from user_interests
                                               table (views + likes + saves
                                               + purchases in this category)

Creator Affinity        ×2.0      +10          Following = +10
                                               Liked 3+ videos = +7
                                               Watched 3+ videos = +4
                                               Never seen = +1 (exploration)

Collaborative Filter    ×1.5      +8           "Users who liked videos
                                               you liked, also liked this"

Session Context         ×1.0      +5           Based on what user watched
                                               in THIS session (momentum)

── CONTENT QUALITY (30% of total score) ──

Completion Rate         ×2.5      +10          High completion = quality
                                               90%+ completion rate = +10
                                               70%+ = +7, 50%+ = +4

Engagement Rate         ×2.0      +8           (likes + comments + shares)
                                               / unique_viewers
                                               Top 10% = +8, Top 25% = +6

Creator Quality         ×1.5      +6           From creator_scores table
                                               Gold tier = +6, Silver = +4
                                               Bronze = +2

Share Power             ×2.0      +6           Share rate × 2 (shares are
                                               the strongest signal — user
                                               actively recommends to others)

── FRESHNESS & TRENDING (15% of total score) ──

Recency                 ×1.5      +6           < 6 hours = +6
                                               < 24 hours = +5
                                               < 3 days = +3
                                               < 7 days = +1

Trending Velocity       ×2.0      +6           views_1h / avg_hourly_views
                                               If ratio > 3x = viral (+6)
                                               If ratio > 2x = trending (+4)

New Creator Boost       ×1.0      +3           First 10 videos from new
                                               creators get exploration boost

── PENALTIES (negative signals) ──

Already Watched         ×1.0      -3           Watched in last 7 days
                                               Exception: high replay rate
                                               videos keep +0

Skipped Before          ×2.0      -6           User skipped this before
                                               (strong negative signal)

"Not Interested"        ×3.0      -15          User explicitly said no

Hidden Creator          ×5.0      -50          User chose "don't show"

Same Creator Spam       ×1.0      -3           If 2+ videos from same
                                               creator already in feed batch

Same Category Flood     ×0.5      -2           If 3+ videos from same
                                               category in feed batch
                                               (diversity enforcement)

═══════════════════════════════════════════════════════════════
FINAL SCORE = Σ(signal × weight) + random(0, 3)
                                    ↑ small randomness for exploration
═══════════════════════════════════════════════════════════════
```

### A.4 MAIN RECOMMENDATION RPC FUNCTION

```sql
-- Migration 053: Core recommendation algorithm
CREATE OR REPLACE FUNCTION get_recommended_reels(
    p_user_id UUID,
    p_session_id UUID DEFAULT NULL,
    p_limit INTEGER DEFAULT 20,
    p_offset INTEGER DEFAULT 0,
    p_source TEXT DEFAULT 'feed'
)
RETURNS TABLE(
    video_id UUID,
    relevance_score NUMERIC,
    source_reason TEXT     -- 'category_match', 'trending', 'creator_follow', 'collaborative', 'explore'
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_has_history BOOLEAN;
BEGIN
    -- Check if user has enough history for personalization
    SELECT EXISTS(
        SELECT 1 FROM video_engagement WHERE user_id = p_user_id LIMIT 1
    ) INTO v_has_history;

    IF NOT v_has_history THEN
        -- COLD START: New user, no history
        -- Show: trending + high quality + diverse categories
        RETURN QUERY
        SELECT
            p.id AS video_id,
            (
                COALESCE(cs.quality_score, 50) * 0.3 +
                COALESCE(cs.trending_score, 0) * 0.4 +
                CASE
                    WHEN p.created_at > NOW() - INTERVAL '24 hours' THEN 20
                    WHEN p.created_at > NOW() - INTERVAL '3 days' THEN 10
                    WHEN p.created_at > NOW() - INTERVAL '7 days' THEN 5
                    ELSE 0
                END +
                RANDOM() * 5  -- More randomness for cold start
            )::NUMERIC AS relevance_score,
            CASE
                WHEN cs.trending_score > 50 THEN 'trending'
                WHEN p.created_at > NOW() - INTERVAL '24 hours' THEN 'new'
                ELSE 'quality'
            END AS source_reason
        FROM products p
        INNER JOIN product_media pm ON pm.product_id = p.id AND pm.type = 'video'
        LEFT JOIN content_signals cs ON cs.video_id = p.id
        WHERE p.status = 'active'
        ORDER BY relevance_score DESC
        LIMIT p_limit OFFSET p_offset;
        RETURN;
    END IF;

    -- PERSONALIZED FEED: Full algorithm
    RETURN QUERY
    WITH
    -- 1. User's category interests (from user_interests + video_engagement)
    user_cats AS (
        SELECT category, score
        FROM user_interests
        WHERE user_id = p_user_id
    ),
    -- 2. Creators user follows
    followed_creators AS (
        SELECT following_id FROM follows WHERE follower_id = p_user_id
    ),
    -- 3. Creators user has engaged with (liked 2+ videos)
    engaged_creators AS (
        SELECT video_id, creator_id, COUNT(*) as interaction_count
        FROM video_engagement ve
        JOIN products p2 ON p2.id = ve.video_id
        WHERE ve.user_id = p_user_id AND ve.liked = TRUE
        GROUP BY p2.seller_id, ve.video_id, p2.seller_id
        HAVING COUNT(*) >= 2
    ),
    -- 4. Negative signals
    negative AS (
        SELECT video_id, creator_id, signal_type
        FROM user_feed_preferences
        WHERE user_id = p_user_id
    ),
    -- 5. Recently watched (last 7 days)
    recent_watched AS (
        SELECT video_id FROM video_engagement
        WHERE user_id = p_user_id
        AND created_at > NOW() - INTERVAL '7 days'
    ),
    -- 6. Collaborative filtering: find similar users
    similar_users AS (
        SELECT ve2.user_id AS similar_user_id
        FROM video_engagement ve1
        JOIN video_engagement ve2 ON ve2.video_id = ve1.video_id
            AND ve2.user_id != p_user_id
            AND ve2.liked = TRUE
        WHERE ve1.user_id = p_user_id AND ve1.liked = TRUE
        GROUP BY ve2.user_id
        HAVING COUNT(*) >= 3  -- At least 3 common liked videos
        ORDER BY COUNT(*) DESC
        LIMIT 50
    ),
    -- 7. Videos liked by similar users but not seen by current user
    collab_videos AS (
        SELECT ve.video_id, COUNT(*) AS collab_score
        FROM video_engagement ve
        JOIN similar_users su ON su.similar_user_id = ve.user_id
        WHERE ve.liked = TRUE
        AND ve.video_id NOT IN (SELECT video_id FROM recent_watched)
        GROUP BY ve.video_id
        ORDER BY collab_score DESC
        LIMIT 50
    ),
    -- 8. Session context (last 5 videos in current session)
    session_cats AS (
        SELECT p2.category, COUNT(*) AS cat_count
        FROM video_engagement ve
        JOIN products p2 ON p2.id = ve.video_id
        WHERE ve.session_id = p_session_id
        AND ve.completed = TRUE
        GROUP BY p2.category
    )

    SELECT
        p.id AS video_id,
        (
            -- ENGAGEMENT PREDICTION (50%)
            -- Category affinity
            LEAST(COALESCE(uc.score, 0) * 2.5, 12) +

            -- Creator affinity
            CASE
                WHEN p.seller_id IN (SELECT following_id FROM followed_creators) THEN 10
                WHEN p.seller_id IN (SELECT creator_id FROM engaged_creators) THEN 7
                ELSE 1  -- Exploration bonus for unknown creators
            END +

            -- Collaborative filtering
            LEAST(COALESCE(cv.collab_score, 0) * 1.5, 8) +

            -- Session context (momentum)
            LEAST(COALESCE(sc.cat_count, 0) * 2, 5) +

            -- CONTENT QUALITY (30%)
            -- Completion rate
            CASE
                WHEN COALESCE(cs.completion_rate, 0) >= 0.9 THEN 10
                WHEN COALESCE(cs.completion_rate, 0) >= 0.7 THEN 7
                WHEN COALESCE(cs.completion_rate, 0) >= 0.5 THEN 4
                ELSE 1
            END +

            -- Engagement rate
            LEAST((COALESCE(cs.like_rate, 0) + COALESCE(cs.comment_rate, 0) + COALESCE(cs.share_rate, 0)) * 20, 8) +

            -- Creator quality
            CASE
                WHEN crs.tier = 'platinum' THEN 6
                WHEN crs.tier = 'gold' THEN 5
                WHEN crs.tier = 'silver' THEN 3
                ELSE 1
            END +

            -- Share power (strongest positive signal)
            LEAST(COALESCE(cs.share_rate, 0) * 40, 6) +

            -- FRESHNESS & TRENDING (15%)
            -- Recency
            CASE
                WHEN p.created_at > NOW() - INTERVAL '6 hours' THEN 6
                WHEN p.created_at > NOW() - INTERVAL '24 hours' THEN 5
                WHEN p.created_at > NOW() - INTERVAL '3 days' THEN 3
                WHEN p.created_at > NOW() - INTERVAL '7 days' THEN 1
                ELSE 0
            END +

            -- Trending velocity
            CASE
                WHEN COALESCE(cs.trending_score, 0) > 80 THEN 6  -- Viral
                WHEN COALESCE(cs.trending_score, 0) > 50 THEN 4  -- Trending
                WHEN COALESCE(cs.trending_score, 0) > 20 THEN 2  -- Gaining
                ELSE 0
            END +

            -- New creator boost (first 10 videos)
            CASE WHEN COALESCE(crs.total_videos, 0) <= 10 THEN 3 ELSE 0 END +

            -- PENALTIES
            -- Already watched
            CASE WHEN p.id IN (SELECT video_id FROM recent_watched) THEN -3 ELSE 0 END +

            -- Skipped before
            CASE WHEN EXISTS(
                SELECT 1 FROM video_engagement ve
                WHERE ve.user_id = p_user_id AND ve.video_id = p.id AND ve.skipped = TRUE
            ) THEN -6 ELSE 0 END +

            -- "Not Interested"
            CASE WHEN p.id IN (SELECT video_id FROM negative WHERE signal_type = 'not_interested') THEN -15 ELSE 0 END +

            -- Hidden creator
            CASE WHEN p.seller_id IN (SELECT creator_id FROM negative WHERE signal_type IN ('hide_creator', 'block_creator')) THEN -50 ELSE 0 END +

            -- Exploration randomness
            RANDOM() * 3

        )::NUMERIC AS relevance_score,

        CASE
            WHEN p.seller_id IN (SELECT following_id FROM followed_creators) THEN 'following'
            WHEN cv.collab_score IS NOT NULL THEN 'for_you'
            WHEN COALESCE(cs.trending_score, 0) > 50 THEN 'trending'
            WHEN COALESCE(uc.score, 0) > 5 THEN 'category_match'
            ELSE 'explore'
        END AS source_reason

    FROM products p
    INNER JOIN product_media pm ON pm.product_id = p.id AND pm.type = 'video'
    LEFT JOIN content_signals cs ON cs.video_id = p.id
    LEFT JOIN creator_scores crs ON crs.creator_id = p.seller_id
    LEFT JOIN user_cats uc ON uc.category = p.category
    LEFT JOIN collab_videos cv ON cv.video_id = p.id
    LEFT JOIN session_cats sc ON sc.category = p.category
    WHERE p.status = 'active'
    AND p.id NOT IN (SELECT video_id FROM negative WHERE signal_type = 'not_interested' AND video_id IS NOT NULL)
    AND p.seller_id NOT IN (SELECT creator_id FROM negative WHERE signal_type IN ('hide_creator', 'block_creator') AND creator_id IS NOT NULL)
    ORDER BY relevance_score DESC
    LIMIT p_limit OFFSET p_offset;
END;
$$;
```

### A.5 SUPPORTING RPC FUNCTIONS

```sql
-- Track video engagement (called from frontend)
CREATE OR REPLACE FUNCTION track_video_engagement(
    p_user_id UUID,
    p_video_id UUID,
    p_watch_duration_ms INTEGER,
    p_video_duration_ms INTEGER,
    p_completed BOOLEAN DEFAULT FALSE,
    p_replayed BOOLEAN DEFAULT FALSE,
    p_skipped BOOLEAN DEFAULT FALSE,
    p_source TEXT DEFAULT 'feed',
    p_session_id UUID DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
    v_watch_pct NUMERIC;
BEGIN
    v_watch_pct := CASE
        WHEN p_video_duration_ms > 0
        THEN LEAST((p_watch_duration_ms::NUMERIC / p_video_duration_ms) * 100, 100)
        ELSE 0
    END;

    INSERT INTO video_engagement (
        user_id, video_id, watch_duration_ms, video_duration_ms,
        watch_percentage, completed, replayed, skipped,
        source, session_id
    ) VALUES (
        p_user_id, p_video_id, p_watch_duration_ms, p_video_duration_ms,
        v_watch_pct, p_completed, p_replayed, p_skipped,
        p_source, COALESCE(p_session_id, uuid_generate_v4())
    )
    ON CONFLICT (user_id, video_id, session_id) DO UPDATE SET
        watch_duration_ms = GREATEST(video_engagement.watch_duration_ms, EXCLUDED.watch_duration_ms),
        watch_percentage = GREATEST(video_engagement.watch_percentage, EXCLUDED.watch_percentage),
        completed = video_engagement.completed OR EXCLUDED.completed,
        replayed = CASE WHEN video_engagement.completed THEN TRUE ELSE video_engagement.replayed END,
        replay_count = CASE WHEN video_engagement.completed AND EXCLUDED.watch_percentage < 20
                       THEN video_engagement.replay_count + 1
                       ELSE video_engagement.replay_count END,
        skipped = EXCLUDED.skipped,
        updated_at = NOW();

    -- Update user interests based on engagement
    IF v_watch_pct >= 50 THEN
        INSERT INTO user_interests (user_id, category, score, last_activity)
        SELECT p_user_id, p.category,
               CASE WHEN p_completed THEN 3 WHEN v_watch_pct >= 70 THEN 2 ELSE 1 END,
               NOW()
        FROM products p WHERE p.id = p_video_id
        ON CONFLICT (user_id, category) DO UPDATE SET
            score = LEAST(user_interests.score + EXCLUDED.score, 100),
            last_activity = NOW();
    END IF;
END;
$$;

-- Update engagement interaction (like, comment, share, etc.)
CREATE OR REPLACE FUNCTION update_engagement_interaction(
    p_user_id UUID,
    p_video_id UUID,
    p_interaction TEXT,  -- 'liked', 'commented', 'shared', 'saved', 'followed_creator', 'clicked_product', 'purchased_product'
    p_value BOOLEAN DEFAULT TRUE,
    p_shared_platform TEXT DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
AS $$
BEGIN
    -- Update the most recent engagement record
    EXECUTE format(
        'UPDATE video_engagement SET %I = $1, updated_at = NOW() WHERE user_id = $2 AND video_id = $3 ORDER BY created_at DESC LIMIT 1',
        p_interaction
    ) USING p_value, p_user_id, p_video_id;

    IF p_interaction = 'shared' AND p_shared_platform IS NOT NULL THEN
        UPDATE video_engagement SET shared_platform = p_shared_platform
        WHERE user_id = p_user_id AND video_id = p_video_id
        ORDER BY created_at DESC LIMIT 1;
    END IF;

    -- Boost user interest on positive interactions
    IF p_value = TRUE AND p_interaction IN ('liked', 'shared', 'saved') THEN
        INSERT INTO user_interests (user_id, category, score, last_activity)
        SELECT p_user_id, p.category,
               CASE p_interaction
                   WHEN 'shared' THEN 5  -- Shares = strongest signal
                   WHEN 'liked' THEN 3
                   WHEN 'saved' THEN 4
                   ELSE 1
               END,
               NOW()
        FROM products p WHERE p.id = p_video_id
        ON CONFLICT (user_id, category) DO UPDATE SET
            score = LEAST(user_interests.score + EXCLUDED.score, 100),
            last_activity = NOW();
    END IF;
END;
$$;

-- Refresh content_signals aggregate (called by trigger or cron every 5 min)
CREATE OR REPLACE FUNCTION refresh_content_signals(p_video_id UUID DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
AS $$
BEGIN
    INSERT INTO content_signals (video_id, total_views, unique_viewers,
        total_watch_time_ms, avg_watch_percentage, completion_rate,
        skip_rate, like_rate, comment_rate, share_rate, save_rate,
        follow_rate, purchase_rate, replay_rate,
        views_1h, views_6h, views_24h, views_7d, trending_score, quality_score)
    SELECT
        ve.video_id,
        COUNT(*),
        COUNT(DISTINCT ve.user_id),
        SUM(ve.watch_duration_ms),
        AVG(ve.watch_percentage),
        AVG(CASE WHEN ve.completed THEN 1.0 ELSE 0.0 END),
        AVG(CASE WHEN ve.skipped THEN 1.0 ELSE 0.0 END),
        AVG(CASE WHEN ve.liked THEN 1.0 ELSE 0.0 END),
        AVG(CASE WHEN ve.commented THEN 1.0 ELSE 0.0 END),
        AVG(CASE WHEN ve.shared THEN 1.0 ELSE 0.0 END),
        AVG(CASE WHEN ve.saved THEN 1.0 ELSE 0.0 END),
        AVG(CASE WHEN ve.followed_creator THEN 1.0 ELSE 0.0 END),
        AVG(CASE WHEN ve.purchased_product THEN 1.0 ELSE 0.0 END),
        AVG(CASE WHEN ve.replayed THEN 1.0 ELSE 0.0 END),
        -- Trending windows
        COUNT(*) FILTER (WHERE ve.created_at > NOW() - INTERVAL '1 hour'),
        COUNT(*) FILTER (WHERE ve.created_at > NOW() - INTERVAL '6 hours'),
        COUNT(*) FILTER (WHERE ve.created_at > NOW() - INTERVAL '24 hours'),
        COUNT(*) FILTER (WHERE ve.created_at > NOW() - INTERVAL '7 days'),
        -- Trending score: weighted recent views
        (
            COUNT(*) FILTER (WHERE ve.created_at > NOW() - INTERVAL '1 hour') * 10.0 +
            COUNT(*) FILTER (WHERE ve.created_at > NOW() - INTERVAL '6 hours') * 3.0 +
            COUNT(*) FILTER (WHERE ve.created_at > NOW() - INTERVAL '24 hours') * 1.0
        ),
        -- Quality score (0-100): weighted engagement
        LEAST(100, (
            AVG(CASE WHEN ve.completed THEN 1.0 ELSE 0.0 END) * 30 +
            AVG(ve.watch_percentage) * 0.2 +
            AVG(CASE WHEN ve.liked THEN 1.0 ELSE 0.0 END) * 15 +
            AVG(CASE WHEN ve.shared THEN 1.0 ELSE 0.0 END) * 25 +
            AVG(CASE WHEN ve.commented THEN 1.0 ELSE 0.0 END) * 10 +
            (1.0 - AVG(CASE WHEN ve.skipped THEN 1.0 ELSE 0.0 END)) * 20
        ))
    FROM video_engagement ve
    WHERE (p_video_id IS NULL OR ve.video_id = p_video_id)
    GROUP BY ve.video_id
    ON CONFLICT (video_id) DO UPDATE SET
        total_views = EXCLUDED.total_views,
        unique_viewers = EXCLUDED.unique_viewers,
        total_watch_time_ms = EXCLUDED.total_watch_time_ms,
        avg_watch_percentage = EXCLUDED.avg_watch_percentage,
        completion_rate = EXCLUDED.completion_rate,
        skip_rate = EXCLUDED.skip_rate,
        like_rate = EXCLUDED.like_rate,
        comment_rate = EXCLUDED.comment_rate,
        share_rate = EXCLUDED.share_rate,
        save_rate = EXCLUDED.save_rate,
        follow_rate = EXCLUDED.follow_rate,
        purchase_rate = EXCLUDED.purchase_rate,
        replay_rate = EXCLUDED.replay_rate,
        views_1h = EXCLUDED.views_1h,
        views_6h = EXCLUDED.views_6h,
        views_24h = EXCLUDED.views_24h,
        views_7d = EXCLUDED.views_7d,
        trending_score = EXCLUDED.trending_score,
        quality_score = EXCLUDED.quality_score,
        updated_at = NOW();
END;
$$;

-- Refresh creator scores (called daily by cron or on demand)
CREATE OR REPLACE FUNCTION refresh_creator_scores()
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
AS $$
BEGIN
    INSERT INTO creator_scores (creator_id, total_videos, total_views, total_likes,
        total_shares, total_comments, total_followers, avg_completion_rate,
        avg_watch_percentage, consistency_score, engagement_score, tier,
        last_upload_at, active_days_30d)
    SELECT
        p.seller_id,
        COUNT(DISTINCT p.id),
        COALESCE(SUM(cs.total_views), 0),
        COALESCE(SUM(cs.total_views * cs.like_rate), 0),
        COALESCE(SUM(cs.total_views * cs.share_rate), 0),
        COALESCE(SUM(cs.total_views * cs.comment_rate), 0),
        (SELECT COUNT(*) FROM follows WHERE following_id = p.seller_id),
        AVG(COALESCE(cs.completion_rate, 0)),
        AVG(COALESCE(cs.avg_watch_percentage, 0)),
        -- Consistency: regularity of posting
        CASE
            WHEN COUNT(DISTINCT p.id) >= 4 AND
                 MAX(p.created_at) > NOW() - INTERVAL '7 days'
            THEN 1.0
            WHEN COUNT(DISTINCT p.id) >= 2 AND
                 MAX(p.created_at) > NOW() - INTERVAL '14 days'
            THEN 0.7
            ELSE 0.3
        END,
        -- Engagement score (0-100)
        LEAST(100, (
            AVG(COALESCE(cs.completion_rate, 0)) * 25 +
            AVG(COALESCE(cs.like_rate, 0)) * 20 +
            AVG(COALESCE(cs.share_rate, 0)) * 30 +
            AVG(COALESCE(cs.comment_rate, 0)) * 15 +
            LEAST(COUNT(DISTINCT p.id)::NUMERIC / 20, 1) * 10
        )),
        -- Tier
        CASE
            WHEN COALESCE(SUM(cs.total_views), 0) >= 5000000 THEN 'platinum'
            WHEN COALESCE(SUM(cs.total_views), 0) >= 1000000 THEN 'gold'
            WHEN COALESCE(SUM(cs.total_views), 0) >= 100000 THEN 'silver'
            ELSE 'bronze'
        END,
        MAX(p.created_at),
        (SELECT COUNT(DISTINCT DATE(ve.created_at))
         FROM video_engagement ve
         JOIN products p2 ON p2.id = ve.video_id AND p2.seller_id = p.seller_id
         WHERE ve.created_at > NOW() - INTERVAL '30 days')
    FROM products p
    INNER JOIN product_media pm ON pm.product_id = p.id AND pm.type = 'video'
    LEFT JOIN content_signals cs ON cs.video_id = p.id
    WHERE p.status = 'active'
    GROUP BY p.seller_id
    ON CONFLICT (creator_id) DO UPDATE SET
        total_videos = EXCLUDED.total_videos,
        total_views = EXCLUDED.total_views,
        total_likes = EXCLUDED.total_likes,
        total_shares = EXCLUDED.total_shares,
        total_comments = EXCLUDED.total_comments,
        total_followers = EXCLUDED.total_followers,
        avg_completion_rate = EXCLUDED.avg_completion_rate,
        avg_watch_percentage = EXCLUDED.avg_watch_percentage,
        consistency_score = EXCLUDED.consistency_score,
        engagement_score = EXCLUDED.engagement_score,
        tier = EXCLUDED.tier,
        last_upload_at = EXCLUDED.last_upload_at,
        active_days_30d = EXCLUDED.active_days_30d,
        rank_previous = creator_scores.rank_position,
        updated_at = NOW();

    -- Update rankings
    WITH ranked AS (
        SELECT creator_id, ROW_NUMBER() OVER (ORDER BY engagement_score DESC, total_views DESC) AS new_rank
        FROM creator_scores
    )
    UPDATE creator_scores cs SET
        rank_position = r.new_rank,
        rank_change = COALESCE(cs.rank_previous, r.new_rank) - r.new_rank
    FROM ranked r
    WHERE cs.creator_id = r.creator_id;
END;
$$;

-- Get top bloggers leaderboard
CREATE OR REPLACE FUNCTION get_blogger_leaderboard(
    p_period TEXT DEFAULT 'monthly',  -- 'weekly', 'monthly', 'all_time'
    p_limit INTEGER DEFAULT 10
)
RETURNS TABLE(
    rank_position INTEGER,
    rank_change INTEGER,
    blogger_id UUID,
    full_name TEXT,
    username TEXT,
    avatar_url TEXT,
    tier TEXT,
    total_views BIGINT,
    total_likes BIGINT,
    total_shares BIGINT,
    engagement_score NUMERIC,
    total_videos INTEGER,
    total_followers INTEGER
)
LANGUAGE sql SECURITY DEFINER
AS $$
    SELECT
        cs.rank_position,
        cs.rank_change,
        cs.creator_id,
        p.full_name,
        p.username,
        p.avatar_url,
        cs.tier,
        cs.total_views,
        cs.total_likes,
        cs.total_shares,
        cs.engagement_score,
        cs.total_videos,
        cs.total_followers
    FROM creator_scores cs
    JOIN profiles p ON p.id = cs.creator_id
    WHERE p.role IN ('blogger', 'super_admin')
    ORDER BY cs.rank_position ASC
    LIMIT p_limit;
$$;
```

### A.6 FRONTEND IMPLEMENTATION — VIDEO ENGAGEMENT TRACKING

```
┌─────────────────────────────────────────────────────────────┐
│                  TRACKING FLOW DIAGRAM                       │
│                                                             │
│  User scrolls to video                                      │
│       │                                                     │
│       ├─ Timer starts (session_start_time)                  │
│       │                                                     │
│       ├─ < 2 seconds → User scrolls away                    │
│       │       └─ Track: skipped = true                      │
│       │                                                     │
│       ├─ 2+ seconds → Count as VIEW                         │
│       │       └─ increment_content_views()                  │
│       │                                                     │
│       ├─ Video plays → Track currentTime continuously       │
│       │       └─ Update watch_duration_ms every 5 seconds   │
│       │                                                     │
│       ├─ 90%+ watched → completed = true                    │
│       │                                                     │
│       ├─ Video ends + replays → replayed = true             │
│       │       └─ replay_count += 1                          │
│       │                                                     │
│       ├─ User likes → update_engagement_interaction('liked')│
│       ├─ User comments → update_engagement_interaction()    │
│       ├─ User shares → update_engagement_interaction()      │
│       ├─ User saves → update_engagement_interaction()       │
│       ├─ User follows → update_engagement_interaction()     │
│       ├─ User taps product → clicked_product = true         │
│       │                                                     │
│       └─ User scrolls away / leaves                         │
│               └─ FINAL: track_video_engagement() with       │
│                  all accumulated data                        │
└─────────────────────────────────────────────────────────────┘
```

#### ReelVideoPlayer.tsx — Enhanced with tracking:
```tsx
// Key additions to ReelVideoPlayer component:

interface VideoTrackingState {
    sessionId: string;          // UUID for this viewing session
    startTime: number;          // When user first saw the video
    watchDurationMs: number;    // Total watch time accumulated
    videoDurationMs: number;    // Total video length
    completed: boolean;         // Watched 90%+
    replayed: boolean;          // Video looped/replayed
    replayCount: number;        // How many times replayed
    skipped: boolean;           // Left within 2 seconds
    lastReportTime: number;     // Last time we sent data (every 5s)
}

// Track engagement on unmount or video change:
useEffect(() => {
    return () => {
        // Send final engagement data when leaving video
        if (tracking.watchDurationMs > 0 && userId) {
            supabase.rpc('track_video_engagement', {
                p_user_id: userId,
                p_video_id: videoId,
                p_watch_duration_ms: tracking.watchDurationMs,
                p_video_duration_ms: tracking.videoDurationMs,
                p_completed: tracking.completed,
                p_replayed: tracking.replayed,
                p_skipped: tracking.skipped,
                p_source: 'feed',
                p_session_id: tracking.sessionId,
            });
        }
    };
}, []);

// Detect skip: if user leaves within 2 seconds
useEffect(() => {
    const skipTimer = setTimeout(() => {
        // If still on this video after 2s, NOT skipped
        tracking.skipped = false;
    }, 2000);

    tracking.skipped = true; // Assume skipped until proven otherwise

    return () => {
        clearTimeout(skipTimer);
        // If cleanup runs before 2s, it WAS a skip
    };
}, [videoId]);

// Detect replay: video ended event
const handleVideoEnded = () => {
    tracking.completed = true;
    tracking.replayCount += 1;
    if (tracking.replayCount > 1) {
        tracking.replayed = true;
    }
};

// Periodic tracking update (every 5 seconds while watching)
useEffect(() => {
    const interval = setInterval(() => {
        if (videoRef.current && !videoRef.current.paused) {
            tracking.watchDurationMs = videoRef.current.currentTime * 1000;
            tracking.videoDurationMs = (videoRef.current.duration || 0) * 1000;

            const pct = tracking.videoDurationMs > 0
                ? (tracking.watchDurationMs / tracking.videoDurationMs) * 100
                : 0;
            if (pct >= 90) tracking.completed = true;
        }
    }, 5000);
    return () => clearInterval(interval);
}, []);
```

### A.7 "NOT INTERESTED" FEATURE

```
┌──────────────────────────────────────────────────────────┐
│   ⋯ menu on any reel shows:                │
│                                                          │
│  ┌────────────────────────────────────────────────────┐  │
│  │ 🚫  Qiziq emas (Not Interested)                   │  │
│  │     Bu kabi videolarni kamroq ko'rsatish           │  │
│  ├────────────────────────────────────────────────────┤  │
│  │ 👤  Bu muallif videolarini ko'rsatma               │  │
│  │     @username ning kontentini yashirish            │  │
│  ├────────────────────────────────────────────────────┤  │
│  │ ⚠️  Shikoyat qilish (Report)                      │  │
│  │     Nojoiz kontent haqida xabar berish             │  │
│  ├────────────────────────────────────────────────────┤  │
│  │ 🔗  Havola nusxalash                               │  │
│  ├────────────────────────────────────────────────────┤  │
│  │ ⬇️  Yuklab olish                                   │  │
│  └────────────────────────────────────────────────────┘  │
│                                                          │
│  On "Not Interested":                                    │
│  → INSERT user_feed_preferences (signal_type:            │
│    'not_interested', video_id, category)                 │
│  → Remove video from current feed instantly              │
│  → Show toast: "Bu kabi videolar kamroq ko'rsatiladi"   │
│  → Algorithm learns: -15 penalty for this video,         │
│    -2 for this category in future                        │
│                                                          │
│  On "Hide Creator":                                      │
│  → INSERT user_feed_preferences (signal_type:            │
│    'hide_creator', creator_id)                           │
│  → Remove ALL videos from this creator in feed           │
│  → Show toast with UNDO button (5 seconds)              │
│  → Algorithm: -50 penalty for all videos by creator      │
└──────────────────────────────────────────────────────────┘
```

### A.8 TRENDING DETECTION ALGORITHM

```sql
-- Run every 5 minutes via Supabase pg_cron or Edge Function
-- Detects viral content by comparing recent velocity to historical average

CREATE OR REPLACE FUNCTION detect_trending_content()
RETURNS TABLE(video_id UUID, trending_type TEXT, velocity_ratio NUMERIC)
LANGUAGE sql SECURITY DEFINER
AS $$
    WITH hourly_avg AS (
        SELECT
            cs.video_id,
            cs.views_1h,
            cs.views_24h,
            CASE WHEN cs.views_24h > 0
                THEN cs.views_24h / 24.0
                ELSE 1.0
            END AS avg_hourly
        FROM content_signals cs
        WHERE cs.views_24h > 10  -- Minimum threshold
    )
    SELECT
        ha.video_id,
        CASE
            WHEN ha.views_1h / ha.avg_hourly > 5 THEN 'viral'
            WHEN ha.views_1h / ha.avg_hourly > 3 THEN 'hot'
            WHEN ha.views_1h / ha.avg_hourly > 2 THEN 'rising'
            ELSE 'normal'
        END AS trending_type,
        (ha.views_1h / ha.avg_hourly)::NUMERIC AS velocity_ratio
    FROM hourly_avg ha
    WHERE ha.views_1h / ha.avg_hourly > 2
    ORDER BY velocity_ratio DESC;
$$;
```

### A.9 DIVERSITY ENFORCEMENT

```
The feed builder applies diversity rules AFTER scoring:

1. MAX 2 videos from same creator in any 10-video batch
2. MAX 3 videos from same category in any 10-video batch
3. Every 5th video must be from a category user hasn't watched much
   (exploration slot — prevents filter bubbles)
4. Every 10th video is from a new/small creator
   (new creator discovery slot)
5. Trending content gets 1-2 guaranteed slots per batch

Frontend implementation:
After fetching scored results from RPC, apply diversity shuffle:

function applyDiversityRules(scored: ScoredReel[]): ScoredReel[] {
    const result: ScoredReel[] = [];
    const creatorCount = new Map<string, number>();
    const categoryCount = new Map<string, number>();

    for (const reel of scored) {
        const creatorN = creatorCount.get(reel.creatorId) || 0;
        const categoryN = categoryCount.get(reel.category) || 0;

        // Skip if too many from same creator/category
        if (creatorN >= 2) continue;
        if (categoryN >= 3) continue;

        result.push(reel);
        creatorCount.set(reel.creatorId, creatorN + 1);
        categoryCount.set(reel.category, categoryN + 1);

        // Exploration slot every 5th position
        if (result.length % 5 === 0) {
            const explorer = scored.find(r =>
                !result.includes(r) &&
                (categoryCount.get(r.category) || 0) === 0
            );
            if (explorer) result.push(explorer);
        }
    }
    return result;
}
```

---

## B. BLOGGER ECOSYSTEM — DETAILED SPECIFICATION

### B.1 COPYRIGHT PROTECTION SYSTEM

```
┌─────────────────────────────────────────────────────────┐
│           COPYRIGHT PROTECTION FLOW                      │
│                                                          │
│  Bloger video yuklaydi                                   │
│       │                                                  │
│       ├─ 1. CLIENT-SIDE CHECKS                          │
│       │    ├─ Video metadata o'qiladi (duration, codec)  │
│       │    ├─ Canvas API orqali 5 ta frame snapshot      │
│       │    │   (0s, 25%, 50%, 75%, 90% vaqtlarda)       │
│       │    └─ Frame hash'larni hisoblaydi               │
│       │                                                  │
│       ├─ 2. UPLOAD + FINGERPRINT                        │
│       │    ├─ Video Supabase Storage ga yuklanadi        │
│       │    ├─ Server: perceptual hash hisoblaydi         │
│       │    ├─ video_fingerprints jadvaliga yozadi        │
│       │    └─ Mavjud hash'lar bilan solishtiradi         │
│       │                                                  │
│       ├─ 3. DUPLICATE CHECK                             │
│       │    ├─ Hamming distance < 10 → MATCH             │
│       │    ├─ Duration ±5% match → suspicious            │
│       │    └─ Match topilsa → copyright_claims yaratadi  │
│       │                                                  │
│       ├─ 4. IF MATCH FOUND:                             │
│       │    ├─ Video "pending_review" statusiga o'tadi    │
│       │    ├─ Blogerga ogohlantirish ko'rsatiladi:      │
│       │    │   "Bu video platformadagi boshqa video     │
│       │    │    bilan o'xshash. Admin tekshirmoqda."    │
│       │    └─ Admin notification yuboriladi              │
│       │                                                  │
│       ├─ 5. ADMIN REVIEW                                │
│       │    ├─ Ikkala videoni yonma-yon ko'radi           │
│       │    ├─ Qaror: confirmed / dismissed               │
│       │    └─ Confirmed → video o'chiriladi + strike     │
│       │                                                  │
│       └─ 6. STRIKE SYSTEM                               │
│            ├─ 1-strike: Ogohlantirish                    │
│            ├─ 2-strike: 7 kun video yuklash taqiqlanadi  │
│            └─ 3-strike: Bloger roli olib tashlanadi      │
└─────────────────────────────────────────────────────────┘
```

#### User reporting flow for copyright:
```
When a user reports "Copyright / Mualliflik huquqi buzilgan":
1. Report form opens with fields:
   - Original video URL (YouTube/Instagram/TikTok link)
   - "Men original muallif man" checkbox
   - Description
2. Report saved to content_reports (reason: 'copyright')
3. copyright_claims record created (detection_type: 'user_report')
4. Admin reviews in /admin/copyright-claims page
5. If confirmed: video removed, strike issued
6. Reporter gets notification: "Shikoyatingiz ko'rib chiqildi"
```

### B.2 VIDEO UPLOAD — PROFESSIONAL INTERFACE

```
┌──────────────────────────────────────────────────────────────────┐
│  HEADER: [← Orqaga]  "Yangi video joylash"  [Qoralama saqlash] │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ═══ STEP 1: VIDEO ═══                                          │
│                                                                  │
│  ┌────────────────────────────────────────────────────────┐     │
│  │                                                        │     │
│  │         ┌──────────┐                                   │     │
│  │         │  📹      │                                   │     │
│  │         │  Video   │                                   │     │
│  │         │  tanlang │                                   │     │
│  │         └──────────┘                                   │     │
│  │                                                        │     │
│  │     Bosing yoki video faylni bu yerga tashlang         │     │
│  │     MP4, MOV, WebM • Hajm chegarasiz                  │     │
│  │                                                        │     │
│  └────────────────────────────────────────────────────────┘     │
│                                                                  │
│  Video tanlangandan keyin:                                       │
│  ┌────────────────────────────────────────────────────────┐     │
│  │ [▶ Video preview ─────────────────────── 3:24 / 5:00] │     │
│  │                                                        │     │
│  │  ┌──────────────────────────────────────────────────┐  │     │
│  │  │ Progress bar ████████████░░░░░░░░░░░░░ 60%      │  │     │
│  │  └──────────────────────────────────────────────────┘  │     │
│  │                                                        │     │
│  │  Muqova rasmi (Thumbnail):                            │     │
│  │  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────────────┐            │     │
│  │  │ 0:03│ │ 1:15│ │ 2:40│ │ + Rasm      │            │     │
│  │  │ ███ │ │ ███ │ │ ███ │ │   yuklash   │            │     │
│  │  └─────┘ └─────┘ └─────┘ └─────────────┘            │     │
│  │  (auto-generated from video frames + custom upload)   │     │
│  └────────────────────────────────────────────────────────┘     │
│                                                                  │
│  ═══ STEP 2: TAFSILOTLAR (Details) ═══                          │
│                                                                  │
│  Sarlavha (Title) *                                              │
│  ┌────────────────────────────────────────────────────────┐     │
│  │ Samsung Galaxy S24 Ultra — Batafsil Ko'rib Chiqish    │     │
│  └────────────────────────────────────────────────────────┘     │
│  73/150 belgi                                                    │
│                                                                  │
│  Tavsif (Description) *                                          │
│  ┌────────────────────────────────────────────────────────┐     │
│  │ Bu videoda Samsung Galaxy S24 Ultra telefonini        │     │
│  │ batafsil ko'rib chiqamiz. Kamera, ekran, batareya,   │     │
│  │ ishlash tezligi va narxi haqida gaplashamiz...        │     │
│  │                                                        │     │
│  │ 📱 Narxi: 12,500,000 so'm                            │     │
│  │ 🏪 Sotib olish: House Mobile → Samsung → S24 Ultra   │     │
│  │                                                        │     │
│  │ #samsung #s24ultra #smartfonobzor #housemobile        │     │
│  └────────────────────────────────────────────────────────┘     │
│  ┌────────────────────────────────────────┐                     │
│  │ 🤖 AI yordamida tavsif yozish         │ ← Button           │
│  └────────────────────────────────────────┘                     │
│  AI generates description from title + category + tagged        │
│  products. Blogger can edit the generated text.                  │
│                                                                  │
│  Kategoriya *                                                    │
│  ┌────────────────────────────────────────────────────────┐     │
│  │ 📱 Smartfonlar                                    ▼   │     │
│  └────────────────────────────────────────────────────┘     │
│                                                                  │
│  Teglar (Tags/Hashtags)                                          │
│  ┌────────────────────────────────────────────────────────┐     │
│  │ [samsung] [s24ultra] [obzor] [+]                      │     │
│  └────────────────────────────────────────────────────────┘     │
│  Tavsiya etilgan: #housemobile #gadgets #review #unboxing       │
│                                                                  │
│  ═══ STEP 3: MAHSULOTLARNI BELGILASH (Tag Products) ═══        │
│                                                                  │
│  Video ichida ko'rsatilgan mahsulotlarni belgilang:              │
│  ┌────────────────────────────────────────────────────────┐     │
│  │ 🔍 Mahsulot qidirish...                               │     │
│  └────────────────────────────────────────────────────────┘     │
│                                                                  │
│  Belgilangan mahsulotlar:                                        │
│  ┌────────────────────────────────────────────────────────┐     │
│  │ ┌─────┐                                                │     │
│  │ │ 📷  │ Samsung Galaxy S24 Ultra 256GB                 │     │
│  │ │     │ TechStore • 12,500,000 so'm              [✕]  │     │
│  │ └─────┘                                                │     │
│  │ ┌─────┐                                                │     │
│  │ │ 📷  │ Samsung Galaxy Buds3 Pro                       │     │
│  │ │     │ AudioShop • 1,200,000 so'm               [✕]  │     │
│  │ └─────┘                                                │     │
│  └────────────────────────────────────────────────────────┘     │
│                                                                  │
│  ⚠️ Eslatma: Mahsulot haqida xolis (objective) fikr             │
│  bildiring. Ochiq reklama qilish taqiqlanadi. Videoda            │
│  mahsulotni tabiiy tarzda tavsiya qilishingiz mumkin.           │
│                                                                  │
│  ═══ STEP 4: VAQT BELGILARI (Timestamps/Chapters) ═══          │
│                                                                  │
│  YouTube kabi video bo'limlarini belgilang:                       │
│  ┌────────────────────────────────────────────────────────┐     │
│  │  Vaqt        Label                              [✕]   │     │
│  │  ┌──────┐   ┌──────────────────────────────────┐      │     │
│  │  │ 0:00 │   │ Kirish (Intro)                   │      │     │
│  │  └──────┘   └──────────────────────────────────┘      │     │
│  │  ┌──────┐   ┌──────────────────────────────────┐      │     │
│  │  │ 0:45 │   │ Quti ochish (Unboxing)           │      │     │
│  │  └──────┘   └──────────────────────────────────┘      │     │
│  │  ┌──────┐   ┌──────────────────────────────────┐      │     │
│  │  │ 2:10 │   │ Kamera testi                     │      │     │
│  │  └──────┘   └──────────────────────────────────┘      │     │
│  │  ┌──────┐   ┌──────────────────────────────────┐      │     │
│  │  │ 4:30 │   │ Xulosa                           │      │     │
│  │  └──────┘   └──────────────────────────────────┘      │     │
│  │                                                        │     │
│  │  [+ Vaqt belgisi qo'shish]                            │     │
│  └────────────────────────────────────────────────────────┘     │
│                                                                  │
│  ═══ STEP 5: SOZLAMALAR (Settings) ═══                          │
│                                                                  │
│  Izohlar                                                         │
│  (●) Hammaga ruxsat   (○) Faqat followers   (○) O'chirilgan    │
│                                                                  │
│  Ko'rinish (Visibility)                                          │
│  (●) Hammaga ochiq    (○) Faqat followers   (○) Maxfiy (draft) │
│                                                                  │
│  Monetizatsiya                                                   │
│  [✓] Bu videoda daromad olish                                    │
│                                                                  │
│  ═══ FOOTER ═══                                                 │
│  ┌──────────────────────┐ ┌──────────────────────────────┐     │
│  │   Qoralama saqlash   │ │   ▶  Video joylash           │     │
│  │   (Save Draft)       │ │   (Publish)                   │     │
│  └──────────────────────┘ └──────────────────────────────┘     │
└──────────────────────────────────────────────────────────────────┘
```

### B.3 AI DESCRIPTION HELPER

```
When blogger clicks "🤖 AI yordamida tavsif yozish":

1. Collect context:
   - Video title
   - Selected category
   - Tagged products (names, prices)
   - Tags/hashtags

2. Send to house-ai endpoint: POST /api/ai/generate-description
   {
       "title": "Samsung Galaxy S24 Ultra — Batafsil Ko'rib Chiqish",
       "category": "Smartfonlar",
       "products": [
           {"name": "Samsung Galaxy S24 Ultra 256GB", "price": 12500000},
           {"name": "Samsung Galaxy Buds3 Pro", "price": 1200000}
       ],
       "tags": ["samsung", "s24ultra", "obzor"],
       "language": "uz"
   }

3. AI generates Uzbek description with:
   - Hook line (attention grabber)
   - Key features mentioned
   - Product links formatted
   - Relevant hashtags
   - CTA (Call to Action)

4. Blogger gets editable result in textarea
5. Can regenerate or manually edit

System prompt for AI:
"Sen House Mobile platformasidagi blogerlar uchun video tavsif yozuvchi
yordamchisan. Qisqa, qiziqarli, informativ tavsif yoz. O'zbek tilida
yoz. Emoji ishlatishingiz mumkin. Ochiq reklama qilma — tabiiy tavsiya
qil. Hashtag'lar qo'sh."
```

### B.4 BLOGGER LEADERBOARD PAGE

```
┌──────────────────────────────────────────────────────────────┐
│  Blogger Dashboard → Leaderboard Tab                         │
│                                                              │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │ 🏆 TOP BLOGERLAR REYTINGI                              │ │
│  │                                                         │ │
│  │ [Bu hafta ▼]  [Bu oy]  [Barcha vaqt]                  │ │
│  └─────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │          🥇                                             │ │
│  │       ┌──────┐                                          │ │
│  │       │Avatar│   TechBloggerUZ                          │ │
│  │       └──────┘   🏅 GOLD • #1                          │ │
│  │       2.5M views • 45K likes • 120 videos              │ │
│  │       Engagement: 94/100                                │ │
│  └─────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │  #   Bloger            Daraja    Ko'rishlar   O'zgarish│ │
│  │ ─── ─────────────────  ────────  ──────────   ──────── │ │
│  │  1   @techblogger      🥇 Gold   2.5M         —       │ │
│  │  2   @gadgetreview     🥈 Silver 1.2M         ↑ 2     │ │
│  │  3   @phoneguruuz      🥈 Silver 980K         ↓ 1     │ │
│  │  4   @mobilexpert      🥉 Bronze 450K         ↑ 5     │ │
│  │  5   @smartchoice      🥉 Bronze 320K         ↓ 2     │ │
│  │  6   @reviewmaster     🥉 Bronze 280K         NEW     │ │
│  │  7   @techworld_uz     🥉 Bronze 210K         —       │ │
│  │  8   @gadgetshop       🥉 Bronze 180K         ↑ 1     │ │
│  │  9   @phonetest        🥉 Bronze 150K         ↓ 3     │ │
│  │ 10   @mobilenews       🥉 Bronze 120K         ↑ 4     │ │
│  └─────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌─────────────────────────────────────────────────────────┐ │
│  │  SIZNING REYTINGINGIZ                                   │ │
│  │  ┌───────────────────────────────────────┐              │ │
│  │  │  #47  │  @yourusername                │              │ │
│  │  │       │  🥉 Bronze                    │              │ │
│  │  │       │  15,000 views • 450 likes     │              │ │
│  │  │       │  Engagement: 42/100           │              │ │
│  │  │       │  Keyingi daraja: Silver       │              │ │
│  │  │       │  ████████░░░░░ 45% →          │              │ │
│  │  └───────────────────────────────────────┘              │ │
│  └─────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

### B.5 TIER SYSTEM — DETAILED CRITERIA

```
═══════════════════════════════════════════════════════════════
DARAJA       MEZON                           IMTIYOZLAR
═══════════════════════════════════════════════════════════════

🥉 BRONZE    • 10K+ jami ko'rishlar          • Asosiy monetizatsiya
(Bronza)     • 5+ video                      • CPV: 5 so'm/view
             • 1K+ jami like'lar             • Dashboard statistika
             • 30+ kun faollik               • Asosiy analitika
             • Engagement score: 20+

🥈 SILVER    • 100K+ jami ko'rishlar         • Kengaytirilgan analitika
(Kumush)     • 20+ video                     • CPV: 8 so'm/view
             • 10K+ jami like'lar            • Kampaniya taklifi
             • 90+ kun faollik               • Maxsus badge
             • Engagement score: 40+         • Priority support
             • Avg completion rate: 50%+

🥇 GOLD      • 1M+ jami ko'rishlar           • Premium analitika
(Oltin)      • 50+ video                     • CPV: 12 so'm/view
             • 50K+ jami like'lar            • VIP kampaniyalar
             • 180+ kun faollik              • Oltin badge
             • Engagement score: 60+         • Dedicated manager
             • Avg completion rate: 60%+     • Early feature access
             • 0 copyright strikes

💎 PLATINUM  • 5M+ jami ko'rishlar           • Maksimal CPV: 20 so'm
(Platina)    • 100+ video                    • Eksklyuziv kampaniyalar
             • 200K+ jami like'lar           • Platina badge
             • 365+ kun faollik              • Revenue share: 70/30
             • Engagement score: 80+         • Platform partnership
             • Avg completion rate: 70%+     • Featured placement
             • 0 copyright strikes           • Custom URL slug
             • 10K+ followers
═══════════════════════════════════════════════════════════════

DARAJA PASAYISHI:
- 30 kun video yuklanmasa: 1 daraja tushadi
- Copyright strike olsa: Gold/Platinum ga ko'tarila olmaydi
- Engagement score 20 dan pastga tushsa: Bronze ga qaytadi
- Fake engagement aniqlansa: barcha darajalar olib tashlanadi
```

### B.6 VIDEO TIMESTAMPS — PLAYER UI

```
Video playerda timestamp'lar ko'rinishi:

┌────────────────────────────────────────────────────────┐
│                                                        │
│                   [VIDEO PLAYING]                       │
│                                                        │
│                                                        │
├────────────────────────────────────────────────────────┤
│  Progress bar with chapter markers:                    │
│  ┌─────┬──────────┬───────────┬────────────┬─────┐   │
│  │▓▓▓▓▓│▓▓▓▓▓▓▓▓▓▓│░░░░░░░░░░░│░░░░░░░░░░░░│░░░░░│   │
│  └─────┴──────────┴───────────┴────────────┴─────┘   │
│   Intro  Unboxing   Kamera      Batareya    Xulosa   │
│   0:00   0:45       2:10        3:45        4:30     │
│                                                        │
│  Currently playing: "Kamera testi" (2:10 - 3:45)      │
│  ┌────────────────────────────────────────────┐       │
│  │ ▶ 2:35 / 5:00      🔇 🔊                  │       │
│  └────────────────────────────────────────────┘       │
└────────────────────────────────────────────────────────┘

Chapterslar progress bar ustida marker sifatida ko'rinadi.
Har bir marker — kichik vertikal chiziq (2px kenglikda).
Marker ustiga bossangiz o'sha chapter boshlanadi.
Hozirgi chapter nomi progress bar ostida ko'rinadi.

Mobile: chapter nomlari faqat progress bar ga teginganda ko'rinadi
Desktop: hover qilganda tooltip sifatida ko'rinadi
```

### B.7 DRAFT SYSTEM

```
Bloger videoni draft sifatida saqlashi mumkin:

Database: products jadvaliga yangi status qo'shiladi:
  status CHECK IN ('active', 'inactive', 'draft', 'pending_review')

Draft saqlanganda:
1. product yaratiladi (status: 'draft')
2. Video allaqachon yuklangan bo'ladi
3. Title, description, tags, timestamps — hammasi saqlanadi
4. Drafts faqat blogerning o'ziga ko'rinadi
5. BloggerVideos sahifasida "Qoralamalar" tab bor:
   [Barchasi] [Joylangan] [Qoralamalar] [Tekshiruvda]

Draft → Publish qilganda:
  UPDATE products SET status = 'active' WHERE id = draft_id

"Pending Review" status:
  Copyright match topilganda video shu statusga o'tadi
  Blogerga ko'rinadi: "Admin tekshirmoqda" badge
  Admin tasdiqlasa → 'active', rad etsa → 'inactive'
```

### B.8 ENHANCED BLOGGER DASHBOARD — FINAL DESIGN

The existing BloggerDashboard.tsx (637 lines) needs these additions:

```
┌──────────────────────────────────────────────────────────────┐
│  BLOGGER DASHBOARD (Enhanced)                                │
│                                                              │
│  ┌─ Sidebar (Desktop) ────────────────────────────────────┐ │
│  │ 📊 Dashboard          (active)                         │ │
│  │ 🎬 Videolarim         (/blogger/videos)                │ │
│  │ 💰 Daromad            (/blogger/earnings)              │ │
│  │ 📢 Kampaniyalar       (/blogger/campaigns)             │ │
│  │ 🏆 Reyting            (/blogger/leaderboard)    NEW    │ │
│  │ 📤 Video joylash      (/blogger/upload)         NEW    │ │
│  │ 📊 Analitika          (/blogger/analytics)             │ │
│  │ 👥 Auditoriya         (/blogger/audience)              │ │
│  │ ⚙️ Sozlamalar         (/blogger/settings)              │ │
│  │ ❓ Yordam             (/blogger/help)            NEW    │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
│  Main Content Area:                                          │
│                                                              │
│  ┌── Quick Stats (horizontal scroll cards) ───────────────┐ │
│  │ ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐     │ │
│  │ │ 👁 Views │ │ 💰 Earn │ │ 👥 Foll │ │ 📈 Eng  │     │ │
│  │ │ 125.4K  │ │ 890K ₩  │ │ 2,340   │ │ 67%     │     │ │
│  │ │ ↑ 12.4% │ │ ↑ 8.2%  │ │ ↑ 45    │ │ ↑ 2.1%  │     │ │
│  │ └─────────┘ └─────────┘ └─────────┘ └─────────┘     │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌── Daraja & Reyting ────────────────────────────────────┐ │
│  │  🥈 SILVER DARAJA           Reyting: #23               │ │
│  │  ┌──────────────────────────────────────────────┐      │ │
│  │  │ ████████████████████████░░░░░░░░ 72% → Gold  │      │ │
│  │  └──────────────────────────────────────────────┘      │ │
│  │  Kerakli: +500K views, +30 video, +40K likes          │ │
│  │  Taxminiy vaqt: ~45 kun (hozirgi tezlikda)            │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌── So'nggi Videolar Performance ────────────────────────┐ │
│  │ ┌─────┐ Video Title Here          12.4K views          │ │
│  │ │ 📹  │ 2 kun oldin               ████████░░ 78%       │ │
│  │ └─────┘                            completion rate      │ │
│  │                                                         │ │
│  │ ┌─────┐ Another Video Title       8.2K views           │ │
│  │ │ 📹  │ 5 kun oldin               ██████░░░░ 61%       │ │
│  │ └─────┘                                                 │ │
│  └─────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌── Ko'rishlar Grafigi (30 kun) ─────────────────────────┐ │
│  │  📈 AreaChart with daily views                         │ │
│  │       ╱╲    ╱╲                                         │ │
│  │      ╱  ╲  ╱  ╲    ╱╲                                 │ │
│  │  ───╱────╲╱────╲──╱──╲───                             │ │
│  │  Mar 1        Mar 15        Mar 22                     │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌── Faol Kampaniyalar ───────────────────────────────────┐ │
│  │  Samsung kampaniyasi        ████████░░ 80% tugallandi  │ │
│  │  CPV: 15 so'm • 40K/50K views • 600,000 so'm earned  │ │
│  │                                                         │ │
│  │  Xiaomi yangi model         ████░░░░░░ 35% tugallandi  │ │
│  │  CPV: 10 so'm • 7K/20K views • 70,000 so'm earned    │ │
│  └─────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌── Tezkor Harakatlar ───────────────────────────────────┐ │
│  │  [📤 Yangi video joylash]  [💰 Pul yechish]           │ │
│  │  [📊 To'liq analitika]    [🏆 Reytingni ko'rish]     │ │
│  └─────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

### B.9 NEW ROUTES (Updated)

```tsx
// Updated Blogger routes with new pages
<Route path="/blogger" element={<ProtectedRoute role={['blogger']}><BloggerLayout /></ProtectedRoute>}>
    <Route index element={<Navigate to="/blogger/dashboard" />} />
    <Route path="dashboard" element={<BloggerDashboard />} />
    <Route path="videos" element={<BloggerVideos />} />
    <Route path="videos/:id" element={<BloggerVideoDetail />} />
    <Route path="upload" element={<BloggerUpload />} />          {/* NEW */}
    <Route path="earnings" element={<BloggerEarnings />} />
    <Route path="campaigns" element={<BloggerCampaigns />} />
    <Route path="leaderboard" element={<BloggerLeaderboard />} /> {/* NEW */}
    <Route path="analytics" element={<BloggerAnalytics />} />
    <Route path="audience" element={<BloggerAudience />} />
    <Route path="settings" element={<BloggerSettings />} />
    <Route path="help" element={<BloggerHelp />} />              {/* NEW */}
</Route>
```

---

## C. UPDATED MIGRATION LIST (Additions)

```
Migration 044: video_engagement table
Migration 045: content_signals table
Migration 046: creator_scores table
Migration 047: user_feed_preferences table
Migration 048: video_timestamps table
Migration 049: content_reports table (replacing localStorage reports)
Migration 050: copyright_claims table
Migration 051: video_fingerprints table
Migration 052: blogger_leaderboard table
Migration 053: get_recommended_reels() RPC (main algorithm)
Migration 054: track_video_engagement() + update_engagement_interaction() RPCs
Migration 055: refresh_content_signals() + refresh_creator_scores() RPCs
Migration 056: get_blogger_leaderboard() + detect_trending_content() RPCs
Migration 057: products.status CHECK update ('draft', 'pending_review')
```

---

## UPDATED IMPLEMENTATION ORDER (106 STEPS)

```
STEP  TASK                              DESCRIPTION
────  ─────────────────────────────────  ──────────────────────────────────

      ═══ PHASE 0: CRITICAL FIXES ═══
  1   .env / .gitignore                  Fix exposed credentials
  2   StoreProfile.tsx                   Remove user messaging
  3   App.tsx                            Remove /messages route

      ═══ PHASE 1: DATABASE (Migrations 025-057) ═══
  4   025_categories.sql                 Categories table + RPC
  5   026_promo_codes.sql                Promo codes + validation RPC
  6   027_flash_sales.sql                Flash sale tables
  7   028_banners.sql                    Banner table
  8   029_withdrawals.sql                Withdrawals + SMS RPC
  9   030_refunds.sql                    Refunds + process RPC
 10   031_regions.sql                    Regions + seed data
 11   032_banned_words.sql               Profanity filter + trigger
 12   033_seller_documents.sql           Seller documents
 13   034_product_reviews_extend.sql     Review moderation columns
 14   035_platform_config_extend.sql     Platform config extension
 15   036_legal_acceptances.sql          Legal document tracking
 16   037_product_slugs.sql              SEO slug column
 17   038_notifications.sql              Notifications + preferences
 18   039_order_tracking.sql             Order notes + delivery estimate
 19   040_product_variants.sql           Product variants (color, storage)
 20   041_user_addresses.sql             Saved delivery addresses
 21   042_support_tickets.sql            Support ticket system
 22   043_login_attempts.sql             Brute force protection
 23   044_video_engagement.sql           Watch time + engagement tracking
 24   045_content_signals.sql            Aggregated video quality signals
 25   046_creator_scores.sql             Creator quality + ranking
 26   047_user_feed_preferences.sql      "Not interested" + hide signals
 27   048_video_timestamps.sql           YouTube-style chapters
 28   049_content_reports.sql            DB-backed report system
 29   050_copyright_claims.sql           Copyright protection claims
 30   051_video_fingerprints.sql         Perceptual hash for duplicates
 31   052_blogger_leaderboard.sql        Monthly ranking snapshots
 32   053_recommendation_algorithm.sql   get_recommended_reels() RPC
 33   054_engagement_tracking_rpcs.sql   track + update engagement RPCs
 34   055_signal_refresh_rpcs.sql        Content signals + creator score refresh
 35   056_leaderboard_trending_rpcs.sql  Leaderboard + trending RPCs
 36   057_product_status_update.sql      Add 'draft', 'pending_review' status
 37   migrate_product_categories()       Run migration function
 38   Storage buckets                    Create banners + seller-documents

      ═══ PHASE 2: ADMIN PANEL ═══
 39   AdminSidebar.tsx                   Update sidebar navigation
 40   App.tsx                            Add 14 new admin routes
 41   SellersAdmin.tsx                   Sellers list page
 42   SellerDetail.tsx                   Seller detail (6 tabs)
 43   CategoriesAdmin.tsx                Categories (2-panel tree)
 44   ReviewsAdmin.tsx                   Reviews + banned words
 45   PromoCodesAdmin.tsx                Promo codes CRUD
 46   FlashSalesAdmin.tsx                Flash sales + countdown
 47   BannersAdmin.tsx                   Banners + preview + drag
 48   BloggersAdmin.tsx                  Bloggers list
 49   BloggerDetail.tsx                  Blogger detail (5 tabs)
 50   AdCampaignsAdmin.tsx               Ad campaigns management
 51   WithdrawalsAdmin.tsx               Withdrawal monitoring
 52   RefundsAdmin.tsx                   Refund management
 53   RegionsAdmin.tsx                   Region analytics
 54   PlatformConfig.tsx                 Platform settings (5 tabs)
 55   Dashboard.tsx                      Add period filter
 56   OrdersAdmin.tsx                    Status update dropdown
 57   UsersList.tsx                      Region filter + bulk actions
 58   CopyrightClaimsAdmin.tsx           Copyright review page (NEW)
 59   ContentReportsAdmin.tsx            Content moderation page (NEW)

      ═══ PHASE 3: REELS ALGORITHM ═══
 60   ReelVideoPlayer.tsx                Add watch time + skip tracking
 61   useReelInteractions.ts             Add engagement tracking calls
 62   ReelCard.tsx                       "Not Interested" + enhanced menu
 63   Reels.tsx                          Switch to get_recommended_reels()
 64   Feed diversity                     Diversity enforcement in frontend
 65   Trending section                   Trending badge + section
 66   Session tracking                   Session-based context signals
 67   Report migration                   Move localStorage reports to DB
 68   Content signals cron               pg_cron for refresh_content_signals

      ═══ PHASE 4: SELLER DASHBOARD ═══
 69   SellerLayout.tsx                   Dark sidebar + hamburger mobile nav
 70   Seller routes (App.tsx)            /seller/* routes with ProtectedRoute
 71   SellerDashboard.tsx                Stats cards, revenue chart, recent orders
 72   SellerOrders.tsx                   Order management + status updates
 73   SellerProducts.tsx                 Product grid + 4-step add form
 74   SellerWallet.tsx                   Balance + 3-step withdrawal sheet

      ═══ PHASE 5: BLOGGER ECOSYSTEM ═══
 75   BloggerLayout.tsx                  Dark sidebar + hamburger mobile nav
 76   Blogger routes (App.tsx)           Updated routes with new pages
 77   BloggerDashboard.tsx               Enhanced with rank, completion rates
 78   BloggerVideos.tsx                  Video grid with status tabs
 79   BloggerVideoDetail.tsx             Single video analytics + chapters
 80   BloggerUpload.tsx                  Professional 5-step upload form (NEW)
 81   BloggerEarnings.tsx                Earnings + withdrawal sheet
 82   BloggerCampaigns.tsx               Campaign cards + progress
 83   BloggerLeaderboard.tsx             Top 10 + personal rank (NEW)
 84   BloggerHelp.tsx                    FAQ + guides + support (NEW)
 85   AI Description endpoint            house-ai /generate-description
 86   Copyright detection service         Fingerprint + duplicate check
 87   Video timestamps UI                 Player chapters + upload form

      ═══ PHASE 6: USER-FACING FEATURES ═══
 88   Product variants UI                Variant selector on product page
 89   Stock display                      Out of stock badge, low stock
 90   Cart redesign                      Professional cart + multi-seller
 91   Checkout redesign                  Address selection + promo
 92   Saved addresses                    CRUD addresses, default selection
 93   Order tracking                     Timeline component on order detail
 94   Invoice PDF                        Bank-level receipt generation
 95   Search autocomplete                Suggestions dropdown
 96   Search filters                     Price, category, rating, sort
 97   Recommendations                    Similar + popular + personalized
 98   Recently viewed                    localStorage carousel
 99   Product comparison                 Side-by-side comparison page
100   Price drop notifications           Trigger on favorites
101   Share product                      Telegram, WhatsApp, copy link
102   Following feed                     /feed with subscribed content

      ═══ PHASE 7: SUPPORT & NOTIFICATIONS ═══
103   Notification system                Bell icon, dropdown, preferences
104   Notification preferences           Settings page with toggles
105   Support ticketing (user)           /support ticket creation + chat
106   Support ticketing (admin)          /admin/support management
107   Abandoned cart recovery            24h push notification

      ═══ PHASE 8: INFRASTRUCTURE ═══
108   i18next setup                      uz/ru/en translations
109   Language switcher                  Settings + footer
110   SEOHead.tsx                        Meta tags + structured data
111   robots.txt + sitemap               SEO foundation
112   react-snap                         Pre-rendering
113   Google Analytics 4                 Tracking + conversion funnel
114   Sentry                             Error monitoring + boundary
115   PWA setup                          Manifest + service worker
116   GitHub Actions CI/CD               Auto build + deploy

      ═══ PHASE 9: POLISH ═══
117   Static pages rewrite               About, FAQ, Contact, How it Works
118   Onboarding slides                  New user + new seller
119   Seller verified badge              Auto-calculation + display
120   Accessibility audit                Alt texts, keyboard nav, contrast
121   Core Web Vitals audit              LCP, FID, CLS optimization
122   Image optimization                 WebP + srcset + lazy loading
123   Final QA                           Full test on mobile + desktop
```

---

## FINAL SUMMARY

| Metric | Count |
|---|---|
| Critical bug fixes | 3 (messaging, .env, escrow references) |
| New database tables | 28 (19 original + 9 algorithm/blogger) |
| New database migrations | 34 (025-057 + product slug) |
| New RPC functions | 20 (12 original + 8 algorithm/blogger) |
| New admin pages | 16 (14 original + copyright + reports) |
| New seller pages | 6 (layout, routes, dashboard, orders, products, wallet) |
| New blogger pages | 10 (layout, routes, dashboard, videos, detail, upload, earnings, campaigns, leaderboard, help) |
| Reels algorithm components | 9 (tracking, signals, diversity, trending, sessions, reports migration, cron) |
| New user-facing features | 15 |
| Modified existing pages | 6 |
| Legal documents | 8 |
| Static pages | 10 |
| SEO tasks | 8 |
| Infrastructure tasks | 7 (i18n, analytics, sentry, PWA, CI/CD) |
| New sidebar sections | 12 new admin links |
| Seller sidebar links | 6 (Dashboard, Orders, Products, Wallet, Settings, Help) |
| Blogger sidebar links | 10 (Dashboard, Videos, Upload, Earnings, Campaigns, Leaderboard, Analytics, Audience, Settings, Help) |
| Storage buckets to create | 2 |
| Realtime channels | 5 |
| Total implementation steps | **123** |
| Supported languages | 3 (uz, ru, en) |

```
STEP  TASK                              DESCRIPTION
────  ─────────────────────────────────  ──────────────────────────────────

      ═══ PHASE 0: CRITICAL FIXES ═══
  1   .env / .gitignore                  Fix exposed credentials
  2   StoreProfile.tsx                   Remove user messaging
  3   App.tsx                            Remove /messages route

      ═══ PHASE 1: DATABASE (Migrations 025-043) ═══
  4   025_categories.sql                 Categories table + RPC
  5   026_promo_codes.sql                Promo codes + validation RPC
  6   027_flash_sales.sql                Flash sale tables
  7   028_banners.sql                    Banner table
  8   029_withdrawals.sql                Withdrawals + SMS RPC
  9   030_refunds.sql                    Refunds + process RPC
 10   031_regions.sql                    Regions + seed data
 11   032_banned_words.sql               Profanity filter + trigger
 12   033_seller_documents.sql           Seller documents
 13   034_product_reviews_extend.sql     Review moderation columns
 14   035_platform_config_extend.sql     Platform config extension
 15   036_legal_acceptances.sql          Legal document tracking
 16   037_product_slugs.sql              SEO slug column
 17   038_notifications.sql              Notifications + preferences
 18   039_order_tracking.sql             Order notes + delivery estimate
 19   040_product_variants.sql           Product variants (color, storage)
 20   041_user_addresses.sql             Saved delivery addresses
 21   042_support_tickets.sql            Support ticket system
 22   043_login_attempts.sql             Brute force protection
 23   migrate_product_categories()       Run migration function
 24   Storage buckets                    Create banners + seller-documents

      ═══ PHASE 2: ADMIN PANEL ═══
 25   AdminSidebar.tsx                   Update sidebar navigation
 26   App.tsx                            Add 14 new admin routes
 27   SellersAdmin.tsx                   Sellers list page
 28   SellerDetail.tsx                   Seller detail (6 tabs)
 29   CategoriesAdmin.tsx                Categories (2-panel tree)
 30   ReviewsAdmin.tsx                   Reviews + banned words
 31   PromoCodesAdmin.tsx                Promo codes CRUD
 32   FlashSalesAdmin.tsx                Flash sales + countdown
 33   BannersAdmin.tsx                   Banners + preview + drag
 34   BloggersAdmin.tsx                  Bloggers list
 35   BloggerDetail.tsx                  Blogger detail (5 tabs)
 36   AdCampaignsAdmin.tsx               Ad campaigns management
 37   WithdrawalsAdmin.tsx               Withdrawal monitoring
 38   RefundsAdmin.tsx                   Refund management
 39   RegionsAdmin.tsx                   Region analytics
 40   PlatformConfig.tsx                 Platform settings (5 tabs)
 41   Dashboard.tsx                      Add period filter
 42   OrdersAdmin.tsx                    Status update dropdown
 43   UsersList.tsx                      Region filter + bulk actions

      ═══ PHASE 3: SELLER DASHBOARD ═══
 44   SellerLayout.tsx                   Dark sidebar + hamburger mobile nav
 45   Seller routes (App.tsx)            /seller/* routes with ProtectedRoute
 46   SellerDashboard.tsx                Stats cards, revenue chart, recent orders
 47   SellerOrders.tsx                   Order management + status updates
 48   SellerProducts.tsx                 Product grid + 4-step add form
 49   SellerWallet.tsx                   Balance + 3-step withdrawal sheet

      ═══ PHASE 4: BLOGGER DASHBOARD ═══
 50   BloggerLayout.tsx                  Dark sidebar + hamburger mobile nav
 51   Blogger routes (App.tsx)           /blogger/* routes with ProtectedRoute
 52   BloggerDashboard.tsx               Stats, tier progress, recent videos
 53   BloggerVideos.tsx                  Video grid + upload
 54   BloggerEarnings.tsx                Earnings chart + withdrawal sheet
 55   BloggerCampaigns.tsx               Campaign cards + progress bars
 56   BloggerSettings.tsx                Profile + monetization + tier info

      ═══ PHASE 5: USER-FACING FEATURES ═══
 57   Product variants UI                Variant selector on product page
 58   Stock display                      Out of stock badge, low stock
 59   Cart redesign                      Professional cart + multi-seller
 60   Checkout redesign                  Address selection + promo
 61   Saved addresses                    CRUD addresses, default selection
 62   Order tracking                     Timeline component on order detail
 63   Invoice PDF                        Bank-level receipt generation
 64   Search autocomplete                Suggestions dropdown
 65   Search filters                     Price, category, rating, sort
 66   Recommendations                    Similar + popular + personalized
 67   Recently viewed                    localStorage carousel
 68   Product comparison                 Side-by-side comparison page
 69   Price drop notifications           Trigger on favorites
 70   Share product                      Telegram, WhatsApp, copy link
 71   Following feed                     /feed with subscribed content

      ═══ PHASE 6: SUPPORT & NOTIFICATIONS ═══
 72   Notification system                Bell icon, dropdown, preferences
 73   Notification preferences           Settings page with toggles
 74   Support ticketing (user)           /support ticket creation + chat
 75   Support ticketing (admin)          /admin/support management
 76   Abandoned cart recovery            24h push notification

      ═══ PHASE 7: INFRASTRUCTURE ═══
 77   i18next setup                      uz/ru/en translations
 78   Language switcher                  Settings + footer
 79   SEOHead.tsx                        Meta tags + structured data
 80   robots.txt + sitemap               SEO foundation
 81   react-snap                         Pre-rendering
 82   Google Analytics 4                 Tracking + conversion funnel
 83   Sentry                             Error monitoring + boundary
 84   PWA setup                          Manifest + service worker
 85   GitHub Actions CI/CD               Auto build + deploy

      ═══ PHASE 8: POLISH ═══
 86   Static pages rewrite               About, FAQ, Contact, How it Works
 87   Onboarding slides                  New user + new seller
 88   Seller verified badge              Auto-calculation + display
 89   Accessibility audit                Alt texts, keyboard nav, contrast
 90   Core Web Vitals audit              LCP, FID, CLS optimization
 91   Image optimization                 WebP + srcset + lazy loading
 92   Final QA                           Full test on mobile + desktop
```

---

## FINAL SUMMARY

| Metric | Count |
|---|---|
| Critical bug fixes | 3 (messaging, .env, escrow references) |
| New database tables | 19 |
| New database migrations | 20 (025-043 + product slug) |
| New RPC functions | 12 |
| New admin pages | 14 |
| New seller pages | 6 (layout, routes, dashboard, orders, products, wallet) |
| New blogger pages | 7 (layout, routes, dashboard, videos, earnings, campaigns, settings) |
| New user-facing features | 15 |
| Modified existing pages | 6 |
| Legal documents | 8 |
| Static pages | 10 |
| SEO tasks | 8 |
| Infrastructure tasks | 7 (i18n, analytics, sentry, PWA, CI/CD) |
| New sidebar sections | 12 new admin links |
| Seller sidebar links | 6 (Dashboard, Orders, Products, Wallet, Settings, Help) |
| Blogger sidebar links | 6 (Dashboard, Videos, Earnings, Campaigns, Settings, Help) |
| Storage buckets to create | 2 |
| Realtime channels | 5 |
| Total implementation steps | **92** |
| Supported languages | 3 (uz, ru, en) |
