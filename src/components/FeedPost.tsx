// One poll as a social-feed post: who asked it, the question, and voting right in the feed.
import React, { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import Link from 'next/link';
import { Avatar, Box, Button, IconButton, Tooltip, Typography, alpha } from '@mui/material';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import ChatIcon from '@mui/icons-material/ChatBubbleOutlineRounded';
import ArrowIcon from '@mui/icons-material/ArrowForwardRounded';
import HowToVoteIcon from '@mui/icons-material/HowToVoteRounded';
import type { Poll, PollOption } from '../types/poll';
import { POLL_TYPE_LABELS, categorySlug } from '../types/poll';
import { optionLabel, pollUrl, tagPath, timeAgo } from '../lib/pollUtils';
import PollVoting from './PollVoting';
import Countdown from './Countdown';
import ShareButton from './ShareButton';
import ShareDialog from './ShareDialog';
import ShareIcon from './ShareIcon';
import FeedComments, { type FeedCommentsHandle } from './FeedComments';
import MoreText from './MoreText';
import { profilePath } from '../lib/profileUtils';

interface Props {
  poll: Poll;
  user: User | null | undefined;
  onRequireSignIn: () => void;
  onVoted?: (poll: Poll, options: PollOption[]) => void;
  onError?: (message: string) => void;
}

const actionSx = {
  color: 'text.secondary',
  fontWeight: 600,
  '&:hover': { color: 'text.primary', bgcolor: 'rgba(255,255,255,.04)' },
};

const FeedPost: React.FC<Props> = ({ poll, user, onRequireSignIn, onVoted, onError }) => {
  const comments = useRef<FeedCommentsHandle>(null);
  const [commentCount, setCommentCount] = useState(0);
  // What the reader just voted for: drives the "ask your friends" prompt.
  const [picked, setPicked] = useState<string[] | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  // Relative time only after mount, so server and client HTML match.
  const [ago, setAgo] = useState('');
  useEffect(() => {
    if (poll.createdAt) setAgo(timeAgo(poll.createdAt));
  }, [poll.createdAt]);

  const href = `/${poll.url}`;
  const name = poll.creatorName || 'Someone in India';
  const author = poll.creatorUid ? profilePath(poll.creatorUid) : '';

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
        <Avatar
          component={author ? Link : 'div'}
          href={author}
          aria-label={author ? `${name}'s profile` : undefined}
          src={poll.creatorPhoto || undefined}
          alt=""
          sx={{ width: 40, height: 40, bgcolor: alpha(poll.accent, 0.25), color: poll.accent }}
        >
          {poll.creatorName ? poll.creatorName[0].toUpperCase() : <HowToVoteIcon fontSize="small" />}
        </Avatar>
        <Box minWidth={0} flex={1}>
          <Typography fontWeight={700} lineHeight={1.3} noWrap>
            {author ? (
              <Box component={Link} href={author} sx={{ '&:hover': { textDecoration: 'underline' } }}>
                {name}
              </Box>
            ) : (
              name
            )}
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
        <MoreText color="text.secondary" mt={0.75} lines={3} sx={{ whiteSpace: 'pre-line' }}>
          {poll.description}
        </MoreText>
      )}
      {poll.tags.length > 0 && (
        <Box display="flex" flexWrap="wrap" columnGap={1.25} mt={0.75}>
          {poll.tags.slice(0, 5).map((t) => (
            <Box key={t} component={Link} href={tagPath(t)} sx={{ color: '#7DB4FF', fontSize: 14, fontWeight: 600, '&:hover': { textDecoration: 'underline' } }}>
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
          onVoted={(opts) => {
            setPicked(opts.map((o) => optionLabel(o, poll.options.findIndex((x) => x.id === o.id))));
            onVoted?.(poll, opts);
          }}
          onError={onError}
        />
      </Box>

      {picked && (
        <Box
          mt={1.5}
          p={1.5}
          display="flex"
          alignItems="center"
          gap={1.25}
          flexWrap="wrap"
          sx={{
            borderRadius: 3,
            bgcolor: alpha(poll.accent, 0.1),
            border: `1px solid ${alpha(poll.accent, 0.3)}`,
            animation: 'iv-pop .4s ease-out',
          }}
        >
          <Typography variant="body2" sx={{ flex: '1 1 180px' }}>
            🎉 You picked <b>{picked.join(', ')}</b>. What will your friends pick?
          </Typography>
          <Box display="flex" gap={0.75} alignItems="center">
            <Button
              size="small"
              variant="contained"
              component="a"
              href={`https://wa.me/?text=${encodeURIComponent(
                `I voted "${picked.join(', ')}" on "${poll.title}" 🗳️ What's your pick?\n${pollUrl(poll.url, 'whatsapp')}`,
              )}`}
              target="_blank"
              rel="noopener"
              startIcon={<WhatsAppIcon />}
              sx={{ background: '#25D366', color: '#fff', '&:hover': { background: '#1ebe5b' } }}
            >
              Ask on WhatsApp
            </Button>
            <Tooltip title="More ways to share">
              <IconButton size="small" onClick={() => setShareOpen(true)} aria-label="More ways to share" sx={{ border: '1px solid rgba(255,255,255,.16)' }}>
                <ShareIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
      )}
      {shareOpen && <ShareDialog open={shareOpen} onClose={() => setShareOpen(false)} poll={poll} votedFor={picked || undefined} />}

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
