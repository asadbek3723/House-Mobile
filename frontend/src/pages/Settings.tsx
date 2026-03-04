// Finalized translations and fixed UI issues
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import { useTheme } from "next-themes";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
    User,
    Lock,
    Bell,
    Moon,
    Database,
    Shield,
    HelpCircle,
    LogOut,
    ChevronRight,
    Smartphone,
    Languages,
    UserMinus,
    Trash2,
    ExternalLink,
    Info,
    ShoppingBag,
    Film,
    MessageCircle,
    DollarSign,
    RefreshCw,
    Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useCurrencyStore, POPULAR_CURRENCIES, getCurrencySymbol } from "@/store/currencyStore";


export default function Settings() {
    const { t, i18n } = useTranslation();
    const { user, logout } = useAuthStore();
    const { theme, setTheme } = useTheme();
    const navigate = useNavigate();

    // Local settings states
    const [notifications, setNotifications] = useState(true);
    const [biometrics, setBiometrics] = useState(false);
    const [language, setLanguage] = useState(() => i18n.language || localStorage.getItem("app-language") || "uz");

    // Dialog states
    const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
    const [helpDialogOpen, setHelpDialogOpen] = useState(false);
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
    const [telegramUser, setTelegramUser] = useState<any>(null);

    // Currency store
    const { selectedCurrency, setSelectedCurrency, fetchRates, rates, ratesLastFetched, isFetchingRates } = useCurrencyStore();
    const [currencyDialogOpen, setCurrencyDialogOpen] = useState(false);
    const [langDialogOpen, setLangDialogOpen] = useState(false);
    const ratesDate = ratesLastFetched ? new Date(ratesLastFetched).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" }) : null;

    useEffect(() => {
        // Load telegram connection status
        import("@/services/api/telegram").then(({ telegramService }) => {
            telegramService.getTelegramConnection().then(setTelegramUser);
        });
    }, []);

    useEffect(() => {
        localStorage.setItem("app-language", language);
        if (i18n.language !== language) {
            i18n.changeLanguage(language);
        }
    }, [language, i18n]);

    const queryClient = useQueryClient();

    const handleClearCache = () => {
        toast.promise(
            async () => {
                await new Promise((resolve) => setTimeout(resolve, 1500));
                // Clear React Query cache
                queryClient.clear();
                // Clear local storage (except auth which we might want to keep, but for "clear cache" we can be more aggressive or specific)
                const authSession = localStorage.getItem('sb-yymfscqmjnshytunrvms-auth-token');
                localStorage.clear();
                if (authSession) {
                    localStorage.setItem('sb-yymfscqmjnshytunrvms-auth-token', authSession);
                }
                sessionStorage.clear();
            },
            {
                loading: t("clearing_cache"),
                success: t("cache_cleared"),
                error: t("error_occurred"),
            }
        );
    };

    const handleLogout = () => {
        logout();
        navigate("/auth");
        toast.success(t("logged_out"));
    };

    const handleUpdatePassword = async () => {
        if (!newPassword || newPassword.length < 6) {
            toast.error(t("password_length_error"));
            return;
        }
        if (newPassword !== confirmPassword) {
            toast.error(t("passwords_not_match"));
            return;
        }

        setIsUpdatingPassword(true);
        try {
            const { error } = await supabase.auth.updateUser({
                password: newPassword
            });

            if (error) throw error;

            toast.success(t("password_updated"));
            setPasswordDialogOpen(false);
            setNewPassword("");
            setConfirmPassword("");
        } catch (error: any) {
            toast.error(t("error") + ": " + error.message);
        } finally {
            setIsUpdatingPassword(false);
        }
    };

    const SettingItem = ({
        icon: Icon,
        label,
        description,
        onClick,
        rightElement,
        danger
    }: {
        icon: any,
        label: string,
        description?: string,
        onClick?: () => void,
        rightElement?: React.ReactNode,
        danger?: boolean
    }) => (
        <div
            onClick={onClick}
            className={`flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50 transition-colors ${danger ? 'text-destructive' : ''}`}
        >
            <div className="flex items-center gap-4">
                <div className={`p-2 rounded-lg ${danger ? 'bg-destructive/10' : 'bg-primary/10'} `}>
                    <Icon className={`h-5 w-5 ${danger ? 'text-destructive' : 'text-primary'}`} />
                </div>
                <div>
                    <p className="font-medium text-sm">{label}</p>
                    {description && <p className="text-xs text-muted-foreground">{description}</p>}
                </div>
            </div>
            {rightElement !== undefined ? rightElement : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
        </div>
    );

    const SectionHeader = ({ title }: { title: string }) => (
        <h3 className="px-4 pt-6 pb-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
            {title}
        </h3>
    );

    return (
        <div className="min-h-screen bg-background pb-24 md:pb-12">
            <div className="max-w-2xl mx-auto md:pt-8 md:px-4">
                <div className="px-4 py-8">
                    <h1 className="text-3xl font-black tracking-tight">{t("settings")}</h1>
                    <p className="text-muted-foreground">{t("settings_desc")}</p>
                </div>

                {/* User Info Card */}
                {user && (
                    <div className="mx-4 mb-6 p-6 bg-gradient-to-br from-primary/5 to-primary/10 rounded-2xl border border-primary/20 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <Avatar className="h-16 w-16 border-2 border-background shadow-sm">
                                <AvatarImage src={user.avatarUrl} />
                                <AvatarFallback className="text-xl bg-primary text-primary-foreground font-bold">
                                    {user.name?.charAt(0)}
                                </AvatarFallback>
                            </Avatar>
                            <div>
                                <div className="flex items-center gap-1.5">
                                    <h2 className="font-bold text-lg">{user.name}</h2>
                                    {(user.role === 'super_admin' || user.role === 'blogger') && (
                                        <VerifiedBadge size={14} />
                                    )}
                                </div>
                                <p className="text-sm text-muted-foreground">@{user.username || 'user'}</p>
                                <div className="flex items-center mt-1">
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/20 text-primary font-bold uppercase tracking-wider">
                                        {user.role === 'super_admin' ? t("admin") : user.role === 'blogger' ? t("blogger") : t("user_role")}
                                    </span>
                                </div>
                            </div>
                        </div>
                        <Button variant="ghost" size="icon" className="rounded-full" onClick={() => navigate("/profile")}>
                            <ExternalLink className="h-5 w-5 text-muted-foreground" />
                        </Button>
                    </div>
                )}

                <div className="bg-card rounded-xl border border-border overflow-hidden divide-y divide-border mx-4 md:mx-0">
                    {/* Account Section */}
                    <SectionHeader title={t("account_section")} />
                    <SettingItem
                        icon={User}
                        label={t("edit_profile")}
                        description={t("profile_edit_desc")}
                        onClick={() => navigate("/profile/edit")}
                    />

                    {/* Telegram Integration */}
                    <div onClick={() => navigate("/telegram")} className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50 transition-colors">
                        <div className="flex items-center gap-4">
                            <div className="p-2 rounded-lg bg-[#229ED9]/10">
                                <MessageCircle className="h-5 w-5 text-[#229ED9]" />
                            </div>
                            <div>
                                <p className="font-medium text-sm">{t("telegram_hub")}</p>
                                <p className="text-xs text-muted-foreground">
                                    {telegramUser ? `${t("telegram_connected")}: @${telegramUser.telegram_username || telegramUser.first_name}` : t("telegram_connect_desc")}
                                </p>
                            </div>
                        </div>
                        {telegramUser ? (
                            <span className="text-xs font-bold text-green-500 bg-green-500/10 px-2 py-1 rounded-full">{t("telegram_connected")}</span>
                        ) : (
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        )}
                    </div>
                    <SettingItem
                        icon={Lock}
                        label={t("security")}
                        description={t("security_desc")}
                        onClick={() => setPasswordDialogOpen(true)}
                    />
                    <SettingItem
                        icon={Shield}
                        label={t("privacy")}
                        description={t("privacy_desc")}
                        onClick={() => navigate("/blocked")}
                    />

                    {/* App Settings Section */}
                    <SectionHeader title={t("app_settings")} />

                    {/* Currency Setting */}
                    <div
                        onClick={() => { setCurrencyDialogOpen(true); if (Object.keys(rates).length === 0) fetchRates(); }}
                        className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50 transition-colors"
                    >
                        <div className="flex items-center gap-4">
                            <div className="p-2 rounded-lg bg-emerald-500/10">
                                <DollarSign className="h-5 w-5 text-emerald-500" />
                            </div>
                            <div>
                                <p className="font-medium text-sm">{t("currency")}</p>
                                <p className="text-xs text-muted-foreground">
                                    {ratesDate ? `${t("currency_updated")}: ${ratesDate}` : t("cbu_rate")}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full">
                                {selectedCurrency} {getCurrencySymbol(selectedCurrency)}
                            </span>
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                        </div>
                    </div>
                    <SettingItem
                        icon={Moon}
                        label={t("dark_mode")}
                        description={t("theme")}
                        rightElement={
                            <Switch
                                checked={theme === "dark"}
                                onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
                            />
                        }
                    />
                    <SettingItem
                        icon={Bell}
                        label={t("notifications", "Bildirishnomalar")}
                        description={t("push_notifications", "Push bildirishnomalar")}
                        rightElement={
                            <Switch
                                checked={notifications}
                                onCheckedChange={setNotifications}
                            />
                        }
                    />
                    <SettingItem
                        icon={Smartphone}
                        label={t("biometrics", "Biometriya")}
                        description={t("biometrics_desc", "FaceID yoki Barmoq izi")}
                        rightElement={
                            <Switch
                                checked={biometrics}
                                onCheckedChange={setBiometrics}
                            />
                        }
                    />
                    <SettingItem
                        icon={Languages}
                        label={t("language")}
                        description={t("language_description", "Ilova tilini tanlang")}
                        rightElement={
                            <div className="flex items-center gap-1 text-xs font-bold text-primary">
                                {language === "uz" ? "O'zbekcha" : language === "ru" ? "Русский" : "English"}
                                <ChevronRight className="h-4 w-4" />
                            </div>
                        }
                        onClick={() => setLangDialogOpen(true)}
                    />

                    {/* Storage Section */}
                    <SectionHeader title={t("cache_desc")} />
                    <SettingItem
                        icon={Database}
                        label={t("cache_clear")}
                        description={t("cache_desc")}
                        rightElement={<Trash2 className="h-4 w-4 text-muted-foreground" />}
                        onClick={handleClearCache}
                    />

                    {/* Partnership Section */}
                    <SectionHeader title={t("partnership")} />
                    {user?.role !== 'seller' && user?.role !== 'super_admin' && (
                        <SettingItem
                            icon={ShoppingBag}
                            label={t("become_seller")}
                            description={t("become_seller_desc")}
                            onClick={() => navigate("/apply/seller")}
                        />
                    )}
                    {user?.role !== 'blogger' && user?.role !== 'super_admin' && (
                        <SettingItem
                            icon={Film}
                            label={t("become_blogger")}
                            description={t("become_blogger_desc")}
                            onClick={() => navigate("/apply/blogger")}
                        />
                    )}

                    {/* Support Section */}
                    <SectionHeader title={t("support")} />
                    <SettingItem
                        icon={HelpCircle}
                        label={t("help_center")}
                        description={t("faq")}
                        onClick={() => setHelpDialogOpen(true)}
                    />
                    <SettingItem
                        icon={Info}
                        label={t("about_app")}
                        description={`${t("app_version")}: 1.0.4 (stable)`}
                        onClick={() => toast.info(t("about_app_toast", "House Mobile v1.0.4. Barcha huquqlar himoyalangan."))}
                    />

                    {/* Sessions Section */}
                    <SectionHeader title={t("session")} />
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <div>
                                <SettingItem
                                    icon={LogOut}
                                    label={t("logout")}
                                    danger
                                    rightElement={null}
                                />
                            </div>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>{t("logout_confirm")}</AlertDialogTitle>
                                <AlertDialogDescription>
                                    {t("logout_confirm_desc")}
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                                <AlertDialogAction onClick={handleLogout} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                    {t("logout")}
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>

                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <div>
                                <SettingItem
                                    icon={UserMinus}
                                    label={t("delete_account")}
                                    danger
                                    description={t("delete_account_desc")}
                                    rightElement={null}
                                />
                            </div>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle className="text-destructive">{t("delete_account")}?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    {t("delete_account_warning", "Barcha ma'lumotlaringiz, postlaringiz va mahsulotlaringiz butunlay o'chirib tashlanadi. Bu amalni ortga qaytarib bo'lmaydi!")}
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                                <AlertDialogAction onClick={() => toast.error(t("admin_only_action", "Xavfsizlik yuzasidan bu amal faqat admin orqali amalga oshiriladi"))} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                    {t("delete")}
                                </AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </div>

                <div className="mt-8 text-center pb-12">
                    <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-widest opacity-50">
                        Made with ❤️ by House Mobile Team
                    </p>
                </div>
            </div>

            {/* Password Change Dialog */}
            <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>{t("change_password")}</DialogTitle>
                        <DialogDescription>
                            {t("change_password_desc")}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="new-password">{t("new_password")}</Label>
                            <Input
                                id="new-password"
                                type="password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder="******"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="confirm-password">{t("confirm_password_label")}</Label>
                            <Input
                                id="confirm-password"
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder="******"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setPasswordDialogOpen(false)}>{t("cancel")}</Button>
                        <Button onClick={handleUpdatePassword} disabled={isUpdatingPassword}>
                            {isUpdatingPassword ? `${t("loading")}...` : t("save")}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Help Center Dialog */}
            <Dialog open={helpDialogOpen} onOpenChange={setHelpDialogOpen}>
                <DialogContent className="sm:max-w-[500px] max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>{t("help_center")}</DialogTitle>
                        <DialogDescription>
                            {t("questions_title")}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-4">
                        <Accordion type="single" collapsible className="w-full">
                            <AccordionItem value="item-1">
                                <AccordionTrigger>{t("how_to_become_seller")}</AccordionTrigger>
                                <AccordionContent>
                                    {t("how_to_become_seller_ans")}
                                </AccordionContent>
                            </AccordionItem>
                            <AccordionItem value="item-2">
                                <AccordionTrigger>{t("how_to_return")}</AccordionTrigger>
                                <AccordionContent>
                                    {t("how_to_return_ans")}
                                </AccordionContent>
                            </AccordionItem>
                            <AccordionItem value="item-3">
                                <AccordionTrigger>{t("what_is_house_mobile")}</AccordionTrigger>
                                <AccordionContent>
                                    {t("what_is_house_mobile_ans")}
                                </AccordionContent>
                            </AccordionItem>
                            <AccordionItem value="item-4">
                                <AccordionTrigger>{t("payment_security_q")}</AccordionTrigger>
                                <AccordionContent>
                                    {t("payment_security_ans")}
                                </AccordionContent>
                            </AccordionItem>
                        </Accordion>

                        <div className="mt-8 p-4 bg-primary/5 rounded-xl border border-primary/10">
                            <p className="text-sm font-semibold mb-2">{t("more_questions")}</p>
                            <p className="text-xs text-muted-foreground mb-4">{t("support_team_ready")}</p>
                            <Button className="w-full" variant="outline" onClick={() => window.open('https://t.me/house_mobile_support', '_blank')}>
                                {t("contact_telegram")}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
            {/* Language Selection Dialog */}
            <Dialog open={langDialogOpen} onOpenChange={setLangDialogOpen}>
                <DialogContent className="sm:max-w-[420px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Languages className="h-5 w-5 text-primary" />
                            {t("select_language", "Tilni tanlang")}
                        </DialogTitle>
                    </DialogHeader>
                    <div className="space-y-2 py-4">
                        {[
                            { code: "uz", name: "O'zbekcha", flag: "🇺🇿" },
                            { code: "ru", name: "Русский", flag: "🇷🇺" },
                            { code: "en", name: "English", flag: "🇺🇸" }
                        ].map((lang) => (
                            <button
                                key={lang.code}
                                onClick={() => {
                                    setLanguage(lang.code);
                                    setLangDialogOpen(false);
                                    toast.success(t("language_changed", { lang: lang.name }));
                                }}
                                className={cn(
                                    "w-full flex items-center justify-between p-4 rounded-xl border transition-all",
                                    language === lang.code
                                        ? "bg-primary/10 border-primary text-primary"
                                        : "border-border hover:bg-muted"
                                )}
                            >
                                <div className="flex items-center gap-3">
                                    <span className="text-xl">{lang.flag}</span>
                                    <span className="font-bold">{lang.name}</span>
                                </div>
                                {language === lang.code && <Check className="h-4 w-4" />}
                            </button>
                        ))}
                    </div>
                </DialogContent>
            </Dialog>

            {/* Currency Selection Dialog */}
            <Dialog open={currencyDialogOpen} onOpenChange={setCurrencyDialogOpen}>
                <DialogContent className="sm:max-w-[420px] max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <DollarSign className="h-5 w-5 text-emerald-500" />
                            {t("select_currency")}
                        </DialogTitle>
                    </DialogHeader>

                    <div className="py-2">
                        <div className="flex items-center justify-between mb-4 px-1">
                            <p className="text-xs text-muted-foreground">
                                {ratesDate
                                    ? t("currency_updated_at", { time: ratesDate })
                                    : t("cbu_reference")}
                            </p>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 rounded-full"
                                onClick={() => fetchRates()}
                                disabled={isFetchingRates}
                                title={t("refresh_rates")}
                            >
                                <RefreshCw className={`h-3.5 w-3.5 ${isFetchingRates ? "animate-spin" : ""}`} />
                            </Button>
                        </div>

                        <div className="space-y-1.5">
                            {POPULAR_CURRENCIES.map((cur) => {
                                const isSelected = selectedCurrency === cur.code;
                                const rate = rates[cur.code];
                                const rateText = cur.code === "UZS"
                                    ? t("base_currency")
                                    : rate
                                        ? `1 ${cur.code} = ${Math.round(rate).toLocaleString("uz-UZ")} ${t("currency_unit")}`
                                        : isFetchingRates ? t("loading") : t("rate_not_available");

                                return (
                                    <button
                                        key={cur.code}
                                        onClick={() => {
                                            setSelectedCurrency(cur.code);
                                            toast.success(t("currency_changed", { code: cur.code }));
                                            setCurrencyDialogOpen(false);
                                        }}
                                        className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all ${isSelected
                                            ? "bg-emerald-500/10 border border-emerald-500/30"
                                            : "hover:bg-muted/50 border border-transparent"
                                            }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="text-xl">{cur.flag}</span>
                                            <div className="text-left">
                                                <p className={`text-sm font-semibold ${isSelected ? "text-emerald-600 dark:text-emerald-400" : ""}`}>
                                                    {cur.code} — {cur.symbol}
                                                </p>
                                                <p className="text-xs text-muted-foreground">{t(cur.name)}</p>
                                                <p className="text-[10px] text-muted-foreground/70">{rateText}</p>
                                            </div>
                                        </div>
                                        {isSelected && (
                                            <Check className="h-4 w-4 text-emerald-500 shrink-0" />
                                        )}
                                    </button>
                                );
                            })}
                        </div>

                        <p className="text-[10px] text-muted-foreground/60 text-center mt-4 px-2">
                            {t("cbu_disclaimer")}
                        </p>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}



