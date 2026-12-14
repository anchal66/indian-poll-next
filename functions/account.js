// Account services: delete everything a user has (right to erasure) and download a copy of it (right to access).
// Called from Settings → Your account. Both need a signed-in caller; deletion also needs a sign-in from the
// last 5 minutes, so a borrowed, already-open session can't wipe an account.
'use strict';

const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const { getStorage } = require('firebase-admin/storage');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { logger } = require('firebase-functions/v2');

const db = () => getFirestore();
const RECENT_SIGN_IN_SECONDS = 5 * 60;

const plain = (v) => {
  if (v && typeof v.toDate === 'function') return v.toDate().toISOString();
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x)]));
  return v;
};

async function deleteQuery(q) {
  for (;;) {
    const snap = await q.limit(300).get();
    if (snap.empty) return;
    const batch = db().batch();
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    if (snap.size < 300) return;
  }
}

async function deleteStorageFolder(prefix) {
  try {
    await getStorage().bucket().deleteFiles({ prefix });
  } catch (e) {
    logger.warn('storage cleanup failed', { prefix, error: e.message });
  }
}

exports.deleteAccount = onCall({ region: 'asia-south1', timeoutSeconds: 300 }, async (req) => {
  const uid = req.auth && req.auth.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Please sign in.');
  const authTime = Number(req.auth.token.auth_time || 0);
  if (Date.now() / 1000 - authTime > RECENT_SIGN_IN_SECONDS) {
    throw new HttpsError('failed-precondition', 'Please sign in again to confirm.');
  }
  const store = db();

  // 1. Polls they created, with their comments, likes, ballots and results.
  const polls = await store.collection('polls').where('creatorUid', '==', uid).get();
  for (const p of polls.docs) {
    await store.recursiveDelete(p.ref);
    await store.doc(`pollVectors/${p.id}`).delete().catch(() => undefined);
  }

  // 2. Their comments on other people's polls, and their likes (taking each like back off its comment).
  await deleteQuery(store.collectionGroup('comments').where('uid', '==', uid));
  const likes = await store.collectionGroup('commentLikes').where('uid', '==', uid).get();
  for (const l of likes.docs) {
    const commentRef = l.ref.parent.parent.collection('comments').doc(l.data().commentId || '-');
    await store
      .runTransaction(async (tx) => {
        const c = await tx.get(commentRef);
        if (c.exists) tx.update(commentRef, { likes: FieldValue.increment(-1) });
        tx.delete(l.ref);
      })
      .catch(() => l.ref.delete());
  }

  // 3. Their ballots. Vote totals stay (they are anonymous counts), but the link to this person goes.
  const voted = await store.collection('polls').where('voters', 'array-contains', uid).get();
  for (const p of voted.docs) {
    await p.ref.collection('votes').doc(uid).delete();
    await p.ref.update({ voters: FieldValue.arrayRemove(uid) }).catch(() => undefined);
  }

  // 4. Profile, username, private details, rate limit.
  const profile = await store.doc(`users/${uid}`).get();
  const username = profile.exists ? profile.data().username : '';
  if (username) {
    const claim = await store.doc(`usernames/${username}`).get();
    if (claim.exists && claim.data().uid === uid) await claim.ref.delete();
  }
  await store.recursiveDelete(store.doc(`users/${uid}`));
  await store.doc(`rate/${uid}`).delete().catch(() => undefined);

  // 5. Uploaded pictures, then the sign-in itself.
  await deleteStorageFolder(`polls/${uid}/`);
  await deleteStorageFolder(`avatars/${uid}/`);
  await getAuth().deleteUser(uid);

  logger.info('account deleted', { uid, polls: polls.size });
  return { ok: true };
});

exports.exportAccount = onCall({ region: 'asia-south1', timeoutSeconds: 120 }, async (req) => {
  const uid = req.auth && req.auth.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Please sign in.');
  const store = db();
  const [profile, account, polls, comments, likes, voted, reports] = await Promise.all([
    store.doc(`users/${uid}`).get(),
    store.doc(`users/${uid}/private/account`).get(),
    store.collection('polls').where('creatorUid', '==', uid).get(),
    store.collectionGroup('comments').where('uid', '==', uid).get(),
    store.collectionGroup('commentLikes').where('uid', '==', uid).get(),
    store.collection('polls').where('voters', 'array-contains', uid).get(),
    store.collection('reports').where('uid', '==', uid).get(),
  ]);
  const ballots = await Promise.all(
    voted.docs.map(async (p) => {
      const b = await p.ref.collection('votes').doc(uid).get();
      const d = b.exists ? b.data() : {};
      const opts = p.data().options || [];
      return {
        poll: p.data().title || '',
        pollUrl: p.data().url || '',
        votedFor: (d.choices || []).map((i) => (opts[i] && opts[i].text) || `Option ${i + 1}`),
        at: plain(d.createdAt) || null,
      };
    }),
  );
  return {
    exportedAt: new Date().toISOString(),
    note: 'Everything Indian Votes stores about your account. Vote counts on polls are anonymous totals and are not included.',
    account: { uid, ...plain(account.exists ? account.data() : {}) },
    profile: plain(profile.exists ? profile.data() : null),
    polls: polls.docs.map((d) => ({ id: d.id, ...plain(d.data()), voters: undefined })),
    comments: comments.docs.map((d) => ({ pollId: d.ref.parent.parent.id, id: d.id, ...plain(d.data()) })),
    likedComments: likes.docs.map((d) => ({ pollId: d.ref.parent.parent.id, commentId: d.data().commentId })),
    votes: ballots,
    reports: reports.docs.map((d) => plain(d.data())),
  };
});

