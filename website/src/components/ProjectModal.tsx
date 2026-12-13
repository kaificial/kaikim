"use client";

import Image from 'next/image';
import { ReactNode, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useTheme } from './ThemeContext';
import { ProjectVideo } from './ProjectVideo';
import { cssVar } from '../styles/palette';
import { DURATION, EASE_OUT, exitFor, HOVER_PILL, PRESS } from '../styles/motion';
import { sfx } from '../lib/sfx';
import type { Project } from '../data/projects';

/*
 * click a project card and it grows into a bigger view in the middle of the screen,
 * with the page behind it blurred. the panel starts at the card's size and position
 * so it reads as the card lifting out, not a new popup
 */

const STATUS_DOT: Record<string, string> = {
    Live: '#3b82f6',
    Building: '#eab308',
    Archived: '#9ca3af'
};

const noopSubscribe = () => () => {};

const PANEL_MAX_WIDTH = 960;
// above the header (1100) and command palette (4001), below the custom cursor (9999)
const Z_INDEX = 5000;

const GITHUB_PATH = "M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z";

interface Expanded {
    project: Project;
    /** the card that was clicked: the panel grows out of it and focus goes back to it */
    trigger: HTMLElement;
}

/** where the panel starts (and ends) so it lines up with the card it came from */
const originFor = (trigger: HTMLElement) => {
    const r = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const panelWidth = Math.min(PANEL_MAX_WIDTH, vw - 32);
    return {
        x: r.left + r.width / 2 - vw / 2,
        y: r.top + r.height / 2 - vh / 2,
        scale: Math.min(1, r.width / panelWidth),
    };
};

/**
 * state + modal for expandable project cards. render `modal` once, and wrap each card
 * in `<ExpandableCard onOpen={open}>`
 */
export const useProjectExpand = () => {
    const [expanded, setExpanded] = useState<Expanded | null>(null);

    const open = useCallback((project: Project, trigger: HTMLElement) => {
        sfx.open();
        setExpanded({ project, trigger });
    }, []);

    const close = useCallback(() => {
        sfx.close();
        setExpanded(null);
    }, []);

    return { open, modal: <ProjectModal expanded={expanded} onClose={close} /> };
};

/** makes a whole card clickable without hijacking the links and buttons inside it */
export const ExpandableCard = ({
    project,
    onOpen,
    children,
}: {
    project: Project;
    onOpen: (project: Project, trigger: HTMLElement) => void;
    children: ReactNode;
}) => (
    <div
        className="h-full"
        tabIndex={0}
        aria-haspopup="dialog"
        aria-label={`Expand ${project.title}`}
        style={{ cursor: 'pointer', borderRadius: '8px' }}
        onClick={(e) => {
            // demo/github links, the tag toggle etc. keep doing their own thing
            if ((e.target as HTMLElement).closest('a, button, input')) return;
            // dragging to select text shouldn't pop the card open
            if (window.getSelection()?.toString()) return;
            onOpen(project, e.currentTarget);
        }}
        onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpen(project, e.currentTarget);
            }
        }}
    >
        {children}
    </div>
);

const ProjectModal = ({ expanded, onClose }: { expanded: Expanded | null; onClose: () => void }) => {
    // false on the server and during hydration, true after: document.body only exists client side
    const mounted = useSyncExternalStore(noopSubscribe, () => true, () => false);
    if (!mounted) return null;

    // portalled to body: the cards sit inside transformed motion divs, which would
    // otherwise trap position: fixed inside the grid
    return createPortal(
        <AnimatePresence>
            {expanded && <ModalContent key={expanded.project.id} {...expanded} onClose={onClose} />}
        </AnimatePresence>,
        document.body
    );
};

const ModalContent = ({ project, trigger, onClose }: Expanded & { onClose: () => void }) => {
    const { isDark } = useTheme();
    const reduceMotion = useReducedMotion();
    const closeRef = useRef<HTMLButtonElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    // measured once: the page can't scroll while this is open, so the card stays put
    const [origin] = useState(() => originFor(trigger));

    // lock the page (SmoothScroll pauses lenis when body overflow is hidden), focus the
    // close button, close on Esc, and hand focus back to the card afterwards
    useEffect(() => {
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        closeRef.current?.focus({ preventScroll: true });

        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
            } else if (e.key === 'Tab') {
                // keep tab focus inside the panel
                const focusables = panelRef.current?.querySelectorAll<HTMLElement>('a[href], button, [tabindex]:not([tabindex="-1"])');
                if (!focusables || focusables.length === 0) return;
                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
            }
        };
        window.addEventListener('keydown', onKey);
        window.addEventListener('popstate', onClose);

        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKey);
            window.removeEventListener('popstate', onClose);
            trigger.focus({ preventScroll: true });
        };
    }, [onClose, trigger]);

    const enter = { duration: DURATION.modal, ease: EASE_OUT };
    const exit = { duration: exitFor(DURATION.modal), ease: EASE_OUT };
    const collapsed = reduceMotion
        ? { opacity: 0 }
        : { opacity: 0, x: origin.x, y: origin.y, scale: origin.scale };

    const linkGlow = isDark
        ? '0 0 20px rgba(59, 130, 246, 0.55), 0 0 40px rgba(59, 130, 246, 0.25)'
        : '0 0 20px rgba(37, 99, 235, 0.4), 0 0 40px rgba(37, 99, 235, 0.18)';

    const linkStyle: React.CSSProperties = {
        padding: '8px 14px',
        color: isDark ? '#f5f5f5' : '#1f2937',
        border: `1px solid ${cssVar.chipBorder}`,
        borderRadius: '8px',
        fontSize: '0.8125rem',
        fontWeight: 500,
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        textDecoration: 'none'
    };

    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: Z_INDEX,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '16px'
            }}
        >
            {/* the blurred page behind; clicking it closes */}
            <motion.div
                aria-hidden="true"
                onClick={onClose}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: enter }}
                exit={{ opacity: 0, transition: exit }}
                style={{
                    position: 'absolute',
                    inset: 0,
                    backgroundColor: isDark ? 'rgba(8, 8, 8, 0.6)' : 'rgba(250, 250, 250, 0.55)',
                    backdropFilter: 'blur(14px)',
                    WebkitBackdropFilter: 'blur(14px)'
                }}
            />

            <motion.div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={`project-modal-title-${project.id}`}
                initial={collapsed}
                animate={{ opacity: 1, x: 0, y: 0, scale: 1, transition: enter }}
                exit={{ ...collapsed, transition: exit }}
                data-lenis-prevent
                style={{
                    position: 'relative',
                    width: '100%',
                    maxWidth: `${PANEL_MAX_WIDTH}px`,
                    maxHeight: 'calc(100dvh - 32px)',
                    overflowY: 'auto',
                    overscrollBehavior: 'contain',
                    borderRadius: '12px',
                    border: `1px solid ${cssVar.border}`,
                    backgroundColor: cssVar.surface,
                    boxShadow: isDark
                        ? '0 30px 60px -12px rgba(0, 0, 0, 0.9), 0 12px 24px -8px rgba(0, 0, 0, 0.6)'
                        : '0 30px 60px -12px rgba(0, 0, 0, 0.25), 0 12px 24px -8px rgba(0, 0, 0, 0.1)',
                    willChange: 'transform'
                }}
            >
                {/* preview, bigger and uncropped-ish so the demo is actually readable */}
                <div style={{
                    position: 'relative',
                    width: '100%',
                    aspectRatio: '16 / 9',
                    overflow: 'hidden',
                    borderBottom: `1px solid ${cssVar.border}`,
                    backgroundColor: project.solidColor || (isDark ? '#080808' : '#f8f9fa')
                }}>
                    {project.video ? (
                        <ProjectVideo
                            src={project.video}
                            resetTime={project.resetTime ?? 0}
                            startTime={project.startTime ?? 0}
                            endTime={project.endTime}
                            objectPosition={project.videoPosition}
                            cropBottom={project.videoCropBottom}
                            autoLoop
                            controls
                        />
                    ) : project.image ? (
                        <Image
                            src={project.image}
                            alt={`${project.title} preview`}
                            fill
                            sizes="(max-width: 1000px) 100vw, 960px"
                            style={{ objectFit: 'cover' }}
                        />
                    ) : (
                        <div style={{
                            width: '100%',
                            height: '100%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '4rem',
                            opacity: 0.3
                        }}>{project.icon}</div>
                    )}

                    <motion.button
                        ref={closeRef}
                        type="button"
                        onClick={onClose}
                        aria-label="Close"
                        whileHover={HOVER_PILL}
                        whileTap={PRESS}
                        style={{
                            position: 'absolute',
                            top: '12px',
                            right: '12px',
                            zIndex: 30,
                            width: '34px',
                            height: '34px',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            border: '1px solid rgba(255, 255, 255, 0.18)',
                            backgroundColor: 'rgba(0, 0, 0, 0.45)',
                            backdropFilter: 'blur(10px)',
                            WebkitBackdropFilter: 'blur(10px)',
                            color: '#ffffff',
                            cursor: 'pointer'
                        }}
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </motion.button>
                </div>

                <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px' }}>
                        <h2
                            id={`project-modal-title-${project.id}`}
                            style={{ fontSize: '1.875rem', fontWeight: 'bold', color: cssVar.textStrong, margin: 0, lineHeight: 1.15 }}
                        >
                            {project.title}
                        </h2>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexShrink: 0, marginTop: '8px', fontSize: '0.8125rem', fontWeight: 500, color: cssVar.textMuted, whiteSpace: 'nowrap' }}>
                            <span
                                className="status-dot-pulse"
                                style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: STATUS_DOT[project.status] || '#9ca3af' }}
                            />
                            {project.status}
                        </span>
                    </div>

                    {/* runs the full width of the panel, wrapping only at its edge */}
                    <p style={{ fontSize: '0.975rem', color: cssVar.textMuted, lineHeight: 1.6, margin: 0 }}>
                        {project.description}
                    </p>

                    {/* the card trims long stacks; here everything fits */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {project.tags.map((tech) => (
                            <span
                                key={tech}
                                style={{
                                    display: 'inline-block',
                                    padding: '4px 10px',
                                    borderRadius: '6px',
                                    backgroundColor: cssVar.tagBg,
                                    color: cssVar.tagFg,
                                    fontSize: '0.75rem',
                                    fontWeight: 500,
                                    border: `1px solid ${cssVar.border}`
                                }}
                            >
                                {tech}
                            </span>
                        ))}
                    </div>

                    {(project.demo || project.github) && (
                        <div style={{
                            display: 'flex',
                            justifyContent: 'flex-end',
                            gap: '8px',
                            flexWrap: 'wrap',
                            paddingTop: '14px',
                            borderTop: `1px solid ${cssVar.border}`
                        }}>
                            {project.demo && (
                                <motion.a
                                    href={project.demo}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Open the ${project.title} live demo`}
                                    whileHover={{ ...HOVER_PILL, boxShadow: linkGlow }}
                                    whileTap={PRESS}
                                    style={{ ...linkStyle, backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : '#ffffff' }}
                                >
                                    <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                    </svg>
                                    Demo
                                </motion.a>
                            )}
                            {project.github && (
                                <motion.a
                                    href={project.github}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`View the ${project.title} source on GitHub`}
                                    whileHover={{ ...HOVER_PILL, boxShadow: linkGlow }}
                                    whileTap={PRESS}
                                    style={{ ...linkStyle, backgroundColor: isDark ? '#2a2a2a' : '#f3f4f6' }}
                                >
                                    <svg width="13" height="13" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                        <path d={GITHUB_PATH} />
                                    </svg>
                                    GitHub
                                </motion.a>
                            )}
                        </div>
                    )}
                </div>
            </motion.div>
        </div>
    );
};
