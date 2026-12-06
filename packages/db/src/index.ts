import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { specSchemas, type Category, type Product, type SourceRef, type Spec } from '@pcb/domain';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from './schema';

export * as schema from './schema';

/** Resolved on demand: bundlers (the web app) pass the folder explicitly. */
const defaultMigrations = () => join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

/** Opens the local database and applies pending migrations. In memory without `dataDir`. */
export async function openDatabase(dataDir?: string, migrationsFolder = defaultMigrations()) {
  const client = new PGlite(dataDir);
  const db = drizzle({ client, schema });
  await migrate(db, { migrationsFolder });
  return db;
}

export type Database = Awaited<ReturnType<typeof openDatabase>>;

export interface SourceInfo {
  name: string;
  url: string;
  license: string;
  commercialUse: boolean;
  historyAllowed: boolean;
}

export interface CatalogueRecord<C extends Category = Category> {
  category: C;
  brand: string;
  name: string;
  mpn?: string;
  spec: Spec<C>;
  /** Stable identifier of the record within its source. */
  externalId: string;
  /** Page or file this record comes from. */
  recordUrl: string;
  verifiedAt?: string;
}

export interface ImportReport {
  read: number;
  inserted: number;
  updated: number;
  /** Count per rejection reason. */
  rejected: Record<string, number>;
}

const CHUNK = 500;
const chunks = <T>(items: T[]) =>
  Array.from({ length: Math.ceil(items.length / CHUNK) }, (_, i) => items.slice(i * CHUNK, (i + 1) * CHUNK));

/**
 * Inserts or updates the records of one source snapshot. Re-running is safe: records are
 * matched on their external identifier. A record whose spec is invalid, or whose
 * (brand, part number) already belongs to another record, is rejected and counted.
 */
export async function importRecords(
  db: Database,
  source: SourceInfo,
  snapshot: { id: string; retrievedAt: string },
  records: CatalogueRecord[],
  rejected: Record<string, number> = {},
): Promise<ImportReport> {
  const report: ImportReport = {
    read: records.length + Object.values(rejected).reduce((a, b) => a + b, 0),
    inserted: 0,
    updated: 0,
    rejected: { ...rejected },
  };
  const reject = (reason: string) => { report.rejected[reason] = (report.rejected[reason] ?? 0) + 1; };

  await db.transaction(async (tx) => {
    await tx.insert(schema.source).values(source).onConflictDoNothing();
    const [src] = await tx.select().from(schema.source).where(eq(schema.source.name, source.name));
    const sourceId = src!.id;

    const brandNames = [...new Map(records.map((r) => [r.brand.toLowerCase(), r.brand])).values()];
    for (const part of chunks(brandNames)) {
      await tx.insert(schema.brand).values(part.map((name) => ({ name }))).onConflictDoNothing();
    }
    const brandIds = new Map((await tx.select().from(schema.brand)).map((b) => [b.name.toLowerCase(), b.id]));

    const known = new Map((await tx.select().from(schema.productIdentifier)
      .where(eq(schema.productIdentifier.type, source.name))).map((i) => [i.value, i.productId]));
    const mpnOwner = new Map((await tx.select({
      id: schema.product.id, brandId: schema.product.brandId, mpn: schema.product.mpn,
    }).from(schema.product)).filter((p) => p.mpn).map((p) => [`${p.brandId}|${p.mpn}`, p.id]));

    const products: (typeof schema.product.$inferInsert)[] = [];
    const identifiers: (typeof schema.productIdentifier.$inferInsert)[] = [];
    const facts: (typeof schema.specFact.$inferInsert)[] = [];

    for (const record of records) {
      const parsed = specSchemas[record.category].safeParse(record.spec);
      if (!parsed.success) { reject('caractéristiques invalides'); continue; }

      const existing = known.get(record.externalId);
      const id = existing ?? crypto.randomUUID();
      const brandId = brandIds.get(record.brand.toLowerCase())!;
      if (record.mpn) {
        const key = `${brandId}|${record.mpn}`;
        const owner = mpnOwner.get(key);
        if (owner && owner !== id) { reject('doublon marque + référence'); continue; }
        mpnOwner.set(key, id);
      }

      const row = {
        id, category: record.category, brandId, name: record.name, mpn: record.mpn ?? null, spec: parsed.data,
      };
      if (existing) {
        await tx.update(schema.product).set({ ...row, updatedAt: new Date() }).where(eq(schema.product.id, id));
        report.updated++;
      } else {
        known.set(record.externalId, id);
        products.push(row);
        identifiers.push({ productId: id, type: source.name, value: record.externalId });
        report.inserted++;
      }
      facts.push({
        productId: id, field: '*', sourceId, sourceUrl: record.recordUrl,
        retrievedAt: snapshot.retrievedAt, verifiedAt: record.verifiedAt ?? null,
      });
    }

    for (const part of chunks(products)) await tx.insert(schema.product).values(part);
    for (const part of chunks(identifiers)) await tx.insert(schema.productIdentifier).values(part);
    for (const part of chunks(facts)) {
      await tx.insert(schema.specFact).values(part).onConflictDoUpdate({
        target: [schema.specFact.productId, schema.specFact.field, schema.specFact.sourceId],
        set: {
          sourceUrl: sql`excluded.source_url`,
          retrievedAt: sql`excluded.retrieved_at`,
          verifiedAt: sql`excluded.verified_at`,
        },
      });
    }
    await tx.insert(schema.importRun).values({ sourceId, snapshot: snapshot.id, ...report });
  });

  return report;
}

export async function listProducts<C extends Category>(db: Database, category: C): Promise<Product<C>[]> {
  const rows = await db.select({
    id: schema.product.id,
    name: schema.product.name,
    mpn: schema.product.mpn,
    spec: schema.product.spec,
    brand: schema.brand.name,
  })
    .from(schema.product)
    .innerJoin(schema.brand, eq(schema.product.brandId, schema.brand.id))
    .where(eq(schema.product.category, category))
    .orderBy(schema.brand.name, schema.product.name);

  const facts = await db.select({
    productId: schema.specFact.productId,
    name: schema.source.name,
    url: schema.specFact.sourceUrl,
    retrievedAt: schema.specFact.retrievedAt,
    verifiedAt: schema.specFact.verifiedAt,
  })
    .from(schema.specFact)
    .innerJoin(schema.source, eq(schema.specFact.sourceId, schema.source.id))
    .innerJoin(schema.product, eq(schema.specFact.productId, schema.product.id))
    .where(eq(schema.product.category, category));

  const refs = new Map((await db.select({
    productId: schema.productIdentifier.productId,
    value: schema.productIdentifier.value,
  })
    .from(schema.productIdentifier)
    .innerJoin(schema.product, eq(schema.productIdentifier.productId, schema.product.id))
    .where(eq(schema.product.category, category))).map((r) => [r.productId, r.value]));

  const sources = new Map<string, SourceRef[]>();
  for (const { productId, verifiedAt, ...ref } of facts) {
    const list = sources.get(productId) ?? [];
    list.push({ ...ref, ...(verifiedAt ? { verifiedAt } : {}) });
    sources.set(productId, list);
  }

  return rows.map((row) => ({
    id: row.id,
    category,
    ...(refs.has(row.id) ? { ref: refs.get(row.id)! } : {}),
    brand: row.brand,
    name: row.name,
    ...(row.mpn ? { mpn: row.mpn } : {}),
    spec: specSchemas[category].parse(row.spec) as Spec<C>,
    sources: sources.get(row.id) ?? [],
  }));
}
