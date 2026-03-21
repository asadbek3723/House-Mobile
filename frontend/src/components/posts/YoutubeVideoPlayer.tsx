import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    Play,
    Pause,
    Volume2,
    VolumeX,
    Maximize,
    Minimize2,
    Settings,
    MonitorPlay,
    X,
    ChevronRight,
    ChevronLeft,
    RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface NextVideoItem {
    id: string;
    title: string;
    thumbnailUrl?: string;
    mediaType?: 'image' | 'video';
    authorName?: string;
}

interface YoutubeVideoPlayerProps {
    src: string;
    poster?: string;
    autoPlay?: boolean;
    className?: string;
    chapters?: { title: string, time: number }[];
    onTheaterModeChange?: (isTheater: boolean) => void;
    onVideoEnded?: () => void;
    nextVideos?: NextVideoItem[];
    onNextVideo?: (id: string) => void;
}

export function YoutubeVideoPlayer({
    src,
    poster,
    autoPlay = false,
    className,
    chapters = [],
    onTheaterModeChange,
    onVideoEnded,
    nextVideos = [],
    onNextVideo,
}: YoutubeVideoPlayerProps) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const previewVideoRef = useRef<HTMLVideoElement>(null);

    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [volume, setVolume] = useState(1);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [showControls, setShowControls] = useState(true);
    const [isHoveringProgress, setIsHoveringProgress] = useState(false);
    const [showChapters, setShowChapters] = useState(false);
    const [activeSeek, setActiveSeek] = useState<'left' | 'right' | null>(null);
    const [playbackRate, setPlaybackRate] = useState(1);
    const [showSettings, setShowSettings] = useState(false);
    const [isAutoplayEnabled, setIsAutoplayEnabled] = useState(true);
    const [isTheaterMode, setIsTheaterMode] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [isOptionsExpanded, setIsOptionsExpanded] = useState(false);
    const [isHoveringVolume, setIsHoveringVolume] = useState(false);
    const [isMobile, setIsMobile] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [previewTime, setPreviewTime] = useState(0);
    const [previewX, setPreviewX] = useState(0);
    const [showPreview, setShowPreview] = useState(false);

    const [showEndScreen, setShowEndScreen] = useState(false);
    const [countdown, setCountdown] = useState(0);
    const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const seekAnimationTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const previewSeekThrottleRef = useRef<number>(0);


    // Cleanup countdown on unmount
    useEffect(() => {
        return () => { if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current); };
    }, []);

    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 768);
        checkMobile();
        window.addEventListener('resize', checkMobile);
        return () => window.removeEventListener('resize', checkMobile);
    }, []);

    // Sync fullscreen state
    useEffect(() => {
        const onFullscreenChange = () => {
            if (!document.fullscreenElement) {
                setIsFullscreen(false);
                document.body.style.overflow = '';
                try { (screen.orientation as any)?.unlock?.(); } catch (_) { }
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isFullscreen) exitFullscreen();
        };
        document.addEventListener('fullscreenchange', onFullscreenChange);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('fullscreenchange', onFullscreenChange);
            document.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = '';
            try { (screen.orientation as any)?.unlock?.(); } catch (_) { }
        };
    }, [isFullscreen]);

    const startCountdown = () => {
        if (nextVideos.length === 0 || !onNextVideo) return;
        let count = 5;
        setCountdown(count);
        if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = setInterval(() => {
            count--;
            setCountdown(count);
            if (count <= 0) {
                clearInterval(countdownIntervalRef.current!);
                onNextVideo(nextVideos[0].id);
            }
        }, 1000);
    };

    const cancelCountdown = () => {
        if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
        setCountdown(0);
    };

    const replay = () => {
        cancelCountdown();
        setShowEndScreen(false);
        if (videoRef.current) {
            videoRef.current.currentTime = 0;
            videoRef.current.play().catch(() => {});
        }
    };

    // FIX: togglePlay — rely on onPlay/onPause events, don't directly setIsPlaying
    const togglePlay = () => {
        if (!videoRef.current) return;
        if (showEndScreen) { replay(); return; }
        if (isPlaying) {
            videoRef.current.pause();
        } else {
            videoRef.current.play().catch(() => setIsPlaying(false));
        }
    };

    const toggleMute = () => {
        if (videoRef.current) {
            videoRef.current.muted = !isMuted;
            setIsMuted(!isMuted);
        }
    };

    const handleVolumeChange = (newVolume: number) => {
        if (videoRef.current) {
            videoRef.current.volume = newVolume;
            setVolume(newVolume);
            setIsMuted(newVolume === 0);
            if (newVolume > 0) videoRef.current.muted = false;
        }
    };

    const handleTimeUpdate = () => {
        if (videoRef.current && !isDragging) {
            setCurrentTime(videoRef.current.currentTime);
        }
    };

    const handleLoadedMetadata = () => {
        if (videoRef.current) {
            setDuration(videoRef.current.duration);
        }
    };

    const findScrubTime = (clientX: number) => {
        if (containerRef.current) {
            const progressBar = containerRef.current.querySelector('.progress-bar-container');
            if (progressBar) {
                const rect = progressBar.getBoundingClientRect();
                const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
                return pos * duration;
            }
        }
        return 0;
    };

    const updatePreview = (clientX: number) => {
        if (!containerRef.current || !duration) return;
        const progressBar = containerRef.current.querySelector('.progress-bar-container');
        if (!progressBar) return;
        const rect = progressBar.getBoundingClientRect();
        const pos = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const time = pos * duration;
        // clamp relative to video container (popup is absolute inside container)
        const containerRect = containerRef.current.getBoundingClientRect();
        const clampedX = Math.max(80, Math.min(containerRect.width - 80, clientX - containerRect.left));
        setPreviewTime(time);
        setPreviewX(clampedX);
        setShowPreview(true);
        const now = Date.now();
        if (previewVideoRef.current && now - previewSeekThrottleRef.current > 80) {
            previewSeekThrottleRef.current = now;
            previewVideoRef.current.currentTime = time;
        }
    };

    const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
        setIsDragging(true);
        const newTime = findScrubTime(e.clientX);
        setCurrentTime(newTime);
        if (videoRef.current) videoRef.current.currentTime = newTime;
    };

    useEffect(() => {
        const handleMouseMoveGlobal = (e: MouseEvent) => {
            if (isDragging) {
                const newTime = findScrubTime(e.clientX);
                setCurrentTime(newTime);
                if (videoRef.current) videoRef.current.currentTime = newTime;
            }
        };
        const handleMouseUpGlobal = () => {
            if (isDragging) setIsDragging(false);
        };
        if (isDragging) {
            window.addEventListener('mousemove', handleMouseMoveGlobal);
            window.addEventListener('mouseup', handleMouseUpGlobal);
        }
        return () => {
            window.removeEventListener('mousemove', handleMouseMoveGlobal);
            window.removeEventListener('mouseup', handleMouseUpGlobal);
        };
    }, [isDragging, duration]);

    const formatTime = (time: number) => {
        const h = Math.floor(time / 3600);
        const m = Math.floor((time % 3600) / 60);
        const s = Math.floor(time % 60);
        if (h > 0) return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    };

    const exitFullscreen = () => {
        setIsFullscreen(false);
        document.body.style.overflow = '';
        try { (screen.orientation as any)?.unlock?.(); } catch (_) { }
        if (document.fullscreenElement) document.exitFullscreen().catch(() => { });
    };

    const enterFullscreen = async () => {
        const videoEl = videoRef.current as any;
        if (videoEl?.webkitEnterFullscreen && /iPad|iPhone|iPod/.test(navigator.userAgent)) {
            videoEl.webkitEnterFullscreen();
            return;
        }
        setIsFullscreen(true);
        document.body.style.overflow = 'hidden';
        try {
            if ((screen.orientation as any)?.lock) {
                await (screen.orientation as any).lock('landscape').catch(() => { });
            }
        } catch (_) { }
    };

    const toggleFullscreen = () => {
        if (isFullscreen) exitFullscreen(); else enterFullscreen();
    };

    const handlePlaybackRateChange = (rate: number) => {
        if (videoRef.current) {
            videoRef.current.playbackRate = rate;
            setPlaybackRate(rate);
            setShowSettings(false);
        }
    };

    const handleMouseMove = () => {
        setShowControls(true);
        if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
        if (isPlaying) {
            controlsTimeoutRef.current = setTimeout(() => setShowControls(false), 3000);
        }
    };

    const getCurrentChapter = () => {
        if (!chapters.length) return null;
        const sorted = [...chapters].sort((a, b) => b.time - a.time);
        return sorted.find(c => currentTime >= c.time) || sorted[sorted.length - 1];
    };

    const seekTo = (time: number) => {
        if (videoRef.current) {
            videoRef.current.currentTime = Math.max(0, Math.min(duration, time));
            if (!isPlaying) videoRef.current.play().catch(() => { });
        }
    };

    const showSeekAnimation = (direction: 'left' | 'right') => {
        setActiveSeek(null);
        setTimeout(() => {
            setActiveSeek(direction);
            if (seekAnimationTimeoutRef.current) clearTimeout(seekAnimationTimeoutRef.current);
            seekAnimationTimeoutRef.current = setTimeout(() => setActiveSeek(null), 800);
        }, 10);
    };

    // Keyboard shortcuts
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement;
            if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return;

            const containerFocused = containerRef.current === document.activeElement || containerRef.current?.contains(document.activeElement as Node);

            switch (e.key.toLowerCase()) {
                case ' ':
                case 'k':
                    e.preventDefault();
                    togglePlay();
                    break;
                case 'f':
                    e.preventDefault();
                    toggleFullscreen();
                    break;
                case 'arrowleft':
                    e.preventDefault();
                    seekTo(currentTime - 10);
                    showSeekAnimation('left');
                    break;
                case 'arrowright':
                    e.preventDefault();
                    seekTo(currentTime + 10);
                    showSeekAnimation('right');
                    break;
                case 'arrowup':
                    if (containerFocused) {
                        e.preventDefault();
                        handleVolumeChange(Math.min(1, Math.round((volume + 0.1) * 10) / 10));
                    }
                    break;
                case 'arrowdown':
                    if (containerFocused) {
                        e.preventDefault();
                        handleVolumeChange(Math.max(0, Math.round((volume - 0.1) * 10) / 10));
                    }
                    break;
                case 'm':
                    e.preventDefault();
                    toggleMute();
                    break;
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isPlaying, currentTime, duration, isMuted, volume, isFullscreen]);

    // FIX: autoPlay — mute to bypass browser policy, rely on onPlay event
    useEffect(() => {
        const video = videoRef.current;
        if (video && autoPlay) {
            video.muted = true;
            setIsMuted(true);
            video.play().catch(() => { });
        }
    }, [autoPlay]);

    const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
    const currentChapter = getCurrentChapter();

    return (
        <div
            ref={containerRef}
            tabIndex={0}
            className={cn(
                "relative group bg-black overflow-hidden select-none focus:outline-none",
                isFullscreen ? "fixed inset-0 z-[9999] w-screen h-screen" : className
            )}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => isPlaying && setShowControls(false)}
        >
            {/* Main video */}
            <video
                ref={videoRef}
                src={src}
                poster={poster}
                className="w-full h-full object-contain pointer-events-auto"
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                onClick={togglePlay}
                onDoubleClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = e.clientX - rect.left;
                    if (x < rect.width * 0.4) { seekTo(currentTime - 10); showSeekAnimation('left'); }
                    else if (x > rect.width * 0.6) { seekTo(currentTime + 10); showSeekAnimation('right'); }
                    else toggleFullscreen();
                }}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onContextMenu={(e) => e.preventDefault()}
                controlsList="nodownload nofullscreen noremoteplayback"
                disablePictureInPicture
                onEnded={() => {
                    setIsPlaying(false);
                    if (nextVideos.length > 0) {
                        setShowEndScreen(true);
                        setShowControls(false);
                        if (isAutoplayEnabled) startCountdown();
                    } else {
                        if (isAutoplayEnabled && onVideoEnded) onVideoEnded();
                    }
                }}
            />


            {/* Gradient overlay */}
            <div className={cn(
                "absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent transition-opacity duration-300 pointer-events-none",
                (showControls || showSettings) ? "opacity-100" : "opacity-0"
            )} />

            {/* Chapters Drawer */}
            {showChapters && chapters.length > 0 && (
                <div className="absolute inset-y-0 right-0 w-72 bg-black/90 backdrop-blur-xl border-l border-white/10 z-50 p-4 overflow-y-auto animate-in slide-in-from-right duration-300">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-white font-bold text-sm">Boblarda</h3>
                        <button onClick={() => setShowChapters(false)} className="text-white/60 hover:text-white">
                            <X className="h-4 w-4" />
                        </button>
                    </div>
                    <div className="space-y-2">
                        {chapters.map((chapter, idx) => (
                            <button
                                key={idx}
                                onClick={() => seekTo(chapter.time)}
                                className={cn(
                                    "flex items-center gap-3 w-full p-2 rounded-lg transition-colors text-left",
                                    currentChapter?.time === chapter.time ? "bg-white/15" : "hover:bg-white/5"
                                )}
                            >
                                <div className="w-16 h-10 bg-zinc-800 rounded flex items-center justify-center text-[10px] text-white/40 font-mono">
                                    {formatTime(chapter.time)}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-xs font-semibold text-white truncate">{chapter.title}</p>
                                    <p className="text-[10px] text-zinc-500">{formatTime(chapter.time)}</p>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Seek Animation Overlay */}
            <AnimatePresence mode="wait">
                {activeSeek === 'left' && (
                    <motion.div
                        key="seek-left"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: [0, 1, 1, 0] }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.6 }}
                        className="absolute left-0 inset-y-0 w-[40%] bg-white/5 rounded-r-[100%] z-40 flex items-center justify-center pointer-events-none overflow-hidden"
                    >
                        <div className="flex flex-col items-center gap-1 -ml-12">
                            <div className="flex items-center -space-x-3">
                                <motion.div animate={{ x: [-10, 0, -10], opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 0.5 }}><Play className="w-8 h-8 text-white fill-current -rotate-180" /></motion.div>
                                <motion.div animate={{ x: [-10, 0, -10], opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 0.5, delay: 0.1 }}><Play className="w-10 h-10 text-white fill-current -rotate-180" /></motion.div>
                                <motion.div animate={{ x: [-10, 0, -10], opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 0.5, delay: 0.2 }}><Play className="w-8 h-8 text-white fill-current -rotate-180" /></motion.div>
                            </div>
                            <span className="text-white font-black text-xl drop-shadow-md">-10</span>
                        </div>
                    </motion.div>
                )}
                {activeSeek === 'right' && (
                    <motion.div
                        key="seek-right"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: [0, 1, 1, 0] }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.6 }}
                        className="absolute right-0 inset-y-0 w-[40%] bg-white/5 rounded-l-[100%] z-40 flex items-center justify-center pointer-events-none overflow-hidden"
                    >
                        <div className="flex flex-col items-center gap-1 -mr-12">
                            <div className="flex items-center -space-x-3">
                                <motion.div animate={{ x: [10, 0, 10], opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 0.5, delay: 0.2 }}><Play className="w-8 h-8 text-white fill-current" /></motion.div>
                                <motion.div animate={{ x: [10, 0, 10], opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 0.5, delay: 0.1 }}><Play className="w-10 h-10 text-white fill-current" /></motion.div>
                                <motion.div animate={{ x: [10, 0, 10], opacity: [0.3, 1, 0.3] }} transition={{ repeat: Infinity, duration: 0.5 }}><Play className="w-8 h-8 text-white fill-current" /></motion.div>
                            </div>
                            <span className="text-white font-black text-xl drop-shadow-md">+10</span>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ── End Screen Overlay ── */}
            <AnimatePresence>
                {showEndScreen && nextVideos.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="absolute inset-0 z-40 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center gap-4 px-4"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between w-full max-w-md">
                            <span className="text-white font-bold text-sm tracking-wide">
                                {isAutoplayEnabled && countdown > 0
                                    ? `${countdown} soniyadan keyin...`
                                    : "Keyingi videolar"}
                            </span>
                            {isAutoplayEnabled && countdown > 0 && (
                                <button
                                    onClick={cancelCountdown}
                                    className="text-white/60 hover:text-white text-[12px] border border-white/25 rounded-full px-3 py-1 transition-colors"
                                >
                                    Bekor qilish
                                </button>
                            )}
                        </div>

                        {/* Video cards */}
                        <div className="flex gap-3 w-full max-w-md">
                            {nextVideos.slice(0, 2).map((video, idx) => (
                                <button
                                    key={video.id}
                                    onClick={() => {
                                        cancelCountdown();
                                        setShowEndScreen(false);
                                        onNextVideo?.(video.id);
                                    }}
                                    className="flex-1 text-left group"
                                >
                                    {/* Thumbnail */}
                                    <div className="relative aspect-video rounded-xl overflow-hidden bg-zinc-800 ring-2 ring-transparent group-hover:ring-white/60 transition-all">
                                        {video.thumbnailUrl && (
                                            video.mediaType === 'video' ? (
                                                <video
                                                    src={video.thumbnailUrl}
                                                    className="w-full h-full object-cover"
                                                    muted
                                                    playsInline
                                                    preload="metadata"
                                                />
                                            ) : (
                                                <img
                                                    src={video.thumbnailUrl}
                                                    className="w-full h-full object-cover"
                                                    alt={video.title}
                                                />
                                            )
                                        )}
                                        {/* Countdown ring on first video when autoplay on */}
                                        {idx === 0 && isAutoplayEnabled && countdown > 0 && (
                                            <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                                                <div className="relative w-14 h-14">
                                                    <svg className="w-full h-full" viewBox="0 0 56 56" style={{ transform: 'rotate(-90deg)' }}>
                                                        <circle cx="28" cy="28" r="23" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="3" />
                                                        <circle
                                                            cx="28" cy="28" r="23"
                                                            fill="none"
                                                            stroke="white"
                                                            strokeWidth="3"
                                                            strokeLinecap="round"
                                                            strokeDasharray={`${2 * Math.PI * 23}`}
                                                            strokeDashoffset={`${2 * Math.PI * 23 * (1 - countdown / 5)}`}
                                                            style={{ transition: 'stroke-dashoffset 1s linear' }}
                                                        />
                                                    </svg>
                                                    <span className="absolute inset-0 flex items-center justify-center text-white font-black text-xl">
                                                        {countdown}
                                                    </span>
                                                </div>
                                            </div>
                                        )}
                                        {/* Play icon on second or when autoplay off */}
                                        {(idx !== 0 || !isAutoplayEnabled || countdown === 0) && (
                                            <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity">
                                                <Play className="h-8 w-8 fill-white text-white" />
                                            </div>
                                        )}
                                    </div>
                                    {/* Info */}
                                    <div className="mt-2 px-0.5">
                                        <p className="text-white text-[12px] font-semibold line-clamp-2 leading-snug">
                                            {video.title}
                                        </p>
                                        {video.authorName && (
                                            <p className="text-white/50 text-[11px] mt-0.5 truncate">{video.authorName}</p>
                                        )}
                                    </div>
                                </button>
                            ))}
                        </div>

                        {/* Replay */}
                        <button
                            onClick={replay}
                            className="flex items-center gap-1.5 text-white/60 hover:text-white text-[12px] transition-colors mt-1"
                        >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Qayta ko'rish
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Preview popup — sibling of controls, inside container so left: previewX is correct */}
            {showPreview && duration > 0 && (
                <div
                    className="absolute z-30 pointer-events-none"
                    style={{ bottom: 68, left: previewX, transform: 'translateX(-50%)' }}
                >
                    <div className="flex flex-col items-center gap-1">
                        <div className="rounded-lg overflow-hidden shadow-2xl ring-1 ring-white/20 bg-black">
                            <video
                                ref={previewVideoRef}
                                src={src}
                                muted
                                playsInline
                                preload="auto"
                                style={{ width: 160, height: 90, display: 'block', objectFit: 'cover' }}
                            />
                        </div>
                        <span className="text-white text-[12px] font-bold drop-shadow-lg bg-black/60 px-2 py-0.5 rounded">
                            {formatTime(previewTime)}
                        </span>
                    </div>
                    <div className="flex justify-center">
                        <div className="w-2 h-2 bg-black/60 rotate-45 -mt-1.5" />
                    </div>
                </div>
            )}

            {/* Controls */}
            <div className={cn(
                "absolute bottom-0 left-0 right-0 px-2 pb-0.5 pt-8 md:px-4 md:pb-0 md:pt-6 transition-opacity duration-300",
                (showControls || showSettings) ? "opacity-100" : "opacity-0"
            )}>
                {/* Progress Bar */}
                <div
                    className="progress-bar-container relative h-6 mb-0 md:mb-0 cursor-pointer group/progress flex items-center"
                    onMouseDown={handleMouseDown}
                    onMouseMove={(e) => { setIsHoveringProgress(true); updatePreview(e.clientX); }}
                    onMouseEnter={() => setIsHoveringProgress(true)}
                    onMouseLeave={() => { setIsHoveringProgress(false); setShowPreview(false); }}
                    onTouchStart={(e) => {
                        const touch = e.touches[0];
                        const newTime = findScrubTime(touch.clientX);
                        setIsDragging(true);
                        setCurrentTime(newTime);
                        if (videoRef.current) videoRef.current.currentTime = newTime;
                        updatePreview(touch.clientX);
                    }}
                    onTouchMove={(e) => {
                        const touch = e.touches[0];
                        const newTime = findScrubTime(touch.clientX);
                        setCurrentTime(newTime);
                        if (videoRef.current) videoRef.current.currentTime = newTime;
                        updatePreview(touch.clientX);
                    }}
                    onTouchEnd={() => { setIsDragging(false); setShowPreview(false); }}
                    onTouchCancel={() => { setIsDragging(false); setShowPreview(false); }}
                >
                    {/* Track visual */}
                    <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[3px] flex gap-1 pointer-events-none group-hover/progress:h-[5px] transition-all duration-150">
                        {chapters.length > 0 ? (
                            chapters.map((chapter, idx) => {
                                const nextTime = chapters[idx + 1]?.time || duration;
                                const widthPercent = ((nextTime - chapter.time) / duration) * 100;
                                return (
                                    <div
                                        key={idx}
                                        className="h-full bg-white/10 relative rounded-full overflow-hidden"
                                        style={{ flex: `0 0 ${widthPercent}%` }}
                                    >
                                        <div
                                            className={cn("absolute inset-y-0 left-0 bg-red-600 z-10", !isDragging && "transition-all duration-75")}
                                            style={{
                                                width: `${Math.min(100, Math.max(0, ((currentTime - chapter.time) / (nextTime - chapter.time)) * 100))}%`,
                                                opacity: currentTime >= chapter.time ? 1 : 0
                                            }}
                                        />
                                    </div>
                                );
                            })
                        ) : (
                            <div className="w-full h-full bg-white/20 rounded-full overflow-hidden">
                                <div
                                    className={cn("h-full bg-red-600", !isDragging && "transition-all duration-75")}
                                    style={{ width: `${progressPercent}%` }}
                                />
                            </div>
                        )}
                    </div>

                    {/* Scrubber dot */}
                    <div
                        className={cn(
                            "absolute w-4 h-4 bg-red-600 rounded-full z-20 pointer-events-none shadow-xl top-1/2 -translate-y-1/2",
                            !isDragging && "transition-transform duration-150",
                            duration > 0 && (isHoveringProgress || isDragging || !isPlaying) ? "scale-100" : "scale-0"
                        )}
                        style={{ left: `calc(${progressPercent}% - 8px)` }}
                    />
                </div>

                {/* Control buttons row */}
                <div className="flex items-center justify-between pb-1 md:pb-2 px-1 gap-1.5">
                    {/* Left side */}
                    <div className="flex items-center gap-1.5">
                        {/* Play/Pause */}
                        <div className="flex items-center justify-center bg-black/20 backdrop-blur-[2px] rounded-full ring-1 ring-white/10 shadow-xl h-9 w-9 md:h-10 md:w-10">
                            <button
                                onClick={togglePlay}
                                className="flex items-center justify-center w-full h-full hover:bg-white/10 transition-all active:scale-90 rounded-full"
                            >
                                {isPlaying
                                    ? <Pause className="h-4 w-4 md:h-5 md:w-5 fill-white text-white" />
                                    : <Play className="h-4 w-4 fill-white text-white ml-0.5" />
                                }
                            </button>
                        </div>

                        {/* Volume */}
                        <motion.div
                            layout
                            onMouseEnter={() => setIsHoveringVolume(true)}
                            onMouseLeave={() => setIsHoveringVolume(false)}
                            className="flex items-center group/volume bg-black/20 backdrop-blur-[2px] rounded-full px-1 py-0.5 ring-1 ring-white/10 shadow-xl h-9 w-9 md:h-10 md:w-10 min-w-[36px] justify-center"
                        >
                            <button onClick={toggleMute} className="hover:bg-white/10 transition-colors p-1.5 rounded-full">
                                {isMuted || volume === 0
                                    ? <VolumeX className="h-4 w-4 md:h-5 md:w-5 text-white" />
                                    : <Volume2 className="h-4 w-4 md:h-5 md:w-5 text-white" />
                                }
                            </button>
                            <motion.div
                                className="overflow-hidden"
                                initial={false}
                                animate={{
                                    width: (isOptionsExpanded || isHoveringVolume) ? 90 : 0,
                                    marginLeft: (isOptionsExpanded || isHoveringVolume) ? 6 : 0,
                                }}
                                transition={{ type: "tween", duration: 0.18, ease: "easeInOut" }}
                            >
                                {/* Fixed 90px container — handle uses pixel left so it's always centered */}
                                <div className="relative" style={{ width: 90, height: 36 }}>
                                    {/* Track line */}
                                    <div className="absolute top-1/2 -translate-y-1/2 rounded-full bg-white/30"
                                        style={{ left: 12, right: 12, height: 3 }}>
                                        <div className="absolute inset-y-0 left-0 bg-white rounded-full"
                                            style={{ width: `${(isMuted ? 0 : volume) * 100}%` }} />
                                    </div>
                                    {/* Handle — pixel-positioned, always vertically centered */}
                                    <motion.div
                                        className="absolute rounded-full bg-white pointer-events-none"
                                        style={{
                                            width: 12, height: 12,
                                            top: '50%',
                                            marginTop: -6,
                                            left: 6 + (isMuted ? 0 : volume) * 66,
                                        }}
                                        animate={{ scale: (isOptionsExpanded || isHoveringVolume) ? 1 : 0 }}
                                        initial={{ scale: 0 }}
                                        transition={{ duration: 0.15 }}
                                    />
                                    {/* Range input covers full area */}
                                    <input
                                        type="range" min="0" max="1" step="0.01"
                                        value={isMuted ? 0 : volume}
                                        onChange={(e) => handleVolumeChange(parseFloat(e.target.value))}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                        style={{ WebkitAppearance: 'none', appearance: 'none' }}
                                    />
                                </div>
                            </motion.div>
                        </motion.div>

                        {/* Time */}
                        <div className={cn(
                            "items-center bg-black/20 backdrop-blur-[2px] rounded-full px-3 py-1 ring-1 ring-white/10 shadow-xl h-9 md:h-10 transition-all duration-300",
                            isOptionsExpanded ? "hidden md:flex" : "flex"
                        )}>
                            <span className="text-[12px] md:text-[13px] font-bold text-white tracking-wide whitespace-nowrap">
                                {formatTime(currentTime)} / {formatTime(duration)}
                            </span>
                        </div>

                        {/* Chapter title */}
                        {currentChapter && (
                            <button
                                onClick={(e) => { e.stopPropagation(); setShowChapters(true); }}
                                className={cn(
                                    "flex items-center bg-black/20 backdrop-blur-[2px] rounded-full px-3 md:px-4 py-1 ring-1 ring-white/10 hover:bg-white/10 transition-colors shadow-xl h-9 md:h-10 max-w-[120px] md:max-w-[180px]",
                                    isOptionsExpanded ? "hidden lg:flex" : "flex"
                                )}
                            >
                                <span className="text-[12px] md:text-[13px] font-bold text-white flex items-center gap-1.5 truncate">
                                    <span className="truncate">{currentChapter.title}</span>
                                    <ChevronRight className="h-3.5 w-3.5 opacity-80 shrink-0" />
                                </span>
                            </button>
                        )}
                    </div>

                    {/* Right side */}
                    <motion.div
                        layout
                        initial={false}
                        animate={{ minWidth: isOptionsExpanded ? "120px" : "80px" }}
                        transition={{ type: "spring", stiffness: 300, damping: 30 }}
                        className="flex items-center gap-0.5 bg-black/20 backdrop-blur-[2px] rounded-full px-1.5 py-1 ring-1 ring-white/10 shadow-xl h-9 md:h-10"
                    >
                        {/* Expand button (mobile only) */}
                        <button
                            onClick={(e) => { e.stopPropagation(); setIsOptionsExpanded(!isOptionsExpanded); }}
                            className="md:hidden hover:bg-white/10 transition-colors p-1.5 rounded-full mr-0.5"
                        >
                            <motion.div
                                animate={{ rotate: isOptionsExpanded ? 180 : 0 }}
                                transition={{ duration: 0.3 }}
                                className="flex items-center justify-center pointer-events-none"
                            >
                                <ChevronLeft className="h-4 w-4 md:h-5 md:w-5 text-white" />
                            </motion.div>
                        </button>

                        <div className="flex items-center">
                            <AnimatePresence initial={false}>
                                {(isOptionsExpanded || !isMobile) && (
                                    <motion.div
                                        key="options-content"
                                        initial={{ width: 0, opacity: 0 }}
                                        animate={{ width: "auto", opacity: 1 }}
                                        exit={{ width: 0, opacity: 0 }}
                                        transition={{ duration: 0.3 }}
                                        className="flex items-center gap-0 overflow-hidden whitespace-nowrap"
                                    >
                                        {/* Autoplay toggle */}
                                        <div className="flex items-center px-0.5 md:px-1">
                                            <button
                                                onClick={(e) => { e.stopPropagation(); setIsAutoplayEnabled(!isAutoplayEnabled); }}
                                                className="hover:bg-white/10 transition-colors p-1 rounded-full"
                                            >
                                                <div className={cn(
                                                    "w-7 h-4 rounded-full transition-colors relative flex items-center px-0.5",
                                                    isAutoplayEnabled ? "bg-white" : "bg-white/20"
                                                )}>
                                                    <motion.div
                                                        animate={{ x: isAutoplayEnabled ? 12 : 0 }}
                                                        className={cn(
                                                            "w-2.5 h-2.5 rounded-full flex items-center justify-center shadow-md",
                                                            isAutoplayEnabled ? "bg-black" : "bg-white"
                                                        )}
                                                    >
                                                        <Play className={cn("w-1 h-1 fill-current", isAutoplayEnabled ? "text-white" : "text-black")} />
                                                    </motion.div>
                                                </div>
                                            </button>
                                        </div>

                                        {/* Theater mode */}
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                const next = !isTheaterMode;
                                                setIsTheaterMode(next);
                                                onTheaterModeChange?.(next);
                                            }}
                                            className={cn(
                                                "hover:bg-white/10 transition-colors p-1.5 md:p-2 rounded-full",
                                                isTheaterMode && "bg-white/15"
                                            )}
                                            title="Theater mode"
                                        >
                                            <MonitorPlay className={cn("h-4 w-4", isTheaterMode ? "text-white" : "text-white/80")} />
                                        </button>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>

                        {/* Settings + Fullscreen (always visible) */}
                        <div className="flex items-center gap-0">
                            <div className="relative h-9 w-9 flex items-center justify-center">
                                <button
                                    onClick={(e) => { e.stopPropagation(); setShowSettings(!showSettings); }}
                                    className={cn(
                                        "hover:bg-white/10 transition-colors p-1.5 rounded-full",
                                        showSettings && "bg-white/10 rotate-45"
                                    )}
                                >
                                    <Settings className="h-4 w-4 md:h-5 md:w-5 text-white" />
                                </button>
                                <AnimatePresence>
                                    {showSettings && (
                                        <motion.div
                                            initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                            animate={{ opacity: 1, y: 0, scale: 1 }}
                                            exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                            className="absolute bottom-full right-0 mb-4 w-40 md:w-48 bg-zinc-900/95 backdrop-blur-2xl rounded-2xl p-2 ring-1 ring-white/10 shadow-2xl z-[60]"
                                        >
                                            <div className="text-[10px] md:text-[11px] font-bold text-white/40 uppercase tracking-widest px-3 py-2">Ijro tezligi</div>
                                            {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
                                                <button
                                                    key={rate}
                                                    onClick={(e) => { e.stopPropagation(); handlePlaybackRateChange(rate); }}
                                                    className={cn(
                                                        "w-full flex items-center justify-between px-3 py-2 rounded-xl transition-colors text-[12px] md:text-sm font-bold",
                                                        playbackRate === rate ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5"
                                                    )}
                                                >
                                                    {rate === 1 ? "Normal" : `${rate}x`}
                                                    {playbackRate === rate && <div className="w-1.5 h-1.5 bg-red-600 rounded-full" />}
                                                </button>
                                            ))}
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>

                            <button
                                onClick={(e) => { e.stopPropagation(); toggleFullscreen(); }}
                                className="hover:bg-white/10 transition-colors p-1.5 md:p-2 rounded-full"
                            >
                                {isFullscreen
                                    ? <Minimize2 className="h-4 w-4 md:h-5 md:w-5 text-white" />
                                    : <Maximize className="h-4 w-4 md:h-5 md:w-5 text-white" />
                                }
                            </button>
                        </div>
                    </motion.div>
                </div>
            </div>
        </div>
    );
}
