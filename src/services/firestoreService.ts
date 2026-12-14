import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  startAfter,
  updateDoc,
  writeBatch,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase';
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

function assertDb() {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firestore is not configured in this environment.');
  }
  return db;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      clean[key] = value;
    }
  }
  return clean as T;
}

export async function fetchUserPreferences(uid: string): Promise<UserPreferences> {
  const firestore = assertDb();
  const ref = doc(firestore, 'users', uid, 'preferences', 'default');
  const snap = await getDoc(ref);
  if (!snap.exists()) return DEFAULT_PREFERENCES;
  return { ...DEFAULT_PREFERENCES, ...(snap.data() as Partial<UserPreferences>) };
}

export async function saveUserPreferencesDoc(
  uid: string,
  prefs: UserPreferences
): Promise<void> {
  const firestore = assertDb();
  const ref = doc(firestore, 'users', uid, 'preferences', 'default');
  await setDoc(ref, stripUndefined({ ...prefs, ownerId: uid, updatedAt: new Date().toISOString() }), {
    merge: true,
  });
}

export async function fetchAnalysesPage(
  uid: string,
  pageSize = 20,
  cursor?: QueryDocumentSnapshot | null
): Promise<{
  items: ProductReport[];
  lastDoc: QueryDocumentSnapshot | null;
  hasMore: boolean;
}> {
  const firestore = assertDb();
  const col = collection(firestore, 'users', uid, 'analyses');
  const q = cursor
    ? query(col, orderBy('createdAt', 'desc'), startAfter(cursor), limit(pageSize + 1))
    : query(col, orderBy('createdAt', 'desc'), limit(pageSize + 1));

  const snap = await getDocs(q);
  const docs = snap.docs;
  const hasMore = docs.length > pageSize;
  const pageDocs = hasMore ? docs.slice(0, pageSize) : docs;

  return {
    items: pageDocs.map((d) => ({ ...(d.data() as ProductReport), id: d.id })),
    lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
    hasMore,
  };
}

export async function saveAnalysisRecord(
  uid: string,
  report: ProductReport
): Promise<ProductReport> {
  const firestore = assertDb();
  const id = report.id || `rep_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  const payload: ProductReport = {
    ...report,
    id,
    ownerId: uid,
    createdAt: report.createdAt || now,
    updatedAt: now,
  };
  await setDoc(doc(firestore, 'users', uid, 'analyses', id), stripUndefined(payload as unknown as Record<string, unknown>));
  return payload;
}

export async function updateAnalysisRecord(
  uid: string,
  reportId: string,
  updates: Partial<ProductReport>
): Promise<void> {
  const firestore = assertDb();
  await updateDoc(
    doc(firestore, 'users', uid, 'analyses', reportId),
    stripUndefined({ ...updates, updatedAt: new Date().toISOString() })
  );
}

export async function deleteAnalysisRecord(uid: string, id: string): Promise<void> {
  const firestore = assertDb();
  await deleteDoc(doc(firestore, 'users', uid, 'analyses', id));
}

export async function deleteMultipleAnalyses(uid: string, ids: string[]): Promise<void> {
  const firestore = assertDb();
  const batch = writeBatch(firestore);
  for (const id of ids) {
    batch.delete(doc(firestore, 'users', uid, 'analyses', id));
  }
  await batch.commit();
}

export async function fetchComparisonsPage(
  uid: string,
  pageSize = 20,
  cursor?: QueryDocumentSnapshot | null
): Promise<{
  items: ComparisonRecord[];
  lastDoc: QueryDocumentSnapshot | null;
  hasMore: boolean;
}> {
  const firestore = assertDb();
  const col = collection(firestore, 'users', uid, 'comparisons');
  const q = cursor
    ? query(col, orderBy('createdAt', 'desc'), startAfter(cursor), limit(pageSize + 1))
    : query(col, orderBy('createdAt', 'desc'), limit(pageSize + 1));

  const snap = await getDocs(q);
  const docs = snap.docs;
  const hasMore = docs.length > pageSize;
  const pageDocs = hasMore ? docs.slice(0, pageSize) : docs;

  return {
    items: pageDocs.map((d) => ({ ...(d.data() as ComparisonRecord), id: d.id })),
    lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
    hasMore,
  };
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
  const firestore = assertDb();
  const id = `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  const record: ComparisonRecord = {
    id,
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
  await setDoc(doc(firestore, 'users', uid, 'comparisons', id), record);
  return record;
}

export async function renameComparisonRecord(
  uid: string,
  id: string,
  title: string
): Promise<void> {
  const firestore = assertDb();
  await updateDoc(doc(firestore, 'users', uid, 'comparisons', id), {
    title: title.trim(),
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteComparisonRecord(uid: string, id: string): Promise<void> {
  const firestore = assertDb();
  await deleteDoc(doc(firestore, 'users', uid, 'comparisons', id));
}

export async function fetchSavedProducts(uid: string, maxItems = 60): Promise<SavedProduct[]> {
  const firestore = assertDb();
  const q = query(
    collection(firestore, 'users', uid, 'products'),
    orderBy('updatedAt', 'desc'),
    limit(maxItems)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as SavedProduct), id: d.id }));
}

export async function saveProductToLibrary(
  uid: string,
  product: Omit<SavedProduct, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<SavedProduct> {
  const firestore = assertDb();
  const id = `prod_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  const record: SavedProduct = {
    ...product,
    id,
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(
    doc(firestore, 'users', uid, 'products', id),
    stripUndefined(record as unknown as Record<string, unknown>)
  );
  return record;
}

export async function updateSavedProduct(
  uid: string,
  productId: string,
  updates: Partial<SavedProduct>
): Promise<void> {
  const firestore = assertDb();
  await updateDoc(
    doc(firestore, 'users', uid, 'products', productId),
    stripUndefined({ ...updates, updatedAt: new Date().toISOString() })
  );
}

export async function deleteSavedProduct(uid: string, productId: string): Promise<void> {
  const firestore = assertDb();
  await deleteDoc(doc(firestore, 'users', uid, 'products', productId));
}

export async function fetchFavorites(uid: string, maxItems = 80): Promise<FavoriteItem[]> {
  const firestore = assertDb();
  const q = query(
    collection(firestore, 'users', uid, 'favorites'),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as FavoriteItem), id: d.id }));
}

export async function saveFavoriteItem(
  uid: string,
  item: Omit<FavoriteItem, 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<FavoriteItem> {
  const firestore = assertDb();
  const now = new Date().toISOString();
  const record: FavoriteItem = {
    ...item,
    ownerId: uid,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(
    doc(firestore, 'users', uid, 'favorites', item.id),
    stripUndefined(record as unknown as Record<string, unknown>)
  );
  return record;
}

export async function deleteFavoriteItem(uid: string, favId: string): Promise<void> {
  const firestore = assertDb();
  await deleteDoc(doc(firestore, 'users', uid, 'favorites', favId));
}

export async function fetchRecentActivity(uid: string, maxItems = 20): Promise<ActivityEntry[]> {
  const firestore = assertDb();
  const q = query(
    collection(firestore, 'users', uid, 'activity'),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as ActivityEntry), id: d.id }));
}

export async function recordActivity(
  uid: string,
  input: Omit<ActivityEntry, 'id' | 'ownerId' | 'createdAt'>
): Promise<ActivityEntry> {
  const firestore = assertDb();
  const id = `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const entry: ActivityEntry = {
    ...input,
    id,
    ownerId: uid,
    createdAt: new Date().toISOString(),
  };
  await setDoc(
    doc(firestore, 'users', uid, 'activity', id),
    stripUndefined(entry as unknown as Record<string, unknown>)
  );
  return entry;
}

export async function fetchNotifications(
  uid: string,
  maxItems = 30
): Promise<NotificationItem[]> {
  const firestore = assertDb();
  const q = query(
    collection(firestore, 'users', uid, 'notifications'),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ ...(d.data() as NotificationItem), id: d.id }));
}

export async function createNotification(
  uid: string,
  input: Omit<NotificationItem, 'id' | 'ownerId' | 'read' | 'createdAt'>
): Promise<NotificationItem> {
  const firestore = assertDb();
  const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const item: NotificationItem = {
    ...input,
    id,
    ownerId: uid,
    read: false,
    createdAt: new Date().toISOString(),
  };
  await setDoc(
    doc(firestore, 'users', uid, 'notifications', id),
    stripUndefined(item as unknown as Record<string, unknown>)
  );
  return item;
}

export async function markNotificationRead(uid: string, id: string): Promise<void> {
  const firestore = assertDb();
  await updateDoc(doc(firestore, 'users', uid, 'notifications', id), { read: true });
}

export async function markAllNotificationsRead(
  uid: string,
  unreadIds: string[]
): Promise<void> {
  if (unreadIds.length === 0) return;
  const firestore = assertDb();
  const batch = writeBatch(firestore);
  for (const id of unreadIds) {
    batch.update(doc(firestore, 'users', uid, 'notifications', id), { read: true });
  }
  await batch.commit();
}

export async function deleteNotification(uid: string, id: string): Promise<void> {
  const firestore = assertDb();
  await deleteDoc(doc(firestore, 'users', uid, 'notifications', id));
}

export async function fetchDashboardCounts(uid: string): Promise<{
  analyses: number;
  comparisons: number;
  savedProducts: number;
  favorites: number;
}> {
  const firestore = assertDb();
  const [analysesSnap, compSnap, prodSnap, favSnap] = await Promise.all([
    getCountFromServer(collection(firestore, 'users', uid, 'analyses')),
    getCountFromServer(collection(firestore, 'users', uid, 'comparisons')),
    getCountFromServer(collection(firestore, 'users', uid, 'products')),
    getCountFromServer(collection(firestore, 'users', uid, 'favorites')),
  ]);
  return {
    analyses: analysesSnap.data().count,
    comparisons: compSnap.data().count,
    savedProducts: prodSnap.data().count,
    favorites: favSnap.data().count,
  };
}

export async function exportAllUserAccountData(
  uid: string,
  userProfile: UserProfile | null
): Promise<Record<string, unknown>> {
  const [preferences, analysesPage, comparisonsPage, products, favorites, activity, notifications] =
    await Promise.all([
      fetchUserPreferences(uid),
      fetchAnalysesPage(uid, 200),
      fetchComparisonsPage(uid, 200),
      fetchSavedProducts(uid, 200),
      fetchFavorites(uid, 200),
      fetchRecentActivity(uid, 100),
      fetchNotifications(uid, 100),
    ]);

  return {
    exportedAt: new Date().toISOString(),
    profile: userProfile,
    preferences,
    analyses: analysesPage.items,
    comparisons: comparisonsPage.items,
    savedProducts: products,
    favorites,
    activity,
    notifications,
  };
}

export async function deleteAllUserFirestoreData(uid: string): Promise<void> {
  const firestore = assertDb();
  const subcollections = [
    'analyses',
    'comparisons',
    'products',
    'favorites',
    'activity',
    'notifications',
    'preferences',
  ];

  for (const sub of subcollections) {
    const snap = await getDocs(collection(firestore, 'users', uid, sub));
    if (!snap.empty) {
      const batch = writeBatch(firestore);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }
  await deleteDoc(doc(firestore, 'users', uid));
}
