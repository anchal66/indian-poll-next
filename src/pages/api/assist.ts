// Poll-creation assistant: finds existing polls asking the same thing, and suggests a category and tags.
// Requires a signed-in user (Firebase ID token) so the AI quota can't be used anonymously.
import type { NextApiRequest, NextApiResponse } from 'next';
import { verifyIdToken } from '../../lib/server/verifyIdToken';
import { embed, geminiConfigured, pollMeaningText, suggestCategoryAndTags } from '../../lib/server/gemini';
import { fetchSimilarPolls } from '../../lib/firestoreRest';

/** Polls at least this similar are shown as "already asked". */
const SIMILAR_THRESHOLD = 0.78;
const MAX_PER_MINUTE = 20;

// Best-effort per-user throttle (per server instance).
const recent = new Map<string, number[]>();
function throttled(uid: string): boolean {
  const now = Date.now();
  const hits = (recent.get(uid) || []).filter((t) => now - t < 60_000);
  hits.push(now);
  recent.set(uid, hits);
  if (recent.size > 5000) recent.clear();
  return hits.length > MAX_PER_MINUTE;
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');

export interface AssistResponse {
  similar: { title: string; url: string; totalVoters: number; closed: boolean; similarity: number }[];
  category: string | null;
  tags: string[];
  /** Meaning vector of the poll as written, stored with the poll when it's published. */
  embedding: number[] | null;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse<AssistResponse | { error: string }>) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  const uid = await verifyIdToken(req.headers.authorization);
  if (!uid) {
    res.status(401).json({ error: 'Sign in required' });
    return;
  }
  if (throttled(uid)) {
    res.status(429).json({ error: 'Too many requests' });
    return;
  }
  if (!geminiConfigured()) {
    res.status(503).json({ error: 'Assistant not configured' });
    return;
  }

  const body = typeof req.body === 'object' && req.body ? req.body : {};
  const title = str(body.title, 200).trim();
  const description = str(body.description, 500);
  const options: string[] = (Array.isArray(body.options) ? body.options : []).slice(0, 12).map((o: unknown) => str(o, 100));
  if (title.length < 8) {
    res.status(400).json({ error: 'Question too short' });
    return;
  }

  const [vectorResult, metaResult] = await Promise.allSettled([
    embed(pollMeaningText(title, description, options)),
    suggestCategoryAndTags(title, description, options),
  ]);
  const embedding = vectorResult.status === 'fulfilled' ? vectorResult.value : null;
  const meta = metaResult.status === 'fulfilled' ? metaResult.value : { category: null, tags: [] };

  let similar: AssistResponse['similar'] = [];
  if (embedding) {
    try {
      similar = (await fetchSimilarPolls(embedding, { limit: 5 }))
        .filter((s) => s.similarity >= SIMILAR_THRESHOLD)
        .slice(0, 3)
        .map((s) => ({
          title: s.poll.title,
          url: s.poll.url,
          totalVoters: s.poll.totalVoters,
          closed: s.poll.closed || (s.poll.endsAt !== null && s.poll.endsAt <= Date.now()),
          similarity: Math.round(s.similarity * 100) / 100,
        }));
    } catch (e) {
      console.error('assist: vector search failed', e);
    }
  }
  if (vectorResult.status === 'rejected') console.error('assist: embedding failed', vectorResult.reason);
  if (metaResult.status === 'rejected') console.error('assist: suggestion failed', metaResult.reason);

  res.status(200).json({ similar, category: meta.category, tags: meta.tags, embedding });
}
