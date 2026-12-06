/**
 * Catalogue and provenance tables. Prices, benchmarks, assets and users come with
 * the lots that use them.
 */
import { sql } from 'drizzle-orm';
import {
  boolean, date, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid,
} from 'drizzle-orm/pg-core';

export const categoryEnum = pgEnum('category', [
  'cpu', 'motherboard', 'gpu', 'ram', 'case', 'cooler', 'psu', 'storage', 'fan',
]);

export const source = pgTable('source', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull().unique(),
  url: text().notNull(),
  license: text().notNull(),
  commercialUse: boolean('commercial_use').notNull(),
  historyAllowed: boolean('history_allowed').notNull(),
});

export const brand = pgTable('brand', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
}, (t) => [uniqueIndex('brand_name_ci').on(sql`lower(${t.name})`)]);

export const product = pgTable('product', {
  id: uuid().primaryKey().defaultRandom(),
  category: categoryEnum().notNull(),
  brandId: uuid('brand_id').notNull().references(() => brand.id),
  name: text().notNull(),
  mpn: text(),
  description: text(),
  /** Validated against the category's Zod schema before writing. */
  spec: jsonb().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex('product_brand_mpn').on(t.brandId, t.mpn),
  index('product_category').on(t.category),
]);

/** External identifiers, used to avoid duplicates between sources. */
export const productIdentifier = pgTable('product_identifier', {
  productId: uuid('product_id').notNull().references(() => product.id, { onDelete: 'cascade' }),
  type: text().notNull(),
  value: text().notNull(),
}, (t) => [primaryKey({ columns: [t.type, t.value] })]);

/** Where each product's data comes from, per field when known. */
export const specFact = pgTable('spec_fact', {
  id: uuid().primaryKey().defaultRandom(),
  productId: uuid('product_id').notNull().references(() => product.id, { onDelete: 'cascade' }),
  /** "*" when the source covers the whole record. */
  field: text().notNull(),
  value: jsonb(),
  sourceId: uuid('source_id').notNull().references(() => source.id),
  sourceUrl: text('source_url').notNull(),
  retrievedAt: date('retrieved_at').notNull(),
  verifiedAt: date('verified_at'),
}, (t) => [uniqueIndex('spec_fact_unique').on(t.productId, t.field, t.sourceId)]);

/** Journal of catalogue imports. */
export const importRun = pgTable('import_run', {
  id: uuid().primaryKey().defaultRandom(),
  sourceId: uuid('source_id').notNull().references(() => source.id),
  /** Version of the imported data, e.g. a commit hash. */
  snapshot: text().notNull(),
  ranAt: timestamp('ran_at', { withTimezone: true }).notNull().defaultNow(),
  read: integer().notNull(),
  inserted: integer().notNull(),
  updated: integer().notNull(),
  rejected: jsonb().notNull(),
});
