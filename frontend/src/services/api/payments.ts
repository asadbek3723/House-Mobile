import { supabase } from '@/lib/supabase';
import { logger } from '@/lib/logger';

export type PaymentMethodType = 'payme' | 'click' | 'uzum' | 'cash';

export interface PaymentMethod {
  type: PaymentMethodType;
  cardNumber?: string;
  cardHolder?: string;
}

export interface PaymentRequest {
  orderId: string;
  amount: number;
  method: PaymentMethod;
  currency?: string;
}

export interface PaymentResponse {
  success: boolean;
  transactionId?: string;
  paymentUrl?: string;
  error?: string;
}

/**
 * Payment service for Uzbekistan payments
 * Supported: Payme, Click, Uzum Bank, Naqd (Cash on Delivery)
 */
export const paymentService = {
  /**
   * Process payment based on method (Via Edge Functions for security)
   */
  async processPayment(request: PaymentRequest): Promise<PaymentResponse> {
    if (request.method.type === 'cash') {
      return {
        success: true,
        transactionId: `cash_${Date.now()}`,
      };
    }

    try {
      const { data, error } = await supabase.functions.invoke('init-payment', {
        body: {
          orderId: request.orderId,
          amount: request.amount,
          method: request.method.type
        }
      });

      if (error) throw error;

      if (!data?.success) {
        throw new Error(data?.error || 'To\'lov tizimida xatolik');
      }

      logger.log(`Initialized ${request.method.type} payment via Edge Function:`, request.orderId);

      return {
        success: true,
        transactionId: data.transactionId,
        paymentUrl: data.paymentUrl,
      };
    } catch (error) {
      logger.error('Edge function payment init failed:', error);
      return {
        success: false,
        error: 'To\'lov tizimida xatolik yuz berdi',
      };
    }
  },

  /**
   * Verify payment status in database
   */
  async verifyPayment(orderId: string): Promise<boolean> {
    try {
      logger.log('Verifying payment for order:', orderId);

      const { data, error } = await supabase
        .from('orders')
        .select('status')
        .eq('id', orderId)
        .single();

      if (error) throw error;

      return ['PAID', 'ESCROW_HOLD', 'DELIVERED', 'CONFIRMED', 'COMPLETED'].includes(data.status);
    } catch (error) {
      logger.error('Payment status check failed:', error);
      return false;
    }
  },

  /**
   * Get payment method display info
   */
  getMethodLabel(type: PaymentMethodType): string {
    const labels: Record<PaymentMethodType, string> = {
      cash: 'Naqd pul',
      click: 'Click',
      payme: 'Payme',
      uzum: 'Uzum Bank',
    };
    return labels[type] || type;
  },
};
