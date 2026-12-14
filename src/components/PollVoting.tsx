// src/components/PollVoting.tsx
// Voting + live results for every poll type. Used on the poll page and in the embeddable widget.
import React, { useEffect, useMemo, useState } from 'react';
import { Box, Button, Chip, Typography, alpha, CircularProgress, Tooltip } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked';
import CheckBoxIcon from '@mui/icons-material/CheckBox';
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import LockIcon from '@mui/icons-material/LockOutlined';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOffOutlined';
import type { Poll, PollOption } from '../types/poll';
import VoteConfirm, { skipVoteConfirm } from './VoteConfirm';
import { castVote, getLocalVote, hasUserVoted } from '../services/pollService';
import { canSeeResults, formatPercent, isClosed, isImageOnly, isVisualPoll, leadingOptions, optionLabel, percent, totalVotes } from '../lib/pollUtils';

interface Props {
  poll: Poll;
  uid: string | null;
  isCreator?: boolean;
  onRequireSignIn: () => void;
  onVoted?: (options: PollOption[]) => void;
  onError?: (message: string) => void;
  dense?: boolean;
  /** Preview mode (poll creator): selection works but nothing is saved. */
  preview?: boolean;
  /** Feed mode: single-answer polls are voted on with one tap (no Submit button). */
  quickVote?: boolean;
}

const PollVoting: React.FC<Props> = ({ poll, uid, isCreator = false, onRequireSignIn, onVoted, onError, dense, preview, quickVote }) => {
  const [selected, setSelected] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [voted, setVoted] = useState(false);
  const [myVotes, setMyVotes] = useState<string[]>([]);
  const [showCounts, setShowCounts] = useState(false);
  const [peek, setPeek] = useState(false);
  /** One-tap vote waiting for confirmation. */
  const [confirmId, setConfirmId] = useState<string | null>(null);

  useEffect(() => {
    if (preview) return;
    setVoted(hasUserVoted(poll, uid));
    setMyVotes(getLocalVote(poll.id)?.optionIds || []);
  }, [poll, uid, preview]);

  const closed = isClosed(poll);
  const resultsAllowed = canSeeResults(poll, voted, isCreator);
  const showResults = resultsAllowed && (voted || closed || peek);
  const canVote = !voted && !closed;
  const total = totalVotes(poll);
  const leaders = useMemo(() => leadingOptions(poll), [poll]);
  const multi = poll.type === 'multiple';
  const max = multi ? poll.maxChoices : 1;
  const tapToVote = !!quickVote && !multi && !preview;

  const toggle = (id: string) => {
    if (!canVote) return;
    if (poll.requireSignIn && !uid) {
      onRequireSignIn();
      return;
    }
    setPeek(false);
    if (tapToVote) {
      if (submitting) return;
      if (skipVoteConfirm()) {
        submit([id]);
      } else {
        setSelected([id]);
        setConfirmId(id);
      }
      return;
    }
    if (!multi) {
      setSelected([id]);
      return;
    }
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= max ? [...prev.slice(1), id] : [...prev, id],
    );
  };

  const submit = async (ids: string[] = selected) => {
    if (preview) {
      onError?.('This is a preview — publish the poll to start collecting votes.');
      return;
    }
    if (poll.requireSignIn && !uid) {
      onRequireSignIn();
      return;
    }
    setSubmitting(true);
    try {
      if (tapToVote) setSelected(ids);
      await castVote(poll.id, ids, uid);
      setVoted(true);
      setMyVotes(ids);
      onVoted?.(poll.options.filter((o) => ids.includes(o.id)));
      setSelected([]);
    } catch (e: any) {
      const msg = e?.message || String(e);
      if (/already voted/i.test(msg)) setVoted(true);
      if (tapToVote) setSelected([]);
      onError?.(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const valueLabel = (o: PollOption) =>
    showCounts ? `${o.votes.toLocaleString('en-IN')} vote${o.votes === 1 ? '' : 's'}` : formatPercent(o.votes, total);

  // -------------------------------------------------------------------------------------------
  // Option renderers
  // -------------------------------------------------------------------------------------------

  const textOption = (o: PollOption, index: number) => {
    const imageOnly = isImageOnly(o);
    const isSel = selected.includes(o.id);
    const mine = myVotes.includes(o.id);
    const lead = showResults && leaders.includes(o.id);
    const p = percent(o.votes, total);
    const Icon = multi ? (isSel ? CheckBoxIcon : CheckBoxOutlineBlankIcon) : isSel ? CheckCircleIcon : RadioButtonUncheckedIcon;
    return (
      <Box
        key={o.id}
        component={canVote ? 'button' : 'div'}
        type={canVote ? 'button' : undefined}
        onClick={() => toggle(o.id)}
        aria-pressed={canVote ? isSel : undefined}
        sx={{
          position: 'relative',
          overflow: 'hidden',
          width: '100%',
          textAlign: 'left',
          font: 'inherit',
          color: 'inherit',
          cursor: canVote ? 'pointer' : 'default',
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          px: imageOnly ? 1 : 2,
          py: imageOnly ? 1 : dense ? 1.25 : 1.75,
          borderRadius: 3,
          border: '1.5px solid',
          borderColor: isSel ? poll.accent : mine ? alpha(poll.accent, 0.6) : 'rgba(255,255,255,0.08)',
          backgroundColor: isSel ? alpha(poll.accent, 0.1) : 'rgba(255,255,255,0.02)',
          transition: 'border-color .15s, background-color .15s, transform .1s',
          '&:hover': canVote ? { borderColor: alpha(poll.accent, 0.7) } : undefined,
          '&:active': canVote ? { transform: 'scale(0.995)' } : undefined,
          '&:focus-visible': { outline: `2px solid ${poll.accent}`, outlineOffset: 2 },
        }}
      >
        {showResults && (
          <Box
            className="iv-bar"
            aria-hidden
            sx={{
              position: 'absolute',
              inset: 0,
              width: `${p}%`,
              background: lead
                ? `linear-gradient(90deg, ${alpha(poll.accent, 0.35)}, ${alpha(poll.accent, 0.18)})`
                : 'rgba(255,255,255,0.06)',
            }}
          />
        )}
        {canVote && <Icon sx={{ color: isSel ? poll.accent : 'text.secondary', position: 'relative' }} />}
        {imageOnly ? (
          // Picture-only option: show the image big.
          <Box
            component="img"
            src={o.imageUrl}
            alt={optionLabel(o, index)}
            loading="lazy"
            sx={{
              position: 'relative',
              flex: 1,
              minWidth: 0,
              height: dense ? 140 : { xs: 170, sm: 220 },
              borderRadius: 2.5,
              objectFit: 'cover',
              display: 'block',
            }}
          />
        ) : (
          <>
            {o.imageUrl && (
              // Image + text: the picture acts as an icon.
              <Box
                component="img"
                src={o.imageUrl}
                alt=""
                loading="lazy"
                sx={{ position: 'relative', width: dense ? 40 : 52, height: dense ? 40 : 52, borderRadius: 2, objectFit: 'cover', flexShrink: 0 }}
              />
            )}
            <Typography sx={{ position: 'relative', flex: 1, fontWeight: lead ? 700 : 500 }}>{o.text}</Typography>
          </>
        )}
        {mine && <Chip size="small" label="Your vote" sx={{ position: 'relative', bgcolor: alpha(poll.accent, 0.2) }} />}
        {lead && <EmojiEventsIcon sx={{ position: 'relative', color: '#FFD54A' }} fontSize="small" />}
        {showResults && (
          <Typography sx={{ position: 'relative', fontWeight: 800, minWidth: 48, textAlign: 'right' }}>
            {valueLabel(o)}
          </Typography>
        )}
      </Box>
    );
  };

  const imageOption = (o: PollOption, index: number, tall = false) => {
    const label = optionLabel(o, index);
    const isSel = selected.includes(o.id);
    const mine = myVotes.includes(o.id);
    const lead = showResults && leaders.includes(o.id);
    const p = percent(o.votes, total);
    return (
      <Box
        key={o.id}
        component={canVote ? 'button' : 'div'}
        type={canVote ? 'button' : undefined}
        onClick={() => toggle(o.id)}
        aria-pressed={canVote ? isSel : undefined}
        aria-label={label}
        sx={{
          position: 'relative',
          p: 0,
          font: 'inherit',
          color: 'inherit',
          cursor: canVote ? 'pointer' : 'default',
          borderRadius: 4,
          overflow: 'hidden',
          border: '3px solid',
          borderColor: isSel ? poll.accent : lead ? alpha(poll.accent, 0.8) : 'transparent',
          bgcolor: '#0e1422',
          aspectRatio: tall ? '3 / 4' : '1 / 1',
          width: '100%',
          transition: 'transform .15s, border-color .15s',
          transform: isSel ? 'scale(0.98)' : 'none',
          '&:hover img': canVote ? { transform: 'scale(1.04)' } : undefined,
          '&:focus-visible': { outline: `2px solid ${poll.accent}`, outlineOffset: 2 },
        }}
      >
        {o.imageUrl ? (
          <Box
            component="img"
            src={o.imageUrl}
            alt={label}
            loading="lazy"
            sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', transition: 'transform .3s' }}
          />
        ) : (
          <Box display="flex" alignItems="center" justifyContent="center" height="100%" p={2}>
            <Typography variant="h5" textAlign="center">
              {o.text}
            </Typography>
          </Box>
        )}
        {(o.text || showResults) && (
        <Box
          sx={{
            position: 'absolute',
            inset: 'auto 0 0 0',
            p: 1.5,
            pt: 5,
            background: 'linear-gradient(transparent, rgba(0,0,0,0.85))',
            textAlign: 'left',
          }}
        >
          <Box display="flex" alignItems="center" gap={1}>
            <Typography fontWeight={700} sx={{ flex: 1, textShadow: '0 1px 4px rgba(0,0,0,.6)' }} noWrap>
              {o.text}
            </Typography>
            {showResults && (
              <Typography fontWeight={800} fontSize={tall ? 28 : 20}>
                {valueLabel(o)}
              </Typography>
            )}
          </Box>
          {showResults && (
            <Box mt={0.75} height={6} borderRadius={3} bgcolor="rgba(255,255,255,0.2)" overflow="hidden">
              <Box className="iv-bar" height="100%" width={`${p}%`} bgcolor={lead ? poll.accent : '#fff'} />
            </Box>
          )}
        </Box>
        )}
        <Box position="absolute" top={10} right={10} display="flex" gap={0.5}>
          {lead && (
            <Chip size="small" icon={<EmojiEventsIcon sx={{ color: '#FFD54A !important' }} />} label="Leading" sx={{ bgcolor: 'rgba(0,0,0,.65)' }} />
          )}
          {mine && <Chip size="small" label="Your vote" sx={{ bgcolor: poll.accent, color: '#111' }} />}
          {isSel && <CheckCircleIcon sx={{ color: poll.accent, bgcolor: '#fff', borderRadius: '50%', fontSize: 30 }} />}
        </Box>
      </Box>
    );
  };

  // -------------------------------------------------------------------------------------------

  let body: React.ReactNode;
  if (poll.type === 'versus' && poll.options.length === 2) {
    const [a, b] = poll.options;
    const pa = percent(a.votes, total);
    body = (
      <Box>
        <Box position="relative" display="grid" gridTemplateColumns="1fr 1fr" gap={{ xs: 1, sm: 2 }}>
          {imageOption(a, 0, true)}
          {imageOption(b, 1, true)}
          <Box
            aria-hidden
            sx={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%,-50%)',
              width: { xs: 48, sm: 64 },
              height: { xs: 48, sm: 64 },
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              fontWeight: 900,
              fontSize: { xs: 16, sm: 22 },
              background: `linear-gradient(135deg, ${poll.accent}, #fff)`,
              color: '#111',
              boxShadow: '0 8px 30px rgba(0,0,0,.5)',
              pointerEvents: 'none',
            }}
          >
            VS
          </Box>
        </Box>
        {showResults && (
          <Box mt={2} display="flex" height={14} borderRadius={7} overflow="hidden" aria-label="Head to head result">
            <Box className="iv-bar" width={total ? `${pa}%` : '50%'} bgcolor={poll.accent} />
            <Box className="iv-bar" flex={1} bgcolor="#3B82F6" />
          </Box>
        )}
      </Box>
    );
  } else if (isVisualPoll(poll)) {
    body = (
      <Box display="grid" gridTemplateColumns={{ xs: '1fr 1fr', md: poll.options.length > 4 ? '1fr 1fr 1fr' : '1fr 1fr' }} gap={{ xs: 1, sm: 2 }}>
        {poll.options.map((o, i) => imageOption(o, i))}
      </Box>
    );
  } else {
    body = (
      <Box display="flex" flexDirection="column" gap={1.25}>
        {poll.options.map((o, i) => textOption(o, i))}
      </Box>
    );
  }

  const cancelConfirm = () => {
    setConfirmId(null);
    setSelected([]);
  };
  const confirmVote = () => {
    const id = confirmId;
    setConfirmId(null);
    if (id) submit([id]);
  };

  return (
    <Box>
      {tapToVote && (
        <VoteConfirm poll={poll} option={poll.options.find((o) => o.id === confirmId) || null} onCancel={cancelConfirm} onConfirm={confirmVote} />
      )}
      {multi && canVote && (
        <Typography variant="body2" color="text.secondary" mb={1.5}>
          Choose up to {max} option{max > 1 ? 's' : ''} · {selected.length}/{max} selected
        </Typography>
      )}
      {body}

      <Box mt={2.5} display="flex" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1.5}>
        <Box display="flex" alignItems="center" gap={1.5} flexWrap="wrap">
          <Tooltip title={showResults ? 'Tap to switch between % and vote counts' : ''}>
            <Typography
              onClick={() => showResults && setShowCounts((s) => !s)}
              sx={{ cursor: showResults ? 'pointer' : 'default', fontWeight: 700 }}
            >
              {poll.totalVoters.toLocaleString('en-IN')} {poll.totalVoters === 1 ? 'voter' : 'voters'}
            </Typography>
          </Tooltip>
          {!closed && (
            <Box display="flex" alignItems="center" gap={0.75}>
              <span className="iv-live-dot" />
              <Typography variant="body2" color="text.secondary">
                Live
              </Typography>
            </Box>
          )}
          {!resultsAllowed && (
            <Chip
              size="small"
              icon={<VisibilityOffIcon />}
              label={poll.resultsVisibility === 'after-close' ? 'Results revealed when poll ends' : 'Vote to see results'}
            />
          )}
          {canVote && resultsAllowed && !voted && (
            <Button size="small" color="inherit" onClick={() => setPeek((p) => !p)} sx={{ color: 'text.secondary' }}>
              {peek ? 'Hide results' : 'View results'}
            </Button>
          )}
        </Box>

        {canVote && tapToVote && !(poll.requireSignIn && !uid) ? (
          submitting ? (
            <CircularProgress size={22} />
          ) : (
            <Typography variant="body2" color="text.secondary">
              Tap an option to vote
            </Typography>
          )
        ) : canVote ? (
          <Button
            variant="contained"
            size="large"
            onClick={() => submit()}
            disabled={submitting || (!(poll.requireSignIn && !uid) && selected.length === 0)}
            startIcon={poll.requireSignIn && !uid ? <LockIcon /> : undefined}
            sx={{ minWidth: 160 }}
          >
            {submitting ? (
              <CircularProgress size={22} color="inherit" />
            ) : poll.requireSignIn && !uid ? (
              'Sign in to vote'
            ) : (
              'Submit vote'
            )}
          </Button>
        ) : (
          <Chip
            color={closed ? 'default' : 'success'}
            variant="outlined"
            icon={closed ? <LockIcon /> : <CheckCircleIcon />}
            label={closed ? 'Voting closed' : 'Vote recorded'}
          />
        )}
      </Box>
    </Box>
  );
};

export default PollVoting;
