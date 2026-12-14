// Link-preview version of the share card: the same image as /api/og/<slug>, re-encoded as JPEG.
// PNG cards with photos can exceed 500 KB, and WhatsApp drops preview images that large.
import type { NextApiRequest, NextApiResponse } from 'next';
import sharp from 'sharp';
import { SITE_URL } from '../../../lib/pollUtils';

const FORMATS = new Set(['card', 'square', 'story', 'states']);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const slug = String(req.query.url || '');
  const format = FORMATS.has(String(req.query.format)) ? String(req.query.format) : 'card';
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) {
    res.status(404).end();
    return;
  }
  try {
    // Always our own image route on our own domain (never a host taken from the request).
    const upstream = await fetch(`${SITE_URL}/api/og/${slug}?format=${format}&v=${encodeURIComponent(String(req.query.v || ''))}`);
    if (!upstream.ok) throw new Error(`share image ${upstream.status}`);
    const jpeg = await sharp(Buffer.from(await upstream.arrayBuffer()))
      .flatten({ background: '#0B0F1A' })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=120, stale-while-revalidate=600');
    res.status(200).send(jpeg);
  } catch (e) {
    console.error('og-jpg failed', slug, e);
    res.redirect(302, `/api/og/${slug}?format=${format}`);
  }
}
