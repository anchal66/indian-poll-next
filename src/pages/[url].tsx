import React, { useEffect, useState } from 'react';
import type { GetStaticPaths, GetStaticProps } from 'next';
import Head from 'next/head';
import Link from 'next/link';
import { Avatar, Box, Breadcrumbs, Button, Chip, Container, Paper, Typography, alpha } from '@mui/material';
import IosShareIcon from '@mui/icons-material/IosShare';
import LockIcon from '@mui/icons-material/LockOutlined';
import BarChartIcon from '@mui/icons-material/BarChart';
import { useAuth } from '../services/authService';
import { subscribePoll } from '../services/pollService';
import { fetchPollByUrl, fetchPollsByCategory } from '../lib/firestoreRest';
import PollCard from '../components/PollCard';
import { useSnackbar } from '@/context/SnackbarContext';
import PollVoting from '../components/PollVoting';
import ShareDialog from '../components/ShareDialog';
import Countdown from '../components/Countdown';
import Confetti from '../components/Confetti';
import type { Poll, PollOption } from '../types/poll';
import { POLL_TYPE_LABELS, categorySlug } from '../types/poll';
import { formatPercent, isClosed, ogImageUrl, optionLabel, SITE_NAME, SITE_URL, totalVotes } from '../lib/pollUtils';

interface PollPageProps {
  poll: Poll;
  related: Poll[];
}

/** One-sentence, server-rendered summary of the results (great for search snippets). */
const resultsSummary = (poll: Poll) => {
  const total = totalVotes(poll);
  const closed = isClosed(poll);
  const options = poll.options.map(optionLabel).join(', ');
  if (!(poll.resultsVisibility === 'always' || closed) || total === 0) {
    return `Options: ${options}. ${poll.totalVoters} ${poll.totalVoters === 1 ? 'person has' : 'people have'} voted so far.`;
  }
  const lead = [...poll.options].sort((a, b) => b.votes - a.votes)[0];
  return `${closed ? 'Final result' : 'Live result'}: "${optionLabel(lead, poll.options.indexOf(lead))}" ${closed ? 'won' : 'leads'} with ${formatPercent(lead.votes, total)} of the vote from ${poll.totalVoters.toLocaleString('en-IN')} ${poll.totalVoters === 1 ? 'voter' : 'voters'}. Options: ${options}.`;
};

const PollPage: React.FC<PollPageProps> = ({ poll: initialPoll, related }) => {
  const { user, googleSignIn } = useAuth();
  const { showMessage } = useSnackbar();
  const [poll, setPoll] = useState<Poll>(initialPoll);
  const [shareOpen, setShareOpen] = useState(false);
  const [votedFor, setVotedFor] = useState<string[] | undefined>();
  const [confetti, setConfetti] = useState(0);

  // Real-time results.
  useEffect(() => {
    setPoll(initialPoll);
    return subscribePoll(initialPoll.id, setPoll);
  }, [initialPoll]);

  const handleVoted = (options: PollOption[]) => {
    setConfetti(Date.now());
    showMessage('Your vote is in! 🎉', 'success');
    setVotedFor(options.map((o) => optionLabel(o, poll.options.findIndex((x) => x.id === o.id))));
    setTimeout(() => setShareOpen(true), 1100);
  };

  const pageUrl = `${SITE_URL}/${poll.url}`;
  const ogImage = `${SITE_URL}${ogImageUrl(poll.url, 'card', poll.totalVoters)}`;
  const summary = resultsSummary(poll);
  const description = `${poll.description ? `${poll.description.slice(0, 120).trim()} – ` : ''}${summary}`.slice(0, 300);
  const resultsPublic = poll.resultsVisibility === 'always' || isClosed(poll);
  const isCreator = !!user && user.uid === poll.creatorUid;
  const votes = totalVotes(poll);

  const breadcrumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: `${poll.category} polls`, item: `${SITE_URL}/category/${categorySlug(poll.category)}` },
      { '@type': 'ListItem', position: 3, name: poll.title, item: pageUrl },
    ],
  };

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'QAPage',
    mainEntity: {
      '@type': 'Question',
      name: poll.title,
      text: poll.description || poll.title,
      url: pageUrl,
      ...(poll.createdAt ? { dateCreated: new Date(poll.createdAt).toISOString() } : {}),
      author: { '@type': 'Person', name: poll.creatorName || SITE_NAME },
      answerCount: poll.options.length,
      suggestedAnswer: poll.options.map((o, i) => ({
        '@type': 'Answer',
        text: optionLabel(o, i),
        url: `${pageUrl}#option-${i + 1}`,
        author: { '@type': 'Organization', name: SITE_NAME },
        ...(resultsPublic ? { upvoteCount: o.votes } : {}),
        ...(o.imageUrl ? { image: o.imageUrl } : {}),
      })),
      interactionStatistic: {
        '@type': 'InteractionCounter',
        interactionType: { '@type': 'VoteAction' },
        userInteractionCount: votes,
      },
    },
  };

  return (
    <>
      <Head>
        <title>{`${poll.title} – Vote & See Live Results | ${SITE_NAME}`}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={pageUrl} />
        <meta property="og:title" content={poll.title} />
        <meta property="og:description" content={description} />
        <meta property="og:image" content={ogImage} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content={`Live results: ${poll.title}`} />
        <meta property="og:url" content={pageUrl} />
        <meta property="og:type" content="article" />
        <meta property="og:site_name" content={SITE_NAME} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={poll.title} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content={ogImage} />
        {poll.tags.length > 0 && <meta name="keywords" content={poll.tags.join(', ')} />}
        {poll.createdAt > 0 && <meta property="article:published_time" content={new Date(poll.createdAt).toISOString()} />}
        <meta property="article:section" content={poll.category} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }} />
      </Head>
      <Confetti fire={confetti} />

      <Container maxWidth="md" sx={{ py: { xs: 2, md: 4 } }}>
        <Breadcrumbs sx={{ mb: 2, fontSize: 14 }}>
          <Link href="/">Home</Link>
          <Link href={`/category/${categorySlug(poll.category)}`}>{poll.category}</Link>
          <Typography color="text.secondary" fontSize={14} noWrap sx={{ maxWidth: { xs: 160, sm: 360 } }}>
            {poll.title}
          </Typography>
        </Breadcrumbs>
        <Paper sx={{ overflow: 'hidden', borderRadius: 5, borderTop: `4px solid ${poll.accent}` }}>
          {poll.imageUrl && (
            <Box sx={{ position: 'relative', aspectRatio: { xs: '16 / 10', sm: '21 / 9' }, bgcolor: '#0e1422' }}>
              <Box component="img" src={poll.imageUrl} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
              <Box sx={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, transparent 40%, #131A2A 100%)' }} />
            </Box>
          )}
          <Box p={{ xs: 2.5, sm: 4 }} pt={poll.imageUrl ? { xs: 1, sm: 1 } : { xs: 3, sm: 4 }}>
            <Box display="flex" gap={1} flexWrap="wrap" mb={2}>
              <Chip size="small" label={POLL_TYPE_LABELS[poll.type]} sx={{ bgcolor: alpha(poll.accent, 0.18), color: poll.accent }} />
              <Chip size="small" label={poll.category} variant="outlined" component={Link} href={`/category/${categorySlug(poll.category)}`} clickable />
              <Countdown endsAt={poll.endsAt} closed={poll.closed} />
              {poll.requireSignIn && <Chip size="small" icon={<LockIcon />} label="Verified voters only" variant="outlined" />}
            </Box>

            <Typography variant="h3" component="h1" sx={{ fontSize: { xs: 28, sm: 38 }, lineHeight: 1.15 }}>
              {poll.title}
            </Typography>

            {(poll.creatorName || poll.createdAt > 0) && (
              <Box display="flex" alignItems="center" gap={1} mt={1.5}>
                {poll.creatorName && <Avatar src={poll.creatorPhoto} sx={{ width: 24, height: 24 }}>{poll.creatorName[0]}</Avatar>}
                <Typography variant="body2" color="text.secondary">
                  {poll.creatorName ? `by ${poll.creatorName}` : ''}
                  {poll.creatorName && poll.createdAt ? ' · ' : ''}
                  {poll.createdAt ? new Date(poll.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}
                </Typography>
              </Box>
            )}

            {poll.description && (
              <Typography color="text.secondary" sx={{ whiteSpace: 'pre-line', mt: 2, fontSize: 17 }}>
                {poll.description}
              </Typography>
            )}

            <Typography variant="body2" color="text.secondary" mt={2}>
              {summary}
            </Typography>

            <Box mt={3}>
              <PollVoting
                poll={poll}
                uid={user?.uid ?? null}
                isCreator={isCreator}
                onRequireSignIn={googleSignIn}
                onVoted={handleVoted}
                onError={(m) => showMessage(m, 'error')}
              />
            </Box>
          </Box>

          <Box
            px={{ xs: 2.5, sm: 4 }}
            py={2}
            display="flex"
            alignItems="center"
            justifyContent="space-between"
            gap={1}
            flexWrap="wrap"
            sx={{ borderTop: '1px solid rgba(255,255,255,0.06)', bgcolor: 'rgba(255,255,255,0.02)' }}
          >
            <Box display="flex" gap={0.75} flexWrap="wrap">
              {poll.tags.map((t) => (
                <Chip key={t} size="small" label={`#${t}`} variant="outlined" component={Link} href={`/?q=${encodeURIComponent(t)}`} clickable />
              ))}
            </Box>
            <Box display="flex" gap={1}>
              {isCreator && (
                <Button component={Link} href="/mypolls" color="inherit" startIcon={<BarChartIcon />}>
                  Manage
                </Button>
              )}
              <Button variant="contained" startIcon={<IosShareIcon />} onClick={() => setShareOpen(true)}>
                Share poll
              </Button>
            </Box>
          </Box>
        </Paper>

        {related.length > 0 && (
          <Box mt={6}>
            <Typography variant="h5" component="h2" mb={2}>
              More {poll.category.toLowerCase()} polls
            </Typography>
            <Box display="grid" gridTemplateColumns={{ xs: '1fr', sm: '1fr 1fr' }} gap={2}>
              {related.map((p) => (
                <PollCard key={p.id} poll={p} />
              ))}
            </Box>
          </Box>
        )}

        <Box textAlign="center" mt={6}>
          <Typography color="text.secondary" mb={1.5}>
            Got a question for India?
          </Typography>
          <Button component={Link} href="/create" variant="outlined" color="inherit">
            Create your own poll — it&apos;s free
          </Button>
        </Box>
      </Container>

      <ShareDialog open={shareOpen} onClose={() => setShareOpen(false)} poll={poll} votedFor={votedFor} />
    </>
  );
};

export const getStaticPaths: GetStaticPaths = async () => ({ paths: [], fallback: 'blocking' });

// Incremental static regeneration: pages are served from cache and refreshed every 30s;
// the client then subscribes to live results.
export const getStaticProps: GetStaticProps<PollPageProps> = async ({ params }) => {
  const url = String(params?.url || '');
  try {
    const poll = await fetchPollByUrl(url);
    if (!poll) return { notFound: true, revalidate: 30 };
    let related: Poll[] = [];
    try {
      related = (await fetchPollsByCategory(poll.category, 30))
        .filter((p) => p.id !== poll.id)
        .sort((a, b) => b.totalVoters - a.totalVoters)
        .slice(0, 4);
    } catch {
      /* related polls are optional */
    }
    return { props: { poll, related }, revalidate: 30 };
  } catch (e) {
    console.error('Failed to load poll', url, e);
    return { notFound: true, revalidate: 10 };
  }
};

export default PollPage;
