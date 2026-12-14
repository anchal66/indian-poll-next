// Security-rules tests: legitimate actions must be allowed and tampering must be denied.
// Runs against the local Auth + Firestore emulators (project demo-indian-poll); never touches production.
//   npm run test:rules
const req = require;
const { initializeApp } = req('firebase/app');
const { getAuth, connectAuthEmulator, signInWithCredential, GoogleAuthProvider } = req('firebase/auth');
const fs = req('firebase/firestore');
const { getFirestore, connectFirestoreEmulator, doc, getDoc, setDoc, addDoc, collection, writeBatch, increment, serverTimestamp, arrayUnion, deleteDoc, runTransaction } = fs;

const cfg = { apiKey: 'demo', projectId: 'demo-indian-poll', authDomain: 'localhost' };
let n = 0;
async function client(name) {
  const app = initializeApp(cfg, `c${n++}`);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  let uid = null;
  if (name) {
    const auth = getAuth(app);
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    const tok = JSON.stringify({ sub: `${name}-${Date.now()}`, email: `${name}@example.test`, email_verified: true, name });
    const cred = await signInWithCredential(auth, GoogleAuthProvider.credential(tok));
    uid = cred.user.uid;
  }
  return { db, uid, name };
}

let pass = 0, fail = 0;
async function expect(label, shouldPass, fn) {
  let ok;
  let err = '';
  try { await fn(); ok = true; } catch (e) { ok = false; err = e.code || e.message; }
  const good = ok === shouldPass;
  good ? pass++ : fail++;
  console.log(`${good ? 'PASS' : 'FAIL'}  ${shouldPass ? 'allow' : 'deny '}  ${label}${good ? '' : `  (got ${ok ? 'allowed' : 'denied: ' + err})`}`);
}

const opts = (k) => Array.from({ length: k }, (_, i) => ({ id: `o${i}`, text: `Opt ${i}`, votes: 0 }));
async function makePoll(owner, k = 3, extra = {}) {
  const ref = await addDoc(collection(owner.db, 'polls'), {
    title: `Test ${k}`, url: `t-${Math.random().toString(36).slice(2, 8)}`, creatorUid: owner.uid, creatorName: owner.name,
    type: 'single', options: opts(k), maxChoices: 1, requireSignIn: false, resultsVisibility: 'always', endsAt: null,
    closed: false, category: 'Other', tags: [], accent: '#FF9933', totalVoters: 0, voters: [], createdAt: Date.now(), ...extra,
  });
  return ref.id;
}

/** Vote like the app does (read in a transaction, then write poll + geo + ballot). `tamper` alters what gets written. */
async function vote(c, pollId, chosen, geo, tamper = {}) {
  await runTransaction(c.db, async (tx) => {
    const pref = doc(c.db, 'polls', pollId);
    const gref = doc(c.db, 'polls', pollId, 'stats', 'geo');
    const p = (await tx.get(pref)).data();
    const g = (await tx.get(gref)).data() || {};
    const options = p.options.map((o, i) => (chosen.includes(i) ? { ...o, votes: o.votes + 1 } : o));
    if (!tamper.skipPoll) tx.update(pref, { options, totalVoters: p.totalVoters + 1, ...(c.uid ? { voters: arrayUnion(c.uid) } : {}) });
    if (geo) {
      const old = g[geo] || { t: 0, c: [] };
      const gc = tamper.geoCounts || p.options.map((_, i) => (old.c[i] || 0) + (chosen.includes(i) ? 1 : 0));
      tx.set(gref, { [geo]: { t: old.t + 1, c: gc }, last: tamper.last || geo, ...(tamper.extraGeo || {}) }, { merge: true });
    }
    if (c.uid && !tamper.skipBallot) tx.set(doc(c.db, 'polls', pollId, 'votes', c.uid), { choices: tamper.ballot || chosen, geo: geo || 'XX', createdAt: serverTimestamp() });
  });
}

async function comment(c, pollId, text, choices, { skipRate = false } = {}) {
  const b = writeBatch(c.db);
  if (!skipRate) b.set(doc(c.db, 'rate', c.uid), { lastCommentAt: serverTimestamp() });
  const ref = doc(collection(c.db, 'polls', pollId, 'comments'));
  b.set(ref, { uid: c.uid, name: c.name, photo: '', text, choices, likes: 0, createdAt: serverTimestamp() });
  await b.commit();
  return ref.id;
}
async function like(c, pollId, commentId, on, { skipLikeDoc = false, by = 1 } = {}) {
  const b = writeBatch(c.db);
  const lref = doc(c.db, 'polls', pollId, 'commentLikes', `${commentId}_${c.uid}`);
  if (!skipLikeDoc) on ? b.set(lref, { uid: c.uid, commentId }) : b.delete(lref);
  b.update(doc(c.db, 'polls', pollId, 'comments', commentId), { likes: increment(on ? by : -by) });
  await b.commit();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Acts as the moderation service (server credentials bypass rules in the emulator). */
async function asModerator(path, fields) {
  const enc = (v) => (typeof v === 'boolean' ? { booleanValue: v } : { stringValue: String(v) });
  const mask = Object.keys(fields).map((f) => `updateMask.fieldPaths=${f}`).join('&');
  const res = await fetch(`http://127.0.0.1:8080/v1/projects/demo-indian-poll/databases/(default)/documents/${path}?${mask}`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, enc(v)])) }),
  });
  if (!res.ok) throw new Error(`moderator write ${res.status}`);
}
const { query, where, getDocs, updateDoc } = fs;

(async () => {
  const owner = await client('owner');
  const bob = await client('bob');
  const cara = await client('cara');
  const dev = await client('dev');
  const anon = await client(null);

  console.log('\n— Votes, ballots and results by place —');
  const p = await makePoll(owner, 3);
  await expect('signed-in vote with honest ballot + state tally', true, () => vote(bob, p, [0], 'IN-MH'));
  await expect('signed-in vote without a ballot', false, () => vote(cara, p, [1], 'IN-KA', { skipBallot: true }));
  await expect('ballot naming a different option than the vote', false, () => vote(cara, p, [1], 'IN-KA', { ballot: [2] }));
  await expect('ballot claiming two options for a one-option vote', false, () => vote(cara, p, [1], 'IN-KA', { ballot: [1, 2] }));
  await expect('state tally credited to the wrong option', false, () => vote(cara, p, [1], 'IN-KA', { geoCounts: [1, 0, 0] }));
  await expect('vote that bumps two states at once', false, () => vote(cara, p, [1], 'IN-KA', { extraGeo: { 'IN-DL': { t: 1, c: [0, 1, 0] } } }));
  await expect('state tally bump with no vote', false, () => vote(cara, p, [1], 'IN-KA', { skipPoll: true, skipBallot: true }));
  await expect('invalid place key', false, () => vote(cara, p, [1], 'india; drop'));
  await expect('tally names one state but bumps another', false, () => vote(cara, p, [1], 'IN-KA', { last: 'IN-DL' }));
  await expect('honest signed-in vote (Cara)', true, () => vote(cara, p, [1], 'IN-KA'));
  await expect('anonymous vote (sign-in is required to vote)', false, () => vote(anon, p, [1], 'IN-KA'));
  await expect('anonymous vote, unknown location', false, () => vote(anon, p, [2], 'XX'));
  await expect('anonymous state tally bump with no vote', false, () => vote(anon, p, [1], 'IN-KA', { skipPoll: true }));
  await expect('read someone else\'s ballot', false, () => getDoc(doc(cara.db, 'polls', p, 'votes', bob.uid)));
  await expect('read own ballot', true, () => getDoc(doc(bob.db, 'polls', p, 'votes', bob.uid)));
  await expect('anyone reads results by place', true, () => getDoc(doc(anon.db, 'polls', p, 'stats', 'geo')));
  await expect('edit an existing ballot', false, () => setDoc(doc(bob.db, 'polls', p, 'votes', bob.uid), { choices: [2], geo: 'XX', createdAt: serverTimestamp() }));

  console.log('\n— Multiple choice and 12 options (rule size limits) —');
  const m = await makePoll(owner, 5, { type: 'multiple', maxChoices: 3 });
  await expect('multi-choice vote for 2 options, honest ballot', true, () => vote(bob, m, [0, 3], 'IN-UP'));
  await expect('multi-choice ballot listing 2 of 3 picked options', false, () => vote(cara, m, [0, 1, 2], 'IN-UP', { ballot: [0, 1] }));
  const big = await makePoll(owner, 12);
  await expect('12-option poll: vote + ballot + tally', true, () => vote(bob, big, [11], 'IN-WB'));

  console.log('\n— Comments —');
  let c1;
  await expect('comment with the badge from own ballot', true, async () => { c1 = await comment(bob, p, 'I voted for option 0 because…', [0]); });
  await expect('second comment within 15s', false, () => comment(bob, p, 'again', [0]));
  await expect('comment claiming a side you didn\'t vote for', false, () => comment(cara, p, 'fake badge', [0]));
  await expect('comment without the rate-limit stamp', false, () => comment(cara, p, 'no rate', [1], { skipRate: true }));
  await expect('comment containing a link', false, () => comment(cara, p, 'see https://spam.example', [1]));
  await expect('comment with no vote and empty badge', true, () => comment(dev, p, 'Haven\'t decided yet', []));
  await expect('anonymous comment', false, () => addDoc(collection(anon.db, 'polls', p, 'comments'), { uid: 'x', name: 'x', photo: '', text: 'hi', choices: [], likes: 0, createdAt: serverTimestamp() }));
  await expect('comment pre-seeded with 100 likes', false, async () => {
    await sleep(16000);
    const b = writeBatch(bob.db);
    b.set(doc(bob.db, 'rate', bob.uid), { lastCommentAt: serverTimestamp() });
    b.set(doc(collection(bob.db, 'polls', p, 'comments')), { uid: bob.uid, name: 'bob', photo: '', text: 'x', choices: [0], likes: 100, createdAt: serverTimestamp() });
    await b.commit();
  });
  await expect('comment again after 15s', true, () => comment(bob, p, 'Following up after a pause', [0]));
  await expect('edit someone else\'s comment text', false, () => setDoc(doc(cara.db, 'polls', p, 'comments', c1), { text: 'hacked' }, { merge: true }));

  console.log('\n— Comment moderation —');
  await expect('stranger reads a comment that is still being checked', false, () => getDoc(doc(dev.db, 'polls', p, 'comments', c1)));
  await expect('author reads their own comment while it is checked', true, () => getDoc(doc(bob.db, 'polls', p, 'comments', c1)));
  await expect('like a comment that is still being checked', false, () => like(cara, p, c1, true));
  await expect('author approves their own comment', false, () => setDoc(doc(bob.db, 'polls', p, 'comments', c1), { mod: 'ok' }, { merge: true }));
  await expect('comment created already approved', false, async () => {
    await sleep(16000);
    const b = writeBatch(cara.db);
    b.set(doc(cara.db, 'rate', cara.uid), { lastCommentAt: serverTimestamp() });
    b.set(doc(collection(cara.db, 'polls', p, 'comments')), { uid: cara.uid, name: 'cara', photo: '', text: 'x', choices: [], likes: 0, createdAt: serverTimestamp(), mod: 'ok' });
    await b.commit();
  });
  await asModerator(`polls/${p}/comments/${c1}`, { mod: 'ok' });
  await expect('anyone reads an approved comment', true, () => getDoc(doc(anon.db, 'polls', p, 'comments', c1)));
  await expect('list approved comments', true, () => getDocs(query(collection(anon.db, 'polls', p, 'comments'), where('mod', '==', 'ok'))));
  await expect('list all comments, including unchecked ones', false, () => getDocs(collection(anon.db, 'polls', p, 'comments')));
  await expect('list my own comments', true, () => getDocs(query(collection(bob.db, 'polls', p, 'comments'), where('uid', '==', bob.uid))));

  console.log('\n— Likes —');
  await expect('like (like doc + 1)', true, () => like(cara, p, c1, true));
  await expect('like the same comment twice', false, () => like(cara, p, c1, true));
  await expect('bump likes without a like doc', false, () => like(dev, p, c1, true, { skipLikeDoc: true }));
  await expect('add 50 likes at once', false, () => like(dev, p, c1, true, { by: 50 }));
  await expect('read someone else\'s likes', false, () => getDoc(doc(dev.db, 'polls', p, 'commentLikes', `${c1}_${cara.uid}`)));
  await expect('unlike (remove like doc − 1)', true, () => like(cara, p, c1, false));

  console.log('\n— Moderation and reports —');
  const report = { uid: cara.uid, pollId: p, pollUrl: 'x', commentId: c1, reason: 'spam', note: '', createdAt: serverTimestamp() };
  await expect('report a comment', true, () => addDoc(collection(cara.db, 'reports'), report));
  await expect('report with an unknown reason', false, () => addDoc(collection(cara.db, 'reports'), { ...report, reason: 'dislike' }));
  await expect('read reports', false, () => getDoc(doc(cara.db, 'reports', 'anything')));
  await expect('stranger deletes a comment', false, () => deleteDoc(doc(dev.db, 'polls', p, 'comments', c1)));
  await expect('poll creator removes a comment', true, () => deleteDoc(doc(owner.db, 'polls', p, 'comments', c1)));

  console.log('\n— Poll vectors (similar polls) —');
  const vp = await makePoll(owner, 2);
  const emb = () => fs.vector(Array.from({ length: 768 }, (_, i) => ((i % 7) - 3) / 10));
  const vec = (c, id, extra = {}) => setDoc(doc(c.db, 'pollVectors', id), { pollId: id, embedding: emb(), createdAt: serverTimestamp(), ...extra });
  await expect("stranger adds a vector for someone else's poll", false, () => vec(bob, vp));
  await expect('anonymous adds a vector', false, () => vec(anon, vp));
  await expect('creator adds a vector with an extra field', false, () => vec(owner, vp, { boost: 100 }));
  await expect('creator adds a vector under another poll id', false, () => setDoc(doc(owner.db, 'pollVectors', vp), { pollId: 'other', embedding: emb(), createdAt: serverTimestamp() }));
  await expect('creator adds a vector with a made-up time', false, () => vec(owner, vp, { createdAt: new Date(0) }));
  await expect("creator adds their poll's vector", true, () => vec(owner, vp));
  await expect('anyone reads a vector', true, () => getDoc(doc(anon.db, 'pollVectors', vp)));
  await expect('creator overwrites the vector', false, () => vec(owner, vp));
  await expect('stranger deletes the vector', false, () => deleteDoc(doc(bob.db, 'pollVectors', vp)));
  await expect('creator deletes the vector', true, () => deleteDoc(doc(owner.db, 'pollVectors', vp)));
  await expect('vector for a poll that does not exist', false, () => vec(owner, 'no-such-poll'));

  console.log('\n— Poll moderation —');
  await expect('create a poll marked as approved', false, () => makePoll(owner, 2, { mod: 'ok' }));
  const hp = await makePoll(owner, 2);
  await expect('creator marks their poll approved', false, () => updateDoc(doc(owner.db, 'polls', hp), { mod: 'ok' }));
  await asModerator(`polls/${hp}`, { mod: 'hidden', modReason: 'test' });
  await expect('creator un-hides their removed poll', false, () => updateDoc(doc(owner.db, 'polls', hp), { mod: 'ok' }));
  await expect('creator clears the removal reason', false, () => updateDoc(doc(owner.db, 'polls', hp), { modReason: '' }));
  await expect('vote on a removed poll', false, () => vote(bob, hp, [0], 'IN-DL'));
  await expect('comment on a removed poll', false, () => comment(cara, hp, 'still here?', []));
  await expect('creator closes their removed poll', true, () => updateDoc(doc(owner.db, 'polls', hp), { closed: true }));

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
