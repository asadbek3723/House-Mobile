import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    X, Image as ImageIcon, Check, Loader2, ArrowLeft,
    Type, Pencil, Undo2, RefreshCw, Zap, ZapOff, Timer
} from "lucide-react";
import { productService } from "@/services/api/products";
import { marketingService } from "@/services/api/marketing";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface StoryCreatorProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

const FILTERS = [
    { name: 'Normal', class: '', label: 'Normal' },
    { name: 'Clarendon', class: 'contrast-[1.25] saturate-[1.25]', label: 'Clarendon' },
    { name: 'Gingham', class: 'brightness-[1.05] saturate-[0.75]', label: 'Gingham' },
    { name: 'Moon', class: 'grayscale contrast-[1.1] brightness-[1.1]', label: 'Moon' },
    { name: 'Lark', class: 'contrast-[0.9] brightness-[1.1] saturate-[1.1]', label: 'Lark' },
    { name: 'Reyes', class: 'brightness-[1.1] contrast-[0.85] saturate-[0.75] sepia-[0.2]', label: 'Reyes' },
    { name: 'Juno', class: 'contrast-[1.15] saturate-[1.5] brightness-[1.05]', label: 'Juno' },
    { name: 'Slumber', class: 'brightness-[1.05] saturate-[0.75] contrast-[1.05] sepia-[0.1]', label: 'Slumber' },
];

const COLORS = [
    '#ffffff', '#000000', '#ff3b30', '#ff9500', '#ffcc00',
    '#34c759', '#007aff', '#5856d6', '#af52de', '#ff2d55',
    '#a2845e', '#8e8e93'
];

const BRUSHES = [
    { name: 'Pen', width: 4, opacity: 1.0, glow: false, eraser: false },
    { name: 'Marker', width: 14, opacity: 0.65, glow: false, eraser: false },
    { name: 'Neon', width: 6, opacity: 1.0, glow: true, eraser: false },
    { name: 'Eraser', width: 24, opacity: 1.0, glow: false, eraser: true },
];

const FONTS = [
    { name: 'Classic', family: 'Inter, sans-serif', weight: '700' },
    { name: 'Modern', family: 'sans-serif', weight: '800' },
    { name: 'Typewriter', family: 'Courier New, monospace', weight: '600' },
    { name: 'Strong', family: 'Impact, sans-serif', weight: '900' },
];

const TEXT_BG_STYLES = [
    { key: 'none', bg: 'transparent', shadow: '0 2px 8px rgba(0,0,0,0.9)', textColor: null },
    { key: 'solid', bg: 'rgba(0,0,0,0.85)', shadow: 'none', textColor: null },
    { key: 'white', bg: 'rgba(255,255,255,0.92)', shadow: 'none', textColor: '#000' },
    { key: 'gradient', bg: 'linear-gradient(135deg,rgba(131,58,180,0.92),rgba(253,29,29,0.92))', shadow: 'none', textColor: '#fff' },
];

interface TextLayer {
    id: string;
    text: string;
    x: number;
    y: number;
    color: string;
    fontIndex: number;
    bgStyleIndex: number;
    scale: number;
}

interface DrawLine {
    points: { x: number; y: number }[];
    color: string;
    width: number;
    opacity: number;
    glow: boolean;
    eraser: boolean;
}

export default function StoryCreator({ isOpen, onClose, onSuccess }: StoryCreatorProps) {
    const [step, setStep] = useState<'capture' | 'edit'>('capture');
    const [media, setMedia] = useState<{ file: File; preview: string; type: 'image' | 'video' } | null>(null);

    // Camera state
    const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
    const [flashOn, setFlashOn] = useState(false);
    const [hasCameraAccess, setHasCameraAccess] = useState<boolean | null>(null);
    const [isRecording, setIsRecording] = useState(false);
    const [recordingTime, setRecordingTime] = useState(0);

    // Edit state
    const [activeFilterIndex, setActiveFilterIndex] = useState(0);
    const [isDrawingMode, setIsDrawingMode] = useState(false);
    const [lines, setLines] = useState<DrawLine[]>([]);
    const [currentLine, setCurrentLine] = useState<DrawLine | null>(null);
    const [activeBrushIndex, setActiveBrushIndex] = useState(0);
    const [activeColor, setActiveColor] = useState('#ffffff');
    const [isAddingText, setIsAddingText] = useState(false);
    const [currentText, setCurrentText] = useState('');
    const [texts, setTexts] = useState<TextLayer[]>([]);
    const [activeFontIndex, setActiveFontIndex] = useState(0);
    const [activeBgStyleIndex, setActiveBgStyleIndex] = useState(0);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);

    // Refs
    const videoRef = useRef<HTMLVideoElement>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const previewRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const recordedChunksRef = useRef<Blob[]>([]);
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // Start/restart camera
    const startCamera = useCallback(async (facing: 'user' | 'environment') => {
        // Stop existing stream
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(t => t.stop());
            streamRef.current = null;
        }
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: { ideal: facing },
                    width: { ideal: 1080 },
                    height: { ideal: 1920 }
                },
                audio: false
            });
            streamRef.current = stream;
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                try { await videoRef.current.play(); } catch { /* autoplay blocked */ }
            }
            setHasCameraAccess(true);
        } catch {
            setHasCameraAccess(false);
        }
    }, []);

    // Open camera when creator opens or step returns to capture
    useEffect(() => {
        if (isOpen && step === 'capture') {
            startCamera(facingMode);
        }
        return () => {
            if (step === 'capture') {
                streamRef.current?.getTracks().forEach(t => t.stop());
            }
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, step]);

    // Cleanup on close
    useEffect(() => {
        if (!isOpen) {
            streamRef.current?.getTracks().forEach(t => t.stop());
            if (timerRef.current) clearInterval(timerRef.current);
        }
    }, [isOpen]);

    // Resize drawing canvas to match preview container
    useEffect(() => {
        if (step === 'edit' && canvasRef.current && previewRef.current) {
            const resize = () => {
                const c = canvasRef.current!;
                const p = previewRef.current!;
                c.width = p.clientWidth;
                c.height = p.clientHeight;
            };
            resize();
            const ro = new ResizeObserver(resize);
            ro.observe(previewRef.current);
            return () => ro.disconnect();
        }
    }, [step, media]);

    // Redraw lines whenever they change
    useEffect(() => {
        if (step !== 'edit') return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        [...lines, ...(currentLine ? [currentLine] : [])].forEach(line => {
            if (line.points.length < 2) return;
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.globalAlpha = line.opacity;
            if (line.eraser) {
                ctx.globalCompositeOperation = 'destination-out';
                ctx.strokeStyle = 'rgba(0,0,0,1)';
            } else {
                ctx.globalCompositeOperation = 'source-over';
                ctx.strokeStyle = line.color;
            }
            ctx.lineWidth = line.width;
            if (line.glow) { ctx.shadowColor = line.color; ctx.shadowBlur = 20; }
            ctx.beginPath();
            ctx.moveTo(line.points[0].x, line.points[0].y);
            for (let i = 1; i < line.points.length; i++) ctx.lineTo(line.points[i].x, line.points[i].y);
            ctx.stroke();
            ctx.restore();
        });
    }, [lines, currentLine, step]);

    // Flip camera
    const flipCamera = async () => {
        const next = facingMode === 'user' ? 'environment' : 'user';
        setFacingMode(next);
        await startCamera(next);
    };

    // Capture photo
    const capturePhoto = useCallback(() => {
        if (!videoRef.current || !hasCameraAccess) { fileInputRef.current?.click(); return; }
        const video = videoRef.current;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 1080;
        canvas.height = video.videoHeight || 1920;
        const ctx = canvas.getContext('2d')!;
        if (facingMode === 'user') {
            ctx.translate(canvas.width, 0);
            ctx.scale(-1, 1);
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(blob => {
            if (!blob) return;
            const file = new File([blob], 'story.jpg', { type: 'image/jpeg' });
            setMedia({ file, preview: URL.createObjectURL(blob), type: 'image' });
            streamRef.current?.getTracks().forEach(t => t.stop());
            setStep('edit');
        }, 'image/jpeg', 0.92);
    }, [hasCameraAccess, facingMode]);

    // Start video recording
    const startRecording = useCallback(async () => {
        if (!streamRef.current || isRecording) return;
        // Add audio
        try {
            const audio = await navigator.mediaDevices.getUserMedia({ audio: true });
            audio.getAudioTracks().forEach(t => streamRef.current!.addTrack(t));
        } catch { /* no audio */ }

        recordedChunksRef.current = [];
        const mimeType = MediaRecorder.isTypeSupported('video/mp4') ? 'video/mp4' : 'video/webm';
        const recorder = new MediaRecorder(streamRef.current, { mimeType });
        recorder.ondataavailable = e => { if (e.data.size > 0) recordedChunksRef.current.push(e.data); };
        recorder.onstop = () => {
            const blob = new Blob(recordedChunksRef.current, { type: mimeType });
            const file = new File([blob], `story.${mimeType.includes('mp4') ? 'mp4' : 'webm'}`, { type: mimeType });
            setMedia({ file, preview: URL.createObjectURL(blob), type: 'video' });
            streamRef.current?.getTracks().forEach(t => t.stop());
            setStep('edit');
            setRecordingTime(0);
        };
        recorder.start();
        mediaRecorderRef.current = recorder;
        setIsRecording(true);
        timerRef.current = setInterval(() => {
            setRecordingTime(prev => {
                if (prev >= 14) { stopRecording(); return 0; }
                return prev + 1;
            });
        }, 1000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isRecording]);

    const stopRecording = useCallback(() => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
            if (timerRef.current) clearInterval(timerRef.current);
        }
    }, [isRecording]);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setMedia({ file, preview: URL.createObjectURL(file), type: file.type.startsWith('video/') ? 'video' : 'image' });
        streamRef.current?.getTracks().forEach(t => t.stop());
        setStep('edit');
        e.target.value = '';
    };

    // Drawing
    const getCanvasPoint = (e: React.TouchEvent | React.MouseEvent) => {
        const canvas = canvasRef.current!;
        const rect = canvas.getBoundingClientRect();
        const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
        const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
        return { x: clientX - rect.left, y: clientY - rect.top };
    };

    const onDrawStart = (e: React.TouchEvent | React.MouseEvent) => {
        if (!isDrawingMode) return;
        e.preventDefault();
        const brush = BRUSHES[activeBrushIndex];
        setCurrentLine({ points: [getCanvasPoint(e)], color: activeColor, width: brush.width, opacity: brush.opacity, glow: brush.glow, eraser: brush.eraser });
    };

    const onDrawMove = (e: React.TouchEvent | React.MouseEvent) => {
        if (!isDrawingMode || !currentLine) return;
        e.preventDefault();
        setCurrentLine(prev => prev ? { ...prev, points: [...prev.points, getCanvasPoint(e)] } : null);
    };

    const onDrawEnd = () => {
        if (currentLine) { setLines(prev => [...prev, currentLine]); setCurrentLine(null); }
    };

    // Upload
    const flattenCanvas = async (): Promise<Blob | null> => {
        if (!media || !previewRef.current) return null;
        const preview = previewRef.current;
        const W = 1080, H = 1920;
        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = W;
        exportCanvas.height = H;
        const ctx = exportCanvas.getContext('2d')!;

        return new Promise(resolve => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                // Fill black bg
                ctx.fillStyle = '#000';
                ctx.fillRect(0, 0, W, H);
                // Draw image centered (object-contain)
                const ratio = Math.min(W / img.width, H / img.height);
                const dw = img.width * ratio;
                const dh = img.height * ratio;
                const dx = (W - dw) / 2;
                const dy = (H - dh) / 2;
                const filterStr = getCanvasFilter(FILTERS[activeFilterIndex].class);
                if (filterStr) ctx.filter = filterStr;
                ctx.drawImage(img, dx, dy, dw, dh);
                ctx.filter = 'none';

                // Draw lines
                const drawingCanvas = canvasRef.current;
                if (drawingCanvas && lines.length > 0) {
                    const scaleX = W / preview.clientWidth;
                    const scaleY = H / preview.clientHeight;
                    lines.forEach(line => {
                        if (line.points.length < 2) return;
                        ctx.save();
                        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
                        ctx.globalAlpha = line.opacity;
                        ctx.strokeStyle = line.color;
                        ctx.lineWidth = line.width * Math.min(scaleX, scaleY);
                        if (line.glow) { ctx.shadowColor = line.color; ctx.shadowBlur = 30; }
                        ctx.beginPath();
                        ctx.moveTo(line.points[0].x * scaleX, line.points[0].y * scaleY);
                        line.points.slice(1).forEach(p => ctx.lineTo(p.x * scaleX, p.y * scaleY));
                        ctx.stroke();
                        ctx.restore();
                    });
                }

                // Draw text layers
                texts.forEach(t => {
                    const scaleX = W / preview.clientWidth;
                    const scaleY = H / preview.clientHeight;
                    const x = (t.x / 100) * W;
                    const y = (t.y / 100) * H;
                    const fontSize = 52 * t.scale * Math.min(scaleX, scaleY);
                    const font = FONTS[t.fontIndex];
                    const bg = TEXT_BG_STYLES[t.bgStyleIndex];
                    ctx.save();
                    ctx.translate(x, y);
                    ctx.font = `${font.weight} ${fontSize}px ${font.family}`;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    if (bg.key !== 'none') {
                        const m = ctx.measureText(t.text);
                        const pad = fontSize * 0.3;
                        ctx.fillStyle = bg.bg;
                        ctx.fillRect(-m.width / 2 - pad, -fontSize / 2 - pad / 2, m.width + pad * 2, fontSize + pad);
                    }
                    ctx.fillStyle = bg.textColor || t.color;
                    if (bg.shadow !== 'none') { ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 8; }
                    ctx.fillText(t.text, 0, 0);
                    ctx.restore();
                });

                exportCanvas.toBlob(b => resolve(b), 'image/jpeg', 0.92);
            };
            img.src = media.preview;
        });
    };

    const getCanvasFilter = (cssClass: string) => {
        if (!cssClass) return '';
        const m: Record<string, string> = {
            'contrast-[1.25] saturate-[1.25]': 'contrast(1.25) saturate(1.25)',
            'brightness-[1.05] saturate-[0.75]': 'brightness(1.05) saturate(0.75)',
            'grayscale contrast-[1.1] brightness-[1.1]': 'grayscale(1) contrast(1.1) brightness(1.1)',
            'contrast-[0.9] brightness-[1.1] saturate-[1.1]': 'contrast(0.9) brightness(1.1) saturate(1.1)',
            'brightness-[1.1] contrast-[0.85] saturate-[0.75] sepia-[0.2]': 'brightness(1.1) contrast(0.85) saturate(0.75) sepia(0.2)',
            'contrast-[1.15] saturate-[1.5] brightness-[1.05]': 'contrast(1.15) saturate(1.5) brightness(1.05)',
            'brightness-[1.05] saturate-[0.75] contrast-[1.05] sepia-[0.1]': 'brightness(1.05) saturate(0.75) contrast(1.05) sepia(0.1)',
        };
        return m[cssClass] || '';
    };

    const handleUpload = async () => {
        if (!media) return;
        setIsSubmitting(true);
        setUploadProgress(0);
        try {
            let finalFile = media.file;
            if (media.type === 'image') {
                const blob = await flattenCanvas();
                if (blob) finalFile = new File([blob], 'story.jpg', { type: 'image/jpeg' });
            }
            const url = await productService.uploadMedia(finalFile, 'product-media', p => setUploadProgress(p), true);
            await marketingService.createStory(url, media.type);
            toast.success('Hikoyangiz joylandi!');
            onSuccess();
            handleReset();
            onClose();
        } catch {
            toast.error('Yuklashda xatolik');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleReset = () => {
        setMedia(null);
        setStep('capture');
        setActiveFilterIndex(0);
        setLines([]);
        setCurrentLine(null);
        setTexts([]);
        setIsDrawingMode(false);
        setIsAddingText(false);
        setRecordingTime(0);
    };

    const handleClose = () => {
        streamRef.current?.getTracks().forEach(t => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        handleReset();
        onClose();
    };

    const addText = () => {
        setCurrentText('');
        setActiveFontIndex(0);
        setActiveBgStyleIndex(0);
        setActiveColor('#ffffff');
        setIsAddingText(true);
    };

    const confirmText = () => {
        if (currentText.trim()) {
            setTexts(prev => [...prev, {
                id: Date.now().toString(),
                text: currentText.trim(),
                x: 50, y: 50,
                color: activeColor,
                fontIndex: activeFontIndex,
                bgStyleIndex: activeBgStyleIndex,
                scale: 1,
            }]);
        }
        setIsAddingText(false);
    };

    if (!isOpen) return null;

    const mirrorClass = facingMode === 'user' ? 'scale-x-[-1]' : '';

    return (
        <AnimatePresence>
            <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                className="fixed inset-0 z-[300] bg-black flex flex-col"
            >
                {/* ── CAPTURE STEP ── */}
                {step === 'capture' && (
                    <div className="relative w-full h-full bg-black overflow-hidden">
                        {/* Camera video */}
                        {hasCameraAccess !== false ? (
                            <video
                                ref={videoRef}
                                autoPlay
                                playsInline
                                muted
                                className={cn('absolute inset-0 w-full h-full object-cover', mirrorClass)}
                            />
                        ) : (
                            <div className="absolute inset-0 flex flex-col items-center justify-center text-white/50 gap-4 bg-zinc-950">
                                <div className="w-20 h-20 rounded-full border-2 border-white/10 flex items-center justify-center">
                                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                                </div>
                                <p className="text-sm font-medium">Kameraga ruxsat yo'q</p>
                                <button onClick={() => fileInputRef.current?.click()} className="mt-2 px-6 py-2.5 bg-white/10 rounded-full text-sm font-semibold text-white">
                                    Galereyadan tanlash
                                </button>
                            </div>
                        )}

                        {/* Recording timer */}
                        {isRecording && (
                            <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 bg-black/40 backdrop-blur-sm px-3 py-1.5 rounded-full">
                                <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                                <span className="text-white text-sm font-bold">00:{recordingTime.toString().padStart(2, '0')}</span>
                            </div>
                        )}

                        {/* Top controls */}
                        <div className="absolute top-0 left-0 right-0 z-10 px-4 pt-[calc(env(safe-area-inset-top)+12px)] flex items-center justify-between">
                            <button onClick={handleClose} className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center">
                                <X className="w-6 h-6 text-white" />
                            </button>
                            <div className="flex flex-col gap-3">
                                <button onClick={() => setFlashOn(f => !f)} className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center">
                                    {flashOn ? <Zap className="w-5 h-5 text-yellow-300" /> : <ZapOff className="w-5 h-5 text-white" />}
                                </button>
                                <button className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center opacity-50">
                                    <Timer className="w-5 h-5 text-white" />
                                </button>
                            </div>
                        </div>

                        {/* Bottom controls */}
                        <div className="absolute bottom-0 left-0 right-0 z-10 pb-[calc(env(safe-area-inset-bottom)+20px)] px-8 flex items-end justify-between">
                            {/* Gallery */}
                            <button
                                onClick={() => fileInputRef.current?.click()}
                                className="w-14 h-14 rounded-xl border-2 border-white/50 overflow-hidden bg-zinc-800/80 flex items-center justify-center"
                            >
                                <ImageIcon className="w-6 h-6 text-white/80" />
                            </button>

                            {/* Capture button */}
                            <div className="flex items-center justify-center relative">
                                {isRecording && (
                                    <svg className="absolute w-[88px] h-[88px] -rotate-90 pointer-events-none" viewBox="0 0 88 88">
                                        <circle cx="44" cy="44" r="40" fill="none" stroke="white" strokeWidth="4"
                                            strokeDasharray={251.2}
                                            strokeDashoffset={251.2 - (251.2 * recordingTime) / 15}
                                            className="transition-all duration-1000 ease-linear" />
                                    </svg>
                                )}
                                <button
                                    onTouchStart={startRecording}
                                    onTouchEnd={() => { if (recordingTime < 1) { stopRecording(); capturePhoto(); } else stopRecording(); }}
                                    onMouseDown={startRecording}
                                    onMouseUp={() => { if (recordingTime < 1) { stopRecording(); capturePhoto(); } else stopRecording(); }}
                                    onClick={!isRecording ? capturePhoto : undefined}
                                    className={cn(
                                        'w-[72px] h-[72px] rounded-full border-[5px] border-white transition-transform',
                                        isRecording ? 'scale-110' : 'active:scale-90'
                                    )}
                                >
                                    <div className={cn(
                                        'w-full h-full rounded-full transition-all duration-200',
                                        isRecording ? 'bg-red-500 rounded-[30%] scale-75' : 'bg-white'
                                    )} />
                                </button>
                            </div>

                            {/* Flip camera */}
                            <button onClick={flipCamera} className="w-14 h-14 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center">
                                <RefreshCw className="w-6 h-6 text-white" />
                            </button>
                        </div>

                        <input ref={fileInputRef} type="file" accept="image/*,video/*" className="hidden" onChange={handleFileSelect} />
                    </div>
                )}

                {/* ── EDIT STEP ── */}
                {step === 'edit' && (
                    <div ref={previewRef} className="relative w-full h-full bg-black overflow-hidden select-none">

                        {/* Media preview */}
                        {media?.type === 'video' ? (
                            <video
                                src={media.preview}
                                className={cn('absolute inset-0 w-full h-full object-contain', FILTERS[activeFilterIndex].class)}
                                autoPlay loop muted playsInline
                            />
                        ) : (
                            <img
                                src={media?.preview}
                                className={cn('absolute inset-0 w-full h-full object-contain', FILTERS[activeFilterIndex].class)}
                                alt=""
                                draggable={false}
                            />
                        )}

                        {/* Drawing canvas */}
                        <canvas
                            ref={canvasRef}
                            className={cn(
                                'absolute inset-0 w-full h-full z-20 touch-none',
                                isDrawingMode ? 'pointer-events-auto cursor-crosshair' : 'pointer-events-none'
                            )}
                            onMouseDown={onDrawStart}
                            onMouseMove={onDrawMove}
                            onMouseUp={onDrawEnd}
                            onMouseLeave={onDrawEnd}
                            onTouchStart={onDrawStart}
                            onTouchMove={onDrawMove}
                            onTouchEnd={onDrawEnd}
                        />

                        {/* Text layers */}
                        {!isAddingText && texts.map(t => (
                            <motion.div
                                key={t.id}
                                drag={!isDrawingMode}
                                dragMomentum={false}
                                className="absolute z-30 cursor-move select-none text-center whitespace-pre-wrap"
                                style={{
                                    left: `${t.x}%`,
                                    top: `${t.y}%`,
                                    transform: `translate(-50%, -50%) scale(${t.scale})`,
                                    color: TEXT_BG_STYLES[t.bgStyleIndex].textColor || t.color,
                                    fontFamily: FONTS[t.fontIndex].family,
                                    fontWeight: FONTS[t.fontIndex].weight,
                                    fontSize: '28px',
                                    textShadow: TEXT_BG_STYLES[t.bgStyleIndex].shadow,
                                    background: TEXT_BG_STYLES[t.bgStyleIndex].bg,
                                    padding: TEXT_BG_STYLES[t.bgStyleIndex].key !== 'none' ? '6px 14px' : '0',
                                    borderRadius: TEXT_BG_STYLES[t.bgStyleIndex].key !== 'none' ? '8px' : '0',
                                }}
                                onDragEnd={(_, info) => {
                                    if (!previewRef.current) return;
                                    const rect = previewRef.current.getBoundingClientRect();
                                    setTexts(prev => prev.map(tx => tx.id === t.id
                                        ? { ...tx, x: ((info.point.x - rect.left) / rect.width) * 100, y: ((info.point.y - rect.top) / rect.height) * 100 }
                                        : tx
                                    ));
                                }}
                            >
                                {t.text}
                            </motion.div>
                        ))}

                        {/* ── TOP BAR (normal mode) ── */}
                        {!isAddingText && !isDrawingMode && (
                            <div className="absolute top-0 left-0 right-0 z-40 px-4 pt-[calc(env(safe-area-inset-top)+12px)] flex items-center justify-between">
                                <button onClick={() => { handleReset(); startCamera(facingMode); }} className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center">
                                    <ArrowLeft className="w-6 h-6 text-white" />
                                </button>
                                <div className="flex items-center gap-2">
                                    <button onClick={addText} className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center">
                                        <Type className="w-5 h-5 text-white" />
                                    </button>
                                    <button onClick={() => setIsDrawingMode(true)} className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center">
                                        <Pencil className="w-5 h-5 text-white" />
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* ── DRAWING MODE TOOLBAR ── */}
                        {isDrawingMode && (
                            <>
                                {/* Top */}
                                <div className="absolute top-0 left-0 right-0 z-50 px-4 pt-[calc(env(safe-area-inset-top)+12px)] flex items-center justify-between">
                                    <button onClick={() => setIsDrawingMode(false)} className="px-5 py-2 bg-white text-black rounded-full text-sm font-bold">
                                        Tugatish
                                    </button>
                                    <button onClick={() => setLines(prev => prev.slice(0, -1))} disabled={lines.length === 0}
                                        className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center disabled:opacity-40">
                                        <Undo2 className="w-5 h-5 text-white" />
                                    </button>
                                </div>
                                {/* Color strip — left side like Instagram */}
                                <div className="absolute left-3 top-1/2 -translate-y-1/2 z-50 flex flex-col gap-2">
                                    {COLORS.map(c => (
                                        <button key={c} onClick={() => setActiveColor(c)}
                                            className={cn('w-7 h-7 rounded-full border-2 transition-transform', activeColor === c ? 'border-white scale-110' : 'border-black/40')}
                                            style={{ backgroundColor: c }} />
                                    ))}
                                </div>
                                {/* Brush selector — bottom */}
                                <div className="absolute bottom-6 left-0 right-0 z-50 flex justify-center gap-2 px-4">
                                    {BRUSHES.map((b, i) => (
                                        <button key={b.name} onClick={() => setActiveBrushIndex(i)}
                                            className={cn('px-4 py-2 rounded-full text-xs font-semibold transition-all', activeBrushIndex === i ? 'bg-white text-black' : 'bg-black/50 text-white backdrop-blur-sm')}>
                                            {b.name}
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}

                        {/* ── TEXT INPUT OVERLAY ── */}
                        {isAddingText && (
                            <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col">
                                {/* Header */}
                                <div className="flex justify-between items-center px-5 pt-[calc(env(safe-area-inset-top)+12px)] pb-4">
                                    <button onClick={() => setIsAddingText(false)} className="text-white/70 font-semibold text-sm">Bekor</button>
                                    <div className="flex gap-3">
                                        {TEXT_BG_STYLES.map((s, i) => (
                                            <button key={s.key} onClick={() => setActiveBgStyleIndex(i)}
                                                className={cn('w-8 h-8 rounded-lg border-2 transition-all', activeBgStyleIndex === i ? 'border-white scale-110' : 'border-white/30')}
                                                style={{ background: s.bg === 'transparent' ? 'rgba(255,255,255,0.15)' : s.bg }} />
                                        ))}
                                    </div>
                                    <button onClick={confirmText} className="text-white font-bold text-sm">Tayyor</button>
                                </div>
                                {/* Input */}
                                <div className="flex-1 flex items-center justify-center px-6">
                                    <input
                                        autoFocus
                                        value={currentText}
                                        onChange={e => setCurrentText(e.target.value)}
                                        onKeyDown={e => { if (e.key === 'Enter') confirmText(); }}
                                        placeholder="Yozing..."
                                        className="bg-transparent w-full text-center text-[28px] font-bold outline-none border-none placeholder:text-white/40"
                                        style={{
                                            color: TEXT_BG_STYLES[activeBgStyleIndex].textColor || activeColor,
                                            fontFamily: FONTS[activeFontIndex].family,
                                            fontWeight: FONTS[activeFontIndex].weight,
                                            textShadow: TEXT_BG_STYLES[activeBgStyleIndex].shadow,
                                        }}
                                    />
                                </div>
                                {/* Font selector */}
                                <div className="pb-[calc(env(safe-area-inset-bottom)+16px)] px-4 space-y-3">
                                    <div className="flex justify-center gap-2">
                                        {FONTS.map((f, i) => (
                                            <button key={f.name} onClick={() => setActiveFontIndex(i)}
                                                className={cn('px-4 py-2 rounded-full text-xs transition-all whitespace-nowrap', activeFontIndex === i ? 'bg-white text-black' : 'bg-white/15 text-white')}
                                                style={{ fontFamily: f.family }}>
                                                {f.name}
                                            </button>
                                        ))}
                                    </div>
                                    {/* Colors */}
                                    <div className="flex justify-center gap-2">
                                        {COLORS.map(c => (
                                            <button key={c} onClick={() => setActiveColor(c)}
                                                className={cn('w-7 h-7 rounded-full border-2 transition-transform', activeColor === c ? 'border-white scale-110' : 'border-transparent')}
                                                style={{ backgroundColor: c }} />
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ── FILTER STRIP ── */}
                        {!isAddingText && !isDrawingMode && (
                            <div className="absolute bottom-[88px] left-0 right-0 z-40">
                                <div className="flex gap-3 px-4 py-2 overflow-x-auto no-scrollbar">
                                    {FILTERS.map((f, i) => (
                                        <button key={f.name} onClick={() => setActiveFilterIndex(i)}
                                            className={cn('flex flex-col items-center gap-1.5 shrink-0 transition-all', activeFilterIndex === i ? 'scale-110' : 'opacity-60')}>
                                            <div className={cn('w-[54px] h-[54px] rounded-xl overflow-hidden border-2', activeFilterIndex === i ? 'border-white' : 'border-transparent')}>
                                                {media?.type === 'video' ? (
                                                    <div className={cn('w-full h-full bg-zinc-700', f.class)} />
                                                ) : (
                                                    <img src={media?.preview} className={cn('w-full h-full object-cover', f.class)} alt={f.label} />
                                                )}
                                            </div>
                                            <span className="text-white text-[10px] font-medium">{f.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* ── SHARE BUTTON ── */}
                        {!isAddingText && !isDrawingMode && (
                            <div className="absolute bottom-0 left-0 right-0 z-50 pb-[calc(env(safe-area-inset-bottom)+12px)] px-5">
                                <button
                                    onClick={handleUpload}
                                    disabled={isSubmitting}
                                    className="w-full h-[54px] rounded-full bg-gradient-to-r from-[#833ab4] via-[#fd1d1d] to-[#fcb045] text-white font-bold text-[15px] flex items-center justify-center gap-2.5 shadow-lg active:scale-[0.98] transition-all disabled:opacity-60"
                                >
                                    {isSubmitting ? (
                                        <><Loader2 className="w-5 h-5 animate-spin" /><span>{uploadProgress}%</span></>
                                    ) : (
                                        <><span>Hikoyangizga qo'shish</span><Check className="w-5 h-5" /></>
                                    )}
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </motion.div>
        </AnimatePresence>
    );
}
