// Share-image fonts for Node API routes, read from disk once per server instance.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { FontData } from './render';

const FONT_DIR = path.join(process.cwd(), 'src/assets/fonts');
let fonts: Promise<FontData> | null = null;

export const loadFonts = () =>
  (fonts ||= Promise.all(
    ['plus-jakarta-sans-latin-500-normal.woff', 'plus-jakarta-sans-latin-800-normal.woff', 'noto-sans-devanagari-devanagari-700-normal.woff'].map(
      async (f) => {
        const b = await readFile(path.join(FONT_DIR, f));
        return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
      },
    ),
  ).then(([regular, bold, hindi]) => ({ regular, bold, hindi })));
