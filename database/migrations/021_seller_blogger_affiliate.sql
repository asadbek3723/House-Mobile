-- Migration: 021_seller_blogger_affiliate.sql
-- Description: Adds tables for Seller & Blogger Affiliate Synergy

-- 1. Create seller_campaigns table
CREATE TABLE IF NOT EXISTS public.seller_campaigns (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    seller_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    commission_type VARCHAR(20) NOT NULL DEFAULT 'percentage' CHECK (commission_type IN ('percentage', 'fixed')),
    commission_value NUMERIC(10, 2) NOT NULL CHECK (commission_value > 0),
    is_active BOOLEAN DEFAULT true,
    budget_limit NUMERIC(10, 2) DEFAULT NULL, -- Optional: limit total payouts
    total_paid NUMERIC(10, 2) DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(seller_id, product_id) -- Only one active campaign per product per seller
);

-- RLS for seller_campaigns
ALTER TABLE public.seller_campaigns ENABLE ROW LEVEL SECURITY;

-- Policies for seller_campaigns
CREATE POLICY "Sellers can manage their own campaigns" 
    ON public.seller_campaigns 
    FOR ALL 
    USING (auth.uid() = seller_id);

CREATE POLICY "Anyone can view active campaigns" 
    ON public.seller_campaigns 
    FOR SELECT 
    USING (is_active = true);

-- Add updated_at trigger for seller_campaigns
CREATE TRIGGER set_seller_campaigns_updated_at
    BEFORE UPDATE ON public.seller_campaigns
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

-- 2. Update order_items to support affiliate tracking
ALTER TABLE public.order_items 
    ADD COLUMN IF NOT EXISTS affiliate_blogger_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS affiliate_campaign_id UUID REFERENCES public.seller_campaigns(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS affiliate_commission_amount NUMERIC(10, 2) DEFAULT 0;

-- Optional: Create index for faster lookup of affiliate sales
CREATE INDEX IF NOT EXISTS idx_order_items_affiliate_blogger_id ON public.order_items(affiliate_blogger_id);

-- End of migration
