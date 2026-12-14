// Link-preview card for list pages (home, a category, a #tag): what's hot there right now.
// Shown when someone shares indianvotes.com, /category/cricket or /tag/ipl on WhatsApp, X, etc.
import React from 'react';
import { fetchAllPolls, fetchPollsByCategory, fetchPollsByTag } from '../firestoreRest';
import { compactNumber, formatPercent, isClosed, leadingOptions, optionLabel, SITE_URL, TAG_RE, totalVotes, trendScore } from '../pollUtils';
import { categoryFromSlug, type Poll } from '../../types/poll';
import { BG, Brand, clampText } from './render';

export const SITE_CARD_SIZE = { width: 1200, height: 630 };
const host = SITE_URL.replace(/^https?:\/\//, '');

interface Page {
  kicker: string;
  heading: React.ReactNode;
  sub: string;
  accent: string;
  load: () => Promise<Poll[]>;
}

function pageFor(key: string): Page | null {
  if (key === 'home') {
    return {
      kicker: "India's opinion social media",
      heading: (
        <div style={{ display: 'flex' }}>
          Ask India&nbsp;<span style={{ color: '#FF9933' }}>anything.</span>
        </div>
      ),
      sub: 'Vote on what India is talking about — results update live.',
      accent: '#FF9933',
      load: () => fetchAllPolls(300),
    };
  }
  if (key.startsWith('category-')) {
    const category = categoryFromSlug(key.slice('category-'.length));
    if (!category) return null;
    return {
      kicker: 'Category',
      heading: `${category} polls`,
      sub: `Vote on the hottest ${category.toLowerCase()} polls and see what India thinks.`,
      accent: '#3B82F6',
      load: () => fetchPollsByCategory(category),
    };
  }
  if (key.startsWith('tag-')) {
    const tag = key.slice('tag-'.length);
    if (!TAG_RE.test(tag)) return null;
    return {
      kicker: 'Trending tag',
      heading: <span style={{ color: '#7DB4FF' }}>#{tag}</span>,
      sub: `Polls about #${tag} — cast your vote and see live results.`,
      accent: '#7DB4FF',
      load: () => fetchPollsByTag(tag),
    };
  }
  return null;
}

function PollRow({ poll }: { poll: Poll }) {
  const total = totalVotes(poll);
  const show = (poll.resultsVisibility === 'always' || isClosed(poll)) && total > 0;
  const lead = show ? poll.options.find((o) => o.id === leadingOptions(poll)[0]) : undefined;
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 20,
        height: 66,
        padding: '0 22px',
        borderRadius: 18,
        background: 'rgba(255,255,255,0.05)',
        border: '1.5px solid rgba(255,255,255,0.08)',
        borderLeft: `6px solid ${poll.accent}`,
      }}
    >
      <div style={{ display: 'flex', flex: 1, fontSize: 25, fontWeight: 800, color: '#F5F7FB' }}>{clampText(poll.title, 58)}</div>
      {lead ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 21, color: '#9AA4B8' }}>
          {clampText(optionLabel(lead, poll.options.indexOf(lead)), 16)}
          <div style={{ display: 'flex', padding: '4px 12px', borderRadius: 999, background: poll.accent, color: '#111', fontWeight: 800 }}>
            {formatPercent(lead.votes, total)}
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', fontSize: 21, color: poll.accent, fontWeight: 800 }}>
          {compactNumber(poll.totalVoters)} votes
        </div>
      )}
    </div>
  );
}

function render(page: Page, polls: Poll[]) {
  const now = Date.now();
  const top = [...polls].sort((a, b) => trendScore(b, now) - trendScore(a, now)).slice(0, 3);
  const votes = polls.reduce((s, p) => s + p.totalVoters, 0);
  const live = polls.filter((p) => !isClosed(p, now)).length;
  // Fewer polls to list → a bigger, lower heading, so the card never looks empty.
  const headSize = [84, 80, 72, 62][top.length];
  const headTop = [90, 70, 46, 26][top.length];
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        padding: 56,
        background: BG,
        backgroundImage: `radial-gradient(circle at 0% 0%, ${page.accent}38, transparent 50%), radial-gradient(circle at 100% 100%, #13880833, transparent 45%)`,
        fontFamily: 'Jakarta, NotoDeva',
        color: '#fff',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Brand accent={page.accent} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 22, color: '#9AA4B8' }}>
          <div style={{ display: 'flex', width: 12, height: 12, borderRadius: 99, background: '#22C55E' }} />
          {live} live {live === 1 ? 'poll' : 'polls'} · {compactNumber(votes)} votes
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', marginTop: headTop }}>
        <div style={{ display: 'flex', fontSize: 20, color: page.accent, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 3 }}>{page.kicker}</div>
        <div style={{ display: 'flex', fontSize: headSize, fontWeight: 800, lineHeight: 1.05, marginTop: 6, letterSpacing: -1.5 }}>{page.heading}</div>
        <div style={{ display: 'flex', fontSize: 25, color: '#9AA4B8', marginTop: 10 }}>{page.sub}</div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: top.length < 3 ? 34 : 24, flex: 1 }}>
        {top.map((p) => (
          <PollRow key={p.id} poll={p} />
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', fontSize: 24, color: '#9AA4B8', fontWeight: 800 }}>{host}</div>
        <div style={{ display: 'flex', padding: '12px 26px', borderRadius: 999, background: '#FF9933', color: '#111', fontSize: 24, fontWeight: 800 }}>
          Vote now →
        </div>
      </div>
    </div>
  );
}

/** Builds the card for a list page; `found` is false when there is nothing real to show. */
export async function buildSiteCard(key: string): Promise<{ element: React.ReactElement; found: boolean }> {
  const page = pageFor(key) || pageFor('home')!;
  let polls: Poll[] = [];
  try {
    polls = await page.load();
  } catch (e) {
    console.error('site card: could not load polls', key, e);
  }
  // Unknown keys and empty tags/categories get a short cache, so a new tag's card fills in soon.
  return { element: render(page, polls), found: !!pageFor(key) && (key === 'home' || polls.length > 0) };
}
