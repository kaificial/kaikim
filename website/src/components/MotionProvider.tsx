"use client";

import { MotionConfig } from 'framer-motion';
import { useEffect, type ReactNode } from 'react';
import { SPRING_SNAPPY } from '../styles/motion';
import { markSiteBooted } from './home/TextReveal';

// default motion for the whole site: smooth springs with no bounce, and it respects
// reduced motion
export const MotionProvider = ({ children }: { children: ReactNode }) => {
    // this lives in the root layout, so it mounts once per real page load. pages that
    // mount after this ran were reached by client navigation and can reveal faster
    useEffect(() => { markSiteBooted(); }, []);

    return (
        <MotionConfig reducedMotion="user" transition={SPRING_SNAPPY}>
            {children}
        </MotionConfig>
    );
};
