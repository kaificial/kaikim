"use client";

import { useRef, useState, useEffect, useCallback, type RefObject } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Pause, Play, RotateCcw, RotateCw } from 'lucide-react';
import { sfx } from '../lib/sfx';
import { EASE_OUT } from '../styles/motion';

const SKIP_SECONDS = 5;
// keep seeks just short of the end, or the trimmed-loop logic below rewinds to the start
const END_GUARD = 0.35;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const formatTime = (s: number) => `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, '0')}`;

interface ProjectVideoProps {
    src: string;
    style?: React.CSSProperties;
    className?: string;
    resetTime?: number;
    startTime?: number;
    endTime?: number;
    /** CSS object-position for the cover crop (default: centered). */
    objectPosition?: string;
    /** Percent of the video's height to push below the frame (hides a dark bottom edge). */
    cropBottom?: number;
    iconColor?: 'white' | 'black' | 'glass';
    /** Loop the reel automatically whenever it is on screen. */
    autoLoop?: boolean;
    /** Thin progress line along the bottom edge. */
    showProgress?: boolean;
    /** Click toggles play/pause. Off lets the click fall through (e.g. to expand a card). */
    clickToPause?: boolean;
    /** Control bar with play/pause, skip and a draggable scrub track (replaces showProgress). */
    controls?: boolean;
}

export const ProjectVideo = ({
    src,
    style,
    className,
    resetTime = 0,
    startTime = 0,
    endTime,
    objectPosition,
    cropBottom = 0,
    iconColor = 'glass',
    autoLoop = false,
    showProgress = false,
    clickToPause = true,
    controls = false,
}: ProjectVideoProps) => {
    const videoRef = useRef<HTMLVideoElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    // while dragging the scrub track: the video is paused on purpose, so no play glyph and no auto-rewind
    const [scrubbing, setScrubbing] = useState(false);
    const scrubbingRef = useRef(false);
    // Set when the viewer clicks to pause, so auto-loop won't restart it.
    const pausedByUserRef = useRef(false);
    const wasPlayingRef = useRef(false);

    const play = useCallback(() => {
        const video = videoRef.current;
        if (!video) return;
        video.play().then(() => setIsPlaying(true)).catch(() => { });
    }, []);

    // Only play while on screen: keeps the reels looping without pulling
    // every video down at once.
    useEffect(() => {
        const container = containerRef.current;
        const video = videoRef.current;
        if (!container || !video) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    if (autoLoop) {
                        if (!pausedByUserRef.current) play();
                    } else if (wasPlayingRef.current) {
                        wasPlayingRef.current = false;
                        play();
                    }
                } else if (!video.paused) {
                    wasPlayingRef.current = true;
                    video.pause();
                    setIsPlaying(false);
                }
            },
            { threshold: 0.1 }
        );

        observer.observe(container);
        return () => observer.disconnect();
    }, [autoLoop, play]);

    const handleClick = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        togglePlay();
    };

    const togglePlay = () => {
        const video = videoRef.current;
        if (!video) return;
        sfx.toggle(video.paused);

        if (video.paused) {
            pausedByUserRef.current = false;
            wasPlayingRef.current = false;
            play();
        } else {
            pausedByUserRef.current = true;
            wasPlayingRef.current = false;
            video.pause();
            if (!autoLoop) video.currentTime = startTime || resetTime;
            setIsPlaying(false);
        }
    };

    const iconFill = iconColor === 'black' ? 'black' : 'white';

    return (
        <div
            ref={containerRef}
            className={`relative w-full h-full cursor-pointer overflow-hidden bg-black flex items-center justify-center ${className || ''}`}
            onClick={clickToPause ? handleClick : undefined}
            style={style}
        >
            <video
                ref={videoRef}
                src={src + (startTime ? `#t=${startTime}` : '')}
                loop={!endTime}
                muted
                playsInline
                preload="metadata"
                className="w-full h-full object-cover pointer-events-none"
                style={{
                    ...(objectPosition && { objectPosition }),
                    // taller than the frame and pinned to the top, so the overflow-hidden
                    // container clips the bottom few percent off
                    ...(cropBottom > 0 && {
                        height: `${(100 * 100) / (100 - cropBottom)}%`,
                        alignSelf: 'flex-start',
                        flexShrink: 0
                    })
                }}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onTimeUpdate={(e) => {
                    const video = e.currentTarget;
                    if (scrubbingRef.current) return;

                    if (showProgress && !controls && video.duration) {
                        const from = startTime;
                        const to = endTime ?? video.duration;
                        setProgress(Math.min(100, Math.max(0, ((video.currentTime - from) / (to - from)) * 100)));
                    }

                    // Native loop restarts at 0, so trimmed reels rewind by hand.
                    if (endTime && video.currentTime >= endTime) {
                        video.currentTime = startTime;
                        play();
                    } else if (startTime && video.duration && video.currentTime >= video.duration - 0.3) {
                        video.currentTime = startTime;
                        play();
                    }
                }}
            />

            {/* Bare play glyph — no badge behind it */}
            <AnimatePresence>
                {!isPlaying && !scrubbing && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.18, ease: EASE_OUT }}
                        className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none"
                    >
                        <svg
                            width="54"
                            height="54"
                            viewBox="0 0 24 24"
                            fill={iconFill}
                            strokeWidth="0"
                            style={{ filter: 'drop-shadow(0 2px 10px rgba(0, 0, 0, 0.65))' }}
                        >
                            <path d="M8 5v14l11-7z" />
                        </svg>
                    </motion.div>
                )}
            </AnimatePresence>

            {showProgress && !controls && (
                <div className="absolute bottom-0 left-0 right-0 z-20 h-[3px] bg-white/10 pointer-events-none">
                    <div
                        className="h-full bg-[#2563eb]"
                        style={{ width: `${progress}%`, transition: 'width 0.15s linear' }}
                    />
                </div>
            )}

            {controls && (
                <VideoControls
                    videoRef={videoRef}
                    from={startTime}
                    endTime={endTime}
                    isPlaying={isPlaying}
                    onToggle={togglePlay}
                    play={play}
                    onScrub={(active) => { scrubbingRef.current = active; setScrubbing(active); }}
                />
            )}
        </div>
    );
};

/** bottom bar for the expanded view: play/pause, skip back/forward, scrub track, time */
const VideoControls = ({ videoRef, from, endTime, isPlaying, onToggle, play, onScrub }: {
    videoRef: RefObject<HTMLVideoElement | null>;
    /** trimmed reels play from `from` to `endTime`, and the bar only covers that stretch */
    from: number;
    endTime?: number;
    isPlaying: boolean;
    onToggle: () => void;
    play: () => void;
    onScrub: (active: boolean) => void;
}) => {
    const trackRef = useRef<HTMLDivElement>(null);
    const resumeAfterScrub = useRef(false);
    const [scrubbing, setScrubbing] = useState(false);
    // seconds into the clip, and the clip's length
    const [time, setTime] = useState({ pos: 0, len: 0 });

    // read the playhead every frame so the bar glides instead of stepping with timeupdate
    useEffect(() => {
        let raf = 0;
        const tick = () => {
            const v = videoRef.current;
            if (v && v.duration) {
                const len = Math.max(0, (endTime ?? v.duration) - from);
                const pos = clamp(v.currentTime - from, 0, len);
                setTime((prev) => (Math.abs(prev.pos - pos) < 0.01 && prev.len === len ? prev : { pos, len }));
            }
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [videoRef, from, endTime]);

    const seek = (pos: number) => {
        const v = videoRef.current;
        if (!v || !time.len) return;
        const next = clamp(pos, 0, Math.max(0, time.len - END_GUARD));
        v.currentTime = from + next;
        setTime((prev) => ({ ...prev, pos: next }));
    };

    const skip = (by: number) => {
        sfx.tick();
        seek(time.pos + by);
    };

    const seekToPointer = (clientX: number) => {
        const r = trackRef.current?.getBoundingClientRect();
        if (!r || !r.width) return;
        seek(((clientX - r.left) / r.width) * time.len);
    };

    const endScrub = () => {
        if (!scrubbing) return;
        setScrubbing(false);
        onScrub(false);
        if (resumeAfterScrub.current) play();
    };

    const pct = time.len ? (time.pos / time.len) * 100 : 0;

    return (
        // clicks here are for the controls, not the play/pause-on-click video underneath
        <div className="video-controls" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="video-controls__btn" onClick={onToggle} aria-label={isPlaying ? 'Pause' : 'Play'}>
                {isPlaying ? <Pause size={15} fill="currentColor" strokeWidth={0} /> : <Play size={15} fill="currentColor" strokeWidth={0} />}
            </button>
            <button type="button" className="video-controls__btn" onClick={() => skip(-SKIP_SECONDS)} aria-label={`Back ${SKIP_SECONDS} seconds`}>
                <RotateCcw size={17} strokeWidth={2} />
                <span className="video-controls__skip-num" aria-hidden="true">{SKIP_SECONDS}</span>
            </button>
            <button type="button" className="video-controls__btn" onClick={() => skip(SKIP_SECONDS)} aria-label={`Forward ${SKIP_SECONDS} seconds`}>
                <RotateCw size={17} strokeWidth={2} />
                <span className="video-controls__skip-num" aria-hidden="true">{SKIP_SECONDS}</span>
            </button>

            <div
                ref={trackRef}
                className={`video-controls__track cursor-pointer ${scrubbing ? 'is-scrubbing' : ''}`}
                role="slider"
                tabIndex={0}
                aria-label="Seek"
                aria-valuemin={0}
                aria-valuemax={Math.round(time.len)}
                aria-valuenow={Math.round(time.pos)}
                aria-valuetext={`${formatTime(time.pos)} of ${formatTime(time.len)}`}
                onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const v = videoRef.current;
                    resumeAfterScrub.current = !!v && !v.paused;
                    // hold the frame still while dragging, pick back up on release
                    onScrub(true);
                    setScrubbing(true);
                    v?.pause();
                    seekToPointer(e.clientX);
                }}
                onPointerMove={(e) => { if (scrubbing) seekToPointer(e.clientX); }}
                onPointerUp={endScrub}
                onPointerCancel={endScrub}
                onKeyDown={(e) => {
                    const moves: Record<string, number> = {
                        ArrowLeft: time.pos - SKIP_SECONDS,
                        ArrowRight: time.pos + SKIP_SECONDS,
                        Home: 0,
                        End: time.len,
                    };
                    if (!(e.key in moves)) return;
                    e.preventDefault();
                    seek(moves[e.key]);
                }}
            >
                <div className="video-controls__rail">
                    <div className="video-controls__fill" style={{ width: `${pct}%` }} />
                </div>
                <div className="video-controls__thumb" style={{ left: `${pct}%` }} />
            </div>

            <span className="video-controls__time">{formatTime(time.pos)} / {formatTime(time.len)}</span>
        </div>
    );
};
