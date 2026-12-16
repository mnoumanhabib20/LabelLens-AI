import {
  deleteUser,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  auth,
  authFetch,
  BackendUnavailableError,
  firebaseProjectId,
  googleProvider,
  isFirebaseConfigured,
} from '../firebase';
import type { UserProfile } from '../types/labellens';
import {
  clearLocalUidWorkspace,
  ensureLocalUidProfile,
  updateLocalUidProfileName,
} from './firestoreService';

export async function signInWithGoogle(): Promise<User | null> {
  if (!isFirebaseConfigured || !auth || !googleProvider) {
    throw new Error(
      'Google Sign-In is not configured for this deployment. Add Firebase config or open Sample Preview mode.'
    );
  }
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    const msg = (err as { message?: string })?.message || '';
    if (code === 'auth/unauthorized-domain' || msg.includes('auth/unauthorized-domain')) {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      throw new Error(
        `Domain "${host}" is not authorized for Google Sign-In yet. Add "${host}" in Firebase Console (Project: ${firebaseProjectId || 'your project'}) → Authentication → Settings → Authorized domains.`
      );
    }
    if (code === 'auth/popup-blocked') {
      throw new Error('Sign-in popup was blocked by your browser. Please allow popups for this site and try again.');
    }
    if (code === 'auth/popup-closed-by-user') {
      throw new Error('Google Sign-In popup was closed before finishing.');
    }
    throw err;
  }
}

export async function signOutUser(): Promise<void> {
  if (!isFirebaseConfigured || !auth) return;
  await signOut(auth);
}

export async function ensureUserProfileDocument(user: User): Promise<UserProfile> {
  const fallback: UserProfile = {
    uid: user.uid,
    displayName: user.displayName || user.email?.split('@')[0] || 'LabelLens Member',
    email: user.email || '',
    photoURL: user.photoURL || '',
    providerId: user.providerData?.[0]?.providerId || 'google.com',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    lastActiveAt: new Date().toISOString(),
  };

  try {
    const res = await authFetch<{ profile: UserProfile }>('/api/db/auth/sync', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    return res.profile || fallback;
  } catch (err) {
    if (err instanceof BackendUnavailableError) {
      return ensureLocalUidProfile(fallback);
    }
    return ensureLocalUidProfile(fallback);
  }
}

export async function updateUserDisplayName(
  user: User,
  nextName: string
): Promise<UserProfile> {
  const cleanName = nextName.trim();
  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }

  await updateProfile(user, { displayName: cleanName });

  try {
    const res = await authFetch<{ profile: UserProfile }>('/api/db/profile', {
      method: 'PATCH',
      body: JSON.stringify({ displayName: cleanName }),
    });
    return res.profile;
  } catch (err) {
    if (err instanceof BackendUnavailableError) {
      return updateLocalUidProfileName(user.uid, cleanName, user.email || '', user.photoURL || '');
    }
    throw err;
  }
}

export async function deleteAccountWithCleanup(user: User): Promise<void> {
  if (!isFirebaseConfigured || !auth) return;
  try {
    await authFetch<{ ok: boolean }>('/api/db/account', { method: 'DELETE' });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) {
      throw err;
    }
  }
  clearLocalUidWorkspace(user.uid);
  await deleteUser(user);
}
