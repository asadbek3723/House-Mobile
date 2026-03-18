import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import { authApi } from "@/services/api/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Loader2,
    MapPin,
    Navigation,
    ShieldCheck,
    AlertCircle
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

export default function CompleteInformation() {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, setUser } = useAuthStore();
    const [isLoading, setIsLoading] = useState(false);
    const [isLocating, setIsLocating] = useState(false);

    // Qayerdan kelganini aniqlash (redirect uchun)
    const from = (location.state as any)?.from || "/";
    const actionName = (location.state as any)?.action || "davom etish";

    const [formData, setFormData] = useState({
        name: "",
        phone: "",
        address: "",
        locationCoords: null as { lat: number; lng: number } | null,
    });

    const [errors, setErrors] = useState<Record<string, string>>({});

    useEffect(() => {
        if (user) {
            setFormData(prev => ({
                ...prev,
                name: user.name || "",
                phone: user.phone || "",
                address: user.address || "",
            }));
        } else {
            navigate("/auth");
        }
    }, [user, navigate]);

    const handleDetectLocation = () => {
        if (!navigator.geolocation) {
            toast.error("Brauzeringiz lokatsiyani aniqlashni qo'llab-quvvatlamaydi");
            return;
        }

        setIsLocating(true);
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                setFormData(prev => ({
                    ...prev,
                    locationCoords: { lat: latitude, lng: longitude }
                }));

                try {
                    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`);
                    const data = await res.json();
                    if (data.display_name) {
                        setFormData(prev => ({ ...prev, address: data.display_name }));
                    }
                } catch (e) {
                    console.error("Geocoding error", e);
                } finally {
                    setIsLocating(false);
                    toast.success("Manzil aniqlandi!");
                }
            },
            () => {
                setIsLocating(false);
                toast.error("Lokatsiyani aniqlashda xatolik yuz berdi");
            }
        );
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Validation
        const newErrors: Record<string, string> = {};
        if (!formData.name.trim()) newErrors.name = "Ism kiritilishi shart";
        if (!formData.phone.trim()) newErrors.phone = "Telefon raqami shart";
        if (!formData.address.trim()) newErrors.address = "Manzil shart";

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        setIsLoading(true);
        try {
            await authApi.updateProfile({
                name: formData.name,
                phone: formData.phone,
                address: formData.address,
                location_coords: formData.locationCoords,
            });

            localStorage.setItem("onboarding_complete", "true");

            setUser({
                ...user!,
                ...formData,
                onboardingCompleted: true,
            });

            toast.success("Ma'lumotlar saqlandi!");
            navigate(from, { replace: true });
        } catch (error: any) {
            toast.error("Xatolik: " + error.message);
        } finally {
            setIsLoading(false);
        }
    };

    if (!user) return null;

    return (
        <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-md space-y-8"
            >
                <div className="text-center space-y-4">
                    <div className="mx-auto w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center">
                        <ShieldCheck className="w-8 h-8 text-primary" />
                    </div>
                    <div className="space-y-2">
                        <h1 className="text-2xl font-bold tracking-tight">Ma'lumotlarni to'ldiring</h1>
                        <p className="text-muted-foreground">
                            {actionName.charAt(0).toUpperCase() + actionName.slice(1)} uchun profilingizdagi quyidagi ma'lumotlar talab qilinadi.
                        </p>
                    </div>
                </div>

                <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex gap-3 text-amber-600 dark:text-amber-500 text-sm">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <p>Ushbu ma'lumotlar xavfsiz bitimlar va yetkazib berish jarayoni uchun zarur.</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="name">To'liq ism va familiya</Label>
                            <Input
                                id="name"
                                value={formData.name}
                                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                                className={cn("h-12 rounded-xl", errors.name && "border-destructive")}
                                placeholder="Masalan: Ali Valiyev"
                            />
                            {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="phone">Telefon raqam</Label>
                            <Input
                                id="phone"
                                value={formData.phone}
                                onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                                className={cn("h-12 rounded-xl", errors.phone && "border-destructive")}
                                placeholder="+998 90 123 45 67"
                            />
                            {errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="address">Manzil</Label>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    type="button"
                                    className="text-primary h-8 px-2 gap-1 text-xs"
                                    onClick={handleDetectLocation}
                                    disabled={isLocating}
                                >
                                    {isLocating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Navigation className="w-3 h-3" />}
                                    Aniqlash
                                </Button>
                            </div>
                            <div className="relative">
                                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                <Input
                                    id="address"
                                    value={formData.address}
                                    onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                                    className={cn("h-12 pl-10 rounded-xl", errors.address && "border-destructive")}
                                    placeholder="Shahar, tuman, mahalla..."
                                />
                            </div>
                            {errors.address && <p className="text-xs text-destructive">{errors.address}</p>}
                        </div>
                    </div>

                    <div className="flex flex-col gap-3">
                        <Button
                            type="submit"
                            className="h-14 rounded-2xl text-lg font-bold gap-2 shadow-xl shadow-primary/20"
                            disabled={isLoading}
                        >
                            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Saqlash va davom etish"}
                        </Button>
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => navigate(-1)}
                            className="text-muted-foreground"
                        >
                            Bekor qilish
                        </Button>
                    </div>
                </form>
            </motion.div>
        </div>
    );
}
