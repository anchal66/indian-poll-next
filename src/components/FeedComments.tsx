// Instagram-style comment strip under a feed post: the newest comments, a link to the rest,
// and a box to add one without leaving the feed. Loads only when the post comes near the screen.
import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import Link from 'next/link';
import type { User } from 'firebase/auth';
import { Avatar, Box, ButtonBase, CircularProgress, InputBase, Typography, alpha } from '@mui/material';
import type { Poll } from '../types/poll';
import { COMMENT_MAX, checkCommentText, fetchCommentPreview, postComment, type PollComment } from '../services/commentService';
import { isClosed, optionColor, optionLabel } from '../lib/pollUtils';
import MoreText from './MoreText';
import { profilePath } from '../lib/profileUtils';
import { useMe, useProfile } from '../context/ProfileContext';

interface Props {
  poll: Poll;
  user: User | null | undefined;
  onSignIn: () => void;
  onError: (message: string) => void;
  /** Tells the post how many comments there are (for its action bar). */
  onCount?: (count: number) => void;
}

export interface FeedCommentsHandle {
  focus: () => void;
}

const FeedComments = forwardRef<FeedCommentsHandle, Props>(({ poll, user, onSignIn, onError, onCount }, ref) => {
  const { profile } = useProfile();
  const me = useMe();
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [comments, setComments] = useState<PollComment[] | null>(null);
  const [count, setCount] = useState(0);
  const [text, setText] = useState('');
  const [posting, setPosting] = useState(false);

  useImperativeHandle(ref, () => ({
    focus: () => {
      if (!user) return onSignIn();
      input.current?.focus();
    },
  }));

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let cancelled = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) return;
        io.disconnect();
        fetchCommentPreview(poll.id)
          .then((r) => {
            if (cancelled) return;
            setComments(r.comments);
            setCount(r.count);
            onCount?.(r.count);
          })
          .catch(() => !cancelled && setComments([]));
      },
      { rootMargin: '400px 0px' },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poll.id]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return onSignIn();
    const problem = checkCommentText(text);
    if (problem) return onError(problem);
    setPosting(true);
    try {
      await postComment(poll.id, user, text, { name: me.name, photo: me.photo, hideVote: profile?.privacy.hideVotes });
      const mine: PollComment = {
        id: `local-${Date.now()}`,
        uid: user.uid,
        name: me.name,
        photo: me.photo,
        text: text.trim(),
        choices: [],
        likes: 0,
        createdAt: Date.now(),
        mod: 'pending',
        modReason: '',
      };
      setComments((c) => [mine, ...(c || [])]);
      setText('');
    } catch (err: any) {
      onError(err?.message || 'Could not post your comment.');
    } finally {
      setPosting(false);
    }
  };

  // Which side a commenter voted for — only when results are public, so hidden results stay hidden.
  const resultsPublic = poll.resultsVisibility === 'always' || isClosed(poll);
  const side = (c: PollComment) => {
    if (!resultsPublic || !c.choices.length) return null;
    const i = c.choices[0];
    const o = poll.options[i];
    if (!o) return null;
    return (
      <Box
        component="span"
        sx={{
          ml: 0.75,
          px: 0.75,
          py: 0.1,
          borderRadius: 1,
          fontSize: 11.5,
          fontWeight: 700,
          display: 'inline-block',
          // name and badge share the row and shrink together
          flexShrink: 1,
          minWidth: 64,
          maxWidth: '45%',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          verticalAlign: 'text-bottom',
          lineHeight: 1.6,
          color: optionColor(i),
          bgcolor: alpha(optionColor(i), 0.12),
          whiteSpace: 'nowrap',
        }}
      >
        voted {optionLabel(o, i)}
      </Box>
    );
  };

  return (
    <Box ref={root} mt={1}>
      {count > (comments?.length ?? 0) && (
        <Typography component={Link} href={`/${poll.url}#discussion`} variant="body2" color="text.secondary" sx={{ display: 'inline-block', mb: 0.75, '&:hover': { color: 'text.primary' } }}>
          View all {count.toLocaleString('en-IN')} comments
        </Typography>
      )}
      {comments?.map((c) => (
        <Box key={c.id} display="flex" gap={1} mb={0.75} alignItems="flex-start">
          <Avatar component={Link} href={profilePath(c.uid)} aria-label={`${c.name}'s profile`} src={c.photo || undefined} alt="" sx={{ width: 24, height: 24, fontSize: 12, mt: 0.25 }}>
            {c.name[0]}
          </Avatar>
          <Box flex={1} minWidth={0}>
            {/* Name and side on one line, so the comment itself always shows. */}
            <Box display="flex" alignItems="center" minWidth={0}>
              <Typography component={Link} href={profilePath(c.uid)} variant="body2" fontWeight={700} noWrap sx={{ minWidth: 0, flexShrink: 1, '&:hover': { textDecoration: 'underline' } }}>
                {c.name}
              </Typography>
              {side(c)}
            </Box>
            <MoreText variant="body2" lines={2}>
              {c.text}
              {c.mod === 'pending' && (
                <Typography component="span" variant="caption" color="text.secondary">
                  {' '}
                  · being checked, only you can see it
                </Typography>
              )}
            </MoreText>
          </Box>
        </Box>
      ))}

      {poll.commentsOff ? (
        <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
          💬 Comments are turned off for this poll.
        </Typography>
      ) : (
      <Box component="form" onSubmit={send} display="flex" alignItems="center" gap={1} mt={0.5}>
        <Avatar src={(user && me.photo) || undefined} alt="" sx={{ width: 24, height: 24, fontSize: 12 }}>
          {user ? me.name[0] : null}
        </Avatar>
        <InputBase
          inputRef={input}
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, COMMENT_MAX))}
          readOnly={!user}
          onClick={() => !user && onSignIn()}
          placeholder={user ? 'Add a comment…' : 'Sign in to comment…'}
          inputProps={{ 'aria-label': `Comment on ${poll.title}` }}
          sx={{ flex: 1, fontSize: 14 }}
        />
        {text.trim() && (
          <ButtonBase type="submit" disabled={posting} sx={{ color: poll.accent, fontWeight: 800, fontSize: 14, px: 1, py: 0.5, borderRadius: 2 }}>
            {posting ? <CircularProgress size={16} color="inherit" /> : 'Post'}
          </ButtonBase>
        )}
      </Box>
      )}
    </Box>
  );
});

FeedComments.displayName = 'FeedComments';

export default FeedComments;
