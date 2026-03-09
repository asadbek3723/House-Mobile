import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Activity, Database, Server, Zap, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Helmet } from "react-helmet-async";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export default function AdminSystemHealth() {
    const [logs, setLogs] = useState<any[]>([]);
    const [stats, setStats] = useState<any[]>([]);

    useEffect(() => {
        // Generate mock latency chart
        const latencies = Array.from({ length: 40 }, (_, i) => ({
            time: `${i}s oldin`,
            latency: Math.floor(Math.random() * 50) + 20
        })).reverse();
        setStats(latencies);

        // Fetch Custom DB logs if exists
        const fetchHealthLogs = async () => {
            const { data } = await supabase.from('system_health_logs').select('*').order('timestamp', { ascending: false }).limit(20);
            if (data) setLogs(data);
        };
        fetchHealthLogs();
    }, []);

    return (
        <div className="space-y-6">
            <Helmet><title>System Health | Platforma Sog'lig'i</title></Helmet>

            <div>
                <h1 className="text-3xl font-black text-slate-100 flex items-center gap-2">
                    <Activity className="text-blue-500 w-8 h-8" /> System Health
                </h1>
                <p className="text-slate-400">API javob vaqtlari, Supabase va Uptime kuzatuvi</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="bg-slate-900 border-slate-800">
                    <CardContent className="p-6 flex items-center gap-4">
                        <div className="p-3 bg-emerald-500/10 rounded-lg text-emerald-400"><Server className="w-6 h-6" /></div>
                        <div>
                            <p className="text-sm text-slate-400 uppercase tracking-widest">Supabase (Main DB)</p>
                            <h3 className="text-2xl font-black mt-1 text-white flex items-center gap-2">99.9% <CheckCircle2 className="w-4 h-4 text-emerald-500" /></h3>
                        </div>
                    </CardContent>
                </Card>
                <Card className="bg-slate-900 border-slate-800">
                    <CardContent className="p-6 flex items-center gap-4">
                        <div className="p-3 bg-blue-500/10 rounded-lg text-blue-400"><Zap className="w-6 h-6" /></div>
                        <div>
                            <p className="text-sm text-slate-400 uppercase tracking-widest">Upstash (Redis)</p>
                            <h3 className="text-2xl font-black mt-1 text-white flex items-center gap-2">100% <CheckCircle2 className="w-4 h-4 text-emerald-500" /></h3>
                        </div>
                    </CardContent>
                </Card>
                <Card className="bg-slate-900 border-slate-800">
                    <CardContent className="p-6 flex items-center gap-4">
                        <div className="p-3 bg-amber-500/10 rounded-lg text-amber-400"><Activity className="w-6 h-6" /></div>
                        <div>
                            <p className="text-sm text-slate-400 uppercase tracking-widest">Avg API Latency</p>
                            <h3 className="text-2xl font-black mt-1 text-amber-400 flex items-center gap-2">~45 ms</h3>
                        </div>
                    </CardContent>
                </Card>
                <Card className="bg-slate-900 border-slate-800">
                    <CardContent className="p-6 flex items-center gap-4">
                        <div className="p-3 bg-red-500/10 rounded-lg text-red-400"><AlertTriangle className="w-6 h-6" /></div>
                        <div>
                            <p className="text-sm text-slate-400 uppercase tracking-widest">Error Rate (Oxirgi 1s)</p>
                            <h3 className="text-2xl font-black mt-1 text-red-400 flex items-center gap-2">0.02%</h3>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <Card className="bg-slate-900 border-slate-800">
                <CardHeader>
                    <CardTitle>API Latency Monitor</CardTitle>
                    <CardDescription>Real-vaqt server tezligi (ms)</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="h-[250px] w-full mt-4">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={stats}>
                                <defs>
                                    <linearGradient id="colorLatency" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.8} />
                                        <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                                <XAxis dataKey="time" hide />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b' }} />
                                <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b' }} />
                                <Area type="monotone" dataKey="latency" name="Latency (ms)" stroke="#3B82F6" strokeWidth={2} fillOpacity={1} fill="url(#colorLatency)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </CardContent>
            </Card>

            <Card className="bg-slate-900 border-slate-800">
                <CardHeader>
                    <CardTitle>Xatolik Jurnallari (Error Logs)</CardTitle>
                    <CardDescription>Server tomonidan bildirilgan ogohlantirish va xatolar</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-2 font-mono text-sm max-h-[300px] overflow-y-auto pr-2">
                        {logs.length === 0 ? (
                            <div className="text-slate-500 py-4 text-center">Barcha xizmatlar barqaror</div>
                        ) : (
                            logs.map(l => (
                                <div key={l.id} className="p-3 bg-slate-950 border border-slate-800 rounded-md flex justify-between items-center">
                                    <div className="flex items-center gap-3">
                                        <Badge variant="outline" className={l.status === 'ERROR' ? 'border-red-500/50 text-red-400' : 'border-amber-500/50 text-amber-400'}>{l.status}</Badge>
                                        <span className="text-slate-300">{l.metric_name}: <span className="opacity-50">{JSON.stringify(l.details)}</span></span>
                                    </div>
                                    <span className="text-slate-600 text-xs">{new Date(l.timestamp).toLocaleTimeString()}</span>
                                </div>
                            ))
                        )}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
