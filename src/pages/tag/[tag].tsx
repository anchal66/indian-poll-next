// Hashtag page, e.g. /tag/ipl: every poll with that tag as a live feed. Shareable and indexable.
import React, { useEffect, useMemo, useState } from 'react';
import type { GetStaticPaths, GetStaticProps } from 'next';
import Head from 'next/head';
import Link from 'next/link';
import { Box, Breadcrumbs, Button, Chip, Container, IconButton, Tooltip, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import FeedPost from '../../components/FeedPost';
import ShareIcon from '../../components/ShareIcon';
import { subscribePolls } from '../../services/pollService';
import { useAuth } from '../../services/authService';
import { useSnackbar } from '@/context/SnackbarContext';
import { fetchPollsByTag } from '../../lib/firestoreRest';
import { compactNumber, SITE_NAME, SITE_URL, siteCardPath, TAG_RE, tagPath, trendScore } from '../../lib/pollUtils';
import type { Poll } from '../../types/poll';

interface Props {
  tag: string;
  polls: Poll[];
  generatedAt: number;
}

const TagPage: React.FC<Props> = ({ tag, polls: initialPolls, generatedAt }) => {
  const { user, googleSignIn } = useAuth();
  const { showMessage } = useSnackbar();
  // Live vote counts; the order stays as served (hottest first).
  const [live, setLive] = useState<Map<string, Poll>>(new Map());
  useEffect(() => subscribePolls((all) => setLive(new Map(all.map((p) => [p.id, p])))), []);
  const polls = initialPolls.map((p) => live.get(p.id) || p);

  const url = `${SITE_URL}${tagPath(tag)}`;
  const votes = polls.reduce((s, p) => s + p.totalVoters, 0);
  const lead = initialPolls[0];
  const description = `${initialPolls.length} ${initialPolls.length === 1 ? 'poll' : 'polls'} about #${tag} with ${compactNumber(votes)} votes${
    lead ? ` — “${lead.title}” and more` : ''
  }. Vote and see what India thinks, live.`.slice(0, 300);
  const title = `#${tag} Polls – Vote & See What India Thinks | ${SITE_NAME}`;
  const image = `${SITE_URL}${siteCardPath(`tag-${tag}`)}`;

  // Tags that show up alongside this one, most common first.
  const related = useMemo(() => {
    const m = new Map<string, number>();
    initialPolls.forEach((p) => p.tags.forEach((t) => t !== tag && m.set(t, (m.get(t) || 0) + 1)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([t]) => t);
  }, [initialPolls, tag]);

  const shareText = `What does India think about #${tag}? Vote on these polls 🗳️`;
  const share = async () => {
    const link = `${url}?utm_source=share&utm_medium=tag`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `#${tag} polls`, text: shareText, url: link });
      } catch {
        /* closed the share sheet */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      showMessage('Link copied', 'success');
    } catch {
      showMessage('Could not copy — please copy it manually.', 'error');
    }
  };

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: `#${tag}`, item: url },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `#${tag} polls`,
      description,
      url,
      keywords: [tag, ...related].join(', '),
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: initialPolls.slice(0, 50).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE_URL}/${p.url}`, name: p.title })),
      },
    },
  ];

  return (
    <>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={url} />
        <meta key="og:title" property="og:title" content={`#${tag} polls · What does India think?`} />
        <meta key="og:description" property="og:description" content={description} />
        <meta key="og:url" property="og:url" content={url} />
        <meta key="og:image" property="og:image" content={image} />
        <meta key="og:image:type" property="og:image:type" content="image/jpeg" />
        <meta key="og:image:width" property="og:image:width" content="1200" />
        <meta key="og:image:height" property="og:image:height" content="630" />
        <meta key="og:image:alt" property="og:image:alt" content={`Trending #${tag} polls on ${SITE_NAME}`} />
        <meta key="twitter:title" name="twitter:title" content={`#${tag} polls · What does India think?`} />
        <meta key="twitter:description" name="twitter:description" content={description} />
        <meta key="twitter:image" name="twitter:image" content={image} />
        <meta key="twitter:image:alt" name="twitter:image:alt" content={`Trending #${tag} polls on ${SITE_NAME}`} />
        <meta name="keywords" content={[tag, `${tag} poll`, `${tag} opinion poll india`, ...related].join(', ')} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      </Head>

      <Container maxWidth={false} sx={{ maxWidth: 680, py: { xs: 3, md: 5 } }}>
        <Breadcrumbs sx={{ mb: 2 }}>
          <Link href="/">Home</Link>
          <Typography color="text.primary">#{tag}</Typography>
        </Breadcrumbs>

        <Box display="flex" alignItems="flex-start" justifyContent="space-between" gap={2}>
          <Box minWidth={0}>
            <Typography variant="h2" component="h1" sx={{ fontSize: { xs: 36, md: 48 }, color: '#7DB4FF', wordBreak: 'break-word' }}>
              #{tag}
            </Typography>
            <Typography color="text.secondary" mt={0.5}>
              {initialPolls.length} {initialPolls.length === 1 ? 'poll' : 'polls'} · {compactNumber(votes)} votes · updated live
            </Typography>
          </Box>
          <Box display="flex" gap={0.5} flexShrink={0} mt={1}>
            <Tooltip title="Share on WhatsApp">
              <IconButton
                component="a"
                href={`https://wa.me/?text=${encodeURIComponent(`${shareText}\n${url}?utm_source=whatsapp&utm_medium=tag`)}`}
                target="_blank"
                rel="noopener"
                aria-label="Share on WhatsApp"
                sx={{ color: '#25D366', border: '1px solid rgba(37,211,102,.35)' }}
              >
                <WhatsAppIcon />
              </IconButton>
            </Tooltip>
            <Button variant="outlined" color="inherit" startIcon={<ShareIcon />} onClick={share}>
              Share
            </Button>
          </Box>
        </Box>

        <Button component={Link} href={`/create?tag=${tag}`} variant="contained" startIcon={<AddIcon />} sx={{ mt: 2.5 }}>
          Ask a #{tag} question
        </Button>

        <Box display="flex" flexDirection="column" gap={{ xs: 1, sm: 2 }} mt={3} mx={{ xs: -2, sm: 0 }}>
          {polls.map((p) => (
            <FeedPost
              key={p.id}
              poll={p}
              user={user}
              onRequireSignIn={googleSignIn}
              onError={(m) => showMessage(m, 'error')}
            />
          ))}
        </Box>

        {related.length > 0 && (
          <>
            <Typography variant="h6" component="h2" mt={6} mb={1.5}>
              Related tags
            </Typography>
            <Box display="flex" gap={1} flexWrap="wrap">
              {related.map((t) => (
                <Chip key={t} label={`#${t}`} component={Link} href={tagPath(t)} clickable variant="outlined" />
              ))}
            </Box>
          </>
        )}
        <Typography variant="caption" color="text.secondary" display="block" mt={4}>
          Updated {new Date(generatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
        </Typography>
      </Container>
    </>
  );
};

export const getStaticPaths: GetStaticPaths = async () => ({ paths: [], fallback: 'blocking' });

export const getStaticProps: GetStaticProps<Props> = async ({ params }) => {
  const raw = String(params?.tag || '');
  const tag = raw.toLowerCase();
  if (!TAG_RE.test(tag)) return { notFound: true, revalidate: 300 };
  // One URL per tag: /tag/IPL → /tag/ipl.
  if (raw !== tag) return { redirect: { destination: tagPath(tag), permanent: true } };
  let polls: Poll[] = [];
  try {
    polls = await fetchPollsByTag(tag);
  } catch (e) {
    console.error('tag page: could not load polls', tag, e);
    // Don't cache an error as "not found": try again shortly.
    return { notFound: true, revalidate: 30 };
  }
  if (!polls.length) return { notFound: true, revalidate: 300 };
  const now = Date.now();
  polls.sort((a, b) => trendScore(b, now) - trendScore(a, now));
  return { props: { tag, polls, generatedAt: now }, revalidate: 120 };
};

export default TagPage;
