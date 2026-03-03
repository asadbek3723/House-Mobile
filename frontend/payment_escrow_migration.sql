-- ====================================================================
-- HOUSE MOBILE: ESCROW PAYMENT SYSTEM MIGRATION
-- Multi-provider safekeeping (Click, Payme, Uzum, Uzum Nasiya, Paynet)
-- ====================================================================

-- 1. SELLER WALLETS
-- Tracks how much the platform owes to each seller/store
CREATE TABLE IF NOT EXISTS seller_wallets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    store_name TEXT,
    balance DECIMAL(15, 2) DEFAULT 0, -- Available for withdrawal
    pending_balance DECIMAL(15, 2) DEFAULT 0, -- In escrow (held)
    total_withdrawn DECIMAL(15, 2) DEFAULT 0,
    currency TEXT DEFAULT 'UZS',
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending_verification')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id)
);

-- 2. ESCROW TRANSACTIONS
-- Tracks funds for each specific order
CREATE TABLE IF NOT EXISTS escrow_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
    seller_id UUID REFERENCES auth.users(id),
    buyer_id UUID REFERENCES auth.users(id),
    amount DECIMAL(15, 2) NOT NULL,
    provider_fee DECIMAL(15, 2) DEFAULT 0, -- Click/Payme fee
    platform_fee DECIMAL(15, 2) DEFAULT 0, -- House Mobile commission
    net_amount DECIMAL(15, 2) NOT NULL, -- Amount the seller gets
    payment_method TEXT NOT NULL,
    payment_provider_id TEXT, -- transaction ID from Click/Payme
    status TEXT DEFAULT 'held' CHECK (status IN ('held', 'released', 'refunded', 'disputed')),
    dispute_reason TEXT,
    auto_release_at TIMESTAMPTZ, -- 24h after delivery
    released_at TIMESTAMPTZ,
    refunded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. SELLER PAYOUTS
-- History of money sent from House Mobile firm account to Seller bank account
CREATE TABLE IF NOT EXISTS seller_payouts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    seller_id UUID REFERENCES auth.users(id),
    amount DECIMAL(15, 2) NOT NULL,
    method TEXT DEFAULT 'bank_transfer',
    bank_details JSONB, -- Card number or MFO/Account
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    processed_at TIMESTAMPTZ,
    transaction_proof_url TEXT, -- Receipt screenshot
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. PAYMENT LOGS
-- Audit trail for payment provider callbacks
CREATE TABLE IF NOT EXISTS payment_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID REFERENCES orders(id),
    provider TEXT NOT NULL,
    event_type TEXT,
    raw_payload JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS POLICIES
ALTER TABLE seller_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE escrow_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE seller_payouts ENABLE ROW LEVEL SECURITY;

-- Sellers can only see their own wallets and payouts
CREATE POLICY "Sellers can view own wallet" ON seller_wallets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Sellers can view own escrow" ON escrow_transactions FOR SELECT USING (auth.uid() = seller_id);
CREATE POLICY "Sellers can view own payouts" ON seller_payouts FOR SELECT USING (auth.uid() = seller_id);

-- Admins can do everything
CREATE POLICY "Admins full access wallets" ON seller_wallets USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin'));
CREATE POLICY "Admins full access escrow" ON escrow_transactions USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin'));
CREATE POLICY "Admins full access payouts" ON seller_payouts USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super_admin'));

-- ====================================================================
-- FUNCTIONS & TRIGGERS
-- ====================================================================

-- Trigger to update seller_wallets updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_seller_wallets_modtime
BEFORE UPDATE ON seller_wallets
FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- Function to initiate escrow when order is paid
CREATE OR REPLACE FUNCTION handle_payment_holding()
RETURNS TRIGGER AS $$
DECLARE
    v_order_amount DECIMAL;
    v_seller_id UUID;
    v_platform_fee_percent DECIMAL := 0.05; -- 5% commission
    v_provider_fee_percent DECIMAL := 0.02; -- 2% provider fee
    v_platform_fee DECIMAL;
    v_provider_fee DECIMAL;
    v_net_amount DECIMAL;
BEGIN
    -- If order status changes to 'paid' (or similar held status)
    IF (TG_OP = 'UPDATE' AND NEW.status = 'paid' AND OLD.status != 'paid') THEN
        
        -- Get order details
        v_order_amount := NEW.total_amount;
        v_seller_id := NEW.seller_id; -- Assuming seller_id is on orders table
        
        -- Calculations
        v_provider_fee := v_order_amount * v_provider_fee_percent;
        v_platform_fee := v_order_amount * v_platform_fee_percent;
        v_net_amount := v_order_amount - v_provider_fee - v_platform_fee;
        
        -- Create escrow record
        INSERT INTO escrow_transactions (
            order_id, seller_id, buyer_id, amount, 
            provider_fee, platform_fee, net_amount, 
            payment_method, status
        ) VALUES (
            NEW.id, v_seller_id, NEW.user_id, v_order_amount,
            v_provider_fee, v_platform_fee, v_net_amount,
            'online', 'held'
        );
        
        -- Update seller pending balance
        INSERT INTO seller_wallets (user_id, pending_balance)
        VALUES (v_seller_id, v_net_amount)
        ON CONFLICT (user_id) DO UPDATE
        SET pending_balance = seller_wallets.pending_balance + v_net_amount;
        
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to release funds to seller wallet
CREATE OR REPLACE FUNCTION release_escrow_funds(p_escrow_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
    v_escrow RECORD;
BEGIN
    SELECT * INTO v_escrow FROM escrow_transactions WHERE id = p_escrow_id AND status = 'held';
    
    IF NOT FOUND THEN RETURN FALSE; END IF;
    
    -- Update escrow status
    UPDATE escrow_transactions SET status = 'released', released_at = NOW() WHERE id = p_escrow_id;
    
    -- Move funds from pending to available in seller wallet
    UPDATE seller_wallets 
    SET pending_balance = pending_balance - v_escrow.net_amount,
        balance = balance + v_escrow.net_amount
    WHERE user_id = v_escrow.seller_id;
    
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- Trigger to set auto_release_at when order is delivered
CREATE OR REPLACE FUNCTION set_auto_release_on_delivery()
RETURNS TRIGGER AS $$
BEGIN
    IF (NEW.status = 'delivered' AND OLD.status != 'delivered') THEN
        UPDATE escrow_transactions 
        SET auto_release_at = NOW() + INTERVAL '24 hours'
        WHERE order_id = NEW.id AND status = 'held';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Monitor Orders for delivery
CREATE TRIGGER trigger_order_delivered_escrow
AFTER UPDATE ON orders
FOR EACH ROW EXECUTE PROCEDURE set_auto_release_on_delivery();
