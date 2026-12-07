/**
 * Cards for the sections under the header, styled after the website's components:
 * SectionHeading (eyebrow + title), ProjectCard (polaroid), index cards, highlighter bars.
 * Each card is its own SVG so the README can wrap it in a link.
 */
import type { Language, Repo } from '../data/github.ts';
import type { Note, Project } from '../data/website.ts';
import { createRequire } from 'node:module';
import type { socials } from '../profile.ts';
import { palettes, type Mode } from '../theme.ts';
import { document, esc, fontClasses, marker, paper, ruled, stamp, tape, truncate, wrap } from './svg.ts';

/** Content width the README is designed for; cards in a 2-up row are (WIDTH - GAP) / 2. */
export const WIDTH = 860;
export const HALF = 420;

const css = fontClasses();

// ------------------------------------------------------------------ section heading

export function renderSectionTitle(mode: Mode, eyebrow: string, title: string, description?: string): string {
  const p = palettes[mode];
  const h = description ? 112 : 84;
  const titleW = title.length * 34 * 0.42;
  return document({
    width: WIDTH,
    height: h,
    title,
    fonts: ['hand', 'display', 'serif'],
    css,
    body: `<text x="4" y="26" class="hand" font-size="19" fill="${p.brand}">${esc(eyebrow)}</text>
<text x="${WIDTH - 4}" y="62" text-anchor="end" class="hand" font-size="15" fill="${p.pencil}">click to fold / unfold</text>
<text x="4" y="66" class="display" font-size="40" fill="${p.ink}">${esc(title)}</text>
<path d="M4 76 C ${titleW * 0.25} 73, ${titleW * 0.5} 79, ${titleW * 0.75} 76 S ${titleW} 74, ${titleW + 16} 76" fill="none" stroke="${p.pencil}" stroke-width="1.6" stroke-linecap="round"/>
${description ? `<text x="4" y="102" class="serif" font-size="15" fill="${p.inkSoft}">${esc(description)}</text>` : ''}`
  });
}

// ------------------------------------------------------------------ portfolio polaroid

export function renderProjectCard(mode: Mode, project: Project, index: number): string {
  const p = palettes[mode];
  const W = HALF;
  const H = 410;
  const rotate = ((index % 3) - 1) * 0.7;
  const pad = 14;
  const photoW = W - 2 * 20 - 2 * pad;
  const photoH = Math.round((photoW * 9) / 16);
  const x0 = 20;
  const y0 = 16;
  const cardH = H - 2 * y0;
  const textX = x0 + pad;
  const summary = wrap(project.summary, 'serif', 13.5, photoW, 3);

  let chipX = textX;
  const chips = project.technologies
    .slice(0, 4)
    .map((t) => {
      const w = (t.length + 1) * 12 * 0.62 + 18;
      if (chipX + w > textX + photoW) return '';
      const out = `<rect x="${chipX}" y="${y0 + cardH - 40}" width="${w}" height="22" rx="11" fill="${p.paper}" stroke="${p.border}"/><text x="${chipX + 9}" y="${y0 + cardH - 25}" class="hand" font-size="12" fill="${p.inkSoft}">#${esc(t)}</text>`;
      chipX += w + 6;
      return out;
    })
    .join('');

  const photo = project.thumb
    ? `<clipPath id="ph"><rect x="${textX}" y="${y0 + pad}" width="${photoW}" height="${photoH}" rx="2"/></clipPath><image href="${project.thumb}" x="${textX}" y="${y0 + pad}" width="${photoW}" height="${photoH}" preserveAspectRatio="xMidYMin slice" clip-path="url(#ph)"/>`
    : `<rect x="${textX}" y="${y0 + pad}" width="${photoW}" height="${photoH}" fill="${p.paperShade}"/><text x="${W / 2}" y="${y0 + pad + photoH / 2}" text-anchor="middle" class="hand" font-size="18" fill="${p.pencil}">no photo yet</text>`;

  let y = y0 + pad + photoH + 26;
  const meta = `<text x="${textX}" y="${y}" class="hand" font-size="13" fill="${p.inkSoft}">${esc(project.meta)}</text>`;
  y += 28;
  const title = `<text x="${textX}" y="${y}" class="display" font-size="25" fill="${p.ink}">${esc(truncate(project.title, 'display', 25, photoW))}</text>`;
  y += 22;
  const sum = summary.map((l, i) => `<tspan x="${textX}" y="${y + i * 19}">${esc(l)}</tspan>`).join('');

  return document({
    width: W,
    height: H,
    title: project.title,
    fonts: ['hand', 'display', 'serif'],
    css,
    body: `<g transform="rotate(${rotate} ${W / 2} ${H / 2})">
${paper(p, mode, x0, y0, W - 2 * x0, cardH, { radius: 3 })}
${photo}
${meta}
${title}
<text class="serif" font-size="13.5" fill="${p.inkSoft}">${sum}</text>
${chips}
</g>`
  });
}

// ------------------------------------------------------------------ repo index card

export function renderRepoCard(mode: Mode, repo: Repo, index: number): string {
  const p = palettes[mode];
  const W = HALF;
  const H = 224;
  const x0 = 10;
  const y0 = 16;
  const cw = W - 2 * x0;
  const ch = H - y0 - 8;
  const margin = x0 + 40;
  const textX = margin + 14;
  const textW = x0 + cw - textX - 16;
  const desc = wrap(repo.description ?? 'No description yet.', 'serif', 14, textW, 2);

  const lang = repo.language
    ? `<circle cx="${textX + 6}" cy="${y0 + ch - 22}" r="6" fill="${repo.language.color}" stroke="${p.ink}" stroke-opacity="0.25"/><text x="${textX + 18}" y="${y0 + ch - 17}" class="mono" font-size="13" fill="${p.inkSoft}">${esc(repo.language.name)}</text>`
    : '';
  const statsX = x0 + cw - 16;
  const stats = `<text x="${statsX}" y="${y0 + ch - 17}" text-anchor="end" class="mono" font-size="13" fill="${p.inkSoft}">★ ${repo.stars.toLocaleString('en-US')}  ·  ${repo.forks.toLocaleString('en-US')} fork${repo.forks === 1 ? '' : 's'}</text>`;

  return document({
    width: W,
    height: H,
    title: repo.name,
    fonts: ['hand', 'display', 'serif', 'mono'],
    css,
    body: `${paper(p, mode, x0, y0, cw, ch, { radius: 4 })}
${ruled(p, mode, x0 + 1, cw - 2, y0 + 64, y0 + ch - 10, { gap: 32, margin })}
${tape(p, W / 2, y0 + 2, -2, 92, 22)}
<text x="${x0 + 20}" y="${y0 + 52}" class="display" font-size="22" fill="${p.margin}" text-anchor="middle">${index + 1}</text>
<text x="${textX}" y="${y0 + 30}" class="hand" font-size="13" fill="${p.brand}">repo #${index + 1}</text>
<text x="${textX}" y="${y0 + 58}" class="display" font-size="27" fill="${p.ink}">${esc(truncate(repo.name, 'display', 27, textW))}</text>
<text class="serif" font-size="14" fill="${p.inkSoft}">${desc.map((l, i) => `<tspan x="${textX}" y="${y0 + 90 + i * 32}">${esc(l)}</tspan>`).join('')}</text>
${lang}
${stats}`
  });
}

// ------------------------------------------------------------------ top languages

export function renderLanguages(mode: Mode, langs: Language[]): string {
  const p = palettes[mode];
  const W = WIDTH;
  const rowH = 32;
  const cols = 2;
  const rows = Math.ceil(langs.length / cols);
  const top = 96;
  const H = top + rows * rowH + 30;
  const x0 = 2;
  const cw = W - 4;
  const total = langs.reduce((s, l) => s + l.bytes, 0) || 1;
  const pct = (l: Language) => (l.bytes / total) * 100;

  // Stacked bar like GitHub's language bar, drawn as a highlighter swipe.
  const barX = 40;
  const barW = cw - 80;
  let bx = barX;
  const bar = langs
    .map((l) => {
      const w = (pct(l) / 100) * barW;
      const r = `<rect x="${bx.toFixed(1)}" y="58" width="${Math.max(0, w - 2).toFixed(1)}" height="12" rx="2" fill="${l.color}"/>`;
      bx += w;
      return r;
    })
    .join('');

  const colW = barW / cols;
  const items = langs
    .map((l, i) => {
      const cx = barX + (i % cols) * colW;
      const cy = top + Math.floor(i / cols) * rowH + 22;
      const share = pct(l);
      const label = `${share.toFixed(1)}%`;
      const nameW = 150;
      const hlMax = colW - nameW - 90;
      return `<circle cx="${cx + 6}" cy="${cy - 6}" r="6" fill="${l.color}" stroke="${p.ink}" stroke-opacity="0.25"/>
<text x="${cx + 20}" y="${cy}" class="display" font-size="21" fill="${p.ink}">${esc(l.name)}</text>
${marker(p, mode, cx + nameW, cy - 15, Math.max(6, (share / pct(langs[0]!)) * hlMax), 18)}
<text x="${cx + colW - 30}" y="${cy}" text-anchor="end" class="mono" font-size="13" fill="${p.inkSoft}">${label}</text>`;
    })
    .join('\n');

  return document({
    width: W,
    height: H,
    title: `Top languages: ${langs.map((l) => l.name).join(', ')}`,
    fonts: ['hand', 'display', 'mono'],
    css,
    body: `${paper(p, mode, x0, 2, cw, H - 4, { radius: 6 })}
${ruled(p, mode, x0 + 1, cw - 2, top + 26, H - 20, { gap: rowH })}
<text x="${barX}" y="40" class="hand" font-size="14" fill="${p.inkSoft}">by bytes, across public repos (forks excluded)</text>
${stamp(p, cw - 90, 36, 'public only', -6, 12)}
${bar}
${items}`
  });
}

// ------------------------------------------------------------------ latest notes

export function renderNoteRow(mode: Mode, note: Note, index: number): string {
  const p = palettes[mode];
  const W = WIDTH;
  const H = 104;
  const x0 = 2;
  const cw = W - 4;
  const margin = 132;
  const textX = margin + 18;
  const textW = cw - textX - 20;
  const date = note.date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });

  return document({
    width: W,
    height: H,
    title: note.title,
    fonts: ['hand', 'display', 'serif'],
    css,
    body: `${paper(p, mode, x0, 4, cw, H - 10, { radius: 5 })}
${ruled(p, mode, x0 + 1, cw - 2, 46, H - 12, { gap: 30, margin })}
<text x="${margin - 14}" y="40" text-anchor="end" class="hand" font-size="14" fill="${p.inkSoft}">${esc(date)}</text>
<text x="${margin - 14}" y="70" text-anchor="end" class="display" font-size="22" fill="${p.margin}">№${index + 1}</text>
<text x="${textX}" y="40" class="display" font-size="24" fill="${p.ink}">${esc(truncate(note.title, 'display', 24, textW))}</text>
<text x="${textX}" y="70" class="serif" font-size="14" fill="${p.inkSoft}">${esc(truncate(note.description, 'serif', 14, textW))}</text>`
  });
}

// ------------------------------------------------------------------ empty slot

/** Stand-in when a source returns fewer items than the README has slots for. */
export function renderEmptySlot(mode: Mode, width: number, height: number, label: string): string {
  const p = palettes[mode];
  return document({
    width,
    height,
    title: label,
    fonts: ['hand'],
    css,
    body: `<rect x="12" y="16" width="${width - 24}" height="${height - 32}" rx="6" fill="none" stroke="${p.border}" stroke-width="1.5" stroke-dasharray="6 6"/>
<text x="${width / 2}" y="${height / 2 + 6}" text-anchor="middle" class="hand" font-size="18" fill="${p.pencil}">${esc(label)}</text>`
  });
}

// ------------------------------------------------------------------ socials

const require = createRequire(import.meta.url);
const ICON_SETS: Record<string, { icons: Record<string, { body: string }> }> = {
  'simple-icons': require('@iconify-json/simple-icons/icons.json'),
  lucide: require('@iconify-json/lucide/icons.json')
};

/** Iconify icon body (24x24 grid, painted with currentColor). */
function icon(name: string): string {
  const [set, id] = name.split(':') as [string, string];
  const body = ICON_SETS[set]?.icons[id]?.body;
  if (!body) throw new Error(`Unknown icon ${name}`);
  return body;
}

export const SOCIAL_W = 276;
export const SOCIAL_H = 92;

/** A small taped sticker per link, so each one can be clicked in the README. */
export function renderSocial(mode: Mode, s: (typeof socials)[number], index: number): string {
  const p = palettes[mode];
  const W = SOCIAL_W;
  const H = SOCIAL_H;
  const rotate = ((index % 3) - 1) * 0.8;
  const colour = s.color === 'ink' ? p.ink : s.color;
  return document({
    width: W,
    height: H,
    title: `${s.label}: ${s.handle}`,
    fonts: ['hand', 'display'],
    css,
    body: `<g transform="rotate(${rotate} ${W / 2} ${H / 2})">
${paper(p, mode, 8, 14, W - 16, H - 24, { radius: 5 })}
${tape(p, W / 2, 16, index % 2 ? 3 : -3, 64, 16)}
<circle cx="44" cy="${H / 2 + 3}" r="21" fill="${colour}" fill-opacity="${mode === 'dark' ? 0.2 : 0.12}"/>
<g transform="translate(32 ${H / 2 - 9})" color="${colour}">${icon(s.icon)}</g>
<text x="78" y="${H / 2 - 1}" class="display" font-size="23" fill="${p.ink}">${esc(s.label)}</text>
<text x="78" y="${H / 2 + 20}" class="hand" font-size="13" fill="${p.inkSoft}">${esc(truncate(s.handle, 'hand', 13, W - 100))}</text>
</g>`
  });
}
