/**
 * Palette + fonts of faridhal.com ("vintage paper notebook + typewriter").
 * Colours are the oklch tokens from faridhal-web-astro-app/src/styles/tokens.css converted to hex
 * (SVGs rendered through GitHub's image proxy are safest with plain hex).
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

export type Mode = 'light' | 'dark';

export interface Palette {
  background: string;
  paper: string;
  paperShade: string;
  ink: string;
  inkSoft: string;
  pencil: string;
  border: string;
  brand: string;
  line: string;
  margin: string;
  highlight: string;
  tape: string;
  stamp: string;
  green: string;
  /** Cream sheet the portrait is taped onto (same in both modes, like --sheet on the website). */
  sheet: string;
  sheetInk: string;
}

export const palettes: Record<Mode, Palette> = {
  light: {
    background: '#f9f3e6',
    paper: '#fdfaf1',
    paperShade: '#f2eadd',
    ink: '#2f241c',
    inkSoft: '#584a40',
    pencil: '#77706b',
    border: '#cec2b3',
    brand: '#8f5fc0',
    line: '#99c5df',
    margin: '#e24947',
    highlight: '#ffe648',
    tape: '#f6e8b3',
    stamp: '#cc2827',
    green: '#3f704b',
    sheet: '#ece7dd',
    sheetInk: '#2f241c'
  },
  dark: {
    background: '#1f1915',
    paper: '#2c251f',
    paperShade: '#241e18',
    ink: '#e4ddcf',
    inkSoft: '#beb6a9',
    pencil: '#948e87',
    border: '#4a4037',
    brand: '#b88fe6',
    line: '#315265',
    margin: '#ca5551',
    highlight: '#b49600',
    tape: '#cebe82',
    stamp: '#f3625d',
    green: '#60a06e',
    sheet: '#ece7dd',
    sheetInk: '#2f241c'
  }
};

/** Opacity of the ruled lines / highlighter, matching the website (line is --line / 0.2). */
export const LINE_OPACITY: Record<Mode, number> = { light: 0.45, dark: 0.6 };

const require = createRequire(import.meta.url);
function woff2(pkg: string, file: string): string {
  const path = require.resolve(`${pkg}/files/${file}`);
  return readFileSync(path).toString('base64');
}

export type FontName = 'mono' | 'monoBold' | 'display' | 'hand' | 'serif';

const FONT_FILES: Record<FontName, { family: string; weight: number; pkg: string; file: string }> = {
  mono: { family: 'JetBrains Mono', weight: 400, pkg: '@fontsource/jetbrains-mono', file: 'jetbrains-mono-latin-400-normal.woff2' },
  monoBold: { family: 'JetBrains Mono', weight: 700, pkg: '@fontsource/jetbrains-mono', file: 'jetbrains-mono-latin-700-normal.woff2' },
  display: { family: 'Jersey 10', weight: 400, pkg: '@fontsource/jersey-10', file: 'jersey-10-latin-400-normal.woff2' },
  hand: { family: 'Architects Daughter', weight: 400, pkg: '@fontsource/architects-daughter', file: 'architects-daughter-latin-400-normal.woff2' },
  serif: { family: 'Lora', weight: 400, pkg: '@fontsource/lora', file: 'lora-latin-400-normal.woff2' }
};

const fontCache = new Map<FontName, string>();

/**
 * @font-face rules with the woff2 inlined. GitHub serves README images through its camo proxy and
 * an SVG used as <img> can't fetch anything, so fonts must travel inside the file.
 */
export function fontFaces(names: FontName[]): string {
  return names
    .map((name) => {
      const f = FONT_FILES[name];
      if (!fontCache.has(name)) fontCache.set(name, woff2(f.pkg, f.file));
      return `@font-face{font-family:'${f.family}';font-weight:${f.weight};src:url(data:font/woff2;base64,${fontCache.get(name)}) format('woff2');}`;
    })
    .join('\n');
}

export const FONT_STACK = {
  mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
  display: "'Jersey 10', 'Arial Narrow', Arial, sans-serif",
  hand: "'Architects Daughter', 'Segoe Print', 'Bradley Hand', cursive",
  serif: "Lora, Georgia, 'Times New Roman', serif"
};
