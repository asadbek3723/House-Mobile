import { Button } from "@/components/ui/button";
import { Copy, Link2, MessageCircle, Send as SendIcon, Smartphone, Twitter } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface ShareListProps {
    className?: string;
    header?: React.ReactNode;
    onClose?: () => void;
    onShare?: () => void;
    url?: string;
    title?: string;
    thumbnailUrl?: string;
}

export function ShareList({
    className,
    header,
    onClose,
    onShare,
    url,
    title,
    thumbnailUrl,
}: ShareListProps) {
    const shareUrl = url || window.location.href;
    const shareTitle = title || "House Mobile";
    const shareText = `🔥 ${shareTitle}\n\nHouse Mobile — Sifatli qurilmalar va qulay narxlar! 📱✨\n\n${shareUrl}\n\n#HouseMobile #Gadgets #Uzbekistan`;

    const encodedUrl = encodeURIComponent(shareUrl);
    const encodedText = encodeURIComponent(shareText);
    const encodedTitle = encodeURIComponent(shareTitle);

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(shareUrl);
            toast.success("Havola nusxalandi!");
        } catch {
            toast.error("Nusxalashda xatolik");
        }
        if (onShare) onShare();
    };

    const handleNativeShare = async () => {
        try {
            if (navigator.share) {
                await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
            } else {
                await navigator.clipboard.writeText(shareUrl);
                toast.success("Havola nusxalandi!");
            }
        } catch { /* user cancelled */ }
        if (onShare) onShare();
    };

    const openLink = (href: string) => {
        window.open(href, "_blank", "noopener,noreferrer");
        if (onShare) onShare();
    };

    const shareOptions = [
        {
            icon: <SendIcon className="h-6 w-6" />,
            label: "Telegram",
            color: "bg-[#229ED9] text-white",
            action: () => openLink(`https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`)
        },
        {
            icon: <MessageCircle className="h-6 w-6" />,
            label: "WhatsApp",
            color: "bg-[#25D366] text-white",
            action: () => openLink(`https://wa.me/?text=${encodedText}`)
        },
        {
            icon: <Smartphone className="h-6 w-6" />,
            label: "SMS",
            color: "bg-[#34B7F1] text-white",
            action: () => { window.location.href = `sms:?body=${encodedText}`; if (onShare) onShare(); }
        },
        {
            icon: <Twitter className="h-6 w-6" />,
            label: "Twitter",
            color: "bg-black text-white",
            action: () => openLink(`https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`)
        },
        {
            icon: <Copy className="h-6 w-6" />,
            label: "Nusxa",
            color: "bg-zinc-700 text-white",
            action: handleCopyLink
        },
        {
            icon: <Link2 className="h-6 w-6" />,
            label: "Boshqa",
            color: "bg-zinc-700 text-white",
            action: handleNativeShare
        },
    ];

    return (
        <div className={cn("p-4 space-y-6 bg-background text-foreground h-full overflow-y-auto transition-colors duration-300", className)}>
            {header}

            {/* Thumbnail preview */}
            {thumbnailUrl && (
                <div className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border border-border">
                    <img
                        src={thumbnailUrl}
                        alt={shareTitle}
                        className="h-14 w-10 object-cover rounded-lg flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate">{shareTitle}</p>
                        <p className="text-xs text-muted-foreground truncate">{shareUrl}</p>
                    </div>
                </div>
            )}

            {/* Share Grid */}
            <div className="space-y-2">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Ulashish</h4>
                <div className="grid grid-cols-3 gap-3">
                    {shareOptions.map((opt, i) => (
                        <button
                            key={i}
                            onClick={opt.action}
                            className="flex flex-col items-center gap-2 group"
                        >
                            <div className={`h-14 w-14 rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 group-hover:scale-105 ${opt.color}`}>
                                {opt.icon}
                            </div>
                            <span className="text-xs text-muted-foreground font-medium">{opt.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            {onClose && (
                <Button variant="outline" onClick={onClose} className="w-full rounded-xl bg-muted border-border text-foreground hover:bg-muted/80 mt-4">
                    Yopish
                </Button>
            )}
        </div>
    );
}
