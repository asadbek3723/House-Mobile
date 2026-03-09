import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { MapPin, Grid, Play, Share2, Loader2, Instagram, Send as SendIcon, Heart, Newspaper, Film, Eye, Edit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { productService } from "@/services/api/products";
import { postService } from "@/services/api/posts";
import { socialService } from "@/services/api/social";
import { notificationService } from "@/services/api/notifications";
import { useAuthStore } from "@/store/authStore";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { VerifiedBadge } from "@/components/ui/VerifiedBadge";
import { cn } from "@/lib/utils";
import { BioDisplay } from "@/components/shared/BioDisplay";
import UserBadges from "@/components/profile/UserBadges";
import { useTranslation } from "react-i18next";

export default function StoreProfile() {
    const { t } = useTranslation();
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { user: currentUser, isAuthenticated } = useAuthStore();
    const isOwnProfile = currentUser?.id === id;
    // isAdmin is reserved for future admin-specific features in this view

    const [message, setMessage] = useState("");
    const [isSending, setIsSending] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);

    const { data: profile, isLoading: profileLoading } = useQuery({
        queryKey: ["profile", id],
        queryFn: () => socialService.getProfile(id || ""),
        enabled: !!id,
    });

    const { data: stats, isLoading: statsLoading } = useQuery({
        queryKey: ["profile-stats", id],
        queryFn: () => socialService.getStats(id || ""),
        enabled: !!id,
    });

    const { data: products, isLoading: productsLoading } = useQuery({
        queryKey: ["profile-products", id],
        queryFn: () => productService.getProductsByUserId(id || ""),
        enabled: !!id,
    });

    const { data: newsPosts = [], isLoading: newsLoading } = useQuery({
        queryKey: ["profile-news", id],
        queryFn: () => postService.getPostsByUserId(id || ""),
        enabled: !!id,
    });

    const { data: followingStatus } = useQuery({
        queryKey: ["following-status", id],
        queryFn: () => socialService.isFollowing(id || ""),
        enabled: !!id && isAuthenticated && !isOwnProfile,
    });

    const followMutation = useMutation({
        mutationFn: () => socialService.follow(id || ""),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["following-status", id] });
            queryClient.invalidateQueries({ queryKey: ["profile-stats", id] });
            toast.success(t("subscribed_toast"));
        },
        onError: (err: Error) => toast.error(err.message),
    });

    const unfollowMutation = useMutation({
        mutationFn: () => socialService.unfollow(id || ""),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["following-status", id] });
            queryClient.invalidateQueries({ queryKey: ["profile-stats", id] });
            toast.success(t("unsubscribed_toast"));
        },
        onError: (err: Error) => toast.error(err.message),
    });

    const handleFollowToggle = () => {
        if (!isAuthenticated) {
            navigate("/auth");
            return;
        }
        if (followingStatus) {
            unfollowMutation.mutate();
        } else {
            followMutation.mutate();
        }
    };

    const handleSendMessage = async () => {
        if (!message.trim()) {
            toast.error(t("enter_message"));
            return;
        }

        setIsSending(true);
        try {
            await notificationService.sendNotification({
                title: `${currentUser?.name || t("user_role")} ${t("message_from")}`, // Send as current user, not Admin
                message: message.trim(),
                type: 'info',
                target: 'user',
                user_id: id,
            });
            toast.success(t("message_sent"));
            setMessage("");
            setDialogOpen(false);
        } catch (error) {
            const err = error as Error;
            toast.error(t("error") + ": " + err.message);
        } finally {
            setIsSending(false);
        }
    };

    if (profileLoading || statsLoading) {
        return (
            <div className="min-h-screen bg-background flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    if (!profile) return <div>{t("profile_not_found")}</div>;

    const reelProducts = products?.filter(p => p.videoUrl) || [];

    return (
        <div className="min-h-screen bg-background pb-20 md:pb-0 md:pt-16 uppercase-none">
            <main className="max-w-4xl mx-auto pt-14 md:pt-8 px-4 md:px-4">
                {/* Mobile Header (Unified with Profile.tsx) */}
                <div className="md:hidden">
                    <div className="flex items-center px-4 mb-3 mt-1">
                        <div className="relative mr-5 shrink-0">
                            <Avatar className="h-20 w-20 border border-border/50 ring-2 ring-background">
                                <AvatarImage src={profile.avatarUrl} alt={profile.fullName} />
                                <AvatarFallback className="text-2xl bg-zinc-100 dark:bg-zinc-800">
                                    {profile.fullName?.charAt(0)?.toUpperCase() || "U"}
                                </AvatarFallback>
                            </Avatar>
                        </div>

                        <div className="flex flex-col flex-1 gap-3 pr-2">
                            {/* Username & Badges */}
                            <div className="flex items-center flex-wrap gap-2 mt-1">
                                <p className="font-bold text-lg leading-none">{profile.username || profile.fullName?.split(' ')[0]}</p>
                                {(profile.role === 'super_admin' || profile.role === 'blogger' || profile.role === 'seller') && (
                                    <VerifiedBadge size={16} className="shrink-0" />
                                )}
                            </div>

                            <div className="flex justify-around items-center py-2 mt-1">
                                <div className="flex flex-col items-center">
                                    <span className="font-bold text-[17px] leading-tight">{stats?.posts || 0}</span>
                                    <span className="text-[13px] text-foreground/90 font-normal">{t("posts")}</span>
                                </div>
                                <div className="flex flex-col items-center">
                                    <span className="font-bold text-[17px] leading-tight">{stats?.followers || 0}</span>
                                    <span className="text-[13px] text-foreground/90 font-normal">{t("followers")}</span>
                                </div>
                                <div className="flex flex-col items-center">
                                    <span className="font-bold text-[17px] leading-tight">{stats?.following || 0}</span>
                                    <span className="text-[13px] text-foreground/90 font-normal">{t("following")}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Bio Section */}
                    <div className="px-4 mb-4 space-y-1">
                        <p className="font-semibold text-sm text-muted-foreground">{profile.fullName}</p>
                        <UserBadges userId={id!} className="my-1.5" size="sm" />
                        <BioDisplay bio={profile.bio || ""} maxLines={3} className="text-sm/snug" />
                        {profile.address && (
                            <p className="text-sm text-blue-900 dark:text-blue-100/90 font-medium flex items-center gap-0.5 mt-1">
                                {profile.address}
                            </p>
                        )}
                        <div className="flex gap-4 mt-2">
                            {profile.telegram && (
                                <a href={`https://t.me/${profile.telegram.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="text-foreground hover:opacity-70 transition-opacity">
                                    <SendIcon className="h-5 w-5" strokeWidth={1.5} />
                                </a>
                            )}
                            {profile.instagram && (
                                <a href={`https://instagram.com/${profile.instagram}`} target="_blank" rel="noopener noreferrer" className="text-foreground hover:opacity-70 transition-opacity">
                                    <Instagram className="h-5 w-5" strokeWidth={1.5} />
                                </a>
                            )}
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-2 mb-8 px-4">
                        {!isOwnProfile ? (
                            <>
                                <Button
                                    className={cn(
                                        "flex-1 h-10 text-[14px] font-black rounded-xl transition-all active:scale-95 shadow-lg",
                                        followingStatus
                                            ? "bg-zinc-100 dark:bg-zinc-800 text-foreground hover:bg-zinc-200"
                                            : "bg-primary hover:bg-primary/90 text-primary-foreground shadow-primary/20"
                                    )}
                                    onClick={handleFollowToggle}
                                >
                                    {followingStatus ? t("subscribed") : t("subscribe")}
                                </Button>
                                <Button
                                    variant="secondary"
                                    className="flex-1 h-10 text-[14px] font-bold bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl transition-all active:scale-95"
                                    onClick={() => setDialogOpen(true)}
                                >
                                    {t("send_message")}
                                </Button>
                                <Button
                                    variant="secondary"
                                    className="h-10 w-10 p-0 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl transition-all active:scale-95"
                                    onClick={() => {
                                        navigator.clipboard.writeText(window.location.href);
                                        toast.success(t("copied"));
                                    }}
                                >
                                    <Share2 className="h-4 w-4" />
                                </Button>
                            </>
                        ) : (
                            <Button
                                variant="secondary"
                                className="flex-1 h-10 text-[14px] font-bold bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 rounded-xl transition-all active:scale-95"
                                onClick={() => navigate('/profile')}
                            >
                                {t("edit_profile")}
                            </Button>
                        )}
                    </div>
                </div>

                {/* Desktop Header (Unified with Profile.tsx) */}
                <div className="hidden md:flex flex-col md:flex-row items-start gap-8 mb-10">
                    <Avatar className="h-32 w-32 lg:h-40 lg:w-40 border border-border">
                        <AvatarImage src={profile.avatarUrl} alt={profile.fullName} />
                        <AvatarFallback className="text-3xl lg:text-4xl bg-zinc-100 dark:bg-zinc-800">
                            {profile.fullName?.charAt(0)?.toUpperCase() || "U"}
                        </AvatarFallback>
                    </Avatar>

                    <div className="flex-1 space-y-4">
                        <div className="flex items-center gap-4">
                            <h1 className="text-xl md:text-2xl lg:text-3xl font-light text-foreground truncate">
                                {profile.username || profile.fullName?.split(' ')[0]}
                            </h1>
                            {(profile.role === 'super_admin' || profile.role === 'blogger' || profile.role === 'seller') && (
                                <VerifiedBadge size={22} className="shrink-0" />
                            )}
                            <div className="flex gap-2.5 ml-4">
                                {!isOwnProfile ? (
                                    <>
                                        <Button
                                            className={cn(
                                                "h-10 font-bold px-6 rounded-xl transition-all shadow-lg",
                                                followingStatus
                                                    ? "bg-zinc-100 dark:bg-zinc-800 border-zinc-200"
                                                    : "bg-primary hover:bg-primary/90 text-primary-foreground shadow-primary/20"
                                            )}
                                            onClick={handleFollowToggle}
                                        >
                                            {followingStatus ? t("subscribed") : t("subscribe")}
                                        </Button>
                                        <Button
                                            variant="outline"
                                            className="h-10 font-bold px-6 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded-xl transition-all"
                                            onClick={() => setDialogOpen(true)}
                                        >
                                            {t("send_message")}
                                        </Button>
                                    </>
                                ) : (
                                    <Button
                                        variant="outline"
                                        className="h-10 font-bold px-6 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded-xl transition-all"
                                        onClick={() => navigate('/profile')}
                                    >
                                        <Edit className="h-4 w-4 mr-2" />
                                        {t("edit_profile")}
                                    </Button>
                                )}
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-10 w-10 bg-zinc-100 dark:bg-zinc-800 rounded-xl hover:scale-110 active:scale-95 transition-all"
                                    onClick={() => {
                                        navigator.clipboard.writeText(window.location.href);
                                        toast.success(t("copied"));
                                    }}
                                >
                                    <Share2 className="h-4 w-4 opacity-70" />
                                </Button>
                            </div>
                        </div>

                        <div className="flex items-center gap-10">
                            <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-base">{stats?.posts || 0}</span>
                                <span className="text-sm text-foreground">{t("posts")}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-base">{stats?.followers || 0}</span>
                                <span className="text-sm text-foreground">{t("followers")}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <span className="font-semibold text-base">{stats?.following || 0}</span>
                                <span className="text-sm text-foreground">{t("following")}</span>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <p className="font-semibold text-sm md:text-base">{profile.fullName}</p>
                            <UserBadges userId={id!} className="my-2" />
                            <BioDisplay bio={profile.bio || ""} maxLines={3} className="text-sm leading-relaxed" />
                            {profile.address && (
                                <p className="text-sm text-muted-foreground">
                                    📍 {profile.address}
                                </p>
                            )}
                            <div className="flex gap-4 mt-2">
                                {profile.telegram && (
                                    <a href={`https://t.me/${profile.telegram.replace('@', '')}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:scale-110 transition-transform">
                                        <SendIcon className="h-4 w-4" />
                                    </a>
                                )}
                                {profile.instagram && (
                                    <a href={`https://instagram.com/${profile.instagram}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:scale-110 transition-transform">
                                        <Instagram className="h-5 w-5" />
                                    </a>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Content Tabs (Unified design) */}
                <Tabs defaultValue="posts" className="w-full mt-2">
                    <TabsList className="relative w-full flex h-12 bg-transparent border-t border-border/40 p-0 rounded-none overflow-hidden">
                        <TabsTrigger
                            value="posts"
                            className="flex-1 h-full rounded-none data-[state=active]:text-foreground text-zinc-400 font-bold transition-all relative group"
                        >
                            <Grid className="h-[22px] w-[22px] group-hover:scale-110 transition-transform" strokeWidth={2.5} />
                            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-foreground scale-x-0 group-data-[state=active]:scale-x-100 transition-transform origin-center" />
                        </TabsTrigger>
                        {(profile.role === 'super_admin' || profile.role === 'blogger') && (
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
                        {productsLoading ? (
                            <div className="grid grid-cols-3 gap-0.5">
                                {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="aspect-square bg-zinc-100 dark:bg-zinc-900 animate-pulse" />)}
                            </div>
                        ) : products?.length === 0 ? (
                            <div className="py-20 text-center text-muted-foreground flex flex-col items-center gap-4">
                                <Grid className="h-12 w-12 opacity-20" />
                                <p>{t("no_posts_yet")}</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-3 gap-0.5 pb-20">
                                {products?.map(product => (
                                    <div
                                        key={product.id}
                                        className="relative aspect-square group bg-zinc-100 dark:bg-zinc-900 overflow-hidden cursor-pointer"
                                        onClick={() => navigate(`/product/${product.id}`)}
                                    >
                                        <img src={product.images[0]} className="h-full w-full object-cover" alt={product.title} loading="lazy" />
                                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                            <div className="flex gap-6 text-white font-bold text-xs md:text-sm">
                                                <div className="flex items-center gap-1"><Heart className="h-4 w-4 md:h-5 md:w-5 fill-white" /> {(product as any).likesCount || 0}</div>
                                                <div className="flex items-center gap-1"><Eye className="h-4 w-4 md:h-5 md:w-5" /> {product.views || 0}</div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </TabsContent>

                    <TabsContent value="news" className="mt-0.5">
                        {newsLoading ? (
                            <div className="grid grid-cols-3 gap-0.5">
                                {[1, 2, 3].map(i => <div key={i} className="aspect-square bg-zinc-100 dark:bg-zinc-900 animate-pulse" />)}
                            </div>
                        ) : newsPosts.length === 0 ? (
                            <div className="py-20 text-center text-muted-foreground flex flex-col items-center gap-4">
                                <Newspaper className="h-12 w-12 opacity-20" />
                                <p>{t("no_news_yet")}</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-3 gap-0.5 pb-20">
                                {newsPosts.map(post => (
                                    <div
                                        key={post.id}
                                        className="relative aspect-square group bg-zinc-100 dark:bg-zinc-900 overflow-hidden cursor-pointer"
                                        onClick={() => navigate(`/post/${post.id}`)}
                                    >
                                        {post.mediaUrl ? (
                                            post.mediaType === 'video' ? (
                                                <video src={post.mediaUrl} className="h-full w-full object-cover" />
                                            ) : (
                                                <img src={post.mediaUrl} className="h-full w-full object-cover group-hover:scale-105 transition-transform" alt="news media" />
                                            )
                                        ) : (
                                            <div className="h-full w-full flex items-center justify-center bg-muted p-2 text-xs text-center border">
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

                    <TabsContent value="reels" className="mt-0.5">
                        {reelProducts.length === 0 ? (
                            <div className="py-20 text-center text-muted-foreground flex flex-col items-center gap-4">
                                <Play className="h-12 w-12 opacity-20" />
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
                                        <img src={product.images[0]} className="h-full w-full object-cover group-hover:scale-110 transition-transform" loading="lazy" />
                                        <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100">
                                            <Play className="h-8 w-8 text-white fill-white" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </TabsContent>
                </Tabs>
            </main>

            {/* Message Dialog */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="sm:max-w-[425px] rounded-[24px] border-none shadow-2xl">
                    <DialogHeader>
                        <DialogTitle className="text-xl font-black tracking-tight">{t("send_message_title")}</DialogTitle>
                    </DialogHeader>
                    <div className="py-4">
                        <Textarea
                            placeholder={t("write_message")}
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            className="min-h-[140px] resize-none border-zinc-100 dark:border-zinc-800 focus:ring-primary rounded-2xl p-4 text-base"
                        />
                    </div>
                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button variant="ghost" onClick={() => setDialogOpen(false)} className="rounded-xl font-bold">Bekor qilish</Button>
                        <Button
                            onClick={handleSendMessage}
                            disabled={isSending || !message.trim()}
                            className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/20 rounded-xl font-bold px-8"
                        >
                            {isSending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <SendIcon className="h-4 w-4 mr-2" />}
                            {t("send")}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
