// Link-preview card (JPEG, 1200×630) for list pages:
//   /api/og-site/home              the home feed
//   /api/og-site/category-<slug>   a category page
//   /api/og-site/tag-<tag>         a #tag page
import type { NextApiRequest, NextApiResponse } from 'next';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { fontList, SHARE_IMAGE_CACHE } from '../../../lib/og/render';
import { loadFonts } from '../../../lib/og/nodeFonts';
import { buildSiteCard, SITE_CARD_SIZE } from '../../../lib/og/site';

export const config = { maxDuration: 30 };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const key = String(req.query.key || '');
  // One cacheable URL per card: query strings can't be used to bypass the CDN cache.
  if (Object.keys(req.query).some((k) => k !== 'key')) {
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.redirect(308, `/api/og-site/${encodeURIComponent(key)}`);
    return;
  }
  try {
    const { element, found } = await buildSiteCard(key);
    const png = await new ImageResponse(element, { ...SITE_CARD_SIZE, fonts: fontList(await loadFonts()), emoji: 'twemoji' }).arrayBuffer();
    const jpeg = await sharp(Buffer.from(png)).flatten({ background: '#0B0F1A' }).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', found ? SHARE_IMAGE_CACHE : 'public, max-age=60');
    res.status(found ? 200 : 404).send(jpeg);
  } catch (e) {
    console.error('og-site failed', key, e);
    res.status(500).end();
  }
}
