// One poll as a social-feed post: who asked it, the question, and voting right in the feed.
import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import Link from 'next/link';
import { Avatar, Box, Button, Typography, alpha } from '@mui/material';
import ChatIcon from '@mui/icons-material/ChatBubbleOutlineRounded';
import ArrowIcon from '@mui/icons-material/ArrowForwardRounded';
import HowToVoteIcon from '@mui/icons-material/HowToVoteRounded';
import type { Poll, PollOption } from '../types/poll';
import { POLL_TYPE_LABELS, categorySlug } from '../types/poll';
import { timeAgo } from '../lib/pollUtils';
import PollVoting from './PollVoting';
import Countdown from './Countdown';
import ShareButton from './ShareButton';
import FeedComments, { type FeedCommentsHandle } from './FeedComments';

interface Props {
  poll: Poll;
  user: User | null | undefined;
  onRequireSignIn: () => void;
  onVoted?: (poll: Poll, options: PollOption[]) => void;
  onError?: (message: string) => void;
  /** Clicking a #tag filters the feed instead of navigating. */
  onTag?: (tag: string) => void;
}

const actionSx = {
  color: 'text.secondary',
  fontWeight: 600,
  '&:hover': { color: 'text.primary', bgcolor: 'rgba(255,255,255,.04)' },
};

const FeedPost: React.FC<Props> = ({ poll, user, onRequireSignIn, onVoted, onError, onTag }) => {
  const comments = useRef<FeedCommentsHandle>(null);
  const [commentCount, setCommentCount] = useState(0);
  // Relative time only after mount, so server and client HTML match.
  const [ago, setAgo] = useState('');
  useEffect(() => {
    if (poll.createdAt) setAgo(timeAgo(poll.createdAt));
  }, [poll.createdAt]);

  const href = `/${poll.url}`;
  const name = poll.creatorName || 'Someone in India';

  return (
    <Box
      component="article"
      sx={{
        bgcolor: 'background.paper',
        border: '1px solid rgba(255,255,255,.06)',
        borderRadius: { xs: 0, sm: 4 },
        borderInline: { xs: 0, sm: '1px solid rgba(255,255,255,.06)' },
        px: { xs: 2, sm: 2.5 },
        pt: 2,
        pb: 1,
        // Skip layout/paint work for posts far off screen.
        contentVisibility: 'auto',
        containIntrinsicSize: 'auto 560px',
      }}
    >
      <Box display="flex" alignItems="center" gap={1.25} mb={1.5}>
        <Avatar src={poll.creatorPhoto || undefined} alt="" sx={{ width: 40, height: 40, bgcolor: alpha(poll.accent, 0.25), color: poll.accent }}>
          {poll.creatorName ? poll.creatorName[0].toUpperCase() : <HowToVoteIcon fontSize="small" />}
        </Avatar>
        <Box minWidth={0} flex={1}>
          <Typography fontWeight={700} lineHeight={1.3} noWrap>
            {name}
            {ago && (
              <Typography component="span" color="text.secondary" fontWeight={500}>
                {' · '}
                {ago}
              </Typography>
            )}
          </Typography>
          <Typography variant="body2" color="text.secondary" lineHeight={1.3} noWrap>
            <Box component={Link} href={`/category/${categorySlug(poll.category)}`} sx={{ color: poll.accent, fontWeight: 700, '&:hover': { textDecoration: 'underline' } }}>
              {poll.category}
            </Box>
            {' · '}
            {POLL_TYPE_LABELS[poll.type]}
          </Typography>
        </Box>
        <Countdown endsAt={poll.endsAt} closed={poll.closed} />
      </Box>

      <Typography
        component={Link}
        href={href}
        variant="h6"
        display="block"
        sx={{ fontSize: { xs: 18, sm: 19 }, lineHeight: 1.35, fontWeight: 700, '&:hover': { color: poll.accent } }}
      >
        {poll.title}
      </Typography>
      {poll.description && (
        <Typography
          color="text.secondary"
          mt={0.75}
          sx={{ display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', whiteSpace: 'pre-line' }}
        >
          {poll.description}
        </Typography>
      )}
      {poll.tags.length > 0 && (
        <Box display="flex" flexWrap="wrap" columnGap={1.25} mt={0.75}>
          {poll.tags.slice(0, 5).map((t) => (
            <Box
              key={t}
              component="button"
              type="button"
              onClick={() => onTag?.(t)}
              sx={{ all: 'unset', cursor: 'pointer', color: '#7DB4FF', fontSize: 14, fontWeight: 600, '&:hover': { textDecoration: 'underline' } }}
            >
              #{t}
            </Box>
          ))}
        </Box>
      )}

      {poll.imageUrl && (
        <Box component={Link} href={href} display="block" mt={1.5} sx={{ borderRadius: 3, overflow: 'hidden', bgcolor: '#0e1422' }}>
          <Box component="img" src={poll.imageUrl} alt="" loading="lazy" sx={{ width: '100%', maxHeight: 360, objectFit: 'cover', display: 'block' }} />
        </Box>
      )}

      <Box mt={2}>
        <PollVoting
          dense
          quickVote
          poll={poll}
          uid={user?.uid ?? null}
          onRequireSignIn={onRequireSignIn}
          onVoted={(opts) => onVoted?.(poll, opts)}
          onError={onError}
        />
      </Box>

      <Box display="flex" alignItems="center" gap={0.5} mt={1.5} pt={0.75} mx={-1} sx={{ borderTop: '1px solid rgba(255,255,255,.06)' }}>
        <Button size="small" color="inherit" startIcon={<ChatIcon />} onClick={() => comments.current?.focus()} sx={actionSx}>
          {commentCount > 0 ? commentCount.toLocaleString('en-IN') : 'Comment'}
        </Button>
        <ShareButton poll={poll} action />
        <Box flex={1} />
        <Button component={Link} href={href} size="small" color="inherit" endIcon={<ArrowIcon />} sx={actionSx}>
          Full results
        </Button>
      </Box>

      <Box pb={1}>
        <FeedComments ref={comments} poll={poll} user={user} onSignIn={onRequireSignIn} onError={(m) => onError?.(m)} onCount={setCommentCount} />
      </Box>
    </Box>
  );
};

export default FeedPost;
