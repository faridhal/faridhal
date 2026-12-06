/**
 * Content pulled from faridhal.com:
 * - Featured portfolio: the four "Selected projects" polaroids the home page renders (same order as
 *   listFeaturedProjects in the website repo). Read from the public HTML, so no Supabase key is needed.
 * - Latest notes: the RSS feed.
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

export async function getFeaturedProjects(limit = 4): Promise<Project[]> {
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

export async function getLatestNotes(limit = 3): Promise<Note[]> {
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
