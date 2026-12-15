import { boolean, jsonb, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';
import type {
  ComparisonSummary,
  ProductReport,
  UserPreferences,
} from '../types/labellens.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  displayName: text('display_name').notNull(),
  email: text('email').notNull(),
  photoUrl: text('photo_url').notNull().default(''),
  providerId: text('provider_id').notNull().default('google.com'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userPreferences = pgTable('user_preferences', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .unique()
    .references(() => users.uid, { onDelete: 'cascade' }),
  preferences: jsonb('preferences').$type<UserPreferences>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const analyses = pgTable('analyses', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  brand: text('brand').notNull().default(''),
  category: text('category').notNull().default('Supplements & Other'),
  thumbnailUrl: text('thumbnail_url').notNull().default(''),
  extractedText: text('extracted_text').notNull().default(''),
  notes: text('notes').notNull().default(''),
  report: jsonb('report').$type<ProductReport>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const savedProducts = pgTable('saved_products', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  brand: text('brand').notNull().default(''),
  category: text('category').notNull().default('Supplements & Other'),
  imageUrl: text('image_url').notNull().default(''),
  ingredients: jsonb('ingredients').$type<string[]>().notNull(),
  notes: text('notes').notNull().default(''),
  isFavorite: boolean('is_favorite').notNull().default(false),
  latestAnalysisId: text('latest_analysis_id').notNull().default(''),
  lastAnalyzedAt: text('last_analyzed_at').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export interface ComparisonPayloadJson {
  productASnapshot: ProductReport;
  productBSnapshot: ProductReport;
  preferencesSnapshot: UserPreferences;
  summary: ComparisonSummary;
}

export const comparisons = pgTable('comparisons', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  productAId: text('product_a_id').notNull(),
  productBId: text('product_b_id').notNull(),
  productAName: text('product_a_name').notNull(),
  productBName: text('product_b_name').notNull(),
  record: jsonb('record').$type<ComparisonPayloadJson>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const favorites = pgTable('favorites', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  kind: text('kind').notNull(),
  itemId: text('item_id').notNull().default(''),
  name: text('name').notNull(),
  purpose: text('purpose').notNull().default(''),
  category: text('category').notNull().default(''),
  explanation: text('explanation').notNull().default(''),
  relatedProductIds: jsonb('related_product_ids').$type<string[]>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const activityLogs = pgTable('activity_logs', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  actionType: text('action_type').notNull(),
  title: text('title').notNull(),
  subtitle: text('subtitle').notNull().default(''),
  targetId: text('target_id').notNull().default(''),
  imageUrl: text('image_url').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  read: boolean('read').notNull().default(false),
  targetView: text('target_view').notNull().default('dashboard'),
  targetId: text('target_id').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
