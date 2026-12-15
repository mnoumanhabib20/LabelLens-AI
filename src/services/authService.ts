import {
  deleteUser,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, authFetch, BackendUnavailableError, googleProvider, isFirebaseConfigured } from '../firebase';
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
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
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
