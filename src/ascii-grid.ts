/**
 * Grid of the ASCII portrait, shared by src/ascii.ts (generator) and src/render/header.ts (layout).
 * A monospace cell is 0.6em wide; rows are set 1.2em apart. Smaller FONT = more detail.
 */
export const ASCII_FONT = 7;
export const ASCII_CELL_W = ASCII_FONT * 0.6;
export const ASCII_LINE = ASCII_FONT * 1.2;
export const ASCII_ROWS = 62;

/** Crop of the 572x844 stencil (viewBox units): head & shoulders, so the face gets enough cells. */
export const ASCII_CROP = { x: 40, y: 0, w: 492, h: 600 };
