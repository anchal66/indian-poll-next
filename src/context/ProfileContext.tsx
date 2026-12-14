// The signed-in user's profile, shared app-wide. `needsSetup` is true right after a first sign-in.
import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { useAuth } from '../services/authService';
import { subscribeProfile } from '../services/profileService';
import type { Profile } from '../types/profile';

interface Value {
  user: User | null | undefined;
  profile: Profile | null;
  /** Still finding out who is signed in or loading their profile. */
  loading: boolean;
  /** Signed in, but hasn't picked a username or accepted the Terms yet. */
  needsSetup: boolean;
}

const Ctx = createContext<Value>({ user: undefined, profile: null, loading: true, needsSetup: false });

export const ProfileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const [state, setState] = useState<{ uid: string; profile: Profile | null } | null>(null);

  useEffect(() => {
    if (!user) {
      setState(null);
      return;
    }
    return subscribeProfile(
      user.uid,
      (profile) => setState({ uid: user.uid, profile }),
      () => setState({ uid: user.uid, profile: null }),
    );
  }, [user]);

  const profileLoaded = !!user && state?.uid === user.uid;
  const value: Value = {
    user,
    profile: profileLoaded ? state!.profile : null,
    loading: authLoading || (!!user && !profileLoaded),
    needsSetup: profileLoaded && !state!.profile,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useProfile = () => useContext(Ctx);

/** Name and photo to show for the signed-in user: the profile's, falling back to Google's. */
export const useMe = () => {
  const { user, profile } = useProfile();
  return {
    name: profile?.name || user?.displayName || 'You',
    photo: profile?.photo ?? user?.photoURL ?? '',
    username: profile?.username || '',
  };
};
