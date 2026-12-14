// Discussion under a poll. Every comment shows which side its author voted for (from their private
// ballot, so it can't be faked), the best-liked argument for each side is pinned on top, and
// anything can be reported.
import React, { useEffect, useMemo, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Radio,
  RadioGroup,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  alpha,
  CircularProgress,
} from '@mui/material';
import FavoriteIcon from '@mui/icons-material/Favorite';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import ForumIcon from '@mui/icons-material/ForumOutlined';
import GoogleIcon from '@mui/icons-material/Google';
import type { User } from 'firebase/auth';
import type { Poll } from '../types/poll';
import { optionColor, optionLabel, timeAgo } from '../lib/pollUtils';
import {
  COMMENT_MAX,
  REPORT_REASONS,
  checkCommentText,
  deleteComment,
  getMyLikes,
  postComment,
  reportContent,
  setLiked,
  subscribeComments,
  type PollComment,
  type ReportReason,
} from '../services/commentService';
import { getMyBallot, setCommentsOff } from '../services/pollService';
import { useMe, useProfile } from '../context/ProfileContext';
import { profilePath } from '../lib/profileUtils';
import Link from 'next/link';
import { useSnackbar } from '../context/SnackbarContext';

interface Props {
  poll: Poll;
  user: User | null | undefined;
  /** Whether this viewer may see how people voted (results not hidden for them). */
  showSides: boolean;
  /** Server-rendered comments, shown until the live feed arrives. */
  initialComments: PollComment[];
  onSignIn: () => void;
  /** Increments after the viewer votes, so their badge refreshes. */
  voteVersion: number;
}

type Sort = 'top' | 'new';
const PAGE = 20;

const PollDiscussion: React.FC<Props> = ({ poll, user, showSides, initialComments, onSignIn, voteVersion }) => {
  const { profile } = useProfile();
  const me = useMe();
  const isCreator = !!user && user.uid === poll.creatorUid;
  const [savingSwitch, setSavingSwitch] = useState(false);
  const toggleComments = async (off: boolean) => {
    setSavingSwitch(true);
    try {
      await setCommentsOff(poll.id, off);
      showMessage(off ? 'Comments turned off' : 'Comments turned on', 'success');
    } catch {
      showMessage('Could not change that. Please try again.', 'error');
    } finally {
      setSavingSwitch(false);
    }
  };
  const { showMessage } = useSnackbar();
  const [comments, setComments] = useState<PollComment[]>(initialComments);
  const [sort, setSort] = useState<Sort>('top');
  const [side, setSide] = useState<number | 'all'>('all');
  const [shown, setShown] = useState(PAGE);
  const [text, setText] = useState('');
  const [posting, setPosting] = useState(false);
  const [ballot, setBallot] = useState<number[] | null>(null);
  const [liked, setLikedIds] = useState<Set<string>>(new Set());
  const [menu, setMenu] = useState<{ anchor: HTMLElement; comment: PollComment } | null>(null);
  const [reporting, setReporting] = useState<PollComment | 'poll' | null>(null);
  // Relative times ("5m") only after hydration, so server and browser render the same HTML.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    setComments(initialComments);
    return subscribeComments(poll.id, user?.uid ?? null, setComments, () => {
      /* keep server-rendered comments if the live feed fails */
    });
  }, [poll.id, initialComments, user?.uid]);

  // Approved comments are public; the author also sees their own pending or hidden ones in the list.
  const publicComments = useMemo(() => comments.filter((c) => c.mod === 'ok'), [comments]);

  useEffect(() => {
    if (!user) {
      setBallot(null);
      setLikedIds(new Set());
      return;
    }
    getMyBallot(poll.id, user.uid).then(setBallot).catch(() => setBallot(null));
    getMyLikes(poll.id, user.uid).then(setLikedIds).catch(() => undefined);
  }, [poll.id, user, voteVersion]);

  const label = (i: number) => (poll.options[i] ? optionLabel(poll.options[i], i) : `Option ${i + 1}`);

  const sorted = useMemo(() => {
    const list = side === 'all' ? comments : comments.filter((c) => c.choices.includes(side));
    return [...list].sort((a, b) => (sort === 'top' ? b.likes - a.likes || b.createdAt - a.createdAt : b.createdAt - a.createdAt));
  }, [comments, sort, side]);

  // The most-liked comment from each side (needs at least one like to count as "strongest").
  const strongest = useMemo(() => {
    if (!showSides) return [];
    return poll.options
      .map((_, i) => {
        const best = publicComments
          .filter((c) => c.choices.length === 1 && c.choices[0] === i && c.likes > 0)
          .sort((a, b) => b.likes - a.likes || a.createdAt - b.createdAt)[0];
        return best ? { index: i, comment: best } : null;
      })
      .filter((x): x is { index: number; comment: PollComment } => !!x);
  }, [publicComments, poll.options, showSides]);

  const sideCounts = useMemo(() => {
    const counts = poll.options.map(() => 0);
    publicComments.forEach((c) => c.choices.forEach((i) => i < counts.length && counts[i]++));
    return counts;
  }, [publicComments, poll.options]);

  const submit = async () => {
    if (!user) return onSignIn();
    const problem = checkCommentText(text);
    if (problem) return showMessage(problem, 'warning');
    setPosting(true);
    try {
      await postComment(poll.id, user, text, { name: me.name, photo: me.photo, hideVote: profile?.privacy.hideVotes });
      setText('');
      setSort('new');
      setSide('all');
    } catch (e: any) {
      showMessage(e?.message || 'Could not post your comment.', 'error');
    } finally {
      setPosting(false);
    }
  };

  const toggleLike = async (c: PollComment) => {
    if (!user) return onSignIn();
    const was = liked.has(c.id);
    const next = new Set(liked);
    if (was) next.delete(c.id);
    else next.add(c.id);
    setLikedIds(next);
    try {
      await setLiked(poll.id, c.id, user.uid, !was);
    } catch {
      setLikedIds(liked);
      showMessage('Could not update your like. Please try again.', 'error');
    }
  };

  const remove = async (c: PollComment) => {
    setMenu(null);
    if (!window.confirm('Delete this comment?')) return;
    try {
      await deleteComment(poll.id, c.id);
      showMessage('Comment deleted', 'success');
    } catch {
      showMessage('Could not delete the comment.', 'error');
    }
  };

  const sideBadge = (c: PollComment) => {
    if (c.choices.length === 0) return null;
    if (!showSides) return <Chip size="small" label="Voted" variant="outlined" sx={{ height: 22, fontSize: 12 }} />;
    return c.choices.slice(0, 3).map((i) => (
      <Chip
        key={i}
        size="small"
        label={`Voted: ${label(i)}`}
        sx={{
          height: 22,
          fontSize: 12,
          maxWidth: 220,
          bgcolor: alpha(optionColor(i), 0.16),
          color: optionColor(i),
          border: `1px solid ${alpha(optionColor(i), 0.35)}`,
        }}
      />
    ));
  };

  const commentRow = (c: PollComment, compact = false) => {
    return (
      <Box key={c.id} id={`comment-${c.id}`} display="flex" gap={1.5} py={compact ? 0 : 2} sx={{ borderTop: compact ? 0 : '1px solid rgba(255,255,255,0.06)' }}>
        <Avatar component={Link} href={profilePath(c.uid)} aria-label={`${c.name}'s profile`} src={c.photo || undefined} alt="" sx={{ width: 36, height: 36, mt: 0.25 }}>
          {c.name[0]}
        </Avatar>
        <Box flex={1} minWidth={0}>
          <Box display="flex" alignItems="center" gap={0.75} flexWrap="wrap">
            {/* Name and time stay together; badges wrap after them. */}
            <Typography fontWeight={700} fontSize={14} sx={{ wordBreak: 'break-word' }}>
              <Box component={Link} href={profilePath(c.uid)} sx={{ '&:hover': { textDecoration: 'underline' } }}>
                {c.name}
              </Box>
              {now && (
                <Typography component="time" variant="caption" color="text.secondary" fontWeight={500} dateTime={new Date(c.createdAt).toISOString()} sx={{ whiteSpace: 'nowrap' }}>
                  {' · '}
                  {timeAgo(c.createdAt, now)}
                </Typography>
              )}
            </Typography>
            {c.uid === poll.creatorUid && <Chip size="small" label="Poll creator" sx={{ height: 20, fontSize: 11 }} />}
            {sideBadge(c)}
          </Box>
          <Typography
            sx={{ whiteSpace: 'pre-line', wordBreak: 'break-word', overflowWrap: 'anywhere', mt: 0.5, fontSize: 15, ...(c.mod === 'hidden' ? { opacity: 0.55, textDecoration: 'line-through' } : {}) }}
          >
            {c.text}
          </Typography>
          {c.mod === 'pending' && (
            <Typography variant="caption" color="text.secondary" display="flex" alignItems="center" gap={0.75} mt={0.5}>
              <CircularProgress size={10} thickness={6} color="inherit" /> Checking… only you can see this until it&apos;s approved (usually a few
              seconds).
            </Typography>
          )}
          {c.mod === 'hidden' && (
            <Typography variant="caption" sx={{ color: '#F87171' }} display="block" mt={0.5}>
              Hidden: only you can see this. {c.modReason || 'It breaks the community guidelines.'}
            </Typography>
          )}
          {c.mod === 'ok' && <Box display="flex" alignItems="center" gap={0.5} mt={0.5} ml={-1}>
            <Button
              size="small"
              color="inherit"
              onClick={() => toggleLike(c)}
              startIcon={liked.has(c.id) ? <FavoriteIcon sx={{ color: '#F87171' }} /> : <FavoriteBorderIcon />}
              aria-label={liked.has(c.id) ? 'Unlike' : 'Like'}
              sx={{ minWidth: 0, color: 'text.secondary' }}
            >
              {c.likes > 0 ? c.likes.toLocaleString('en-IN') : 'Like'}
            </Button>
            <IconButton size="small" aria-label="More actions" onClick={(e) => setMenu({ anchor: e.currentTarget, comment: c })} sx={{ color: 'text.secondary' }}>
              <MoreHorizIcon fontSize="small" />
            </IconButton>
          </Box>}
        </Box>
      </Box>
    );
  };

  const ballotHint = () => {
    if (!user) return null;
    if (ballot && ballot.length > 0) {
      return showSides ? `Your comment will show you voted for ${ballot.map(label).join(', ')}.` : 'Your comment will show that you voted.';
    }
    return 'Vote first and your comment will show which side you’re on.';
  };

  return (
    <Paper id="discussion" sx={{ mt: 3, p: { xs: 2.5, sm: 4 }, borderRadius: 5 }}>
      <Box display="flex" alignItems="center" justifyContent="space-between" gap={1} flexWrap="wrap">
        <Typography variant="h5" component="h2" display="flex" alignItems="center" gap={1}>
          <ForumIcon /> Discussion
          {publicComments.length > 0 && (
            <Typography component="span" color="text.secondary" fontSize={18}>
              ({publicComments.length.toLocaleString('en-IN')}
              {publicComments.length >= 200 ? '+' : ''})
            </Typography>
          )}
        </Typography>
        {isCreator && (
          <FormControlLabel
            sx={{ mr: 0, ml: 'auto' }}
            control={<Switch size="small" checked={!poll.commentsOff} onChange={(e) => toggleComments(!e.target.checked)} disabled={savingSwitch} />}
            label={<Typography variant="body2" color="text.secondary">Comments {poll.commentsOff ? 'off' : 'on'}</Typography>}
          />
        )}
        {comments.length > 1 && (
          <ToggleButtonGroup size="small" exclusive value={sort} onChange={(_, v) => v && setSort(v)}>
            <ToggleButton value="top">Top</ToggleButton>
            <ToggleButton value="new">Newest</ToggleButton>
          </ToggleButtonGroup>
        )}
      </Box>

      {strongest.length > 0 && (
        <Box mt={2.5}>
          <Typography variant="overline" color="text.secondary">
            Strongest argument from each side
          </Typography>
          <Box display="grid" gridTemplateColumns={{ xs: 'minmax(0, 1fr)', sm: strongest.length > 1 ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)' }} gap={1.5} mt={0.5}>
            {strongest.slice(0, 4).map(({ index, comment }) => (
              <Box
                key={comment.id}
                sx={{ p: 2, borderRadius: 3, bgcolor: alpha(optionColor(index), 0.07), border: `1px solid ${alpha(optionColor(index), 0.3)}` }}
              >
                <Typography fontSize={13} fontWeight={800} color={optionColor(index)} mb={1}>
                  For “{label(index)}”
                </Typography>
                {commentRow(comment, true)}
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {/* Composer */}
      <Box mt={3} display="flex" gap={1.5} alignItems="flex-start">
        <Avatar src={(user && me.photo) || undefined} alt="" sx={{ width: 36, height: 36, mt: 0.5 }}>
          {user ? me.name[0] : null}
        </Avatar>
        <Box flex={1}>
          {poll.commentsOff ? (
            <Box sx={{ p: 2, borderRadius: 3, border: '1px dashed rgba(255,255,255,0.15)' }}>
              <Typography fontWeight={700}>Comments are turned off</Typography>
              <Typography variant="body2" color="text.secondary">
                {isCreator ? 'Only you can turn them back on, with the switch above.' : 'The creator of this poll turned off new comments.'}
              </Typography>
            </Box>
          ) : user ? (
            <>
              <TextField
                fullWidth
                multiline
                minRows={2}
                maxRows={8}
                placeholder="Make your case. Why did you vote the way you did?"
                value={text}
                onChange={(e) => setText(e.target.value.slice(0, COMMENT_MAX))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
                }}
                inputProps={{ 'aria-label': 'Write a comment', maxLength: COMMENT_MAX }}
              />
              <Box display="flex" alignItems="center" justifyContent="space-between" gap={1} mt={1} flexWrap="wrap">
                <Typography variant="caption" color="text.secondary">
                  {ballotHint()} {text.length > COMMENT_MAX - 80 && `${COMMENT_MAX - text.length} left`}
                </Typography>
                <Button variant="contained" onClick={submit} disabled={posting || !text.trim()}>
                  {posting ? 'Posting…' : 'Post'}
                </Button>
              </Box>
            </>
          ) : (
            <Box sx={{ p: 2, borderRadius: 3, border: '1px dashed rgba(255,255,255,0.15)' }} display="flex" alignItems="center" justifyContent="space-between" gap={1.5} flexWrap="wrap">
              <Typography color="text.secondary">Sign in to share your view. Your comment shows which side you voted for.</Typography>
              <Button variant="outlined" color="inherit" startIcon={<GoogleIcon />} onClick={onSignIn} disabled={user === undefined}>
                Sign in to comment
              </Button>
            </Box>
          )}
        </Box>
      </Box>

      {/* Filter by side */}
      {showSides && comments.some((c) => c.choices.length > 0) && (
        <Box display="flex" gap={0.75} flexWrap="wrap" mt={3}>
          <Chip label="All views" onClick={() => setSide('all')} color={side === 'all' ? 'primary' : 'default'} variant={side === 'all' ? 'filled' : 'outlined'} />
          {poll.options.map((o, i) =>
            sideCounts[i] > 0 ? (
              <Chip
                key={o.id}
                label={`${label(i)} · ${sideCounts[i]}`}
                onClick={() => setSide(i)}
                variant={side === i ? 'filled' : 'outlined'}
                sx={side === i ? { bgcolor: alpha(optionColor(i), 0.25), color: optionColor(i) } : { borderColor: alpha(optionColor(i), 0.4) }}
              />
            ) : null,
          )}
        </Box>
      )}

      {/* Comments */}
      <Box mt={2}>
        {sorted.length === 0 ? (
          poll.commentsOff && comments.length === 0 ? null : (
          <Typography color="text.secondary" textAlign="center" py={4}>
            {comments.length === 0 ? 'No comments yet. Start the conversation — what made you vote the way you did?' : 'No comments from this side yet.'}
          </Typography>
          )
        ) : (
          sorted.slice(0, shown).map((c) => commentRow(c))
        )}
        {sorted.length > shown && (
          <Box textAlign="center" mt={2}>
            <Button color="inherit" onClick={() => setShown((n) => n + PAGE)}>
              Show more comments
            </Button>
          </Box>
        )}
      </Box>

      <Box mt={3} pt={2} sx={{ borderTop: '1px solid rgba(255,255,255,0.06)' }} display="flex" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
        <Typography variant="caption" color="text.secondary">
          Disagree respectfully. Comments with links, abuse or hate are removed.
        </Typography>
        <Button size="small" color="inherit" sx={{ color: 'text.secondary' }} onClick={() => (user ? setReporting('poll') : onSignIn())}>
          Report this poll
        </Button>
      </Box>

      <Menu anchorEl={menu?.anchor} open={!!menu} onClose={() => setMenu(null)}>
        {menu && user && (user.uid === menu.comment.uid || user.uid === poll.creatorUid) && (
          <MenuItem onClick={() => remove(menu.comment)}>{user.uid === menu.comment.uid ? 'Delete' : 'Remove (you created this poll)'}</MenuItem>
        )}
        {menu && user?.uid !== menu.comment.uid && (
          <MenuItem
            onClick={() => {
              const c = menu.comment;
              setMenu(null);
              if (!user) onSignIn();
              else setReporting(c);
            }}
          >
            Report
          </MenuItem>
        )}
      </Menu>

      <ReportDialog
        open={!!reporting}
        what={reporting === 'poll' ? 'poll' : 'comment'}
        onClose={() => setReporting(null)}
        onSubmit={async (reason, note) => {
          if (!user || !reporting) return;
          try {
            await reportContent(user.uid, { pollId: poll.id, pollUrl: poll.url, commentId: reporting === 'poll' ? '' : reporting.id }, reason, note);
            showMessage('Thanks — we’ll review it.', 'success');
            setReporting(null);
          } catch {
            showMessage('Could not send the report. Please try again.', 'error');
          }
        }}
      />
    </Paper>
  );
};

const ReportDialog: React.FC<{
  open: boolean;
  what: 'poll' | 'comment';
  onClose: () => void;
  onSubmit: (reason: ReportReason, note: string) => Promise<void>;
}> = ({ open, what, onClose, onSubmit }) => {
  const [reason, setReason] = useState<ReportReason>('spam');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  useEffect(() => {
    if (open) {
      setReason('spam');
      setNote('');
    }
  }, [open]);
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Report this {what}</DialogTitle>
      <DialogContent>
        <RadioGroup value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
          {REPORT_REASONS.map((r) => (
            <FormControlLabel key={r.value} value={r.value} control={<Radio size="small" />} label={r.label} />
          ))}
        </RadioGroup>
        <TextField fullWidth multiline minRows={2} label="Anything else? (optional)" value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} sx={{ mt: 1 }} />
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={sending}
          onClick={async () => {
            setSending(true);
            await onSubmit(reason, note);
            setSending(false);
          }}
        >
          Send report
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default PollDiscussion;
