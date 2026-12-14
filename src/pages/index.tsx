import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Head from 'next/head';
import { useRouter } from 'next/router';
import type { GetStaticProps } from 'next';
import { fetchAllPolls } from '../lib/firestoreRest';
import { Avatar, Box, Button, ButtonBase, Chip, CircularProgress, Collapse, Container, IconButton, InputAdornment, InputBase, Skeleton, Tab, Tabs, TextField, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import AddIcon from '@mui/icons-material/Add';
import WhatshotIcon from '@mui/icons-material/WhatshotOutlined';
import NewIcon from '@mui/icons-material/AutoAwesomeOutlined';
import TimerIcon from '@mui/icons-material/TimerOutlined';
import TrophyIcon from '@mui/icons-material/EmojiEventsOutlined';
import ListIcon from '@mui/icons-material/FormatListBulletedRounded';
import ImageIcon from '@mui/icons-material/ImageOutlined';
import VersusIcon from '@mui/icons-material/CompareArrowsRounded';
import CloseIcon from '@mui/icons-material/CloseRounded';
import { subscribePolls } from '../services/pollService';
import { useAuth } from '../services/authService';
import { useMe } from '../context/ProfileContext';
import { useSnackbar } from '@/context/SnackbarContext';
import FeedPost from '../components/FeedPost';
import { SEARCH_EVENT } from '../components/MobileNav';
import type { Poll } from '../types/poll';
import { CATEGORIES, categorySlug } from '../types/poll';
import { compactNumber, isClosed, SITE_NAME, SITE_URL, siteCardPath, tagPath, trendScore } from '../lib/pollUtils';

type Sort = 'trending' | 'new' | 'ending' | 'top';

// `short` is used on phones, where four full labels don't fit in one row.
const SORTS: { value: Sort; label: string; short: string; Icon: typeof WhatshotIcon }[] = [
  { value: 'trending', label: 'Trending', short: 'Trending', Icon: WhatshotIcon },
  { value: 'new', label: 'Latest', short: 'Latest', Icon: NewIcon },
  { value: 'ending', label: 'Ending soon', short: 'Ending', Icon: TimerIcon },
  { value: 'top', label: 'Most voted', short: 'Top', Icon: TrophyIcon },
];

const PAGE = 12;

/** How we describe ourselves everywhere: an opinion social network, built on polls. */
const TAGLINE = "India's opinion social media";
const DESCRIPTION =
  "India's opinion social media. Vote on trending polls, see what India thinks live, join the debate in the comments and create free text, image and This-or-That polls to share on WhatsApp, Instagram and X.";

const FEATURES: [string, string][] = [
  ['🖼️', 'Image & This-or-That polls'],
  ['📊', 'Results update live'],
  ['📲', 'Share cards for WhatsApp, Instagram & X'],
  ['⏱️', 'Deadlines & hidden results'],
  ['🔒', 'One-person-one-vote with Google sign-in'],
  ['🧩', 'Embed a live poll on any website'],
];

const panelSx = {
  bgcolor: 'background.paper',
  border: '1px solid rgba(255,255,255,.06)',
  borderRadius: 4,
  p: 2.5,
} as const;

/** The "Ask India anything" pitch: a side card on wide screens, a post in the feed on small ones. */
const Intro: React.FC<{ heading: 'h1' | 'h2'; votes: number; polls?: number; onClose?: () => void }> = ({ heading, votes, polls, onClose }) => (
  <Box sx={{ ...panelSx, position: 'relative', overflow: 'hidden', background: 'linear-gradient(160deg, rgba(255,153,51,.16), rgba(19,26,42,1) 45%, rgba(34,197,94,.10))' }}>
    {onClose && (
      <ButtonBase onClick={onClose} aria-label="Hide" sx={{ position: 'absolute', top: 10, right: 10, borderRadius: '50%', p: 0.5, color: 'text.secondary' }}>
        <CloseIcon fontSize="small" />
      </ButtonBase>
    )}
    <Typography component={heading} sx={{ fontSize: 30, fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.03em' }}>
      Ask India{' '}
      <Box component="span" sx={{ background: 'linear-gradient(90deg,#FF9933,#FFFFFF 55%,#22C55E)', WebkitBackgroundClip: 'text', color: 'transparent' }}>
        anything.
      </Box>
    </Typography>
    <Typography color="text.secondary" variant="body2" mt={1.25} lineHeight={1.6}>
      India&apos;s opinion social media. Vote on what everyone&apos;s talking about, see live results, join the debate — or ask your own question in seconds.
    </Typography>
    <Box display="flex" gap={2} mt={2}>
      <Box>
        <Typography fontWeight={800} fontSize={20}>{compactNumber(votes)}</Typography>
        <Typography variant="caption" color="text.secondary">votes cast</Typography>
      </Box>
      <Box>
        <Typography fontWeight={800} fontSize={20}>{polls ?? '–'}</Typography>
        <Typography variant="caption" color="text.secondary">live polls</Typography>
      </Box>
    </Box>
    <Button component={Link} href="/create" variant="contained" fullWidth startIcon={<AddIcon />} sx={{ mt: 2, py: 1.1 }}>
      Create a poll
    </Button>
  </Box>
);

interface HomeProps {
  initialPolls: Poll[];
  generatedAt: number;
}

const Home: React.FC<HomeProps> = ({ initialPolls, generatedAt }) => {
  const router = useRouter();
  const { user, googleSignIn } = useAuth();
  const me = useMe();
  const { showMessage } = useSnackbar();
  const [polls, setPolls] = useState<Poll[] | null>(initialPolls?.length ? initialPolls : null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [sort, setSort] = useState<Sort>('trending');
  const [limit, setLimit] = useState(PAGE);
  const [question, setQuestion] = useState('');
  const [introHidden, setIntroHidden] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const mobileSearch = useRef<HTMLInputElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const feedTop = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!router.isReady) return;
    if (typeof router.query.category === 'string') setCategory(router.query.category);
    if (typeof router.query.q === 'string') setSearch(router.query.q);
    if (router.query.search) openSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady, router.query.category, router.query.q, router.query.search]);

  // Phone search: the bottom bar's Search tab opens the box at the top of the feed.
  const openSearch = () => {
    setSearchOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => mobileSearch.current?.focus(), 250);
  };
  useEffect(() => {
    const on = () => openSearch();
    window.addEventListener(SEARCH_EVENT, on);
    return () => window.removeEventListener(SEARCH_EVENT, on);
  }, []);

  useEffect(
    () =>
      subscribePolls(setPolls, (e) => {
        console.error(e);
        setError('Could not load polls right now.');
        setPolls([]);
      }),
    [],
  );

  // The feed's order is fixed when the filters change or polls are added/removed — not on every vote,
  // so a post never jumps away right after you vote on it. Vote counts still update live.
  const idsKey = useMemo(() => (polls ? polls.map((p) => p.id).sort().join() : ''), [polls]);
  const [firstOrder, setFirstOrder] = useState(true);
  useEffect(() => setFirstOrder(false), []);
  const order = useMemo(() => {
    if (!polls) return null;
    // Stable clock during hydration so server and client sort identically.
    const now = firstOrder ? generatedAt : Date.now();
    const q = search.trim().toLowerCase().replace(/^#/, '');
    let list = polls.filter(
      (p) =>
        (category === 'All' || p.category === category) &&
        (!q || p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q) || p.tags.some((t) => t.includes(q))),
    );
    if (sort === 'ending') list = list.filter((p) => p.endsAt && !isClosed(p, now));
    const cmp: Record<Sort, (a: Poll, b: Poll) => number> = {
      trending: (a, b) => trendScore(b, now) - trendScore(a, now),
      new: (a, b) => b.createdAt - a.createdAt,
      ending: (a, b) => (a.endsAt || 0) - (b.endsAt || 0),
      top: (a, b) => b.totalVoters - a.totalVoters,
    };
    return list.sort(cmp[sort]).map((p) => p.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, search, category, sort, polls === null]);

  const byId = useMemo(() => new Map((polls || []).map((p) => [p.id, p])), [polls]);
  const feed = order ? order.map((id) => byId.get(id)).filter((p): p is Poll => !!p) : null;
  const shown = feed?.slice(0, limit) ?? null;
  const hasMore = !!feed && feed.length > limit;

  // New filter → back to the first page.
  useEffect(() => setLimit(PAGE), [search, category, sort]);

  // Infinite scroll.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && setLimit((l) => l + PAGE), { rootMargin: '1200px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, limit]);

  // What's trending right now, for search engines (from the server-rendered snapshot).
  const trendingLd = useMemo(() => {
    const top = [...(initialPolls || [])].sort((a, b) => trendScore(b, generatedAt) - trendScore(a, generatedAt)).slice(0, 20);
    if (!top.length) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Trending polls in India',
      itemListOrder: 'https://schema.org/ItemListOrderDescending',
      numberOfItems: top.length,
      itemListElement: top.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE_URL}/${p.url}`, name: p.title })),
    };
  }, [initialPolls, generatedAt]);

  const totalVoters = polls?.reduce((s, p) => s + p.totalVoters, 0) ?? 0;
  const categoryCounts = useMemo(() => {
    const m = new Map<string, number>();
    polls?.forEach((p) => m.set(p.category, (m.get(p.category) || 0) + 1));
    return m;
  }, [polls]);
  const usedCategories = useMemo(() => ['All', ...CATEGORIES.filter((c) => categoryCounts.has(c))], [categoryCounts]);
  const trendingTags = useMemo(() => {
    const m = new Map<string, { polls: number; votes: number }>();
    polls?.forEach((p) =>
      p.tags.forEach((t) => {
        const e = m.get(t) || { polls: 0, votes: 0 };
        m.set(t, { polls: e.polls + 1, votes: e.votes + p.totalVoters });
      }),
    );
    return [...m.entries()].sort((a, b) => b[1].votes - a[1].votes).slice(0, 6);
  }, [polls]);

  const pick = (fn: () => void) => {
    fn();
    // Back to the top of the feed if the reader has scrolled past it.
    const el = feedTop.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const askQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    router.push(q ? `/create?title=${encodeURIComponent(q.slice(0, 140))}` : '/create');
  };

  const intro = (heading: 'h1' | 'h2', onClose?: () => void) => (
    <Intro heading={heading} votes={totalVoters} polls={polls?.length} onClose={onClose} />
  );
  const inlineIntro = !introHidden && (
    <Box key="intro" display={{ xs: 'block', lg: 'none' }}>
      {intro('h2', () => setIntroHidden(true))}
    </Box>
  );

  const searchField = (inputRef?: React.Ref<HTMLInputElement>, placeholder = 'Search polls or #tags') => (
    <TextField
      size="small"
      fullWidth
      inputRef={inputRef}
      placeholder={placeholder}
      value={search}
      onChange={(e) => setSearch(e.target.value)}
      InputProps={{
        startAdornment: (
          <InputAdornment position="start">
            <SearchIcon />
          </InputAdornment>
        ),
        endAdornment: search ? (
          <InputAdornment position="end">
            <ButtonBase onClick={() => setSearch('')} aria-label="Clear search" sx={{ borderRadius: '50%', p: 0.25 }}>
              <CloseIcon fontSize="small" />
            </ButtonBase>
          </InputAdornment>
        ) : undefined,
        sx: { borderRadius: 999 },
      }}
    />
  );

  return (
    <>
      <Head>
        <title>{`${SITE_NAME} – ${TAGLINE} | Vote, debate & create polls`}</title>
        <meta name="description" content={DESCRIPTION} />
        <link rel="canonical" href={SITE_URL} />
        <meta key="og:title" property="og:title" content={`${SITE_NAME} – ${TAGLINE}`} />
        <meta key="og:description" property="og:description" content={DESCRIPTION} />
        <meta key="og:url" property="og:url" content={SITE_URL} />
        <meta key="twitter:title" name="twitter:title" content={`${SITE_NAME} – ${TAGLINE}`} />
        <meta key="twitter:description" name="twitter:description" content={DESCRIPTION} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta key="og:image" property="og:image" content={`${SITE_URL}${siteCardPath('home')}`} />
        <meta key="og:image:type" property="og:image:type" content="image/jpeg" />
        <meta key="og:image:width" property="og:image:width" content="1200" />
        <meta key="og:image:height" property="og:image:height" content="630" />
        <meta key="og:image:alt" property="og:image:alt" content="Ask India anything — today's trending polls on Indian Votes" />
        <meta key="twitter:image" name="twitter:image" content={`${SITE_URL}${siteCardPath('home')}`} />
        <meta key="twitter:image:alt" name="twitter:image:alt" content="Ask India anything — today's trending polls on Indian Votes" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_JSON_LD) }} />
        {trendingLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(trendingLd) }} />}
      </Head>

      <Container
        maxWidth={false}
        sx={{
          maxWidth: 1240,
          px: { xs: 0, sm: 2, md: 3 },
          py: { xs: 0, sm: 3 },
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0,1fr)', md: '220px minmax(0,1fr)', lg: '230px minmax(0,1fr) 300px' },
          gap: { md: 3 },
          alignItems: 'start',
        }}
      >
        {/* ---------------- Left: search, feeds, topics ---------------- */}
        <Box component="nav" aria-label="Feeds" className="iv-thin-scroll" display={{ xs: 'none', md: 'flex' }} flexDirection="column" gap={2.5} sx={{ position: 'sticky', top: 88, maxHeight: 'calc(100vh - 100px)', pb: 2, pr: 0.5, '& > *': { flexShrink: 0 } }}>
          {searchField(undefined, 'Search polls')}
          <Box display="flex" flexDirection="column" gap={0.25}>
            {SORTS.map(({ value, label, Icon }) => {
              const active = sort === value;
              return (
                <ButtonBase
                  key={value}
                  onClick={() => pick(() => setSort(value))}
                  aria-current={active ? 'page' : undefined}
                  sx={{
                    justifyContent: 'flex-start',
                    gap: 1.5,
                    px: 1.5,
                    py: 1.1,
                    borderRadius: 3,
                    fontSize: 16,
                    fontWeight: active ? 800 : 600,
                    color: active ? 'text.primary' : 'text.secondary',
                    bgcolor: active ? 'rgba(255,153,51,.12)' : 'transparent',
                    '&:hover': { bgcolor: active ? 'rgba(255,153,51,.16)' : 'rgba(255,255,255,.04)', color: 'text.primary' },
                  }}
                >
                  <Icon sx={{ color: active ? 'primary.main' : 'inherit' }} />
                  {label}
                </ButtonBase>
              );
            })}
          </Box>
          <Box>
            <Typography variant="overline" color="text.secondary" fontWeight={700} px={1.5}>
              Topics
            </Typography>
            <Box display="flex" flexDirection="column" gap={0.25} mt={0.5}>
              {usedCategories.map((c) => {
                const active = category === c;
                return (
                  <ButtonBase
                    key={c}
                    onClick={() => pick(() => setCategory(c))}
                    sx={{
                      justifyContent: 'space-between',
                      px: 1.5,
                      py: 0.75,
                      borderRadius: 2.5,
                      fontSize: 14.5,
                      fontWeight: active ? 700 : 500,
                      color: active ? 'primary.main' : 'text.secondary',
                      bgcolor: active ? 'rgba(255,153,51,.08)' : 'transparent',
                      '&:hover': { color: 'text.primary', bgcolor: 'rgba(255,255,255,.04)' },
                    }}
                  >
                    <span>{c === 'All' ? 'All topics' : c}</span>
                    <Typography component="span" variant="caption" color="text.secondary">
                      {c === 'All' ? polls?.length ?? '' : categoryCounts.get(c)}
                    </Typography>
                  </ButtonBase>
                );
              })}
            </Box>
          </Box>
        </Box>

        {/* ---------------- Center: composer + feed ---------------- */}
        <Box component="section" aria-label="Poll feed" id="explore" minWidth={0} sx={{ scrollMarginTop: 80 }}>
          {/* Composer */}
          <Box sx={{ ...panelSx, borderRadius: { xs: 0, sm: 4 }, borderInline: { xs: 0, sm: '1px solid rgba(255,255,255,.06)' }, p: 2 }}>
            <Box component="form" onSubmit={askQuestion} display="flex" alignItems="center" gap={1.5}>
              <Avatar src={(user && me.photo) || undefined} alt="" sx={{ width: 42, height: 42, bgcolor: 'rgba(255,153,51,.18)', color: 'primary.main' }}>
                {user ? me.name[0] : '?'}
              </Avatar>
              <InputBase
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask India a question…"
                inputProps={{ 'aria-label': 'Your poll question', maxLength: 140 }}
                sx={{ flex: 1, minWidth: 0, fontSize: { xs: 16, sm: 18 }, px: 2, py: 1, borderRadius: 999, bgcolor: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.06)' }}
              />
            </Box>
            <Box display="flex" alignItems="center" gap={{ xs: 0, sm: 0.5 }} mt={1.25} pl={{ sm: 6.75 }} ml={{ xs: -0.75, sm: 0 }}>
              {[
                { type: 'single', label: 'Text', Icon: ListIcon, color: '#60A5FA' },
                { type: 'image', label: 'Image', Icon: ImageIcon, color: '#4ADE80' },
                { type: 'versus', label: 'This or That', Icon: VersusIcon, color: '#F472B6' },
              ].map(({ type, label, Icon, color }) => (
                <Button
                  key={type}
                  component={Link}
                  href={`/create?type=${type}${question.trim() ? `&title=${encodeURIComponent(question.trim().slice(0, 140))}` : ''}`}
                  size="small"
                  color="inherit"
                  startIcon={<Icon sx={{ color }} />}
                  sx={{ color: 'text.secondary', fontWeight: 600, minWidth: 0, px: { xs: 0.9, sm: 1.25 }, fontSize: { xs: 13, sm: 14 }, whiteSpace: 'nowrap', '& .MuiButton-startIcon': { mr: 0.6 }, '&:hover': { bgcolor: 'rgba(255,255,255,.05)' } }}
                >
                  {label}
                </Button>
              ))}
              <Box flex={1} />
              <Button variant="contained" size="small" onClick={askQuestion} sx={{ px: 2.5 }}>
                Ask
              </Button>
            </Box>
          </Box>

          {/* Small screens: search, feed tabs and topics */}
          <Collapse in={searchOpen || !!search} sx={{ display: { md: 'none' } }}>
            <Box px={{ xs: 2, sm: 0 }} pt={2}>
              {searchField(mobileSearch)}
            </Box>
          </Collapse>
          <Box ref={feedTop} sx={{ scrollMarginTop: 80 }} />
          <Box
            sx={{
              position: 'sticky',
              top: 64,
              zIndex: 5,
              mt: { xs: 1, md: 2 },
              mb: { xs: 0, sm: 2 },
              bgcolor: 'rgba(11,15,26,.85)',
              backdropFilter: 'blur(14px)',
              borderBottom: '1px solid rgba(255,255,255,.06)',
            }}
          >
            <Tabs value={sort} onChange={(_, v) => setSort(v)} variant="fullWidth" sx={{ minHeight: 48 }}>
              {SORTS.map(({ value, label, short }) => (
                <Tab
                  key={value}
                  value={value}
                  aria-label={label}
                  label={
                    <>
                      <Box component="span" display={{ xs: 'inline', sm: 'none' }}>{short}</Box>
                      <Box component="span" display={{ xs: 'none', sm: 'inline' }}>{label}</Box>
                    </>
                  }
                  sx={{ minHeight: 48, minWidth: 0, px: 0.5, whiteSpace: 'nowrap', fontSize: { xs: 14, sm: 15 } }}
                />
              ))}
            </Tabs>
          </Box>
          <Box display={{ xs: 'flex', md: 'none' }} gap={1} px={{ xs: 2, sm: 0 }} py={1.5} sx={{ overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
            <IconButton
              size="small"
              aria-label="Search polls"
              onClick={() => (searchOpen ? setSearchOpen(false) : openSearch())}
              sx={{ flexShrink: 0, border: '1px solid rgba(255,255,255,.16)', color: searchOpen || search ? 'primary.main' : 'text.secondary' }}
            >
              <SearchIcon fontSize="small" />
            </IconButton>
            {usedCategories.map((c) => (
              <Chip key={c} label={c} onClick={() => setCategory(c)} color={category === c ? 'primary' : 'default'} variant={category === c ? 'filled' : 'outlined'} sx={{ flexShrink: 0 }} />
            ))}
          </Box>

          {(search || category !== 'All') && (
            <Box display="flex" alignItems="center" gap={1} px={{ xs: 2, sm: 0 }} mb={1.5} flexWrap="wrap">
              <Typography variant="body2" color="text.secondary">
                {feed ? `${feed.length} ${feed.length === 1 ? 'poll' : 'polls'}` : 'Polls'}
              </Typography>
              {category !== 'All' && <Chip size="small" label={category} onDelete={() => setCategory('All')} />}
              {search && <Chip size="small" label={`“${search}”`} onDelete={() => setSearch('')} />}
            </Box>
          )}

          {error && (
            <Typography color="error" px={2} mb={2}>
              {error}
            </Typography>
          )}

          <Box display="flex" flexDirection="column" gap={{ xs: 1, sm: 2 }}>
            {shown === null
              ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} variant="rounded" height={420} sx={{ borderRadius: { xs: 0, sm: 4 } }} />)
              : shown.flatMap((p, i) => {
                  const post = (
                    <FeedPost
                      key={p.id}
                      poll={p}
                      user={user}
                      onRequireSignIn={googleSignIn}
                      onError={(m) => showMessage(m, 'error')}
                    />
                  );
                  return i === 2 ? [post, inlineIntro] : [post];
                })}
            {shown && shown.length < 3 && inlineIntro}
          </Box>

          {hasMore && (
            <Box ref={sentinel} display="flex" justifyContent="center" py={4}>
              <CircularProgress size={28} />
            </Box>
          )}
          {feed && feed.length > 0 && !hasMore && (
            <Typography textAlign="center" color="text.secondary" py={5}>
              You&apos;re all caught up ✨{' '}
              <Box component={Link} href="/create" sx={{ color: 'primary.main', fontWeight: 700 }}>
                Ask the next question
              </Box>
            </Typography>
          )}
          {feed && feed.length === 0 && !error && (
            <Box textAlign="center" py={8} px={2}>
              <Typography variant="h6">No polls found</Typography>
              <Typography color="text.secondary" mb={2}>
                Be the first to ask this question.
              </Typography>
              <Button component={Link} href="/create" variant="contained" startIcon={<AddIcon />}>
                Create a poll
              </Button>
            </Box>
          )}
        </Box>

        {/* ---------------- Right: pitch, trending tags, about ---------------- */}
        <Box component="aside" className="iv-thin-scroll" display={{ xs: 'none', lg: 'flex' }} flexDirection="column" gap={2} sx={{ position: 'sticky', top: 88, maxHeight: 'calc(100vh - 100px)', pb: 2, pr: 0.5, '& > *': { flexShrink: 0 } }}>
          {intro('h1')}

          {trendingTags.length > 0 && (
            <Box sx={{ ...panelSx, p: 0, overflow: 'hidden' }}>
              <Typography fontWeight={800} fontSize={18} px={2.5} pt={2} pb={1}>
                Trending in India
              </Typography>
              {trendingTags.map(([t, s]) => (
                <ButtonBase
                  key={t}
                  component={Link}
                  href={tagPath(t)}
                  sx={{ display: 'block', width: '100%', textAlign: 'left', px: 2.5, py: 1, '&:hover': { bgcolor: 'rgba(255,255,255,.04)' } }}
                >
                  <Typography fontWeight={700}>#{t}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {s.polls} {s.polls === 1 ? 'poll' : 'polls'} · {compactNumber(s.votes)} votes
                  </Typography>
                </ButtonBase>
              ))}
              <Box pb={1} />
            </Box>
          )}

          <Box sx={panelSx}>
            <Typography component="h2" fontWeight={800} fontSize={16} mb={1.25}>
              Free online poll maker for India
            </Typography>
            <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, display: 'flex', flexDirection: 'column', gap: 0.9 }}>
              {FEATURES.map(([icon, text]) => (
                <Typography component="li" key={text} variant="body2" color="text.secondary" display="flex" gap={1}>
                  <span aria-hidden>{icon}</span>
                  {text}
                </Typography>
              ))}
            </Box>
          </Box>

          <Typography variant="caption" color="text.secondary" lineHeight={1.9} px={1}>
            {CATEGORIES.map((c, i) => (
              <React.Fragment key={c}>
                {i > 0 && ' · '}
                <Box component={Link} href={`/category/${categorySlug(c)}`} sx={{ '&:hover': { color: 'text.primary', textDecoration: 'underline' } }}>
                  {c} polls
                </Box>
              </React.Fragment>
            ))}
          </Typography>
        </Box>
      </Container>
    </>
  );
};

const SITE_JSON_LD = [
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    alternateName: ['IndianVotes', 'IndianVotes.com'],
    description: DESCRIPTION,
    inLanguage: 'en-IN',
    url: `${SITE_URL}/`,
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  },
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/logo.png`,
    slogan: 'Ask India anything.',
    description: `${TAGLINE}: vote on polls, debate and see what India thinks, live.`,
    sameAs: ['https://github.com/anchal66/indian-poll-next'],
  },
];

// Server-render the feed (refreshed every 60s) so search engines see and follow every poll link.
export const getStaticProps: GetStaticProps<HomeProps> = async () => {
  let initialPolls: Poll[] = [];
  try {
    initialPolls = await fetchAllPolls(300);
  } catch (e) {
    console.error('home: could not load polls', e);
  }
  return { props: { initialPolls, generatedAt: Date.now() }, revalidate: 60 };
};

export default Home;
