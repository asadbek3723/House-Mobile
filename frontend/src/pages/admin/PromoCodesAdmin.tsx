import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Percent, Plus, Search, Download, Trash2, ToggleLeft, ToggleRight, X, Loader2, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { ExportModal } from "@/components/admin/ExportModal";
import { format } from "date-fns";
import { uz } from "date-fns/locale";

const PAGE_SIZE = 20;

const TYPE_LABELS: Record<string, string> = {
    percent: "Foiz",
    fixed: "Belgilangan",
    free_delivery: "Bepul yetkazish",
    first_order: "Birinchi buyurtma",
};

const TYPE_COLORS: Record<string, string> = {
    percent: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
    fixed: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    free_delivery: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    first_order: "bg-purple-500/10 text-purple-400 border-purple-500/20",
};

function generateCode() {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    return Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

export default function PromoCodesAdmin() {
    const queryClient = useQueryClient();
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState("");
    const [exportOpen, setExportOpen] = useState(false);
    const [showCreate, setShowCreate] = useState(false);
    const [form, setForm] = useState({
        code: generateCode(),
        type: "percent" as "percent" | "fixed" | "free_delivery" | "first_order",
        value: 10,
        min_order: 0,
        max_uses: "",
        per_user_limit: 1,
        starts_at: new Date().toISOString().slice(0, 16),
        expires_at: "",
        is_active: true,
    });

    const from = (page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data, isLoading } = useQuery({
        queryKey: ["admin-promo-codes", search, page],
        queryFn: async () => {
            let query = supabase
                .from("promo_codes")
                .select("*", { count: "exact" })
                .order("created_at", { ascending: false });

            if (search) query = query.ilike("code", `%${search}%`);

            const { data, count, error } = await query.range(from, to);
            if (error) throw error;
            return { codes: data || [], total: count || 0 };
        },
    });

    const { data: stats } = useQuery({
        queryKey: ["admin-promo-stats"],
        queryFn: async () => {
            const { data } = await supabase.from("promo_codes").select("is_active, used_count");
            const codes = data || [];
            const active = codes.filter((c: any) => c.is_active).length;
            const totalUses = codes.reduce((s: number, c: any) => s + (c.used_count || 0), 0);
            return { active, totalUses };
        },
    });

    const createMutation = useMutation({
        mutationFn: async () => {
            const user = (await supabase.auth.getUser()).data.user;
            const { error } = await supabase.from("promo_codes").insert([{
                code: form.code.toUpperCase(),
                type: form.type,
                value: form.value,
                min_order: form.min_order,
                max_uses: form.max_uses ? Number(form.max_uses) : null,
                per_user_limit: form.per_user_limit,
                starts_at: form.starts_at,
                expires_at: form.expires_at || null,
                is_active: form.is_active,
                created_by: user?.id,
            }]);
            if (error) throw error;
        },
        onSuccess: () => {
            toast.success("Promo kod yaratildi");
            queryClient.invalidateQueries({ queryKey: ["admin-promo-codes"] });
            queryClient.invalidateQueries({ queryKey: ["admin-promo-stats"] });
            setShowCreate(false);
            setForm({ ...form, code: generateCode() });
        },
        onError: (e: Error) => toast.error(e.message),
    });

    const toggleMutation = useMutation({
        mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
            const { error } = await supabase.from("promo_codes").update({ is_active }).eq("id", id);
            if (error) throw error;
        },
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-promo-codes"] }),
        onError: () => toast.error("Xatolik"),
    });

    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            const { error } = await supabase.from("promo_codes").delete().eq("id", id);
            if (error) throw error;
        },
        onSuccess: () => {
            toast.success("Promo kod o'chirildi");
            queryClient.invalidateQueries({ queryKey: ["admin-promo-codes"] });
        },
        onError: () => toast.error("Xatolik"),
    });

    const codes = data?.codes || [];
    const total = data?.total || 0;

    return (
        <div className="min-h-screen bg-[#070d1a] text-slate-100 p-4 lg:p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-black">Promo kodlar</h1>
                    <p className="text-slate-400 text-sm mt-0.5">Chegirma kodlarini boshqarish</p>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => setExportOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] rounded-xl text-sm font-bold text-slate-300 transition-all">
                        <Download className="h-4 w-4" />
                        Eksport
                    </button>
                    <button onClick={() => setShowCreate(!showCreate)} className="flex items-center gap-2 px-4 py-2 bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 rounded-xl text-sm font-bold text-indigo-300 transition-all">
                        <Plus className="h-4 w-4" />
                        Yaratish
                    </button>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                    { label: "Aktiv kodlar", value: stats?.active || 0 },
                    { label: "Jami foydalanish", value: stats?.totalUses || 0 },
                    { label: "Jami kodlar", value: total },
                ].map((s) => (
                    <div key={s.label} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4">
                        <p className="text-slate-500 text-xs font-bold mb-2">{s.label}</p>
                        <p className="text-2xl font-black text-slate-100">{s.value.toLocaleString()}</p>
                    </div>
                ))}
            </div>

            {/* Create Form */}
            {showCreate && (
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="font-bold text-slate-200">Yangi promo kod</h3>
                        <button onClick={() => setShowCreate(false)} className="text-slate-500 hover:text-slate-300">
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Kod *</label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={form.code}
                                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                                    className="flex-1 px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm font-mono text-slate-200 focus:outline-none focus:border-indigo-500/50 uppercase"
                                />
                                <button onClick={() => setForm({ ...form, code: generateCode() })} className="px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-slate-400 hover:text-slate-200 transition-all">
                                    <RefreshCw className="h-4 w-4" />
                                </button>
                            </div>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Turi *</label>
                            <div className="grid grid-cols-2 gap-1">
                                {(["percent", "fixed", "free_delivery", "first_order"] as const).map((t) => (
                                    <button
                                        key={t}
                                        onClick={() => setForm({ ...form, type: t })}
                                        className={`py-1.5 px-2 rounded-lg text-xs font-bold border transition-all ${form.type === t ? TYPE_COLORS[t] : "text-slate-500 border-white/[0.06] hover:border-white/[0.12]"}`}
                                    >
                                        {TYPE_LABELS[t]}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">
                                {form.type === "percent" || form.type === "first_order" ? "Chegirma (%)" : "Miqdor (so'm)"}
                            </label>
                            <input type="number" min={0} value={form.value} onChange={(e) => setForm({ ...form, value: Number(e.target.value) })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Minimal buyurtma (so'm)</label>
                            <input type="number" min={0} value={form.min_order} onChange={(e) => setForm({ ...form, min_order: Number(e.target.value) })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Jami limit (bo'sh = cheksiz)</label>
                            <input type="number" min={1} value={form.max_uses} onChange={(e) => setForm({ ...form, max_uses: e.target.value })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" placeholder="Cheksiz" />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Har foydalanuvchi uchun limit</label>
                            <input type="number" min={1} value={form.per_user_limit} onChange={(e) => setForm({ ...form, per_user_limit: Number(e.target.value) })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Boshlanish vaqti</label>
                            <input type="datetime-local" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Tugash vaqti (bo'sh = cheksiz)</label>
                            <input type="datetime-local" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                        </div>
                    </div>
                    <button
                        onClick={() => createMutation.mutate()}
                        disabled={createMutation.isPending || !form.code}
                        className="w-full py-3 bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 rounded-xl text-sm font-bold text-indigo-300 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                        Promo kod yaratish
                    </button>
                </div>
            )}

            {/* Search */}
            <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4">
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                    <input
                        type="text"
                        placeholder="Kod bo'yicha qidirish..."
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                        className="w-full pl-9 pr-4 py-2.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50"
                    />
                </div>
            </div>

            {/* Table */}
            <div className="hidden lg:block bg-[#0e1829] border border-white/[0.08] rounded-2xl overflow-hidden">
                <table className="w-full">
                    <thead>
                        <tr className="border-b border-white/[0.06]">
                            {["#", "Kod", "Turi", "Chegirma", "Foydalanish", "Muddat", "Holat", "Amallar"].map((h) => (
                                <th key={h} className="text-left px-4 py-3 text-xs font-bold text-slate-500">{h}</th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading ? (
                            Array.from({ length: 5 }).map((_, i) => (
                                <tr key={i} className="border-b border-white/[0.04]">
                                    {Array.from({ length: 8 }).map((_, j) => (
                                        <td key={j} className="px-4 py-3"><div className="h-4 bg-white/[0.04] rounded animate-pulse" /></td>
                                    ))}
                                </tr>
                            ))
                        ) : codes.length === 0 ? (
                            <tr><td colSpan={8} className="text-center py-12 text-slate-600">Promo kodlar topilmadi</td></tr>
                        ) : codes.map((c: any, i: number) => (
                            <tr key={c.id} className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors">
                                <td className="px-4 py-3 text-slate-600 text-xs">{from + i + 1}</td>
                                <td className="px-4 py-3">
                                    <span className="font-mono font-black text-sm text-slate-100 bg-white/[0.06] px-2 py-1 rounded-lg">{c.code}</span>
                                </td>
                                <td className="px-4 py-3">
                                    <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${TYPE_COLORS[c.type]}`}>{TYPE_LABELS[c.type]}</span>
                                </td>
                                <td className="px-4 py-3 text-sm font-bold text-slate-200">
                                    {c.type === "percent" || c.type === "first_order" ? `${c.value}%` : `${Number(c.value).toLocaleString()} so'm`}
                                </td>
                                <td className="px-4 py-3 text-sm text-slate-400">
                                    {c.used_count}/{c.max_uses ?? "∞"}
                                </td>
                                <td className="px-4 py-3 text-xs text-slate-500">
                                    {c.expires_at ? format(new Date(c.expires_at), "dd MMM yyyy", { locale: uz }) : "Cheksiz"}
                                </td>
                                <td className="px-4 py-3">
                                    <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${c.is_active ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-slate-500/10 text-slate-500 border-slate-500/20"}`}>
                                        {c.is_active ? "Aktiv" : "Nofaol"}
                                    </span>
                                </td>
                                <td className="px-4 py-3">
                                    <div className="flex items-center gap-1">
                                        <button
                                            onClick={() => toggleMutation.mutate({ id: c.id, is_active: !c.is_active })}
                                            className={`p-1.5 hover:bg-white/[0.06] rounded-lg transition-all ${c.is_active ? "text-amber-400" : "text-emerald-400"}`}
                                        >
                                            {c.is_active ? <ToggleRight className="h-4 w-4" /> : <ToggleLeft className="h-4 w-4" />}
                                        </button>
                                        <button
                                            onClick={() => deleteMutation.mutate(c.id)}
                                            className="p-1.5 hover:bg-white/[0.06] rounded-lg text-red-400 hover:text-red-300 transition-all"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Mobile */}
            <div className="lg:hidden space-y-2">
                {codes.map((c: any) => (
                    <div key={c.id} className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4 space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="font-mono font-black text-slate-100 bg-white/[0.06] px-2 py-1 rounded-lg text-sm">{c.code}</span>
                            <span className={`px-2 py-1 rounded-lg text-xs font-bold border ${TYPE_COLORS[c.type]}`}>{TYPE_LABELS[c.type]}</span>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-slate-500">
                            <span>Chegirma: <span className="text-slate-300 font-bold">{c.type === "percent" ? `${c.value}%` : `${Number(c.value).toLocaleString()} so'm`}</span></span>
                            <span>Foydalanish: <span className="text-slate-300 font-bold">{c.used_count}/{c.max_uses ?? "∞"}</span></span>
                        </div>
                    </div>
                ))}
            </div>

            {total > PAGE_SIZE && (
                <AdminPagination total={total} page={page} pageSize={PAGE_SIZE} onPageChange={setPage} onPageSizeChange={() => {}} />
            )}

            <ExportModal
                open={exportOpen}
                onClose={() => setExportOpen(false)}
                title="Promo kodlar"
                filename="promo-kodlar"
                rows={codes}
                columns={[
                    { key: "code", label: "Kod" },
                    { key: "type", label: "Turi" },
                    { key: "value", label: "Chegirma" },
                    { key: "used_count", label: "Foydalanish" },
                ]}
            />
        </div>
    );
}
