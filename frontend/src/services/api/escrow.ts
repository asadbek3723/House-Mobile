import { supabase } from "@/lib/supabase";
import { logger } from "@/lib/logger";

export interface EscrowAccount {
    id: string;
    order_id: string;
    total_amount: number;
    commission_amount: number;
    seller_net_amount: number;
    status: 'HELD' | 'RELEASED' | 'REFUNDED' | 'DISPUTED';
    auto_release_at?: string;
    created_at: string;
}

export interface SellerWallet {
    user_id: string;
    balance: number;
    pending_balance: number;
    total_earned: number;
    currency: string;
}

export interface Dispute {
    id: string;
    order_id: string;
    reason: string;
    evidence_urls: string[];
    status: 'OPEN' | 'RESOLVED_REFUNDED' | 'RESOLVED_RELEASED' | 'REJECTED';
    created_at: string;
}

export const escrowService = {
    /**
     * Get seller wallet balance
     */
    getSellerWallet: async (): Promise<SellerWallet | null> => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return null;

        const { data, error } = await supabase
            .from('seller_wallets')
            .select('*')
            .eq('user_id', user.id)
            .maybeSingle();

        if (error) {
            console.error("Error fetching seller wallet:", error);
            return null;
        }

        return data;
    },

    /**
     * Confirm order quality and release funds to seller (Buyer action)
     */
    confirmReceipt: async (orderId: string): Promise<{ success: boolean; error?: string }> => {
        try {
            const { error } = await supabase.rpc('fn_release_funds', {
                p_order_id: orderId
            });

            if (error) throw error;
            return { success: true };
        } catch (err: any) {
            return { success: false, error: err.message };
        }
    },

    /**
     * Open a dispute for an order (Buyer action)
     */
    openDispute: async (params: {
        orderId: string;
        reason: string;
        evidenceUrls: string[];
    }): Promise<{ success: boolean; error?: string }> => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Avtorizatsiya zarur");

            // 1. Create dispute record
            const { error: disputeError } = await supabase
                .from('disputes')
                .insert([{
                    order_id: params.orderId,
                    buyer_id: user.id,
                    reason: params.reason,
                    evidence_urls: params.evidenceUrls,
                    status: 'OPEN'
                }]);

            if (disputeError) throw disputeError;

            // 2. Update order status to DISPUTE (Trigger will handle escrow status)
            const { error: orderError } = await supabase
                .from('orders')
                .update({ status: 'DISPUTE', updated_at: new Date().toISOString() })
                .eq('id', params.orderId);

            if (orderError) throw orderError;

            return { success: true };
        } catch (err: any) {
            return { success: false, error: err.message };
        }
    },

    /**
     * Get escrow details for a specific order
     */
    getEscrowDetails: async (orderId: string): Promise<EscrowAccount | null> => {
        const { data, error } = await supabase
            .from('escrow_accounts')
            .select('*')
            .eq('order_id', orderId)
            .maybeSingle();

        if (error) return null;
        return data;
    },

    /**
     * Get all transactions for the current user
     */
    getTransactions: async (): Promise<any[]> => {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return [];

        const { data, error } = await supabase
            .from('transactions')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

        if (error) return [];
        return data;
    },

    /**
     * Admin: Resolve a dispute by releasing funds to seller or refunding to buyer
     */
    resolveDispute: async (params: {
        orderId: string;
        resolution: 'RELEASE' | 'REFUND';
        adminNotes: string;
    }): Promise<{ success: boolean; error?: string }> => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error("Avtorizatsiya zarur");

            if (params.resolution === 'RELEASE') {
                // Call the release function
                await supabase.rpc('fn_release_funds', { p_order_id: params.orderId });

                await supabase
                    .from('disputes')
                    .update({
                        status: 'RESOLVED_RELEASED',
                        admin_notes: params.adminNotes,
                        resolved_by: user.id,
                        resolved_at: new Date().toISOString()
                    })
                    .eq('order_id', params.orderId);
            } else {
                // Handle refund logic
                await supabase
                    .from('escrow_accounts')
                    .update({ status: 'REFUNDED' })
                    .eq('order_id', params.orderId);

                await supabase
                    .from('orders')
                    .update({ status: 'REFUNDED' })
                    .eq('id', params.orderId);

                await supabase
                    .from('disputes')
                    .update({
                        status: 'RESOLVED_REFUNDED',
                        admin_notes: params.adminNotes,
                        resolved_by: user.id,
                        resolved_at: new Date().toISOString()
                    })
                    .eq('order_id', params.orderId);

                // Payout to Buyer Wallet or original method (mocked for MVP)
                logger.log("Initiating refund for order:", params.orderId);
            }

            return { success: true };
        } catch (err: any) {
            return { success: false, error: err.message };
        }
    }
};
