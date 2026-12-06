/** Shared SVG building blocks: the website's notebook primitives (notebook.css) drawn as SVG. */
import { fontFaces, LINE_OPACITY, type FontName, type Mode, type Palette } from '../theme.ts';

export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Rough average advance per character, in em, used for wrapping / truncation. */
const ADVANCE: Record<string, number> = { serif: 0.5, display: 0.42, hand: 0.52, mono: 0.6 };

export function fits(text: string, font: keyof typeof ADVANCE, size: number): number {
  return text.length * ADVANCE[font]! * size;
}

/** Greedy word wrap into at most `maxLines`, adding an ellipsis when text is cut. */
export function wrap(text: string, font: keyof typeof ADVANCE, size: number, width: number, maxLines: number): string[] {
  const maxChars = Math.floor(width / (ADVANCE[font]! * size));
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  let i = 0;
  for (; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i]!;
    if (next.length <= maxChars) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = words[i]!.slice(0, maxChars);
    if (lines.length === maxLines) break;
  }
  if (lines.length < maxLines && line) {
    lines.push(line);
    line = '';
  }
  const cut = i < words.length || line !== '';
  if (cut && lines.length) {
    let last = lines[lines.length - 1]!;
    while (last.length + 1 > maxChars) last = last.replace(/\s*\S+$/, '');
    lines[lines.length - 1] = `${last.replace(/[,.;:]$/, '')}…`;
  }
  return lines.slice(0, maxLines);
}

export function truncate(text: string, font: keyof typeof ADVANCE, size: number, width: number): string {
  return wrap(text, font, size, width, 1)[0] ?? '';
}

export function document(opts: {
  width: number;
  height: number;
  fonts: FontName[];
  css?: string;
  body: string;
  title: string;
}): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${opts.width}" height="${opts.height}" viewBox="0 0 ${opts.width} ${opts.height}" role="img" aria-label="${esc(opts.title)}">
<title>${esc(opts.title)}</title>
<style>
${fontFaces(opts.fonts)}
text, tspan { white-space: pre; }
${opts.css ?? ''}
</style>
${defs()}
${opts.body}
</svg>
`;
}

/** Paper grain + soft shadow, mirroring --grain and --shadow-paper. */
function defs(): string {
  return `<defs>
<filter id="grain" x="0" y="0" width="100%" height="100%">
  <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" result="n"/>
  <feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.38 0"/>
  <feComposite operator="in" in2="SourceGraphic"/>
</filter>
<filter id="shadow" x="-10%" y="-10%" width="120%" height="130%">
  <feDropShadow dx="0" dy="1" stdDeviation="1" flood-color="#000" flood-opacity="0.08"/>
  <feDropShadow dx="0" dy="6" stdDeviation="6" flood-color="#000" flood-opacity="0.14"/>
</filter>
</defs>`;
}

/** A sheet of paper: rounded rect, border, shadow and grain. */
export function paper(p: Palette, mode: Mode, x: number, y: number, w: number, h: number, opts: { fill?: string; radius?: number } = {}): string {
  const r = opts.radius ?? 8;
  const fill = opts.fill ?? p.paper;
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${p.border}" stroke-opacity="0.7" filter="url(#shadow)"/>
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#000" filter="url(#grain)" opacity="${mode === 'dark' ? 0.12 : 0.07}" style="mix-blend-mode:${mode === 'dark' ? 'screen' : 'multiply'}"/>`;
}

/** Blue ruled lines every `gap` px from `top` to `bottom`, plus an optional red margin line. */
export function ruled(p: Palette, mode: Mode, x: number, w: number, top: number, bottom: number, opts: { gap?: number; margin?: number } = {}): string {
  const gap = opts.gap ?? 32;
  let out = `<g stroke="${p.line}" stroke-opacity="${LINE_OPACITY[mode]}" stroke-width="1">`;
  for (let y = top; y <= bottom; y += gap) out += `<line x1="${x}" x2="${x + w}" y1="${y + 0.5}" y2="${y + 0.5}"/>`;
  out += '</g>';
  if (opts.margin !== undefined) {
    out += `<line x1="${opts.margin}" x2="${opts.margin}" y1="${top - gap}" y2="${bottom + gap / 2}" stroke="${p.margin}" stroke-width="1.5" stroke-opacity="0.8"/>`;
  }
  return out;
}

/** A strip of washi tape centred on (cx, cy). */
export function tape(p: Palette, cx: number, cy: number, rotate: number, w = 96, h = 24): string {
  return `<g transform="translate(${cx} ${cy}) rotate(${rotate})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${p.tape}" fill-opacity="0.8" filter="url(#shadow)"/><line x1="${-w / 2}" x2="${-w / 2}" y1="${-h / 2}" y2="${h / 2}" stroke="${p.inkSoft}" stroke-opacity="0.4" stroke-dasharray="1 2"/><line x1="${w / 2}" x2="${w / 2}" y1="${-h / 2}" y2="${h / 2}" stroke="${p.inkSoft}" stroke-opacity="0.4" stroke-dasharray="1 2"/></g>`;
}

/** Rubber stamp: double border, uppercase display face, tilted. */
export function stamp(p: Palette, cx: number, cy: number, label: string, rotate = -8, size = 14): string {
  const w = label.length * size * 0.62 + 20;
  const h = size + 12;
  return `<g transform="translate(${cx} ${cy}) rotate(${rotate})" opacity="0.85">
<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="3" fill="none" stroke="${p.stamp}" stroke-width="1"/>
<rect x="${-w / 2 + 3}" y="${-h / 2 + 3}" width="${w - 6}" height="${h - 6}" rx="2" fill="none" stroke="${p.stamp}" stroke-width="1"/>
<text x="0" y="${size * 0.36}" text-anchor="middle" class="display" font-size="${size}" letter-spacing="${size * 0.18}" fill="${p.stamp}">${esc(label.toUpperCase())}</text>
</g>`;
}

/** Highlighter stroke behind text (the website's .marker). */
export function marker(p: Palette, mode: Mode, x: number, y: number, w: number, h: number): string {
  return `<path d="M${x} ${y + h * 0.15} Q ${x + w / 2} ${y - h * 0.05} ${x + w} ${y + h * 0.1} L ${x + w - 2} ${y + h} Q ${x + w / 2} ${y + h * 1.08} ${x + 2} ${y + h * 0.95} Z" fill="${p.highlight}" fill-opacity="${mode === 'dark' ? 0.45 : 0.7}"/>`;
}

/** Common class names for the five faces. */
export function fontClasses(): string {
  return `.mono { font-family: 'JetBrains Mono', ui-monospace, Menlo, Consolas, monospace; }
.display { font-family: 'Jersey 10', 'Arial Narrow', Arial, sans-serif; }
.hand { font-family: 'Architects Daughter', 'Segoe Print', cursive; }
.serif { font-family: Lora, Georgia, serif; }`;
}
