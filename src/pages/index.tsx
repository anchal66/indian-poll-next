import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Head from 'next/head';
import { useRouter } from 'next/router';
import type { GetStaticProps } from 'next';
import { fetchAllPolls } from '../lib/firestoreRest';
import { Box, Button, Chip, Container, InputAdornment, Skeleton, Tab, Tabs, TextField, Typography } from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import AddIcon from '@mui/icons-material/Add';
import WhatshotIcon from '@mui/icons-material/WhatshotOutlined';
import { subscribePolls } from '../services/pollService';
import PollCard from '../components/PollCard';
import type { Poll } from '../types/poll';
import { CATEGORIES, categorySlug } from '../types/poll';
import { compactNumber, isClosed, SITE_NAME, SITE_URL } from '../lib/pollUtils';

type Sort = 'trending' | 'new' | 'ending' | 'top';

const trendScore = (p: Poll, now: number) => {
  const hours = Math.max(0, (now - (p.createdAt || 0)) / 3600e3);
  return (p.totalVoters + 1) / Math.pow(hours + 2, 1.4) + (isClosed(p, now) ? -1e6 : 0);
};

const DESCRIPTION =
  "Create free polls in seconds — text, multiple-choice, image and This-or-That polls with live results and share cards made for WhatsApp, Instagram and X. India's home for opinion polls on elections, cricket, Bollywood, business and more.";

interface HomeProps {
  initialPolls: Poll[];
  generatedAt: number;
}

const Home: React.FC<HomeProps> = ({ initialPolls, generatedAt }) => {
  const router = useRouter();
  const [polls, setPolls] = useState<Poll[] | null>(initialPolls?.length ? initialPolls : null);
  // Stable clock during hydration so server and client sort identically.
  const [now, setNow] = useState(generatedAt);
  useEffect(() => setNow(Date.now()), [polls]);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [sort, setSort] = useState<Sort>('trending');

  useEffect(() => {
    if (!router.isReady) return;
    if (typeof router.query.category === 'string') setCategory(router.query.category);
    if (typeof router.query.q === 'string') setSearch(router.query.q);
  }, [router.isReady, router.query.category, router.query.q]);

  useEffect(
    () =>
      subscribePolls(setPolls, (e) => {
        console.error(e);
        setError('Could not load polls right now.');
        setPolls([]);
      }),
    [],
  );

  const filtered = useMemo(() => {
    if (!polls) return null;
    const q = search.trim().toLowerCase();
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
    return list.sort(cmp[sort]);
  }, [polls, search, category, sort, now]);

  const totalVoters = polls?.reduce((s, p) => s + p.totalVoters, 0) ?? 0;
  const usedCategories = useMemo(() => {
    const set = new Set(polls?.map((p) => p.category));
    return ['All', ...CATEGORIES.filter((c) => set.has(c))];
  }, [polls]);

  return (
    <>
      <Head>
        <title>{`${SITE_NAME} | Create & share polls — India's opinion platform`}</title>
        <meta name="description" content={DESCRIPTION} />
        <link rel="canonical" href={SITE_URL} />
        <meta key="og:title" property="og:title" content={`${SITE_NAME} | India's opinion platform`} />
        <meta key="og:description" property="og:description" content={DESCRIPTION} />
        <meta key="og:url" property="og:url" content={SITE_URL} />
        <meta key="twitter:title" name="twitter:title" content={`${SITE_NAME} | India's opinion platform`} />
        <meta key="twitter:description" name="twitter:description" content={DESCRIPTION} />
        <meta name="robots" content="index, follow, max-image-preview:large" />
        <meta key="og:image" property="og:image" content={`${SITE_URL}/logo.png`} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_JSON_LD) }} />
      </Head>

      <Box sx={{ pt: { xs: 6, md: 10 }, pb: { xs: 4, md: 6 }, textAlign: 'center' }}>
        <Container maxWidth="md">
          <Chip icon={<WhatshotIcon />} label={`${compactNumber(totalVoters)} votes cast · ${polls?.length ?? '–'} polls`} sx={{ mb: 3, bgcolor: 'rgba(255,153,51,.12)', color: '#FFB566' }} />
          <Typography variant="h1" sx={{ fontSize: { xs: 40, sm: 56, md: 68 }, lineHeight: 1.05 }}>
            Ask India{' '}
            <Box component="span" sx={{ background: 'linear-gradient(90deg,#FF9933,#FFFFFF 50%,#22C55E)', WebkitBackgroundClip: 'text', color: 'transparent' }}>
              anything.
            </Box>
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 2.5, fontSize: { xs: 17, md: 20 }, maxWidth: 640, mx: 'auto' }}>
            India&apos;s free online poll maker. Create text, image and head-to-head polls with live results — and share cards that look stunning on WhatsApp, Instagram and X.
          </Typography>
          <Box display="flex" gap={1.5} justifyContent="center" mt={4} flexWrap="wrap">
            <Button component={Link} href="/create" variant="contained" size="large" startIcon={<AddIcon />} sx={{ px: 4, py: 1.5 }}>
              Create a poll
            </Button>
            <Button href="#explore" variant="outlined" color="inherit" size="large" sx={{ px: 4, py: 1.5 }}>
              Explore polls
            </Button>
          </Box>
        </Container>
      </Box>

      <Container maxWidth="lg" id="explore" sx={{ scrollMarginTop: 80 }}>
        <Box display="flex" gap={2} alignItems="center" flexWrap="wrap" justifyContent="space-between" mb={2}>
          <Tabs value={sort} onChange={(_, v) => setSort(v)} variant="scrollable" allowScrollButtonsMobile>
            <Tab value="trending" label="🔥 Trending" />
            <Tab value="new" label="New" />
            <Tab value="ending" label="Ending soon" />
            <Tab value="top" label="Most voted" />
          </Tabs>
          <TextField
            size="small"
            placeholder="Search polls or #tags"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: { xs: '100%', sm: 300 } }}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }}
          />
        </Box>
        <Box display="flex" gap={1} flexWrap="wrap" mb={3}>
          {usedCategories.map((c) => (
            <Chip key={c} label={c} onClick={() => setCategory(c)} color={category === c ? 'primary' : 'default'} variant={category === c ? 'filled' : 'outlined'} />
          ))}
        </Box>

        {error && <Typography color="error">{error}</Typography>}

        <Box display="grid" gridTemplateColumns={{ xs: '1fr', sm: '1fr 1fr', md: '1fr 1fr 1fr' }} gap={2.5}>
          {filtered === null
            ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} variant="rounded" height={320} sx={{ borderRadius: 4 }} />)
            : filtered.map((p) => <PollCard key={p.id} poll={p} />)}
        </Box>
        {filtered && filtered.length === 0 && !error && (
          <Box textAlign="center" py={8}>
            <Typography variant="h6">No polls found</Typography>
            <Typography color="text.secondary" mb={2}>
              Be the first to ask this question.
            </Typography>
            <Button component={Link} href="/create" variant="contained" startIcon={<AddIcon />}>
              Create a poll
            </Button>
          </Box>
        )}

        <Box mt={10} p={{ xs: 3, md: 5 }} borderRadius={5} sx={{ bgcolor: 'rgba(255,255,255,.03)', border: '1px solid rgba(255,255,255,.06)' }}>
          <Typography variant="h4" component="h2" mb={1}>
            Free online poll maker for India
          </Typography>
          <Typography color="text.secondary" mb={4} maxWidth={820}>
            {SITE_NAME} lets anyone create an online poll or opinion survey in seconds and share it on WhatsApp, Instagram, X, Facebook and Telegram. Run election opinion polls, cricket predictions, Bollywood debates or quick This-or-That votes with friends — results update live and every poll gets its own share image.
          </Typography>
          <Box display="grid" gridTemplateColumns={{ xs: '1fr', sm: '1fr 1fr', md: 'repeat(3,1fr)' }} gap={3}>
            {[
              ['🖼️ Image & This-or-That polls', 'Upload pictures for every option and let people vote visually.'],
              ['📊 Real-time results', 'Results update live as votes come in — no refresh needed.'],
              ['📲 Made for sharing', 'Auto-generated cards for WhatsApp, Instagram stories, X, Facebook & LinkedIn.'],
              ['⏱️ Deadlines & hidden results', 'Close polls automatically and reveal results only when you choose.'],
              ['🔒 Fair voting', 'Optional Google sign-in for one-person-one-vote polls.'],
              ['🧩 Embed anywhere', 'Drop a live poll into your blog or website with one line of code.'],
            ].map(([t, d]) => (
              <Box key={t}>
                <Typography fontWeight={700} mb={0.5}>
                  {t}
                </Typography>
                <Typography color="text.secondary" variant="body2">
                  {d}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>

        <Box mt={6}>
          <Typography variant="h5" component="h2" mb={2}>
            Browse polls by category
          </Typography>
          <Box display="flex" gap={1} flexWrap="wrap">
            {CATEGORIES.map((c) => (
              <Chip key={c} label={`${c} polls`} component={Link} href={`/category/${categorySlug(c)}`} clickable variant="outlined" />
            ))}
          </Box>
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
