import { useState } from "react";
import { Megaphone, Send, Smartphone, Bell, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Helmet } from "react-helmet-async";
import { toast } from "sonner";

export default function AdminPushSMS() {
    const [loading, setLoading] = useState(false);
    const [type, setType] = useState<'push' | 'sms'>('push');

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        // Mock Action
        setTimeout(() => {
            toast.success(`${type.toUpperCase()} xabari barcha tanlangan foydalanuvchilarga yuborildi!`);
            setLoading(false);
        }, 1500);
    };

    return (
        <div className="space-y-6 max-w-4xl mx-auto">
            <Helmet><title>Push va SMS Kampaniyalar</title></Helmet>

            <div>
                <h1 className="text-3xl font-black text-slate-100 flex items-center gap-2">
                    <Megaphone className="text-blue-500 w-8 h-8" /> Marketing: Push & SMS
                </h1>
                <p className="text-slate-400">Foydalanuvchilarga xabarnoma va aksiyalarni yuborish markazi</p>
            </div>

            <div className="flex gap-4 mb-6">
                <Button
                    variant={type === 'push' ? 'default' : 'outline'}
                    onClick={() => setType('push')}
                    className={type === 'push' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-slate-900 border-slate-700'}
                >
                    <Bell className="w-4 h-4 mr-2" /> Push Notification
                </Button>
                <Button
                    variant={type === 'sms' ? 'default' : 'outline'}
                    onClick={() => setType('sms')}
                    className={type === 'sms' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-slate-900 border-slate-700'}
                >
                    <Smartphone className="w-4 h-4 mr-2" /> SMS Xabarnoma
                </Button>
            </div>

            <Card className="bg-slate-900 border-slate-800">
                <CardHeader>
                    <CardTitle>{type === 'push' ? 'Yangi Push Xabar' : 'Yangi SMS Kampaniya'}</CardTitle>
                    <CardDescription>
                        {type === 'push'
                            ? "Firebase Cloud Messaging (FCM) orqali qurilmalarga yuborish."
                            : "Eskiz.uz orqali ro'yxatdan o'tgan telefon raqamlariga SMS yuborish. (1 ta SMS taxminan 160 belgi)"}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSend} className="space-y-6">
                        {type === 'push' && (
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-slate-300">Sarlavha (Title)</label>
                                <Input required placeholder="Masalan: Katta Chegirmalar Boshlandi!" className="bg-slate-950 border-slate-700" />
                            </div>
                        )}

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-slate-300">Xabar Matni (Message)</label>
                            <Textarea required placeholder="Xabar matnini kiriting..." className="bg-slate-950 border-slate-700 min-h-[120px]" />
                            {type === 'sms' && <p className="text-xs text-slate-500 text-right">0 / 160 belgi</p>}
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-slate-300">Kimga jo'natiladi? (Segment)</label>
                            <select className="w-full h-10 px-3 py-2 bg-slate-950 border border-slate-700 rounded-md text-sm text-slate-200">
                                <option>Barcha foydalanuvchilar (18,200)</option>
                                <option>Faqat faol mijozlar (12,500)</option>
                                <option>VIP mijozlar (1,800)</option>
                                <option>Sotuvchilar (450)</option>
                            </select>
                        </div>

                        <Button type="submit" disabled={loading} className="w-full bg-blue-600 hover:bg-blue-700 h-12 text-md font-bold">
                            {loading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Send className="w-5 h-5 mr-2" />}
                            {type === 'push' ? 'Push Xabarni Yuborish' : 'SMS Kampaniyani Boshlash'}
                        </Button>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
