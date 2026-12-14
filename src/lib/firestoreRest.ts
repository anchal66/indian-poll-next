// src/lib/firestoreRest.ts
// Minimal Firestore REST reader that works in the Edge runtime (the Firebase JS SDK does not).
import type { Poll } from '../types/poll';
import { normalizePoll } from './pollUtils';
import type { GeoStats } from './geo';

const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'indianvotes-app';
const API_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAjhysVD413EFbswQQhYORkBPgIP3VGn0A';
const BASE =
  process.env.NEXT_PUBLIC_FIREBASE_EMULATOR === 'true'
    ? 'http://127.0.0.1:8080/v1'
    : 'https://firestore.googleapis.com/v1';

type FsValue = { [k: string]: any };

function decode(v: FsValue): any {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return v.booleanValue;
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return Date.parse(v.timestampValue);
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decode);
  if ('mapValue' in v) return decodeFields(v.mapValue.fields || {});
  return undefined;
}

const decodeFields = (fields: Record<string, FsValue>) =>
  Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, decode(v)]));

export async function fetchPollByUrl(url: string): Promise<Poll | null> {
  const res = await fetch(`${BASE}/projects/${PROJECT_ID}/databases/(default)/documents:runQuery?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'polls' }],
        where: { fieldFilter: { field: { fieldPath: 'url' }, op: 'EQUAL', value: { stringValue: url } } },
        limit: 1,
      },
    }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Firestore REST ${res.status}`);
  const rows: { document?: { name: string; fields: Record<string, FsValue> } }[] = await res.json();
  const d = rows.find((r) => r.document)?.document;
  if (!d) return null;
  return normalizePoll(d.name.split('/').pop() as string, decodeFields(d.fields || {}));
}

/** Every poll (paged through the REST list endpoint). Used for SSR/ISR feeds and the sitemap. */
export async function fetchAllPolls(max = 2000): Promise<Poll[]> {
  const out: Poll[] = [];
  let pageToken = '';
  do {
    const res = await fetch(
      `${BASE}/projects/${PROJECT_ID}/databases/(default)/documents/polls?pageSize=300&key=${API_KEY}${
        pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''
      }`,
      { cache: 'no-store' },
    );
    if (!res.ok) throw new Error(`Firestore REST ${res.status}`);
    const body: { documents?: { name: string; fields: Record<string, FsValue> }[]; nextPageToken?: string } = await res.json();
    for (const d of body.documents || []) out.push(normalizePoll(d.name.split('/').pop() as string, decodeFields(d.fields || {})));
    pageToken = body.nextPageToken || '';
  } while (pageToken && out.length < max);
  return out;
}

/** Polls in one category (server-side; used for category pages and related polls). */
export async function fetchPollsByCategory(category: string, limit = 200): Promise<Poll[]> {
  const res = await fetch(`${BASE}/projects/${PROJECT_ID}/databases/(default)/documents:runQuery?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'polls' }],
        where: { fieldFilter: { field: { fieldPath: 'category' }, op: 'EQUAL', value: { stringValue: category } } },
        limit,
      },
    }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Firestore REST ${res.status}`);
  const rows: { document?: { name: string; fields: Record<string, FsValue> } }[] = await res.json();
  return rows
    .filter((r) => r.document)
    .map((r) => normalizePoll(r.document!.name.split('/').pop() as string, decodeFields(r.document!.fields || {})));
}

const DOCS = `${BASE}/projects/${PROJECT_ID}/databases/(default)/documents`;

/** Results by place for a poll ({} when nobody with a known location has voted). */
export async function fetchGeoStats(pollId: string): Promise<GeoStats> {
  const res = await fetch(`${DOCS}/polls/${encodeURIComponent(pollId)}/stats/geo?key=${API_KEY}`, { cache: 'no-store' });
  if (res.status === 404) return {};
  if (!res.ok) throw new Error(`Firestore REST ${res.status}`);
  const d: { fields?: Record<string, FsValue> } = await res.json();
  return decodeFields(d.fields || {}) as GeoStats;
}

export interface RestComment {
  id: string;
  [k: string]: any;
}

/** The latest comments on a poll (raw fields; normalise with normalizeComment). */
export async function fetchComments(pollId: string, limit = 50): Promise<RestComment[]> {
  const res = await fetch(`${DOCS}/polls/${encodeURIComponent(pollId)}:runQuery?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'comments' }],
        orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
        limit,
      },
    }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Firestore REST ${res.status}`);
  const rows: { document?: { name: string; fields: Record<string, FsValue> } }[] = await res.json();
  return rows
    .filter((r) => r.document)
    .map((r) => ({ id: r.document!.name.split('/').pop() as string, ...decodeFields(r.document!.fields || {}) }));
}
