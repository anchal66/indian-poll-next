import React, { useEffect, useState } from 'react';
import type { GetStaticPaths, GetStaticProps } from 'next';
import Head from 'next/head';
import Link from 'next/link';
import { Avatar, Box, Breadcrumbs, Button, Chip, Container, Paper, Typography, alpha } from '@mui/material';
import IosShareIcon from '../components/ShareIcon';
import BarChartIcon from '@mui/icons-material/BarChart';
import { useAuth } from '../services/authService';
import { hasUserVoted, subscribeGeo, subscribePoll } from '../services/pollService';
import { fetchComments, fetchGeoStats, fetchPollByUrl, fetchPollsByCategory, fetchPollVector, fetchSimilarPolls } from '../lib/firestoreRest';
import { normalizeComment, type PollComment } from '../services/commentService';
import { biggestSplit, summarizeGeo, type GeoStats } from '../lib/geo';
import PollDiscussion from '../components/PollDiscussion';
import PlaceResults from '../components/PlaceResults';
import PollCard from '../components/PollCard';
import { useSnackbar } from '@/context/SnackbarContext';
import PollVoting from '../components/PollVoting';
import ShareDialog from '../components/ShareDialog';
import Countdown from '../components/Countdown';
import Confetti from '../components/Confetti';
import type { Poll, PollOption } from '../types/poll';
import { POLL_TYPE_LABELS, categorySlug } from '../types/poll';
import RemovedPoll from '../components/RemovedPoll';
import { canSeeResults, formatPercent, isClosed, isHidden, removedPollStub, previewImageUrl, optionLabel, SITE_NAME, SITE_URL, tagPath, totalVotes } from '../lib/pollUtils';
import { profilePath } from '../lib/profileUtils';

interface PollPageProps {
  poll: Poll;
  related: Poll[];
  geo: GeoStats;
  comments: PollComment[];
}

/** The visible one-liner: who leads (or won), when results are public. The options are already on the page. */
const resultsHeadline = (poll: Poll) => {
  const total = totalVotes(poll);
  const closed = isClosed(poll);
  if (!(poll.resultsVisibility === 'always' || closed) || total === 0) return '';
  const lead = [...poll.options].sort((a, b) => b.votes - a.votes)[0];
  return `${closed ? 'Final result' : 'Live result'}: “${optionLabel(lead, poll.options.indexOf(lead))}” ${closed ? 'won' : 'leads'} with ${formatPercent(lead.votes, total)} of the vote.`;
};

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

const PollPage: React.FC<PollPageProps> = ({ poll: initialPoll, related, geo: initialGeo, comments }) => {
  const { user, googleSignIn } = useAuth();
  const { showMessage } = useSnackbar();
  const [poll, setPoll] = useState<Poll>(initialPoll);
  const [geo, setGeo] = useState<GeoStats>(initialGeo);
  const [share, setShare] = useState<{ format?: 'states'; message?: string } | null>(null);
  const [votedFor, setVotedFor] = useState<string[] | undefined>();
  const [confetti, setConfetti] = useState(0);
  const [voted, setVoted] = useState(false);
  const [voteVersion, setVoteVersion] = useState(0);

  // Real-time results, overall and by place.
  useEffect(() => {
    setPoll(initialPoll);
    return subscribePoll(initialPoll.id, setPoll);
  }, [initialPoll]);
  useEffect(() => {
    setGeo(initialGeo);
    return subscribeGeo(initialPoll.id, setGeo);
  }, [initialPoll.id, initialGeo]);
  useEffect(() => {
    setVoted(hasUserVoted(poll, user?.uid ?? null));
  }, [poll, user]);

  const handleVoted = (options: PollOption[]) => {
    setVoted(true);
    setVoteVersion((v) => v + 1);
    setConfetti(Date.now());
    showMessage('Your vote is in! 🎉', 'success');
    setVotedFor(options.map((o) => optionLabel(o, poll.options.findIndex((x) => x.id === o.id))));
    setTimeout(() => setShare({}), 1100);
  };

  const pageUrl = `${SITE_URL}/${poll.url}`;
  // JPEG version of the share card for link previews (small enough for WhatsApp).
  // One stable preview link per poll, so crawlers almost always hit the CDN cache (see SHARE_IMAGE_CACHE).
  const ogImage = `${SITE_URL}${previewImageUrl(poll.url)}`;
  const summary = resultsSummary(poll);
  const description = `${poll.description ? `${poll.description.slice(0, 120).trim()} – ` : ''}${summary}`.slice(0, 300);
  const resultsPublic = poll.resultsVisibility === 'always' || isClosed(poll);
  const isCreator = !!user && user.uid === poll.creatorUid;
  const votes = totalVotes(poll);
  // Same rule as the results bars: sides and places are shown once this viewer may see results.
  const showSides = canSeeResults(poll, voted, isCreator) && (resultsPublic || voted || isCreator);
  const places = summarizeGeo(geo, poll.options.length);
  const hasPlaces = places.states.length > 0 || places.countries.length > 1;
  const placeSplit = resultsPublic ? biggestSplit(poll, places.states.length >= 2 ? places.states : places.countries) : null;
  const topComments = [...comments].sort((a, b) => b.likes - a.likes).slice(0, 10);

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
      ...(comments.length
        ? {
            commentCount: comments.length,
            comment: topComments.map((c) => ({
              '@type': 'Comment',
              text: c.text,
              dateCreated: new Date(c.createdAt).toISOString(),
              author: { '@type': 'Person', name: c.name },
              upvoteCount: c.likes,
            })),
          }
        : {}),
    },
  };

  if (isHidden(poll)) return <RemovedPoll reason={poll.modReason || ''} isCreator={isCreator} />;

  return (
    <>
      <Head>
        <title>{`${poll.title} – Vote & See Live Results | ${SITE_NAME}`}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={pageUrl} />
        <meta key="og:title" property="og:title" content={poll.title} />
        <meta key="og:description" property="og:description" content={description} />
        <meta key="og:image" property="og:image" content={ogImage} />
        <meta key="og:image:type" property="og:image:type" content="image/jpeg" />
        <meta key="og:image:width" property="og:image:width" content="1200" />
        <meta key="og:image:height" property="og:image:height" content="630" />
        <meta key="og:image:alt" property="og:image:alt" content={`Live results: ${poll.title}`} />
        <meta key="og:url" property="og:url" content={pageUrl} />
        <meta key="og:type" property="og:type" content="article" />
        <meta key="og:site_name" property="og:site_name" content={SITE_NAME} />
        <meta key="twitter:card" name="twitter:card" content="summary_large_image" />
        <meta key="twitter:title" name="twitter:title" content={poll.title} />
        <meta key="twitter:description" name="twitter:description" content={description} />
        <meta key="twitter:image" name="twitter:image" content={ogImage} />
        {poll.tags.length > 0 && <meta name="keywords" content={poll.tags.join(', ')} />}
        {poll.createdAt > 0 && <meta property="article:published_time" content={new Date(poll.createdAt).toISOString()} />}
        <meta property="article:section" content={poll.category} />
        {poll.tags.map((t) => (
          <meta key={`tag-${t}`} property="article:tag" content={t} />
        ))}
        <meta key="twitter:image:alt" name="twitter:image:alt" content={`Live results: ${poll.title}`} />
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
            </Box>

            <Typography
              variant="h3"
              component="h1"
              sx={{
                // Long questions get a smaller size so they don't fill the whole phone screen.
                fontSize: poll.title.length > 90 ? { xs: 22, sm: 30 } : poll.title.length > 55 ? { xs: 25, sm: 34 } : { xs: 28, sm: 38 },
                lineHeight: 1.2,
                wordBreak: 'break-word',
              }}
            >
              {poll.title}
            </Typography>

            {(poll.creatorName || poll.createdAt > 0) && (
              <Box display="flex" alignItems="center" gap={1} mt={1.5}>
                {poll.creatorName && (
                  <Avatar component={Link} href={profilePath(poll.creatorUid)} aria-label={`${poll.creatorName}'s profile`} src={poll.creatorPhoto} sx={{ width: 24, height: 24 }}>
                    {poll.creatorName[0]}
                  </Avatar>
                )}
                <Typography variant="body2" color="text.secondary">
                  {poll.creatorName && (
                    <>
                      by{' '}
                      <Box component={Link} href={profilePath(poll.creatorUid)} color="text.primary" fontWeight={700} sx={{ '&:hover': { textDecoration: 'underline' } }}>
                        {poll.creatorName}
                      </Box>
                    </>
                  )}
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

            {(resultsHeadline(poll) || placeSplit) && (
              <Typography variant="body2" color="text.secondary" mt={2} sx={{ wordBreak: 'break-word' }}>
                {resultsHeadline(poll)}
                {placeSplit ? ` ${placeSplit}` : ''}
              </Typography>
            )}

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
                <Chip key={t} size="small" label={`#${t}`} variant="outlined" component={Link} href={tagPath(t)} clickable />
              ))}
            </Box>
            <Box display="flex" gap={1}>
              {isCreator && (
                <Button component={Link} href="/mypolls" color="inherit" startIcon={<BarChartIcon />}>
                  Manage
                </Button>
              )}
              <Button variant="contained" startIcon={<IosShareIcon />} onClick={() => setShare({})}>
                Share poll
              </Button>
            </Box>
          </Box>
        </Paper>

        {showSides && (
          <PlaceResults
            poll={poll}
            stats={geo}
            onShare={() =>
              setShare({
                format: 'states',
                message: `${biggestSplit(poll, places.states.length >= 2 ? places.states : places.countries) || 'See how each state voted'} — where does your state stand? 🗳️ "${poll.title}"`,
              })
            }
          />
        )}

        <PollDiscussion poll={poll} user={user} showSides={showSides} initialComments={comments} onSignIn={googleSignIn} voteVersion={voteVersion} />

        {related.length > 0 && (
          <Box mt={6}>
            <Typography variant="h5" component="h2" mb={2}>
              More {poll.category.toLowerCase()} polls
            </Typography>
            <Box display="grid" gridTemplateColumns={{ xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }} gap={2}>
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

      <ShareDialog
        open={!!share}
        onClose={() => setShare(null)}
        poll={poll}
        votedFor={votedFor}
        hasPlaces={hasPlaces && showSides}
        initialFormat={share?.format}
        initialMessage={share?.message}
      />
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
    // Removed by moderation: the page says so, without any of the poll's content.
    if (isHidden(poll)) return { props: { poll: removedPollStub(poll), related: [], geo: {}, comments: [] }, revalidate: 30 };
    // Related polls: closest in meaning first (stored vectors, no AI call), topped up from the same category.
    let related: Poll[] = [];
    try {
      const vec = await fetchPollVector(poll.id);
      if (vec) related = (await fetchSimilarPolls(vec, { limit: 4, excludeId: poll.id })).filter((s) => s.similarity >= 0.6).map((s) => s.poll);
    } catch {
      /* fall back to category */
    }
    if (related.length < 4) {
      try {
        const seen = new Set([poll.id, ...related.map((p) => p.id)]);
        related = [
          ...related,
          ...(await fetchPollsByCategory(poll.category, 30)).filter((p) => !seen.has(p.id)).sort((a, b) => b.totalVoters - a.totalVoters),
        ].slice(0, 4);
      } catch {
        /* related polls are optional */
      }
    }
    // Results by place and the latest comments are optional extras: the page still renders without them.
    const [geo, comments] = await Promise.all([
      fetchGeoStats(poll.id).catch(() => ({}) as GeoStats),
      fetchComments(poll.id, 50)
        .then((rows) => rows.map((r) => normalizeComment(r.id, r)))
        .catch(() => [] as PollComment[]),
    ]);
    return { props: { poll, related, geo, comments }, revalidate: 30 };
  } catch (e) {
    console.error('Failed to load poll', url, e);
    return { notFound: true, revalidate: 10 };
  }
};

export default PollPage;
