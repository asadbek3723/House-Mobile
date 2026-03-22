import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Image, Plus, Trash2, Edit2, X, Loader2, Monitor, Smartphone, ToggleLeft, ToggleRight } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { format } from "date-fns";
import { uz } from "date-fns/locale";

const PLATFORM_LABELS: Record<string, string> = { both: "Barchasi", desktop: "Desktop", mobile: "Mobil" };
const LINK_TYPE_LABELS: Record<string, string> = { internal: "Ichki", external: "Tashqi", product: "Mahsulot", category: "Kategoriya" };

export default function BannersAdmin() {
    const queryClient = useQueryClient();
    const [previewPlatform, setPreviewPlatform] = useState<"desktop" | "mobile">("desktop");
    const [showCreate, setShowCreate] = useState(false);
    const [editBanner, setEditBanner] = useState<any>(null);
    const [form, setForm] = useState({
        title: "",
        subtitle: "",
        image_desktop: "",
        image_mobile: "",
        link_url: "",
        link_type: "internal" as "internal" | "external" | "product" | "category",
        platform: "both" as "both" | "desktop" | "mobile",
        sort_order: 0,
        starts_at: new Date().toISOString().slice(0, 16),
        ends_at: "",
        is_active: true,
    });

    const { data: banners = [], isLoading } = useQuery({
        queryKey: ["admin-banners"],
        queryFn: async () => {
            const { data, error } = await supabase
                .from("banners")
                .select("*")
                .order("sort_order");
            if (error) throw error;
            return data || [];
        },
    });

    const resetForm = () => {
        setForm({
            title: "", subtitle: "", image_desktop: "", image_mobile: "",
            link_url: "", link_type: "internal", platform: "both",
            sort_order: 0, starts_at: new Date().toISOString().slice(0, 16), ends_at: "", is_active: true,
        });
        setEditBanner(null);
        setShowCreate(false);
    };

    const openEdit = (banner: any) => {
        setEditBanner(banner);
        setShowCreate(true);
        setForm({
            title: banner.title || "",
            subtitle: banner.subtitle || "",
            image_desktop: banner.image_desktop || "",
            image_mobile: banner.image_mobile || "",
            link_url: banner.link_url || "",
            link_type: banner.link_type || "internal",
            platform: banner.platform || "both",
            sort_order: banner.sort_order || 0,
            starts_at: banner.starts_at?.slice(0, 16) || new Date().toISOString().slice(0, 16),
            ends_at: banner.ends_at?.slice(0, 16) || "",
            is_active: banner.is_active,
        });
    };

    const saveMutation = useMutation({
        mutationFn: async () => {
            const user = (await supabase.auth.getUser()).data.user;
            const payload = {
                ...form,
                ends_at: form.ends_at || null,
                created_by: user?.id,
            };
            if (editBanner) {
                const { error } = await supabase.from("banners").update(payload).eq("id", editBanner.id);
                if (error) throw error;
            } else {
                const { error } = await supabase.from("banners").insert([payload]);
                if (error) throw error;
            }
        },
        onSuccess: () => {
            toast.success(editBanner ? "Banner yangilandi" : "Banner yaratildi");
            queryClient.invalidateQueries({ queryKey: ["admin-banners"] });
            resetForm();
        },
        onError: (e: Error) => toast.error(e.message),
    });

    const toggleMutation = useMutation({
        mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
            const { error } = await supabase.from("banners").update({ is_active }).eq("id", id);
            if (error) throw error;
        },
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-banners"] }),
        onError: () => toast.error("Xatolik"),
    });

    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            const { error } = await supabase.from("banners").delete().eq("id", id);
            if (error) throw error;
        },
        onSuccess: () => {
            toast.success("Banner o'chirildi");
            queryClient.invalidateQueries({ queryKey: ["admin-banners"] });
        },
        onError: () => toast.error("Xatolik"),
    });

    const activeBanners = banners.filter((b: any) => b.is_active && (!b.ends_at || new Date(b.ends_at) > new Date()));

    return (
        <div className="min-h-screen bg-[#070d1a] text-slate-100 p-4 lg:p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-black">Bannerlar</h1>
                    <p className="text-slate-400 text-sm mt-0.5">Bosh sahifa banner karuselini boshqarish</p>
                </div>
                <button
                    onClick={() => { resetForm(); setShowCreate(!showCreate); }}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 rounded-xl text-sm font-bold text-indigo-300 transition-all"
                >
                    <Plus className="h-4 w-4" />
                    Yangi banner
                </button>
            </div>

            {/* Preview */}
            {activeBanners.length > 0 && (
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                        <h3 className="font-bold text-slate-200 text-sm">Ko'rinish ({activeBanners.length} aktiv banner)</h3>
                        <div className="flex gap-1">
                            {[{ key: "desktop", icon: Monitor }, { key: "mobile", icon: Smartphone }].map(({ key, icon: Icon }) => (
                                <button
                                    key={key}
                                    onClick={() => setPreviewPlatform(key as any)}
                                    className={`p-2 rounded-lg transition-all ${previewPlatform === key ? "bg-indigo-500/20 text-indigo-400" : "text-slate-500 hover:text-slate-300"}`}
                                >
                                    <Icon className="h-4 w-4" />
                                </button>
                            ))}
                        </div>
                    </div>
                    <div className={`overflow-hidden rounded-xl bg-slate-900 ${previewPlatform === "mobile" ? "max-w-[375px] mx-auto" : "w-full"}`}>
                        {activeBanners[0] && (
                            <div className="relative">
                                <img
                                    src={previewPlatform === "mobile" && activeBanners[0].image_mobile ? activeBanners[0].image_mobile : activeBanners[0].image_desktop}
                                    alt={activeBanners[0].title}
                                    className={`w-full object-cover ${previewPlatform === "mobile" ? "h-48" : "h-40"}`}
                                />
                                {activeBanners[0].title && (
                                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 p-4">
                                        <p className="font-black text-white text-sm">{activeBanners[0].title}</p>
                                        {activeBanners[0].subtitle && <p className="text-white/70 text-xs mt-0.5">{activeBanners[0].subtitle}</p>}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Create/Edit Form */}
            {showCreate && (
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="font-bold text-slate-200">{editBanner ? "Bannerni tahrirlash" : "Yangi banner"}</h3>
                        <button onClick={resetForm} className="text-slate-500 hover:text-slate-300"><X className="h-4 w-4" /></button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Sarlavha</label>
                            <input type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" placeholder="Banner sarlavhasi..." />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Tavsif</label>
                            <input type="text" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" placeholder="Qisqa tavsif..." />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Desktop rasm URL * (1920×400)</label>
                            <input type="url" value={form.image_desktop} onChange={(e) => setForm({ ...form, image_desktop: e.target.value })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" placeholder="https://..." />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Mobil rasm URL (375×200, ixtiyoriy)</label>
                            <input type="url" value={form.image_mobile} onChange={(e) => setForm({ ...form, image_mobile: e.target.value })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" placeholder="https://..." />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Havola URL</label>
                            <input type="text" value={form.link_url} onChange={(e) => setForm({ ...form, link_url: e.target.value })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" placeholder="/products?..." />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Havola turi</label>
                            <select value={form.link_type} onChange={(e) => setForm({ ...form, link_type: e.target.value as any })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50">
                                {Object.entries(LINK_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Platforma</label>
                            <select value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value as any })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50">
                                {Object.entries(PLATFORM_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Tartib raqami</label>
                            <input type="number" min={0} value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Boshlanish</label>
                            <input type="datetime-local" value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                        </div>
                        <div>
                            <label className="text-xs font-bold text-slate-500 mb-1 block">Tugash (ixtiyoriy)</label>
                            <input type="datetime-local" value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50" />
                        </div>
                    </div>
                    <button
                        onClick={() => saveMutation.mutate()}
                        disabled={saveMutation.isPending || !form.image_desktop}
                        className="w-full py-3 bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 rounded-xl text-sm font-bold text-indigo-300 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                        {editBanner ? "Saqlash" : "Yaratish"}
                    </button>
                </div>
            )}

            {/* Banner List */}
            <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl overflow-hidden">
                <div className="p-4 border-b border-white/[0.06]">
                    <h3 className="font-bold text-slate-200">Barcha bannerlar ({banners.length})</h3>
                </div>
                {isLoading ? (
                    <div className="p-8 flex justify-center"><Loader2 className="h-6 w-6 animate-spin text-indigo-400" /></div>
                ) : banners.length === 0 ? (
                    <div className="p-8 text-center text-slate-600">Bannerlar yo'q</div>
                ) : (
                    <div className="divide-y divide-white/[0.04]">
                        {banners.map((banner: any) => (
                            <div key={banner.id} className="flex items-center gap-4 p-4 hover:bg-white/[0.02] transition-colors">
                                <div className="h-16 w-28 rounded-xl overflow-hidden bg-slate-800 shrink-0">
                                    <img src={banner.image_desktop} alt="" className="h-full w-full object-cover" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="font-bold text-slate-200 text-sm truncate">{banner.title || "Sarlavhasiz"}</p>
                                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                                        <span className="text-xs text-slate-500 bg-white/[0.04] px-2 py-0.5 rounded-md">{PLATFORM_LABELS[banner.platform]}</span>
                                        {banner.ends_at && (
                                            <span className="text-xs text-slate-500">→ {format(new Date(banner.ends_at), "dd MMM yyyy", { locale: uz })}</span>
                                        )}
                                        <span className="text-xs text-slate-600">{banner.click_count || 0} klik</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        onClick={() => toggleMutation.mutate({ id: banner.id, is_active: !banner.is_active })}
                                        className={`transition-all ${banner.is_active ? "text-emerald-400" : "text-slate-600"}`}
                                    >
                                        {banner.is_active ? <ToggleRight className="h-6 w-6" /> : <ToggleLeft className="h-6 w-6" />}
                                    </button>
                                    <button onClick={() => openEdit(banner)} className="p-1.5 hover:bg-white/[0.06] rounded-lg text-slate-400 hover:text-slate-200 transition-all">
                                        <Edit2 className="h-3.5 w-3.5" />
                                    </button>
                                    <button onClick={() => deleteMutation.mutate(banner.id)} className="p-1.5 hover:bg-white/[0.06] rounded-lg text-red-400 hover:text-red-300 transition-all">
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
