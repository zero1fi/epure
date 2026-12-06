/**
 * Loads the whole catalogue in memory once, then closes the database.
 * Restart the server after a new import.
 */
import { existsSync } from 'node:fs';
import path from 'node:path';
import { applyReadings, readings } from '@pcb/connectors/readings';
import { listProducts, openDatabase } from '@pcb/db';
import { categories, type Product } from '@pcb/domain';

export interface Catalogue {
  products: Product[];
  byId: (id: string) => Product | undefined;
  byRef: (ref: string) => Product | undefined;
}

const root = path.resolve(/*turbopackIgnore: true*/ process.cwd(), '../..');

async function load(): Promise<Catalogue> {
  const dataDir = process.env.PCB_DATA_DIR ?? path.join(/*turbopackIgnore: true*/ root, '.data/db');
  if (!existsSync(/*turbopackIgnore: true*/ dataDir)) throw new CatalogueMissing();
  const db = await openDatabase(dataDir, path.join(/*turbopackIgnore: true*/ root, 'packages/db/migrations'));
  try {
    const products: Product[] = [];
    for (const category of categories) products.push(...(await listProducts(db, category)));
    if (!products.length) throw new CatalogueMissing();
    // Figures read from manufacturer pages complete the imported ones, and survive re-imports.
    const completed = applyReadings(products, readings).products;
    const index = new Map(completed.map((p) => [p.id, p]));
    const refs = new Map(completed.flatMap((p) => (p.ref ? [[p.ref, p] as const] : [])));
    return { products: completed, byId: (id) => index.get(id), byRef: (ref) => refs.get(ref) };
  } finally {
    await db.$client.close();
  }
}

export class CatalogueMissing extends Error {
  constructor() {
    super('Catalogue vide. Lancez « npm run catalogue:import » puis redémarrez le serveur.');
  }
}

// Kept on globalThis so that development reloads do not open the database twice.
const store = globalThis as typeof globalThis & { pcbCatalogueCompleted?: Promise<Catalogue> };

export function getCatalogue(): Promise<Catalogue> {
  store.pcbCatalogueCompleted ??= load().catch((error: unknown) => {
    delete store.pcbCatalogueCompleted;
    throw error;
  });
  return store.pcbCatalogueCompleted;
}
