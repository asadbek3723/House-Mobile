import { useState, useEffect } from "react";
import { escrowService, type SellerWallet, type EscrowAccount } from "@/services/api/escrow";
import {
    Wallet,
    Clock,
    ArrowUpRight,
    ArrowDownLeft,
    History,
    ShieldCheck,
    AlertCircle,
    ChevronRight,
    TrendingUp,
    DollarSign,
    ArrowRightLeft,
    Banknote
} from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { useNavigate } from "react-router-dom";

export default function SellerWalletPage() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [wallet, setWallet] = useState<SellerWallet | null>(null);
    const [transactions, setTransactions] = useState<any[]>([]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            setLoading(true);
            const [walletData, txData] = await Promise.all([
                escrowService.getSellerWallet(),
                escrowService.getTransactions()
            ]);
            setWallet(walletData);
            setTransactions(txData);
        } catch (error) {
            console.error("Failed to load wallet:", error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
                <Loader />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-zinc-950 pb-24">
            {/* Header */}
            <div className="px-4 pt-12 pb-6">
                <button onClick={() => navigate(-1)} className="text-zinc-500 mb-6 text-sm font-medium">
                    ← Orqaga
                </button>
                <div className="flex items-center gap-4 mb-8">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 flex items-center justify-center text-emerald-500">
                        <Wallet className="h-6 w-6" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-white tracking-tight">Mening Hamyonim</h1>
                        <p className="text-zinc-500 text-xs">Sotuvlar va balans boshqaruvi</p>
                    </div>
                </div>

                {/* Main Balance Card */}
                <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-zinc-900 to-black border border-white/5 p-8 shadow-2xl mb-6">
                    <div className="absolute top-0 right-0 p-8 opacity-10">
                        <DollarSign className="h-24 w-24 text-white" />
                    </div>

                    <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.3em] mb-2">Asosiy Balans</p>
                    <h2 className="text-4xl font-black text-white tracking-tighter mb-8">
                        {formatCurrency(wallet?.balance || 0)}
                    </h2>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-white/5 rounded-3xl p-4 border border-white/5">
                            <div className="flex items-center gap-2 mb-1">
                                <Clock className="h-3 w-3 text-amber-500" />
                                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Muzlatilgan</span>
                            </div>
                            <p className="text-lg font-black text-white">
                                {formatCurrency(wallet?.pending_balance || 0)}
                            </p>
                        </div>
                        <div className="bg-white/5 rounded-3xl p-4 border border-white/5">
                            <div className="flex items-center gap-2 mb-1">
                                <TrendingUp className="h-3 w-3 text-emerald-500" />
                                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Jami Foyda</span>
                            </div>
                            <p className="text-lg font-black text-white">
                                {formatCurrency(wallet?.total_earned || 0)}
                            </p>
                        </div>
                    </div>

                    <button className="w-full mt-6 py-4 bg-white text-black rounded-2xl font-black text-sm active:scale-95 transition-all">
                        Pulni Yechib Olish
                    </button>
                </div>

                {/* Info Alert */}
                <div className="bg-zinc-900/50 border border-emerald-500/20 rounded-2xl p-4 mb-8 flex gap-3">
                    <ShieldCheck className="h-5 w-5 text-emerald-500 shrink-0" />
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                        <strong className="text-emerald-500">Xavfsiz Bitim:</strong> Mablag'lar haridor mahsulotni tasdiqlaganidan so'ng yoki 24 soatdan keyin avtomatik ravishda balansingizga o'tkaziladi.
                    </p>
                </div>

                {/* Transaction History */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between px-2">
                        <h3 className="text-sm font-bold text-white uppercase tracking-widest">Tarix</h3>
                        <History className="h-4 w-4 text-zinc-600" />
                    </div>

                    <div className="space-y-2">
                        {transactions.length === 0 ? (
                            <div className="py-12 text-center">
                                <ArrowRightLeft className="h-12 w-12 text-zinc-800 mx-auto mb-4" />
                                <p className="text-zinc-600 text-sm">Hali operatsiyalar mavjud emas</p>
                            </div>
                        ) : (
                            transactions.map((tx, i) => (
                                <div key={tx.id} className="bg-zinc-900 border border-white/5 rounded-2xl p-4 flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                        <div className={cn(
                                            "w-10 h-10 rounded-xl flex items-center justify-center",
                                            tx.type === 'RELEASE' ? "bg-emerald-500/10 text-emerald-500" : "bg-white/5 text-zinc-400"
                                        )}>
                                            {tx.type === 'RELEASE' ? <ArrowUpRight className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
                                        </div>
                                        <div>
                                            <p className="text-sm font-bold text-white">
                                                {tx.type === 'HOLD' ? 'Escrow (Muzlatildi)' : 'Mablag\' tushdi'}
                                            </p>
                                            <p className="text-[10px] text-zinc-500">
                                                {new Date(tx.created_at).toLocaleDateString()} • {tx.provider || 'Internal'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className={cn(
                                            "text-sm font-black",
                                            tx.type === 'RELEASE' ? "text-emerald-500" : "text-white"
                                        )}>
                                            {tx.type === 'RELEASE' ? '+' : ''}{formatCurrency(tx.amount)}
                                        </p>
                                        <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-tighter">
                                            {tx.status}
                                        </p>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

function Loader() {
    return (
        <div className="flex flex-col items-center gap-3">
            <div className="w-10 h-10 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
            <span className="text-xs text-zinc-600 font-medium">Hamyon yuklanmoqda...</span>
        </div>
    );
}
