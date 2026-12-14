// Profiles: create at sign-up, edit, change avatar, privacy, and account deletion / data download.
import { collection, doc, getDoc, getDocs, onSnapshot, query, serverTimestamp, where, writeBatch } from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { httpsCallable } from 'firebase/functions';
import { GoogleAuthProvider, reauthenticateWithPopup, signOut, type User } from 'firebase/auth';
import { auth, firestore, functions, storage } from '../lib/firebase';
import { normalizeProfile } from '../lib/profileUtils';
import { randomId } from '../lib/pollUtils';
import { DEFAULT_PRIVACY, TERMS_VERSION, type PrivateAccount, type Profile } from '../types/profile';

const userRef = (uid: string) => doc(firestore, 'users', uid);
const privateRef = (uid: string) => doc(firestore, 'users', uid, 'private', 'account');
const usernameRef = (name: string) => doc(firestore, 'usernames', name);

/** Live profile; null when the user has none yet. */
export const subscribeProfile = (uid: string, cb: (p: Profile | null) => void, onError?: (e: Error) => void) =>
  onSnapshot(userRef(uid), (s) => cb(s.exists() ? normalizeProfile(uid, s.data()) : null), onError);

export const getProfile = async (uid: string) => {
  const s = await getDoc(userRef(uid));
  return s.exists() ? normalizeProfile(uid, s.data()) : null;
};

export const isUsernameAvailable = async (name: string, myUid?: string) => {
  const s = await getDoc(usernameRef(name));
  return !s.exists() || s.data().uid === myUid;
};

/** First sign-in: claim the username, save the profile and record that the Terms were accepted. */
export async function createProfile(user: User, { name, username }: { name: string; username: string }) {
  const b = writeBatch(firestore);
  b.set(userRef(user.uid), {
    username,
    name: name.trim(),
    photo: (user.photoURL || '').slice(0, 600),
    bio: '',
    pronouns: '',
    location: '',
    website: '',
    links: {},
    privacy: DEFAULT_PRIVACY,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  b.set(usernameRef(username), { uid: user.uid });
  b.set(privateRef(user.uid), {
    email: user.email || '',
    birthDate: '',
    gender: '',
    acceptedTermsAt: serverTimestamp(),
    termsVersion: TERMS_VERSION,
  });
  try {
    await b.commit();
  } catch (e: any) {
    if (e?.code === 'permission-denied') throw new Error('That username was just taken. Try another one.');
    throw e;
  }
}

export type ProfileChanges = Partial<Pick<Profile, 'username' | 'name' | 'photo' | 'bio' | 'pronouns' | 'location' | 'website' | 'links' | 'privacy'>>;

/** Saves profile changes. A new username is claimed and the old one released in the same write. */
export async function updateProfile(current: Profile, changes: ProfileChanges) {
  const b = writeBatch(firestore);
  b.update(userRef(current.uid), { ...changes, updatedAt: serverTimestamp() });
  if (changes.username && changes.username !== current.username) {
    b.set(usernameRef(changes.username), { uid: current.uid });
    if (current.username) b.delete(usernameRef(current.username));
  }
  try {
    await b.commit();
  } catch (e: any) {
    if (e?.code === 'permission-denied' && changes.username) throw new Error('That username is taken. Try another one.');
    throw e;
  }
  // Polls show their creator's name and photo: keep the user's own polls in step (best effort).
  const name = changes.name ?? current.name;
  const photo = changes.photo ?? current.photo;
  if (name !== current.name || photo !== current.photo) {
    const mine = await getDocs(query(collection(firestore, 'polls'), where('creatorUid', '==', current.uid))).catch(() => null);
    if (mine && !mine.empty) {
      for (let i = 0; i < mine.docs.length; i += 400) {
        const pb = writeBatch(firestore);
        mine.docs.slice(i, i + 400).forEach((d) => pb.update(d.ref, { creatorName: name, creatorPhoto: photo }));
        await pb.commit().catch(() => undefined);
      }
    }
  }
}

export const getPrivateAccount = async (uid: string): Promise<PrivateAccount | null> => {
  const s = await getDoc(privateRef(uid));
  if (!s.exists()) return null;
  const d = s.data();
  return {
    email: d.email || '',
    birthDate: d.birthDate || '',
    gender: d.gender || '',
    acceptedTermsAt: d.acceptedTermsAt?.toMillis?.() || 0,
    termsVersion: d.termsVersion || '',
  };
};

export const updatePrivateAccount = (uid: string, changes: Partial<Pick<PrivateAccount, 'birthDate' | 'gender'>>) =>
  writeBatch(firestore).update(privateRef(uid), changes).commit();

/** Accept a newer version of the Terms (shown again after they change). */
export const acceptTerms = (uid: string) =>
  writeBatch(firestore).update(privateRef(uid), { acceptedTermsAt: serverTimestamp(), termsVersion: TERMS_VERSION }).commit();

/** Crops the picture to a centred square, 400×400 JPEG. */
async function squareAvatar(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.');
  if (file.size > 10 * 1024 * 1024) throw new Error('Pictures must be smaller than 10 MB.');
  const bmp = await createImageBitmap(file).catch(() => {
    throw new Error('This image format is not supported. Try JPG or PNG.');
  });
  const side = Math.min(bmp.width, bmp.height);
  const out = Math.min(400, side);
  const canvas = document.createElement('canvas');
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not process the image.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out, out);
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, out, out);
  bmp.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not process the image.'))), 'image/jpeg', 0.88));
}

const isOurFile = (url: string) => url.includes('firebasestorage') || url.includes(':9199/');

/** Uploads a new avatar and returns its URL. The old one is removed once the profile is saved. */
export async function uploadAvatar(file: File, uid: string, onProgress?: (pct: number) => void) {
  const blob = await squareAvatar(file);
  const task = uploadBytesResumable(ref(storage, `avatars/${uid}/${Date.now()}-${randomId()}.jpg`), blob, {
    contentType: 'image/jpeg',
    cacheControl: 'public, max-age=31536000, immutable',
  });
  await new Promise<void>((resolve, reject) =>
    task.on('state_changed', (s) => onProgress?.(Math.round((s.bytesTransferred / s.totalBytes) * 100)), reject, () => resolve()),
  );
  return getDownloadURL(task.snapshot.ref);
}

export const removeOldAvatar = (url: string) => {
  if (url && isOurFile(url)) deleteObject(ref(storage, url)).catch(() => undefined);
};

/** Permanently deletes the account and everything in it. Asks Google to confirm it's really them first. */
export async function deleteAccount() {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in again.');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account', login_hint: user.email || '' });
  try {
    await reauthenticateWithPopup(user, provider);
  } catch (e: any) {
    if (e?.code === 'auth/user-mismatch') throw new Error('Please choose the same Google account you signed up with.');
    if (e?.code === 'auth/popup-closed-by-user' || e?.code === 'auth/cancelled-popup-request') throw new Error('Account deletion cancelled.');
    throw e;
  }
  await httpsCallable(functions, 'deleteAccount')();
  await signOut(auth).catch(() => undefined);
}

/** Downloads everything we hold about the user as a JSON file. */
export async function downloadMyData() {
  const res = await httpsCallable(functions, 'exportAccount')();
  const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `indianvotes-data-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
