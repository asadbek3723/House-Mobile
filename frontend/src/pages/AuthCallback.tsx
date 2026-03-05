/**
 * OAuth Callback sahifasi
 * Google/Telegram OAuth qaytganida chaqiriladi
 * Route: /auth/callback
 */

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { googleAuthService } from "@/services/api/oauthService";
import { useAuthStore } from "@/store/authStore";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export default function AuthCallback() {
    const navigate = useNavigate();
    const { checkAuth } = useAuthStore();
    const [status, setStatus] = useState<"loading" | "error">("loading");
    const [errorMsg, setErrorMsg] = useState("");

    useEffect(() => {
        const handleCallback = async () => {
            try {
                // URL fragment dan session olish (Supabase OAuth redirect)
                const { data, error } = await supabase.auth.getSession();

                if (error) {
                    setStatus("error");
                    setErrorMsg(error.message);
                    return;
                }

                if (!data.session) {
                    setStatus("error");
                    setErrorMsg("Sessiya topilmadi. Iltimos qayta urinib ko'ring.");
                    return;
                }

                // Yangi foydalanuvchi uchun profil yaratish
                const { isNewUser } = await googleAuthService.handleOAuthCallback();

                // Auth holatini yangilash
                await checkAuth();

                if (isNewUser) {
                    toast.success("Xush kelibsiz! Hisobingiz muvaffaqiyatli yaratildi.");
                    navigate("/profile");
                } else {
                    toast.success("Muvaffaqiyatli kirildi!");
                    navigate("/");
                }
            } catch (err) {
                setStatus("error");
                setErrorMsg("Tizimga kirishda xatolik yuz berdi.");
                toast.error("OAuth xatolik.");
            }
        };

        handleCallback();
    }, [checkAuth, navigate]);

    if (status === "error") {
        return (
            <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 px-6">
                <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
                    <span className="text-2xl">⚠️</span>
                </div>
                <h1 className="text-xl font-bold text-center">Kirish xatoligi</h1>
                <p className="text-sm text-muted-foreground text-center max-w-xs">{errorMsg}</p>
                <button
                    onClick={() => navigate("/auth")}
                    className="text-primary hover:underline text-sm font-medium"
                >
                    Qayta urinish
                </button>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="text-muted-foreground text-sm">Tizimga kirilmoqda...</p>
        </div>
    );
}
