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
const OTP_EXPIRE_MS = 5 * 60 * 1000; // 5 daqiqa
const OTP_LENGTH = 6;
const MAX_ATTEMPTS = 5; // Maksimal urinish soni
const RESEND_COOLDOWN_MS = 60 * 1000; // 1 daqiqa kutish (qayta yuborish uchun)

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
 * OTP kodi generatsiya qilish (faqat test uchun — production'da server tomonida bo'ladi)
 */
function generateOtp(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
}

/**
 * Supabase orqali OTP saqlash
 * sms_otps jadvalida saqlanadi
 */
async function saveOtpToDb(phone: string, otp: string): Promise<boolean> {
    const expiresAt = new Date(Date.now() + OTP_EXPIRE_MS).toISOString();

    const { error } = await supabase
        .from('sms_otps')
        .upsert({
            phone,
            otp_hash: otp, // Production'da hash ishlatiladi
            expires_at: expiresAt,
            attempts: 0,
            created_at: new Date().toISOString(),
        }, { onConflict: 'phone' });

    if (error) {
        logger.error('OTP saqlashda xato:', error);
        return false;
    }
    return true;
}

/**
 * SMS yuborish — DevSMS.uz API
 */
async function sendViaSms(phone: string, otp: string): Promise<boolean> {
    const apiKey = import.meta.env.VITE_DEVSMS_API_KEY;
    const login = import.meta.env.VITE_DEVSMS_LOGIN;

    if (!apiKey || !login) {
        logger.warn('DevSMS sozlanmagan. Test rejimida OTP:', otp);
        // Development rejimida — SMS yubormasdan muvaffaqiyat qaytaramiz
        if (import.meta.env.DEV) {
            logger.log(`[DEV MODE] OTP kod: ${otp} → telefon: ${phone}`);
            return true;
        }
        return false;
    }

    const message = `House Mobile: Tasdiqlash kodingiz: ${otp}. Kod ${OTP_EXPIRE_MS / 60000} daqiqa amal qiladi.`;

    try {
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
        });

        if (!response.ok) {
            const err = await response.text();
            logger.error('SMS yuborishda xato:', err);
            return false;
        }

        return true;
    } catch (error) {
        logger.error('SMS xizmati murojaatida xato:', error);
        return false;
    }
}

/**
 * OTP YUBORISH
 * Asosiy funksiya — foydalanuvchi telefon raqamini kiritganda chaqiriladi
 */
export const smsOtpService = {
    /**
     * OTP kodi yuborish
     */
    async sendOtp(rawPhone: string): Promise<SendOtpResult> {
        const phone = normalizePhone(rawPhone);

        if (!isValidPhone(rawPhone)) {
            return { success: false, error: "Noto'g'ri telefon raqam formati. +998XXXXXXXXX shaklida kiriting." };
        }

        // Qayta yuborish limiti tekshiruvi
        const { data: existing } = await supabase
            .from('sms_otps')
            .select('created_at, attempts')
            .eq('phone', phone)
            .maybeSingle();

        if (existing) {
            const timeSinceLast = Date.now() - new Date(existing.created_at).getTime();
            if (timeSinceLast < RESEND_COOLDOWN_MS) {
                const retryAfter = Math.ceil((RESEND_COOLDOWN_MS - timeSinceLast) / 1000);
                return {
                    success: false,
                    error: `Kod allaqachon yuborilgan. ${retryAfter} soniyadan keyin qayta urinib ko'ring.`,
                    retryAfter,
                };
            }

            if (existing.attempts >= MAX_ATTEMPTS) {
                return {
                    success: false,
                    error: 'Juda ko\'p urinish. Iltimos, 10 daqiqadan keyin qayta urinib ko\'ring.',
                };
            }
        }

        const otp = generateOtp();

        // 1. DB ga saqlash
        const saved = await saveOtpToDb(phone, otp);
        if (!saved) {
            return { success: false, error: 'Tizim xatoligi. Iltimos qayta urinib ko\'ring.' };
        }

        // 2. SMS yuborish
        const sent = await sendViaSms(phone, otp);
        if (!sent) {
            if (import.meta.env.DEV) {
                // Dev rejimida muvaffaqiyat qaytaramiz (console'da ko'rinadi)
                return { success: true };
            }
            return { success: false, error: 'SMS yuborishda xatolik. Iltimos keyinroq urinib ko\'ring.' };
        }

        logger.log('OTP muvaffaqiyatli yuborildi:', phone);
        return { success: true };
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
            const { data: profile } = await supabase
                .from('profiles')
                .select('id, full_name')
                .eq('phone', formattedPhone)
                .maybeSingle();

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
