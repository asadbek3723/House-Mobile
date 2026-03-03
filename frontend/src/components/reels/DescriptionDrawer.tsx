import {
    Drawer,
    DrawerClose,
    DrawerContent,
    DrawerHeader,
    DrawerTitle,
    DrawerDescription,
} from "@/components/ui/drawer";
import {
    Sheet,
    SheetContent,
    SheetTitle,
    SheetDescription,
} from "@/components/ui/sheet";
import { X, Tag, User as UserIcon } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { BioDisplay } from "@/components/shared/BioDisplay";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface DescriptionDrawerProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    price?: string;
    sellerName?: string;
    sellerAvatar?: string;
}

export function DescriptionDrawer({ isOpen, onOpenChange, title, description, price, sellerName, sellerAvatar }: DescriptionDrawerProps) {
    const isMobile = useIsMobile();

    if (isMobile) {
        return (
            <Drawer open={isOpen} onOpenChange={onOpenChange} modal={true}>
                <DrawerContent className="bg-background border-border text-foreground max-h-[85vh] flex flex-col focus:outline-none z-[150]">
                    <div className="mx-auto w-full max-w-sm flex-1 flex flex-col h-full">
                        <DrawerHeader className="border-b border-border relative shrink-0 px-4 pb-3">
                            <DrawerTitle className="text-center font-bold text-sm text-foreground line-clamp-1">
                                {title}
                            </DrawerTitle>
                            <DrawerDescription className="sr-only">Product description</DrawerDescription>
                            <DrawerClose asChild>
                                <button className="absolute right-4 top-1/2 -translate-y-1/2 p-2 text-muted-foreground hover:text-foreground">
                                    <X className="h-4 w-4" />
                                </button>
                            </DrawerClose>
                        </DrawerHeader>
                        <div className="flex-1 overflow-y-auto p-4">
                            <BioDisplay bio={description} maxLines={1000} className="text-sm leading-relaxed" />
                        </div>
                    </div>
                </DrawerContent>
            </Drawer>
        );
    }

    // Desktop: Right Side Sheet with full product info
    return (
        <Sheet open={isOpen} onOpenChange={onOpenChange}>
            <SheetContent side="right" className="bg-background border-l border-border text-foreground w-[380px] p-0 gap-0 focus:outline-none flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
                    <SheetTitle className="font-bold text-base text-foreground">Mahsulot ma'lumotlari</SheetTitle>
                    <SheetDescription className="sr-only">Product details</SheetDescription>
                    <button
                        onClick={() => onOpenChange(false)}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto">
                    {/* Product title */}
                    <div className="px-5 pt-5 pb-3">
                        <h2 className="font-bold text-lg leading-tight text-foreground">{title}</h2>
                    </div>

                    {/* Price */}
                    {price && (
                        <div className="mx-5 mb-4 flex items-center gap-2 bg-primary/10 text-primary rounded-xl px-4 py-3">
                            <Tag className="h-4 w-4 shrink-0" />
                            <span className="font-black text-base">{price}</span>
                        </div>
                    )}

                    {/* Seller */}
                    {sellerName && (
                        <div className="mx-5 mb-5 flex items-center gap-3 p-3 rounded-xl bg-muted/50">
                            <Avatar className="h-9 w-9 border border-border">
                                <AvatarImage src={sellerAvatar} />
                                <AvatarFallback><UserIcon className="h-4 w-4" /></AvatarFallback>
                            </Avatar>
                            <div>
                                <p className="text-xs text-muted-foreground">Sotuvchi</p>
                                <p className="font-semibold text-sm text-foreground">@{sellerName}</p>
                            </div>
                        </div>
                    )}

                    {/* Divider */}
                    <div className="mx-5 mb-4 border-t border-border" />

                    {/* Description */}
                    <div className="px-5 pb-8">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Tavsif</p>
                        <BioDisplay bio={description} maxLines={1000} className="text-sm leading-relaxed text-foreground/90" />
                    </div>
                </div>
            </SheetContent>
        </Sheet>
    );
}
