// Discussion under polls: comments with a vote badge, likes, deletion and reports.
import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
  addDoc,
  deleteDoc,
  getCountFromServer,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { firestore } from '../lib/firebase';
import { getMyBallot } from './pollService';

export interface PollComment {
  id: string;
  uid: string;
  name: string;
  photo: string;
  text: string;
  /** Indexes of the options the author voted for (empty when they had not voted while signed in). */
  choices: number[];
  likes: number;
  createdAt: number;
  /** 'pending' until the moderation service checks it; only the author sees pending and hidden comments. */
  mod: 'ok' | 'pending' | 'hidden';
  modReason: string;
}

export const COMMENT_MAX = 500;
const COOLDOWN_MS = 15_000;

const commentsCol = (pollId: string) => collection(firestore, 'polls', pollId, 'comments');

export const normalizeComment = (id: string, d: any): PollComment => ({
  id,
  uid: String(d.uid || ''),
  name: String(d.name || 'Someone'),
  photo: String(d.photo || ''),
  text: String(d.text || ''),
  choices: Array.isArray(d.choices) ? d.choices.filter((x: any) => Number.isInteger(x)) : [],
  likes: Number(d.likes) || 0,
  // Firestore Timestamp (SDK), millis (REST helper), or a pending server timestamp (null) on our own write.
  createdAt: d.createdAt?.toMillis ? d.createdAt.toMillis() : Number(d.createdAt) || Date.now(),
  mod: d.mod === 'ok' ? 'ok' : d.mod === 'hidden' ? 'hidden' : 'pending',
  modReason: String(d.modReason || ''),
});

/**
 * The latest approved comments, live, plus the signed-in user's own comments that are still being
 * checked or were hidden (only they can read those). Sorting by likes happens on the client.
 */
export function subscribeComments(pollId: string, uid: string | null, cb: (comments: PollComment[]) => void, onError?: (e: Error) => void) {
  let approved: PollComment[] = [];
  let mine: PollComment[] = [];
  const emit = () => {
    const byId = new Map(approved.map((c) => [c.id, c]));
    mine.forEach((c) => byId.set(c.id, c));
    cb(Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt));
  };
  const read = (snap: { docs: { id: string; data: (o: any) => any }[] }) =>
    snap.docs.map((d) => normalizeComment(d.id, d.data({ serverTimestamps: 'estimate' })));
  const unsubs = [
    onSnapshot(
      query(commentsCol(pollId), where('mod', '==', 'ok'), orderBy('createdAt', 'desc'), limit(200)),
      (snap) => {
        approved = read(snap);
        emit();
      },
      onError,
    ),
  ];
  if (uid) {
    unsubs.push(
      onSnapshot(
        query(commentsCol(pollId), where('uid', '==', uid), limit(50)),
        (snap) => {
          mine = read(snap);
          emit();
        },
        () => undefined,
      ),
    );
  }
  return () => unsubs.forEach((u) => u());
}

/** A post's comment preview for the feed: the newest approved comments and how many there are in all. */
export async function fetchCommentPreview(pollId: string, n = 2): Promise<{ comments: PollComment[]; count: number }> {
  const approved = query(commentsCol(pollId), where('mod', '==', 'ok'));
  const [snap, count] = await Promise.all([
    getDocs(query(approved, orderBy('createdAt', 'desc'), limit(n))),
    getCountFromServer(approved),
  ]);
  return { comments: snap.docs.map((d) => normalizeComment(d.id, d.data())), count: count.data().count };
}

// Light civility filter. The real protection is reports + moderation; this just catches the obvious.
const BLOCKED = [
  'fuck', 'motherfucker', 'bitch', 'bastard', 'cunt', 'nigger', 'faggot', 'retard',
  'madarchod', 'behenchod', 'bhenchod', 'bhosdike', 'bhosadike', 'chutiya', 'chutiye', 'randi', 'harami', 'gaandu', 'gandu', 'lund',
  'मादरचोद', 'बहनचोद', 'भोसड़ी', 'चूतिया', 'रंडी', 'हरामी', 'गांडू',
];
const LINK_RE = /(https?:\/\/|www\.)/i;

/** Returns a reason the text can't be posted, or null if it's fine. */
export function checkCommentText(text: string): string | null {
  const t = text.trim();
  if (!t) return 'Write something first.';
  if (t.length > COMMENT_MAX) return `Keep it under ${COMMENT_MAX} characters.`;
  if (LINK_RE.test(t)) return 'Links aren’t allowed in comments (it keeps spam out).';
  const lower = t.toLowerCase();
  if (BLOCKED.some((w) => lower.includes(w))) return 'Please keep it civil — argue the point, not the person.';
  return null;
}

let lastPostAt = 0;

/** `as`: the name and photo to show (from the profile), and whether to hide the author's vote. */
export async function postComment(
  pollId: string,
  user: User,
  text: string,
  as: { name: string; photo: string; hideVote?: boolean },
): Promise<void> {
  const problem = checkCommentText(text);
  if (problem) throw new Error(problem);
  const wait = lastPostAt + COOLDOWN_MS - Date.now();
  if (wait > 0) throw new Error(`Please wait ${Math.ceil(wait / 1000)}s before commenting again.`);

  const choices = as.hideVote ? [] : (await getMyBallot(pollId, user.uid)) || [];
  const batch = writeBatch(firestore);
  batch.set(doc(firestore, 'rate', user.uid), { lastCommentAt: serverTimestamp() });
  batch.set(doc(commentsCol(pollId)), {
    uid: user.uid,
    name: (as.name || 'Someone').slice(0, 80),
    photo: (as.photo || '').slice(0, 600),
    text: text.trim(),
    choices,
    likes: 0,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
    lastPostAt = Date.now();
  } catch (e: any) {
    if (e?.code === 'permission-denied') {
      throw new Error('Couldn’t post that — you may be commenting too fast. Try again in a few seconds.');
    }
    throw e;
  }
}

export const deleteComment = (pollId: string, commentId: string) => deleteDoc(doc(commentsCol(pollId), commentId));

/** IDs of the comments on this poll that the user has liked. */
export async function getMyLikes(pollId: string, uid: string): Promise<Set<string>> {
  const snap = await getDocs(query(collection(firestore, 'polls', pollId, 'commentLikes'), where('uid', '==', uid)));
  return new Set(snap.docs.map((d) => String(d.data().commentId)));
}

export async function setLiked(pollId: string, commentId: string, uid: string, liked: boolean): Promise<void> {
  const batch = writeBatch(firestore);
  const likeRef = doc(firestore, 'polls', pollId, 'commentLikes', `${commentId}_${uid}`);
  if (liked) batch.set(likeRef, { uid, commentId });
  else batch.delete(likeRef);
  batch.update(doc(commentsCol(pollId), commentId), { likes: increment(liked ? 1 : -1) });
  await batch.commit();
}

export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam or scam' },
  { value: 'hate', label: 'Hate speech' },
  { value: 'harassment', label: 'Harassment or bullying' },
  { value: 'misinformation', label: 'False or misleading' },
  { value: 'violence', label: 'Violence or threats' },
  { value: 'other', label: 'Something else' },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]['value'];

export const reportContent = (
  uid: string,
  target: { pollId: string; pollUrl: string; commentId?: string },
  reason: ReportReason,
  note = '',
) =>
  addDoc(collection(firestore, 'reports'), {
    uid,
    pollId: target.pollId,
    pollUrl: target.pollUrl,
    commentId: target.commentId || '',
    reason,
    note: note.trim().slice(0, 300),
    createdAt: serverTimestamp(),
  });
