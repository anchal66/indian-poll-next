// src/lib/firebase.ts
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { getFirestore, initializeFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore';
import { getStorage, connectStorageEmulator } from 'firebase/storage';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';

// Firebase web config is public by design; values can be overridden with env vars.
export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyAjhysVD413EFbswQQhYORkBPgIP3VGn0A',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'indianvotes-app.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'indianvotes-app',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'indianvotes-app.firebasestorage.app',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '476011440406',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:476011440406:web:a914b3543e38157aa70837',
  ...(process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID ? { measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID } : {}),
};

/** Set NEXT_PUBLIC_FIREBASE_EMULATOR=true to run against `firebase emulators:start`. */
export const USE_EMULATOR = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR === 'true';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

const auth = getAuth(app);
// Auto-detect long polling: some proxies, antivirus tools and in-app browsers buffer streaming responses,
// which would otherwise leave queries hanging.
let firestore: Firestore;
try {
  firestore = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
} catch {
  firestore = getFirestore(app); // already initialised (hot reload)
}
const storage = getStorage(app);
// Account functions (delete account, download data) run next to the moderation functions, in Mumbai.
const functions = getFunctions(app, 'asia-south1');

// Connect once per process (Next.js hot reload re-evaluates modules).
const g = globalThis as unknown as { __ivEmulatorConnected?: boolean };
if (USE_EMULATOR && !g.__ivEmulatorConnected) {
  g.__ivEmulatorConnected = true;
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(firestore, '127.0.0.1', 8080);
  connectStorageEmulator(storage, '127.0.0.1', 9199);
  connectFunctionsEmulator(functions, '127.0.0.1', 5001);
  // Emulator-only test hook: sign in a fake Google user without the popup, e.g. from devtools:
  //   __ivEmulatorSignIn('Test User')
  if (typeof window !== 'undefined') {
    (window as any).__ivEmulatorSignIn = (name = 'Test User', email = 'test.user@example.com') =>
      signInWithCredential(
        auth,
        GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true, name })),
      );
  }
}

export { app, auth, firestore, storage, functions };
