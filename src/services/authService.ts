import {
  deleteUser,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, isFirebaseConfigured } from '../firebase';
import type { UserProfile } from '../types/labellens';
import { deleteAllUserFirestoreData } from './firestoreService';

export async function signInWithGoogle(): Promise<User | null> {
  if (!isFirebaseConfigured || !auth || !googleProvider) {
    throw new Error(
      'Firebase authentication is not configured for this deployment. Use Sample Preview mode or configure VITE_FIREBASE_* environment variables.'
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
  const now = new Date().toISOString();
  const fallbackProfile: UserProfile = {
    uid: user.uid,
    displayName: user.displayName || 'LabelLens User',
    email: user.email || '',
    photoURL: user.photoURL || '',
    providerId: user.providerData?.[0]?.providerId || 'google.com',
    createdAt: now,
    updatedAt: now,
    lastActiveAt: now,
  };

  if (!isFirebaseConfigured || !db) return fallbackProfile;

  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);

  if (snap.exists()) {
    const existing = snap.data() as Partial<UserProfile>;
    const merged: UserProfile = {
      ...fallbackProfile,
      ...existing,
      uid: user.uid,
      displayName: existing.displayName || fallbackProfile.displayName,
      email: user.email || existing.email || '',
      photoURL: user.photoURL || existing.photoURL || '',
      updatedAt: now,
      lastActiveAt: now,
    };
    await setDoc(userRef, { lastActiveAt: now, updatedAt: now }, { merge: true });
    return merged;
  }

  await setDoc(userRef, fallbackProfile);
  return fallbackProfile;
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
  const now = new Date().toISOString();
  if (isFirebaseConfigured && db) {
    await setDoc(
      doc(db, 'users', user.uid),
      { displayName: cleanName, updatedAt: now },
      { merge: true }
    );
  }
  return ensureUserProfileDocument({ ...user, displayName: cleanName } as User);
}

export async function deleteAccountWithCleanup(user: User): Promise<void> {
  if (!isFirebaseConfigured || !auth) return;
  await deleteAllUserFirestoreData(user.uid);
  await deleteUser(user);
}
