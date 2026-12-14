// Results by place: location keys, names and aggregation. Safe for the browser, Node and the Edge runtime.
//
// A location key is an ISO 3166 code: "IN-MH" for an Indian state or union territory,
// a bare country code ("US") for voters abroad, or "XX" when the location is unknown.
import type { Poll } from '../types/poll';
import { formatPercent, optionLabel } from './pollUtils';

/** Indian states and union territories by ISO 3166-2:IN code (after normalising old codes). */
export const INDIAN_STATES: Record<string, string> = {
  AN: 'Andaman & Nicobar',
  AP: 'Andhra Pradesh',
  AR: 'Arunachal Pradesh',
  AS: 'Assam',
  BR: 'Bihar',
  CH: 'Chandigarh',
  CG: 'Chhattisgarh',
  DH: 'Dadra & Nagar Haveli and Daman & Diu',
  DL: 'Delhi',
  GA: 'Goa',
  GJ: 'Gujarat',
  HR: 'Haryana',
  HP: 'Himachal Pradesh',
  JK: 'Jammu & Kashmir',
  JH: 'Jharkhand',
  KA: 'Karnataka',
  KL: 'Kerala',
  LA: 'Ladakh',
  LD: 'Lakshadweep',
  MP: 'Madhya Pradesh',
  MH: 'Maharashtra',
  MN: 'Manipur',
  ML: 'Meghalaya',
  MZ: 'Mizoram',
  NL: 'Nagaland',
  OD: 'Odisha',
  PY: 'Puducherry',
  PB: 'Punjab',
  RJ: 'Rajasthan',
  SK: 'Sikkim',
  TN: 'Tamil Nadu',
  TG: 'Telangana',
  TR: 'Tripura',
  UP: 'Uttar Pradesh',
  UK: 'Uttarakhand',
  WB: 'West Bengal',
};

/** Older or alternative codes that IP-location providers still return. */
const STATE_ALIASES: Record<string, string> = { CT: 'CG', OR: 'OD', UT: 'UK', TS: 'TG', DN: 'DH', DD: 'DH' };

export const UNKNOWN_GEO = 'XX';
const KEY_RE = /^[A-Z]{2}(-[A-Z0-9]{1,3})?$/;

/** Builds the stored key from a country code and (optional) region code. */
export function geoKey(country?: string | null, region?: string | null): string {
  const c = (country || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c) || c === 'XX' || c === 'T1') return UNKNOWN_GEO;
  if (c !== 'IN') return c;
  let r = (region || '').trim().toUpperCase();
  r = STATE_ALIASES[r] || r;
  return INDIAN_STATES[r] ? `IN-${r}` : 'IN';
}

export const isValidGeoKey = (k: string) => KEY_RE.test(k);

let countryNames: Intl.DisplayNames | null = null;
export function countryName(code: string): string {
  if (code === UNKNOWN_GEO) return 'Unknown';
  try {
    countryNames = countryNames || new Intl.DisplayNames(['en'], { type: 'region' });
    return countryNames.of(code) || code;
  } catch {
    return code;
  }
}

export function placeName(key: string): string {
  if (key === 'IN') return 'India (state unknown)';
  if (key.startsWith('IN-')) return INDIAN_STATES[key.slice(3)] || key;
  return countryName(key);
}

/** One bucket of the stats/geo document: t = voters, c = votes per option (by option index). */
export interface GeoBucket {
  t: number;
  c: number[];
}
export type GeoStats = Record<string, GeoBucket>;

export interface PlaceResult {
  key: string;
  name: string;
  voters: number;
  counts: number[];
}

/** Places with fewer voters than this are grouped together, so a lone voter's choice is never singled out. */
export const MIN_PLACE_VOTERS = 3;

const sumCounts = (a: number[], b: number[]) => {
  const n = Math.max(a.length, b.length);
  return Array.from({ length: n }, (_, i) => (a[i] || 0) + (b[i] || 0));
};

const cleanBucket = (b: any): GeoBucket | null =>
  b && typeof b.t === 'number' && Array.isArray(b.c) ? { t: b.t, c: b.c.map((x: any) => Number(x) || 0) } : null;

export interface GeoSummary {
  /** Indian states/UTs with enough voters, most voters first. */
  states: PlaceResult[];
  /** States below the threshold plus Indians whose state is unknown. */
  otherStates: PlaceResult | null;
  /** India as a whole, everyone abroad, and the unknowns. */
  india: PlaceResult | null;
  abroad: PlaceResult | null;
  /** Countries with enough voters (India included), most voters first. */
  countries: PlaceResult[];
  locatedVoters: number;
}

export function summarizeGeo(stats: GeoStats | null | undefined, optionCount: number): GeoSummary {
  const empty = (key: string, name: string): PlaceResult => ({ key, name, voters: 0, counts: Array(optionCount).fill(0) });
  const states: PlaceResult[] = [];
  const otherStates = empty('IN-OTHER', 'Other states');
  const india = empty('IN', 'India');
  const abroad = empty('ABROAD', 'Outside India');
  const byCountry = new Map<string, PlaceResult>();
  let located = 0;

  for (const [key, raw] of Object.entries(stats || {})) {
    const b = cleanBucket(raw);
    if (!b || !isValidGeoKey(key) || key === UNKNOWN_GEO) continue;
    located += b.t;
    const country = key.slice(0, 2);
    const c = byCountry.get(country) || empty(country, country === 'IN' ? 'India' : countryName(country));
    c.voters += b.t;
    c.counts = sumCounts(c.counts, b.c);
    byCountry.set(country, c);

    if (country === 'IN') {
      india.voters += b.t;
      india.counts = sumCounts(india.counts, b.c);
      if (key !== 'IN' && b.t >= MIN_PLACE_VOTERS) {
        states.push({ key, name: placeName(key), voters: b.t, counts: sumCounts(Array(optionCount).fill(0), b.c) });
      } else {
        otherStates.voters += b.t;
        otherStates.counts = sumCounts(otherStates.counts, b.c);
      }
    } else {
      abroad.voters += b.t;
      abroad.counts = sumCounts(abroad.counts, b.c);
    }
  }

  const byVoters = (a: PlaceResult, b: PlaceResult) => b.voters - a.voters || a.name.localeCompare(b.name);
  return {
    states: states.sort(byVoters),
    otherStates: otherStates.voters > 0 && states.length > 0 ? otherStates : null,
    india: india.voters > 0 ? india : null,
    abroad: abroad.voters > 0 ? abroad : null,
    countries: Array.from(byCountry.values())
      .filter((c) => c.voters >= MIN_PLACE_VOTERS)
      .sort(byVoters),
    locatedVoters: located,
  };
}

/** Index of the leading option in a place (ties go to the earlier option), or -1 with no votes. */
export function leaderIndex(counts: number[]): number {
  let best = -1;
  counts.forEach((v, i) => {
    if (v > 0 && (best < 0 || v > counts[best])) best = i;
  });
  return best;
}

/** The most striking contrast between two places that lean different ways, as one shareable sentence. */
export function biggestSplit(poll: Pick<Poll, 'options'>, places: PlaceResult[]): string | null {
  const leaning = places
    .map((p) => {
      const i = leaderIndex(p.counts);
      const votes = p.counts.reduce((s, v) => s + v, 0);
      return i < 0 ? null : { p, i, share: p.counts[i] / Math.max(1, votes), votes };
    })
    .filter((x): x is { p: PlaceResult; i: number; share: number; votes: number } => !!x);
  let best: [typeof leaning[number], typeof leaning[number]] | null = null;
  for (const a of leaning)
    for (const b of leaning)
      if (a.i < b.i && (!best || a.share + b.share > best[0].share + best[1].share)) best = [a, b];
  if (!best) return null;
  const say = (x: (typeof leaning)[number]) =>
    `${x.p.name} leans “${optionLabel(poll.options[x.i], x.i)}” (${formatPercent(x.p.counts[x.i], x.votes)})`;
  return `${say(best[0])}, while ${say(best[1])}.`;
}
