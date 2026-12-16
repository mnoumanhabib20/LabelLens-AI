import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import bundledFirebaseConfig from '../firebase-applet-config.json';
import { resolveBackendBaseUrl } from './utils/customApiConfig';

const env = (import.meta as { env?: Record<string, string | undefined> }).env || {};

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY?.trim() || bundledFirebaseConfig.apiKey || '',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || bundledFirebaseConfig.authDomain || '',
  projectId: env.VITE_FIREBASE_PROJECT_ID?.trim() || bundledFirebaseConfig.projectId || '',
  storageBucket:
    env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || bundledFirebaseConfig.storageBucket || '',
  messagingSenderId:
    env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() ||
    bundledFirebaseConfig.messagingSenderId ||
    '',
  appId: env.VITE_FIREBASE_APP_ID?.trim() || bundledFirebaseConfig.appId || '',
};

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let providerInstance: GoogleAuthProvider | null = null;

const hasConfig = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.apiKey !== 'undefined'
);

if (hasConfig) {
  try {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
    authInstance = getAuth(app);
    providerInstance = new GoogleAuthProvider();
    providerInstance.setCustomParameters({ prompt: 'select_account' });
  } catch (err) {
    console.error('Firebase client initialization failed:', err);
    app = null;
    authInstance = null;
    providerInstance = null;
  }
}

export const isFirebaseConfigured = Boolean(app && authInstance && providerInstance);
export const firebaseProjectId = firebaseConfig.projectId;
export const firebaseApp = app;
export const auth = authInstance as Auth;
export const googleProvider = providerInstance;

export class BackendUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackendUnavailableError';
  }
}

export async function authFetch<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = 15000
): Promise<T> {
  const base = resolveBackendBaseUrl();
  const url = `${base}${path}`;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const token = authInstance?.currentUser
      ? await authInstance.currentUser.getIdToken()
      : null;

    const headers = new Headers(options.headers || {});
    if (options.body !== undefined && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const res = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });

    const text = await res.text();
    let data: Record<string, unknown> = {};
    try {
      data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      throw new BackendUnavailableError(
        'Cloud SQL backend API is unreachable on this static host.'
      );
    }

    if (!res.ok) {
      const msg =
        typeof data.error === 'string' && data.error.trim()
          ? data.error
          : `Request failed with status ${res.status}`;
      if (res.status === 503 || data.code === 'DATABASE_UNCONFIGURED') {
        throw new BackendUnavailableError(msg);
      }
      throw new Error(msg);
    }

    return data as T;
  } catch (err) {
    if (err instanceof BackendUnavailableError) throw err;
    if ((err as { name?: string })?.name === 'TypeError') {
      throw new BackendUnavailableError('Cloud SQL backend API is currently unreachable.');
    }
    if ((err as { name?: string })?.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}
