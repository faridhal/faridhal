/**
 * The neofetch-style header (after Andrew6rant/Andrew6rant): ASCII self-portrait on the left,
 * dotted key/value lines on the right, on a sheet of the website's notebook paper.
 */
import { readFileSync } from 'node:fs';
import type { GithubData } from '../data/github.ts';
import { ASCII_CELL_W, ASCII_FONT, ASCII_LINE } from '../ascii-grid.ts';
import { profile, uptime } from '../profile.ts';
import { palettes, type Mode } from '../theme.ts';
import { document, esc, fontClasses, paper, ruled, tape } from './svg.ts';

const W = 985;
const H = 572;

const ASCII_X = 24;
const ASCII_Y = 30;

// Info column.
const INFO_X = 484;
const INFO_FONT = 14;
const INFO_LINE = 20;
const INFO_TOP = 40;
/** Characters per info line (JetBrains Mono advance is 0.6em → 8.4px at 14px). */
const INFO_COLS = 57;

type Cls = 'key' | 'value' | 'cc' | 'title' | 'add' | 'del' | null;
type Span = [text: string, cls: Cls];

const len = (spans: Span[]) => spans.reduce((n, [t]) => n + t.length, 0);
const num = (n: number | null | undefined) => (n === null || n === undefined ? 'n/a' : n.toLocaleString('en-US'));

/** "Languages.Programming" → key spans with plain dots between segments. */
function keySpans(key: string): Span[] {
  return key.split('.').flatMap((part, i): Span[] => (i ? [['.', null], [part, 'key']] : [[part, 'key']]));
}

/** ". Key: ........ value" justified to exactly `width` characters. */
function field(key: string, value: Span[], width: number, lead = true): Span[] {
  const head: Span[] = [...(lead ? ([['. ', 'cc']] as Span[]) : []), ...keySpans(key), [':', null]];
  const dots = Math.max(1, width - len(head) - len(value) - 2);
  return [...head, [` ${'.'.repeat(dots)} `, 'cc'], ...value];
}

function rule(label: string): Span[] {
  const head: Span[] = [[label, 'title'], [' -', null]];
  return [...head, ['—'.repeat(Math.max(3, INFO_COLS - len(head) - 2)) + '-—', null]];
}

function infoLines(gh: GithubData): Span[][] {
  const lines: Span[][] = [rule(profile.handle)];
  for (const row of profile.about) {
    if (!row) {
      lines.push([['. ', 'cc']]);
      continue;
    }
    const [k, v] = row;
    lines.push(field(k, [[v.replace('{uptime}', uptime(profile.careerStart)), 'value']], INFO_COLS));
  }
  lines.push([]);
  lines.push(rule('- Contact'));
  for (const [k, v] of profile.contact) lines.push(field(k, [[v, 'value']], INFO_COLS));
  lines.push([]);
  lines.push(rule('- GitHub Stats'));

  const left1 = field('Repos', [[num(gh.repos), 'value'], [' {', null], ['Contributed', 'key'], [': ', null], [num(gh.contributed), 'value'], ['}', null]], 33);
  lines.push([...left1, [' | ', null], ...field('Stars', [[num(gh.stars), 'value']], INFO_COLS - 33 - 3, false)]);
  const left2 = field('Commits', [[num(gh.commits), 'value']], 33);
  lines.push([...left2, [' | ', null], ...field('Followers', [[num(gh.followers), 'value']], INFO_COLS - 33 - 3, false)]);
  if (gh.loc) {
    const total = gh.loc.add - gh.loc.del;
    const tail: Span[] = [[num(total), 'value'], [' ( ', null], [num(gh.loc.add), 'add'], ['++', 'add'], [', ', null], [num(gh.loc.del), 'del'], ['--', 'del'], [' )', null]];
    lines.push(field('Lines of Code', tail, INFO_COLS));
  } else {
    lines.push(field('Lines of Code', [['n/a', 'value']], INFO_COLS));
  }

  for (const l of lines) {
    if (len(l) > INFO_COLS + 4) console.warn(`  header: line overflows (${len(l)} > ${INFO_COLS}): ${l.map(([t]) => t).join('')}`);
  }
  return lines;
}

function renderSpans(spans: Span[]): string {
  return spans.map(([t, c]) => (c ? `<tspan class="${c}">${esc(t)}</tspan>` : esc(t))).join('');
}

export function renderHeader(mode: Mode, gh: GithubData): string {
  const p = palettes[mode];
  const ascii = readFileSync(new URL('../../assets/ascii.txt', import.meta.url), 'utf8').replace(/\n$/, '').split('\n');
  const lines = infoLines(gh);
  const asciiW = Math.max(...ascii.map((l) => l.length)) * ASCII_CELL_W;
  const asciiH = ascii.length * ASCII_LINE;

  // In dark mode the portrait keeps its ink-on-paper polarity on a taped cream sheet, like the website.
  const sheet =
    mode === 'dark'
      ? `<rect x="${ASCII_X - 10}" y="${ASCII_Y - 16}" width="${asciiW + 20}" height="${asciiH + 18}" rx="3" fill="${p.sheet}" filter="url(#shadow)"/>
${tape(p, ASCII_X + 18, ASCII_Y - 12, -38, 80, 20)}
${tape(p, ASCII_X + asciiW - 18, ASCII_Y - 12, 38, 80, 20)}`
      : '';
  const asciiInk = mode === 'dark' ? p.sheetInk : p.ink;

  const asciiText = ascii
    .map((row, i) => `<tspan x="${ASCII_X}" y="${(ASCII_Y + i * ASCII_LINE).toFixed(1)}">${esc(row)}</tspan>`)
    .join('\n');
  const infoText = lines
    .map((spans, i) => `<tspan x="${INFO_X}" y="${INFO_TOP + i * INFO_LINE}">${renderSpans(spans)}</tspan>`)
    .join('\n');

  const body = `${paper(p, mode, 1, 1, W - 2, H - 2, { radius: 15 })}
${ruled(p, mode, INFO_X - 18, W - INFO_X - 2, INFO_TOP + 6, INFO_TOP + 6 + (lines.length - 1) * INFO_LINE, { gap: INFO_LINE, margin: INFO_X - 10 })}
${sheet}
<text class="mono" font-size="${ASCII_FONT}" fill="${asciiInk}">
${asciiText}
</text>
<text class="mono" font-size="${INFO_FONT}" fill="${p.ink}">
${infoText}
</text>`;

  return document({
    width: W,
    height: H,
    title: `${profile.handle}: Software Engineer (Web & Mobile)`,
    fonts: ['mono', 'monoBold'],
    css: `${fontClasses()}
.key { fill: ${p.brand}; }
.value { fill: ${p.ink}; }
.cc { fill: ${p.pencil}; }
.title { fill: ${p.ink}; font-weight: 700; }
.add { fill: ${p.green}; }
.del { fill: ${p.margin}; }`,
    body
  });
}
