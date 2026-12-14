import React from 'react';
import Link from 'next/link';
import { Box, Card, CardActionArea, Chip, Typography, alpha } from '@mui/material';
import HowToVoteIcon from '@mui/icons-material/HowToVoteOutlined';
import type { Poll } from '../types/poll';
import { POLL_TYPE_LABELS } from '../types/poll';
import { compactNumber, formatPercent, isClosed, optionLabel, totalVotes } from '../lib/pollUtils';
import Countdown from './Countdown';
import ShareButton from './ShareButton';

const Mosaic: React.FC<{ poll: Poll }> = ({ poll }) => {
  const imgs = poll.options.filter((o) => o.imageUrl).slice(0, 4);
  if (poll.imageUrl) {
    return <Box component="img" src={poll.imageUrl} alt="" loading="lazy" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />;
  }
  if (imgs.length >= 2) {
    return (
      <Box display="grid" gridTemplateColumns={`repeat(${Math.min(imgs.length, 4)}, 1fr)`} height="100%" gap="2px">
        {imgs.map((o) => (
          <Box key={o.id} component="img" src={o.imageUrl} alt={o.text || ''} loading="lazy" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        ))}
      </Box>
    );
  }
  return (
    <Box
      height="100%"
      display="flex"
      alignItems="flex-end"
      p={2}
      sx={{ background: `linear-gradient(135deg, ${alpha(poll.accent, 0.45)}, ${alpha(poll.accent, 0.05)} 70%)` }}
    >
      <HowToVoteIcon sx={{ fontSize: 44, color: alpha('#fff', 0.85) }} />
    </Box>
  );
};

const PollCard: React.FC<{ poll: Poll }> = ({ poll }) => {
  const total = totalVotes(poll);
  const showBars = poll.resultsVisibility === 'always' || isClosed(poll);
  const top = [...poll.options].sort((a, b) => b.votes - a.votes).slice(0, 2);

  return (
    <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column', borderRadius: 4, transition: 'transform .15s, border-color .15s', '&:hover': { transform: 'translateY(-3px)', borderColor: alpha(poll.accent, 0.5) } }}>
      <CardActionArea component={Link} href={`/${poll.url}`} sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
        <Box sx={{ aspectRatio: '16 / 8', position: 'relative', bgcolor: '#0e1422' }}>
          <Mosaic poll={poll} />
          <Box position="absolute" top={10} left={10} display="flex" gap={0.75}>
            <Chip size="small" label={POLL_TYPE_LABELS[poll.type]} sx={{ bgcolor: 'rgba(0,0,0,.6)', backdropFilter: 'blur(6px)' }} />
          </Box>
        </Box>
        <Box p={2} flex={1} display="flex" flexDirection="column" gap={1.25}>
          <Typography variant="caption" color={poll.accent} fontWeight={700} textTransform="uppercase" letterSpacing="0.06em">
            {poll.category}
          </Typography>
          <Typography variant="h6" lineHeight={1.3} sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
            {poll.title}
          </Typography>
          {showBars && total > 0 && (
            <Box display="flex" flexDirection="column" gap={0.75} mt="auto">
              {top.map((o, i) => (
                <Box key={o.id}>
                  <Box display="flex" justifyContent="space-between" mb={0.25}>
                    <Typography variant="body2" noWrap sx={{ maxWidth: '75%' }}>
                      {optionLabel(o, poll.options.indexOf(o))}
                    </Typography>
                    <Typography variant="body2" fontWeight={700}>
                      {formatPercent(o.votes, total)}
                    </Typography>
                  </Box>
                  <Box height={5} borderRadius={3} bgcolor="rgba(255,255,255,.08)" overflow="hidden">
                    <Box height="100%" width={formatPercent(o.votes, total)} bgcolor={i === 0 ? poll.accent : 'rgba(255,255,255,.4)'} />
                  </Box>
                </Box>
              ))}
            </Box>
          )}
        </Box>
      </CardActionArea>
      <Box px={2} pb={1.5} pt={0.5} display="flex" alignItems="center" justifyContent="space-between" gap={1}>
        <Box display="flex" alignItems="center" gap={1}>
          <Typography variant="body2" color="text.secondary" fontWeight={600}>
            {compactNumber(poll.totalVoters)} votes
          </Typography>
          <Countdown endsAt={poll.endsAt} closed={poll.closed} />
        </Box>
        <ShareButton poll={poll} iconOnly size="small" />
      </Box>
    </Card>
  );
};

export default PollCard;
