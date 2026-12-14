// Dynamic XML sitemap: home, create, every category, every #tag and every poll.
import type { GetServerSideProps } from 'next';
import { fetchAllPolls } from '../lib/firestoreRest';
import { SITE_URL, TAG_RE, tagPath } from '../lib/pollUtils';
import { CATEGORIES, categorySlug } from '../types/poll';

const LEGAL_LASTMOD = '2026-12-15T00:00:00.000Z';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  let polls: Awaited<ReturnType<typeof fetchAllPolls>> = [];
  try {
    polls = await fetchAllPolls();
  } catch (e) {
    console.error('sitemap: could not load polls', e);
  }
  const now = new Date().toISOString();
  const used = new Set(polls.map((p) => p.category));
  // Tag pages, each dated by its newest poll.
  const tags = new Map<string, number>();
  polls.forEach((p) => p.tags.forEach((t) => TAG_RE.test(t) && tags.set(t, Math.max(tags.get(t) || 0, p.createdAt || 0))));
  const urls = [
    { loc: `${SITE_URL}/`, lastmod: now, freq: 'hourly', pri: '1.0' },
    { loc: `${SITE_URL}/create`, lastmod: now, freq: 'monthly', pri: '0.6' },
    ...['/guidelines', '/terms', '/privacy', '/cookies', '/contact'].map((path) => ({ loc: `${SITE_URL}${path}`, lastmod: LEGAL_LASTMOD, freq: 'yearly', pri: '0.3' })),
    ...CATEGORIES.filter((c) => used.has(c)).map((c) => ({ loc: `${SITE_URL}/category/${categorySlug(c)}`, lastmod: now, freq: 'daily', pri: '0.8' })),
    ...[...tags.entries()].map(([t, newest]) => ({
      loc: `${SITE_URL}${tagPath(t)}`,
      lastmod: new Date(newest || Date.now()).toISOString(),
      freq: 'daily',
      pri: '0.6',
    })),
    ...polls.map((p) => ({
      loc: `${SITE_URL}/${encodeURIComponent(p.url)}`,
      lastmod: new Date(p.createdAt || Date.now()).toISOString(),
      freq: p.closed || (p.endsAt && p.endsAt < Date.now()) ? 'monthly' : 'hourly',
      pri: '0.9',
      img: p.imageUrl || p.options.find((o) => o.imageUrl)?.imageUrl,
      title: p.title,
    })),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls
  .map(
    (u: any) => `  <url>
    <loc>${esc(u.loc)}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.freq}</changefreq>
    <priority>${u.pri}</priority>${
      u.img ? `\n    <image:image><image:loc>${esc(u.img)}</image:loc><image:title>${esc(u.title)}</image:title></image:image>` : ''
    }
  </url>`,
  )
  .join('\n')}
</urlset>`;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.write(xml);
  res.end();
  return { props: {} };
};

export default function Sitemap() {
  return null;
}
