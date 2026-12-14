// src/pages/mypolls.tsx — creator dashboard
import React, { useCallback, useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import {
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Skeleton,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import LockIcon from '@mui/icons-material/LockOutlined';
import LockOpenIcon from '@mui/icons-material/LockOpenOutlined';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import DownloadIcon from '@mui/icons-material/FileDownloadOutlined';
import CommentIcon from '@mui/icons-material/ChatBubbleOutlineRounded';
import CommentsOffIcon from '@mui/icons-material/CommentsDisabledOutlined';
import { useAuth } from '../services/authService';
import { deletePoll, getMyPolls, setCommentsOff, setPollClosed } from '../services/pollService';
import { useSnackbar } from '../context/SnackbarContext';
import ShareButton from '../components/ShareButton';
import Countdown from '../components/Countdown';
import type { Poll } from '../types/poll';
import { POLL_TYPE_LABELS } from '../types/poll';
import { compactNumber, formatPercent, isClosed, optionLabel, totalVotes } from '../lib/pollUtils';

const Stat: React.FC<{ label: string; value: string | number }> = ({ label, value }) => (
  <Paper sx={{ p: 2.5, borderRadius: 4 }}>
    <Typography variant="body2" color="text.secondary">
      {label}
    </Typography>
    <Typography variant="h4" fontWeight={800}>
      {value}
    </Typography>
  </Paper>
);

const exportCsv = (poll: Poll) => {
  const total = totalVotes(poll);
  const rows = [['Option', 'Votes', 'Percent'], ...poll.options.map((o, i) => [optionLabel(o, i), String(o.votes), formatPercent(o.votes, total)])];
  const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `${poll.url}-results.csv`;
  a.click();
};

const MyPolls: React.FC = () => {
  const { user, loading, googleSignIn } = useAuth();
  const { showMessage } = useSnackbar();
  const [polls, setPolls] = useState<Poll[] | null>(null);
  const [toDelete, setToDelete] = useState<Poll | null>(null);

  const load = useCallback(() => {
    if (user) getMyPolls(user.uid).then(setPolls).catch(() => setPolls([]));
  }, [user]);
  useEffect(load, [load]);

  const toggleClosed = async (p: Poll) => {
    try {
      await setPollClosed(p.id, !isClosed(p));
      showMessage(isClosed(p) ? 'Poll reopened' : 'Poll closed', 'success');
      load();
    } catch (e: any) {
      showMessage(e.message, 'error');
    }
  };

  const toggleComments = async (p: Poll) => {
    try {
      await setCommentsOff(p.id, !p.commentsOff);
      showMessage(p.commentsOff ? 'Comments turned on' : 'Comments turned off', 'success');
      load();
    } catch (e: any) {
      showMessage(e.message, 'error');
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deletePoll(toDelete);
      setPolls((ps) => ps?.filter((p) => p.id !== toDelete.id) ?? null);
      showMessage('Poll deleted', 'success');
    } catch (e: any) {
      showMessage(e.message, 'error');
    }
    setToDelete(null);
  };

  if (!loading && !user) {
    return (
      <Container maxWidth="sm" sx={{ py: 10, textAlign: 'center' }}>
        <Typography variant="h4" mb={1}>
          Your polls live here
        </Typography>
        <Typography color="text.secondary" mb={3}>
          Sign in to see results, close polls and share them.
        </Typography>
        <Button variant="contained" onClick={googleSignIn}>
          Sign in with Google
        </Button>
      </Container>
    );
  }

  const votes = polls?.reduce((s, p) => s + p.totalVoters, 0) ?? 0;
  const active = polls?.filter((p) => !isClosed(p)).length ?? 0;
  const best = polls?.reduce<Poll | null>((b, p) => (!b || p.totalVoters > b.totalVoters ? p : b), null);

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 3, md: 5 } }}>
      <Head>
        <title>My polls | Indian Votes</title>
        <meta name="robots" content="noindex" />
      </Head>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={2}>
        <Typography variant="h3" component="h1">
          My polls
        </Typography>
        <Button component={Link} href="/create" variant="contained" startIcon={<AddIcon />}>
          New poll
        </Button>
      </Box>

      <Box display="grid" gridTemplateColumns={{ xs: '1fr 1fr', md: 'repeat(4, 1fr)' }} gap={2} mb={4}>
        <Stat label="Polls" value={polls?.length ?? '–'} />
        <Stat label="Total votes" value={compactNumber(votes)} />
        <Stat label="Active" value={active} />
        <Stat label="Top poll" value={best ? compactNumber(best.totalVoters) : '–'} />
      </Box>

      {polls === null ? (
        Array.from({ length: 3 }, (_, i) => <Skeleton key={i} variant="rounded" height={120} sx={{ mb: 2, borderRadius: 4 }} />)
      ) : polls.length === 0 ? (
        <Paper sx={{ p: 6, textAlign: 'center', borderRadius: 4 }}>
          <Typography variant="h6">You haven&apos;t created any polls yet</Typography>
          <Typography color="text.secondary" mb={2}>
            Your first poll takes less than a minute.
          </Typography>
          <Button component={Link} href="/create" variant="contained" startIcon={<AddIcon />}>
            Create a poll
          </Button>
        </Paper>
      ) : (
        <Box display="flex" flexDirection="column" gap={2}>
          {polls.map((p) => {
            const total = totalVotes(p);
            const closed = isClosed(p);
            return (
              <Paper key={p.id} sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 4, borderLeft: `4px solid ${p.accent}` }}>
                <Box display="flex" gap={2} flexWrap={{ xs: 'wrap', md: 'nowrap' }}>
                  <Box flex={1} minWidth={0}>
                    <Box display="flex" gap={1} flexWrap="wrap" mb={1}>
                      <Chip size="small" label={POLL_TYPE_LABELS[p.type]} />
                      <Chip size="small" label={p.category} variant="outlined" />
                      {p.mod === 'hidden' ? (
                        <Tooltip title={p.modReason || 'Breaks the community guidelines'}>
                          <Chip size="small" color="error" label="Removed" />
                        </Tooltip>
                      ) : closed ? (
                        <Chip size="small" icon={<LockIcon />} label="Closed" />
                      ) : (
                        <Chip size="small" color="success" variant="outlined" label="Active" />
                      )}
                      <Countdown endsAt={closed ? null : p.endsAt} />
                    </Box>
                    <Typography variant="h6" component={Link} href={`/${p.url}`} sx={{ '&:hover': { textDecoration: 'underline' } }}>
                      {p.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {p.totalVoters.toLocaleString('en-IN')} {p.totalVoters === 1 ? 'voter' : 'voters'}{p.createdAt ? ` · created ${new Date(p.createdAt).toLocaleDateString('en-IN')}` : ''}
                    </Typography>
                  </Box>
                  <Box width={{ xs: '100%', md: 320 }} display="flex" flexDirection="column" gap={0.75}>
                    {p.options.slice(0, 4).map((o, i) => (
                      <Box key={o.id} display="flex" alignItems="center" gap={1}>
                        {o.imageUrl && <Box component="img" src={o.imageUrl} alt="" sx={{ width: 22, height: 22, borderRadius: 1, objectFit: 'cover', flexShrink: 0 }} />}
                        <Typography variant="body2" noWrap sx={{ width: 110, flexShrink: 0 }}>
                          {optionLabel(o, i)}
                        </Typography>
                        <Box flex={1} height={6} borderRadius={3} bgcolor="rgba(255,255,255,.08)" overflow="hidden">
                          <Box height="100%" width={formatPercent(o.votes, total)} bgcolor={p.accent} />
                        </Box>
                        <Typography variant="body2" fontWeight={700} width={42} textAlign="right">
                          {formatPercent(o.votes, total)}
                        </Typography>
                      </Box>
                    ))}
                    {p.options.length > 4 && (
                      <Typography variant="caption" color="text.secondary">
                        +{p.options.length - 4} more
                      </Typography>
                    )}
                  </Box>
                </Box>
                <Box display="flex" justifyContent="flex-end" gap={0.5} mt={1.5} flexWrap="wrap">
                  <ShareButton poll={p} size="small" />
                  <Tooltip title="Open poll">
                    <IconButton component={Link} href={`/${p.url}`} aria-label="Open poll">
                      <OpenInNewIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Download results (CSV)">
                    <IconButton onClick={() => exportCsv(p)} aria-label="Download results">
                      <DownloadIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title={closed ? 'Reopen voting' : 'Close voting now'}>
                    <IconButton onClick={() => toggleClosed(p)} aria-label={closed ? 'Reopen poll' : 'Close poll'}>
                      {closed ? <LockOpenIcon fontSize="small" /> : <LockIcon fontSize="small" />}
                    </IconButton>
                  </Tooltip>
                  <Tooltip title={p.commentsOff ? 'Turn comments on' : 'Turn comments off'}>
                    <IconButton onClick={() => toggleComments(p)} aria-label={p.commentsOff ? 'Turn comments on' : 'Turn comments off'}>
                      {p.commentsOff ? <CommentsOffIcon fontSize="small" /> : <CommentIcon fontSize="small" />}
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Delete poll">
                    <IconButton onClick={() => setToDelete(p)} aria-label="Delete poll" color="error">
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Paper>
            );
          })}
        </Box>
      )}

      <Dialog open={!!toDelete} onClose={() => setToDelete(null)}>
        <DialogTitle>Delete this poll?</DialogTitle>
        <DialogContent>
          <Typography>
            &ldquo;{toDelete?.title}&rdquo; and all of its votes and images will be permanently deleted. Shared links will stop working.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setToDelete(null)} color="inherit">
            Cancel
          </Button>
          <Button onClick={confirmDelete} color="error" variant="contained">
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default MyPolls;
