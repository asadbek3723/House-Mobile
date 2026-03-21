import { useRef, useEffect } from "react";
import { Play, Volume2, VolumeX, Heart } from "lucide-react";
import { cn } from "@/lib/utils";

interface ReelVideoPlayerProps {
    videoUrl: string;
    thumbnailUrl: string;
    productId: string;
    isActive: boolean;
    isPaused: boolean;
    isMuted: boolean;
    isLongPressing: boolean;
    showHeart: boolean;
    isMobile: boolean;
    onTap: (e: React.MouseEvent | React.TouchEvent) => void;
    onTouchStart: (e: React.TouchEvent) => void;
    onTouchEnd: (e: React.TouchEvent) => void;
    onTouchMove: () => void;
    onMuteToggle: () => void;
    onPauseToggle: (paused: boolean) => void;
    videoRef: React.RefObject<HTMLVideoElement>;
}

export function ReelVideoPlayer({
    videoUrl,
    thumbnailUrl,
    productId,
    isActive,
    isPaused,
    isMuted,
    isLongPressing,
    showHeart,
    isMobile,
    onTap,
    onTouchStart,
    onTouchEnd,
    onTouchMove,
    onMuteToggle,
    onPauseToggle,
    videoRef,
}: ReelVideoPlayerProps) {

    useEffect(() => {
        if (videoRef.current) {
            if (isActive && !isPaused) {
                videoRef.current.muted = isMuted;
                videoRef.current.play().catch(() => { });
            } else {
                videoRef.current.pause();
                if (!isActive) {
                    videoRef.current.currentTime = 0;
                }
            }
        }
    }, [isActive, isPaused, isMuted, videoRef]);

    const progressRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const updateProgress = () => {
            if (progressRef.current) {
                const percentage = (video.currentTime / video.duration) * 100;
                progressRef.current.style.width = `${percentage}%`;
            }
        };

        video.addEventListener('timeupdate', updateProgress);
        return () => video.removeEventListener('timeupdate', updateProgress);
    }, [videoRef]);

    return (
        <div
            className="relative h-full w-full overflow-hidden bg-black flex items-center justify-center group"
        >
            <video
                ref={videoRef}
                src={`${videoUrl}?v=1`}
                poster={thumbnailUrl}
                loop
                muted={isMuted || !isActive}
                playsInline
                crossOrigin="anonymous"
                preload="metadata"
                onTouchStart={onTouchStart}
                onTouchEnd={onTouchEnd}
                onTouchMove={onTouchMove}
                onClick={onTap}
                onContextMenu={(e) => e.preventDefault()}
                controlsList="nodownload nofullscreen noremoteplayback"
                disablePictureInPicture
                className="h-full w-full object-cover"
            />

            {/* Progress Bar (Instagram Style) */}
            <div className="absolute bottom-0 left-0 h-[1.5px] bg-white/20 w-full z-50">
                <div
                    ref={progressRef}
                    className="h-full bg-white transition-all duration-100 ease-linear"
                    style={{ width: '0%' }}
                />
            </div>

            {!isActive && thumbnailUrl && (
                <img
                    src={thumbnailUrl}
                    className="absolute inset-0 w-full h-full object-cover z-10"
                    alt="Thumbnail"
                />
            )}

            {isMobile && isPaused && !isLongPressing && (
                <div className="absolute inset-0 flex items-center justify-center z-30 bg-black/40" onClick={() => onPauseToggle(false)}>
                    <div className="h-20 w-20 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center border-4 border-white/20">
                        <Play className="h-10 w-10 text-white fill-white" />
                    </div>
                </div>
            )}

            {showHeart && (
                <div className="absolute inset-0 flex items-center justify-center z-50 pointer-events-none">
                    <div className="animate-reel-heart">
                        <Heart className="h-32 w-32 text-white fill-white shadow-2xl" />
                    </div>
                </div>
            )}

            <button
                onClick={(e) => { e.stopPropagation(); onMuteToggle(); }}
                className="absolute top-3 right-3 p-1.5 rounded-full bg-black/30 hover:bg-black/50 text-white transition-all z-40 active:scale-90"
            >
                {isMuted ? <VolumeX className="h-3.5 w-3.5" strokeWidth={2.5} /> : <Volume2 className="h-3.5 w-3.5" strokeWidth={2.5} />}
            </button>
        </div>
    );
}
