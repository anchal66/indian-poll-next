// src/services/pollService.ts
import { firestore, storage, USE_EMULATOR } from '../lib/firebase';
import { UNKNOWN_GEO, isValidGeoKey, type GeoBucket } from '../lib/geo';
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
  serverTimestamp,
  getDoc,
  setDoc,
  vector,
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

export const createPoll = async (data: NewPoll, embedding?: number[] | null) => {
  if (!(await isPollUrlUnique(data.url))) {
    throw new Error('This URL is already taken. Please choose another one.');
  }
  const ref = await addDoc(pollsCollection(), {
    ...data,
    voters: [],
    totalVoters: 0,
    closed: false,
    createdAt: Date.now(),
  });
  // Meaning vector for "similar polls" (best effort: the poll works without it).
  if (embedding && embedding.length) {
    await setDoc(doc(firestore, 'pollVectors', ref.id), {
      pollId: ref.id,
      embedding: vector(embedding),
      createdAt: serverTimestamp(),
    }).catch(() => undefined);
  }
  return ref;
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

/** Creator only: turn the discussion on or off. */
export const setCommentsOff = (pollId: string, off: boolean) => updateDoc(doc(firestore, 'polls', pollId), { commentsOff: off });

export const setPollClosed = (pollId: string, closed: boolean) =>
  updateDoc(doc(firestore, 'polls', pollId), closed ? { closed: true } : { closed: false, endsAt: null });

export const deletePoll = async (poll: Poll) => {
  // The vector's delete rule checks the poll's creator, so it goes first.
  await deleteDoc(doc(firestore, 'pollVectors', poll.id)).catch(() => undefined);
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
  // This person's own vote, or an anonymous one cast from this device before sign-in was required.
  return local.uid === null || (!!uid && local.uid === uid);
};

/**
 * The voter's approximate location key ("IN-MH", "US", "XX"), looked up once per browser session.
 * On the local emulators, `localStorage['iv-dev-geo']` overrides it so state results can be tested.
 */
export const getGeoKey = async (): Promise<string> => {
  if (typeof window === 'undefined') return UNKNOWN_GEO;
  if (USE_EMULATOR) {
    const dev = localStorage.getItem('iv-dev-geo');
    if (dev && isValidGeoKey(dev)) return dev;
  }
  const cached = sessionStorage.getItem('iv-geo');
  if (cached && isValidGeoKey(cached)) return cached;
  try {
    const res = await fetch('/api/geo', { cache: 'no-store' });
    const { key } = await res.json();
    const k = typeof key === 'string' && isValidGeoKey(key) ? key : UNKNOWN_GEO;
    sessionStorage.setItem('iv-geo', k);
    return k;
  } catch {
    return UNKNOWN_GEO;
  }
};

/**
 * Atomically records a vote. Runs in a Firestore transaction so concurrent votes are never lost.
 * Alongside the poll it updates the results-by-place tally and, for signed-in voters, writes their
 * private ballot (which is what lets their comments show which side they voted for).
 */
export const castVote = async (pollId: string, optionIds: string[], uid: string | null) => {
  const pollRef = doc(firestore, 'polls', pollId);
  const geoRef = doc(firestore, 'polls', pollId, 'stats', 'geo');
  const geo = await getGeoKey();
  await runTransaction(firestore, async (tx) => {
    const snap = await tx.get(pollRef);
    if (!snap.exists()) throw new Error('This poll no longer exists.');
    const poll = normalizePoll(snap.id, snap.data());
    const geoSnap = await tx.get(geoRef);

    if (isClosed(poll)) throw new Error('Voting has ended for this poll.');
    if (!uid) throw new Error('Please sign in to vote.');
    if (uid && poll.voters.includes(uid)) throw new Error('You have already voted on this poll.');

    const unique = Array.from(new Set(optionIds)).filter((id) => poll.options.some((o) => o.id === id));
    if (unique.length === 0) throw new Error('Please choose an option.');
    const max = poll.type === 'multiple' ? poll.maxChoices : 1;
    if (unique.length > max) throw new Error(`You can choose at most ${max} option${max > 1 ? 's' : ''}.`);

    const chosen = poll.options.map((o, i) => (unique.includes(o.id) ? i : -1)).filter((i) => i >= 0);
    const options = poll.options.map((o) => (unique.includes(o.id) ? { ...o, votes: o.votes + 1 } : o));
    tx.update(pollRef, {
      options,
      totalVoters: poll.totalVoters + 1,
      ...(uid ? { voters: arrayUnion(uid) } : {}),
    });

    const old: GeoBucket | undefined = geoSnap.exists() ? geoSnap.data()[geo] : undefined;
    const bucket: GeoBucket = {
      t: (old?.t || 0) + 1,
      c: poll.options.map((_, i) => (old?.c?.[i] || 0) + (chosen.includes(i) ? 1 : 0)),
    };
    // `last` names the bucket this vote changed (the security rules need it to validate the update).
    tx.set(geoRef, { [geo]: bucket, last: geo }, { merge: true });

    if (uid) {
      tx.set(doc(firestore, 'polls', pollId, 'votes', uid), { choices: chosen, geo, createdAt: serverTimestamp() });
    }
  });

  const record: LocalVote = { optionIds, uid, at: Date.now() };
  localStorage.setItem(localKey(pollId), JSON.stringify(record));
};

/** The signed-in user's own ballot (option indexes), or null if they have none. */
export const getMyBallot = async (pollId: string, uid: string): Promise<number[] | null> => {
  const snap = await getDoc(doc(firestore, 'polls', pollId, 'votes', uid));
  return snap.exists() ? (snap.data().choices as number[]) : null;
};

/** Live results by place. */
export const subscribeGeo = (pollId: string, cb: (stats: Record<string, GeoBucket>) => void) =>
  onSnapshot(
    doc(firestore, 'polls', pollId, 'stats', 'geo'),
    (snap) => cb((snap.exists() ? snap.data() : {}) as Record<string, GeoBucket>),
    () => cb({}),
  );
