import { useState, useEffect } from "react";
import { Users, MapPin, UserCheck, UserMinus, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Helmet } from "react-helmet-async";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";

export default function AdminCRM() {
    const [segments, setSegments] = useState<any[]>([]);
    const [geoData, setGeoData] = useState<any[]>([]);

    useEffect(() => {
        // In a real app, fetches from analytical tables. Mocking for UI demonstration.
        setSegments([
            { name: "Yangi Mijozlar", icon: Users, count: 4200, percent: "18%", color: "text-blue-400", bg: "bg-blue-500/10" },
            { name: "Faol Mijozlar", icon: UserCheck, count: 12500, percent: "54%", color: "text-emerald-400", bg: "bg-emerald-500/10" },
            { name: "VIP (Juda faol)", icon: ShieldCheck, count: 1800, percent: "8%", color: "text-purple-400", bg: "bg-purple-500/10" },
            { name: "Yo'qotish xavfi bor", icon: UserMinus, count: 4800, percent: "20%", color: "text-amber-400", bg: "bg-amber-500/10" }
        ]);

        setGeoData([
            { region: "Toshkent sh.", users: 8500 },
            { region: "Samarqand v.", users: 3200 },
            { region: "Farg'ona v.", users: 2800 },
            { region: "Andijon v.", users: 2400 },
            { region: "Namangan v.", users: 2100 },
            { region: "Buxoro v.", users: 1500 },
            { region: "Qashqadaryo v.", users: 1300 },
            { region: "Surxondaryo v.", users: 950 },
        ]);
    }, []);

    return (
        <div className="space-y-6">
            <Helmet><title>CRM va User Segment - Admin</title></Helmet>

            <div>
                <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Users className="text-blue-500 w-8 h-8" /> CRM & User Segmentation
                </h1>
                <p className="text-slate-500 dark:text-slate-400">Foydalanuvchilar holati, retention va geo-analiz</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {segments.map((seg, idx) => (
                    <Card key={idx} className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                        <CardContent className="p-6">
                            <div className="flex justify-between items-start mb-4">
                                <div className={`p-3 rounded-lg ${seg.bg} ${seg.color}`}>
                                    <seg.icon className="w-6 h-6" />
                                </div>
                                <Badge variant="outline" className="border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 text-slate-700 dark:text-slate-300">
                                    {seg.percent}
                                </Badge>
                            </div>
                            <h3 className="text-2xl font-black text-slate-900 dark:text-white">{seg.count.toLocaleString()}</h3>
                            <p className="text-sm font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider mt-1">{seg.name}</p>
                        </CardContent>
                    </Card>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2"><MapPin className="text-emerald-500 w-5 h-5" /> Geo Analitika</CardTitle>
                        <CardDescription>Viloyatlar kesimida faol foydalanuvchilar soni</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="h-[350px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={geoData} layout="vertical" margin={{ top: 5, right: 30, left: 40, bottom: 5 }}>
                                    <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#1e293b" />
                                    <XAxis type="number" tick={{ fill: '#64748b' }} axisLine={false} tickLine={false} />
                                    <YAxis dataKey="region" type="category" tick={{ fill: '#cbd5e1', fontSize: 12 }} axisLine={false} tickLine={false} width={100} />
                                    <Tooltip cursor={{ fill: 'rgba(30, 41, 59, 0.5)' }} contentStyle={{ backgroundColor: 'rgba(15, 23, 42, 0.9)', borderColor: '#1e293b' }} />
                                    <Bar dataKey="users" radius={[0, 4, 4, 0]}>
                                        {geoData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={index === 0 ? '#3B82F6' : '#64748b'} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>

                <Card className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800">
                    <CardHeader>
                        <CardTitle>Retention (Qaytish) Ko'rsatkichi</CardTitle>
                        <CardDescription>Oylik aktivlik guruhlari kesimida</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-6 mt-4">
                            <div>
                                <div className="flex justify-between items-center text-sm mb-1">
                                    <span className="text-slate-700 dark:text-slate-300">1-oy (Yangi foydalanuvchilar qaytishi)</span>
                                    <span className="font-bold text-emerald-400">42%</span>
                                </div>
                                <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                    <div className="h-full bg-emerald-500 rounded-full" style={{ width: '42%' }}></div>
                                </div>
                            </div>
                            <div>
                                <div className="flex justify-between items-center text-sm mb-1">
                                    <span className="text-slate-700 dark:text-slate-300">3-oy (Doimiy mijozga aylanishi)</span>
                                    <span className="font-bold text-blue-400">28%</span>
                                </div>
                                <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                    <div className="h-full bg-blue-500 rounded-full" style={{ width: '28%' }}></div>
                                </div>
                            </div>
                            <div>
                                <div className="flex justify-between items-center text-sm mb-1">
                                    <span className="text-slate-700 dark:text-slate-300">6-oy (Sodiq mijozlar)</span>
                                    <span className="font-bold text-purple-400">15%</span>
                                </div>
                                <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                    <div className="h-full bg-purple-500 rounded-full" style={{ width: '15%' }}></div>
                                </div>
                            </div>
                        </div>
                        <p className="text-xs text-slate-500 mt-8 text-center bg-slate-100 dark:bg-slate-100 dark:bg-slate-800/20 p-4 rounded-lg">
                            Statistika kunlik cron funksiyalar (mv_retention) tomonidan hisoblanadi.
                        </p>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
