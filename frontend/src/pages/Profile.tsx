import { useMemo, useState, useRef } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { BottomNav } from "@/components/layout/BottomNav";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { useTheme } from "next-themes";
import {
  Settings,
  Grid,
  Play,
  Edit,
  Camera,
  Trash2,
  Heart,
  Eye,
  MoreVertical,
  Plus,
  Instagram,
  Facebook,
  Send as SendIcon,
  Newspaper,
  Film,
  LayoutDashboard,
  Menu,
  Gift,
  ShoppingBag,
  History,
  LogOut,
  Share2,
  ArrowRight,
  Wallet,
  Palette,
  Sun,
  Moon,
  Monitor
} from "lucide-react";
import { postService } from "@/services/api/posts";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { productService } from "@/services/api/products";
import { socialService } from "@/services/api/social";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import { BioDisplay } from "@/components/shared/BioDisplay";
import UserBadges from "@/components/profile/UserBadges";
import { useAiChatStore } from "@/store/aiChatStore";

export default function Profile() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const isAiChatOpen = useAiChatStore((s) => s.isOpen);
  const { theme, setTheme } = useTheme();


  const { data: userProducts = [], isLoading: isLoadingProducts } = useQuery({
    queryKey: ["user-products", user?.id],
    queryFn: () => productService.getProductsByUserId(user?.id || ""),
    enabled: !!user?.id,
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  });

  const { data: userStats } = useQuery({
    queryKey: ["user-stats", user?.id],
    queryFn: () => socialService.getStats(user?.id || ""),
    enabled: !!user?.id,
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  });

  const { data: userNewsPosts = [] } = useQuery({
    queryKey: ["user-news-posts", user?.id],
    queryFn: () => postService.getPostsByUserId(user?.id || ""),
    enabled: !!user?.id && (user.role === 'super_admin' || user.role === 'blogger'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => productService.deleteProduct(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-products", user?.id] });
      toast.success(t("success_deleted"));
    },
    onError: (err: Error) => toast.error(err.message || t("error")),
  });



  const reelProducts = useMemo(() => userProducts.filter((p) => p.videoUrl), [userProducts]);

  // Check if profile is complete or onboarding skipped
  const isProfileComplete = useMemo(() => {
    if (!user) return false;
    // Onboarding tugatilgan bo'lsa yoki skip qilingan bo'lsa banner chiqmaydi
    return !!user.onboardingCompleted;
  }, [user]);

  const [sheetOpen, setSheetOpen] = useState(false);
  const touchStartY = useRef(0);
  const touchCurrentY = useRef(0);

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-0 pt-12 uppercase-none">
      {!isAiChatOpen && <BottomNav />}



      <main className="max-w-4xl mx-auto pt-2 md:pt-8 px-4">
        {/* Mobile View — Instagram Style */}
        <div className="md:hidden">
          {/* Row 1: Avatar + Stats */}
          <div className="flex items-center px-4 pt-2 pb-3 gap-5">
            <div className="relative shrink-0">
              <Avatar className="h-[86px] w-[86px] border border-border/30">
                <AvatarImage src={user.avatarUrl} alt={user.name} />
                <AvatarFallback className="text-2xl bg-zinc-100 dark:bg-zinc-800">
                  {user.name?.charAt(0)?.toUpperCase() || "U"}
                </AvatarFallback>
              </Avatar>
              <Button
                size="icon"
                className="absolute bottom-0 right-0 h-6 w-6 rounded-full border-2 border-background bg-blue-500 hover:bg-blue-600 text-white shadow-none"
                onClick={() => navigate("/upload")}
              >
                <Plus className="h-3 w-3" strokeWidth={3} />
              </Button>
            </div>

            {/* Stats */}
            <div className="flex flex-1 justify-around items-center">
              <div className="flex flex-col items-center gap-0.5">
                <span className="font-bold text-[17px] leading-tight">{userProducts.length}</span>
                <span className="text-[12px] text-muted-foreground">{t("posts")}</span>
              </div>
              <div className="flex flex-col items-center gap-0.5 cursor-pointer">
                <span className="font-bold text-[17px] leading-tight">{userStats?.followers || 0}</span>
                <span className="text-[12px] text-muted-foreground">{t("followers")}</span>
              </div>
              <div className="flex flex-col items-center gap-0.5 cursor-pointer">
                <span className="font-bold text-[17px] leading-tight">{userStats?.following || 0}</span>
                <span className="text-[12px] text-muted-foreground">{t("following_stat")}</span>
              </div>
            </div>
          </div>

          {/* Profile Info */}
          <div className="px-4 pb-3 space-y-1.5">
            {/* Full name */}
            <p className="font-semibold text-[14px] leading-tight">{user.name}</p>

            {/* Role badge */}
            {user.role === 'super_admin' && (
              <span className="inline-flex items-center gap-1 text-[11px] bg-primary/10 text-primary px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
                <VerifiedBadge size={11} />
                {t("admin")}
              </span>
            )}
            {user.role === 'blogger' && (
              <span className="inline-flex items-center gap-1 text-[11px] bg-amber-500/10 text-amber-600 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
                <VerifiedBadge size={11} />
                {t("blogger")}
              </span>
            )}
            {user.role === 'seller' && (
              <span className="inline-flex items-center gap-1 text-[11px] bg-blue-500/10 text-blue-600 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
                <VerifiedBadge size={11} />
                {t("seller")}
              </span>
            )}

            {/* Username below role */}
            <p className="text-[13px] text-muted-foreground font-medium">
              @{user.username || user.name?.split(' ')[0]?.toLowerCase()}
            </p>

            <UserBadges userId={user.id} className="my-1" size="sm" />

            {/* Bio */}
            {user.bio && (
              <div className="text-[13px] leading-snug whitespace-pre-wrap break-words text-foreground/90">
                {user.bio}
              </div>
            )}

            {/* Address */}
            {user.address && (
              <p className="text-[13px] text-blue-500 font-medium">{user.address}</p>
            )}

            {/* Social links */}
            {(user.telegram || user.instagram) && (
              <div className="flex gap-4 pt-0.5">
                {user.telegram && (
                  <a href={`https://t.me/${user.telegram.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-[13px] text-blue-500 font-medium hover:opacity-70 transition-opacity">
                    <SendIcon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{user.telegram.replace('@', '')}</span>
                  </a>
                )}
                {user.instagram && (
                  <a href={`https://instagram.com/${user.instagram}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-[13px] text-blue-500 font-medium hover:opacity-70 transition-opacity">
                    <Instagram className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                    <span>{user.instagram}</span>
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Action Buttons — Instagram style */}
          <div className="flex gap-2 px-4 pb-5">
            <Button
              variant="secondary"
              className="flex-1 h-8 text-[13px] font-semibold bg-muted hover:bg-muted/80 rounded-lg transition-all active:scale-95"
              onClick={() => navigate("/profile/edit")}
            >
              {t("edit_profile")}
            </Button>
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="secondary"
                  className="flex-1 h-8 text-[13px] font-semibold bg-muted hover:bg-muted/80 rounded-lg transition-all active:scale-95"
                  onClick={() => setSheetOpen(true)}
                >
                  {t("management")}
                </Button>
              </SheetTrigger>
              <SheetContent
                side="bottom"
                className="rounded-t-[32px] px-0 pb-10 border-none bg-[#111827] shadow-[0_-20px_80px_rgba(0,0,0,0.6)] max-h-[90vh] overflow-y-auto"
                onTouchStart={(e) => { touchStartY.current = e.touches[0].clientY; touchCurrentY.current = e.touches[0].clientY; }}
                onTouchMove={(e) => { touchCurrentY.current = e.touches[0].clientY; }}
                onTouchEnd={() => { if (touchCurrentY.current - touchStartY.current > 80) setSheetOpen(false); }}
              >
                {/* Drag Handle */}
                <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto mb-6 mt-3" />

                {/* Header */}
                <div className="px-6 mb-8 text-left">
                  <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-3">
                    {t("services")}
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  </h2>
                  <p className="text-zinc-300 text-sm font-medium mt-1">{t("manage_services_desc")}</p>
                </div>

                <div className="px-6 space-y-8">
                  {/* Primary Actions (Dashboard for special roles) */}
                  {(user.role === 'super_admin' || user.role === 'seller') && (
                    <div className="space-y-3">
                      <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-[0.2em] ml-1">{t("management")}</p>
                      {(user.role === 'super_admin') && (
                        <Button
                          variant="ghost"
                          className="w-full flex items-center justify-between p-5 h-20 rounded-2xl bg-primary/10 border border-primary/20 hover:bg-primary/20 transition-all active:scale-[0.98] group"
                          onClick={() => navigate("/admin")}
                        >
                          <div className="flex items-center gap-4">
                            <div className="p-3 rounded-xl bg-primary/20 text-primary group-hover:scale-110 transition-transform">
                              <LayoutDashboard className="h-6 w-6" />
                            </div>
                            <div className="text-left">
                              <span className="block text-base font-bold text-white">{t("admin_management")}</span>
                              <span className="block text-xs text-primary/70">{t("system_management_desc")}</span>
                            </div>
                          </div>
                          <ArrowRight className="h-5 w-5 text-primary opacity-50 group-hover:translate-x-1 transition-transform" />
                        </Button>
                      )}
                      {user.role === 'seller' && (
                        <Button
                          variant="ghost"
                          className="w-full flex items-center justify-between p-5 h-20 rounded-2xl bg-blue-500/10 border border-blue-500/20 hover:bg-blue-500/20 transition-all active:scale-[0.98] group"
                          onClick={() => navigate("/seller/dashboard")}
                        >
                          <div className="flex items-center gap-4">
                            <div className="p-3 rounded-xl bg-blue-500/20 text-blue-500 group-hover:scale-110 transition-transform">
                              <LayoutDashboard className="h-6 w-6" />
                            </div>
                            <div className="text-left">
                              <span className="block text-base font-bold text-white">{t("seller_panel")}</span>
                              <span className="block text-xs text-blue-400/70">{t("manage_products_desc")}</span>
                            </div>
                          </div>
                          <ArrowRight className="h-5 w-5 text-blue-500 opacity-50 group-hover:translate-x-1 transition-transform" />
                        </Button>
                      )}
                    </div>
                  )}

                  {/* Service Grid */}
                  <div className="space-y-3">
                    <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-[0.2em] ml-1">{t("services")}</p>
                    <div className="grid grid-cols-2 gap-3 pb-2">
                      {/* Affiliate CTA Card */}
                      <div
                        className="col-span-2 flex items-center justify-between p-5 bg-gradient-to-r from-primary/20 to-purple-500/10 border border-primary/20 rounded-2xl cursor-pointer hover:bg-primary/25 transition-all active:scale-[0.98]"
                        onClick={() => navigate("/referral")}
                      >
                        <div>
                          <span className="block text-[10px] font-bold text-primary/80 uppercase tracking-widest mb-1">{t("affiliate_program")}</span>
                          <span className="block text-sm font-bold text-white">{t("affiliate_desc")} →</span>
                        </div>
                        <div className="p-3 rounded-xl bg-primary/20 text-primary">
                          <Gift className="h-6 w-6" />
                        </div>
                      </div>

                      {[
                        { label: t("referral_hub"), desc: t("get_bonuses"), icon: Gift, color: "blue", path: "/referral" },
                        ...(user.role === 'seller' ? [{ label: t("wallet"), desc: t("sales"), icon: Wallet, color: "emerald", path: "/seller/wallet" }] : []),
                        { label: t("orders"), desc: t("order_status"), icon: ShoppingBag, color: "emerald", path: "/my-orders" },
                        { label: t("favorites"), desc: t("saved"), icon: Heart, color: "pink", path: "/favorites" },
                        { label: t("history_item"), desc: t("views_stat"), icon: History, color: "amber", path: "/history" },
                        { label: t("settings"), desc: t("edit_profile"), icon: Settings, color: "zinc", path: "/settings" },
                        {
                          label: t("share"),
                          desc: t("copy_link"),
                          icon: Share2,
                          color: "purple",
                          action: () => {
                            navigator.clipboard.writeText(window.location.href);
                            toast.success(t("copied"));
                          }
                        }
                      ].map((item, idx) => (
                        <Button
                          key={idx}
                          variant="ghost"
                          className="flex flex-col items-start justify-between p-4 h-32 rounded-2xl bg-white/[0.07] border border-white/[0.08] hover:bg-white/[0.12] transition-all active:scale-95 group"
                          onClick={() => item.action ? item.action() : navigate(item.path)}
                        >
                          <div className={cn(
                            "p-3 rounded-xl transition-all group-hover:scale-110",
                            item.color === 'blue' && "bg-blue-500/10 text-blue-400",
                            item.color === 'emerald' && "bg-emerald-500/10 text-emerald-400",
                            item.color === 'pink' && "bg-pink-500/10 text-pink-400",
                            item.color === 'amber' && "bg-amber-500/10 text-amber-400",
                            item.color === 'zinc' && "bg-zinc-500/10 text-zinc-400",
                            item.color === 'purple' && "bg-purple-500/10 text-purple-400",
                          )}>
                            <item.icon className="h-6 w-6" />
                          </div>
                          <div className="text-left">
                            <span className="block text-[14px] font-bold text-white">{item.label}</span>
                            <span className="block text-[10px] text-zinc-400 font-medium">{item.desc}</span>
                          </div>
                        </Button>
                      ))}
                    </div>
                  </div>

                  {/* Theme Toggle */}
                  <div className="space-y-3">
                    <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-[0.2em] ml-1">Mavzu</p>
                    <div className="flex items-center gap-3 p-4 rounded-2xl bg-white/[0.07] border border-white/[0.08]">
                      <div className="p-3 rounded-xl bg-purple-500/10 text-purple-400">
                        <Palette className="h-5 w-5" />
                      </div>
                      <div className="flex-1 flex gap-1.5">
                        {[
                          { value: "system", label: "Tizim", icon: Monitor },
                          { value: "light", label: "Yorug'", icon: Sun },
                          { value: "dark", label: "Qorong'u", icon: Moon },
                        ].map((opt) => (
                          <button
                            key={opt.value}
                            onClick={() => setTheme(opt.value)}
                            className={cn(
                              "flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl text-xs font-bold transition-all",
                              theme === opt.value
                                ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                                : "text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                            )}
                          >
                            <opt.icon className="h-3.5 w-3.5" />
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Logout Section */}
                  <div className="pt-2">
                    <Button
                      variant="ghost"
                      className="w-full flex items-center justify-between px-6 h-16 rounded-2xl bg-red-500/5 hover:bg-red-500/10 text-red-400 transition-all active:scale-[0.98] border border-red-500/10 group"
                      onClick={() => {
                        useAuthStore.getState().logout();
                        navigate("/auth");
                      }}
                    >
                      <div className="flex items-center gap-4">
                        <div className="p-2.5 rounded-xl bg-red-500/10">
                          <LogOut className="h-5 w-5" />
                        </div>
                        <span className="text-base font-bold">{t("logout")}</span>
                      </div>
                      <div className="p-2 rounded-full border border-red-500/20 group-hover:translate-x-1 transition-transform">
                        <ArrowRight className="h-4 w-4 opacity-50" />
                      </div>
                    </Button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
            <Button
              variant="secondary"
              className="h-8 w-8 p-0 bg-muted hover:bg-muted/80 rounded-lg transition-all active:scale-95 shrink-0"
              onClick={() => {
                navigator.clipboard.writeText(window.location.href);
                toast.success(t("copied"));
              }}
            >
              <Share2 className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Desktop Profile Info Section */}
        <div className="hidden md:flex flex-col md:flex-row items-start gap-4 md:gap-8 mb-6 md:mb-10">
          {/* Avatar */}
          <div className="relative mx-auto md:mx-0">
            <Avatar size="xl" borderColor="white" className="md:h-32 md:w-32 lg:h-40 lg:w-40">
              <AvatarImage src={user.avatarUrl} alt={user.name} />
              <AvatarFallback>
                {user.name?.charAt(0)?.toUpperCase() || "U"}
              </AvatarFallback>
            </Avatar>
            <Button
              size="icon"
              variant="secondary"
              className="absolute bottom-0 right-0 h-8 w-8 md:h-9 md:w-9 rounded-full border-2 border-background shadow-md hover:scale-110 transition-transform"
              onClick={() => navigate("/profile/edit")}
            >
              <Camera className="h-4 w-4" />
            </Button>
          </div>

          {/* Profile Info */}
          <div className="flex-1 w-full md:w-auto space-y-4">
            {/* Username and Actions */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
              <div className="flex-1 min-w-0 flex items-center flex-nowrap gap-2">
                <h1 className="text-xl md:text-2xl lg:text-3xl font-light text-foreground truncate">
                  {user.username || user.name?.split(' ')[0] || "username"}
                </h1>
                {(user.role === 'super_admin' || user.role === 'blogger' || user.role === 'seller') && (
                  <VerifiedBadge size={22} className="shrink-0" />
                )}
              </div>
              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                {(user.role === 'super_admin' || user.role === 'seller') && (
                  <Button
                    size="sm"
                    className="flex-1 sm:flex-none h-10 font-bold px-6 bg-primary hover:bg-primary/90 text-primary-foreground gap-2 shadow-lg shadow-primary/20 rounded-xl transition-all"
                    onClick={() => navigate(user.role === 'seller' ? "/seller/dashboard" : "/admin")}
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    {t("management")}
                  </Button>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 sm:flex-none h-10 font-bold px-5 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded-xl transition-all"
                  onClick={() => navigate("/profile/edit")}
                >
                  <Edit className="h-4 w-4 mr-2" />
                  {t("edit_profile")}
                </Button>

                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 bg-zinc-100 dark:bg-zinc-900 rounded-xl hover:scale-110 active:scale-95 transition-all"
                  onClick={() => navigate("/settings")}
                >
                  <Settings className="h-4 w-4 opacity-70" />
                </Button>
              </div>
            </div>

            {/* Stats - Desktop */}
            <div className="hidden md:flex items-center gap-10">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-base">{userProducts.length}</span>
                <span className="text-sm text-foreground">{t("posts")}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-base">{userStats?.followers || 0}</span>
                <span className="text-sm text-foreground">{t("followers")}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-base">{userStats?.following || 0}</span>
                <span className="text-sm text-foreground">{t("following_stat")}</span>
              </div>
            </div>

            {/* Stats - Mobile */}
            <div className="flex md:hidden items-center justify-around border-y border-border py-3">
              <div className="flex flex-col items-center gap-0.5">
                <span className="font-semibold text-base">{userProducts.length}</span>
                <span className="text-xs text-muted-foreground">{t("posts")}</span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <span className="font-semibold text-base">{userStats?.followers || 0}</span>
                <span className="text-xs text-muted-foreground">{t("followers")}</span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <span className="font-semibold text-base">{userStats?.following || 0}</span>
                <span className="text-xs text-muted-foreground">{t("following_stat")}</span>
              </div>
            </div>

            {/* Bio and Name */}
            <div className="space-y-1">
              <p className="font-semibold text-sm md:text-base">{user.name || t("full_name")}</p>
              <UserBadges userId={user.id} className="my-2" />
              <BioDisplay bio={user.bio || ""} maxLines={3} className="text-sm leading-relaxed" />
              {user.phone && (
                <p className="text-sm text-muted-foreground mt-1">
                  📱 {user.phone}
                </p>
              )}
              {user.address && (
                <p className="text-sm text-muted-foreground">
                  📍 {user.address}
                </p>
              )}
              <div className="flex gap-3 mt-2">
                {user.telegram && (
                  <a href={`https://t.me/${user.telegram.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:scale-110 transition-transform">
                    <SendIcon className="h-4 w-4" />
                  </a>
                )}
                {user.instagram && (
                  <a href={`https://instagram.com/${user.instagram}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:scale-110 transition-transform">
                    <Instagram className="h-4 w-4" />
                  </a>
                )}
                {user.facebook && (
                  <a href={user.facebook.startsWith('http') ? user.facebook : `https://facebook.com/${user.facebook}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:scale-110 transition-transform">
                    <Facebook className="h-4 w-4" />
                  </a>
                )}
              </div>
            </div>

            {/* Complete Profile Button */}
            {!isProfileComplete && (
              <Button
                onClick={() => navigate("/onboarding")}
                className="w-full sm:w-auto bg-primary hover:bg-primary/90 text-primary-foreground font-semibold h-9 px-6 shadow-sm rounded-xl"
              >
                {t("complete_profile")}
              </Button>
            )}
          </div>
        </div>

        {/* Premium Action Tabs */}
        <Tabs defaultValue="posts" className="w-full mt-2">
          <TabsList className="relative w-full flex h-12 bg-transparent border-t border-border/40 p-0 rounded-none overflow-hidden">
            <TabsTrigger
              value="posts"
              className="flex-1 h-full rounded-none data-[state=active]:text-foreground text-zinc-400 font-bold transition-all relative group"
            >
              <Grid className="h-[22px] w-[22px] group-hover:scale-110 transition-transform" strokeWidth={2.5} />
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-foreground scale-x-0 group-data-[state=active]:scale-x-100 transition-transform origin-center" />
            </TabsTrigger>

            {(user.role === 'super_admin' || user.role === 'blogger') && (
              <TabsTrigger
                value="news"
                className="flex-1 h-full rounded-none data-[state=active]:text-foreground text-zinc-400 font-bold transition-all relative group"
              >
                <Newspaper className="h-[22px] w-[22px] group-hover:scale-110 transition-transform" strokeWidth={2.5} />
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-foreground scale-x-0 group-data-[state=active]:scale-x-100 transition-transform origin-center" />
              </TabsTrigger>
            )}

            <TabsTrigger
              value="reels"
              className="flex-1 h-full rounded-none data-[state=active]:text-foreground text-zinc-400 font-bold transition-all relative group"
            >
              <Play className="h-6 w-6 group-hover:scale-110 transition-transform" strokeWidth={2.5} />
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-foreground scale-x-0 group-data-[state=active]:scale-x-100 transition-transform origin-center" />
            </TabsTrigger>
          </TabsList>

          <TabsContent value="posts" className="mt-0.5">
            {isLoadingProducts ? (
              <div className="grid grid-cols-3 gap-0.5">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
                  <div key={i} className="aspect-square bg-zinc-100 dark:bg-zinc-900 animate-pulse" />
                ))}
              </div>
            ) : userProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 text-center space-y-5 px-6">
                <div className="w-20 h-20 rounded-full border-2 border-zinc-200 dark:border-zinc-800 flex items-center justify-center">
                  <Camera className="h-8 w-8 text-zinc-400" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-xl font-black">{t("no_posts_yet")}</h3>
                  <p className="text-sm text-zinc-500 max-w-[240px]">{t("upload_first_product")}</p>
                </div>
                <Button
                  onClick={() => navigate("/upload")}
                  className="rounded-xl font-bold px-8 h-11 bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                >
                  {t("upload")}
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-0.5 pb-24">
                {userProducts.map((product) => (
                  <motion.div
                    key={product.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="relative aspect-square group bg-zinc-100 dark:bg-zinc-900 overflow-hidden cursor-pointer"
                    onClick={() => navigate(`/product/${product.id}`)}
                  >
                    <img
                      src={product.images[0]}
                      className="h-full w-full object-cover cursor-pointer"
                      alt={product.title}
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="flex gap-6 text-white font-bold text-xs md:text-sm">
                        <div className="flex items-center gap-1">
                          <Heart className="h-4 w-4 md:h-5 md:w-5 fill-white" /> {product.likes_count || 0}
                        </div>
                        <div className="flex items-center gap-1">
                          <Eye className="h-4 w-4 md:h-5 md:w-5" /> {product.views || 0}
                        </div>
                      </div>
                    </div>

                    {/* Management Menu */}
                    <div className="absolute top-1 right-1">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full bg-black/20 backdrop-blur-md border-none text-white hover:bg-black/40" onClick={(e) => e.stopPropagation()}>
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-32">
                          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/upload?edit=${product.id}`); }}>
                            <Edit className="h-4 w-4 mr-2" /> {t("edit")}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm(t("delete_confirm"))) {
                                deleteMutation.mutate(product.id);
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4 mr-2" /> {t("delete")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="news" className="mt-1">
            {userNewsPosts.length === 0 ? (
              <div className="py-20 text-center text-muted-foreground flex flex-col items-center gap-4">
                <Newspaper className="h-12 w-12 opacity-20" />
                <p>{t("news_no_items")}</p>
                {user.role === 'super_admin' && (
                  <Button onClick={() => navigate("/admin/news")} variant="outline" size="sm">
                    {t("add_news")}
                  </Button>
                )}
                {user.role === 'blogger' && (
                  <Button onClick={() => navigate("/upload")} variant="outline" size="sm">
                    {t("add_news")}
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-0.5 pb-20">
                {userNewsPosts.map((post) => (
                  <div
                    key={post.id}
                    className="relative aspect-square group bg-zinc-100 dark:bg-zinc-900 overflow-hidden cursor-pointer"
                    onClick={() => navigate(`/post/${post.id}`)}
                  >
                    {post.mediaUrl ? (
                      post.mediaType === 'video' ? (
                        <video src={post.mediaUrl} className="h-full w-full object-cover" />
                      ) : (
                        <img
                          src={post.mediaUrl}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                          alt="news content"
                        />
                      )
                    ) : (
                      <div className="h-full w-full flex items-center justify-center bg-muted p-2 text-xs text-center">
                        {post.content.slice(0, 50)}...
                      </div>
                    )}

                    <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <div className="flex gap-4 text-white font-bold text-xs">
                        <div className="flex items-center gap-1"><Eye className="h-4 w-4 fill-white" /> {post.views}</div>
                      </div>
                    </div>
                    {post.mediaType === 'video' && (
                      <div className="absolute top-1 right-1 bg-black/60 rounded-full p-1">
                        <Film className="h-3 w-3 text-white" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="reels" className="mt-1">
            {reelProducts.length === 0 ? (
              <div className="py-20 text-center text-muted-foreground flex flex-col items-center gap-4">
                <Play className="h-12 w-12" />
                <p>{t("no_videos_yet")}</p>
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-0.5 md:gap-4">
                {reelProducts.map(product => (
                  <div
                    key={product.id}
                    className="aspect-[9/16] relative group cursor-pointer overflow-hidden bg-zinc-900"
                    onClick={() => navigate(`/reels?id=${product.id}`)}
                  >
                    <img src={product.images[0]} className="h-full w-full object-cover group-hover:scale-110 transition-transform" loading="lazy" decoding="async" />
                    <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100">
                      <Play className="h-8 w-8 text-white fill-white" />
                    </div>
                    {/* Management Menu for Reels */}
                    <div className="absolute top-1 right-1">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full bg-black/20 backdrop-blur-md border-none text-white hover:bg-black/40" onClick={(e) => e.stopPropagation()}>
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-32">
                          <DropdownMenuItem onClick={(e) => { e.stopPropagation(); navigate(`/upload?edit=${product.id}`); }}>
                            <Edit className="h-4 w-4 mr-2" /> {t("edit")}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (confirm(t("delete_confirm"))) {
                                deleteMutation.mutate(product.id);
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4 mr-2" /> {t("delete")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs >
      </main >
    </div >
  );
}

