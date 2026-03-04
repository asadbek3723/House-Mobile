import { useRef } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";

const getCategories = (t: any) => [
    { id: "all", label: t("category_all") },
    { id: "smartphones", label: t("cat_smartphones") },
    { id: "computers", label: t("cat_computers") },
    { id: "gadgets", label: t("cat_gadgets") },
    { id: "accessories", label: t("cat_accessories") },
    { id: "appliances", label: t("cat_appliances") },
    { id: "audio", label: t("cat_audio") },
    { id: "gaming", label: t("cat_gaming") },
    { id: "cameras", label: t("cat_cameras") },
    { id: "tablets", label: t("cat_tablets") },
    { id: "watches", label: t("cat_watches") },
];

interface CategoryBarProps {
    selectedCategory: string;
    onSelectCategory: (id: string) => void;
    className?: string;
}

export function CategoryBar({
    selectedCategory,
    onSelectCategory,
    className
}: CategoryBarProps) {
    const { t } = useTranslation();
    const categories = getCategories(t);
    const scrollRef = useRef<HTMLDivElement>(null);

    return (
        <div className={cn(
            "sticky top-16 z-20 bg-background/95 backdrop-blur-md border-b border-border/50 py-3",
            className
        )}>
            <div
                ref={scrollRef}
                className="flex items-center gap-2 overflow-x-auto scrollbar-hide px-4 md:px-6 lg:px-10"
            >
                {categories.map((category) => (
                    <Button
                        key={category.id}
                        variant={selectedCategory === category.id ? "default" : "secondary"}
                        size="sm"
                        onClick={() => onSelectCategory(category.id)}
                        className={cn(
                            "rounded-lg px-4 py-1.5 h-auto text-sm font-medium whitespace-nowrap transition-all duration-200",
                            selectedCategory === category.id
                                ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-lg scale-105"
                                : "bg-zinc-100 dark:bg-zinc-800/50 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                        )}
                    >
                        {category.label}
                    </Button>
                ))}
            </div>
        </div>
    );
}
