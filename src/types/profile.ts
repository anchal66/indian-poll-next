// User profiles. The public part lives in users/{uid}; private details in users/{uid}/private/account.

/** Social networks a profile can link to. Only the handle is stored; the URL is built here. */
export const LINK_SITES = [
  { key: 'x', label: 'X', url: (h: string) => `https://x.com/${h}` },
  { key: 'instagram', label: 'Instagram', url: (h: string) => `https://instagram.com/${h}` },
  { key: 'facebook', label: 'Facebook', url: (h: string) => `https://facebook.com/${h}` },
  { key: 'youtube', label: 'YouTube', url: (h: string) => `https://youtube.com/@${h}` },
  { key: 'linkedin', label: 'LinkedIn', url: (h: string) => `https://linkedin.com/in/${h}` },
  { key: 'threads', label: 'Threads', url: (h: string) => `https://threads.net/@${h}` },
] as const;

export type LinkKey = (typeof LINK_SITES)[number]['key'];
export type ProfileLinks = Partial<Record<LinkKey, string>>;

export interface ProfilePrivacy {
  /** Don't show which side I voted for on my comments. */
  hideVotes: boolean;
  /** Ask search engines not to list my profile. */
  noindex: boolean;
  /** New polls start with comments turned off. */
  commentsOffByDefault: boolean;
}

export interface Profile {
  uid: string;
  username: string;
  name: string;
  photo: string;
  bio: string;
  pronouns: string;
  location: string;
  website: string;
  links: ProfileLinks;
  privacy: ProfilePrivacy;
  createdAt: number;
  updatedAt: number;
  /** Set by the moderation service when the profile breaks the guidelines. */
  mod: '' | 'ok' | 'hidden';
  modReason: string;
}

export const GENDERS = [
  { value: '', label: 'Prefer not to say' },
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'non-binary', label: 'Non-binary' },
  { value: 'other', label: 'Other' },
] as const;

/** Only the owner can read or write this. */
export interface PrivateAccount {
  email: string;
  /** YYYY-MM-DD, or '' if not given. */
  birthDate: string;
  gender: string;
  /** When the user accepted the Terms and Privacy Policy, and which version. */
  acceptedTermsAt: number;
  termsVersion: string;
}

export const LIMITS = { name: 50, bio: 160, pronouns: 20, location: 30, website: 100, handle: 60 } as const;

/** 3–15 lowercase letters, numbers or underscores (like X). */
export const USERNAME_RE = /^[a-z0-9_]{3,15}$/;
/** What a social handle may contain (letters, numbers, dot, dash, underscore). */
export const HANDLE_RE = /^[A-Za-z0-9_.-]{1,60}$/;

/** Names people might use to impersonate the site or staff. Also checked by the security rules. */
export const RESERVED_USERNAMES = [
  'admin', 'administrator', 'support', 'help', 'indianvotes', 'indian_votes', 'official', 'moderator', 'mod',
  'staff', 'team', 'root', 'system', 'settings', 'privacy', 'terms', 'security', 'grievance', 'legal', 'contact',
  'about', 'null', 'undefined', 'me', 'you', 'everyone', 'anonymous',
];

/** Bump when the Terms or Privacy Policy change in a way users must accept again. */
export const TERMS_VERSION = '2026-12-15';

export const DEFAULT_PRIVACY: ProfilePrivacy = { hideVotes: false, noindex: false, commentsOffByDefault: false };
