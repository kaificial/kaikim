"use client";

import { createContext, CSSProperties, ReactNode, useContext, useState } from 'react';
import { motion } from 'framer-motion';
const REVEAL_BASE = 0.15;
const REVEAL_STEP = 0.08;

/*
 * reveal pace. a fresh load (first visit or reload) plays the full slow waterfall; coming
 * back to a page from elsewhere on the site plays it faster. 1 = full pace, lower = quicker
 */
const FAST_PACE = 0.3;
const RevealPaceContext = createContext(1);
export const useRevealPace = () => useContext(RevealPaceContext);

// flips once the first page has mounted (see MotionProvider). module scope, so a reload
// resets it but client-side navigation keeps it
let siteBooted = false;
export const markSiteBooted = () => { siteBooted = true; };

/** wrap a page so its reveals run fast when it was reached by navigating, not loading */
export const RevealPaceProvider = ({ children }: { children: ReactNode }) => {
    // read once on mount: on a fresh load this renders before the boot effect runs
    const [pace] = useState(() => (siteBooted ? FAST_PACE : 1));
    return <RevealPaceContext.Provider value={pace}>{children}</RevealPaceContext.Provider>;
};

/** delay offset so sections below the hero reveal after it */
export const BELOW_HERO = 34;

/** turns a reveal "slot" into a delay in seconds so sections show up in order */
export const revealDelay = (slot: number) => REVEAL_BASE + slot * REVEAL_STEP;

type TextRevealProps = {
    children: ReactNode;
    delay?: number;
    as?: keyof typeof motion;
    className?: string;
    style?: CSSProperties;
};

export const TextReveal = ({ children, delay = 0, as = 'span', className, style }: TextRevealProps) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const Component = motion[as] as any;
    const pace = useRevealPace();
    return (
        <Component
            className={`text-reveal ${className || ''}`.trim()}
            {...blurIn(delay, pace)}
            style={{
                ...style,
                ['--reveal-delay' as string]: `${delay * pace}s`,
                ['--reveal-duration' as string]: `${SWEEP_DURATION * durationScale(pace)}s`
            }}
        >
            {children}
        </Component>
    );
};

/** delay between words */
const WORD_STEP = 0.035;
const WORD_SLOT = WORD_STEP / REVEAL_STEP;

const wordCount = (text: ReactNode) => typeof text === 'string' ? text.split(/\s+/).filter(Boolean).length : 1;

/** the css blur sweep over revealed text (textRevealSweep in globals.scss) */
const SWEEP_DURATION = 1.15;

/** each piece also animates a little quicker when the pace is up, not only sooner */
export const durationScale = (pace: number) => 0.5 + 0.5 * pace;

/** shared blur-in animation props for motion elements. pass `useRevealPace()` as pace */
export const blurIn = (delay: number, pace = 1) => ({
    initial: { opacity: 0, filter: 'blur(8px)', y: 6 },
    animate: { opacity: 1, filter: 'blur(0px)', y: 0 },
    transition: { delay: delay * pace, duration: 0.9 * durationScale(pace), ease: [0.22, 1, 0.36, 1] as const },
});

/** words animate by the dozen, so they use a smaller (much cheaper) blur radius than blocks */
const wordIn = (delay: number, pace = 1) => ({
    ...blurIn(delay, pace),
    initial: { opacity: 0, filter: 'blur(3px)', y: 6 },
});

/** one animated word */
const Word = ({ children, delay, className }: { children: string; delay: number; className?: string }) => (
    <motion.span
        className={`text-reveal text-reveal-word ${className || ''}`.trim()}
        {...wordIn(delay, useRevealPace())}
        style={{ display: 'inline-block' }}
    >
        {children}
    </motion.span>
);

/** reveal text word by word, or other content as one piece */
export const rt = (text: ReactNode, slot: number, className?: string) => {
    if (typeof text !== 'string') {
        return (
            <TextReveal delay={revealDelay(slot)} className={className}>
                {text}
            </TextReveal>
        );
    }
    let i = 0;
    // keep spaces so lines wrap
    return text.split(/(\s+)/).map((part, k) =>
        !part ? null : /^\s+$/.test(part) ? part : (
            <Word key={k} delay={revealDelay(slot) + (i++) * WORD_STEP} className={className}>{part}</Word>
        )
    );
};

/** reveal several pieces in order, each starting after the last */
export const revealSequence = (start: number) => {
    let slot = start;
    return {
        rt: (text: ReactNode, className?: string) => {
            const node = rt(text, slot, className);
            slot += wordCount(text) * WORD_SLOT;
            return node;
        },
        /** reserve a slot for a custom component */
        next: (words = 1) => {
            const s = slot;
            slot += words * WORD_SLOT;
            return s;
        },
        /** blur-in props for a non-text block */
        block: (words = 4) => {
            const props = blurIn(revealDelay(slot));
            slot += words * WORD_SLOT;
            return props;
        },
        /** current delay in seconds */
        at: () => revealDelay(slot),
    };
};

/** the big bold heading every home section starts with */
export const SectionHeading = ({ children, marginBottom }: { children: ReactNode; marginBottom: string | number }) => (
    <h2 style={{
        fontSize: '2rem',
        fontWeight: 'bold',
        marginBottom,
        color: 'var(--c-text-strong)'
    }}>
        {children}
    </h2>
);
