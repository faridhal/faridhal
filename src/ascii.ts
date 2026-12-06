/**
 * One-off: turns the stencil self-portrait (assets/vector-me.svg, taken from the website's
 * VectorMe.astro) into ASCII art for the header card. The result is committed to assets/ascii.txt;
 * CI only reads it. Re-run with `npm run ascii` after changing the portrait or the grid
 * (src/ascii-grid.ts).
 *
 * The portrait is line art, so plain brightness ramps smear it. Instead every cell is matched
 * against the actual glyph shapes: each printable ASCII character is rendered into a cell-sized
 * bitmap and the one closest to that patch of the portrait wins, so strokes become / \ | _ ( ) …
 *
 *   GAIN  darkness multiplier for the portrait before matching (more = more ink), default 1.6
 *   FONT  system monospace face used for the glyph atlas, default Menlo (close to JetBrains Mono)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { ASCII_CROP as CROP, ASCII_ROWS as ROWS } from './ascii-grid.ts';

const GW = 6; // samples per cell, horizontally
const GH = 12; // and vertically (cells are 1:2)
const SS = 4; // supersampling before averaging into samples
const GAIN = Number(process.env.GAIN ?? 1.6);
const FONT = process.env.FONT ?? 'Menlo';
// Printable ASCII minus the backtick (renders as a near-invisible tick at this size).
const CHARS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).filter((c) => c !== '`');

/** Render an SVG and return per-sample darkness (0 white … 1 black), blurred by `blur` samples. */
async function samples(svg: string, w: number, h: number, opts: { fonts?: boolean; blur?: number } = {}) {
  const png = new Resvg(svg, {
    background: '#ffffff',
    fitTo: { mode: 'width', value: w * SS },
    font: opts.fonts ? { loadSystemFonts: true, defaultFontFamily: FONT, monospaceFamily: FONT } : { loadSystemFonts: false }
  })
    .render()
    .asPng();
  let img = sharp(png).flatten({ background: '#ffffff' }).greyscale().resize(w, h, { kernel: 'linear', fit: 'fill' });
  if (opts.blur) img = sharp(await img.png().toBuffer()).blur(opts.blur);
  const { data, info } = await img.toColourspace('b-w').raw().toBuffer({ resolveWithObject: true });
  return Float32Array.from({ length: w * h }, (_, i) => 1 - data[i * info.channels]! / 255);
}

// ---- glyph atlas: one row of cells, each glyph drawn at the cell's font size (cell height = 1.2em)
const fs = GH / 1.2;
const atlasSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${CHARS.length * GW}" height="${GH}">${CHARS.map(
  (c, i) => `<text x="${i * GW}" y="${fs * 0.94}" font-family="${FONT}" font-size="${fs}">${c.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')}</text>`
).join('')}</svg>`;
const atlas = await samples(atlasSvg, CHARS.length * GW, GH, { fonts: true, blur: 0.5 });
const glyphs = CHARS.map((c, i) => {
  const g = new Float32Array(GW * GH);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) g[y * GW + x] = atlas[y * CHARS.length * GW + i * GW + x]!;
  return { c, g };
});

// ---- portrait
const svg = readFileSync(new URL('../assets/vector-me.svg', import.meta.url), 'utf8').replace(
  'viewBox="0 0 572 844"',
  `viewBox="${CROP.x} ${CROP.y} ${CROP.w} ${CROP.h}"`
);
// Cells are 1:2, so columns = rows * 2 * aspect.
const cols = Math.round((ROWS * 2 * CROP.w) / CROP.h);
const W = cols * GW;
const H = ROWS * GH;
const portrait = await samples(svg, W, H, { blur: 0.5 });

const lines: string[] = [];
const cell = new Float32Array(GW * GH);
for (let r = 0; r < ROWS; r++) {
  let line = '';
  for (let c = 0; c < cols; c++) {
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) cell[y * GW + x] = Math.min(1, portrait[(r * GH + y) * W + c * GW + x]! * GAIN);
    let best = ' ';
    let bestScore = Infinity;
    for (const { c: ch, g } of glyphs) {
      let score = 0;
      for (let i = 0; i < cell.length; i++) score += (cell[i]! - g[i]!) ** 2;
      if (score < bestScore) {
        bestScore = score;
        best = ch;
      }
    }
    line += best;
  }
  lines.push(line.replace(/\s+$/, ''));
}

writeFileSync(new URL('../assets/ascii.txt', import.meta.url), lines.join('\n') + '\n');
console.log(lines.join('\n'));
console.log(`\n${cols} cols x ${ROWS} rows`);
