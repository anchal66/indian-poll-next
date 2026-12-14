// Embeddable poll widget: <iframe src="https://www.indianvotes.com/embed/<slug>">
import React, { useEffect, useState } from 'react';
import { GetServerSideProps } from 'next';
import Head from 'next/head';
import { Box, Typography } from '@mui/material';
import { subscribePoll } from '../../services/pollService';
import { fetchPollByUrl } from '../../lib/firestoreRest';
import { useAuth } from '../../services/authService';
import PollVoting from '../../components/PollVoting';
import Countdown from '../../components/Countdown';
import type { Poll } from '../../types/poll';
import { SITE_URL } from '../../lib/pollUtils';

const EmbedPoll: React.FC<{ poll: Poll }> = ({ poll: initial }) => {
  const [poll, setPoll] = useState(initial);
  const [error, setError] = useState('');
  const { user } = useAuth();
  useEffect(() => subscribePoll(initial.id, setPoll), [initial.id]);

  const openFull = () => window.open(`${SITE_URL}/${poll.url}?utm_source=embed`, '_blank', 'noopener');

  return (
    <>
      <Head>
        <title>{poll.title}</title>
        <meta name="robots" content="noindex" />
        <style>{'body{background:transparent !important;background-image:none !important}'}</style>
      </Head>
      <Box sx={{ p: 2, m: 0.5, borderRadius: 4, bgcolor: '#131A2A', border: '1px solid rgba(255,255,255,.08)', borderTop: `4px solid ${poll.accent}` }}>
        <Box display="flex" justifyContent="space-between" alignItems="flex-start" gap={1}>
          <Typography variant="h6" component="h1" lineHeight={1.25}>
            {poll.title}
          </Typography>
          <Countdown endsAt={poll.endsAt} closed={poll.closed} />
        </Box>
        <Box mt={2}>
          <PollVoting dense poll={poll} uid={user?.uid ?? null} onRequireSignIn={openFull} onError={setError} />
        </Box>
        {error && (
          <Typography color="error" variant="body2" mt={1}>
            {error}
          </Typography>
        )}
        <Typography variant="caption" color="text.secondary" display="block" mt={1.5} textAlign="right">
          <a href={`${SITE_URL}/${poll.url}?utm_source=embed`} target="_blank" rel="noopener">
            Powered by <b style={{ color: '#FF9933' }}>IndianVotes</b> ↗
          </a>
        </Typography>
      </Box>
    </>
  );
};

export const getServerSideProps: GetServerSideProps = async ({ params, res }) => {
  try {
    const poll = await fetchPollByUrl(params?.url as string);
    if (!poll || poll.mod === 'hidden') return { notFound: true };
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=300');
    return { props: { poll } };
  } catch {
    return { notFound: true };
  }
};

export default EmbedPoll;
