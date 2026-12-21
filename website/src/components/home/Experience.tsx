"use client";

import Image from 'next/image';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { BELOW_HERO, blurIn, revealDelay, rt, SectionHeading, useRevealPace } from './TextReveal';
import { JOBS, type Job } from './jobs';
import { PixelHover } from '../PixelHover';
import { mouseOnly } from '../../styles/motion';
import { sfx } from '../../lib/sfx';
import m from './minimal.module.scss';

// reveals right after the hero
const HEADING = BELOW_HERO;
const ROW_STAGGER = 0.06; // seconds between rows

/** company logo, inverted per theme if needed */
export const Logo = ({ src, invertIn }: { src: string; invertIn?: 'light' | 'dark' }) => (
    <Image
        src={src}
        alt=""
        aria-hidden="true"
        width={32}
        height={32}
        className={`${m.logo} ${invertIn === 'dark' ? m.invertDark : ''} ${invertIn === 'light' ? m.invertLight : ''}`}
    />
);

/** one job row. on hover: the company name fills with pixels like the links, other rows dim */
const Row = ({ job, dimmed, onHover }: {
    job: Job;
    dimmed: boolean;
    onHover: (id: string | null, x?: number) => void;
}) => (
    // ul-host lets the whole row trigger the pixel fill on the company name
    <div
        className={`${m.row} ul-host`}
        style={{ opacity: dimmed ? 0.45 : 1 }}
        onPointerEnter={mouseOnly((e: React.PointerEvent) => onHover(job.id, e.clientX))}
    >
        <span className={m.strong}>
            <Logo src={job.logo} invertIn={job.invertIn} />
            <PixelHover>{job.company}</PixelHover>
        </span>
        <span className={m.role}>{job.role}</span>
        <span className={m.dates}>{job.dates}</span>
    </div>
);

/** list of jobs */
export const Experience = () => {
    const [hovered, setHovered] = useState<string | null>(null);
    const pace = useRevealPace();

    const onHover = (id: string | null, x?: number) => {
        // tick sound when moving to a new row
        if (id && id !== hovered) sfx.tick({ x });
        setHovered(id);
    };

    return (
        <section style={{ marginTop: '32px' }}>
            <SectionHeading marginBottom="8px">{rt('Experience', HEADING)}</SectionHeading>
            <ul className={`${m.mono} ${m.list}`} onPointerLeave={() => setHovered(null)}>
                {JOBS.map((job, i) => (
                    <motion.li key={job.id} {...blurIn(revealDelay(HEADING + 0.5) + i * ROW_STAGGER, pace)}>
                        <Row job={job} dimmed={hovered !== null && hovered !== job.id} onHover={onHover} />
                    </motion.li>
                ))}
            </ul>
        </section>
    );
};
