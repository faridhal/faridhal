/**
 * GitHub data for the header stats, Top repos and Top languages.
 *
 * With ACCESS_TOKEN everything comes from GraphQL, including private-repo commits and lines of code,
 * like the Andrew6rant reference. Create it at github.com/settings/personal-access-tokens/new:
 *   Resource owner: faridhal · Repository access: All repositories
 *   Repository permissions: Contents → Read-only (Metadata → Read-only is added automatically)
 * and store it as the repo secret ACCESS_TOKEN (CI) or in .env (local, `npm run build:local`).
 * Without it (e.g. a quick local run) the public REST API is used and commits / LOC / contributed
 * are reported as unavailable.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { USER } from '../profile.ts';

export interface Repo {
  name: string;
  url: string;
  description: string | null;
  stars: number;
  forks: number;
  pushedAt: string;
  language: { name: string; color: string } | null;
}

export interface Language {
  name: string;
  color: string;
  bytes: number;
}

export interface GithubData {
  repos: number;
  contributed: number | null;
  stars: number;
  followers: number;
  commits: number | null;
  loc: { add: number; del: number } | null;
  topRepos: Repo[];
  languages: Language[];
}

const TOKEN = process.env.ACCESS_TOKEN || process.env.GITHUB_TOKEN || '';
const LOC_CACHE = new URL('../../cache/loc.json', import.meta.url);

/** Colours for the REST fallback (GraphQL returns linguist colours itself). */
const FALLBACK_COLORS: Record<string, string> = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Kotlin: '#A97BFF',
  Java: '#b07219',
  Go: '#00ADD8',
  Python: '#3572A5',
  Dart: '#00B4AB',
  Swift: '#F05138',
  PHP: '#4F5D95',
  HTML: '#e34c26',
  CSS: '#663399',
  SCSS: '#c6538c',
  Vue: '#41b883',
  Svelte: '#ff3e00',
  Astro: '#ff5a03',
  Shell: '#89e051',
  Rust: '#dea584'
};

async function graphql<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${TOKEN}`, 'content-type': 'application/json', 'user-agent': 'profile-readme-build' },
    body: JSON.stringify({ query, variables })
  });
  const body = (await res.json()) as { data?: T; errors?: Array<{ message: string }> };
  if (!res.ok || body.errors?.length || !body.data) {
    throw new Error(`GitHub GraphQL ${res.status}: ${body.errors?.map((e) => e.message).join('; ') ?? res.statusText}`);
  }
  return body.data;
}

async function rest<T>(path: string): Promise<T> {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: { accept: 'application/vnd.github+json', 'user-agent': 'profile-readme-build' }
  });
  if (!res.ok) throw new Error(`GitHub REST ${path}: ${res.status} ${res.statusText}`);
  return (await res.json()) as T;
}

/** Top `n` languages, dropping anything under 1% (stray build scripts and the like). */
function topLanguages(map: Map<string, Language>, n = 6): Language[] {
  const all = [...map.values()];
  const total = all.reduce((s, l) => s + l.bytes, 0) || 1;
  return all
    .filter((l) => l.bytes / total >= 0.01)
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, n);
}

/** Most-starred first, then most recently pushed. The profile repo itself (login/login) is skipped. */
function pickTopRepos(repos: Repo[], n = 4): Repo[] {
  return [...repos].filter((r) => r.name.toLowerCase() !== USER.toLowerCase()).sort((a, b) => b.stars - a.stars || b.pushedAt.localeCompare(a.pushedAt)).slice(0, n);
}

// ---------------------------------------------------------------- GraphQL (token)

interface RepoNode {
  name: string;
  url: string;
  description: string | null;
  stargazerCount: number;
  forkCount: number;
  pushedAt: string;
  isFork: boolean;
  isPrivate: boolean;
  primaryLanguage: { name: string; color: string | null } | null;
  languages: { edges: Array<{ size: number; node: { name: string; color: string | null } }> };
}

async function ownedRepos(login: string): Promise<{ total: number; nodes: RepoNode[] }> {
  const nodes: RepoNode[] = [];
  let cursor: string | null = null;
  let total = 0;
  do {
    const data: {
      user: { repositories: { totalCount: number; pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: RepoNode[] } };
    } = await graphql(
      `query($login: String!, $cursor: String) {
        user(login: $login) {
          repositories(ownerAffiliations: OWNER, first: 100, after: $cursor) {
            totalCount
            pageInfo { hasNextPage endCursor }
            nodes {
              name url description stargazerCount forkCount pushedAt isFork isPrivate
              primaryLanguage { name color }
              languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } }
            }
          }
        }
      }`,
      { login, cursor }
    );
    const page = data.user.repositories;
    total = page.totalCount;
    nodes.push(...page.nodes);
    cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (cursor);
  return { total, nodes };
}

async function totalCommits(login: string, createdAt: string): Promise<number> {
  const first = new Date(createdAt).getUTCFullYear();
  const now = new Date();
  const fields: string[] = [];
  for (let y = first; y <= now.getUTCFullYear(); y++) {
    const to = y === now.getUTCFullYear() ? now.toISOString() : `${y}-12-31T23:59:59Z`;
    fields.push(
      `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${to}") { totalCommitContributions restrictedContributionsCount }`
    );
  }
  const data = await graphql<{ user: Record<string, { totalCommitContributions: number; restrictedContributionsCount: number }> }>(
    `query($login: String!) { user(login: $login) { ${fields.join('\n')} } }`,
    { login }
  );
  return Object.values(data.user).reduce((s, y) => s + y.totalCommitContributions + y.restrictedContributionsCount, 0);
}

interface LocCacheEntry {
  oid: string;
  add: number;
  del: number;
}

/**
 * Lines of code the user authored on the default branch of every repo they own, collaborate on or
 * can see through an org. Each repo is only re-counted when its HEAD moved (cache/loc.json).
 */
async function linesOfCode(login: string, userId: string): Promise<{ add: number; del: number; affiliated: number }> {
  const cache: Record<string, LocCacheEntry> = existsSync(LOC_CACHE) ? JSON.parse(readFileSync(LOC_CACHE, 'utf8')) : {};
  const next: Record<string, LocCacheEntry> = {};
  let add = 0;
  let del = 0;
  let affiliated = 0;
  let cursor: string | null = null;

  do {
    const data: {
      user: {
        repositories: {
          totalCount: number;
          pageInfo: { hasNextPage: boolean; endCursor: string };
          nodes: Array<{ nameWithOwner: string; defaultBranchRef: { target: { oid: string } } | null }>;
        };
      };
    } = await graphql(
      `query($login: String!, $cursor: String) {
        user(login: $login) {
          repositories(ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER], first: 60, after: $cursor) {
            totalCount
            pageInfo { hasNextPage endCursor }
            nodes { nameWithOwner defaultBranchRef { target { oid } } }
          }
        }
      }`,
      { login, cursor }
    );
    const page = data.user.repositories;
    affiliated = page.totalCount;

    for (const repo of page.nodes) {
      const oid = repo.defaultBranchRef?.target.oid;
      if (!oid) continue; // empty repo
      const hit = cache[repo.nameWithOwner];
      if (hit && hit.oid === oid) {
        next[repo.nameWithOwner] = hit;
      } else {
        try {
          next[repo.nameWithOwner] = { oid, ...(await repoLoc(repo.nameWithOwner, userId)) };
        } catch (err) {
          console.warn(`  LOC skipped for ${repo.nameWithOwner}: ${(err as Error).message}`);
          if (hit) next[repo.nameWithOwner] = hit;
          continue;
        }
      }
      add += next[repo.nameWithOwner]!.add;
      del += next[repo.nameWithOwner]!.del;
    }
    cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (cursor);

  // cache/ isn't in git until the first run commits loc.json.
  mkdirSync(new URL('.', LOC_CACHE), { recursive: true });
  const sorted = Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(LOC_CACHE, JSON.stringify(sorted, null, 2) + '\n');
  return { add, del, affiliated };
}

async function repoLoc(nameWithOwner: string, userId: string): Promise<{ add: number; del: number }> {
  const [owner, name] = nameWithOwner.split('/');
  let add = 0;
  let del = 0;
  let cursor: string | null = null;
  do {
    const data: {
      repository: {
        defaultBranchRef: {
          target: {
            history: { pageInfo: { hasNextPage: boolean; endCursor: string }; nodes: Array<{ additions: number; deletions: number }> };
          };
        };
      };
    } = await graphql(
      `query($owner: String!, $name: String!, $id: ID!, $cursor: String) {
        repository(owner: $owner, name: $name) {
          defaultBranchRef { target { ... on Commit {
            history(first: 100, after: $cursor, author: { id: $id }) {
              pageInfo { hasNextPage endCursor }
              nodes { additions deletions }
            }
          } } }
        }
      }`,
      { owner, name, id: userId, cursor }
    );
    const history = data.repository.defaultBranchRef.target.history;
    for (const c of history.nodes) {
      add += c.additions;
      del += c.deletions;
    }
    cursor = history.pageInfo.hasNextPage ? history.pageInfo.endCursor : null;
  } while (cursor);
  return { add, del };
}

async function fromGraphql(login: string): Promise<GithubData> {
  const { user } = await graphql<{ user: { id: string; createdAt: string; followers: { totalCount: number } } }>(
    `query($login: String!) { user(login: $login) { id createdAt followers { totalCount } } }`,
    { login }
  );
  const owned = await ownedRepos(login);
  const publicSources = owned.nodes.filter((r) => !r.isFork && !r.isPrivate);

  const languages = new Map<string, Language>();
  for (const repo of publicSources) {
    for (const { size, node } of repo.languages.edges) {
      const lang = languages.get(node.name) ?? { name: node.name, color: node.color ?? FALLBACK_COLORS[node.name] ?? '#999999', bytes: 0 };
      lang.bytes += size;
      languages.set(node.name, lang);
    }
  }

  const [commits, loc] = await Promise.all([totalCommits(login, user.createdAt), linesOfCode(login, user.id)]);

  return {
    repos: owned.total,
    contributed: loc.affiliated,
    stars: owned.nodes.reduce((s, r) => s + r.stargazerCount, 0),
    followers: user.followers.totalCount,
    commits,
    loc: { add: loc.add, del: loc.del },
    topRepos: pickTopRepos(
      publicSources.map((r) => ({
        name: r.name,
        url: r.url,
        description: r.description,
        stars: r.stargazerCount,
        forks: r.forkCount,
        pushedAt: r.pushedAt,
        language: r.primaryLanguage
          ? { name: r.primaryLanguage.name, color: r.primaryLanguage.color ?? FALLBACK_COLORS[r.primaryLanguage.name] ?? '#999999' }
          : null
      }))
    ),
    languages: topLanguages(languages)
  };
}

// ---------------------------------------------------------------- REST (no token)

async function fromRest(login: string): Promise<GithubData> {
  const user = await rest<{ public_repos: number; followers: number }>(`/users/${login}`);
  const repos = await rest<
    Array<{
      name: string;
      html_url: string;
      description: string | null;
      stargazers_count: number;
      forks_count: number;
      pushed_at: string;
      fork: boolean;
      language: string | null;
      languages_url: string;
    }>
  >(`/users/${login}/repos?type=owner&per_page=100`);
  const sources = repos.filter((r) => !r.fork);

  const languages = new Map<string, Language>();
  for (const repo of sources) {
    const langs = await rest<Record<string, number>>(repo.languages_url.replace('https://api.github.com', ''));
    for (const [name, bytes] of Object.entries(langs)) {
      const lang = languages.get(name) ?? { name, color: FALLBACK_COLORS[name] ?? '#999999', bytes: 0 };
      lang.bytes += bytes;
      languages.set(name, lang);
    }
  }

  return {
    repos: user.public_repos,
    contributed: null,
    stars: repos.reduce((s, r) => s + r.stargazers_count, 0),
    followers: user.followers,
    commits: null,
    loc: null,
    topRepos: pickTopRepos(
      sources.map((r) => ({
        name: r.name,
        url: r.html_url,
        description: r.description,
        stars: r.stargazers_count,
        forks: r.forks_count,
        pushedAt: r.pushed_at,
        language: r.language ? { name: r.language, color: FALLBACK_COLORS[r.language] ?? '#999999' } : null
      }))
    ),
    languages: topLanguages(languages)
  };
}

export async function getGithubData(login: string): Promise<GithubData> {
  if (TOKEN) return fromGraphql(login);
  console.warn('No ACCESS_TOKEN: using the public REST API (commits, contributed and LOC unavailable).');
  return fromRest(login);
}
