/**
 * Static content of the header card, taken from the CV (Oct 2026) and faridhal.com.
 * Edit freely: the build re-renders everything from here. Keep each `key: value` line short enough to
 * fit the info column (see INFO_COLS in src/render/header.ts; the build warns when a line overflows).
 */
export const USER = process.env.USER_NAME || 'faridhal';

export const profile = {
  handle: 'faridhal@ardani',
  /** "Uptime" counts from the first job in the CV (Front-End Developer, PT. Yapindo Jaya Abadi). */
  careerStart: new Date('2018-05-01T00:00:00Z'),
  website: 'https://faridhal.com',

  /** Lines between the title and the Contact block. `null` is an empty spacer line. */
  about: [
    ['OS', 'Web, Android, POS & Kiosk'],
    ['Uptime', '{uptime}'],
    ['Host', "Dunkin' Indonesia, YourCommsGroup"],
    ['Kernel', 'Software Engineer (Web & Mobile)'],
    ['IDE', 'JetBrains, Android Studio, VS Code'],
    null,
    ['Languages.Programming', 'TypeScript, Kotlin, Go'],
    ['Languages.Computer', 'HTML, CSS, SQL, YAML'],
    ['Languages.Real', 'Indonesian, English'],
    null,
    ['Stack.Web', 'React, Next.js, Tailwind CSS'],
    ['Stack.Mobile', 'Kotlin, Jetpack Compose'],
    ['Focus', 'POS, Kiosks, Live Dashboards'],
    ['Hobbies', 'Story-rich games, Streaming']
  ] as Array<[string, string] | null>,

  contact: [
    ['Email', 'mail@faridhal.com'],
    ['Website', 'faridhal.com'],
    ['LinkedIn', 'faridhalardani'],
    ['Twitch / X', 'koishisuijin']
  ] as Array<[string, string]>
};

/**
 * Socials section under the notes (same links as the website's socials.ts). `icon` is an Iconify
 * name from @iconify-json/simple-icons or @iconify-json/lucide.
 */
export const socials: Array<{ label: string; handle: string; href: string; icon: string; color: string }> = [
  { label: 'Website', handle: 'faridhal.com', href: 'https://faridhal.com', icon: 'lucide:globe', color: '#9868c5' },
  { label: 'LinkedIn', handle: 'faridhalardani', href: 'https://www.linkedin.com/in/faridhalardani/', icon: 'simple-icons:linkedin', color: '#0a66c2' },
  { label: 'Instagram', handle: '@faridhalardani', href: 'https://www.instagram.com/faridhalardani/', icon: 'simple-icons:instagram', color: '#e4405f' },
  { label: 'X', handle: '@koishisuijin', href: 'https://x.com/koishisuijin', icon: 'simple-icons:x', color: 'ink' },
  { label: 'Twitch', handle: 'koishisuijin', href: 'https://www.twitch.tv/koishisuijin', icon: 'simple-icons:twitch', color: '#9146ff' },
  { label: 'Email', handle: 'mail@faridhal.com', href: 'mailto:mail@faridhal.com', icon: 'lucide:mail', color: '#cc2827' }
];

export function uptime(from: Date, now = new Date()): string {
  let years = now.getUTCFullYear() - from.getUTCFullYear();
  let months = now.getUTCMonth() - from.getUTCMonth();
  let days = now.getUTCDate() - from.getUTCDate();
  if (days < 0) {
    months -= 1;
    days += new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0)).getUTCDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  const p = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  return `${p(years, 'year')}, ${p(months, 'month')}, ${p(days, 'day')}`;
}
