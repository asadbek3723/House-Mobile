import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import { authApi } from "@/services/api/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  User as UserIcon,
  Loader2,
  ArrowRight,
  ArrowLeft,
  Camera,
  MapPin,
  CheckCircle2,
  Navigation
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

type Step = "photo" | "bio" | "info";

export default function Onboarding() {
  const navigate = useNavigate();
  const { user, setUser } = useAuthStore();
  const [currentStep, setCurrentStep] = useState<Step>("photo");
  const [isLoading, setIsLoading] = useState(false);
  const [isLocating, setIsLocating] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    username: "",
    phone: "",
    bio: "",
    address: "",
    avatarUrl: "",
    locationCoords: null as { lat: number; lng: number } | null,
  });

  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        name: user.name || "",
        username: user.username || "",
        phone: user.phone || "",
        bio: user.bio || "",
        address: user.address || "",
        avatarUrl: user.avatarUrl || "",
      }));

      // Agar onboarding allaqachon tugatilgan bo'lsa, abuselarni oldini olish uchun homega yuboramiz
      if (user.onboardingCompleted) {
        navigate("/");
      }
    } else {
      navigate("/auth");
    }
  }, [user, navigate]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    try {
      const url = await authApi.uploadAvatar(file);
      setFormData(prev => ({ ...prev, avatarUrl: url }));
      toast.success("Rasm yuklandi!");
    } catch (error: any) {
      toast.error("Rasmni yuklashda xatolik: " + error.message);
    } finally {
      setIsLoading(false);
    }
  };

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

        // Reverse Geocoding (Sodda variant: Nominatim API)
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`);
          const data = await res.json();
          if (data.display_name) {
            setFormData(prev => ({ ...prev, address: data.display_name }));
          }
        } catch (e) {
          console.error("Reverse geocoding error", e);
        } finally {
          setIsLocating(false);
          toast.success("Manzil aniqlandi!");
        }
      },
      (error) => {
        setIsLocating(false);
        toast.error("Lokatsiyani aniqlashga ruxsat berilmadi yoki xatolik yuz berdi");
      }
    );
  };

  const nextStep = () => {
    if (currentStep === "photo") setCurrentStep("bio");
    else if (currentStep === "bio") setCurrentStep("info");
    else finishOnboarding();
  };

  const prevStep = () => {
    if (currentStep === "bio") setCurrentStep("photo");
    else if (currentStep === "info") setCurrentStep("bio");
  };

  const finishOnboarding = async () => {
    setIsLoading(true);
    try {
      await authApi.updateProfile({
        name: formData.name,
        username: formData.username,
        phone: formData.phone,
        bio: formData.bio,
        address: formData.address,
        avatarUrl: formData.avatarUrl,
        onboarding_completed: true,
        location_coords: formData.locationCoords,
      });

      localStorage.setItem("onboarding_complete", "true");

      setUser({
        ...user!,
        ...formData,
        onboardingCompleted: true,
      });

      toast.success("Xush kelibsiz! Profilingiz tayyor.");
      navigate("/");
    } catch (error: any) {
      toast.error("Saqlashda xatolik: " + error.message);
    } finally {
      setIsLoading(false);
    }
  };

  if (!user) return null;

  const steps = {
    photo: (
      <motion.div
        key="photo"
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -20 }}
        className="space-y-6 text-center"
      >
        <div className="relative mx-auto w-32 h-32">
          <Avatar className="w-full h-full border-4 border-background shadow-xl">
            <AvatarImage src={formData.avatarUrl} />
            <AvatarFallback className="bg-primary/5 text-primary text-4xl">
              <UserIcon className="w-16 h-16" />
            </AvatarFallback>
          </Avatar>
          <label className="absolute bottom-0 right-0 p-2 bg-primary text-white rounded-full cursor-pointer hover:scale-110 transition-transform shadow-lg">
            <Camera className="w-5 h-5" />
            <input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} />
          </label>
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold">Profil rasmi</h2>
          <p className="text-muted-foreground">O'zingizni tanitish uchun rasm yuklang</p>
        </div>
      </motion.div>
    ),
    bio: (
      <motion.div
        key="bio"
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -20 }}
        className="space-y-6"
      >
        <div className="space-y-2 text-center">
          <h2 className="text-2xl font-bold">O'zingiz haqingizda</h2>
          <p className="text-muted-foreground">Boshqalar sizni qanday bilishini xohlaysiz?</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="bio">Bio</Label>
          <Textarea
            id="bio"
            placeholder="Nimaga qiziqasiz? Nima qidiryapsiz?"
            value={formData.bio}
            onChange={(e) => setFormData(prev => ({ ...prev, bio: e.target.value }))}
            className="min-h-[120px] rounded-2xl resize-none"
          />
        </div>
      </motion.div>
    ),
    info: (
      <motion.div
        key="info"
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -20 }}
        className="space-y-6"
      >
        <div className="space-y-2 text-center">
          <h2 className="text-2xl font-bold">Bog'lanish uchun</h2>
          <p className="text-muted-foreground">Savdo jarayonlarini osonlashtirish uchun</p>
        </div>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="phone">Telefon raqam</Label>
            <Input
              id="phone"
              placeholder="+998 90 123 45 67"
              value={formData.phone}
              onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
              className="h-12 rounded-xl"
            />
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
                Hozirgi joylashuv
              </Button>
            </div>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                id="address"
                placeholder="Shahar, tuman, mahalla..."
                value={formData.address}
                onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                className="h-12 pl-10 rounded-xl"
              />
            </div>
          </div>
        </div>
      </motion.div>
    )
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/5 via-background to-background">
      <div className="w-full max-w-md bg-card/50 backdrop-blur-xl border border-border/50 rounded-[40px] p-8 shadow-2xl relative overflow-hidden">
        {/* Progress Bar */}
        <div className="absolute top-0 left-0 w-full h-1.5 bg-muted flex">
          <motion.div
            className="h-full bg-primary"
            initial={{ width: "33.33%" }}
            animate={{
              width: currentStep === "photo" ? "33.33%" : currentStep === "bio" ? "66.66%" : "100%"
            }}
          />
        </div>

        <div className="pt-4">
          <AnimatePresence mode="wait">
            {steps[currentStep]}
          </AnimatePresence>
        </div>

        <div className="mt-12 flex flex-col gap-3">
          <Button
            className="h-14 rounded-2xl text-lg font-bold gap-2 shadow-xl shadow-primary/20"
            onClick={nextStep}
            disabled={isLoading}
          >
            {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : currentStep === "info" ? "Tugatish" : "Davom etish"}
            {!isLoading && <ArrowRight className="w-5 h-5" />}
          </Button>

          <div className="flex items-center justify-between">
            {currentStep !== "photo" ? (
              <Button variant="ghost" className="gap-2" onClick={prevStep}>
                <ArrowLeft className="w-4 h-4" /> Orqaga
              </Button>
            ) : <div />}

            <Button variant="ghost" className="text-muted-foreground" onClick={nextStep}>
              Skip
            </Button>
          </div>
        </div>

        {/* Brand Decoration */}
        <div className="absolute -bottom-10 -right-10 w-32 h-32 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
      </div>

      <p className="mt-8 text-sm text-muted-foreground flex items-center gap-1.5 active:opacity-70 cursor-default select-none">
        <CheckCircle2 className="w-4 h-4 text-primary" />
        Xavfsiz va ishonchli savdo platformasi
      </p>
    </div>
  );
}
