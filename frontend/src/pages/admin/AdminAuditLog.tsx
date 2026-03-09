import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, Download, Search, ShieldCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Helmet } from "react-helmet-async";

export default function AdminAuditLog() {
    const [logs, setLogs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchLogs = async () => {
            setLoading(true);
            const { data, error } = await supabase
                .from('supervisor_audit_logs')
                .select(`
          *,
          profiles!supervisor_id(full_name, role)
        `)
                .order('created_at', { ascending: false })
                .limit(100);

            if (!error && data) {
                setLogs(data);
            }
            setLoading(false);
        };

        fetchLogs();
    }, []);

    return (
        <div className="space-y-6">
            <Helmet><title>Audit Log - Harakatlar Tarixi</title></Helmet>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-slate-100 flex items-center gap-2">
                        <ShieldCheck className="text-emerald-500 w-8 h-8" />
                        Audit Log
                    </h1>
                    <p className="text-slate-400">Kim, qachon, nimani o'zgartirganligi tarixi</p>
                </div>
                <div className="flex gap-2">
                    <div className="relative w-64">
                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-500" />
                        <Input type="text" placeholder="Harakat turi / Qidiruv..." className="pl-9 bg-slate-900 border-slate-700 font-mono text-sm" />
                    </div>
                    <Button variant="outline" className="border-slate-700 bg-slate-900"><Download className="w-4 h-4" /></Button>
                </div>
            </div>

            <Card className="bg-slate-900 border-slate-800">
                <CardHeader>
                    <CardTitle>Oxirgi harakatlar yozuvi</CardTitle>
                    <CardDescription>Barcha admin, moderator va supervisor harakatlar chronologik ketma-ketlikda</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left font-mono">
                            <thead className="bg-slate-950/50 text-slate-400">
                                <tr>
                                    <th className="px-6 py-3 font-semibold">Tugallangan Vaqt</th>
                                    <th className="px-6 py-3 font-semibold">Ijrochi</th>
                                    <th className="px-6 py-3 font-semibold">Harakat Turi</th>
                                    <th className="px-6 py-3 font-semibold">Mo'ljal (Target)</th>
                                    <th className="px-6 py-3 font-semibold">Sabab / O'zgarish</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/50">
                                {loading ? (
                                    <tr><td colSpan={5} className="text-center py-8 text-slate-500">Yuklanmoqda...</td></tr>
                                ) : logs.length === 0 ? (
                                    <tr><td colSpan={5} className="text-center py-8 text-slate-500">Hech qanday ma'lumot topilmadi</td></tr>
                                ) : logs.map((log) => (
                                    <tr key={log.id} className="hover:bg-slate-800/20 transition-colors">
                                        <td className="px-6 py-4 flex items-center gap-2 text-slate-400 whitespace-nowrap">
                                            <Clock className="w-4 h-4 text-blue-500" />
                                            {new Date(log.created_at).toLocaleString('uz-UZ')}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-white font-medium">{log.profiles?.full_name || 'System'}</div>
                                            <div className="text-xs text-slate-500">{log.profiles?.role || 'automatic'}</div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <Badge variant="outline" className="bg-blue-500/10 text-blue-400 border-blue-500/20">
                                                {log.action_type}
                                            </Badge>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="text-slate-300">{log.target_type}: {log.target_id?.slice(0, 8)}...</span>
                                        </td>
                                        <td className="px-6 py-4 text-slate-500 max-w-xs truncate">
                                            {log.reason || JSON.stringify(log.target_meta) || '-'}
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
