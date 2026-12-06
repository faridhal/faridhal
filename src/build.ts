/**
 * Builds every image the README shows into dist/ (light + dark of each), README.md and dist/preview.html.
 * The README points at fixed file names, so each slot is always written (empty-slot card if needed).
 *
 *   ACCESS_TOKEN  fine-grained PAT (read-only) for full stats; falls back to GITHUB_TOKEN / public REST.
 *                 CI: repo secret ACCESS_TOKEN. Local: put it in .env and run `npm run build:local`.
 *   USER_NAME     GitHub login, default "faridhal"
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { getGithubData } from './data/github.ts';
import { getFeaturedProjects, getLatestNotes } from './data/website.ts';
import { USER, socials } from './profile.ts';
import {
  HALF,
  WIDTH,
  renderEmptySlot,
  renderLanguages,
  renderNoteRow,
  renderProjectCard,
  renderRepoCard,
  renderSectionTitle,
  renderSocial
} from './render/cards.ts';
import { renderHeader } from './render/header.ts';
import { renderReadme, type Slot } from './readme.ts';
import type { Mode } from './theme.ts';

const OUT = new URL('../dist/', import.meta.url);
const MODES: Mode[] = ['light', 'dark'];

export const SLOTS = { projects: 4, repos: 4, notes: 3 };

const t0 = Date.now();
const [gh, projects, notes] = await Promise.all([getGithubData(USER), getFeaturedProjects(SLOTS.projects), getLatestNotes(SLOTS.notes)]);
console.log(`Fetched in ${Date.now() - t0}ms: ${gh.topRepos.length} repos, ${gh.languages.length} languages, ${projects.length} projects, ${notes.length} notes`);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const files: Array<[name: string, render: (m: Mode) => string]> = [
  ['header', (m) => renderHeader(m, gh)],
  ['title-portfolio', (m) => renderSectionTitle(m, 'case studies', 'Selected projects.', 'Practical work, mostly for food & beverage businesses.')],
  ['title-repos', (m) => renderSectionTitle(m, 'open source', 'Top repositories.')],
  ['title-languages', (m) => renderSectionTitle(m, 'what I write in', 'Top languages.')],
  ['title-notes', (m) => renderSectionTitle(m, 'from the notebook', 'Latest notes.')],
  ['title-socials', (m) => renderSectionTitle(m, 'say hi', 'Find me elsewhere.')],
  ['languages', (m) => renderLanguages(m, gh.languages)]
];
for (let i = 0; i < SLOTS.projects; i++) {
  const project = projects[i];
  files.push([`project-${i + 1}`, (m) => (project ? renderProjectCard(m, project, i) : renderEmptySlot(m, HALF, 410, 'more projects soon'))]);
}
for (let i = 0; i < SLOTS.repos; i++) {
  const repo = gh.topRepos[i];
  files.push([`repo-${i + 1}`, (m) => (repo ? renderRepoCard(m, repo, i) : renderEmptySlot(m, HALF, 224, 'room for one more repo'))]);
}
for (let i = 0; i < SLOTS.notes; i++) {
  const note = notes[i];
  files.push([`note-${i + 1}`, (m) => (note ? renderNoteRow(m, note, i) : renderEmptySlot(m, WIDTH, 104, 'more notes soon'))]);
}

socials.forEach((s, i) => files.push([`social-${i + 1}`, (m) => renderSocial(m, s, i)]));

for (const [name, render] of files) {
  for (const mode of MODES) {
    const svg = render(mode);
    writeFileSync(new URL(`${name}-${mode}.svg`, OUT), svg);
    if (svg.length > 200_000) console.warn(`  ${name}-${mode}.svg is ${(svg.length / 1024).toFixed(0)} KB`);
  }
}

const slots = <T>(prefix: string, n: number, items: T[], toSlot: (item: T) => Omit<Slot, 'name'>, empty: string): Slot[] =>
  Array.from({ length: n }, (_, i) => ({ name: `${prefix}-${i + 1}`, ...(items[i] ? toSlot(items[i]!) : { alt: empty }) }));
const readme = {
  projects: slots('project', SLOTS.projects, projects, (p) => ({ alt: p.title, href: p.url }), 'More projects soon'),
  repos: slots('repo', SLOTS.repos, gh.topRepos, (r) => ({ alt: r.name, href: r.url }), 'Room for one more repo'),
  notes: slots('note', SLOTS.notes, notes, (n) => ({ alt: n.title, href: n.url }), 'More notes soon'),
  socials: socials.map((s, i) => ({ name: `social-${i + 1}`, alt: `${s.label}: ${s.handle}`, href: s.href })),
  languages: `Top languages: ${gh.languages.map((l) => l.name).join(', ')}`
};
writeFileSync(new URL('../README.md', import.meta.url), renderReadme(readme));

const links: Record<string, string> = { header: 'https://faridhal.com' };
for (const slot of [...readme.projects, ...readme.repos, ...readme.notes, ...readme.socials]) if (slot.href) links[slot.name] = slot.href;
writeFileSync(new URL('preview.html', OUT), preview(links));
console.log(`Wrote ${files.length * MODES.length} SVGs to dist/ and README.md in ${Date.now() - t0}ms`);

/** Local stand-in for the README in both colour schemes, at GitHub's content width. */
function preview(links: Record<string, string>): string {
  const img = (mode: Mode, name: string, width = '100%') =>
    `<a href="${links[name] ?? '#'}"><img src="${name}-${mode}.svg" width="${width}"></a>`;
  const col = (mode: Mode) => `
<div class="page ${mode}">
  ${img(mode, 'header')}
  ${img(mode, 'title-portfolio')}
  <div>${img(mode, 'project-1', '49%')} ${img(mode, 'project-2', '49%')}</div>
  <div>${img(mode, 'project-3', '49%')} ${img(mode, 'project-4', '49%')}</div>
  ${img(mode, 'title-repos')}
  <div>${img(mode, 'repo-1', '49%')} ${img(mode, 'repo-2', '49%')}</div>
  <div>${img(mode, 'repo-3', '49%')} ${img(mode, 'repo-4', '49%')}</div>
  ${img(mode, 'title-languages')}
  ${img(mode, 'languages')}
  ${img(mode, 'title-notes')}
  ${img(mode, 'note-1')} ${img(mode, 'note-2')} ${img(mode, 'note-3')}
  ${img(mode, 'title-socials')}
  <div>${[1, 2, 3].map((i) => img(mode, `social-${i}`, '32%')).join(' ')}</div>
  <div>${[4, 5, 6].map((i) => img(mode, `social-${i}`, '32%')).join(' ')}</div>
</div>`;
  return `<!doctype html><meta charset="utf-8"><title>README preview</title>
<style>
body { margin: 0; display: flex; gap: 24px; padding: 24px; background: #888; font-family: system-ui; }
.page { width: 830px; padding: 24px; border-radius: 6px; }
.page img { display: inline-block; vertical-align: top; }
.light { background: #ffffff; }
.dark { background: #0d1117; }
</style>
${col('light')}
${col('dark')}`;
}
