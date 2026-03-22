import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Clock, Download, Search, ShieldCheck } from "lucide-react";
import { Helmet } from "react-helmet-async";
import { cn } from "@/lib/utils";

export default function AdminAuditLog() {
    const [logs, setLogs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");

    useEffect(() => {
        const fetchLogs = async () => {
            setLoading(true);
            const { data, error } = await supabase
                .from('supervisor_audit_logs')
                .select(`*, profiles!supervisor_id(full_name, role)`)
                .order('created_at', { ascending: false })
                .limit(100);
            if (!error && data) setLogs(data);
            setLoading(false);
        };
        fetchLogs();
    }, []);

    const filtered = logs.filter(l =>
        !searchQuery.trim() ||
        (l.action_type?.toLowerCase() || "").includes(searchQuery.toLowerCase()) ||
        (l.profiles?.full_name?.toLowerCase() || "").includes(searchQuery.toLowerCase())
    );

    return (
        <div className="space-y-4 pb-6">
            <Helmet><title>Audit Log - Harakatlar Tarixi</title></Helmet>

            {/* Header */}
            <div className="bg-[#0e1829] px-4 py-5 rounded-2xl border border-white/[0.08]">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2 mb-0.5">
                            <ShieldCheck className="h-5 w-5 text-emerald-400" strokeWidth={2} />
                            <h1 className="text-xl font-black text-slate-100 tracking-tight">Audit Log</h1>
                        </div>
                        <p className="text-slate-500 text-xs">Kim, qachon, nimani o'zgartirganligi tarixi</p>
                    </div>
                    <button className="h-9 w-9 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0">
                        <Download className="h-4 w-4 text-slate-400" />
                    </button>
                </div>
            </div>

            {/* Search */}
            <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input
                    type="text"
                    placeholder="Harakat turi / Qidiruv..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#0e1829] border border-white/[0.08] text-slate-200 text-sm placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-[#3C50E0]/40 font-mono"
                />
            </div>

            {/* Log container */}
            <div className="bg-[#0e1829] rounded-2xl border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-3.5 border-b border-white/[0.04] flex items-center justify-between">
                    <div>
                        <p className="text-sm font-black text-slate-100">Oxirgi harakatlar yozuvi</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">Barcha admin, moderator va supervisor harakatlar</p>
                    </div>
                    {filtered.length > 0 && (
                        <span className="text-[10px] font-black text-slate-600 bg-white/[0.04] px-2.5 py-1 rounded-full border border-white/[0.06]">
                            {filtered.length} ta yozuv
                        </span>
                    )}
                </div>

                {loading ? (
                    <div className="py-16 text-center">
                        <p className="text-slate-600 text-sm font-bold">Yuklanmoqda...</p>
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="py-16 flex flex-col items-center gap-3">
                        <div className="h-14 w-14 rounded-2xl bg-white/[0.04] flex items-center justify-center">
                            <ShieldCheck className="h-7 w-7 text-slate-700" />
                        </div>
                        <p className="text-slate-600 text-sm font-bold">Hech qanday ma'lumot topilmadi</p>
                    </div>
                ) : (
                    <>
                        {/* Mobile cards */}
                        <div className="lg:hidden divide-y divide-white/[0.04]">
                            {filtered.map((log) => (
                                <div key={log.id} className="p-4">
                                    <div className="flex items-center justify-between gap-3 mb-2">
                                        <div className="flex items-center gap-2">
                                            <div className="h-7 w-7 rounded-full bg-[#3C50E0]/10 border border-[#3C50E0]/20 flex items-center justify-center shrink-0">
                                                <span className="text-[9px] font-black text-[#3C50E0]">
                                                    {log.profiles?.full_name?.charAt(0) || "S"}
                                                </span>
                                            </div>
                                            <div>
                                                <p className="text-xs font-black text-slate-200 leading-none">{log.profiles?.full_name || 'System'}</p>
                                                <p className="text-[10px] text-slate-600 mt-0.5">{log.profiles?.role || 'automatic'}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <Clock className="h-3 w-3 text-blue-400" />
                                            <span className="text-[10px] text-slate-600 font-mono">{new Date(log.created_at).toLocaleDateString('uz-UZ')}</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">{log.action_type}</span>
                                        {log.target_type && (
                                            <span className="text-[11px] text-slate-500 font-mono truncate max-w-[160px]">{log.target_type}: {log.target_id?.slice(0, 8)}...</span>
                                        )}
                                    </div>
                                    {(log.reason || log.target_meta) && (
                                        <p className="text-[11px] text-slate-600 mt-1.5 truncate">{log.reason || JSON.stringify(log.target_meta)}</p>
                                    )}
                                </div>
                            ))}
                        </div>

                        {/* Desktop table */}
                        <div className="hidden lg:block">
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b border-white/[0.06]">
                                        <th className="text-left px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest w-48">Aktor</th>
                                        <th className="text-left px-4 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest w-44">Harakat</th>
                                        <th className="text-left px-4 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest">Nishon</th>
                                        <th className="text-left px-4 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest flex-1">Sabab</th>
                                        <th className="text-right px-5 py-3 text-[10px] font-bold text-slate-600 uppercase tracking-widest w-36">Vaqt</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/[0.04]">
                                    {filtered.map((log) => (
                                        <tr key={log.id} className="group hover:bg-white/[0.02] transition-colors">
                                            <td className="px-5 py-3.5">
                                                <div className="flex items-center gap-2.5">
                                                    <div className="h-7 w-7 rounded-full bg-[#3C50E0]/10 border border-[#3C50E0]/20 flex items-center justify-center shrink-0">
                                                        <span className="text-[9px] font-black text-[#3C50E0]">{log.profiles?.full_name?.charAt(0) || "S"}</span>
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-[12px] font-semibold text-slate-200 truncate">{log.profiles?.full_name || 'System'}</p>
                                                        <p className="text-[10px] text-slate-600">{log.profiles?.role || 'automatic'}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <span className="text-[10px] font-black px-2 py-1 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 font-mono">{log.action_type}</span>
                                            </td>
                                            <td className="px-4 py-3.5">
                                                {log.target_type ? (
                                                    <span className="text-[11px] text-slate-500 font-mono">{log.target_type}: <span className="text-slate-400">{log.target_id?.slice(0, 12)}...</span></span>
                                                ) : <span className="text-slate-700">—</span>}
                                            </td>
                                            <td className="px-4 py-3.5">
                                                <p className="text-[12px] text-slate-500 truncate max-w-[260px]">
                                                    {log.reason || (log.target_meta ? JSON.stringify(log.target_meta).slice(0, 50) : "—")}
                                                </p>
                                            </td>
                                            <td className="px-5 py-3.5 text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    <Clock className="h-3 w-3 text-slate-600" />
                                                    <span className="text-[11px] text-slate-500 font-mono">{new Date(log.created_at).toLocaleString('uz-UZ', { dateStyle: 'short', timeStyle: 'short' })}</span>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
