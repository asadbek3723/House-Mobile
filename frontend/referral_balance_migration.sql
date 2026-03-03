-- ============================================
-- REFERRAL SYSTEM ENHANCEMENT MIGRATION
-- ============================================

-- 1. Add balance columns to profiles
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'profiles' AND column_name = 'balance'
    ) THEN
        ALTER TABLE profiles ADD COLUMN balance DECIMAL(12, 2) DEFAULT 0;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'profiles' AND column_name = 'total_earned'
    ) THEN
        ALTER TABLE profiles ADD COLUMN total_earned DECIMAL(12, 2) DEFAULT 0;
    END IF;
END $$;

-- 2. Update complete_referral_on_order function to handle actual payouts
CREATE OR REPLACE FUNCTION complete_referral_on_order()
RETURNS TRIGGER AS $$
DECLARE
    referral_rec RECORD;
    settings_rec RECORD;
    reward DECIMAL(12,2);
BEGIN
    -- Only process when order is delivered
    IF NEW.status = 'delivered' AND (OLD.status IS NULL OR OLD.status != 'delivered') THEN
        -- Check if user was referred and referral is registered but not completed
        SELECT r.* INTO referral_rec
        FROM referrals r
        WHERE r.referred_user_id = NEW.user_id AND r.status = 'registered';
        
        IF FOUND THEN
            -- Get active reward settings
            SELECT * INTO settings_rec FROM referral_settings WHERE is_active = true LIMIT 1;
            
            -- Default reward if settings missing
            IF NOT FOUND THEN
                reward := 10000; -- Default 10,000 UZS
            ELSIF settings_rec.reward_type = 'fixed' THEN
                reward := settings_rec.reward_value;
            ELSE
                reward := NEW.total_amount * (settings_rec.reward_value / 100);
            END IF;
            
            -- Check minimum purchase amount constraint
            IF settings_rec IS NULL OR NEW.total_amount >= settings_rec.min_purchase_amount THEN
                -- 1. Update referral status to completed
                UPDATE referrals
                SET status = 'completed',
                    reward_amount = reward,
                    first_order_id = NEW.id,
                    completed_at = NOW()
                WHERE id = referral_rec.id;
                
                -- 2. ADD REWARD TO REFERRER'S BALANCE
                UPDATE profiles
                SET balance = balance + reward,
                    total_earned = total_earned + reward,
                    updated_at = NOW()
                WHERE id = referral_rec.referrer_id;
                
                -- Optional: Could add a transaction record here if a transactions table existed
            END IF;
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Ensure trigger is active on orders table
DROP TRIGGER IF EXISTS trigger_complete_referral_on_order ON orders;
CREATE TRIGGER trigger_complete_referral_on_order
    AFTER UPDATE ON orders
    FOR EACH ROW
    WHEN (OLD.status IS DISTINCT FROM NEW.status)
    EXECUTE FUNCTION complete_referral_on_order();
