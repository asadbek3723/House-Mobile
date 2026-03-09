import { useState, useEffect } from "react";
import { useAuthStore } from "@/store/authStore";
import { affiliateService, AffiliateCampaign } from "@/services/api/affiliate";
import { productService } from "@/services/api/products";
import { Product } from "@/types/product";
import {
    Plus,
    Loader2,
    Megaphone,
    Percent,
    DollarSign,
    Trash2,
    Link as LinkIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Helmet } from "react-helmet-async";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { formatPriceNumber } from "@/lib/utils";
import { getImageUrl } from "@/services/api/searchService";
import { Switch } from "@/components/ui/switch";

export default function SellerCampaigns() {
    const { user } = useAuthStore();
    const [loading, setLoading] = useState(true);
    const [campaigns, setCampaigns] = useState<AffiliateCampaign[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [isCreating, setIsCreating] = useState(false);

    // Form state
    const [selectedProductId, setSelectedProductId] = useState<string>("");
    const [commissionType, setCommissionType] = useState<'percentage' | 'fixed'>('percentage');
    const [commissionValue, setCommissionValue] = useState<string>("");
    const [budgetLimit, setBudgetLimit] = useState<string>("");

    useEffect(() => {
        if (!user) return;
        fetchData();
    }, [user]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const [campaignsData, productsData] = await Promise.all([
                affiliateService.getSellerCampaigns(),
                productService.getProductsByUserId(user!.id)
            ]);
            setCampaigns(campaignsData);
            setProducts(productsData);
        } catch (error) {
            console.error("Error fetching data:", error);
            toast.error("Ma'lumotlarni yuklashda xatolik");
        } finally {
            setLoading(false);
        }
    };

    const handleCreateCampaign = async () => {
        if (!selectedProductId) {
            toast.error("Mahsulotni tanlang");
            return;
        }

        const value = parseFloat(commissionValue);
        if (isNaN(value) || value <= 0) {
            toast.error("Komissiya miqdorini to'g'ri kiriting");
            return;
        }

        if (commissionType === 'percentage' && value > 90) {
            toast.error("Foiz 90% dan oshmasligi kerak");
            return;
        }

        try {
            setIsCreating(true);
            const budget = budgetLimit ? parseFloat(budgetLimit) : null;

            await affiliateService.createCampaign({
                product_id: selectedProductId,
                commission_type: commissionType,
                commission_value: value,
                budget_limit: Number.isNaN(budget) ? null : budget,
            });

            toast.success("Kampaniya muvaffaqiyatli yaratildi!");
            setCreateDialogOpen(false);
            resetForm();
            fetchData();
        } catch (error: any) {
            console.error("Error creating campaign:", error);
            if (error?.code === '23505') {
                toast.error("Bu mahsulot uchun allaqachon kampaniya mavjud!");
            } else {
                toast.error("Xatolik yuz berdi");
            }
        } finally {
            setIsCreating(false);
        }
    };

    const resetForm = () => {
        setSelectedProductId("");
        setCommissionType('percentage');
        setCommissionValue("");
        setBudgetLimit("");
    };

    const toggleCampaignStatus = async (id: string, currentStatus: boolean) => {
        try {
            await affiliateService.updateCampaignStatus(id, !currentStatus);
            toast.success(currentStatus ? "Kampaniya to'xtatildi" : "Kampaniya faollashtirildi");
            setCampaigns(prev => prev.map(c => c.id === id ? { ...c, is_active: !currentStatus } : c));
        } catch (error) {
            toast.error("Holatni o'zgartirishda xatolik");
        }
    };

    const deleteCampaign = async (id: string) => {
        if (!confirm("Haqiqatan ham bu kampaniyani o'chirmoqchimisiz?")) return;
        try {
            await affiliateService.deleteCampaign(id);
            toast.success("Kampaniya o'chirildi");
            setCampaigns(prev => prev.filter(c => c.id !== id));
        } catch (error) {
            toast.error("O'chirishda xatolik");
        }
    };

    const copyInviteLink = (productId: string) => {
        // Generate a deep link for bloggers to find this product
        const url = `${window.location.origin}/product/${productId}?affiliate=true`;
        navigator.clipboard.writeText(url);
        toast.success("Sotuv havolasi nusxalandi! Bloggerlarga yuboring.");
    };

    if (loading) {
        return (
            <div className="h-[500px] flex items-center justify-center">
                <Loader2 className="h-8 w-8 text-primary animate-spin" />
            </div>
        );
    }

    const activeCampaigns = campaigns.filter(c => c.is_active);
    const totalPaidOut = campaigns.reduce((acc, c) => acc + Number(c.total_paid || 0), 0);

    return (
        <div className="p-4 md:p-6 lg:p-8 max-w-[1600px] mx-auto pb-24">
            <Helmet>
                <title>Marketing va Kampaniyalar | House Mobile Sotuvchi</title>
            </Helmet>

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-3xl lg:text-4xl font-black tracking-tight text-foreground">
                        Hamkorlik <span className="text-orange-500">(Affiliate)</span>
                    </h1>
                    <p className="text-muted-foreground mt-1">Bloggerlar orqali sotuvlaringizni oshiring</p>
                </div>
                <Button
                    onClick={() => setCreateDialogOpen(true)}
                    className="bg-primary hover:bg-primary/90 shadow-lg shadow-primary/20 rounded-xl"
                >
                    <Plus className="mr-2 h-4 w-4" />
                    Yangi Kampaniya
                </Button>
            </div>

            {/* Main Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
                <Card className="border-l-4 border-l-blue-500 shadow-sm bg-card">
                    <CardContent className="pt-6">
                        <div className="flex justify-between items-center mb-2">
                            <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Jami kampaniyalar</p>
                            <Megaphone className="h-5 w-5 text-blue-500" />
                        </div>
                        <p className="text-3xl font-black">{campaigns.length}</p>
                        <p className="text-xs text-muted-foreground mt-1">{activeCampaigns.length} ta faol</p>
                    </CardContent>
                </Card>
                <Card className="border-l-4 border-l-emerald-500 shadow-sm bg-card">
                    <CardContent className="pt-6">
                        <div className="flex justify-between items-center mb-2">
                            <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">To'langan ustama</p>
                            <DollarSign className="h-5 w-5 text-emerald-500" />
                        </div>
                        <p className="text-3xl font-black">{formatPriceNumber(totalPaidOut)} <span className="text-base font-normal">UZS</span></p>
                        <p className="text-xs text-muted-foreground mt-1">Bloggerlarga tarqatilgan jami foiz</p>
                    </CardContent>
                </Card>
                <Card className="border-l-4 border-l-orange-500 shadow-sm bg-card">
                    <CardContent className="pt-6">
                        <div className="flex justify-between items-center mb-2">
                            <p className="text-sm font-bold uppercase tracking-wider text-muted-foreground">O'rtacha foiz</p>
                            <Percent className="h-5 w-5 text-orange-500" />
                        </div>
                        <p className="text-3xl font-black">
                            {campaigns.filter(c => c.commission_type === 'percentage').length > 0
                                ? Math.round(campaigns.filter(c => c.commission_type === 'percentage').reduce((acc, c) => acc + Number(c.commission_value), 0) / campaigns.filter(c => c.commission_type === 'percentage').length)
                                : 0}%
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">Platforma bo'yicha</p>
                    </CardContent>
                </Card>
            </div>

            {/* Campaigns Table */}
            <Card className="shadow-sm border-0 ring-1 ring-border bg-card">
                <CardHeader>
                    <CardTitle className="text-lg font-bold">Kampaniyalar ro'yxati</CardTitle>
                    <CardDescription>Bloggerlarga taklif qilingan mukofotlar va ularning faolligi</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                    {campaigns.length === 0 ? (
                        <div className="text-center py-16 px-4">
                            <div className="h-16 w-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
                                <Megaphone className="h-8 w-8" />
                            </div>
                            <h3 className="text-xl font-bold mb-2">Hech qanday kampaniya yo'q</h3>
                            <p className="text-muted-foreground max-w-sm mx-auto mb-6">
                                Sotuvlaringizni oshirish uchun mahsulotlaringizga foiz yoki qat'iy ustama belgilang va bloggerlarni jalb qiling.
                            </p>
                            <Button onClick={() => setCreateDialogOpen(true)}>
                                <Plus className="mr-2 h-4 w-4" />
                                Birinchi kampaniyani yaratish
                            </Button>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Mahsulot</TableHead>
                                        <TableHead>Komissiya</TableHead>
                                        <TableHead>To'langan</TableHead>
                                        <TableHead>Holat</TableHead>
                                        <TableHead className="text-right">Harakatlar</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {campaigns.map((campaign) => (
                                        <TableRow key={campaign.id} className="hover:bg-muted/50 transition-colors">
                                            <TableCell>
                                                <div className="flex items-center gap-3">
                                                    {campaign.product?.product_media?.[0]?.url ? (
                                                        <div className="w-10 h-10 rounded-md overflow-hidden bg-muted flex-shrink-0">
                                                            <img
                                                                src={getImageUrl(campaign.product.product_media[0].url)}
                                                                alt={campaign.product?.title || "Product"}
                                                                className="w-full h-full object-cover"
                                                            />
                                                        </div>
                                                    ) : (
                                                        <div className="w-10 h-10 rounded-md bg-muted flex flex-shrink-0 items-center justify-center">
                                                            <Megaphone className="h-4 w-4 text-muted-foreground" />
                                                        </div>
                                                    )}
                                                    <div className="max-w-[200px] sm:max-w-xs">
                                                        <p className="font-semibold text-sm truncate" title={campaign.product?.title}>
                                                            {campaign.product?.title || "Nomalum mahsulot"}
                                                        </p>
                                                        <p className="text-xs text-muted-foreground">
                                                            {formatPriceNumber(campaign.product?.price || 0)} UZS
                                                        </p>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className={`font-bold ${campaign.commission_type === 'percentage'
                                                        ? 'border-orange-500/50 text-orange-600 bg-orange-500/10'
                                                        : 'border-blue-500/50 text-blue-600 bg-blue-500/10'
                                                    }`}>
                                                    {campaign.commission_type === 'percentage'
                                                        ? `${campaign.commission_value}%`
                                                        : `${formatPriceNumber(campaign.commission_value)} UZS`
                                                    }
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="font-semibold text-emerald-600">
                                                {formatPriceNumber(campaign.total_paid || 0)} UZS
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    <Switch
                                                        checked={campaign.is_active}
                                                        onCheckedChange={() => toggleCampaignStatus(campaign.id, campaign.is_active)}
                                                    />
                                                    <span className="text-xs font-semibold">
                                                        {campaign.is_active ? (
                                                            <span className="text-emerald-500">Faol</span>
                                                        ) : (
                                                            <span className="text-muted-foreground">To'xtatilgan</span>
                                                        )}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Button
                                                        size="icon"
                                                        variant="ghost"
                                                        className="text-blue-500 hover:text-blue-600 hover:bg-blue-500/10 h-8 w-8"
                                                        onClick={() => copyInviteLink(campaign.product_id)}
                                                        title="Bloggerlar uchun havola nusxasi"
                                                    >
                                                        <LinkIcon className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        size="icon"
                                                        variant="ghost"
                                                        className="text-red-500 hover:text-red-600 hover:bg-red-500/10 h-8 w-8"
                                                        onClick={() => deleteCampaign(campaign.id)}
                                                        title="O'chirish"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Create Campaign Dialog */}
            <Dialog open={createDialogOpen} onOpenChange={(open) => {
                setCreateDialogOpen(open);
                if (!open) resetForm();
            }}>
                <DialogContent className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>Yangi Kampaniya yaratish</DialogTitle>
                        <DialogDescription>
                            Bloggerlarga mahsulotingizni reklama qilishlari uchun ustama (komissiya) belgilang
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label>Mahsulotni tanlang</Label>
                            <Select value={selectedProductId} onValueChange={setSelectedProductId}>
                                <SelectTrigger>
                                    {selectedProductId ? (
                                        <span className="truncate pr-4">{products.find(p => p.id === selectedProductId)?.title}</span>
                                    ) : (
                                        <SelectValue placeholder="Mahsulot tanlang..." />
                                    )}
                                </SelectTrigger>
                                <SelectContent className="max-h-[300px]">
                                    {products.map(p => (
                                        <SelectItem key={p.id} value={p.id} disabled={campaigns.some(c => c.product_id === p.id)}>
                                            <div className="flex justify-between items-center w-full min-w-[300px] gap-4">
                                                <span className="truncate max-w-[200px]">{p.title}</span>
                                                <span className="text-xs text-muted-foreground whitespace-nowrap">{formatPriceNumber(p.price)} UZS</span>
                                            </div>
                                        </SelectItem>
                                    ))}
                                    {products.length === 0 && (
                                        <p className="text-sm p-2 text-muted-foreground text-center">Sizda faol mahsulotlar yo'q</p>
                                    )}
                                </SelectContent>
                            </Select>
                            {products.length > 0 && selectedProductId && campaigns.some(c => c.product_id === selectedProductId) && (
                                <p className="text-xs text-red-500 font-medium">Bu mahsulot allaqachon biriktirilgan.</p>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Komissiya turi</Label>
                                <Select value={commissionType} onValueChange={(v: any) => setCommissionType(v)}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="percentage">Foiz (%)</SelectItem>
                                        <SelectItem value="fixed">Qat'iy summa (UZS)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label>Miqdor</Label>
                                <div className="relative">
                                    <Input
                                        type="number"
                                        placeholder={commissionType === 'percentage' ? "Masalan: 15" : "Masalan: 50000"}
                                        value={commissionValue}
                                        onChange={(e) => setCommissionValue(e.target.value)}
                                        className="pl-8"
                                    />
                                    <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-muted-foreground">
                                        {commissionType === 'percentage' ? <Percent className="h-3.5 w-3.5" /> : <DollarSign className="h-3.5 w-3.5" />}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2 pt-2 border-t mt-4">
                            <Label className="flex items-center gap-2 mt-2">
                                Byudjet limiti <span className="text-xs font-normal text-muted-foreground">(Ixtiyoriy)</span>
                            </Label>
                            <p className="text-xs text-muted-foreground mb-2">Agar byudjet tugasa, kampaniya avtomatik to'xtatiladi.</p>
                            <Input
                                type="number"
                                placeholder="Cheksiz bo'lishi uchun bo'sh qoldiring"
                                value={budgetLimit}
                                onChange={(e) => setBudgetLimit(e.target.value)}
                            />
                        </div>
                    </div>

                    <DialogFooter>
                        <Button variant="outline" onClick={() => setCreateDialogOpen(false)} disabled={isCreating}>
                            Bekor qilish
                        </Button>
                        <Button onClick={handleCreateCampaign} disabled={isCreating || !selectedProductId || !commissionValue}>
                            {isCreating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Megaphone className="h-4 w-4 mr-2" />}
                            Kampaniya yaratish
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
