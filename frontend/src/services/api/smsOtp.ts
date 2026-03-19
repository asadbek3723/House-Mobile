/**
 * SMS OTP Service — DevSMS.uz integratsiyasi
 * O'zbekiston uchun SMS orqali bir martalik kod yuborish va tekshirish
 *
 * Qo'llab-quvvatlash:
 * - DevSMS.uz (asosiy)
 * - Eskiz.uz (zaxira)
 * - Supabase Phone Auth (OAuth provider)
 */

import { supabase } from '@/lib/supabase';
import { logger } from '@/lib/logger';

// OTP konfiguratsiyasi
const OTP_LENGTH = 6;
const MAX_ATTEMPTS = 5; // Maksimal urinish soni

export interface SendOtpResult {
    success: boolean;
    error?: string;
    retryAfter?: number; // Qayta yuborish uchun kutish (soniya)
}

export interface VerifyOtpResult {
    success: boolean;
    userId?: string;
    isNewUser?: boolean;
    error?: string;
}

/**
 * Telefon raqamini normallashtirish
 * +998901234567 → 998901234567
 */
export function normalizePhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    // Uzbekistan prefix
    if (digits.startsWith('998')) return digits;
    if (digits.startsWith('0')) return '998' + digits.slice(1);
    if (digits.length === 9) return '998' + digits;
    return digits;
}

/**
 * Telefon raqam formati tekshiruvi
 */
export function isValidPhone(phone: string): boolean {
    const normalized = normalizePhone(phone);
    // O'zbekiston: 998 + 9 raqam = 12 ta raqam
    return /^998[0-9]{9}$/.test(normalized);
}

/**
 * OTP YUBORISH
 * Asosiy funksiya — foydalanuvchi telefon raqamini kiritganda chaqiriladi
 */
export const smsOtpService = {
    /**
     * OTP kodi yuborish (Edge Function orqali)
     */
    async sendOtp(rawPhone: string): Promise<SendOtpResult> {
        const phone = normalizePhone(rawPhone);

        if (!isValidPhone(rawPhone)) {
            return { success: false, error: "Noto'g'ri telefon raqam formati. +998XXXXXXXXX shaklida kiriting." };
        }

        try {
            const { data, error } = await supabase.functions.invoke('send-sms', {
                body: { phone }
            });

            if (error) {
                logger.error('Edge function xatosi:', error);

                let errMsg = 'Xatolik yuz berdi';
                try {
                    const errBody = JSON.parse(error.message);
                    if (errBody.error) errMsg = errBody.error;
                } catch (e) {
                    if (error.message) errMsg = error.message;
                }

                if (errMsg.includes('Kutish kerak') || errMsg.includes('soniya kuting')) {
                    return { success: false, error: errMsg, retryAfter: 60 };
                }

                return { success: false, error: errMsg };
            }

            if (!data?.success) {
                return { success: false, error: data?.error || 'Sms yuborib bo\'lmadi' };
            }

            logger.log('OTP muvaffaqiyatli yuborildi:', phone);
            return { success: true };
        } catch (e: any) {
            logger.error('Kutilmagan xato:', e);
            return { success: false, error: 'Tarmoq xatosi' };
        }
    },

    /**
     * OTP kodi tasdiqlash va foydalanuvchi kirish/ro'yxatdan o'tish
     */
    async verifyOtp(rawPhone: string, otp: string): Promise<VerifyOtpResult> {
        const phone = normalizePhone(rawPhone);

        // DB dan OTP olish
        const { data: record, error: fetchError } = await supabase
            .from('sms_otps')
            .select('otp_hash, expires_at, attempts')
            .eq('phone', phone)
            .maybeSingle();

        if (fetchError || !record) {
            return { success: false, error: 'Kod topilmadi. Iltimos yangi kod so\'rang.' };
        }

        // Muddati tekshirish
        if (new Date(record.expires_at) < new Date()) {
            return { success: false, error: 'Kod muddati tugagan. Yangi kod so\'rang.' };
        }

        // Urinishlar soni tekshirish
        if (record.attempts >= MAX_ATTEMPTS) {
            return { success: false, error: 'Juda ko\'p noto\'g\'ri urinish. Yangi kod so\'rang.' };
        }

        // Kod tekshirish
        if (record.otp_hash !== otp) {
            // Urinishlar sonini oshirish
            await supabase
                .from('sms_otps')
                .update({ attempts: record.attempts + 1 })
                .eq('phone', phone);

            const remaining = MAX_ATTEMPTS - record.attempts - 1;
            return {
                success: false,
                error: `Noto'g'ri kod. ${remaining > 0 ? `${remaining} ta urinish qoldi.` : 'Yangi kod so\'rang.'}`,
            };
        }

        // ✅ Kod to'g'ri — foydalanuvchi kirish/ro'yxatdan o'tish
        try {
            // Supabase Phone Auth orqali
            const formattedPhone = `+${phone}`;

            // Avval mavjud foydalanuvchini telefondan qidirish
            const { data } = await supabase
                .from('profiles')
                .select('id, full_name')
                .eq('phone', formattedPhone)
                .maybeSingle();

            const profile = data as { id: string, full_name?: string } | null;

            let userId: string;
            let isNewUser = false;

            if (profile) {
                // Mavjud foydalanuvchi — magic link yoki custom token bilan kirish
                userId = profile.id;
                logger.log('Mavjud foydalanuvchi kirdi (SMS):', phone);
            } else {
                // Yangi foydalanuvchi — Supabase orqali yaratish
                const { data: authData, error: signUpError } = await supabase.auth.signInWithOtp({
                    phone: formattedPhone,
                });

                if (signUpError) {
                    logger.error('Supabase phone auth xato:', signUpError);
                    return { success: false, error: 'Tizimga kirishda xatolik.' };
                }

                userId = authData?.user?.id || '';
                isNewUser = true;
                logger.log('Yangi foydalanuvchi yaratildi (SMS):', phone);
            }

            // OTP yozuvini o'chirish (bir martalik)
            await supabase.from('sms_otps').delete().eq('phone', phone);

            return { success: true, userId, isNewUser };
        } catch (error) {
            logger.error('OTP tasdiqlashda xato:', error);
            return { success: false, error: 'Kirish jarayonida xatolik.' };
        }
    },

    /**
     * OTP generatsiya uzunligi
     */
    OTP_LENGTH,
};
