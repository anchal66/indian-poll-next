// Share images with live results (PNG, Edge runtime). Used by the Share dialog and downloads.
//   /api/og/<slug>?format=card    1200×630  (link previews)
//   /api/og/<slug>?format=square  1080×1080 (Instagram / Facebook feed)
//   /api/og/<slug>?format=story   1080×1920 (Instagram & WhatsApp Status)
//   /api/og/<slug>?format=states  1080×1350 (how each state voted)
// Link previews use the smaller JPEG version at /api/og-jpg/<slug>.
import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { buildShareImage, fontList, parseFormat, SHARE_IMAGE_CACHE } from '../../../lib/og/render';

export const config = { runtime: 'edge' };

const fonts = Promise.all([
  fetch(new URL('../../../assets/fonts/plus-jakarta-sans-latin-500-normal.woff', import.meta.url)).then((r) => r.arrayBuffer()),
  fetch(new URL('../../../assets/fonts/plus-jakarta-sans-latin-800-normal.woff', import.meta.url)).then((r) => r.arrayBuffer()),
  fetch(new URL('../../../assets/fonts/noto-sans-devanagari-devanagari-700-normal.woff', import.meta.url)).then((r) => r.arrayBuffer()),
]).then(([regular, bold, hindi]) => ({ regular, bold, hindi }));

export default async function handler(req: NextRequest) {
  const { searchParams, pathname } = new URL(req.url);
  const slug = decodeURIComponent(pathname.split('/').pop() || '');
  const { element, size, found } = await buildShareImage(slug, parseFormat(searchParams.get('format')));
  return new ImageResponse(element, {
    ...size,
    fonts: fontList(await fonts),
    emoji: 'twemoji',
    headers: { 'Cache-Control': found ? SHARE_IMAGE_CACHE : 'public, max-age=60' },
  });
}
