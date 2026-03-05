import { useState, useEffect, useRef, useCallback } from "react";
import { useForm } from "react-hook-form";
import {
  Eye, EyeOff, Mail, Lock, User, ArrowLeft, Phone,
  AtSign, CheckCircle, Gift, Smartphone, Chrome
} from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useAuthStore } from "@/store/authStore";
import { authApi } from "@/services/api/auth";
import { handleError } from "@/lib/errorHandler";
import { loginSchema, registerSchema } from "@/lib/validation";
import { sanitizeEmail, sanitizePhone, sanitizeUsername } from "@/lib/sanitize";
import { logger } from "@/lib/logger";
import { smsOtpService, isValidPhone, normalizePhone } from "@/services/api/smsOtp";
import { googleAuthService } from "@/services/api/oauthService";
import { rateLimiter } from "@/lib/rateLimiter";

// =======================================================
// TIP DEFINITSIYALARI
// =======================================================

type AuthMode = "login" | "register" | "forgot-password" | "reset-password";
type LoginMethod = "email" | "phone";

type AuthFormValues = {
  name: string;
  username: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
  referral_code: string;
};

const defaultValues: AuthFormValues = {
  name: "",
  username: "",
  phone: "",
  email: "",
  password: "",
  confirmPassword: "",
  referral_code: "",
};

// Brute-force himoyasi: max 5 ta xato urinish → 5 daqiqa lock
const LOGIN_LIMIT_KEY = "login_attempts";
const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS = 5 * 60 * 1000; // 5 daqiqa

// =======================================================
// KOMPONENT
// =======================================================

export default function Auth() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState<AuthMode>("login");
  const [loginMethod, setLoginMethod] = useState<LoginMethod>("email");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [passwordResetSuccess, setPasswordResetSuccess] = useState(false);

  // SMS OTP holat
  const [otpSent, setOtpSent] = useState(false);
  const [otpValue, setOtpValue] = useState("");
  const [otpResendCountdown, setOtpResendCountdown] = useState(0);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Brute-force lock holat
  const [loginAttempts, setLoginAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);

  const { login, register } = useAuthStore();

  const {
    register: registerField,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    reset,
    watch,
    formState: { errors },
  } = useForm<AuthFormValues>({ defaultValues });

  const formValues = watch();

  // Lock holat tekshiruvi
  useEffect(() => {
    const lockData = localStorage.getItem(LOGIN_LIMIT_KEY);
    if (lockData) {
      const { attempts, until } = JSON.parse(lockData);
      if (until && Date.now() < until) {
        setLoginAttempts(attempts);
        setLockedUntil(until);
      } else {
        localStorage.removeItem(LOGIN_LIMIT_KEY);
      }
    }
  }, []);

  // Lockout timer
  useEffect(() => {
    if (!lockedUntil) return;
    const interval = setInterval(() => {
      if (Date.now() >= lockedUntil) {
        setLockedUntil(null);
        setLoginAttempts(0);
        localStorage.removeItem(LOGIN_LIMIT_KEY);
        clearInterval(interval);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [lockedUntil]);

  // URL parametrlarini tekshirish
  useEffect(() => {
    const modeParam = searchParams.get("mode");
    const refParam = searchParams.get("ref");

    if (modeParam === "reset-password") {
      setMode("reset-password");
    } else if (refParam) {
      sessionStorage.setItem("pending_referral_code", refParam);
      setMode("register");
      setValue("referral_code", refParam);
      toast.info("Referal kod aniqlandi!");
    } else {
      const savedCode = sessionStorage.getItem("pending_referral_code");
      if (savedCode && mode === "register") {
        setValue("referral_code", savedCode);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, setValue]);

  // OTP qayta yuborish taymer
  const startResendCountdown = useCallback((seconds = 60) => {
    setOtpResendCountdown(seconds);
    if (countdownRef.current) clearInterval(countdownRef.current);
    countdownRef.current = setInterval(() => {
      setOtpResendCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(countdownRef.current!);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  useEffect(() => () => {
    if (countdownRef.current) clearInterval(countdownRef.current);
  }, []);

  // Brute-force login attempt qayd qilish
  const recordFailedLoginAttempt = () => {
    const newAttempts = loginAttempts + 1;
    setLoginAttempts(newAttempts);

    if (newAttempts >= LOGIN_MAX_ATTEMPTS) {
      const until = Date.now() + LOGIN_LOCKOUT_MS;
      setLockedUntil(until);
      localStorage.setItem(LOGIN_LIMIT_KEY, JSON.stringify({ attempts: newAttempts, until }));
      toast.error(`Juda ko'p urinish! ${LOGIN_LOCKOUT_MS / 60000} daqiqadan keyin qayta urinib ko'ring.`);
    } else {
      localStorage.setItem(LOGIN_LIMIT_KEY, JSON.stringify({ attempts: newAttempts, until: null }));
    }
  };

  const resetLoginAttempts = () => {
    setLoginAttempts(0);
    setLockedUntil(null);
    localStorage.removeItem(LOGIN_LIMIT_KEY);
  };

  const checkUsernameAvailability = async (username: string): Promise<boolean> => {
    try {
      return await authApi.checkUsernameAvailability(username);
    } catch (error) {
      logger.error("Username tekshirishda xato:", error);
      return false;
    }
  };

  // ==========================================
  // SMS OTP YUBORISH
  // ==========================================
  const handleSendOtp = async () => {
    const phone = formValues.phone;
    if (!isValidPhone(phone)) {
      setError("phone", { message: "To'g'ri O'zbek telefon raqamini kiriting (+998XXXXXXXXX)" });
      return;
    }

    setIsLoading(true);
    const result = await smsOtpService.sendOtp(phone);
    setIsLoading(false);

    if (result.success) {
      setOtpSent(true);
      setOtpValue("");
      startResendCountdown(result.retryAfter || 60);
      toast.success("Tasdiqlash kodi yuborildi!");
    } else {
      toast.error(result.error || "SMS yuborishda xatolik.");
    }
  };

  // ==========================================
  // SMS OTP TASDIQLASH
  // ==========================================
  const handleVerifyOtp = async () => {
    if (otpValue.length < 6) {
      toast.error("Iltimos, 6 xonali kodni to'liq kiriting.");
      return;
    }

    setIsLoading(true);
    const result = await smsOtpService.verifyOtp(formValues.phone, otpValue);
    setIsLoading(false);

    if (result.success) {
      resetLoginAttempts();
      toast.success(result.isNewUser ? "Hisob yaratildi! Xush kelibsiz!" : "Muvaffaqiyatli kirildi!");
      navigate("/");
    } else {
      toast.error(result.error || "Noto'g'ri kod.");
    }
  };

  // ==========================================
  // GOOGLE OAUTH
  // ==========================================
  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true);
    try {
      await googleAuthService.signInWithGoogle();
      // Redirect bo'ladi, shu sababli loading davom etadi
    } catch (error) {
      setIsGoogleLoading(false);
      const appError = handleError(error, "GoogleAuth");
      toast.error(appError.message);
    }
  };

  // ==========================================
  // EMAIL/PAROL FORMA SUBMIT
  // ==========================================
  const onSubmit = async (data: AuthFormValues) => {
    clearErrors();

    // Lockout tekshiruvi
    if (lockedUntil && Date.now() < lockedUntil) {
      const remaining = Math.ceil((lockedUntil - Date.now()) / 1000);
      toast.error(`Kirish vaqtincha bloklangan. ${remaining} soniyadan keyin urinib ko'ring.`);
      return;
    }

    let isValid = true;

    try {
      if (mode === "register") {
        const sanitizedData = {
          name: data.name.trim(),
          username: sanitizeUsername(data.username),
          phone: sanitizePhone(data.phone),
          email: sanitizeEmail(data.email),
          password: data.password,
        };

        const result = registerSchema.safeParse(sanitizedData);

        if (!result.success) {
          result.error.errors.forEach((err) => {
            const field = err.path[0] as keyof AuthFormValues;
            if (field in defaultValues) {
              setError(field, { message: err.message });
            }
          });
          isValid = false;
        } else {
          setCheckingUsername(true);
          const isAvailable = await checkUsernameAvailability(sanitizeUsername(data.username));
          setCheckingUsername(false);
          if (!isAvailable) {
            setError("username", { message: "Bu username allaqachon olingan" });
            isValid = false;
          }
        }
      } else if (mode === "login") {
        const sanitizedData = {
          email: sanitizeEmail(data.email),
          password: data.password,
        };
        const result = loginSchema.safeParse(sanitizedData);
        if (!result.success) {
          result.error.errors.forEach((err) => {
            const field = err.path[0] as keyof AuthFormValues;
            if (field in defaultValues) {
              setError(field, { message: err.message });
            }
          });
          isValid = false;
        }
      } else if (mode === "forgot-password") {
        if (!data.email || !data.email.includes("@")) {
          setError("email", { message: "To'g'ri email manzilini kiriting" });
          isValid = false;
        }
      } else if (mode === "reset-password") {
        if (!data.password || data.password.length < 6) {
          setError("password", { message: "Parol kamida 6 ta belgidan iborat bo'lishi kerak" });
          isValid = false;
        }
        if (data.password !== data.confirmPassword) {
          setError("confirmPassword", { message: "Parollar mos kelmaydi" });
          isValid = false;
        }
      }
    } catch (error) {
      logger.error("Validatsiyada xato:", error);
      isValid = false;
    }

    if (!isValid) return;

    setIsLoading(true);

    try {
      if (mode === "login") {
        await login(data.email, data.password);
        resetLoginAttempts();
        toast.success("Muvaffaqiyatli kirildi!");
        navigate("/");
      } else if (mode === "register") {
        await register(
          data.name,
          sanitizeUsername(data.username),
          sanitizePhone(data.phone),
          sanitizeEmail(data.email),
          data.password,
          data.referral_code
        );
        toast.success("Hisob muvaffaqiyatli yaratildi!");
        navigate("/profile");
      } else if (mode === "forgot-password") {
        await authApi.resetPassword(data.email);
        setResetEmailSent(true);
        toast.success("Parol tiklash havolasi emailingizga yuborildi!");
      } else if (mode === "reset-password") {
        await authApi.updatePasswordWithToken(data.password);
        setPasswordResetSuccess(true);
        toast.success("Parol muvaffaqiyatli yangilandi!");
        setTimeout(() => {
          setMode("login");
          setPasswordResetSuccess(false);
          reset(defaultValues);
        }, 2000);
      }
    } catch (error: unknown) {
      // Email/parol login xatosi — urinish soni oshirish
      if (mode === "login") {
        recordFailedLoginAttempt();
      }
      const appError = handleError(error, "Auth");
      toast.error(appError.message, {
        action: {
          label: "Qayta urinish",
          onClick: () => handleSubmit(onSubmit)(),
        },
      });
    } finally {
      setIsLoading(false);
    }
  };

  const toggleMode = () => {
    setMode(mode === "login" ? "register" : "login");
    clearErrors();
    reset(defaultValues);
    setResetEmailSent(false);
    setPasswordResetSuccess(false);
    setOtpSent(false);
    setOtpValue("");
  };

  const goToForgotPassword = () => {
    setMode("forgot-password");
    clearErrors();
    setResetEmailSent(false);
  };

  const goBackToLogin = () => {
    setMode("login");
    clearErrors();
    reset(defaultValues);
    setResetEmailSent(false);
    setPasswordResetSuccess(false);
    setOtpSent(false);
    setOtpValue("");
  };

  const handlePhoneChange = (value: string) => {
    let formatted = value.replace(/\D/g, "");
    if (formatted.startsWith("998")) {
      formatted = "+" + formatted;
    } else if (formatted.length > 0 && !formatted.startsWith("998")) {
      formatted = "+998" + formatted;
    }
    if (formatted.length <= 13) {
      setValue("phone", formatted);
      if (errors.phone) clearErrors("phone");
    }
  };

  // Lockout qolgan vaqt
  const lockoutRemainingSeconds = lockedUntil
    ? Math.max(0, Math.ceil((lockedUntil - Date.now()) / 1000))
    : 0;

  // =======================================================
  // RENDER
  // =======================================================

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-background/80 backdrop-blur-xl border-b border-border">
        <div className="flex items-center px-4 py-3">
          <Link
            to="/"
            className="flex items-center gap-2 text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-5 w-5" />
            <span className="text-sm">Orqaga</span>
          </Link>
        </div>
      </header>

      {/* Content */}
      <main className="flex flex-col items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm space-y-8">
          {/* Logo */}
          <div className="flex justify-center mb-6">
            <img src="/logo-black.png" alt="Logo" className="h-16 w-16 dark:hidden object-contain" />
            <img src="/logo-white.png" alt="Logo" className="h-16 w-16 hidden dark:block object-contain" />
          </div>

          <div className="text-center space-y-2">
            <h1 className="text-2xl font-black tracking-tighter text-foreground uppercase">
              House Mobile
            </h1>
            <p className="text-muted-foreground">
              {mode === "login" && "Xush kelibsiz"}
              {mode === "register" && "Hisob yaratish"}
              {mode === "forgot-password" && "Parolni tiklash"}
              {mode === "reset-password" && "Yangi parol o'rnatish"}
            </p>
          </div>

          {/* Mode Toggle */}
          {(mode === "login" || mode === "register") && (
            <div className="flex rounded-xl bg-muted p-1">
              <button
                type="button"
                onClick={() => setMode("login")}
                className={cn(
                  "flex-1 rounded-lg py-2.5 text-sm font-medium transition-all",
                  mode === "login"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground"
                )}
              >
                Kirish
              </button>
              <button
                type="button"
                onClick={() => setMode("register")}
                className={cn(
                  "flex-1 rounded-lg py-2.5 text-sm font-medium transition-all",
                  mode === "register"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground"
                )}
              >
                Ro'yxatdan o'tish
              </button>
            </div>
          )}

          {/* Lockout xabari */}
          {lockedUntil && lockoutRemainingSeconds > 0 && (
            <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-4 text-center">
              <p className="text-sm text-destructive font-medium">
                🔒 Kirish vaqtincha bloklangan
              </p>
              <p className="text-xs text-destructive/80 mt-1">
                {lockoutRemainingSeconds} soniyadan keyin qayta urinib ko'ring
              </p>
            </div>
          )}

          {/* Forgot Password Success */}
          {mode === "forgot-password" && resetEmailSent && (
            <div className="text-center space-y-4 py-6 animate-fade-in">
              <div className="mx-auto w-16 h-16 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center">
                <CheckCircle className="h-8 w-8 text-green-600 dark:text-green-500" />
              </div>
              <div className="space-y-2">
                <h2 className="text-lg font-semibold">Email yuborildi!</h2>
                <p className="text-sm text-muted-foreground">
                  Parol tiklash havolasi <strong>{formValues.email}</strong> manziliga yuborildi.
                </p>
              </div>
              <Button type="button" variant="outline" onClick={goBackToLogin} className="w-full h-12 rounded-xl">
                Kirishga qaytish
              </Button>
            </div>
          )}

          {/* Reset Password Success */}
          {mode === "reset-password" && passwordResetSuccess && (
            <div className="text-center space-y-4 py-6 animate-fade-in">
              <div className="mx-auto w-16 h-16 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center">
                <CheckCircle className="h-8 w-8 text-green-600 dark:text-green-500" />
              </div>
              <div className="space-y-2">
                <h2 className="text-lg font-semibold">Parol yangilandi!</h2>
                <p className="text-sm text-muted-foreground">Yangi parolingiz bilan tizimga kiring.</p>
              </div>
            </div>
          )}

          {/* Main Form Area */}
          {!(mode === "forgot-password" && resetEmailSent) &&
            !(mode === "reset-password" && passwordResetSuccess) &&
            !(lockedUntil && lockoutRemainingSeconds > 0) && (
              <>
                {/* LOGIN METHOD TABS — faqat login sahifasida */}
                {mode === "login" && (
                  <div className="flex rounded-xl bg-muted/50 border border-border p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => { setLoginMethod("email"); setOtpSent(false); setOtpValue(""); }}
                      className={cn(
                        "flex-1 flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-all",
                        loginMethod === "email"
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Email
                    </button>
                    <button
                      type="button"
                      onClick={() => { setLoginMethod("phone"); clearErrors(); }}
                      className={cn(
                        "flex-1 flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition-all",
                        loginMethod === "phone"
                          ? "bg-background text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      SMS
                    </button>
                  </div>
                )}

                {/* SMS OTP KIRISH — phone metod tanlanganda */}
                {mode === "login" && loginMethod === "phone" && (
                  <div className="space-y-5">
                    {!otpSent ? (
                      /* Telefon raqam kiritish */
                      <div className="space-y-2">
                        <Label htmlFor="phone-otp" className="text-sm font-medium">
                          Telefon raqam
                        </Label>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            id="phone-otp"
                            type="tel"
                            placeholder="+998901234567"
                            value={formValues.phone}
                            onChange={(e) => handlePhoneChange(e.target.value)}
                            className={cn(
                              "h-12 pl-10 rounded-xl bg-muted border-0 focus-visible:ring-2 focus-visible:ring-primary",
                              errors.phone && "ring-2 ring-destructive"
                            )}
                          />
                        </div>
                        {errors.phone?.message && (
                          <p className="text-xs text-destructive">{errors.phone.message}</p>
                        )}
                        <Button
                          type="button"
                          onClick={handleSendOtp}
                          disabled={isLoading || !formValues.phone}
                          className="w-full h-12 rounded-xl font-semibold"
                        >
                          {isLoading ? (
                            <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                          ) : (
                            "Kod olish"
                          )}
                        </Button>
                      </div>
                    ) : (
                      /* OTP kod kiritish */
                      <div className="space-y-4">
                        <div className="text-center">
                          <p className="text-sm text-muted-foreground">
                            Kod yuborildi: <strong>{formValues.phone}</strong>
                          </p>
                        </div>

                        <div className="space-y-2">
                          <Label className="text-sm font-medium">6 xonali kod</Label>
                          <Input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            placeholder="000000"
                            value={otpValue}
                            onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, "").slice(0, 6))}
                            className="h-14 text-center text-2xl font-bold tracking-[0.5em] rounded-xl bg-muted border-0 focus-visible:ring-2 focus-visible:ring-primary"
                          />
                        </div>

                        <Button
                          type="button"
                          onClick={handleVerifyOtp}
                          disabled={isLoading || otpValue.length < 6}
                          className="w-full h-12 rounded-xl font-semibold"
                        >
                          {isLoading ? (
                            <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                          ) : (
                            "Tasdiqlash"
                          )}
                        </Button>

                        <div className="text-center">
                          {otpResendCountdown > 0 ? (
                            <p className="text-sm text-muted-foreground">
                              Qayta yuborish: <span className="font-bold text-foreground">{otpResendCountdown}s</span>
                            </p>
                          ) : (
                            <button
                              type="button"
                              onClick={handleSendOtp}
                              disabled={isLoading}
                              className="text-sm text-primary hover:underline font-medium"
                            >
                              Qayta yuborish
                            </button>
                          )}
                        </div>

                        <Button type="button" variant="ghost" onClick={() => { setOtpSent(false); setOtpValue(""); }}>
                          ← Raqamni o'zgartirish
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {/* EMAIL / PAROL FORMA */}
                {(mode !== "login" || loginMethod === "email") && (
                  <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                    {/* Register maydonlari */}
                    {mode === "register" && (
                      <>
                        <div className="space-y-2 animate-fade-in">
                          <Label htmlFor="name" className="text-sm font-medium">To'liq ism</Label>
                          <div className="relative">
                            <User className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              id="name"
                              type="text"
                              placeholder="Ismingizni kiriting"
                              {...registerField("name")}
                              className={cn(
                                "h-12 pl-10 rounded-xl bg-muted border-0 focus-visible:ring-2 focus-visible:ring-primary",
                                errors.name && "ring-2 ring-destructive"
                              )}
                            />
                          </div>
                          {errors.name?.message && <p className="text-xs text-destructive">{errors.name.message}</p>}
                        </div>

                        <div className="space-y-2 animate-fade-in">
                          <Label htmlFor="username" className="text-sm font-medium">Username</Label>
                          <div className="relative">
                            <AtSign className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              id="username"
                              type="text"
                              placeholder="username"
                              {...registerField("username", {
                                onChange: (e) => {
                                  const value = sanitizeUsername(e.target.value);
                                  setValue("username", value);
                                },
                              })}
                              className={cn(
                                "h-12 pl-10 rounded-xl bg-muted border-0 focus-visible:ring-2 focus-visible:ring-primary",
                                errors.username && "ring-2 ring-destructive"
                              )}
                            />
                            {checkingUsername && (
                              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                              </div>
                            )}
                          </div>
                          {errors.username?.message && <p className="text-xs text-destructive">{errors.username.message}</p>}
                        </div>

                        <div className="space-y-2 animate-fade-in">
                          <Label htmlFor="phone" className="text-sm font-medium">Telefon raqam</Label>
                          <div className="relative">
                            <Phone className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              id="phone"
                              type="tel"
                              placeholder="+998901234567"
                              value={formValues.phone}
                              onChange={(e) => handlePhoneChange(e.target.value)}
                              className={cn(
                                "h-12 pl-10 rounded-xl bg-muted border-0 focus-visible:ring-2 focus-visible:ring-primary",
                                errors.phone && "ring-2 ring-destructive"
                              )}
                            />
                          </div>
                          {errors.phone?.message && <p className="text-xs text-destructive">{errors.phone.message}</p>}
                        </div>

                        <div className="space-y-2 animate-fade-in">
                          <Label htmlFor="referral_code" className="text-sm font-medium">Referal kod (ixtiyoriy)</Label>
                          <div className="relative">
                            <Gift className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              id="referral_code"
                              type="text"
                              placeholder="Kod bo'lsa kiriting"
                              {...registerField("referral_code")}
                              className="h-12 pl-10 rounded-xl bg-muted border-0 focus-visible:ring-2 focus-visible:ring-primary"
                            />
                          </div>
                        </div>
                      </>
                    )}

                    {/* Email maydoni */}
                    {(mode === "login" || mode === "register" || mode === "forgot-password") && (
                      <div className="space-y-2">
                        <Label htmlFor="email" className="text-sm font-medium">Email</Label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            id="email"
                            type="email"
                            placeholder="Email manzilingizni kiriting"
                            {...registerField("email", {
                              onChange: (e) => {
                                setValue("email", sanitizeEmail(e.target.value));
                                if (errors.email) clearErrors("email");
                              },
                            })}
                            className={cn(
                              "h-12 pl-10 rounded-xl bg-muted border-0 focus-visible:ring-2 focus-visible:ring-primary",
                              errors.email && "ring-2 ring-destructive"
                            )}
                          />
                        </div>
                        {errors.email?.message && <p className="text-xs text-destructive">{errors.email.message}</p>}
                      </div>
                    )}

                    {/* Parol maydoni */}
                    {(mode === "login" || mode === "register" || mode === "reset-password") && (
                      <div className="space-y-2">
                        <Label htmlFor="password" className="text-sm font-medium">Parol</Label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            placeholder="Parolingizni kiriting"
                            {...registerField("password")}
                            className={cn(
                              "h-12 pl-10 pr-12 rounded-xl bg-muted border-0 focus-visible:ring-2 focus-visible:ring-primary",
                              errors.password && "ring-2 ring-destructive"
                            )}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                          >
                            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                          </button>
                        </div>
                        {errors.password?.message && <p className="text-xs text-destructive">{errors.password.message}</p>}
                      </div>
                    )}

                    {/* Parolni unutdingizmi? */}
                    {mode === "login" && (
                      <div className="text-right">
                        <button
                          type="button"
                          onClick={goToForgotPassword}
                          className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                        >
                          Parolni unutdingizmi?
                        </button>
                      </div>
                    )}

                    {/* Parolni tasdiqlash */}
                    {mode === "reset-password" && (
                      <div className="space-y-2 animate-fade-in">
                        <Label htmlFor="confirmPassword" className="text-sm font-medium">Parolni tasdiqlang</Label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            id="confirmPassword"
                            type={showConfirmPassword ? "text" : "password"}
                            placeholder="Parolni qayta kiriting"
                            {...registerField("confirmPassword")}
                            className={cn(
                              "h-12 pl-10 pr-12 rounded-xl bg-muted border-0 focus-visible:ring-2 focus-visible:ring-primary",
                              errors.confirmPassword && "ring-2 ring-destructive"
                            )}
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                          >
                            {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                          </button>
                        </div>
                        {errors.confirmPassword?.message && (
                          <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
                        )}
                      </div>
                    )}

                    {/* Submit tugmasi */}
                    <Button
                      type="submit"
                      disabled={isLoading}
                      className="w-full h-12 rounded-xl text-base font-semibold transition-all active:scale-[0.98]"
                    >
                      {isLoading ? (
                        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary-foreground border-t-transparent" />
                      ) : mode === "login" ? (
                        "Kirish"
                      ) : mode === "register" ? (
                        "Hisob yaratish"
                      ) : mode === "forgot-password" ? (
                        "Havola yuborish"
                      ) : (
                        "Parolni yangilash"
                      )}
                    </Button>

                    {(mode === "forgot-password" || mode === "reset-password") && (
                      <Button type="button" variant="ghost" onClick={goBackToLogin} className="w-full h-10 text-muted-foreground">
                        <ArrowLeft className="h-4 w-4 mr-2" />
                        Kirishga qaytish
                      </Button>
                    )}
                  </form>
                )}

                {/* AJRATUVCHI + IJTIMOIY KIRISH — faqat login va register uchun */}
                {(mode === "login" || mode === "register") && (
                  <>
                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-border" />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-background px-2 text-muted-foreground">yoki</span>
                      </div>
                    </div>

                    {/* Google tugmasi */}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleGoogleSignIn}
                      disabled={isGoogleLoading}
                      className="w-full h-12 rounded-xl font-medium gap-3 border-border"
                    >
                      {isGoogleLoading ? (
                        <div className="h-5 w-5 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
                      ) : (
                        <>
                          <Chrome className="h-5 w-5 text-blue-500" />
                          Google bilan {mode === "login" ? "kirish" : "ro'yxatdan o'tish"}
                        </>
                      )}
                    </Button>
                  </>
                )}
              </>
            )}

          {/* Mode switch */}
          {(mode === "login" || mode === "register") && !lockedUntil && (
            <p className="text-center text-sm text-muted-foreground">
              {mode === "login" ? (
                <>
                  Hisobingiz yo'qmi?{" "}
                  <button type="button" onClick={toggleMode} className="font-semibold text-foreground hover:underline">
                    Ro'yxatdan o'tish
                  </button>
                </>
              ) : (
                <>
                  Allaqachon hisobingiz bormi?{" "}
                  <button type="button" onClick={toggleMode} className="font-semibold text-foreground hover:underline">
                    Kirish
                  </button>
                </>
              )}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
