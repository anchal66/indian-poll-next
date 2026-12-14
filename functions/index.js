// Automatic moderation of polls and comments (Cloud Functions, Firestore triggers in asia-south1).
//
// Comments are written without a `mod` field and are visible only to their author until checked here;
// then they get mod: 'ok' (public) or mod: 'hidden' with a reason the author can see.
// Polls are public at once and get mod: 'hidden' if they break the guidelines; edits are checked again.
// Clients can never set these fields (see firestore.rules). Hidden items are logged in `moderation`.
'use strict';

const { initializeApp, applicationDefault } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getStorage } = require('firebase-admin/storage');
const { onDocumentCreated, onDocumentUpdated, onDocumentWritten } = require('firebase-functions/v2/firestore');
const { setGlobalOptions, logger } = require('firebase-functions/v2');
const { moderate } = require('./moderate');

initializeApp();
setGlobalOptions({ region: 'asia-south1', maxInstances: 10, memory: '512MiB', timeoutSeconds: 120 });
const db = getFirestore();

const credential = applicationDefault();
async function getToken() {
  if (process.env.FUNCTIONS_EMULATOR === 'true' && process.env.MODERATION_TEST_TOKEN) return process.env.MODERATION_TEST_TOKEN;
  return (await credential.getAccessToken()).access_token;
}

/** If the model can't be reached, keep retrying for a while, then let the item through unchecked. */
const GIVE_UP_AFTER_MS = 30 * 60 * 1000;

async function check(item, eventTime) {
  try {
    return await moderate(item, getToken);
  } catch (e) {
    if (Date.now() - Date.parse(eventTime) < GIVE_UP_AFTER_MS) throw e; // retried by the trigger
    logger.error('moderation unavailable; allowing unchecked', e);
    return null;
  }
}

async function logHidden(entry) {
  await db.collection('moderation').add({ ...entry, at: FieldValue.serverTimestamp() });
}

// ---------------------------------------------------------------------------
// Comments
// ---------------------------------------------------------------------------
exports.moderateComment = onDocumentCreated({ document: 'polls/{pollId}/comments/{commentId}', retry: true }, async (event) => {
  const snap = event.data;
  if (!snap) return;
  const c = snap.data();
  if (c.mod) return; // already decided (retries are safe)
  const poll = (await db.doc(`polls/${event.params.pollId}`).get()).data() || {};

  const verdict = await check(
    { kind: 'comment', fields: { 'poll question (context only)': poll.title || '', comment: c.text || '', 'author name': c.name || '' } },
    event.time,
  );
  if (verdict && verdict.hide) {
    await snap.ref.update({ mod: 'hidden', modCategory: verdict.category, modReason: verdict.reason });
    await logHidden({
      kind: 'comment', pollId: event.params.pollId, commentId: event.params.commentId, uid: c.uid || '',
      category: verdict.category, reason: verdict.reason, text: String(c.text || '').slice(0, 500),
    });
    logger.info('comment hidden', { pollId: event.params.pollId, commentId: event.params.commentId, category: verdict.category });
  } else {
    await snap.ref.update(verdict ? { mod: 'ok' } : { mod: 'ok', modUnchecked: true });
  }
});

// ---------------------------------------------------------------------------
// Polls
// ---------------------------------------------------------------------------
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_IMAGE_BYTES = 15 * 1024 * 1024;
const BUCKET_URL = /^https:\/\/firebasestorage\.googleapis\.com\/v0\/b\/([^/]+)\/o\/([^?]+)/;

/** Loads one poll image as base64. Images from our bucket are read directly; others only over public https. */
async function loadImage(url) {
  const m = BUCKET_URL.exec(url);
  let buf;
  let mimeType = '';
  if (m) {
    const file = getStorage().bucket(m[1]).file(decodeURIComponent(m[2]));
    const [meta] = await file.getMetadata();
    if (Number(meta.size) > MAX_IMAGE_BYTES) return null;
    [buf] = await file.download();
    mimeType = meta.contentType || '';
  } else {
    const u = new URL(url);
    if (u.protocol !== 'https:' || /^[\d.]+$/.test(u.hostname) || u.hostname.includes(':') || u.hostname === 'localhost') return null;
    const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    if (Number(res.headers.get('content-length') || 0) > MAX_IMAGE_BYTES) return null;
    buf = Buffer.from(await res.arrayBuffer());
    mimeType = res.headers.get('content-type') || '';
  }
  mimeType = mimeType.split(';')[0].trim();
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'].includes(mimeType) || buf.length > MAX_IMAGE_BYTES) return null;
  return { mimeType, data: buf.toString('base64'), size: buf.length };
}

async function pollItem(p) {
  const urls = [];
  if (p.imageUrl) urls.push([p.imageUrl, 'cover image']);
  (p.options || []).forEach((o, i) => o && o.imageUrl && urls.push([o.imageUrl, `option ${i + 1}${o.text ? ` (${o.text})` : ''}`]));
  const images = [];
  let total = 0;
  for (const [url, label] of urls) {
    try {
      const img = await loadImage(url);
      if (!img || total + img.size > MAX_TOTAL_IMAGE_BYTES) continue;
      total += img.size;
      images.push({ mimeType: img.mimeType, data: img.data, label });
    } catch (e) {
      logger.warn('could not load poll image', { url, error: e.message });
    }
  }
  return {
    kind: 'poll',
    fields: {
      question: p.title || '',
      description: p.description || '',
      'share message': p.sharingMessage || '',
      options: (p.options || []).map((o, i) => `${i + 1}. ${(o && o.text) || '(picture)'}`).join('\n'),
      tags: (p.tags || []).join(', '),
    },
    images,
  };
}

async function moderatePoll(ref, p, eventTime, pollId) {
  const verdict = await check(await pollItem(p), eventTime);
  if (verdict && verdict.hide) {
    await ref.update({ mod: 'hidden', modCategory: verdict.category, modReason: verdict.reason });
    await logHidden({ kind: 'poll', pollId, uid: p.creatorUid || '', category: verdict.category, reason: verdict.reason, text: String(p.title || '').slice(0, 500) });
    logger.info('poll hidden', { pollId, category: verdict.category });
  } else if (p.mod !== 'ok' && !p.modLocked) {
    await ref.update(verdict ? { mod: 'ok', modCategory: FieldValue.delete(), modReason: FieldValue.delete() } : { mod: 'ok', modUnchecked: true });
  }
}

exports.moderateNewPoll = onDocumentCreated({ document: 'polls/{pollId}', retry: true }, async (event) => {
  if (!event.data) return;
  await moderatePoll(event.data.ref, event.data.data(), event.time, event.params.pollId);
});

// Creators may edit the question, description, pictures and tags later: check again when those change.
const WATCHED = ['title', 'description', 'sharingMessage', 'imageUrl', 'tags'];
const optionContent = (opts) => JSON.stringify((opts || []).map((o) => [o && o.text, o && o.imageUrl]));

exports.moderateEditedPoll = onDocumentUpdated({ document: 'polls/{pollId}', retry: true }, async (event) => {
  const before = event.data.before.data() || {};
  const after = event.data.after.data() || {};
  const edited =
    WATCHED.some((k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null)) ||
    optionContent(before.options) !== optionContent(after.options);
  if (!edited) return; // votes and our own moderation updates
  await moderatePoll(event.data.after.ref, after, event.time, event.params.pollId);
});

// ---------------------------------------------------------------------------
// Profiles: name, username, bio, location, website, links and picture are checked when they change.
// A profile that breaks the guidelines gets mod: 'hidden' (its bio, links and picture stop showing)
// until its owner edits it and it passes.
// ---------------------------------------------------------------------------
const PROFILE_FIELDS = ['name', 'username', 'bio', 'pronouns', 'location', 'website', 'links', 'photo'];

exports.moderateProfile = onDocumentWritten({ document: 'users/{uid}', retry: true }, async (event) => {
  const after = event.data.after.exists ? event.data.after.data() : null;
  if (!after) return; // deleted
  const before = event.data.before.exists ? event.data.before.data() : {};
  const edited = PROFILE_FIELDS.some((k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(after[k] ?? null));
  if (!edited) return; // our own moderation update, or privacy settings

  const images = [];
  if (after.photo) {
    try {
      const img = await loadImage(after.photo);
      if (img) images.push({ mimeType: img.mimeType, data: img.data, label: 'profile picture' });
    } catch (e) {
      logger.warn('could not load profile picture', { error: e.message });
    }
  }
  const links = Object.entries(after.links || {}).map(([k, v]) => `${k}: ${v}`).join(', ');
  const verdict = await check(
    {
      kind: 'profile',
      fields: {
        name: after.name || '', username: after.username || '', bio: after.bio || '', pronouns: after.pronouns || '',
        location: after.location || '', website: after.website || '', 'social links': links,
      },
      images,
    },
    event.time,
  );
  const ref = event.data.after.ref;
  if (verdict && verdict.hide) {
    await ref.update({ mod: 'hidden', modCategory: verdict.category, modReason: verdict.reason });
    await logHidden({ kind: 'profile', uid: event.params.uid, category: verdict.category, reason: verdict.reason, text: `${after.name} @${after.username}: ${String(after.bio || '').slice(0, 300)}` });
    logger.info('profile hidden', { uid: event.params.uid, category: verdict.category });
  } else if (after.mod !== 'ok') {
    await ref.update({ mod: 'ok', modCategory: FieldValue.delete(), modReason: FieldValue.delete() });
  }
});

// Delete account / download my data.
Object.assign(exports, require('./account'));
