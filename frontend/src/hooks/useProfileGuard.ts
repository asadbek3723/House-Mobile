import { useNavigate, useLocation } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import { supabase } from "@/lib/supabase";

export const useProfileGuard = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuthStore();

    /**
     * Profilni tekshiradi va agar ma'lumotlar to'liq bo'lmasa redirect qiladi
     * @param actionName Foydalanuvchi bajarmoqchi bo'lgan amal nomi (masalan: "sotuvni boshlash")
     * @returns boolean - Agar profil to'liq bo'lsa true, aks holda redirect qiladi va false qaytaradi
     */
    const checkAndRedirect = async (actionName: string = "bu amalni bajarish"): Promise<boolean> => {
        if (!user) {
            navigate("/auth", { state: { from: location.pathname } });
            return false;
        }

        // Server-side check or thorough client-side check
        const { data, error } = await supabase.rpc('check_profile_completeness', {
            p_user_id: user.id
        });

        if (error || !data) {
            // Fallback to basic client-side check if RPC fails
            const isComplete = !!(user.name && user.phone && user.address);
            if (!isComplete) {
                navigate("/complete-profile", {
                    state: { from: location.pathname, action: actionName }
                });
                return false;
            }
            return true;
        }

        const result = data as { is_complete: boolean; missing_fields: string[] };

        if (!result.is_complete) {
            navigate("/complete-profile", {
                state: {
                    from: location.pathname,
                    action: actionName,
                    missingFields: result.missing_fields
                }
            });
            return false;
        }

        return true;
    };

    return { checkAndRedirect };
};
