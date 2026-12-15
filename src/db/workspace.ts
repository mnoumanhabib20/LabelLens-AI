import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import {
  activityLogs,
  analyses,
  comparisons,
  favorites,
  notifications,
  savedProducts,
  userPreferences,
  users,
} from './schema.ts';
import type {
  ActivityEntry,
  ComparisonRecord,
  ComparisonSummary,
  FavoriteItem,
  NavView,
  NotificationItem,
  ProductReport,
  SavedProduct,
  UserPreferences,
  UserProfile,
} from '../types/labellens.ts';
import { DEFAULT_PREFERENCES } from '../utils/labellensLogic.ts';

function dbError(label: string, error: unknown): never {
  console.error(`${label}:`, error);
  throw new Error('Database operation failed. Please try again later.', { cause: error });
}

function clip(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

export async function getOrCreateUser(params: {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  providerId?: string;
}): Promise<UserProfile> {
  const cleanName =
    clip(params.displayName, 120) ||
    clip(params.email.split('@')[0], 120) ||
    'LabelLens Member';
  const cleanEmail = clip(params.email, 254) || 'member@labellens.local';
  const cleanPhoto = clip(params.photoURL, 1024);
  const cleanProvider = clip(params.providerId, 64) || 'google.com';

  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);

    if (existing.length > 0) {
      const updated = await db
        .update(users)
        .set({
          email: cleanEmail || existing[0].email,
          photoUrl: cleanPhoto || existing[0].photoUrl,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, params.uid))
        .returning();
      const row = updated[0];
      return {
        uid: row.uid,
        displayName: row.displayName,
        email: row.email,
        photoURL: row.photoUrl,
        providerId: row.providerId,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      };
    }

    const inserted = await db
      .insert(users)
      .values({
        uid: params.uid,
        displayName: cleanName,
        email: cleanEmail,
        photoUrl: cleanPhoto,
        providerId: cleanProvider,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: cleanEmail,
          photoUrl: cleanPhoto,
          updatedAt: new Date(),
        },
      })
      .returning();

    const row = inserted[0];
    return {
      uid: row.uid,
      displayName: row.displayName,
      email: row.email,
      photoURL: row.photoUrl,
      providerId: row.providerId,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (error) {
    dbError('getOrCreateUser failed', error);
  }
}

export async function updateUserDisplayNameRow(
  uid: string,
  displayName: string
): Promise<UserProfile> {
  const cleanName = clip(displayName, 120);
  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }
  try {
    const updated = await db
      .update(users)
      .set({ displayName: cleanName, updatedAt: new Date() })
      .where(eq(users.uid, uid))
      .returning();
    if (updated.length === 0) {
      throw new Error('User profile not found.');
    }
    const row = updated[0];
    return {
      uid: row.uid,
      displayName: row.displayName,
      email: row.email,
      photoURL: row.photoUrl,
      providerId: row.providerId,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (error) {
    dbError('updateUserDisplayNameRow failed', error);
  }
}

export async function deleteUserCascade(uid: string): Promise<void> {
  try {
    await db.delete(users).where(eq(users.uid, uid));
  } catch (error) {
    dbError('deleteUserCascade failed', error);
  }
}

export async function getWorkspaceSnapshot(uid: string) {
  try {
    const [prefRows, analysisRows, compRows, productRows, favRows, actRows, notifRows] =
      await Promise.all([
        db.select().from(userPreferences).where(eq(userPreferences.userUid, uid)).limit(1),
        db
          .select()
          .from(analyses)
          .where(eq(analyses.userUid, uid))
          .orderBy(desc(analyses.createdAt))
          .limit(50),
        db
          .select()
          .from(comparisons)
          .where(eq(comparisons.userUid, uid))
          .orderBy(desc(comparisons.createdAt))
          .limit(40),
        db
          .select()
          .from(savedProducts)
          .where(eq(savedProducts.userUid, uid))
          .orderBy(desc(savedProducts.updatedAt))
          .limit(80),
        db
          .select()
          .from(favorites)
          .where(eq(favorites.userUid, uid))
          .orderBy(desc(favorites.createdAt))
          .limit(100),
        db
          .select()
          .from(activityLogs)
          .where(eq(activityLogs.userUid, uid))
          .orderBy(desc(activityLogs.createdAt))
          .limit(25),
        db
          .select()
          .from(notifications)
          .where(eq(notifications.userUid, uid))
          .orderBy(desc(notifications.createdAt))
          .limit(40),
      ]);

    const mappedPreferences: UserPreferences =
      prefRows.length > 0
        ? { ...DEFAULT_PREFERENCES, ...prefRows[0].preferences }
        : DEFAULT_PREFERENCES;

    const mappedAnalyses: ProductReport[] = analysisRows.map((row) => ({
      ...row.report,
      id: row.id,
      ownerId: row.userUid,
      title: row.title,
      notes: row.notes,
      extractedText: row.extractedText || row.report.extractedText,
      thumbnailUrl: row.thumbnailUrl || row.report.thumbnailUrl,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      isSample: false,
    }));

    const mappedComparisons: ComparisonRecord[] = compRows.map((row) => ({
      id: row.id,
      ownerId: row.userUid,
      title: row.title,
      productAId: row.productAId,
      productBId: row.productBId,
      productAName: row.productAName,
      productBName: row.productBName,
      productASnapshot: row.record.productASnapshot,
      productBSnapshot: row.record.productBSnapshot,
      preferencesSnapshot: row.record.preferencesSnapshot,
      summary: row.record.summary,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }));

    const mappedProducts: SavedProduct[] = productRows.map((row) => ({
      id: row.id,
      ownerId: row.userUid,
      name: row.name,
      brand: row.brand,
      category: row.category,
      imageUrl: row.imageUrl,
      ingredients: row.ingredients,
      notes: row.notes,
      isFavorite: row.isFavorite,
      latestAnalysisId: row.latestAnalysisId,
      lastAnalyzedAt: row.lastAnalyzedAt,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }));

    const mappedFavorites: FavoriteItem[] = favRows.map((row) => ({
      id: row.id,
      ownerId: row.userUid,
      kind: row.kind === 'ingredient' ? 'ingredient' : 'product',
      itemId: row.itemId,
      name: row.name,
      purpose: row.purpose,
      category: row.category,
      explanation: row.explanation,
      relatedProductIds: row.relatedProductIds,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }));

    const mappedActivity: ActivityEntry[] = actRows.map((row) => ({
      id: row.id,
      ownerId: row.userUid,
      actionType: row.actionType as ActivityEntry['actionType'],
      title: row.title,
      subtitle: row.subtitle,
      targetId: row.targetId,
      imageUrl: row.imageUrl,
      createdAt: row.createdAt.toISOString(),
    }));

    const mappedNotifications: NotificationItem[] = notifRows.map((row) => ({
      id: row.id,
      ownerId: row.userUid,
      type: row.type as NotificationItem['type'],
      title: row.title,
      message: row.message,
      read: row.read,
      targetView: (row.targetView || 'dashboard') as NavView,
      targetId: row.targetId,
      createdAt: row.createdAt.toISOString(),
    }));

    return {
      preferences: mappedPreferences,
      analyses: mappedAnalyses,
      comparisons: mappedComparisons,
      savedProducts: mappedProducts,
      favorites: mappedFavorites,
      activity: mappedActivity,
      notifications: mappedNotifications,
      counts: {
        analyses: mappedAnalyses.length,
        comparisons: mappedComparisons.length,
        savedProducts: mappedProducts.length,
        favorites: mappedFavorites.length,
      },
    };
  } catch (error) {
    dbError('getWorkspaceSnapshot failed', error);
  }
}

export async function upsertPreferencesRow(
  uid: string,
  prefs: UserPreferences
): Promise<UserPreferences> {
  try {
    await db
      .insert(userPreferences)
      .values({
        userUid: uid,
        preferences: prefs,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userPreferences.userUid,
        set: {
          preferences: prefs,
          updatedAt: new Date(),
        },
      });
    return prefs;
  } catch (error) {
    dbError('upsertPreferencesRow failed', error);
  }
}

export async function upsertAnalysisRow(
  uid: string,
  report: ProductReport
): Promise<ProductReport> {
  const id = clip(report.id, 120) || `rep_${Date.now()}`;
  const title = clip(report.title || report.product.name, 200) || 'Analyzed Product';
  const brand = clip(report.product.brand, 150) || 'Unknown Brand';
  const category = clip(report.product.category, 80) || 'Supplements & Other';
  const thumbnailUrl = clip(
    report.thumbnailUrl || (report.imageUrl?.startsWith('data:') ? report.imageUrl : ''),
    80000
  );
  const extractedText = clip(report.extractedText, 15000);
  const notes = clip(report.notes || '', 2000);

  const cleanReport: ProductReport = {
    ...report,
    id,
    ownerId: uid,
    title,
    notes,
    thumbnailUrl,
    imageUrl: report.imageUrl || thumbnailUrl,
    isSample: false,
  };

  try {
    const rows = await db
      .insert(analyses)
      .values({
        id,
        userUid: uid,
        title,
        brand,
        category,
        thumbnailUrl,
        extractedText,
        notes,
        report: cleanReport,
      })
      .onConflictDoUpdate({
        target: analyses.id,
        set: {
          title,
          brand,
          category,
          thumbnailUrl,
          extractedText,
          notes,
          report: cleanReport,
          updatedAt: new Date(),
        },
      })
      .returning();

    const row = rows[0];
    return {
      ...cleanReport,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (error) {
    dbError('upsertAnalysisRow failed', error);
  }
}

export async function updateAnalysisRow(
  uid: string,
  id: string,
  updates: { title?: string; notes?: string }
): Promise<void> {
  try {
    const existing = await db
      .select()
      .from(analyses)
      .where(and(eq(analyses.id, id), eq(analyses.userUid, uid)))
      .limit(1);
    if (existing.length === 0) return;

    const current = existing[0];
    const nextTitle = updates.title !== undefined ? clip(updates.title, 200) || current.title : current.title;
    const nextNotes = updates.notes !== undefined ? clip(updates.notes, 2000) : current.notes;
    const nextReport: ProductReport = {
      ...current.report,
      title: nextTitle,
      notes: nextNotes,
    };

    await db
      .update(analyses)
      .set({
        title: nextTitle,
        notes: nextNotes,
        report: nextReport,
        updatedAt: new Date(),
      })
      .where(and(eq(analyses.id, id), eq(analyses.userUid, uid)));
  } catch (error) {
    dbError('updateAnalysisRow failed', error);
  }
}

export async function deleteAnalysisRow(uid: string, id: string): Promise<void> {
  try {
    await db.delete(analyses).where(and(eq(analyses.id, id), eq(analyses.userUid, uid)));
  } catch (error) {
    dbError('deleteAnalysisRow failed', error);
  }
}

export async function deleteAnalysesBulkRows(uid: string, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  try {
    await db
      .delete(analyses)
      .where(and(eq(analyses.userUid, uid), inArray(analyses.id, ids.slice(0, 100))));
  } catch (error) {
    dbError('deleteAnalysesBulkRows failed', error);
  }
}

export async function upsertSavedProductRow(
  uid: string,
  product: Omit<SavedProduct, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<SavedProduct> {
  const id = clip(product.id, 120) || `prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const name = clip(product.name, 200) || 'Saved Product';
  const brand = clip(product.brand, 150);
  const category = clip(product.category, 80) || 'Supplements & Other';
  const imageUrl = clip(product.imageUrl, 80000);
  const notes = clip(product.notes, 2000);
  const ingredients = Array.isArray(product.ingredients) ? product.ingredients.slice(0, 150) : [];

  try {
    const rows = await db
      .insert(savedProducts)
      .values({
        id,
        userUid: uid,
        name,
        brand,
        category,
        imageUrl,
        ingredients,
        notes,
        isFavorite: Boolean(product.isFavorite),
        latestAnalysisId: clip(product.latestAnalysisId, 128),
        lastAnalyzedAt: clip(product.lastAnalyzedAt, 64),
      })
      .onConflictDoUpdate({
        target: savedProducts.id,
        set: {
          name,
          brand,
          category,
          imageUrl,
          ingredients,
          notes,
          isFavorite: Boolean(product.isFavorite),
          latestAnalysisId: clip(product.latestAnalysisId, 128),
          lastAnalyzedAt: clip(product.lastAnalyzedAt, 64),
          updatedAt: new Date(),
        },
      })
      .returning();

    const row = rows[0];
    return {
      id: row.id,
      ownerId: row.userUid,
      name: row.name,
      brand: row.brand,
      category: row.category,
      imageUrl: row.imageUrl,
      ingredients: row.ingredients,
      notes: row.notes,
      isFavorite: row.isFavorite,
      latestAnalysisId: row.latestAnalysisId,
      lastAnalyzedAt: row.lastAnalyzedAt,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (error) {
    dbError('upsertSavedProductRow failed', error);
  }
}

export async function updateSavedProductRow(
  uid: string,
  id: string,
  updates: Partial<SavedProduct>
): Promise<void> {
  try {
    const setValues: Record<string, unknown> = { updatedAt: new Date() };
    if (updates.name !== undefined) setValues.name = clip(updates.name, 200) || 'Saved Product';
    if (updates.brand !== undefined) setValues.brand = clip(updates.brand, 150);
    if (updates.category !== undefined) setValues.category = clip(updates.category, 80);
    if (updates.imageUrl !== undefined) setValues.imageUrl = clip(updates.imageUrl, 80000);
    if (updates.ingredients !== undefined) setValues.ingredients = updates.ingredients.slice(0, 150);
    if (updates.notes !== undefined) setValues.notes = clip(updates.notes, 2000);
    if (updates.isFavorite !== undefined) setValues.isFavorite = Boolean(updates.isFavorite);
    if (updates.latestAnalysisId !== undefined) setValues.latestAnalysisId = clip(updates.latestAnalysisId, 128);
    if (updates.lastAnalyzedAt !== undefined) setValues.lastAnalyzedAt = clip(updates.lastAnalyzedAt, 64);

    await db
      .update(savedProducts)
      .set(setValues)
      .where(and(eq(savedProducts.id, id), eq(savedProducts.userUid, uid)));
  } catch (error) {
    dbError('updateSavedProductRow failed', error);
  }
}

export async function deleteSavedProductRow(uid: string, id: string): Promise<void> {
  try {
    await db
      .delete(savedProducts)
      .where(and(eq(savedProducts.id, id), eq(savedProducts.userUid, uid)));
  } catch (error) {
    dbError('deleteSavedProductRow failed', error);
  }
}

export async function insertComparisonRow(
  uid: string,
  payload: {
    id?: string;
    title: string;
    productA: ProductReport;
    productB: ProductReport;
    preferences: UserPreferences;
    summary: ComparisonSummary;
  }
): Promise<ComparisonRecord> {
  const id = clip(payload.id, 120) || `cmp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const productAName = clip(payload.productA.product.name, 200) || 'Product A';
  const productBName = clip(payload.productB.product.name, 200) || 'Product B';
  const title = clip(payload.title, 200) || `${productAName} vs ${productBName}`;

  const compactSnapshot = (r: ProductReport): ProductReport => ({
    ...r,
    imageUrl: r.imageUrl?.startsWith('http') ? r.imageUrl : undefined,
    imageUrls: undefined,
    thumbnailUrl: undefined,
  });

  const recordPayload = {
    productASnapshot: compactSnapshot(payload.productA),
    productBSnapshot: compactSnapshot(payload.productB),
    preferencesSnapshot: payload.preferences,
    summary: payload.summary,
  };

  try {
    const rows = await db
      .insert(comparisons)
      .values({
        id,
        userUid: uid,
        title,
        productAId: clip(payload.productA.id, 120) || 'product_a',
        productBId: clip(payload.productB.id, 120) || 'product_b',
        productAName,
        productBName,
        record: recordPayload,
      })
      .returning();

    const row = rows[0];
    return {
      id: row.id,
      ownerId: row.userUid,
      title: row.title,
      productAId: row.productAId,
      productBId: row.productBId,
      productAName: row.productAName,
      productBName: row.productBName,
      productASnapshot: row.record.productASnapshot,
      productBSnapshot: row.record.productBSnapshot,
      preferencesSnapshot: row.record.preferencesSnapshot,
      summary: row.record.summary,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (error) {
    dbError('insertComparisonRow failed', error);
  }
}

export async function renameComparisonRow(uid: string, id: string, title: string): Promise<void> {
  try {
    await db
      .update(comparisons)
      .set({ title: clip(title, 200) || 'Untitled Comparison', updatedAt: new Date() })
      .where(and(eq(comparisons.id, id), eq(comparisons.userUid, uid)));
  } catch (error) {
    dbError('renameComparisonRow failed', error);
  }
}

export async function deleteComparisonRow(uid: string, id: string): Promise<void> {
  try {
    await db
      .delete(comparisons)
      .where(and(eq(comparisons.id, id), eq(comparisons.userUid, uid)));
  } catch (error) {
    dbError('deleteComparisonRow failed', error);
  }
}

export async function upsertFavoriteRow(
  uid: string,
  item: {
    id: string;
    kind: 'product' | 'ingredient';
    itemId?: string;
    name: string;
    purpose?: string;
    category?: string;
    explanation?: string;
    relatedProductIds?: string[];
  }
): Promise<FavoriteItem> {
  const id = clip(item.id, 120) || `fav_${Date.now()}`;
  try {
    const rows = await db
      .insert(favorites)
      .values({
        id,
        userUid: uid,
        kind: item.kind,
        itemId: clip(item.itemId, 128),
        name: clip(item.name, 200) || 'Favorite Item',
        purpose: clip(item.purpose, 300),
        category: clip(item.category, 100),
        explanation: clip(item.explanation, 3000),
        relatedProductIds: Array.isArray(item.relatedProductIds)
          ? item.relatedProductIds.slice(0, 50)
          : [],
      })
      .onConflictDoUpdate({
        target: favorites.id,
        set: {
          name: clip(item.name, 200) || 'Favorite Item',
          purpose: clip(item.purpose, 300),
          category: clip(item.category, 100),
          explanation: clip(item.explanation, 3000),
          updatedAt: new Date(),
        },
      })
      .returning();

    const row = rows[0];
    return {
      id: row.id,
      ownerId: row.userUid,
      kind: row.kind === 'ingredient' ? 'ingredient' : 'product',
      itemId: row.itemId,
      name: row.name,
      purpose: row.purpose,
      category: row.category,
      explanation: row.explanation,
      relatedProductIds: row.relatedProductIds,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (error) {
    dbError('upsertFavoriteRow failed', error);
  }
}

export async function deleteFavoriteRow(uid: string, id: string): Promise<void> {
  try {
    await db
      .delete(favorites)
      .where(and(eq(favorites.id, id), eq(favorites.userUid, uid)));
  } catch (error) {
    dbError('deleteFavoriteRow failed', error);
  }
}

export async function insertActivityRow(
  uid: string,
  entry: Omit<ActivityEntry, 'id' | 'ownerId' | 'createdAt'>
): Promise<ActivityEntry> {
  const id = `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    const rows = await db
      .insert(activityLogs)
      .values({
        id,
        userUid: uid,
        actionType: entry.actionType,
        title: clip(entry.title, 200) || 'Activity',
        subtitle: clip(entry.subtitle, 200),
        targetId: clip(entry.targetId, 128),
        imageUrl: clip(entry.imageUrl, 80000),
      })
      .returning();
    const row = rows[0];
    return {
      id: row.id,
      ownerId: row.userUid,
      actionType: row.actionType as ActivityEntry['actionType'],
      title: row.title,
      subtitle: row.subtitle,
      targetId: row.targetId,
      imageUrl: row.imageUrl,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    dbError('insertActivityRow failed', error);
  }
}

export async function insertNotificationRow(
  uid: string,
  item: Omit<NotificationItem, 'id' | 'ownerId' | 'createdAt' | 'read'>
): Promise<NotificationItem> {
  const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    const rows = await db
      .insert(notifications)
      .values({
        id,
        userUid: uid,
        type: item.type,
        title: clip(item.title, 160) || 'Notification',
        message: clip(item.message, 400) || 'Event recorded.',
        read: false,
        targetView: clip(item.targetView || 'dashboard', 64),
        targetId: clip(item.targetId, 128),
      })
      .returning();
    const row = rows[0];
    return {
      id: row.id,
      ownerId: row.userUid,
      type: row.type as NotificationItem['type'],
      title: row.title,
      message: row.message,
      read: row.read,
      targetView: (row.targetView || 'dashboard') as NavView,
      targetId: row.targetId,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    dbError('insertNotificationRow failed', error);
  }
}

export async function markNotificationReadRow(uid: string, id: string): Promise<void> {
  try {
    await db
      .update(notifications)
      .set({ read: true })
      .where(and(eq(notifications.id, id), eq(notifications.userUid, uid)));
  } catch (error) {
    dbError('markNotificationReadRow failed', error);
  }
}

export async function markAllNotificationsReadRows(uid: string): Promise<void> {
  try {
    await db
      .update(notifications)
      .set({ read: true })
      .where(eq(notifications.userUid, uid));
  } catch (error) {
    dbError('markAllNotificationsReadRows failed', error);
  }
}

export async function deleteNotificationRow(uid: string, id: string): Promise<void> {
  try {
    await db
      .delete(notifications)
      .where(and(eq(notifications.id, id), eq(notifications.userUid, uid)));
  } catch (error) {
    dbError('deleteNotificationRow failed', error);
  }
}
