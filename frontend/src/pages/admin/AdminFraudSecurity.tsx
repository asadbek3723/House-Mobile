import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { ShieldAlert, UserX, AlertTriangle, Fingerprint, ShieldBan, Filter, ShieldCheck } from "lucide-react";
import { Helmet } from "react-helmet-async";
import { cn } from "@/lib/utils";

export default function AdminFraudSecurity() {
    const [alerts, setAlerts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [vpnCount, setVpnCount] = useState(0);
    const [blockedSellers, setBlockedSellers] = useState(0);

    useEffect(() => {
        const fetchAlerts = async () => {
            setLoading(true);
            const [alertsRes, sellersRes] = await Promise.allSettled([
                supabase
                    .from('fraud_alerts')
                    .select(`*, profiles!fraud_alerts_user_id_fkey(full_name, phone)`)
                    .order('created_at', { ascending: false })
                    .limit(50),
                supabase
                    .from('profiles')
                    .select('id', { count: 'exact', head: true })
                    .eq('is_blocked', true)
                    .eq('role', 'seller'),
            ]);

            if (alertsRes.status === 'fulfilled' && alertsRes.value.data) {
                const data = alertsRes.value.data;
                setAlerts(data);
                setVpnCount(data.filter((a: any) => a.alert_type === 'vpn_proxy' || a.alert_type === 'vpn_login' || a.alert_type === 'suspicious_ip').length);
            }
            if (sellersRes.status === 'fulfilled') {
                setBlockedSellers(sellersRes.value.count ?? 0);
            }
            setLoading(false);
        };
        fetchAlerts();
    }, []);

    return (
        <div className="space-y-4 pb-6">
            <Helmet><title>Xavfsizlik va Fraud Center</title></Helmet>

            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2 mb-0.5">
                            <ShieldAlert className="h-5 w-5 text-red-400" strokeWidth={2} />
                            <h1 className="text-xl font-black text-slate-100 tracking-tight">Fraud & Security</h1>
                        </div>
                        <p className="text-slate-500 text-xs">Shubhali harakatlar, ehtimoliy VPN loginlar va bloklangan akkauntlar markazi</p>
                    </div>
                    <button className="h-9 px-3 rounded-xl bg-white/[0.05] border border-white/[0.08] text-slate-400 text-xs font-black flex items-center gap-1.5 shrink-0">
                        <Filter className="h-3.5 w-3.5" /> Filtrlash
                    </button>
                </div>
            </div>

            {/* Stats — stacked on mobile, 3-col on desktop */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 lg:gap-4">
                {/* Alert count */}
                <div className="bg-[#0e1829] rounded-2xl border border-red-500/20 p-5 relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-red-500/5 to-transparent" />
                    <div className="relative flex items-center gap-4 lg:flex-col lg:items-start lg:gap-3">
                        <div className="h-12 w-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center shrink-0">
                            <AlertTriangle className="h-6 w-6 text-red-400" />
                        </div>
                        <div>
                            <p className="text-[10px] font-black text-red-400/80 uppercase tracking-widest mb-0.5">Yangi Alertlar</p>
                            <p className="text-4xl font-black text-white">{alerts.filter(a => a.status === 'open').length}</p>
                        </div>
                    </div>
                </div>
                {/* VPN */}
                <div className="bg-[#0e1829] rounded-2xl border border-amber-500/20 p-4 lg:p-5">
                    <div className="flex items-center gap-4 lg:flex-col lg:items-start lg:gap-3">
                        <div className="h-10 w-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                            <Fingerprint className="h-5 w-5 text-amber-400" />
                        </div>
                        <div>
                            <p className="text-[10px] font-black text-amber-400/80 uppercase tracking-widest mb-1">VPN/Proxy Login</p>
                            <p className="text-3xl font-black text-white">{vpnCount}</p>
                        </div>
                    </div>
                </div>
                {/* Blocked sellers */}
                <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] p-4 lg:p-5">
                    <div className="flex items-center gap-4 lg:flex-col lg:items-start lg:gap-3">
                        <div className="h-10 w-10 rounded-xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center shrink-0">
                            <UserX className="h-5 w-5 text-slate-400" />
                        </div>
                        <div>
                            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Sotuvchi Bloklari</p>
                            <p className="text-3xl font-black text-white">{blockedSellers}</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Alerts list */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04]">
                    <p className="text-sm font-black text-slate-100">Shubhali Harakatlar (Fraud Alerts)</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Tizim tomonidan avtomat aniqlangan nosimmetrik harakatlar</p>
                </div>

                {loading ? (
                    <div className="py-16 text-center">
                        <p className="text-slate-600 text-sm font-bold">Yuklanmoqda...</p>
                    </div>
                ) : alerts.length === 0 ? (
                    <div className="py-16 flex flex-col items-center gap-3">
                        <div className="h-14 w-14 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                            <ShieldCheck className="h-7 w-7 text-slate-700" />
                        </div>
                        <p className="text-slate-600 text-sm font-bold">Alertlar mavjud emas</p>
                    </div>
                ) : (
                    <div className="divide-y divide-white/[0.04]">
                        {alerts.map((alert) => (
                            <div key={alert.id} className="p-4">
                                <div className="flex items-start justify-between gap-3 mb-2.5">
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-black text-slate-100">
                                            {alert.profiles?.full_name || "Noma'lum"}
                                        </p>
                                        <p className="text-[11px] text-slate-600 font-mono mt-0.5">
                                            {alert.profiles?.phone || alert.user_id?.slice(0, 8)}
                                        </p>
                                    </div>
                                    <span className={cn(
                                        "text-[10px] font-black px-2 py-0.5 rounded-lg border shrink-0",
                                        alert.status === 'open'
                                            ? "bg-red-500/10 text-red-400 border-red-500/20"
                                            : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                    )}>
                                        {alert.status.toUpperCase()}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="text-[10px] font-mono font-bold text-slate-500 bg-white/[0.04] border border-white/[0.04] px-2 py-0.5 rounded-lg">
                                            {alert.reason_code}
                                        </span>
                                        <span className="text-[10px] text-slate-700">
                                            {new Date(alert.created_at).toLocaleDateString('uz-UZ')}
                                        </span>
                                    </div>
                                    {alert.status === 'open' && (
                                        <button className="h-7 px-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 text-[10px] font-black flex items-center gap-1 transition-colors shrink-0">
                                            <ShieldBan className="h-3 w-3" /> Bloklash
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
