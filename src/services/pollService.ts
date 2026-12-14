// src/services/pollService.ts
import { firestore, storage } from '../lib/firebase';
import {
  collection,
  addDoc,
  doc,
  deleteDoc,
  updateDoc,
  onSnapshot,
  query,
  where,
  getDocs,
  runTransaction,
  arrayUnion,
  limit,
} from 'firebase/firestore';
import { ref as storageRef, deleteObject } from 'firebase/storage';
import type { NewPoll, Poll } from '../types/poll';
import { isClosed, normalizePoll } from '../lib/pollUtils';

const pollsCollection = () => collection(firestore, 'polls');

export const isPollUrlUnique = async (url: string): Promise<boolean> => {
  const q = query(pollsCollection(), where('url', '==', url), limit(1));
  const snapshot = await getDocs(q);
  return snapshot.empty;
};

export const createPoll = async (data: NewPoll) => {
  if (!(await isPollUrlUnique(data.url))) {
    throw new Error('This URL is already taken. Please choose another one.');
  }
  return addDoc(pollsCollection(), {
    ...data,
    voters: [],
    totalVoters: 0,
    closed: false,
    createdAt: Date.now(),
  });
};

export const getPollByUrl = async (url: string): Promise<Poll | undefined> => {
  const q = query(pollsCollection(), where('url', '==', url), limit(1));
  const snapshot = await getDocs(q);
  if (snapshot.empty) return undefined;
  const d = snapshot.docs[0];
  return normalizePoll(d.id, d.data());
};

/** Live updates for a single poll. */
export const subscribePoll = (pollId: string, cb: (poll: Poll) => void) =>
  onSnapshot(doc(firestore, 'polls', pollId), (snap) => {
    if (snap.exists()) cb(normalizePoll(snap.id, snap.data()));
  });

/** Live updates for every poll (home / explore feed). */
export const subscribePolls = (cb: (polls: Poll[]) => void, onError?: (e: Error) => void) =>
  onSnapshot(
    pollsCollection(),
    (snapshot) => cb(snapshot.docs.map((d) => normalizePoll(d.id, d.data()))),
    onError,
  );

export const getMyPolls = async (uid: string): Promise<Poll[]> => {
  const q = query(pollsCollection(), where('creatorUid', '==', uid));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => normalizePoll(d.id, d.data())).sort((a, b) => b.createdAt - a.createdAt);
};

export const setPollClosed = (pollId: string, closed: boolean) =>
  updateDoc(doc(firestore, 'polls', pollId), closed ? { closed: true } : { closed: false, endsAt: null });

export const deletePoll = async (poll: Poll) => {
  await deleteDoc(doc(firestore, 'polls', poll.id));
  // Best effort: remove images we uploaded to Firebase Storage.
  const urls = [poll.imageUrl, ...poll.options.map((o) => o.imageUrl)].filter(
    (u): u is string => !!u && (u.includes('firebasestorage') || u.includes(':9199/')),
  );
  await Promise.allSettled(urls.map((u) => deleteObject(storageRef(storage, u))));
};

// ---------------------------------------------------------------------------
// Voting
// ---------------------------------------------------------------------------

const localKey = (pollId: string) => `iv-vote-${pollId}`;

export interface LocalVote {
  optionIds: string[];
  uid: string | null;
  at: number;
}

/** What this device remembers about its vote on a poll (also understands the pre-upgrade format). */
export const getLocalVote = (pollId: string): LocalVote | null => {
  if (typeof window === 'undefined') return null;
  try {
    const v = localStorage.getItem(localKey(pollId));
    if (v) return JSON.parse(v);
    const legacy = JSON.parse(localStorage.getItem(pollId) || '[]');
    if (Array.isArray(legacy) && legacy.length > 0) return { optionIds: [], uid: legacy[0], at: 0 };
  } catch {
    /* ignore corrupt storage */
  }
  return null;
};

export const hasUserVoted = (poll: Poll, uid: string | null) => {
  if (uid && poll.voters.includes(uid)) return true;
  const local = getLocalVote(poll.id);
  if (!local) return false;
  // An anonymous vote from this device counts unless the poll needs sign-in.
  return poll.requireSignIn ? !!uid && local.uid === uid : true;
};

/**
 * Atomically records a vote. Runs in a Firestore transaction so concurrent votes are never lost.
 */
export const castVote = async (pollId: string, optionIds: string[], uid: string | null) => {
  const pollRef = doc(firestore, 'polls', pollId);
  await runTransaction(firestore, async (tx) => {
    const snap = await tx.get(pollRef);
    if (!snap.exists()) throw new Error('This poll no longer exists.');
    const poll = normalizePoll(snap.id, snap.data());

    if (isClosed(poll)) throw new Error('Voting has ended for this poll.');
    if (poll.requireSignIn && !uid) throw new Error('Please sign in to vote on this poll.');
    if (uid && poll.voters.includes(uid)) throw new Error('You have already voted on this poll.');

    const unique = Array.from(new Set(optionIds)).filter((id) => poll.options.some((o) => o.id === id));
    if (unique.length === 0) throw new Error('Please choose an option.');
    const max = poll.type === 'multiple' ? poll.maxChoices : 1;
    if (unique.length > max) throw new Error(`You can choose at most ${max} option${max > 1 ? 's' : ''}.`);

    const options = poll.options.map((o) => (unique.includes(o.id) ? { ...o, votes: o.votes + 1 } : o));
    tx.update(pollRef, {
      options,
      totalVoters: poll.totalVoters + 1,
      ...(uid ? { voters: arrayUnion(uid) } : {}),
    });
  });

  const record: LocalVote = { optionIds, uid, at: Date.now() };
  localStorage.setItem(localKey(pollId), JSON.stringify(record));
};
