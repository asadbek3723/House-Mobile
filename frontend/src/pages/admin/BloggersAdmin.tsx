import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Video, Search, Download, Eye, Ban, CheckCircle, TrendingUp, Star } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { ExportModal } from "@/components/admin/ExportModal";

const PAGE_SIZE = 20;

function getBloggerTier(views: number, videos: number, likes: number) {
    if (views > 1_000_000 && videos > 50 && likes > 50_000) return "gold";
    if (views > 100_000 && videos > 20 && likes > 10_000) return "silver";
    if (views > 10_000 && videos > 5 && likes > 1_000) return "bronze";
    return "none";
}

const TIER_STYLES: Record<string, { label: string; color: string }> = {
    gold: { label: "Gold", color: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
    silver: { label: "Silver", color: "bg-slate-300/10 text-slate-300 border-slate-300/20" },
    bronze: { label: "Bronze", color: "bg-orange-500/10 text-orange-400 border-orange-500/20" },
    none: { label: "Yangi", color: "bg-slate-700/30 text-slate-500 border-slate-600/20" },
};

function fmt(n: number) {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return String(n);
}

export default function BloggersAdmin() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [tab, setTab] = useState<"all" | "gold" | "silver" | "bronze" | "blocked">("all");
    const [exportOpen, setExportOpen] = useState(false);

    const from = (page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data, isLoading } = useQuery({
        queryKey: ["admin-bloggers", tab, search, page],
        queryFn: async () => {
            const { data: bloggers } = await supabase.rpc("get_profiles_with_role", { role_filter: "blogger" });
            let filtered = (bloggers || []) as any[];

            if (search) {
                const s = search.toLowerCase();
                filtered = filtered.filter((b: any) =>
                    b.full_name?.toLowerCase().includes(s) || b.username?.toLowerCase().includes(s)
                );
            }

            if (tab === "blocked") filtered = filtered.filter((b: any) => b.is_blocked);
            else if (tab !== "all") {
                filtered = filtered.filter((b: any) => getBloggerTier(b.views_count || 0, b.video_count || 0, b.likes_count || 0) === tab);
            }

            return { bloggers: filtered.slice(from, to + 1), total: filtered.length };
        },
    });

    const { data: stats } = useQuery({
        queryKey: ["admin-bloggers-stats"],
        queryFn: async () => {
            const { data } = await supabase.rpc("get_profiles_with_role", { role_filter: "blogger" });
            const all = (data || []) as any[];
            const total = all.length;
            const tiers = { gold: 0, silver: 0, bronze: 0 };
            all.forEach((b: any) => {
                const t = getBloggerTier(b.views_count || 0, b.video_count || 0, b.likes_count || 0);
                if (t in tiers) tiers[t as keyof typeof tiers]++;
            });
            return { total, ...tiers };
        },
    });

    const blockMutation = useMutation({
        mutationFn: async ({ id, block }: { id: string; block: boolean }) => {
            const { error } = await supabase.from("profiles").update({ is_blocked: block }).eq("id", id);
            if (error) throw error;
        },
        onSuccess: (_, { block }) => {
            toast.success(block ? "Blogger bloklandi" : "Blogger aktivlashtirildi");
            queryClient.invalidateQueries({ queryKey: ["admin-bloggers"] });
        },
        onError: () => toast.error("Xatolik"),
    });

    const bloggers = data?.bloggers || [];
    const total = data?.total || 0;

    const tabList = [
        { key: "all", label: "Barchasi" },
        { key: "gold", label: "🥇 Gold" },
        { key: "silver", label: "🥈 Silver" },
        { key: "bronze", label: "🥉 Bronze" },
        { key: "blocked", label: "Bloklangan" },
    ] as const;

    return (
        <div className="min-h-screen bg-[#070d1a] text-slate-100 p-4 lg:p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-black">Bloggerlar</h1>
                    <p className="text-slate-400 text-sm mt-0.5">Platforma bloggerlarini boshqarish</p>
                </div>
                <button onClick={() => setExportOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] rounded-xl text-sm font-bold text-slate-300 transition-all">
                    <Download className="h-4 w-4" /> Eksport
                </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                    { label: "Jami bloggerlar", value: stats?.total || 0, emoji: "🎥" },
                    { label: "Gold tier", value: stats?.gold || 0, emoji: "🥇" },
                    { label: "Silver tier", value: stats?.silver || 0, emoji: "🥈" },
                    { label: "Bronze tier", value: stats?.bronze || 0, emoji: "🥉" },
                ].map((s) => (
                    <div key={s.label} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-slate-500 text-xs font-bold">{s.label}</span>
                            <span className="text-xl">{s.emoji}</span>
                        </div>
                        <p className="text-2xl font-black text-slate-100">{s.value.toLocaleString()}</p>
                    </div>
                ))}
            </div>

            {/* Filters */}
            <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4 space-y-3">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                    <input
                        type="text"
                        placeholder="Ism yoki username..."
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                        className="w-full pl-9 pr-4 py-2.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50"
                    />
                </div>
                <div className="flex gap-1 flex-wrap">
                    {tabList.map((t) => (
                        <button key={t.key} onClick={() => { setTab(t.key); setPage(1); }}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${tab === t.key ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30" : "text-slate-500 hover:text-slate-300 hover:bg-white/[0.04]"}`}>
                            {t.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Desktop Table */}
            <div className="hidden lg:block bg-[#0e1829] border border-white/[0.08] rounded-2xl overflow-hidden">
                <table className="w-full">
                    <thead>
                        <tr className="border-b border-white/[0.06]">
                            {["#", "Blogger", "Tier", "Holat", "Amallar"].map((h) => (
                                <th key={h} className="text-left px-4 py-3 text-xs font-bold text-slate-500">{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading ? (
                            Array.from({ length: 5 }).map((_, i) => (
                                <tr key={i} className="border-b border-white/[0.04]">
                                    {Array.from({ length: 5 }).map((_, j) => (
                                        <td key={j} className="px-4 py-3"><div className="h-4 bg-white/[0.04] rounded animate-pulse" /></td>
                                    ))}
                                </tr>
                            ))
                        ) : bloggers.length === 0 ? (
                            <tr><td colSpan={5} className="text-center py-12 text-slate-600">Bloggerlar topilmadi</td></tr>
                        ) : bloggers.map((b: any, i: number) => {
                            const tier = getBloggerTier(b.views_count || 0, b.video_count || 0, b.likes_count || 0);
                            const tierStyle = TIER_STYLES[tier];
                            return (
                                <tr key={b.id} className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors">
                                    <td className="px-4 py-3 text-slate-600 text-xs">{from + i + 1}</td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-3">
                                            <div className="h-9 w-9 rounded-full bg-violet-500/20 flex items-center justify-center overflow-hidden shrink-0">
                                                {b.avatar_url ? <img src={b.avatar_url} alt="" className="h-full w-full object-cover" /> : <span className="text-violet-400 font-black text-xs">{b.full_name?.charAt(0) || "B"}</span>}
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold text-slate-200">{b.full_name || "—"}</p>
                                                <p className="text-xs text-slate-500">@{b.username || "—"}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${tierStyle.color}`}>{tierStyle.label}</span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${b.is_blocked ? "bg-red-500/10 text-red-400 border-red-500/20" : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"}`}>
                                            {b.is_blocked ? "Bloklangan" : "Aktiv"}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-1">
                                            <button onClick={() => navigate(`/admin/bloggers/${b.id}`)} className="p-1.5 hover:bg-white/[0.06] rounded-lg text-slate-400 hover:text-slate-200 transition-all" title="Batafsil">
                                                <Eye className="h-3.5 w-3.5" />
                                            </button>
                                            <button onClick={() => blockMutation.mutate({ id: b.id, block: !b.is_blocked })}
                                                className={`p-1.5 hover:bg-white/[0.06] rounded-lg transition-all ${b.is_blocked ? "text-emerald-400" : "text-red-400"}`}>
                                                {b.is_blocked ? <CheckCircle className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Mobile */}
            <div className="lg:hidden space-y-2">
                {bloggers.map((b: any) => {
                    const tier = getBloggerTier(b.views_count || 0, b.video_count || 0, b.likes_count || 0);
                    const tierStyle = TIER_STYLES[tier];
                    return (
                        <div key={b.id} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4 space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-full bg-violet-500/20 flex items-center justify-center overflow-hidden">
                                        {b.avatar_url ? <img src={b.avatar_url} alt="" className="h-full w-full object-cover" /> : <span className="text-violet-400 font-black text-sm">{b.full_name?.charAt(0) || "B"}</span>}
                                    </div>
                                    <div>
                                        <p className="font-bold text-slate-200 text-sm">{b.full_name || "—"}</p>
                                        <p className="text-xs text-slate-500">@{b.username}</p>
                                    </div>
                                </div>
                                <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${tierStyle.color}`}>{tierStyle.label}</span>
                            </div>
                            <div className="flex gap-2">
                                <button onClick={() => navigate(`/admin/bloggers/${b.id}`)} className="flex-1 py-2 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-xs font-bold text-indigo-400">Batafsil</button>
                                <button onClick={() => blockMutation.mutate({ id: b.id, block: !b.is_blocked })}
                                    className={`flex-1 py-2 border rounded-xl text-xs font-bold ${b.is_blocked ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-red-500/10 border-red-500/20 text-red-400"}`}>
                                    {b.is_blocked ? "Aktivlashtirish" : "Bloklash"}
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {total > PAGE_SIZE && (
                <AdminPagination total={total} page={page} pageSize={PAGE_SIZE} onPageChange={setPage} onPageSizeChange={() => {}} />
            )}

            <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} title="Bloggerlar" filename="bloggerlar" rows={bloggers}
                columns={[{ key: "full_name", label: "Ism" }, { key: "username", label: "Username" }, { key: "phone", label: "Telefon" }]} />
        </div>
    );
}
