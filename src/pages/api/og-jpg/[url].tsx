// Link-preview version of the share card: rendered and compressed to JPEG in one step (Node runtime).
// PNG cards with photos can pass 500 KB, and crawlers like WhatsApp drop large or slow preview images.
import type { NextApiRequest, NextApiResponse } from 'next';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { buildShareImage, fontList, parseFormat, SHARE_IMAGE_CACHE, type FontData } from '../../../lib/og/render';

/** Downloads one poll image and shrinks it to thumbnail size (the card never shows it larger). */
async function prepareImage(url: string): Promise<string | null> {
  const res = await fetch(url, { signal: AbortSignal.timeout(4000), redirect: 'error' });
  if (!res.ok || !(res.headers.get('content-type') || '').startsWith('image/')) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > 10 * 1024 * 1024) return null;
  const small = await sharp(buf).rotate().resize(480, 480, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
  return `data:image/jpeg;base64,${small.toString('base64')}`;
}

export const config = { maxDuration: 30 };

const FONT_DIR = path.join(process.cwd(), 'src/assets/fonts');
let fonts: Promise<FontData> | null = null;
const loadFonts = () =>
  (fonts ||= Promise.all(
    ['plus-jakarta-sans-latin-500-normal.woff', 'plus-jakarta-sans-latin-800-normal.woff', 'noto-sans-devanagari-devanagari-700-normal.woff'].map(
      async (f) => {
        const b = await readFile(path.join(FONT_DIR, f));
        return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
      },
    ),
  ).then(([regular, bold, hindi]) => ({ regular, bold, hindi })));

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const slug = String(req.query.url || '');
  // One cacheable URL per image: anything else (extra or missing parameters) is redirected to it,
  // so random query strings can't be used to bypass the CDN cache and force renders.
  const format = parseFormat(String(req.query.format || ''));
  const extra = Object.keys(req.query).some((k) => k !== 'url' && k !== 'format');
  if (extra || req.query.format !== format) {
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.redirect(308, `/api/og-jpg/${encodeURIComponent(slug)}?format=${format}`);
    return;
  }
  const t0 = Date.now();
  const lap = (step: string) => console.log(`og-jpg ${slug} ${step} +${Date.now() - t0}ms`);
  try {
    const { element, size, found } = await buildShareImage(slug, format, { prepareImage });
    lap('data');
    const f = fontList(await loadFonts());
    lap('fonts');
    const png = await new ImageResponse(element, { ...size, fonts: f, emoji: 'twemoji' }).arrayBuffer();
    lap('png');
    const jpeg = await sharp(Buffer.from(png)).flatten({ background: '#0B0F1A' }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
    lap('jpeg');
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', found ? SHARE_IMAGE_CACHE : 'public, max-age=60');
    res.status(found ? 200 : 404).send(jpeg);
  } catch (e) {
    console.error('og-jpg failed', slug, e);
    res.status(500).end();
  }
}
