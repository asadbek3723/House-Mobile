import { serve } from "https://deno.land/std@0.177.0/http/server.ts"

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders })
    }

    try {
        const { orderId, amount, method } = await req.json()
        if (!orderId || !amount || !method) throw new Error('Missing parameters')

        const type = method.type || method
        let paymentUrl = ''
        let transactionId = `${type}_${Date.now()}`

        if (type === 'payme') {
            const merchantId = Deno.env.get('PAYME_MERCHANT_ID') || '64ed9f7833e7208d1f054790'
            const tiyins = amount * 100
            const params = `m=${merchantId};ac.order_id=${orderId};a=${tiyins}`
            // Note: In Deno, btoa is available globally
            const base64Params = btoa(params)
            paymentUrl = `https://checkout.paycom.uz/${base64Params}`
        } else if (type === 'click') {
            const merchantId = Deno.env.get('CLICK_MERCHANT_ID') || '22543'
            const serviceId = Deno.env.get('CLICK_SERVICE_ID') || '29604'
            paymentUrl = `https://my.click.uz/services/pay?service_id=${serviceId}&merchant_id=${merchantId}&amount=${amount}&transaction_param=${orderId}`
        } else if (type === 'uzum') {
            const merchantId = Deno.env.get('UZUM_MERCHANT_ID') || ''
            if (!merchantId) {
                // Fallback to click if no uzum config
                return new Response(JSON.stringify({
                    success: true,
                    transactionId,
                    paymentUrl: `https://my.click.uz/services/pay?service_id=${Deno.env.get('CLICK_SERVICE_ID') || '29604'}&merchant_id=${Deno.env.get('CLICK_MERCHANT_ID') || '22543'}&amount=${amount}&transaction_param=${orderId}`
                }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 200,
                })
            }
            paymentUrl = `https://www.uzumbank.uz/pay?merchant_id=${merchantId}&amount=${amount}&order_id=${orderId}`
        } else if (type === 'cash') {
            // Cash needs no payment URL
        } else {
            throw new Error('Unsupported payment method: ' + type)
        }

        return new Response(JSON.stringify({
            success: true,
            transactionId,
            paymentUrl
        }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 200,
        })
    } catch (error: any) {
        return new Response(JSON.stringify({ success: false, error: error.message }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 400,
        })
    }
})
