// tiny helpers kept apart from CommandPalette.tsx so the header doesn't pull in the palette's code

/** size of the open palette */
export const paletteSize = (vw: number, vh: number) => {
    const width = Math.min(600, vw - 24);
    const height = Math.min(472, vh - 24);
    return { width, height, left: (vw - width) / 2 };
};

/** ⌘K or ctrl+K opens it, and so does firing this event */
export const OPEN_PALETTE_EVENT = "open-command-palette";
export const isPaletteShortcut = (e: KeyboardEvent) => (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
