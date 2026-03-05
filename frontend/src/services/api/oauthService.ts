/**
 * Google OAuth xizmati
 * Supabase OAuth provider orqali Google bilan kirish
 */

import { supabase } from '@/lib/supabase';
import { logger } from '@/lib/logger';

export const googleAuthService = {
    /**
     * Google OAuth bilan kirish — Supabase OAuth provider
     */
    async signInWithGoogle(): Promise<void> {
        const { error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${window.location.origin}/auth/callback`,
                queryParams: {
                    access_type: 'offline',
                    prompt: 'consent',
                },
            },
        });

        if (error) {
            logger.error('Google OAuth xato:', error);
            throw new Error('Google bilan kirishda xatolik yuz berdi.');
        }
    },

    /**
     * Telegram Login Widget orqali kirish
     * https://core.telegram.org/widgets/login
     */
    async signInWithTelegram(telegramData: {
        id: number;
        first_name: string;
        last_name?: string;
        username?: string;
        photo_url?: string;
        auth_date: number;
        hash: string;
    }): Promise<{ success: boolean; error?: string }> {
        try {
            // Supabase Edge Function yoki house-ai orqali Telegram auth verify
            const aiBaseUrl = import.meta.env.VITE_AI_SERVICE_URL || 'http://localhost:8100';

            const response = await fetch(`${aiBaseUrl}/api/auth/telegram`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(telegramData),
            });

            if (!response.ok) {
                const err = await response.json();
                return { success: false, error: err.detail || 'Telegram bilan kirishda xatolik.' };
            }

            const { token } = await response.json();

            // Supabase custom token bilan kirish
            const { error: signInError } = await supabase.auth.signInWithPassword({
                email: `telegram_${telegramData.id}@housemobile.internal`,
                password: token,
            });

            if (signInError) {
                return { success: false, error: 'Telegram autentifikatsiyada xatolik.' };
            }

            return { success: true };
        } catch (error) {
            logger.error('Telegram auth xato:', error);
            return { success: false, error: 'Tizim xatoligi.' };
        }
    },

    /**
     * OAuth callback — kirish muvaffaqiyatli bo'lgandan keyin chaqiriladi
     * Foydalanuvchi profili yaratilmagan bo'lsa, yaratish
     */
    async handleOAuthCallback(): Promise<{ isNewUser: boolean }> {
        const { data: { user }, error } = await supabase.auth.getUser();

        if (error || !user) {
            throw new Error('OAuth callback xatolik.');
        }

        // Profil mavjudligini tekshirish
        const { data: profile } = await supabase
            .from('profiles')
            .select('id')
            .eq('id', user.id)
            .maybeSingle();

        if (!profile) {
            // Yangi foydalanuvchi — profil yaratish
            const name = user.user_metadata?.full_name ||
                user.user_metadata?.name ||
                user.email?.split('@')[0] || 'User';

            await supabase.from('profiles').insert({
                id: user.id,
                full_name: name,
                avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture,
                role: 'user',
                is_professional: false,
                is_blocked: false,
            });

            logger.log('OAuth yangi foydalanuvchi profili yaratildi:', user.id);
            return { isNewUser: true };
        }

        return { isNewUser: false };
    },
};
