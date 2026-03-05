import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useNavigate } from "react-router-dom";
import {
    Eye, Heart, MessageSquare, FileText, Video,
    Loader2, Plus, BarChart3, Search, Filter,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthStore } from "@/store/authStore";
import { useBloggerStore } from "@/store/bloggerStore";
import { bloggerService } from "@/services/api/blogger";
import { toast } from "sonner";
import type { ContentItem } from "@/store/bloggerStore";

export default function BloggerContent() {
    const { user } = useAuthStore();
    const { content, contentLoading, setContent, setContentLoading } = useBloggerStore();
    const [tab, setTab] = useState<"all" | "post" | "reel">("all");
    const [search, setSearch] = useState("");
    const [sort, setSort] = useState<"newest" | "views" | "earnings">("newest");
    const navigate = useNavigate();

    useEffect(() => {
        if (!user?.id || content.length > 0) return;
        setContentLoading(true);
        bloggerService.getMyContent(user.id)
            .then(setContent)
            .catch(() => toast.error("Kontent yuklanmadi"))
            .finally(() => setContentLoading(false));
    }, [user?.id]);

    const filtered = content
        .filter((c) => tab === "all" || c.type === tab)
        .filter((c) => c.title.toLowerCase().includes(search.toLowerCase()))
        .sort((a, b) => {
            if (sort === "views") return b.views - a.views;
            if (sort === "earnings") return b.earnings - a.earnings;
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });

    return (
        <>
            <Helmet>
                <title>Kontent | Blogger Panel</title>
            </Helmet>

            <div className="space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-black">Mening Kontentim</h1>
                        <p className="text-sm text-muted-foreground mt-1">
                            Barcha post va reellaringiz
                        </p>
                    </div>
                    <Button
                        onClick={() => navigate("/upload")}
                        className="bg-gradient-to-r from-violet-500 to-purple-600 hover:opacity-90 rounded-xl gap-2"
                    >
                        <Plus className="h-4 w-4" />
                        Yangi kontent
                    </Button>
                </div>

                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Kontent qidirish..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="pl-9 rounded-xl"
                        />
                    </div>
                    <Select value={sort} onValueChange={(v) => setSort(v as typeof sort)}>
                        <SelectTrigger className="w-full sm:w-44 rounded-xl">
                            <Filter className="h-4 w-4 mr-2" />
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="newest">Eng yangi</SelectItem>
                            <SelectItem value="views">Ko'rishlar bo'yicha</SelectItem>
                            <SelectItem value="earnings">Daromad bo'yicha</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                {/* Tabs */}
                <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
                    <TabsList className="rounded-xl">
                        <TabsTrigger value="all">Hammasi ({content.length})</TabsTrigger>
                        <TabsTrigger value="post">
                            <FileText className="h-3.5 w-3.5 mr-1.5" />
                            Postlar ({content.filter((c) => c.type === "post").length})
                        </TabsTrigger>
                        <TabsTrigger value="reel">
                            <Video className="h-3.5 w-3.5 mr-1.5" />
                            Reels ({content.filter((c) => c.type === "reel").length})
                        </TabsTrigger>
                    </TabsList>
                </Tabs>

                {/* Content Grid */}
                {contentLoading ? (
                    <div className="flex items-center justify-center py-20">
                        <Loader2 className="h-7 w-7 animate-spin text-violet-500" />
                    </div>
                ) : filtered.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                        <div className="h-16 w-16 rounded-2xl bg-violet-500/10 flex items-center justify-center mb-4">
                            <FileText className="h-8 w-8 text-violet-500" />
                        </div>
                        <p className="font-semibold text-foreground">Kontent topilmadi</p>
                        <p className="text-sm text-muted-foreground mt-1">Birinchi kontentingizni yuklang</p>
                        <Button
                            onClick={() => navigate("/upload")}
                            className="mt-4 bg-gradient-to-r from-violet-500 to-purple-600 hover:opacity-90 rounded-xl"
                        >
                            Kontent yuklash
                        </Button>
                    </div>
                ) : (
                    <div className="grid gap-3">
                        {filtered.map((item) => (
                            <ContentRow key={item.id} item={item} />
                        ))}
                    </div>
                )}
            </div>
        </>
    );
}

function ContentRow({ item }: { item: ContentItem }) {
    const navigate = useNavigate();

    return (
        <Card className="border-border bg-card hover:bg-accent/30 transition-colors">
            <CardContent className="p-4">
                <div className="flex items-center gap-4">
                    {/* Thumbnail */}
                    <div className="h-14 w-20 rounded-lg bg-accent flex items-center justify-center shrink-0 overflow-hidden">
                        {item.thumbnail ? (
                            <img src={item.thumbnail} alt="" className="h-full w-full object-cover" />
                        ) : item.type === "reel" ? (
                            <Video className="h-5 w-5 text-muted-foreground" />
                        ) : (
                            <FileText className="h-5 w-5 text-muted-foreground" />
                        )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                            <p className="font-semibold text-sm truncate">{item.title}</p>
                            <Badge
                                variant="secondary"
                                className={`text-[10px] shrink-0 ${item.type === "reel" ? "bg-violet-500/10 text-violet-500" : "bg-blue-500/10 text-blue-500"}`}
                            >
                                {item.type}
                            </Badge>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                                <Eye className="h-3 w-3" />{item.views.toLocaleString()}
                            </span>
                            <span className="flex items-center gap-1">
                                <Heart className="h-3 w-3" />{item.likes.toLocaleString()}
                            </span>
                            <span className="flex items-center gap-1">
                                <MessageSquare className="h-3 w-3" />{item.comments.toLocaleString()}
                            </span>
                            {item.earnings > 0 && (
                                <span className="text-emerald-500 font-semibold">
                                    +{item.earnings.toLocaleString()} UZS
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 shrink-0">
                        <p className="text-xs text-muted-foreground hidden sm:block">
                            {new Date(item.created_at).toLocaleDateString("uz-UZ")}
                        </p>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 rounded-lg"
                            onClick={() => navigate(`/blogger/analytics?id=${item.id}&type=${item.type}`)}
                        >
                            <BarChart3 className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
