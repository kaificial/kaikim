export type Job = {
    id: string;
    company: string;
    role: string;
    dates: string;
    logo: string;
    /** theme where the logo needs inverting */
    invertIn?: 'light' | 'dark';
};

/** newest first */
export const JOBS: Job[] = [
    { id: 'sunlife', company: 'Sunlife', role: 'Software Developer Intern', dates: 'W 2026', logo: '/assets/circle.svg' },
    { id: 'qmind', company: 'QMIND', role: 'AI Engineer', dates: '2025 – now', logo: '/assets/QMIND_logo.png' },
    { id: 'cibc', company: 'CIBC', role: 'Web Developer Intern', dates: 'S 2026', logo: '/assets/cibc.png', invertIn: 'light' },
    { id: 'qbit', company: 'QBiT', role: 'Software Engineer', dates: '2025 – 26', logo: '/assets/QBiT_Logo-1.png', invertIn: 'dark' },
    { id: 'zeen', company: 'Zeen', role: 'Software Engineer', dates: 'S 2025', logo: '/assets/zeen.jpg' },
];
