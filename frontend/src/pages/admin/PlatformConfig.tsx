import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Sliders, DollarSign, Monitor, Image, MessageSquare, Loader2, AlertTriangle, Save, FileText, Users, CheckCircle } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

export default function PlatformConfig() {
    const queryClient = useQueryClient();
    const [activeTab, setActiveTab] = useState<"finance" | "system" | "content" | "sms" | "legal">("finance");
    const [config, setConfig] = useState<Record<string, any>>({});
    const [loaded, setLoaded] = useState(false);

    const { isLoading } = useQuery({
        queryKey: ["admin-platform-config"],
        queryFn: async () => {
            const { data, error } = await supabase
                .from("monetization_platform_settings")
                .select("*")
                .eq("id", 1)
                .single();
            if (error) throw error;
            if (data) {
                setConfig(data);
                setLoaded(true);
            }
            return data;
        },
    });

    const saveMutation = useMutation({
        mutationFn: async () => {
            const { error } = await supabase
                .from("monetization_platform_settings")
                .update(config)
                .eq("id", 1);
            if (error) throw error;
        },
        onSuccess: () => {
            toast.success("Sozlamalar saqlandi");
            queryClient.invalidateQueries({ queryKey: ["admin-platform-config"] });
        },
        onError: (e: Error) => toast.error(e.message),
    });

    const update = (key: string, value: any) => {
        setConfig((prev) => ({ ...prev, [key]: value }));
    };

    const { data: legalStats } = useQuery({
        queryKey: ["admin-legal-stats"],
        queryFn: async () => {
            const docs = [
                "terms_of_service",
                "privacy_policy",
                "seller_agreement",
                "blogger_agreement",
                "refund_policy",
                "escrow_terms",
                "community_guidelines",
                "ip_policy",
            ];
            const results = await Promise.all(
                docs.map(async (doc) => {
                    const { count } = await supabase
                        .from("legal_acceptances")
                        .select("*", { count: "exact", head: true })
                        .eq("document_type", doc)
                        .is("revoked_at", null);
                    return { doc, count: count ?? 0 };
                })
            );
            return results;
        },
        enabled: activeTab === "legal",
    });

    const tabs = [
        { key: "finance", label: "Moliya", icon: DollarSign },
        { key: "system", label: "Tizim", icon: Monitor },
        { key: "content", label: "Kontent", icon: Image },
        { key: "sms", label: "SMS shablonlar", icon: MessageSquare },
        { key: "legal", label: "Huquqiy hujjatlar", icon: FileText },
    ] as const;

    if (isLoading) {
        return (
            <div className="min-h-screen bg-[#070d1a] flex items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-indigo-400" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#070d1a] text-slate-100 p-4 lg:p-6 space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-black">Platforma sozlamalari</h1>
                    <p className="text-slate-400 text-sm mt-0.5">Global platforma konfiguratsiyasi</p>
                </div>
                <button
                    onClick={() => saveMutation.mutate()}
                    disabled={saveMutation.isPending || !loaded}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 rounded-xl text-sm font-bold text-indigo-300 transition-all disabled:opacity-50"
                >
                    {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Saqlash
                </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 overflow-x-auto no-scrollbar bg-[#0e1829] border border-white/[0.08] rounded-2xl p-1">
                {tabs.map((tab) => (
                    <button key={tab.key} onClick={() => setActiveTab(tab.key)}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${activeTab === tab.key ? "bg-indigo-500/20 text-indigo-300" : "text-slate-500 hover:text-slate-300"}`}>
                        <tab.icon className="h-3.5 w-3.5" />{tab.label}
                    </button>
                ))}
            </div>

            {/* Finance Tab */}
            {activeTab === "finance" && (
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 space-y-5">
                    <h3 className="font-bold text-slate-200">Moliyaviy sozlamalar</h3>
                    {[
                        { key: "platform_commission_pct", label: "Platforma komissiyasi (%)", type: "number", min: 0, max: 100 },
                        { key: "cpv_rate", label: "CPV (bir ko'rish narxi, so'm)", type: "number", min: 0 },
                        { key: "blogger_platform_commission_pct", label: "Blogger platforma komissiyasi (%)", type: "number", min: 0, max: 100 },
                        { key: "refund_window_days", label: "Qaytarish muddati (kun)", type: "number", min: 1 },
                        { key: "refund_deduction_pct", label: "Qaytarishdagi chegirma (%)", type: "number", min: 0, max: 100 },
                        { key: "min_withdrawal_amount", label: "Minimal yechish miqdori (so'm)", type: "number", min: 0 },
                        { key: "min_product_price", label: "Minimal mahsulot narxi (so'm)", type: "number", min: 0 },
                    ].map(({ key, label, ...inputProps }) => (
                        <div key={key} className="flex items-center justify-between py-3 border-b border-white/[0.04] last:border-0">
                            <label className="text-sm text-slate-300 font-bold">{label}</label>
                            <input
                                {...inputProps as any}
                                value={config[key] ?? ""}
                                onChange={(e) => update(key, Number(e.target.value))}
                                className="w-36 px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-right text-slate-200 font-bold focus:outline-none focus:border-indigo-500/50"
                            />
                        </div>
                    ))}
                </div>
            )}

            {/* System Tab */}
            {activeTab === "system" && (
                <div className="space-y-4">
                    {/* Maintenance Mode */}
                    <div className={`bg-[#0e1829] border rounded-2xl p-6 ${config.maintenance_mode ? "border-red-500/30" : "border-white/[0.08]"}`}>
                        <div className="flex items-center justify-between">
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    {config.maintenance_mode && <AlertTriangle className="h-5 w-5 text-red-400" />}
                                    <h3 className="font-black text-slate-200">Ta'mirlash rejimi</h3>
                                </div>
                                <p className="text-slate-500 text-xs">Yoqilganda barcha foydalanuvchilar texnik xizmat sahifasini ko'radi</p>
                            </div>
                            <button
                                onClick={() => update("maintenance_mode", !config.maintenance_mode)}
                                className={`relative inline-flex h-7 w-14 items-center rounded-full transition-colors ${config.maintenance_mode ? "bg-red-500" : "bg-slate-700"}`}
                            >
                                <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${config.maintenance_mode ? "translate-x-8" : "translate-x-1"}`} />
                            </button>
                        </div>
                        {config.maintenance_mode && (
                            <div className="mt-4">
                                <label className="text-xs font-bold text-slate-500 mb-1 block">Ta'mirlash xabari</label>
                                <textarea
                                    value={config.maintenance_message || ""}
                                    onChange={(e) => update("maintenance_message", e.target.value)}
                                    className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 focus:outline-none focus:border-red-500/50 resize-none h-20"
                                    placeholder="Foydalanuvchilarga ko'rsatiladigan xabar..."
                                />
                            </div>
                        )}
                    </div>

                    <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 space-y-4">
                        <h3 className="font-bold text-slate-200">Ilova versiyalari</h3>
                        {[
                            { key: "ios_min_version", label: "iOS minimal versiya" },
                            { key: "android_min_version", label: "Android minimal versiya" },
                        ].map(({ key, label }) => (
                            <div key={key} className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-0">
                                <label className="text-sm text-slate-300">{label}</label>
                                <input
                                    type="text"
                                    value={config[key] ?? ""}
                                    onChange={(e) => update(key, e.target.value)}
                                    className="w-32 px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-right text-slate-200 font-mono focus:outline-none focus:border-indigo-500/50"
                                    placeholder="1.0.0"
                                />
                            </div>
                        ))}
                        <div className="flex items-center justify-between py-2">
                            <div>
                                <label className="text-sm text-slate-300 font-bold">Majburiy yangilash</label>
                                <p className="text-xs text-slate-600 mt-0.5">Eski versiyalarni majburan yangilash</p>
                            </div>
                            <button
                                onClick={() => update("force_update", !config.force_update)}
                                className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${config.force_update ? "bg-red-500" : "bg-slate-700"}`}
                            >
                                <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${config.force_update ? "translate-x-5" : "translate-x-1"}`} />
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Content Tab */}
            {activeTab === "content" && (
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 space-y-5">
                    <h3 className="font-bold text-slate-200">Kontent sozlamalari</h3>
                    {[
                        { key: "max_product_images", label: "Mahsulot uchun max rasm soni", type: "number", min: 1 },
                        { key: "reels_max_duration_sec", label: "Reels maksimal davomiyligi (soniya)", type: "number", min: 1 },
                        { key: "max_review_length", label: "Sharh maksimal uzunligi (belgi)", type: "number", min: 50 },
                    ].map(({ key, label, ...inputProps }) => (
                        <div key={key} className="flex items-center justify-between py-3 border-b border-white/[0.04] last:border-0">
                            <label className="text-sm text-slate-300 font-bold">{label}</label>
                            <input
                                {...inputProps as any}
                                value={config[key] ?? ""}
                                onChange={(e) => update(key, Number(e.target.value))}
                                className="w-36 px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-right text-slate-200 font-bold focus:outline-none focus:border-indigo-500/50"
                            />
                        </div>
                    ))}
                    <div className="flex items-center justify-between py-3">
                        <div>
                            <label className="text-sm text-slate-300 font-bold">Profanity filtri</label>
                            <p className="text-xs text-slate-500 mt-0.5">Taqiqlangan so'zlarni avtomatik bloklash</p>
                        </div>
                        <button
                            onClick={() => update("profanity_filter_enabled", !config.profanity_filter_enabled)}
                            className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors ${config.profanity_filter_enabled ? "bg-emerald-500" : "bg-slate-700"}`}
                        >
                            <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${config.profanity_filter_enabled ? "translate-x-5" : "translate-x-1"}`} />
                        </button>
                    </div>
                    <div className="mt-2">
                        <a href="/admin/reviews" className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors">→ Taqiqlangan so'zlar ro'yxatini ko'rish</a>
                    </div>
                </div>
            )}

            {/* Legal Documents Tab */}
            {activeTab === "legal" && (
                <div className="space-y-4">
                    <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6">
                        <h3 className="font-bold text-slate-200 mb-1">Huquqiy hujjatlar qabul statistikasi</h3>
                        <p className="text-slate-500 text-xs mb-5">Foydalanuvchilar tomonidan qabul qilingan hujjatlar soni (revoke qilinmaganlar)</p>
                        <div className="space-y-3">
                            {[
                                { key: "terms_of_service", label: "Foydalanish shartlari", version: "1.0.0" },
                                { key: "privacy_policy", label: "Maxfiylik siyosati", version: "1.0.0" },
                                { key: "seller_agreement", label: "Sotuvchi shartnomasi", version: "1.0.0" },
                                { key: "blogger_agreement", label: "Blogger shartnomasi", version: "1.0.0" },
                                { key: "refund_policy", label: "Qaytarish siyosati", version: "1.0.0" },
                                { key: "escrow_terms", label: "Escrow shartlari", version: "1.0.0" },
                                { key: "community_guidelines", label: "Jamiyat qoidalari", version: "1.0.0" },
                                { key: "ip_policy", label: "Intellektual mulk siyosati", version: "1.0.0" },
                            ].map(({ key, label, version }) => {
                                const stat = legalStats?.find((s) => s.doc === key);
                                return (
                                    <div key={key} className="flex items-center justify-between py-3 border-b border-white/[0.04] last:border-0">
                                        <div className="flex items-center gap-3">
                                            <div className="h-8 w-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
                                                <FileText className="h-3.5 w-3.5 text-indigo-400" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold text-slate-200">{label}</p>
                                                <p className="text-xs text-slate-600">Versiya {version}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <CheckCircle className="h-3.5 w-3.5 text-emerald-400" />
                                            <span className="text-sm font-bold text-slate-200">
                                                {stat?.count.toLocaleString() ?? "—"}
                                            </span>
                                            <span className="text-xs text-slate-600">qabul</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-4">
                        <div className="flex items-start gap-3">
                            <AlertTriangle className="h-4 w-4 text-amber-400 mt-0.5 shrink-0" />
                            <div>
                                <p className="text-sm font-bold text-amber-300">Muhim eslatma</p>
                                <p className="text-xs text-amber-400/70 mt-1">
                                    Hujjat versiyasini yangilasangiz, barcha foydalanuvchilar keyingi kirish paytida yangisini qabul qilishlari kerak bo'ladi. Bu ko'rsatgichlar faqat joriy aktiv qabullarni aks ettiradi.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* SMS Tab */}
            {activeTab === "sms" && (
                <div className="bg-[#0e1829] border border-white/[0.08] rounded-2xl p-6 space-y-5">
                    <h3 className="font-bold text-slate-200">SMS shablonlar</h3>
                    <p className="text-slate-500 text-xs">O'zgaruvchilar: {"{amount}"}, {"{code}"}, {"{status}"}, {"{type}"}</p>
                    {[
                        { key: "sms_withdrawal_template", label: "Pul yechish SMS", placeholder: "Siz {amount} so'm yechishni so'radingiz. Tasdiqlash kodi: {code}" },
                        { key: "sms_refund_template", label: "Qaytarish SMS", placeholder: "Qaytarish so'rovingiz holati: {status}" },
                        { key: "sms_application_approved_template", label: "Ariza tasdiqlandi SMS", placeholder: "Siz {type} rolini oldingiz. Tabriklaymiz!" },
                    ].map(({ key, label, placeholder }) => (
                        <div key={key} className="space-y-2">
                            <label className="text-sm font-bold text-slate-300">{label}</label>
                            <textarea
                                value={config[key] || ""}
                                onChange={(e) => update(key, e.target.value)}
                                placeholder={placeholder}
                                className="w-full px-3 py-2 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-slate-200 placeholder:text-slate-700 focus:outline-none focus:border-indigo-500/50 resize-none h-20"
                            />
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
