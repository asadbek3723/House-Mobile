import { useRef, useState, useEffect } from "react";
import { cn } from "@/lib/utils";

interface LazyImageProps {
    src: string | null | undefined;
    alt?: string;
    className?: string;
    fallback?: string;
    width?: number;
    quality?: number;
    objectFit?: "cover" | "contain" | "fill" | "none";
    onLoad?: () => void;
}

/**
 * Lazy-loaded image with Intersection Observer.
 * Supports Supabase Storage URL auto-resize via transform params.
 * Shows shimmer skeleton until loaded.
 */
export function LazyImage({
    src,
    alt = "",
    className,
    fallback,
    width = 400,
    quality = 80,
    objectFit = "cover",
    onLoad,
}: LazyImageProps) {
    const imgRef = useRef<HTMLImageElement>(null);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState(false);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        if (!imgRef.current) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setVisible(true);
                    observer.disconnect();
                }
            },
            { rootMargin: "200px" } // 200px before entering viewport
        );
        observer.observe(imgRef.current);
        return () => observer.disconnect();
    }, []);

    const optimizedSrc = src && !error
        ? buildOptimizedUrl(src, width, quality)
        : fallback ?? undefined;

    return (
        <div
            ref={imgRef as any}
            className={cn("relative overflow-hidden bg-muted", className)}
            style={{ position: "relative" }}
        >
            {/* Shimmer skeleton */}
            {!loaded && (
                <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-muted via-muted/60 to-muted" />
            )}
            {visible && optimizedSrc && (
                <img
                    src={optimizedSrc}
                    alt={alt}
                    loading="lazy"
                    decoding="async"
                    className={cn(
                        "w-full h-full transition-opacity duration-300",
                        objectFit === "cover" && "object-cover",
                        objectFit === "contain" && "object-contain",
                        objectFit === "fill" && "object-fill",
                        loaded ? "opacity-100" : "opacity-0"
                    )}
                    onLoad={() => {
                        setLoaded(true);
                        onLoad?.();
                    }}
                    onError={() => {
                        setError(true);
                        setLoaded(true);
                    }}
                />
            )}
        </div>
    );
}

/** Supabase Storage URL uchun transform params qo'shish */
function buildOptimizedUrl(url: string, width: number, quality: number): string {
    try {
        // Faqat Supabase Storage URLlari uchun transform qo'shamiz
        if (url.includes("supabase") && url.includes("/storage/v1/object/public/")) {
            const urlObj = new URL(url);
            // Render/transform endpoint
            const renderUrl = url.replace(
                "/storage/v1/object/public/",
                "/storage/v1/render/image/public/"
            );
            return `${renderUrl}?width=${width}&quality=${quality}&resize=contain`;
        }
        return url;
    } catch {
        return url;
    }
}
