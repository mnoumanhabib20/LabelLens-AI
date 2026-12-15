import { authFetch, BackendUnavailableError } from '../firebase';
import type {
  ActivityEntry,
  ComparisonRecord,
  ComparisonSummary,
  FavoriteItem,
  NotificationItem,
  ProductReport,
  SavedProduct,
  UserPreferences,
  UserProfile,
} from '../types/labellens';
import { DEFAULT_PREFERENCES } from '../utils/labellensLogic';

export interface CloudWorkspaceSnapshot {
  profile: UserProfile;
  preferences: UserPreferences;
  analyses: ProductReport[];
  comparisons: ComparisonRecord[];
  savedProducts: SavedProduct[];
  favorites: FavoriteItem[];
  activity: ActivityEntry[];
  notifications: NotificationItem[];
  counts: {
    analyses: number;
    comparisons: number;
    savedProducts: number;
    favorites: number;
  };
}

interface LocalUidStore {
  profile?: UserProfile;
  preferences: UserPreferences;
  analyses: ProductReport[];
  comparisons: ComparisonRecord[];
  savedProducts: SavedProduct[];
  favorites: FavoriteItem[];
  activity: ActivityEntry[];
  notifications: NotificationItem[];
}

function localKey(uid: string): string {
  return `labellens_uid_workspace_${uid}`;
}

function readLocalUidStore(uid: string): LocalUidStore {
  if (typeof window === 'undefined') {
    return {
      preferences: DEFAULT_PREFERENCES,
      analyses: [],
      comparisons: [],
      savedProducts: [],
      favorites: [],
      activity: [],
      notifications: [],
    };
  }
  try {
    const raw = window.localStorage.getItem(localKey(uid));
    if (!raw) {
      return {
        preferences: DEFAULT_PREFERENCES,
        analyses: [],
        comparisons: [],
        savedProducts: [],
        favorites: [],
        activity: [],
        notifications: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<LocalUidStore>;
    return {
      profile: parsed.profile,
      preferences: { ...DEFAULT_PREFERENCES, ...(parsed.preferences || {}) },
      analyses: Array.isArray(parsed.analyses) ? parsed.analyses : [],
      comparisons: Array.isArray(parsed.comparisons) ? parsed.comparisons : [],
      savedProducts: Array.isArray(parsed.savedProducts) ? parsed.savedProducts : [],
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      activity: Array.isArray(parsed.activity) ? parsed.activity : [],
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
    };
  } catch {
    return {
      preferences: DEFAULT_PREFERENCES,
      analyses: [],
      comparisons: [],
      savedProducts: [],
      favorites: [],
      activity: [],
      notifications: [],
    };
  }
}

function writeLocalUidStore(uid: string, store: LocalUidStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(localKey(uid), JSON.stringify(store));
  } catch {
    // ignore quota errors in local cache
  }
}

export function ensureLocalUidProfile(profile: UserProfile): UserProfile {
  const store = readLocalUidStore(profile.uid);
  const merged: UserProfile = {
    ...profile,
    displayName: store.profile?.displayName || profile.displayName,
    createdAt: store.profile?.createdAt || profile.createdAt,
  };
  store.profile = merged;
  writeLocalUidStore(profile.uid, store);
  return merged;
}

export function updateLocalUidProfileName(
  uid: string,
  displayName: string,
  email: string,
  photoURL: string
): UserProfile {
  const store = readLocalUidStore(uid);
  const next: UserProfile = {
    uid,
    displayName,
    email: store.profile?.email || email,
    photoURL: store.profile?.photoURL || photoURL,
    providerId: store.profile?.providerId || 'google.com',
    createdAt: store.profile?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  store.profile = next;
  writeLocalUidStore(uid, store);
  return next;
}

export function clearLocalUidWorkspace(uid: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(localKey(uid));
}

export async function fetchCloudWorkspace(
  fallbackProfile: UserProfile
): Promise<CloudWorkspaceSnapshot> {
  try {
    const res = await authFetch<CloudWorkspaceSnapshot>('/api/db/auth/sync', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    return {
      profile: res.profile || fallbackProfile,
      preferences: { ...DEFAULT_PREFERENCES, ...(res.preferences || {}) },
      analyses: Array.isArray(res.analyses) ? res.analyses : [],
      comparisons: Array.isArray(res.comparisons) ? res.comparisons : [],
      savedProducts: Array.isArray(res.savedProducts) ? res.savedProducts : [],
      favorites: Array.isArray(res.favorites) ? res.favorites : [],
      activity: Array.isArray(res.activity) ? res.activity : [],
      notifications: Array.isArray(res.notifications) ? res.notifications : [],
      counts: res.counts || {
        analyses: res.analyses?.length || 0,
        comparisons: res.comparisons?.length || 0,
        savedProducts: res.savedProducts?.length || 0,
        favorites: res.favorites?.length || 0,
      },
    };
  } catch (err) {
    if (err instanceof BackendUnavailableError) {
      const store = readLocalUidStore(fallbackProfile.uid);
      const profile = ensureLocalUidProfile(fallbackProfile);
      return {
        profile,
        preferences: store.preferences,
        analyses: store.analyses,
        comparisons: store.comparisons,
        savedProducts: store.savedProducts,
        favorites: store.favorites,
        activity: store.activity,
        notifications: store.notifications,
        counts: {
          analyses: store.analyses.length,
          comparisons: store.comparisons.length,
          savedProducts: store.savedProducts.length,
          favorites: store.favorites.length,
        },
      };
    }
    throw err;
  }
}

export async function saveUserPreferencesDoc(
  uid: string,
  prefs: UserPreferences
): Promise<void> {
  const store = readLocalUidStore(uid);
  store.preferences = prefs;
  writeLocalUidStore(uid, store);

  try {
    await authFetch<UserPreferences>('/api/db/preferences', {
      method: 'PUT',
      body: JSON.stringify(prefs),
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
  }
}

export async function saveAnalysisRecord(
  uid: string,
  report: ProductReport
): Promise<ProductReport> {
  const id = report.id || `rep_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  const payload: ProductReport = {
    ...report,
    id,
    ownerId: uid,
    createdAt: report.createdAt || now,
    updatedAt: now,
  };

  try {
    return await authFetch<ProductReport>('/api/db/analyses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const store = readLocalUidStore(uid);
    store.analyses = [payload, ...store.analyses.filter((a) => a.id !== id)].slice(0, 60);
    writeLocalUidStore(uid, store);
    return payload;
  }
}

export async function updateAnalysisRecord(
  uid: string,
  reportId: string,
  updates: Partial<ProductReport>
): Promise<void> {
  try {
    await authFetch<{ ok: boolean }>(`/api/db/analyses/${encodeURIComponent(reportId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: updates.title, notes: updates.notes }),
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const store = readLocalUidStore(uid);
    store.analyses = store.analyses.map((a) => (a.id === reportId ? { ...a, ...updates } : a));
    writeLocalUidStore(uid, store);
  }
}

export async function deleteAnalysisRecord(uid: string, id: string): Promise<void> {
  try {
    await authFetch<{ ok: boolean }>(`/api/db/analyses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const store = readLocalUidStore(uid);
    store.analyses = store.analyses.filter((a) => a.id !== id);
    writeLocalUidStore(uid, store);
  }
}

export async function deleteMultipleAnalyses(uid: string, ids: string[]): Promise<void> {
  try {
    await authFetch<{ ok: boolean }>('/api/db/analyses/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const idSet = new Set(ids);
    const store = readLocalUidStore(uid);
    store.analyses = store.analyses.filter((a) => !idSet.has(a.id));
    writeLocalUidStore(uid, store);
  }
}

export async function saveComparisonRecord(
  uid: string,
  input: {
    title: string;
    productA: ProductReport;
    productB: ProductReport;
    preferences: UserPreferences;
    summary: ComparisonSummary;
  }
): Promise<ComparisonRecord> {
  try {
    return await authFetch<ComparisonRecord>('/api/db/comparisons', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const now = new Date().toISOString();
    const record: ComparisonRecord = {
      id: `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ownerId: uid,
      title: input.title,
      productAId: input.productA.id,
      productBId: input.productB.id,
      productAName: input.productA.product.name,
      productBName: input.productB.product.name,
      productASnapshot: input.productA,
      productBSnapshot: input.productB,
      preferencesSnapshot: input.preferences,
      summary: input.summary,
      createdAt: now,
      updatedAt: now,
    };
    const store = readLocalUidStore(uid);
    store.comparisons = [record, ...store.comparisons];
    writeLocalUidStore(uid, store);
    return record;
  }
}

export async function renameComparisonRecord(
  uid: string,
  id: string,
  title: string
): Promise<void> {
  try {
    await authFetch<{ ok: boolean }>(`/api/db/comparisons/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const store = readLocalUidStore(uid);
    store.comparisons = store.comparisons.map((c) => (c.id === id ? { ...c, title } : c));
    writeLocalUidStore(uid, store);
  }
}

export async function deleteComparisonRecord(uid: string, id: string): Promise<void> {
  try {
    await authFetch<{ ok: boolean }>(`/api/db/comparisons/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const store = readLocalUidStore(uid);
    store.comparisons = store.comparisons.filter((c) => c.id !== id);
    writeLocalUidStore(uid, store);
  }
}

export async function saveProductToLibrary(
  uid: string,
  product: Omit<SavedProduct, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<SavedProduct> {
  try {
    return await authFetch<SavedProduct>('/api/db/products', {
      method: 'POST',
      body: JSON.stringify(product),
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const now = new Date().toISOString();
    const record: SavedProduct = {
      ...product,
      id: `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
    };
    const store = readLocalUidStore(uid);
    store.savedProducts = [record, ...store.savedProducts];
    writeLocalUidStore(uid, store);
    return record;
  }
}

export async function updateSavedProduct(
  uid: string,
  productId: string,
  updates: Partial<SavedProduct>
): Promise<void> {
  try {
    await authFetch<{ ok: boolean }>(`/api/db/products/${encodeURIComponent(productId)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const store = readLocalUidStore(uid);
    store.savedProducts = store.savedProducts.map((p) =>
      p.id === productId ? { ...p, ...updates } : p
    );
    writeLocalUidStore(uid, store);
  }
}

export async function deleteSavedProduct(uid: string, productId: string): Promise<void> {
  try {
    await authFetch<{ ok: boolean }>(`/api/db/products/${encodeURIComponent(productId)}`, {
      method: 'DELETE',
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const store = readLocalUidStore(uid);
    store.savedProducts = store.savedProducts.filter((p) => p.id !== productId);
    writeLocalUidStore(uid, store);
  }
}

export async function saveFavoriteItem(
  uid: string,
  item: Omit<FavoriteItem, 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<FavoriteItem> {
  try {
    return await authFetch<FavoriteItem>('/api/db/favorites', {
      method: 'POST',
      body: JSON.stringify(item),
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const now = new Date().toISOString();
    const record: FavoriteItem = {
      ...item,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
    };
    const store = readLocalUidStore(uid);
    store.favorites = [record, ...store.favorites.filter((f) => f.id !== item.id)];
    writeLocalUidStore(uid, store);
    return record;
  }
}

export async function deleteFavoriteItem(uid: string, favId: string): Promise<void> {
  try {
    await authFetch<{ ok: boolean }>(`/api/db/favorites/${encodeURIComponent(favId)}`, {
      method: 'DELETE',
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const store = readLocalUidStore(uid);
    store.favorites = store.favorites.filter((f) => f.id !== favId);
    writeLocalUidStore(uid, store);
  }
}

export async function recordActivity(
  uid: string,
  input: Omit<ActivityEntry, 'id' | 'ownerId' | 'createdAt'>
): Promise<ActivityEntry> {
  try {
    return await authFetch<ActivityEntry>('/api/db/activity', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const entry: ActivityEntry = {
      ...input,
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ownerId: uid,
      createdAt: new Date().toISOString(),
    };
    const store = readLocalUidStore(uid);
    store.activity = [entry, ...store.activity].slice(0, 25);
    writeLocalUidStore(uid, store);
    return entry;
  }
}

export async function createNotification(
  uid: string,
  input: Omit<NotificationItem, 'id' | 'ownerId' | 'read' | 'createdAt'>
): Promise<NotificationItem> {
  try {
    return await authFetch<NotificationItem>('/api/db/notifications', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const item: NotificationItem = {
      ...input,
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ownerId: uid,
      read: false,
      createdAt: new Date().toISOString(),
    };
    const store = readLocalUidStore(uid);
    store.notifications = [item, ...store.notifications].slice(0, 40);
    writeLocalUidStore(uid, store);
    return item;
  }
}

export async function markNotificationRead(uid: string, id: string): Promise<void> {
  try {
    await authFetch<{ ok: boolean }>(`/api/db/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const store = readLocalUidStore(uid);
    store.notifications = store.notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
    writeLocalUidStore(uid, store);
  }
}

export async function markAllNotificationsRead(
  uid: string,
  _unreadIds: string[]
): Promise<void> {
  try {
    await authFetch<{ ok: boolean }>('/api/db/notifications/mark-all-read', {
      method: 'POST',
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const store = readLocalUidStore(uid);
    store.notifications = store.notifications.map((n) => ({ ...n, read: true }));
    writeLocalUidStore(uid, store);
  }
}

export async function deleteNotification(uid: string, id: string): Promise<void> {
  try {
    await authFetch<{ ok: boolean }>(`/api/db/notifications/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const store = readLocalUidStore(uid);
    store.notifications = store.notifications.filter((n) => n.id !== id);
    writeLocalUidStore(uid, store);
  }
}

export async function exportAllUserAccountData(
  uid: string,
  userProfile: UserProfile | null
): Promise<Record<string, unknown>> {
  try {
    const data = await authFetch<Record<string, unknown>>('/api/db/export', {
      method: 'GET',
    });
    return {
      profile: userProfile,
      ...data,
    };
  } catch (err) {
    if (!(err instanceof BackendUnavailableError)) throw err;
    const store = readLocalUidStore(uid);
    return {
      exportedAt: new Date().toISOString(),
      profile: userProfile,
      ...store,
    };
  }
}
