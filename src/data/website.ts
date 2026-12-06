/**
 * Content from faridhal.com: the four featured projects and the latest notes.
 *
 * Primary source is the site's Supabase database, read through PostgREST with the publishable key
 * (SUPABASE_PUBLISHABLE_KEY) and the same filters/order as listFeaturedProjects / listLatestPosts in
 * the website repo. faridhal.com itself sits behind Cloudflare, which answers GitHub's runners with
 * 403, so the home page HTML and RSS feed are only a fallback for local runs without the key.
 * Each loader returns [] on failure so one broken source never blocks the whole build.
 */
import { XMLParser } from 'fast-xml-parser';
import sharp from 'sharp';
import { profile } from '../profile.ts';

export interface Project {
  slug: string;
  url: string;
  title: string;
  meta: string;
  summary: string;
  technologies: string[];
  /** Small JPEG thumbnail as a data URI (SVGs in a README can't load remote images). */
  thumb: string | null;
}

export interface Note {
  title: string;
  url: string;
  date: Date;
  description: string;
}

const UA = { 'user-agent': 'profile-readme-build' };
const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://ozpazvtlcyyxzzgwaxqw.supabase.co').replace(/\/$/, '');
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || '';

function decode(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

async function thumbnail(url: string, width: number, height: number): Promise<string | null> {
  try {
    const res = await fetch(url, { headers: UA });
    if (!res.ok) return null;
    const jpg = await sharp(Buffer.from(await res.arrayBuffer()))
      .resize(width, height, { fit: 'cover', position: 'top' })
      .jpeg({ quality: 72, mozjpeg: true })
      .toBuffer();
    return `data:image/jpeg;base64,${jpg.toString('base64')}`;
  } catch {
    return null;
  }
}

async function projectsFromHtml(limit: number): Promise<Project[]> {
  try {
    const res = await fetch(`${profile.website}/`, { headers: UA });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    const html = await res.text();
    const section = html.match(/<section id="projects"[\s\S]*?<\/section>/)?.[0] ?? '';
    const articles = section.match(/<article class="polaroid[\s\S]*?<\/article>/g) ?? [];

    const projects = await Promise.all(
      articles.slice(0, limit).map(async (a) => {
        const slug = a.match(/href="\/portfolio\/([^"]+)"/)?.[1] ?? '';
        // Prefer the 480w variant from srcset; fall back to src.
        const img = a.match(/(https:\/\/[^\s"]+\/480\.webp) 480w/)?.[1] ?? a.match(/<img[^>]+src="([^"]+)"/)?.[1] ?? null;
        const p = [...a.matchAll(/<p class="([^"]*)"[^>]*>([\s\S]*?)<\/p>/g)];
        return {
          slug,
          url: `${profile.website}/portfolio/${slug}`,
          title: decode(a.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1] ?? slug),
          meta: decode(p.find(([, cls]) => cls!.includes('font-hand'))?.[2] ?? ''),
          summary: decode(p.find(([, cls]) => cls!.includes('line-clamp'))?.[2] ?? ''),
          technologies: [...a.matchAll(/<span aria-hidden="true">#<\/span>([^<]+)<\/span>/g)].map((m) => decode(m[1]!)),
          thumb: img ? await thumbnail(img, 420, 236) : null
        };
      })
    );
    return projects.filter((p) => p.slug);
  } catch (err) {
    console.warn(`Featured projects unavailable: ${(err as Error).message}`);
    return [];
  }
}

async function notesFromRss(limit: number): Promise<Note[]> {
  try {
    const res = await fetch(`${profile.website}/rss.xml`, { headers: UA });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    const feed = new XMLParser().parse(await res.text());
    const items = [feed.rss?.channel?.item ?? []].flat() as Array<{ title: string; link: string; pubDate: string; description?: string }>;
    return items
      .map((i) => ({ title: decode(String(i.title)), url: i.link, date: new Date(i.pubDate), description: decode(String(i.description ?? '')) }))
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .slice(0, limit);
  } catch (err) {
    console.warn(`Latest notes unavailable: ${(err as Error).message}`);
    return [];
  }
}

// ------------------------------------------------------------------ Supabase (primary)

async function rest<T>(path: string): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${SUPABASE_KEY}`, ...UA }
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  return (await res.json()) as T;
}

interface MediaRow {
  path: string;
  bucket: string;
  width: number | null;
  variants: Array<{ w: number; h: number; path: string }> | null;
}

/** Smallest stored variant at least `min` px wide (falls back to the original). */
function mediaUrl(media: MediaRow, min: number): string {
  const variants = [...(Array.isArray(media.variants) ? media.variants : [])].sort((a, b) => a.w - b.w);
  const path = variants.find((v) => v.w >= min)?.path ?? media.path;
  return `${SUPABASE_URL}/storage/v1/object/public/${media.bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

async function projectsFromSupabase(limit: number): Promise<Project[]> {
  const now = encodeURIComponent(new Date().toISOString());
  const rows = await rest<
    Array<{
      slug: string;
      title: string;
      summary: string | null;
      technologies: string[] | null;
      category: string | null;
      year: number | null;
      cover: MediaRow | null;
    }>
  >(
    `projects?select=slug,title,summary,technologies,category,year,cover:media!projects_cover_media_id_fkey(path,bucket,width,variants)` +
      `&status=eq.published&published_at=lte.${now}&order=featured.desc,sort_order.asc,published_at.desc&limit=${limit}`
  );
  return Promise.all(
    rows.map(async (r) => ({
      slug: r.slug,
      url: `${profile.website}/portfolio/${r.slug}`,
      title: r.title,
      meta: [r.category?.replace('-', ' '), r.year].filter(Boolean).join(' · '),
      summary: r.summary ?? '',
      technologies: r.technologies ?? [],
      thumb: r.cover ? await thumbnail(mediaUrl(r.cover, 420), 420, 236) : null
    }))
  );
}

async function notesFromSupabase(limit: number): Promise<Note[]> {
  const now = encodeURIComponent(new Date().toISOString());
  const rows = await rest<Array<{ slug: string; title: string; excerpt: string | null; published_at: string }>>(
    `posts?select=slug,title,excerpt,published_at&status=eq.published&published_at=lte.${now}&order=published_at.desc&limit=${limit}`
  );
  return rows.map((r) => ({
    title: r.title,
    url: `${profile.website}/notes/${r.slug}`,
    date: new Date(r.published_at),
    description: r.excerpt ?? ''
  }));
}

// ------------------------------------------------------------------ public loaders

async function load<T>(label: string, primary: () => Promise<T[]>, fallback: () => Promise<T[]>): Promise<T[]> {
  if (SUPABASE_KEY) {
    try {
      return await primary();
    } catch (err) {
      console.warn(`${label} from Supabase failed, trying faridhal.com: ${(err as Error).message}`);
    }
  } else {
    console.warn(`No SUPABASE_PUBLISHABLE_KEY: reading ${label.toLowerCase()} from faridhal.com (blocked on GitHub runners).`);
  }
  return fallback();
}

export function getFeaturedProjects(limit = 4): Promise<Project[]> {
  return load('Featured projects', () => projectsFromSupabase(limit), () => projectsFromHtml(limit));
}

export function getLatestNotes(limit = 3): Promise<Note[]> {
  return load('Latest notes', () => notesFromSupabase(limit), () => notesFromRss(limit));
}
