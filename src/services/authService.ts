import { useEffect, useState } from 'react';
import { auth, USE_EMULATOR } from '../lib/firebase';
import { useAuthState } from 'react-firebase-hooks/auth';
import { GoogleAuthProvider, getRedirectResult, signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth';

/**
 * In-app browsers (Instagram, Facebook, WhatsApp, LinkedIn, Snapchat, Android WebViews) block popups,
 * and that is exactly where shared poll links get opened — so use a full-page redirect there.
 */
const prefersRedirect = () => {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/FBAN|FBAV|FB_IAB|Instagram|WhatsApp|LinkedInApp|Snapchat|Line\/|; wv\)/i.test(ua)) return true;
  // Local testing hook (emulator only): localStorage.setItem('iv-auth-redirect', '1')
  return USE_EMULATOR && localStorage.getItem('iv-auth-redirect') === '1';
};

const REDIRECT_FLAG = 'iv-auth-redirect-pending';

const startRedirect = (provider: GoogleAuthProvider) => {
  sessionStorage.setItem(REDIRECT_FLAG, '1');
  return signInWithRedirect(auth, provider);
};

export const googleSignIn = async () => {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  if (prefersRedirect()) return startRedirect(provider);
  try {
    return await signInWithPopup(auth, provider);
  } catch (error: any) {
    if (error?.code === 'auth/popup-blocked' || error?.code === 'auth/operation-not-supported-in-this-environment') {
      return startRedirect(provider);
    }
    if (error?.code !== 'auth/popup-closed-by-user' && error?.code !== 'auth/cancelled-popup-request') console.error(error);
    return null;
  }
};

/**
 * Completes a redirect-based sign-in after the browser returns to the site.
 * Only runs when we started a redirect, so normal page loads don't pay for Firebase's auth iframe.
 */
export const completeRedirectSignIn = async () => {
  if (typeof window === 'undefined' || !sessionStorage.getItem(REDIRECT_FLAG)) return null;
  sessionStorage.removeItem(REDIRECT_FLAG);
  try {
    return await getRedirectResult(auth);
  } catch (error) {
    console.error('Redirect sign-in failed', error);
    return null;
  }
};

export const logout = () =>
  signOut(auth).catch((error) => {
    console.error(error);
  });

const useAuth = () => {
  const [user, loading, error] = useAuthState(auth);
  // The server never knows the user, so report "signed out, loading" until after hydration
  // to keep the first client render identical to the server HTML.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return { user: hydrated ? user : undefined, loading: !hydrated || loading, error, googleSignIn, logout };
};

export { useAuth };
