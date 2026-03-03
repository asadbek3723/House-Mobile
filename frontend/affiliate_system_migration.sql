-- ============================================
-- HOUSE MOBILE - AFFILIATE MARKETING SYSTEM
-- Complete Database Migration
-- ============================================
-- Bu fayl to'liq affiliate tizimi uchun kerakli
-- barcha jadvallar, triggerlar va RLS siyosatlarini o'z ichiga oladi.
-- Supabase SQL Editor'da ishlatish uchun mo'ljallangan.
-- ============================================

-- ============================================
-- 0. CLEANUP - Eski referral tizimini tozalash
-- ============================================

-- Eski triggerlarni o'chirish
DROP TRIGGER IF EXISTS trigger_complete_referral_on_order ON orders;
DROP FUNCTION IF EXISTS complete_referral_on_order() CASCADE;
DROP FUNCTION IF EXISTS generate_referral_code() CASCADE;

-- Eski jadvallarni o'chirish (agar mavjud bo'lsa)
DROP TABLE IF EXISTS commission_transactions CASCADE;
DROP TABLE IF EXISTS fraud_logs CASCADE;
DROP TABLE IF EXISTS commission_rates CASCADE;
DROP TABLE IF EXISTS affiliate_balances CASCADE;

-- Eski referrals va referral_settings saqlangan holda qayta yaratiladi

-- ============================================
-- 1. REFERRALS TABLE (QAYTA YARATISH)
-- ============================================

-- Eski jadvalni saqlash (agar kerak bo'lsa)
-- ALTER TABLE IF EXISTS referrals RENAME TO referrals_old_backup;

DROP TABLE IF EXISTS referrals CASCADE;

CREATE TABLE referrals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    referrer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    referred_user_id UUID REFERENCES profiles(id) ON DELETE SET NULL UNIQUE,
    referral_code TEXT NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN (
        'pending',      -- Kod yaratildi, hali hech kim kirmagan
        'registered',   -- Foydalanuvchi ro'yxatdan o'tdi
        'phone_verified', -- Telefon tasdiqlandi (OTP)
        'active',       -- Birinchi xarid qildi (bonus aktivlashdi)
        'expired',      -- 6 oy o'tdi
        'flagged'       -- Fraud uchun belgilangan
    )),
    registration_bonus DECIMAL(12,2) DEFAULT 10000.00,
    bonus_activated BOOLEAN DEFAULT false,
    phone_verified BOOLEAN DEFAULT false,
    device_fingerprint TEXT,
    ip_address INET,
    user_agent TEXT,
    cookie_ref_id TEXT, -- 30 kunlik cookie tracking
    first_order_id UUID,
    commission_expires_at TIMESTAMPTZ, -- Komissiya amal qilish muddati (6 oy)
    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    CONSTRAINT unique_referral_code_per_referrer UNIQUE (referrer_id, referral_code)
);

CREATE INDEX idx_referrals_referrer_id ON referrals(referrer_id);
CREATE INDEX idx_referrals_referred_user_id ON referrals(referred_user_id);
CREATE INDEX idx_referrals_code ON referrals(referral_code);
CREATE INDEX idx_referrals_status ON referrals(status);
CREATE INDEX idx_referrals_device_fp ON referrals(device_fingerprint);
CREATE INDEX idx_referrals_ip ON referrals(ip_address);

ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own referrals" ON referrals;
CREATE POLICY "Users can view own referrals" ON referrals
    FOR SELECT USING (
        auth.uid() = referrer_id OR auth.uid() = referred_user_id
    );

DROP POLICY IF EXISTS "System can insert referrals" ON referrals;
CREATE POLICY "System can insert referrals" ON referrals
    FOR INSERT WITH CHECK (auth.uid() = referrer_id OR auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "System can update referrals" ON referrals;
CREATE POLICY "System can update referrals" ON referrals
    FOR UPDATE USING (auth.uid() = referrer_id OR auth.uid() = referred_user_id);

DROP POLICY IF EXISTS "Admins can manage all referrals" ON referrals;
CREATE POLICY "Admins can manage all referrals" ON referrals
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'super_admin'
        )
    );

-- ============================================
-- 2. AFFILIATE BALANCES TABLE
-- ============================================

CREATE TABLE affiliate_balances (
    user_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    pending_bonus DECIMAL(12,2) DEFAULT 0.00 CHECK (pending_bonus >= 0),
    active_bonus DECIMAL(12,2) DEFAULT 0.00 CHECK (active_bonus >= 0),
    commission_balance DECIMAL(12,2) DEFAULT 0.00 CHECK (commission_balance >= 0),
    total_earned DECIMAL(12,2) DEFAULT 0.00 CHECK (total_earned >= 0),
    total_spent DECIMAL(12,2) DEFAULT 0.00 CHECK (total_spent >= 0),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE affiliate_balances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own balance" ON affiliate_balances;
CREATE POLICY "Users can view own balance" ON affiliate_balances
    FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "System can manage balances" ON affiliate_balances;
CREATE POLICY "System can manage balances" ON affiliate_balances
    FOR ALL USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can manage all balances" ON affiliate_balances;
CREATE POLICY "Admins can manage all balances" ON affiliate_balances
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'super_admin'
        )
    );

-- ============================================
-- 3. COMMISSION RATES TABLE
-- ============================================

CREATE TABLE commission_rates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category TEXT NOT NULL UNIQUE,
    first_order_rate DECIMAL(5,4) NOT NULL DEFAULT 0.0500, -- 5%
    recurring_rate DECIMAL(5,4) NOT NULL DEFAULT 0.0200,   -- 2%
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Default kategoriyalar
INSERT INTO commission_rates (category, first_order_rate, recurring_rate) VALUES
    ('aksessuarlar', 0.1000, 0.0500),   -- 10% / 5%
    ('maishiy_texnika', 0.0500, 0.0200), -- 5% / 2%
    ('telefonlar', 0.0200, 0.0100),      -- 2% / 1%
    ('default', 0.0500, 0.0200)          -- 5% / 2%
ON CONFLICT (category) DO UPDATE SET
    first_order_rate = EXCLUDED.first_order_rate,
    recurring_rate = EXCLUDED.recurring_rate;

ALTER TABLE commission_rates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view commission rates" ON commission_rates;
CREATE POLICY "Anyone can view commission rates" ON commission_rates
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins can manage commission rates" ON commission_rates;
CREATE POLICY "Admins can manage commission rates" ON commission_rates
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'super_admin'
        )
    );

-- ============================================
-- 4. COMMISSION TRANSACTIONS TABLE
-- ============================================

CREATE TABLE commission_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    referral_id UUID NOT NULL REFERENCES referrals(id) ON DELETE CASCADE,
    order_id UUID NOT NULL,
    referrer_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    referred_user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    order_amount DECIMAL(12,2) NOT NULL,
    product_category TEXT,
    commission_rate DECIMAL(5,4) NOT NULL,
    commission_amount DECIMAL(12,2) NOT NULL,
    is_first_order BOOLEAN DEFAULT false,
    status TEXT DEFAULT 'pending' CHECK (status IN (
        'pending',    -- Kutilmoqda (order hali delivered emas)
        'completed',  -- Hisoblandi va balansga tushdi
        'reversed',   -- Bekor qilindi (cancel/refund)
        'expired'     -- Muddati tugadi
    )),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    reversed_at TIMESTAMPTZ,
    reversal_reason TEXT
);

CREATE INDEX idx_commission_tx_referrer ON commission_transactions(referrer_id);
CREATE INDEX idx_commission_tx_order ON commission_transactions(order_id);
CREATE INDEX idx_commission_tx_referral ON commission_transactions(referral_id);
CREATE INDEX idx_commission_tx_status ON commission_transactions(status);
CREATE INDEX idx_commission_tx_created ON commission_transactions(created_at DESC);

ALTER TABLE commission_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own commissions" ON commission_transactions;
CREATE POLICY "Users can view own commissions" ON commission_transactions
    FOR SELECT USING (auth.uid() = referrer_id);

DROP POLICY IF EXISTS "Admins can manage all commissions" ON commission_transactions;
CREATE POLICY "Admins can manage all commissions" ON commission_transactions
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'super_admin'
        )
    );

-- ============================================
-- 5. FRAUD LOGS TABLE
-- ============================================

CREATE TABLE fraud_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL CHECK (event_type IN (
        'self_referral',
        'duplicate_device',
        'rate_limit_exceeded',
        'duplicate_card',
        'suspicious_order',
        'manual_flag',
        'bonus_abuse'
    )),
    severity TEXT DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    details JSONB DEFAULT '{}',
    ip_address INET,
    device_fingerprint TEXT,
    is_resolved BOOLEAN DEFAULT false,
    resolved_by UUID REFERENCES profiles(id),
    resolved_at TIMESTAMPTZ,
    resolution_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_fraud_logs_user ON fraud_logs(user_id);
CREATE INDEX idx_fraud_logs_type ON fraud_logs(event_type);
CREATE INDEX idx_fraud_logs_severity ON fraud_logs(severity);
CREATE INDEX idx_fraud_logs_unresolved ON fraud_logs(is_resolved) WHERE is_resolved = false;

ALTER TABLE fraud_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage fraud logs" ON fraud_logs;
CREATE POLICY "Admins can manage fraud logs" ON fraud_logs
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'super_admin'
        )
    );

-- ============================================
-- 6. REFERRAL SETTINGS (YANGILASH)
-- ============================================

DROP TABLE IF EXISTS referral_settings CASCADE;

CREATE TABLE referral_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    registration_bonus DECIMAL(12,2) DEFAULT 10000.00,
    min_activation_order DECIMAL(12,2) DEFAULT 300000.00,
    commission_duration_months INTEGER DEFAULT 6,
    max_referrals_per_day INTEGER DEFAULT 5,
    min_balance_to_use DECIMAL(12,2) DEFAULT 100000.00,
    max_discount_percent DECIMAL(5,2) DEFAULT 30.00,
    cookie_duration_days INTEGER DEFAULT 30,
    is_active BOOLEAN DEFAULT true,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    updated_by UUID REFERENCES profiles(id)
);

-- Default sozlamalar
INSERT INTO referral_settings (
    registration_bonus, min_activation_order, commission_duration_months,
    max_referrals_per_day, min_balance_to_use, max_discount_percent,
    cookie_duration_days
) VALUES (10000, 300000, 6, 5, 100000, 30, 30)
ON CONFLICT DO NOTHING;

ALTER TABLE referral_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view referral settings" ON referral_settings;
CREATE POLICY "Anyone can view referral settings" ON referral_settings
    FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins can manage referral settings" ON referral_settings;
CREATE POLICY "Admins can manage referral settings" ON referral_settings
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND profiles.role = 'super_admin'
        )
    );

-- ============================================
-- 7. HELPER FUNCTIONS
-- ============================================

-- Generate unique referral code (8 chars alphanumeric)
CREATE OR REPLACE FUNCTION generate_referral_code()
RETURNS TEXT AS $$
DECLARE
    code TEXT;
    exists_count INTEGER;
BEGIN
    LOOP
        code := upper(substr(md5(random()::text || now()::text), 1, 8));
        SELECT COUNT(*) INTO exists_count FROM referrals WHERE referral_code = code;
        IF exists_count = 0 THEN
            RETURN code;
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Get or create referral code for a user
CREATE OR REPLACE FUNCTION get_or_create_referral_code(p_user_id UUID)
RETURNS TEXT AS $$
DECLARE
    existing_code TEXT;
    new_code TEXT;
BEGIN
    -- Mavjud kodni tekshirish
    SELECT referral_code INTO existing_code
    FROM referrals
    WHERE referrer_id = p_user_id
    AND referred_user_id IS NULL
    AND status = 'pending'
    LIMIT 1;

    IF existing_code IS NOT NULL THEN
        RETURN existing_code;
    END IF;

    -- Yangi kod yaratish
    new_code := generate_referral_code();

    INSERT INTO referrals (referrer_id, referral_code, status)
    VALUES (p_user_id, new_code, 'pending');

    -- Ensure affiliate balance record exists
    INSERT INTO affiliate_balances (user_id)
    VALUES (p_user_id)
    ON CONFLICT (user_id) DO NOTHING;

    RETURN new_code;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 8. ANTI-FRAUD: Rate Limit Check
-- ============================================

-- 24 soat ichida nechta referal aktivlashtirilganini tekshirish
CREATE OR REPLACE FUNCTION check_referral_rate_limit(p_referrer_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    ref_count INTEGER;
    max_per_day INTEGER;
BEGIN
    SELECT max_referrals_per_day INTO max_per_day
    FROM referral_settings WHERE is_active = true LIMIT 1;

    IF max_per_day IS NULL THEN max_per_day := 5; END IF;

    SELECT COUNT(*) INTO ref_count
    FROM referrals
    WHERE referrer_id = p_referrer_id
    AND referred_user_id IS NOT NULL
    AND created_at > NOW() - INTERVAL '24 hours';

    IF ref_count >= max_per_day THEN
        -- Log fraud event
        INSERT INTO fraud_logs (user_id, event_type, severity, details)
        VALUES (p_referrer_id, 'rate_limit_exceeded', 'high', jsonb_build_object(
            'count_24h', ref_count,
            'limit', max_per_day
        ));
        RETURN false;
    END IF;

    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 9. ANTI-FRAUD: Self-Referral Check
-- ============================================

CREATE OR REPLACE FUNCTION check_self_referral(
    p_referrer_id UUID,
    p_new_user_id UUID,
    p_device_fp TEXT,
    p_ip INET
)
RETURNS BOOLEAN AS $$
DECLARE
    is_suspicious BOOLEAN := false;
BEGIN
    -- Same user check
    IF p_referrer_id = p_new_user_id THEN
        is_suspicious := true;
    END IF;

    -- Same device fingerprint check
    IF p_device_fp IS NOT NULL AND EXISTS (
        SELECT 1 FROM referrals
        WHERE referrer_id = p_referrer_id
        AND device_fingerprint = p_device_fp
    ) THEN
        is_suspicious := true;
    END IF;

    IF is_suspicious THEN
        INSERT INTO fraud_logs (user_id, event_type, severity, details, ip_address, device_fingerprint)
        VALUES (p_new_user_id, 'self_referral', 'critical', jsonb_build_object(
            'referrer_id', p_referrer_id,
            'device_match', p_device_fp IS NOT NULL
        ), p_ip, p_device_fp);

        RETURN false;
    END IF;

    RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 10. REGISTER REFERRAL (Master function)
-- ============================================

CREATE OR REPLACE FUNCTION register_affiliate_referral(
    p_referral_code TEXT,
    p_new_user_id UUID,
    p_device_fp TEXT DEFAULT NULL,
    p_ip TEXT DEFAULT NULL,
    p_user_agent TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
    ref_record RECORD;
    settings_record RECORD;
    rate_ok BOOLEAN;
    fraud_ok BOOLEAN;
    result JSONB;
BEGIN
    -- 1. Find the referral code
    SELECT * INTO ref_record
    FROM referrals
    WHERE referral_code = p_referral_code
    AND referred_user_id IS NULL
    AND status = 'pending'
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Invalid referral code');
    END IF;

    -- 2. Self-referral check
    fraud_ok := check_self_referral(
        ref_record.referrer_id,
        p_new_user_id,
        p_device_fp,
        p_ip::INET
    );
    IF NOT fraud_ok THEN
        RETURN jsonb_build_object('success', false, 'error', 'Self-referral detected');
    END IF;

    -- 3. Rate limit check
    rate_ok := check_referral_rate_limit(ref_record.referrer_id);
    IF NOT rate_ok THEN
        -- Still register but flag
        UPDATE referrals SET status = 'flagged' WHERE id = ref_record.id;
        RETURN jsonb_build_object('success', false, 'error', 'Rate limit exceeded');
    END IF;

    -- 4. Get settings
    SELECT * INTO settings_record FROM referral_settings WHERE is_active = true LIMIT 1;

    -- 5. Update referral entry
    UPDATE referrals SET
        referred_user_id = p_new_user_id,
        status = 'registered',
        device_fingerprint = p_device_fp,
        ip_address = p_ip::INET,
        user_agent = p_user_agent,
        registration_bonus = COALESCE(settings_record.registration_bonus, 10000),
        commission_expires_at = NOW() + (COALESCE(settings_record.commission_duration_months, 6) || ' months')::INTERVAL
    WHERE id = ref_record.id;

    -- 6. Create/update affiliate balance for referrer (pending bonus)
    INSERT INTO affiliate_balances (user_id, pending_bonus)
    VALUES (ref_record.referrer_id, COALESCE(settings_record.registration_bonus, 10000))
    ON CONFLICT (user_id) DO UPDATE SET
        pending_bonus = affiliate_balances.pending_bonus + COALESCE(settings_record.registration_bonus, 10000),
        updated_at = NOW();

    -- 7. Ensure referred user has balance record
    INSERT INTO affiliate_balances (user_id)
    VALUES (p_new_user_id)
    ON CONFLICT (user_id) DO NOTHING;

    RETURN jsonb_build_object(
        'success', true,
        'referrer_id', ref_record.referrer_id,
        'bonus_amount', COALESCE(settings_record.registration_bonus, 10000)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 11. TRIGGER: Commission on Order Delivered
-- ============================================

CREATE OR REPLACE FUNCTION calculate_commission_on_delivery()
RETURNS TRIGGER AS $$
DECLARE
    ref_record RECORD;
    settings_record RECORD;
    item_record RECORD;
    rate_record RECORD;
    total_commission DECIMAL(12,2) := 0;
    item_commission DECIMAL(12,2);
    is_first BOOLEAN;
    order_count INTEGER;
    applicable_rate DECIMAL(5,4);
    product_cat TEXT;
BEGIN
    -- Only trigger on status change to 'delivered'
    IF NEW.status != 'delivered' OR OLD.status = 'delivered' THEN
        RETURN NEW;
    END IF;

    -- Find referral for this order's user
    SELECT r.* INTO ref_record
    FROM referrals r
    WHERE r.referred_user_id = NEW.user_id
    AND r.status IN ('registered', 'phone_verified', 'active')
    AND (r.commission_expires_at IS NULL OR r.commission_expires_at > NOW());

    IF NOT FOUND THEN
        RETURN NEW;
    END IF;

    -- Get settings
    SELECT * INTO settings_record FROM referral_settings WHERE is_active = true LIMIT 1;

    -- Check if this is the first completed order
    SELECT COUNT(*) INTO order_count
    FROM orders
    WHERE user_id = NEW.user_id
    AND status = 'delivered'
    AND id != NEW.id;

    is_first := (order_count = 0);

    -- ===============================
    -- BONUS ACTIVATION on first order
    -- ===============================
    IF is_first AND NEW.total_amount >= COALESCE(settings_record.min_activation_order, 300000) THEN
        -- Move pending → active bonus for the REFERRER
        UPDATE affiliate_balances SET
            active_bonus = active_bonus + ref_record.registration_bonus,
            pending_bonus = GREATEST(pending_bonus - ref_record.registration_bonus, 0),
            total_earned = total_earned + ref_record.registration_bonus,
            updated_at = NOW()
        WHERE user_id = ref_record.referrer_id;

        -- Mark referral as active
        UPDATE referrals SET
            status = 'active',
            bonus_activated = true,
            first_order_id = NEW.id,
            completed_at = NOW()
        WHERE id = ref_record.id;
    END IF;

    -- ===============================
    -- COMMISSION CALCULATION per item
    -- ===============================
    FOR item_record IN
        SELECT oi.*, p.category
        FROM order_items oi
        JOIN products p ON p.id = oi.product_id
        WHERE oi.order_id = NEW.id
    LOOP
        -- Determine category
        product_cat := LOWER(COALESCE(item_record.category, 'default'));

        -- Get commission rate for this category
        SELECT * INTO rate_record
        FROM commission_rates
        WHERE category = product_cat AND is_active = true;

        IF NOT FOUND THEN
            SELECT * INTO rate_record
            FROM commission_rates
            WHERE category = 'default' AND is_active = true;
        END IF;

        IF NOT FOUND THEN
            -- No rate found, skip
            CONTINUE;
        END IF;

        -- Use first_order or recurring rate
        IF is_first THEN
            applicable_rate := rate_record.first_order_rate;
        ELSE
            applicable_rate := rate_record.recurring_rate;
        END IF;

        -- Calculate commission
        item_commission := (item_record.price * item_record.quantity) * applicable_rate;

        -- Insert commission transaction
        INSERT INTO commission_transactions (
            referral_id, order_id, referrer_id, referred_user_id,
            order_amount, product_category, commission_rate,
            commission_amount, is_first_order, status, completed_at
        ) VALUES (
            ref_record.id, NEW.id, ref_record.referrer_id, NEW.user_id,
            item_record.price * item_record.quantity, product_cat,
            applicable_rate, item_commission, is_first, 'completed', NOW()
        );

        total_commission := total_commission + item_commission;
    END LOOP;

    -- Update referrer's commission balance
    IF total_commission > 0 THEN
        UPDATE affiliate_balances SET
            commission_balance = commission_balance + total_commission,
            total_earned = total_earned + total_commission,
            updated_at = NOW()
        WHERE user_id = ref_record.referrer_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger
DROP TRIGGER IF EXISTS trigger_affiliate_commission ON orders;
CREATE TRIGGER trigger_affiliate_commission
    AFTER UPDATE ON orders
    FOR EACH ROW
    WHEN (OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION calculate_commission_on_delivery();

-- ============================================
-- 12. TRIGGER: Reverse Commission on Cancel/Refund
-- ============================================

CREATE OR REPLACE FUNCTION reverse_commission_on_cancel()
RETURNS TRIGGER AS $$
DECLARE
    tx_record RECORD;
    total_reversed DECIMAL(12,2) := 0;
BEGIN
    -- Only trigger on status change to 'cancelled'
    IF NEW.status != 'cancelled' OR OLD.status = 'cancelled' THEN
        RETURN NEW;
    END IF;

    -- Find and reverse all commissions for this order
    FOR tx_record IN
        SELECT * FROM commission_transactions
        WHERE order_id = NEW.id
        AND status = 'completed'
    LOOP
        UPDATE commission_transactions SET
            status = 'reversed',
            reversed_at = NOW(),
            reversal_reason = 'Order cancelled'
        WHERE id = tx_record.id;

        total_reversed := total_reversed + tx_record.commission_amount;
    END LOOP;

    -- Subtract from referrer's balance
    IF total_reversed > 0 THEN
        UPDATE affiliate_balances SET
            commission_balance = GREATEST(commission_balance - total_reversed, 0),
            total_earned = GREATEST(total_earned - total_reversed, 0),
            updated_at = NOW()
        WHERE user_id = (
            SELECT referrer_id FROM commission_transactions
            WHERE order_id = NEW.id LIMIT 1
        );
    END IF;

    -- If first order was cancelled, revert bonus activation
    IF EXISTS (
        SELECT 1 FROM referrals
        WHERE first_order_id = NEW.id
        AND bonus_activated = true
    ) THEN
        UPDATE referrals SET
            bonus_activated = false,
            status = 'registered',
            first_order_id = NULL,
            completed_at = NULL
        WHERE first_order_id = NEW.id;

        -- Move active → pending bonus
        UPDATE affiliate_balances SET
            pending_bonus = pending_bonus + 10000,
            active_bonus = GREATEST(active_bonus - 10000, 0),
            total_earned = GREATEST(total_earned - 10000, 0),
            updated_at = NOW()
        WHERE user_id = (
            SELECT referrer_id FROM referrals WHERE first_order_id = NEW.id LIMIT 1
        );
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger
DROP TRIGGER IF EXISTS trigger_affiliate_reversal ON orders;
CREATE TRIGGER trigger_affiliate_reversal
    AFTER UPDATE ON orders
    FOR EACH ROW
    WHEN (OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION reverse_commission_on_cancel();

-- ============================================
-- 13. FUNCTION: Apply Balance to Order (chegirma)
-- ============================================

CREATE OR REPLACE FUNCTION apply_affiliate_balance_to_order(
    p_user_id UUID,
    p_order_amount DECIMAL,
    p_bonus_amount DECIMAL DEFAULT 0,
    p_commission_amount DECIMAL DEFAULT 0
)
RETURNS JSONB AS $$
DECLARE
    bal RECORD;
    settings_record RECORD;
    total_discount DECIMAL;
    max_discount DECIMAL;
BEGIN
    SELECT * INTO settings_record FROM referral_settings WHERE is_active = true LIMIT 1;
    SELECT * INTO bal FROM affiliate_balances WHERE user_id = p_user_id;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'No balance found');
    END IF;

    total_discount := p_bonus_amount + p_commission_amount;

    -- Min 100K check
    IF total_discount < COALESCE(settings_record.min_balance_to_use, 100000) THEN
        RETURN jsonb_build_object('success', false, 'error', 'Minimum 100,000 so''m kerak');
    END IF;

    -- Max 30% check
    max_discount := p_order_amount * (COALESCE(settings_record.max_discount_percent, 30) / 100);
    IF total_discount > max_discount THEN
        RETURN jsonb_build_object('success', false, 'error',
            format('Maksimal chegirma: %s so''m (30%%)', max_discount::TEXT));
    END IF;

    -- Balance sufficiency check
    IF p_bonus_amount > bal.active_bonus THEN
        RETURN jsonb_build_object('success', false, 'error', 'Bonus balansi yetarli emas');
    END IF;

    IF p_commission_amount > bal.commission_balance THEN
        RETURN jsonb_build_object('success', false, 'error', 'Komissiya balansi yetarli emas');
    END IF;

    -- Deduct
    UPDATE affiliate_balances SET
        active_bonus = active_bonus - p_bonus_amount,
        commission_balance = commission_balance - p_commission_amount,
        total_spent = total_spent + total_discount,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'bonus_used', p_bonus_amount,
        'commission_used', p_commission_amount,
        'total_discount', total_discount
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 14. FUNCTION: Get Affiliate Dashboard Stats
-- ============================================

CREATE OR REPLACE FUNCTION get_affiliate_dashboard(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
    bal RECORD;
    ref_stats JSONB;
    recent_commissions JSONB;
BEGIN
    -- Get balance
    SELECT * INTO bal FROM affiliate_balances WHERE user_id = p_user_id;

    IF NOT FOUND THEN
        INSERT INTO affiliate_balances (user_id) VALUES (p_user_id);
        SELECT * INTO bal FROM affiliate_balances WHERE user_id = p_user_id;
    END IF;

    -- Get referral stats
    SELECT jsonb_build_object(
        'total_invited', COUNT(*) FILTER (WHERE referred_user_id IS NOT NULL),
        'pending', COUNT(*) FILTER (WHERE status = 'registered'),
        'phone_verified', COUNT(*) FILTER (WHERE status = 'phone_verified'),
        'active', COUNT(*) FILTER (WHERE status = 'active'),
        'flagged', COUNT(*) FILTER (WHERE status = 'flagged')
    ) INTO ref_stats
    FROM referrals
    WHERE referrer_id = p_user_id;

    -- Recent commissions (last 20)
    SELECT COALESCE(jsonb_agg(row_to_json(ct)), '[]'::jsonb) INTO recent_commissions
    FROM (
        SELECT
            ct.id,
            ct.order_amount,
            ct.commission_rate,
            ct.commission_amount,
            ct.product_category,
            ct.is_first_order,
            ct.status,
            ct.created_at,
            p.full_name as referred_user_name
        FROM commission_transactions ct
        LEFT JOIN profiles p ON p.id = ct.referred_user_id
        WHERE ct.referrer_id = p_user_id
        ORDER BY ct.created_at DESC
        LIMIT 20
    ) ct;

    RETURN jsonb_build_object(
        'balance', jsonb_build_object(
            'pending_bonus', bal.pending_bonus,
            'active_bonus', bal.active_bonus,
            'commission_balance', bal.commission_balance,
            'total_earned', bal.total_earned,
            'total_spent', bal.total_spent,
            'available', bal.active_bonus + bal.commission_balance
        ),
        'referrals', ref_stats,
        'recent_commissions', recent_commissions
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- 15. Remove old balance columns from profiles
-- ============================================
-- (Eski tizim uchun qo'shilgan ustunlar endi affiliate_balances da)
-- Bu opsiyonal — agar mavjud bo'lsa o'chirish
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'profiles' AND column_name = 'balance'
    ) THEN
        ALTER TABLE profiles DROP COLUMN IF EXISTS balance;
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'profiles' AND column_name = 'total_earned'
    ) THEN
        ALTER TABLE profiles DROP COLUMN IF EXISTS total_earned;
    END IF;
END $$;

-- ============================================
-- MIGRATION COMPLETE ✅
-- ============================================
