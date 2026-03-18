import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { ShieldAlert, UserX, AlertTriangle, Fingerprint, ShieldBan, Filter } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Helmet } from "react-helmet-async";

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
        <div className="space-y-6">
            <Helmet><title>Xavfsizlik va Fraud Center</title></Helmet>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-slate-100 flex items-center gap-2">
                        <ShieldAlert className="text-red-500 w-8 h-8" /> Fraud & Security
                    </h1>
                    <p className="text-slate-400">Shubhali harakatlar, ehtimoliy VPN loginlar va bloklangan akkauntlar markazi</p>
                </div>
                <Button variant="outline" className="border-slate-700 bg-slate-900 text-slate-300">
                    <Filter className="w-4 h-4 mr-2" /> Filtrlash
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="bg-slate-900 border-red-900/50 shadow-[0_0_15px_rgba(220,38,38,0.1)] relative overflow-hidden">
                    <div className="absolute right-0 top-0 w-24 h-24 bg-red-500/10 rounded-full blur-2xl -mr-10 -mt-10"></div>
                    <CardContent className="p-6">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-red-500/20 rounded-lg text-red-500"><AlertTriangle className="w-6 h-6" /></div>
                            <div>
                                <p className="text-sm text-red-400/80 uppercase tracking-widest font-semibold">Yangi Alertlar</p>
                                <h3 className="text-3xl font-black mt-1 text-white">{alerts.filter(a => a.status === 'open').length}</h3>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="bg-slate-900 border-amber-900/50">
                    <CardContent className="p-6">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-amber-500/20 rounded-lg text-amber-500"><Fingerprint className="w-6 h-6" /></div>
                            <div>
                                <p className="text-sm text-amber-400/80 uppercase tracking-widest font-semibold">VPN/Proxy Login</p>
                                <h3 className="text-3xl font-black mt-1 text-white">{vpnCount}</h3>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="bg-slate-900 border-slate-800">
                    <CardContent className="p-6">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-slate-800 rounded-lg text-slate-400"><UserX className="w-6 h-6" /></div>
                            <div>
                                <p className="text-sm text-slate-500 uppercase tracking-widest font-semibold">Sotuvchi Bloklari</p>
                                <h3 className="text-3xl font-black mt-1 text-white">{blockedSellers}</h3>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <Card className="bg-slate-900 border-slate-800">
                <CardHeader>
                    <CardTitle>Shubhali Harakatlar (Fraud Alerts)</CardTitle>
                    <CardDescription>Tizim tomonidan avtomat aniqlangan nosimmetrik harakatlar</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-950/50 text-slate-400">
                                <tr>
                                    <th className="px-6 py-3 font-semibold">Sana</th>
                                    <th className="px-6 py-3 font-semibold">Foydalanuvchi</th>
                                    <th className="px-6 py-3 font-semibold">Qoidabuzarlik Sababi (Reason)</th>
                                    <th className="px-6 py-3 font-semibold">Holat</th>
                                    <th className="px-6 py-3 font-semibold">Harakat</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/50">
                                {loading ? (
                                    <tr><td colSpan={5} className="text-center py-8 text-slate-500">Yuklanmoqda...</td></tr>
                                ) : alerts.length === 0 ? (
                                    <tr><td colSpan={5} className="text-center py-8 text-slate-500">Alertlar mavjud emas</td></tr>
                                ) : alerts.map((alert) => (
                                    <tr key={alert.id} className="hover:bg-slate-800/20">
                                        <td className="px-6 py-4 text-slate-400 font-mono">
                                            {new Date(alert.created_at).toLocaleString('uz-UZ')}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-white font-medium">{alert.profiles?.full_name || 'Noma\'lum'}</div>
                                            <div className="text-xs text-slate-500 font-mono">{alert.profiles?.phone || alert.user_id?.slice(0, 8)}</div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-slate-300 bg-slate-800 px-2 py-1 rounded font-mono text-xs border border-slate-700">
                                                {alert.reason_code}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <Badge variant="outline" className={alert.status === 'open' ? 'border-red-500/50 text-red-500 bg-red-500/10' : 'border-emerald-500/50 text-emerald-500 bg-emerald-500/10'}>
                                                {alert.status.toUpperCase()}
                                            </Badge>
                                        </td>
                                        <td className="px-6 py-4">
                                            {alert.status === 'open' && (
                                                <Button size="sm" variant="destructive" className="bg-red-900 hover:bg-red-800 text-red-100 w-full">
                                                    <ShieldBan className="w-4 h-4 mr-2" /> Bloklash
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
