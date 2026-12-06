import { beforeAll, describe, expect, it } from 'vitest';
import { importRecords, listProducts, openDatabase, type CatalogueRecord, type Database } from '../src';

// SYNTHETIC data, inserted into a throwaway in-memory database only.
const source = {
  name: 'fixture', url: 'https://example.test', license: 'test', commercialUse: false, historyAllowed: false,
};
const snapshot = { id: 'v1', retrievedAt: '2026-01-02' };
const sample: CatalogueRecord<'cpu'> = {
  category: 'cpu', brand: 'TEST', name: 'TEST cpu', mpn: 'TEST-1', spec: { socket: 'AM5', cores: 8 },
  externalId: 'a', recordUrl: 'https://example.test/cpu',
};

describe('catalogue en base', () => {
  let db: Database;
  beforeAll(async () => { db = await openDatabase(); }, 60_000);

  it('enregistre un produit avec sa provenance, sans inventer de vérification', async () => {
    const report = await importRecords(db, source, snapshot, [sample]);
    expect(report).toMatchObject({ read: 1, inserted: 1, updated: 0, rejected: {} });
    expect(await listProducts(db, 'cpu')).toMatchObject([{
      brand: 'TEST', name: 'TEST cpu', mpn: 'TEST-1', spec: { socket: 'AM5', cores: 8 },
      sources: [{ name: 'fixture', url: 'https://example.test/cpu', retrievedAt: '2026-01-02' }],
    }]);
    expect((await listProducts(db, 'cpu'))[0]!.sources[0]).not.toHaveProperty('verifiedAt');
  });

  it('met à jour sans dupliquer et garde le même identifiant', async () => {
    const [before] = await listProducts(db, 'cpu');
    const report = await importRecords(db, source, snapshot, [{ ...sample, name: 'TEST renommé' }]);
    expect(report).toMatchObject({ inserted: 0, updated: 1 });
    expect(await listProducts(db, 'cpu')).toMatchObject([{ id: before!.id, name: 'TEST renommé' }]);
  });

  it('rejette un doublon marque + référence, quelle que soit la casse', async () => {
    const report = await importRecords(db, source, snapshot, [{ ...sample, brand: 'test', externalId: 'b' }]);
    expect(report.rejected).toEqual({ 'doublon marque + référence': 1 });
    expect(await listProducts(db, 'cpu')).toHaveLength(1);
  });

  it('rejette une caractéristique invalide ou inconnue', async () => {
    const report = await importRecords(db, source, snapshot, [
      { ...sample, mpn: 'TEST-2', externalId: 'c', spec: { cores: 0 } },
      { ...sample, mpn: 'TEST-3', externalId: 'd', spec: { couleur: 'rouge' } as object },
    ]);
    expect(report.rejected).toEqual({ 'caractéristiques invalides': 2 });
    expect(await listProducts(db, 'cpu')).toHaveLength(1);
  });
});
