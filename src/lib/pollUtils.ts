// src/lib/pollUtils.ts
import type { Poll, PollOption, PollType, ResultsVisibility } from '../types/poll';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.indianvotes.com').replace(/\/$/, '');
export const SITE_NAME = 'Indian Votes';

export const randomId = () => Math.random().toString(36).slice(2, 10);

const toMillis = (v: any): number | null => {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return v;
  if (typeof v.toMillis === 'function') return v.toMillis();
  if (typeof v === 'string') {
    const t = Date.parse(v);
    return Number.isNaN(t) ? null : t;
  }
  return null;
};

/**
 * Turn raw Firestore data into a fully-populated, JSON-serialisable Poll.
 * Older polls (created before the upgrade) lack most fields, so everything has a default.
 */
export function normalizePoll(id: string, data: any): Poll {
  const options: PollOption[] = (data.options || []).map((o: any, i: number) => ({
    id: o.id || `o${i}`,
    text: o.text || '',
    votes: Number(o.votes) || 0,
    ...(o.imageUrl ? { imageUrl: o.imageUrl } : {}),
  }));
  const voteSum = options.reduce((s, o) => s + o.votes, 0);
  const type: PollType = ['single', 'multiple', 'image', 'versus'].includes(data.type) ? data.type : 'single';
  const vis: ResultsVisibility = ['always', 'after-vote', 'after-close'].includes(data.resultsVisibility)
    ? data.resultsVisibility
    : 'always';
  return {
    id,
    title: data.title || '',
    description: data.description || '',
    url: data.url || id,
    sharingMessage: data.sharingMessage || '',
    creatorUid: data.creatorUid || '',
    creatorName: data.creatorName || '',
    creatorPhoto: data.creatorPhoto || '',
    type,
    options,
    imageUrl: data.imageUrl || '',
    requireSignIn: !!data.requireSignIn,
    maxChoices: Math.max(1, Number(data.maxChoices) || (type === 'multiple' ? options.length : 1)),
    resultsVisibility: vis,
    endsAt: toMillis(data.endsAt),
    closed: !!data.closed,
    commentsOff: !!data.commentsOff,
    category: data.category || 'Other',
    tags: Array.isArray(data.tags) ? data.tags : [],
    accent: data.accent || '#FF9933',
    totalVoters: typeof data.totalVoters === 'number' ? data.totalVoters : voteSum,
    voters: Array.isArray(data.voters) ? data.voters.filter(Boolean) : [],
    createdAt: toMillis(data.createdAt) || 0,
    mod: data.mod === 'hidden' ? 'hidden' : data.mod === 'ok' ? 'ok' : '',
    modReason: typeof data.modReason === 'string' ? data.modReason : '',
  };
}

export const isHidden = (poll: Pick<Poll, 'mod'>) => poll.mod === 'hidden';

/** What a removed poll's page may show: no question, options or pictures. */
export const removedPollStub = (poll: Poll): Poll => ({
  ...poll,
  title: '',
  description: '',
  sharingMessage: '',
  imageUrl: '',
  tags: [],
  options: [],
  voters: [],
});

export const totalVotes = (poll: Poll) => poll.options.reduce((s, o) => s + o.votes, 0);

export const percent = (votes: number, total: number) => (total > 0 ? (votes / total) * 100 : 0);

export const formatPercent = (votes: number, total: number) => {
  const p = percent(votes, total);
  return `${p >= 10 || p === 0 ? Math.round(p) : p.toFixed(1)}%`;
};

export const isClosed = (poll: Poll, now = Date.now()) => poll.closed || (poll.endsAt !== null && poll.endsAt <= now);

export const canSeeResults = (poll: Poll, hasVoted: boolean, isCreator: boolean) => {
  if (isCreator || isClosed(poll)) return true;
  if (poll.resultsVisibility === 'always') return true;
  if (poll.resultsVisibility === 'after-vote') return hasVoted;
  return false;
};

export const leadingOptions = (poll: Poll) => {
  const max = Math.max(0, ...poll.options.map((o) => o.votes));
  return max === 0 ? [] : poll.options.filter((o) => o.votes === max).map((o) => o.id);
};

export function timeLeft(endsAt: number | null, now = Date.now()): string | null {
  if (endsAt === null) return null;
  const ms = endsAt - now;
  if (ms <= 0) return 'Ended';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h left`;
  if (h > 0) return `${h}h ${m}m left`;
  if (m > 0) return `${m}m ${s % 60}s left`;
  return `${s}s left`;
}

export const compactNumber = (n: number) =>
  new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

/** URL-safe slug, at most 50 chars, cut at a word boundary. */
export const slugify = (s: string, max = 50) => {
  const full = s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (full.length <= max) return full;
  const cut = full.slice(0, max + 1);
  const lastDash = cut.lastIndexOf('-');
  return (lastDash > 10 ? cut.slice(0, lastDash) : full.slice(0, max)).replace(/-+$/g, '');
};

export const pollUrl = (slug: string, source?: string) =>
  `${SITE_URL}/${slug}${source ? `?utm_source=${source}&utm_medium=social&utm_campaign=poll_share` : ''}`;

export const ogImageUrl = (slug: string, format: 'card' | 'story' | 'square' | 'states' = 'card', v?: number) =>
  `/api/og/${encodeURIComponent(slug)}?format=${format}${v !== undefined ? `&v=${v}` : ''}`;

/** Compact JPEG card used for link previews (og:image). Stable per poll so it stays cached. */
export const previewImageUrl = (slug: string) => `/api/og-jpg/${encodeURIComponent(slug)}?format=card`;

/** Display label for an option; image-only options have no text. */
export const optionLabel = (o: Pick<PollOption, 'text'>, index: number) => o.text?.trim() || `Option ${index + 1}`;

/** An option that is just a picture (no label). */
export const isImageOnly = (o: PollOption) => !!o.imageUrl && !o.text?.trim();

/** Image & This-or-That polls, or any poll whose options are all pictures, render as an image grid. */
export const isVisualPoll = (poll: Pick<Poll, 'type' | 'options'>) =>
  poll.type === 'image' || poll.type === 'versus' || (poll.options.length > 0 && poll.options.every(isImageOnly));

/** One colour per option (by index): used for vote badges, split bars and results by state. */
export const OPTION_COLORS = [
  '#FF9933', '#22C55E', '#3B82F6', '#E879F9', '#FACC15', '#14B8A6',
  '#F87171', '#A78BFA', '#FB923C', '#4ADE80', '#60A5FA', '#F472B6',
];
export const optionColor = (index: number) => OPTION_COLORS[index % OPTION_COLORS.length];

/** "just now", "5m", "3h", "2d", or a date. */
export function timeAgo(ms: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)}m`;
  if (s < 86400) return `${Math.round(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.round(s / 86400)}d`;
  return new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "Hot" ranking: votes, decayed by age; closed polls sink to the bottom. */
export const trendScore = (p: Poll, now: number) => {
  const hours = Math.max(0, (now - (p.createdAt || 0)) / 3600e3);
  return (p.totalVoters + 1) / Math.pow(hours + 2, 1.4) + (isClosed(p, now) ? -1e6 : 0);
};

/** Tags are stored as slugs (see slugify), so a tag is its own URL segment. */
export const TAG_RE = /^[a-z0-9-]{1,50}$/;
export const tagPath = (tag: string) => `/tag/${tag}`;

/** Link-preview card for a list page: "home", "category-<slug>" or "tag-<tag>" (see lib/og/site). */
export const siteCardPath = (key: string) => `/api/og-site/${key}`;
