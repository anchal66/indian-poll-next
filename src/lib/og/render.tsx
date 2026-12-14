// Share-image layouts (rendered with next/og). Shared by the PNG route (Edge) and the JPEG route (Node).
import React from 'react';
import { fetchGeoStats, fetchPollByUrl } from '../firestoreRest';
import { formatPercent, isClosed, isImageOnly, isVisualPoll, leadingOptions, percent, SITE_URL, totalVotes, compactNumber, optionColor, optionLabel } from '../pollUtils';
import { biggestSplit, leaderIndex, summarizeGeo, type GeoStats, type PlaceResult } from '../geo';
import { POLL_TYPE_LABELS, type Poll } from '../../types/poll';

export type Format = 'card' | 'square' | 'story' | 'states';
export const SIZES: Record<Format, { width: number; height: number }> = {
  states: { width: 1080, height: 1350 },
  card: { width: 1200, height: 630 },
  square: { width: 1080, height: 1080 },
  story: { width: 1080, height: 1920 },
};


export const BG = '#0B0F1A';
const host = SITE_URL.replace(/^https?:\/\//, '');

export const clampText = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const titleSize = (title: string, base: number) => (title.length > 90 ? base * 0.62 : title.length > 55 ? base * 0.78 : base);

export function Brand({ accent, scale = 1 }: { accent: string; scale?: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 * scale }}>
      <div style={{ display: 'flex', width: 40 * scale, height: 40 * scale, borderRadius: 12 * scale, overflow: 'hidden', flexDirection: 'column' }}>
        <div style={{ flex: 1, background: '#FF9933' }} />
        <div style={{ flex: 1, background: '#FFFFFF' }} />
        <div style={{ flex: 1, background: '#138808' }} />
      </div>
      <div style={{ display: 'flex', fontSize: 30 * scale, fontWeight: 800, color: '#fff' }}>
        Indian<span style={{ color: accent === '#FFFFFF' ? '#FF9933' : '#FF9933' }}>Votes</span>
      </div>
    </div>
  );
}

function Bars({ poll, show, max, scale }: { poll: Poll; show: boolean; max: number; scale: number }) {
  const total = totalVotes(poll);
  const leaders = leadingOptions(poll);
  const opts = show ? [...poll.options].sort((a, b) => b.votes - a.votes).slice(0, max) : poll.options.slice(0, max);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 * scale, width: '100%' }}>
      {opts.map((o) => {
        const lead = show && leaders.includes(o.id);
        return (
          <div
            key={o.id}
            style={{
              display: 'flex',
              position: 'relative',
              alignItems: 'center',
              height: 64 * scale,
              borderRadius: 16 * scale,
              background: 'rgba(255,255,255,0.06)',
              border: `2px solid ${lead ? poll.accent : 'rgba(255,255,255,0.10)'}`,
              overflow: 'hidden',
            }}
          >
            {show && (
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: `${Math.max(percent(o.votes, total), 0.5)}%`,
                  background: lead ? poll.accent : 'rgba(255,255,255,0.18)',
                  opacity: lead ? 0.55 : 1,
                }}
              />
            )}
            {o.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={o.imageUrl}
                width={(isImageOnly(o) ? 96 : 48) * scale}
                height={48 * scale}
                style={{ marginLeft: 8 * scale, borderRadius: 10 * scale, objectFit: 'cover' }}
                alt=""
              />
            )}
            <div style={{ display: 'flex', flex: 1, paddingLeft: 20 * scale, fontSize: 28 * scale, color: '#fff', fontWeight: lead ? 800 : 500 }}>
              {clampText(o.text || '', 38)}
            </div>
            {show && (
              <div style={{ display: 'flex', paddingRight: 20 * scale, fontSize: 30 * scale, fontWeight: 800, color: '#fff' }}>
                {formatPercent(o.votes, total)}
              </div>
            )}
          </div>
        );
      })}
      {poll.options.length > max && (
        <div style={{ display: 'flex', fontSize: 22 * scale, color: '#9AA4B8' }}>+ {poll.options.length - max} more options</div>
      )}
    </div>
  );
}

function ImageTiles({ poll, show, max, w, h, scale }: { poll: Poll; show: boolean; max: number; w: number; h: number; scale: number }) {
  const total = totalVotes(poll);
  const leaders = leadingOptions(poll);
  const opts = poll.options.slice(0, max);
  const versus = poll.type === 'versus' && poll.options.length === 2;
  const gap = 16 * scale;
  const tileW = (w - gap * (opts.length - 1)) / opts.length;
  return (
    <div style={{ display: 'flex', gap, width: w, height: h, position: 'relative' }}>
      {opts.map((o, i) => {
        const lead = show && leaders.includes(o.id);
        return (
          <div
            key={o.id}
            style={{
              display: 'flex',
              position: 'relative',
              width: tileW,
              height: h,
              borderRadius: 24 * scale,
              overflow: 'hidden',
              border: `4px solid ${lead ? poll.accent : 'rgba(255,255,255,0.08)'}`,
              background: '#131A2A',
            }}
          >
            {o.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={o.imageUrl} width={tileW} height={h} style={{ objectFit: 'cover', width: '100%', height: '100%' }} alt="" />
            ) : (
              <div style={{ display: 'flex', width: '100%', height: '100%', background: i % 2 ? '#1d2740' : '#24304d' }} />
            )}
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                display: 'flex',
                flexDirection: 'column',
                padding: `${50 * scale}px ${18 * scale}px ${16 * scale}px`,
                backgroundImage: 'linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,0.85))',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', color: '#fff' }}>
                <div style={{ display: 'flex', fontSize: 26 * scale, fontWeight: 800, maxWidth: tileW * 0.6 }}>{clampText(o.text || '', 24)}</div>
                {show && <div style={{ display: 'flex', fontSize: (versus ? 56 : 38) * scale, fontWeight: 800 }}>{formatPercent(o.votes, total)}</div>}
              </div>
              {show && (
                <div style={{ display: 'flex', marginTop: 10 * scale, height: 8 * scale, borderRadius: 8, background: 'rgba(255,255,255,0.25)', overflow: 'hidden' }}>
                  <div style={{ display: 'flex', width: `${percent(o.votes, total)}%`, background: lead ? poll.accent : '#fff' }} />
                </div>
              )}
            </div>
            {lead && (
              <div style={{ position: 'absolute', top: 14 * scale, left: 14 * scale, display: 'flex', padding: `${6 * scale}px ${14 * scale}px`, borderRadius: 999, background: poll.accent, color: '#111', fontSize: 20 * scale, fontWeight: 800 }}>
                🏆 Leading
              </div>
            )}
          </div>
        );
      })}
      {versus && (
        <div
          style={{
            position: 'absolute',
            left: w / 2 - 44 * scale,
            top: h / 2 - 44 * scale,
            width: 88 * scale,
            height: 88 * scale,
            borderRadius: 999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: poll.accent,
            color: '#111',
            fontSize: 34 * scale,
            fontWeight: 800,
            border: `6px solid ${BG}`,
          }}
        >
          VS
        </div>
      )}
    </div>
  );
}

function Shell({ poll, children, padding }: { poll: Poll; children: React.ReactNode; padding: number }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        background: BG,
        backgroundImage: `radial-gradient(circle at 0% 0%, ${poll.accent}40, transparent 50%), radial-gradient(circle at 100% 100%, #13880833, transparent 45%)`,
        padding,
        fontFamily: 'Jakarta, NotoDeva',
        color: '#fff',
      }}
    >
      {children}
    </div>
  );
}

function Footer({ poll, scale, closed }: { poll: Poll; scale: number; closed: boolean }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 * scale, fontSize: 26 * scale, color: '#9AA4B8' }}>
        <div style={{ display: 'flex', width: 12 * scale, height: 12 * scale, borderRadius: 99, background: closed ? '#9AA4B8' : '#22C55E' }} />
        {compactNumber(poll.totalVoters)} {poll.totalVoters === 1 ? 'vote' : 'votes'} · {closed ? 'Final results' : 'Live results'}
      </div>
      <div style={{ display: 'flex', padding: `${12 * scale}px ${26 * scale}px`, borderRadius: 999, background: poll.accent, color: '#111', fontSize: 26 * scale, fontWeight: 800 }}>
        {closed ? 'See results →' : 'Vote now →'}
      </div>
    </div>
  );
}

function renderCard(poll: Poll, show: boolean, closed: boolean) {
  const { width, height } = SIZES.card;
  const visual = isVisualPoll(poll);
  const hasCover = !visual && !!poll.imageUrl;
  return (
    <Shell poll={poll} padding={56}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Brand accent={poll.accent} />
        <div style={{ display: 'flex', fontSize: 22, color: poll.accent, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 2 }}>
          {poll.category} · {POLL_TYPE_LABELS[poll.type]}
        </div>
      </div>
      <div style={{ display: 'flex', flex: 1, gap: 40, marginTop: 28, marginBottom: 28 }}>
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, gap: 24 }}>
          <div style={{ display: 'flex', fontSize: titleSize(poll.title, visual ? 44 : 52), fontWeight: 800, lineHeight: 1.12 }}>
            {clampText(poll.title, 120)}
          </div>
          {visual ? (
            <ImageTiles poll={poll} show={show} max={poll.type === 'versus' ? 2 : 4} w={width - 112} h={260} scale={0.75} />
          ) : (
            <Bars poll={poll} show={show} max={hasCover ? 3 : poll.title.length > 55 ? 3 : 4} scale={0.82} />
          )}
        </div>
        {hasCover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poll.imageUrl} width={360} height={height - 112 - 170} style={{ objectFit: 'cover', borderRadius: 24 }} alt="" />
        )}
      </div>
      <Footer poll={poll} scale={0.9} closed={closed} />
    </Shell>
  );
}

function renderTall(poll: Poll, show: boolean, closed: boolean, format: 'square' | 'story') {
  const { width, height } = SIZES[format];
  const story = format === 'story';
  const pad = story ? 80 : 64;
  const visual = isVisualPoll(poll);
  const inner = width - pad * 2;
  const coverH = story ? 520 : 300;
  const showCover = !!poll.imageUrl && (story || !visual);
  return (
    <Shell poll={poll} padding={pad}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: story ? 60 : 0 }}>
        <Brand accent={poll.accent} scale={story ? 1.3 : 1.1} />
        <div style={{ display: 'flex', fontSize: 24, color: poll.accent, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 2 }}>{poll.category}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center', gap: story ? 48 : 32 }}>
        {showCover && !visual && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={poll.imageUrl} width={inner} height={coverH} style={{ objectFit: 'cover', borderRadius: 32 }} alt="" />
        )}
        <div style={{ display: 'flex', fontSize: titleSize(poll.title, story ? 78 : 60), fontWeight: 800, lineHeight: 1.1 }}>{clampText(poll.title, 140)}</div>
        {visual ? (
          <ImageTiles
            poll={poll}
            show={show}
            max={poll.type === 'versus' ? 2 : story ? 2 : 3}
            w={inner}
            h={story ? 760 : poll.title.length > 55 ? 400 : 480}
            scale={story ? 1.3 : 1}
          />
        ) : (
          <Bars poll={poll} show={show} max={story ? 6 : showCover ? 3 : 5} scale={story ? 1.4 : 1.15} />
        )}
        {!show && (
          <div style={{ display: 'flex', fontSize: story ? 34 : 28, color: '#9AA4B8' }}>
            {closed ? 'Results hidden' : 'Results are revealed after you vote 👀'}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, marginBottom: story ? 120 : 0 }}>
        <div style={{ display: 'flex', width: '100%', justifyContent: 'center', padding: story ? '30px 0' : '22px 0', borderRadius: 999, background: poll.accent, color: '#111', fontSize: story ? 44 : 34, fontWeight: 800 }}>
          {closed ? 'See the final results' : 'Cast your vote 🗳️'}
        </div>
        <div style={{ display: 'flex', fontSize: story ? 32 : 26, color: '#C8D0E0' }}>
          {host}/{poll.url} · {compactNumber(poll.totalVoters)} {poll.totalVoters === 1 ? 'vote' : 'votes'}
        </div>
      </div>
    </Shell>
  );
}

/** "How each state voted": a split bar per state (or country), plus the most striking contrast. */
function renderStates(poll: Poll, stats: GeoStats, closed: boolean) {
  const summary = summarizeGeo(stats, poll.options.length);
  const byCountry = summary.states.length < 2 && summary.countries.length >= 2;
  const places: PlaceResult[] = (byCountry ? summary.countries : summary.states).slice(0, 8);
  const split = biggestSplit(poll, places);
  const legend = poll.options.slice(0, 6);
  return (
    <Shell poll={poll} padding={64}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Brand accent={poll.accent} scale={1.1} />
        <div style={{ display: 'flex', fontSize: 24, color: poll.accent, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 2 }}>
          {byCountry ? 'By country' : 'State by state'}
        </div>
      </div>
      <div style={{ display: 'flex', fontSize: titleSize(poll.title, 54), fontWeight: 800, lineHeight: 1.12, marginTop: 36 }}>{clampText(poll.title, 110)}</div>
      {split && <div style={{ display: 'flex', fontSize: 28, color: '#E6EAF2', marginTop: 20, lineHeight: 1.3 }}>{clampText(split, 150)}</div>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, marginTop: 28 }}>
        {legend.map((o, i) => (
          <div key={o.id} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 24, color: '#C8D0E0' }}>
            <div style={{ display: 'flex', width: 18, height: 18, borderRadius: 99, background: optionColor(i) }} />
            {clampText(optionLabel(o, i), 24)}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center', gap: 22, marginTop: 20, marginBottom: 20 }}>
        {places.length === 0 ? (
          <div style={{ display: 'flex', fontSize: 34, color: '#9AA4B8' }}>Vote and see how your state compares 🗺️</div>
        ) : (
          places.map((p) => {
            const votes = p.counts.reduce((a, b) => a + b, 0);
            const lead = leaderIndex(p.counts);
            return (
              <div key={p.key} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 28 }}>
                  <div style={{ display: 'flex', fontWeight: 800 }}>{clampText(p.name, 28)}</div>
                  {lead >= 0 && (
                    <div style={{ display: 'flex', color: optionColor(lead), fontWeight: 800 }}>
                      {clampText(optionLabel(poll.options[lead], lead), 20)} {formatPercent(p.counts[lead], votes)}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', height: 18, borderRadius: 9, overflow: 'hidden', background: 'rgba(255,255,255,0.08)' }}>
                  {poll.options.map((o, i) =>
                    p.counts[i] > 0 ? <div key={o.id} style={{ display: 'flex', width: `${(p.counts[i] / Math.max(1, votes)) * 100}%`, background: optionColor(i) }} /> : null,
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', fontSize: 26, color: '#C8D0E0' }}>
          {host}/{poll.url} · {compactNumber(poll.totalVoters)} {poll.totalVoters === 1 ? 'vote' : 'votes'}
        </div>
        <div style={{ display: 'flex', padding: '14px 30px', borderRadius: 999, background: poll.accent, color: '#111', fontSize: 28, fontWeight: 800 }}>
          {closed ? 'See results →' : 'Add your state →'}
        </div>
      </div>
    </Shell>
  );
}

function fallback(format: Format) {
  const s = format === 'card' ? 1 : 1.4;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', background: BG, color: '#fff', fontFamily: 'Jakarta', gap: 24 }}>
      <Brand accent="#FF9933" scale={2 * s} />
      <div style={{ display: 'flex', fontSize: 40 * s, color: '#9AA4B8' }}>Ask India anything.</div>
    </div>
  );
}

export const FORMATS: Format[] = ['card', 'square', 'story', 'states'];
export const parseFormat = (v: string | null | undefined): Format => (FORMATS.includes(v as Format) ? (v as Format) : 'card');

export interface FontData {
  regular: ArrayBuffer;
  bold: ArrayBuffer;
  hindi: ArrayBuffer;
}
export const fontList = (f: FontData) => [
  { name: 'Jakarta', data: f.regular, weight: 500 as const, style: 'normal' as const },
  { name: 'Jakarta', data: f.bold, weight: 800 as const, style: 'normal' as const },
  { name: 'NotoDeva', data: f.hindi, weight: 700 as const, style: 'normal' as const },
];

/**
 * CDN caching for share images: fresh for 10 minutes, then served instantly from cache while a new
 * copy renders in the background. Crawlers (WhatsApp, X, Facebook) give up after a few seconds,
 * so they must almost never wait for a render.
 */
export const SHARE_IMAGE_CACHE = 'public, max-age=300, s-maxage=600, stale-while-revalidate=2592000';

/** Only public https image links are fetched (never internal hosts or raw IP addresses). */
export function isSafeImageUrl(u: string): boolean {
  try {
    const url = new URL(u);
    const h = url.hostname.toLowerCase();
    return (
      url.protocol === 'https:' &&
      !h.endsWith('.local') &&
      !h.endsWith('.internal') &&
      h !== 'localhost' &&
      !/^[\d.]+$/.test(h) && // IPv4 literal
      !h.includes(':') // IPv6 literal
    );
  } catch {
    return false;
  }
}

const withTimeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);

/**
 * Replaces the poll's image links with small inline images, fetched in parallel with a time limit.
 * An image that is slow, broken or not a safe link is left out rather than holding up the card.
 */
async function inlineImages(poll: Poll, prepare: (url: string) => Promise<string | null>): Promise<Poll> {
  const urls = Array.from(new Set([poll.imageUrl, ...poll.options.map((o) => o.imageUrl)].filter((u): u is string => !!u)));
  const ready = new Map<string, string>();
  await Promise.all(
    urls.map(async (u) => {
      const data = isSafeImageUrl(u) ? await withTimeout(prepare(u).catch(() => null), 4000) : null;
      if (data) ready.set(u, data);
    }),
  );
  return {
    ...poll,
    imageUrl: (poll.imageUrl && ready.get(poll.imageUrl)) || '',
    options: poll.options.map((o) => {
      const { imageUrl, ...rest } = o;
      const data = imageUrl ? ready.get(imageUrl) : undefined;
      return data ? { ...rest, imageUrl: data } : rest;
    }),
  };
}

/** Loads the poll (and results by place when needed) and builds the image for a format. */
export async function buildShareImage(
  slug: string,
  format: Format,
  opts: { prepareImage?: (url: string) => Promise<string | null> } = {},
): Promise<{ element: React.ReactElement; size: { width: number; height: number }; found: boolean }> {
  const size = SIZES[format];
  let poll: Poll | null = null;
  try {
    poll = /^[a-z0-9-]{1,60}$/.test(slug) ? await fetchPollByUrl(slug) : null;
  } catch (e) {
    console.error('share image: failed to load poll', slug, e);
  }
  if (!poll || poll.mod === 'hidden') return { element: fallback(format), size, found: false };
  if (opts.prepareImage) poll = await inlineImages(poll, opts.prepareImage);

  const closed = isClosed(poll);
  const show = poll.resultsVisibility === 'always' || closed;
  if (format === 'states' && show) {
    let stats: GeoStats = {};
    try {
      stats = await fetchGeoStats(poll.id);
    } catch (e) {
      console.error('share image: failed to load results by place', slug, e);
    }
    return { element: renderStates(poll, stats, closed), size, found: true };
  }
  if (format === 'card') return { element: renderCard(poll, show, closed), size, found: true };
  // Hidden results never get a by-state image: fall back to the square post.
  return { element: renderTall(poll, show, closed, format === 'states' ? 'square' : format), size, found: true };
}
