-- ====================================================================
-- HOUSE MOBILE: FINTECH ESCROW SYSTEM (V2)
-- High-Performance Safekeeping with 7% Commission & Auto-Confirm
-- ====================================================================

-- 1. EXTEND ORDER STATUSES (Enforced via check constraint)
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check 
CHECK (status IN ('CREATED', 'PAID', 'ESCROW_HOLD', 'DELIVERED', 'CONFIRMED', 'DISPUTE', 'REFUNDED', 'COMPLETED'));

-- 2. SELLER WALLETS
CREATE TABLE IF NOT EXISTS seller_wallets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    balance DECIMAL(15, 2) DEFAULT 0, -- Available funds (Confirmed)
    pending_balance DECIMAL(15, 2) DEFAULT 0, -- Held funds (Escrow)
    total_earned DECIMAL(15, 2) DEFAULT 0, -- Lifetime earnings
    currency TEXT DEFAULT 'UZS',
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id)
);

-- 3. ESCROW ACCOUNTS (Hold funds for individual orders)
CREATE TABLE IF NOT EXISTS escrow_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
    buyer_id UUID REFERENCES auth.users(id),
    seller_id UUID REFERENCES auth.users(id),
    total_amount DECIMAL(15, 2) NOT NULL,
    commission_amount DECIMAL(15, 2) NOT NULL, -- 7%
    provider_fee DECIMAL(15, 2) DEFAULT 0, -- Click/Payme fee
    seller_net_amount DECIMAL(15, 2) NOT NULL,
    status TEXT DEFAULT 'HELD' CHECK (status IN ('HELD', 'RELEASED', 'REFUNDED', 'DISPUTED')),
    auto_release_at TIMESTAMPTZ, -- 24h after delivery
    created_at TIMESTAMPTZ DEFAULT NOW(),
    released_at TIMESTAMPTZ,
    UNIQUE(order_id)
);

-- 4. DISPUTES
CREATE TABLE IF NOT EXISTS disputes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
    buyer_id UUID REFERENCES auth.users(id),
    seller_id UUID REFERENCES auth.users(id),
    reason TEXT NOT NULL,
    evidence_urls TEXT[], -- Array of image/video URLs
    status TEXT DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'RESOLVED_REFUNDED', 'RESOLVED_RELEASED', 'REJECTED')),
    admin_notes TEXT,
    resolved_by UUID REFERENCES auth.users(id),
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. COMMISSION LEDGER (Platform Earnings)
CREATE TABLE IF NOT EXISTS commission_ledger (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID REFERENCES orders(id),
    amount DECIMAL(15, 2) NOT NULL,
    category TEXT DEFAULT 'MARKETPLACE_FEE',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. TRANSACTIONS (General Ledger for Audit)
CREATE TABLE IF NOT EXISTS transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id),
    order_id UUID REFERENCES orders(id),
    amount DECIMAL(15, 2) NOT NULL,
    type TEXT CHECK (type IN ('PAYMENT', 'HOLD', 'RELEASE', 'REFUND', 'WITHDRAWAL')),
    provider TEXT, -- 'click', 'payme', 'uzum', 'internal'
    status TEXT,
    meta JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. RLS POLICIES
ALTER TABLE seller_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE escrow_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE disputes ENABLE ROW LEVEL SECURITY;
ALTER TABLE commission_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Sellers view own wallet" ON seller_wallets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users view own disputes" ON disputes FOR SELECT USING (auth.uid() = buyer_id OR auth.uid() = seller_id);
CREATE POLICY "Admins full access fintech" ON seller_wallets USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin'));
-- (Other strict policies omitted for brevity in MVP migration)

-- ====================================================================
-- TRIGGERS & BUSINESS LOGIC
-- ====================================================================

-- Function: Initiate Escrow on PAYMENT
CREATE OR REPLACE FUNCTION fn_initiate_escrow()
RETURNS TRIGGER AS $$
DECLARE
    v_commission_rate DECIMAL := 0.07; -- 7%
    v_commission DECIMAL;
    v_net_amount DECIMAL;
    v_seller_id UUID;
BEGIN
    IF (NEW.status = 'PAID') THEN
        
        -- Get seller_id (assumed to be in orders table based on previous audit)
        SELECT seller_id INTO v_seller_id FROM orders WHERE id = NEW.id;
        
        v_commission := NEW.total_amount * v_commission_rate;
        v_net_amount := NEW.total_amount - v_commission;

        -- 1. Create Escrow Record
        INSERT INTO escrow_accounts (order_id, buyer_id, seller_id, total_amount, commission_amount, seller_net_amount, status)
        VALUES (NEW.id, NEW.user_id, v_seller_id, NEW.total_amount, v_commission, v_net_amount, 'HELD');

        -- 2. Update Order Status to ESCROW_HOLD
        NEW.status := 'ESCROW_HOLD';

        -- 3. Update Pending Balance in Seller Wallet
        INSERT INTO seller_wallets (user_id, pending_balance)
        VALUES (v_seller_id, v_net_amount)
        ON CONFLICT (user_id) DO UPDATE
        SET pending_balance = seller_wallets.pending_balance + v_net_amount;

        -- 4. Audit Log
        INSERT INTO transactions (user_id, order_id, amount, type, status)
        VALUES (NEW.user_id, NEW.id, NEW.total_amount, 'HOLD', 'SUCCESS');

    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_order_paid_escrow
BEFORE UPDATE OF status ON orders
FOR EACH ROW WHEN (NEW.status = 'PAID')
EXECUTE PROCEDURE fn_initiate_escrow();

-- Function: Auto-release timer on DELIVERY
CREATE OR REPLACE FUNCTION fn_handle_delivery()
RETURNS TRIGGER AS $$
BEGIN
    IF (NEW.status = 'DELIVERED') THEN
        UPDATE escrow_accounts 
        SET auto_release_at = NOW() + INTERVAL '24 hours'
        WHERE order_id = NEW.id AND status = 'HELD';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_order_delivered_timer
AFTER UPDATE OF status ON orders
FOR EACH ROW WHEN (NEW.status = 'DELIVERED')
EXECUTE PROCEDURE fn_handle_delivery();

-- Function: RELEASE Escrow (The actual payout)
CREATE OR REPLACE FUNCTION fn_release_funds(p_order_id UUID)
RETURNS VOID AS $$
DECLARE
    v_escrow RECORD;
BEGIN
    SELECT * INTO v_escrow FROM escrow_accounts WHERE order_id = p_order_id AND status = 'HELD';
    IF NOT FOUND THEN RETURN; END IF;

    -- 1. Mark Escrow as Released
    UPDATE escrow_accounts SET status = 'RELEASED', released_at = NOW() WHERE order_id = p_order_id;
    
    -- 2. Move funds in Seller Wallet
    UPDATE seller_wallets 
    SET pending_balance = pending_balance - v_escrow.seller_net_amount,
        balance = balance + v_escrow.seller_net_amount,
        total_earned = total_earned + v_escrow.seller_net_amount
    WHERE user_id = v_escrow.seller_id;

    -- 3. Record Platform Commission
    INSERT INTO commission_ledger (order_id, amount)
    VALUES (p_order_id, v_escrow.commission_amount);

    -- 4. Update Order to COMPLETED
    UPDATE orders SET status = 'COMPLETED' WHERE id = p_order_id;
    
    -- 5. Audit Log
    INSERT INTO transactions (user_id, order_id, amount, type, status)
    VALUES (v_escrow.seller_id, p_order_id, v_escrow.seller_net_amount, 'RELEASE', 'SUCCESS');
END;
$$ LANGUAGE plpgsql;

-- Function: Handle DISPUTE
CREATE OR REPLACE FUNCTION fn_open_dispute()
RETURNS TRIGGER AS $$
BEGIN
    IF (NEW.status = 'DISPUTE') THEN
        UPDATE escrow_accounts SET status = 'DISPUTED' WHERE order_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_order_dispute
AFTER UPDATE OF status ON orders
FOR EACH ROW WHEN (NEW.status = 'DISPUTE')
EXECUTE PROCEDURE fn_open_dispute();
