// Profile helpers shared by the browser and the server (no Firebase SDK imports here).
import {
  DEFAULT_PRIVACY,
  HANDLE_RE,
  LIMITS,
  LINK_SITES,
  RESERVED_USERNAMES,
  USERNAME_RE,
  type Profile,
  type ProfileLinks,
} from '../types/profile';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const millis = (v: any) => (typeof v === 'number' ? v : v?.toMillis ? v.toMillis() : typeof v === 'string' ? Date.parse(v) || 0 : 0);

export function normalizeProfile(uid: string, d: any): Profile {
  const links: ProfileLinks = {};
  for (const s of LINK_SITES) {
    const h = d?.links?.[s.key];
    if (typeof h === 'string' && HANDLE_RE.test(h)) links[s.key] = h;
  }
  return {
    uid,
    username: str(d?.username, 15),
    name: str(d?.name, LIMITS.name) || 'Indian Votes user',
    photo: str(d?.photo, 600),
    bio: str(d?.bio, LIMITS.bio),
    pronouns: str(d?.pronouns, LIMITS.pronouns),
    location: str(d?.location, LIMITS.location),
    website: /^https:\/\/\S+$/.test(d?.website || '') ? str(d.website, LIMITS.website) : '',
    links,
    privacy: { ...DEFAULT_PRIVACY, ...Object.fromEntries(Object.entries(d?.privacy || {}).filter(([, v]) => typeof v === 'boolean')) },
    createdAt: millis(d?.createdAt),
    updatedAt: millis(d?.updatedAt),
    mod: d?.mod === 'hidden' ? 'hidden' : d?.mod === 'ok' ? 'ok' : '',
    modReason: str(d?.modReason, 200),
  };
}

/** Profile page. Links use the uid (it never changes); the page shows the @username address. */
export const profilePath = (uidOrUsername: string) => `/u/${encodeURIComponent(uidOrUsername)}`;

/** Firebase uids are 28 characters; usernames are at most 15, so the two never collide. */
export const looksLikeUid = (s: string) => /^[A-Za-z0-9]{20,40}$/.test(s);

export const usernameProblem = (u: string): string => {
  if (u.length < 3) return 'At least 3 characters.';
  if (u.length > 15) return 'At most 15 characters.';
  if (!USERNAME_RE.test(u)) return 'Use only lowercase letters, numbers and _.';
  if (RESERVED_USERNAMES.includes(u)) return 'That username is reserved.';
  return '';
};

/** A username suggestion from a display name or email, e.g. "Priya Sharma" → "priyasharma". */
export const suggestUsername = (name: string, email = '') => {
  const base = (name || email.split('@')[0] || 'user')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 11);
  return base.length >= 3 ? base : `${base}user`.slice(0, 11);
};

/** Accepts a handle, @handle or a full profile URL and returns just the handle (or '' if not valid). */
export const cleanHandle = (raw: string) => {
  let h = raw.trim();
  h = h.replace(/^https?:\/\/(www\.)?[^/]+\/(in\/)?/i, '').replace(/^@/, '').split(/[/?#]/)[0];
  return HANDLE_RE.test(h) ? h : '';
};

export const cleanWebsite = (raw: string) => {
  const w = raw.trim();
  if (!w) return '';
  const withScheme = /^https?:\/\//i.test(w) ? w.replace(/^http:/i, 'https:') : `https://${w}`;
  try {
    const u = new URL(withScheme);
    return u.hostname.includes('.') && !/\s/.test(withScheme) ? withScheme.slice(0, LIMITS.website) : '';
  } catch {
    return '';
  }
};

/** "indianvotes.com/about" from "https://www.indianvotes.com/about/". */
export const displayUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

export const joinedLabel = (ms: number) =>
  ms ? `Joined ${new Date(ms).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}` : '';
