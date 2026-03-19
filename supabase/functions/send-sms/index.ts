import { serve } from "https://deno.land/std@0.177.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0"

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders })
    }

    try {
        const { phone } = await req.json()
        if (!phone) throw new Error('Phone number is required')

        // Public API doesn't have strict user context, using service role for OTP insertion
        const supabaseUrl = Deno.env.get('SUPABASE_URL')
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

        // We only try to save to DB if these env vars exist (so tests don't immediately crash if incomplete env)
        if (supabaseUrl && supabaseKey) {
            const supabaseClient = createClient(supabaseUrl, supabaseKey)
            const RESEND_COOLDOWN_MS = 60 * 1000
            const MAX_ATTEMPTS = 5

            const { data: existing } = await supabaseClient
                .from('sms_otps')
                .select('created_at, attempts')
                .eq('phone', phone)
                .maybeSingle()

            if (existing) {
                const timeSinceLast = Date.now() - new Date(existing.created_at).getTime()
                if (timeSinceLast < RESEND_COOLDOWN_MS) {
                    throw new Error(`Kod allaqachon yuborilgan. ${Math.ceil((RESEND_COOLDOWN_MS - timeSinceLast) / 1000)} soniya kuting.`)
                }
                if (existing.attempts >= MAX_ATTEMPTS) {
                    throw new Error(`Juda k'op urinish. Kuting.`)
                }
            }

            const otp = Math.floor(100000 + Math.random() * 900000).toString()
            const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString()

            const { error: dbError } = await supabaseClient
                .from('sms_otps')
                .upsert({
                    phone,
                    otp_hash: otp,
                    expires_at: expiresAt,
                    attempts: 0,
                    created_at: new Date().toISOString(),
                }, { onConflict: 'phone' })

            if (dbError) throw new Error('OTP saqlashda xato')

            const apiKey = Deno.env.get('DEVSMS_API_KEY')
            if (!apiKey) {
                console.warn('DEVSMS_API_KEY missing. Returning OTP in console for dev:', otp)
                return new Response(JSON.stringify({ success: true, message: `DEV MODE: OTP IS ${otp}` }), {
                    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                    status: 200,
                })
            }

            const message = `House Mobile: Tasdiqlash kodingiz: ${otp}. Kod 5 daqiqa amal qiladi.`
            const response = await fetch('https://notify.eskiz.uz/api/message/sms/send', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${apiKey}`,
                },
                body: JSON.stringify({
                    mobile_phone: phone,
                    message,
                    from: '4546',
                }),
            })

            if (!response.ok) {
                const errText = await response.text()
                console.error('SMS API Error:', errText)
                throw new Error('Sms Provider Error')
            }

            return new Response(JSON.stringify({ success: true }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 200,
            })
        } else {
            // Fallback for extremely unconfigured local testing
            return new Response(JSON.stringify({ success: true, warning: 'No DB config. Simulated success.' }), {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 200,
            })
        }
    } catch (error: any) {
        return new Response(JSON.stringify({ success: false, error: error.message }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 400,
        })
    }
})
