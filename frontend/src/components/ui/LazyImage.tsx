import { useRef, useState } from "react";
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

const VIDEO_EXTENSIONS = [".mp4", ".webm", ".ogg", ".mov", ".avi"];

function isVideoUrl(url: string): boolean {
    try {
        const lower = url.toLowerCase().split("?")[0];
        return VIDEO_EXTENSIONS.some(ext => lower.endsWith(ext));
    } catch {
        return false;
    }
}

/**
 * Lazy-loaded image with Intersection Observer.
 * Supports Supabase Storage URL.
 * If src is a video URL, renders <video> with muted autoplay for thumbnail effect.
 * Shows shimmer skeleton until loaded.
 */
export function LazyImage({
    src,
    alt = "",
    className,
    fallback,
    objectFit = "cover",
    onLoad,
}: LazyImageProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState(false);

    const effectiveSrc = src && !error ? src : (fallback ?? undefined);
    const isVideo = effectiveSrc ? isVideoUrl(effectiveSrc) : false;

    const objectFitClass = cn(
        "w-full h-full transition-opacity duration-300",
        objectFit === "cover" && "object-cover",
        objectFit === "contain" && "object-contain",
        objectFit === "fill" && "object-fill",
        loaded ? "opacity-100" : "opacity-0"
    );

    return (
        <div
            ref={containerRef}
            className={cn("relative overflow-hidden bg-muted", className)}
        >
            {/* Shimmer skeleton */}
            {!loaded && (
                <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-muted via-muted/60 to-muted" />
            )}

            {effectiveSrc && (
                isVideo ? (
                    /* Video URL bo'lsa — muted, preload=metadata, poster effect */
                    <video
                        src={effectiveSrc}
                        className={objectFitClass}
                        muted
                        playsInline
                        preload="metadata"
                        onLoadedData={() => {
                            setLoaded(true);
                            onLoad?.();
                        }}
                        onError={() => {
                            setError(true);
                            setLoaded(true);
                        }}
                        style={{ pointerEvents: "none" }}
                    />
                ) : (
                    /* Normal rasm */
                    <img
                        src={effectiveSrc}
                        alt={alt}
                        loading="lazy"
                        decoding="async"
                        className={objectFitClass}
                        onLoad={() => {
                            setLoaded(true);
                            onLoad?.();
                        }}
                        onError={() => {
                            setError(true);
                            setLoaded(true);
                        }}
                    />
                )
            )}
        </div>
    );
}
