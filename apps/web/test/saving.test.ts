/** Synthetic TEST products: never part of the catalogue. */
import type { Category, Product } from '@pcb/domain';
import { describe, expect, it } from 'vitest';
import { categoryLabels } from '../lib/labels';
import { decodeShare, encodeShare, fromPortable, readFile, toCsv, toFile, toPortable } from '../lib/portable';
import { parsePrice, today, total, type PriceBook } from '../lib/prices';
import { addSaved, isUnsaved, readSaved, renameSaved, sameSelection } from '../lib/saved';
import { emptySelection, type Selection } from '../lib/selection';

const product = (id: string, category: Category, name = `TEST ${id}`): Product =>
  ({ id, ref: `ref-${id}`, category, brand: 'TEST', name, spec: {}, sources: [] });

const catalogue = [product('c', 'cpu'), product('m', 'ram'), product('f', 'fan'), product('s', 'storage')];
const find = (id: string) => catalogue.find((p) => p.id === id);
const byRef = (ref: string) => catalogue.find((p) => p.ref === ref);

const selection: Selection = {
  cpu: 'c', ram: ['m', 'm'], storage: ['s'], fans: [{ id: 'f', zone: 'top', quantity: 3 }], radiatorZone: 'front',
};
const book: PriceBook = {
  c: { cents: 30_000, date: '2026-12-01', origin: 'user' },
  m: { cents: 9_990, date: '2026-11-20', origin: 'user' },
};

describe('prices', () => {
  it('reads French and dotted amounts', () => {
    expect(parsePrice('129,90')).toBe(12_990);
    expect(parsePrice('1 299 €')).toBe(129_900);
    expect(parsePrice('0.5')).toBe(50);
  });

  it('refuses what it cannot read', () => {
    for (const text of ['', 'abc', '-5', '12,345', '1.2.3', '1e5', '1234567']) expect(parsePrice(text)).toBeUndefined();
  });

  it('counts quantities and says how many items have no price', () => {
    expect(total(selection, book)).toEqual({ cents: 49_980, priced: 3, unpriced: 4, oldest: '2026-11-20' });
  });

  it('uses the local calendar day', () => {
    expect(today(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('share link', () => {
  it('round-trips parts, quantities and positions', () => {
    const { portable, missing } = toPortable(selection, find, book, 'Été & jeux');
    expect(missing).toBe(0);
    const decoded = decodeShare(encodeShare(portable))!;
    expect(decoded.name).toBe('Été & jeux');
    const restored = fromPortable(decoded, byRef);
    expect(sameSelection(restored.selection, selection)).toBe(true);
    expect(restored.missing).toBe(0);
  });

  it('carries neither prices nor product names', () => {
    const decoded = decodeShare(encodeShare(toPortable(selection, find, book).portable))!;
    expect(decoded.parts.every((p) => !p.price && !p.name)).toBe(true);
  });

  it('rejects damaged or oversized links', () => {
    for (const text of ['', 'not base64 !', btoa('{"v":2,"p":[]}'), btoa('{"v":1,"p":[]}'), 'a'.repeat(7000)]) {
      expect(decodeShare(text)).toBeUndefined();
    }
  });

  it('counts parts unknown to this catalogue', () => {
    const restored = fromPortable({ parts: [{ ref: 'ref-c', quantity: 1 }, { ref: 'gone', quantity: 1 }] }, byRef);
    expect(restored.missing).toBe(1);
    expect(restored.selection.cpu).toBe('c');
  });

  it('counts selected products it cannot carry', () => {
    expect(toPortable({ ...emptySelection(), cpu: 'unknown' }, find).missing).toBe(1);
  });
});

describe('files', () => {
  const { portable } = toPortable(selection, find, book, 'TEST');

  it('round-trips, marking prices as imported', () => {
    const restored = fromPortable(readFile(toFile(portable))!, byRef);
    expect(sameSelection(restored.selection, selection)).toBe(true);
    expect(restored.prices.c).toEqual({ cents: 30_000, date: '2026-12-01', origin: 'import' });
  });

  it('rejects other files', () => {
    for (const text of ['', '{}', '[1]', JSON.stringify({ format: 'atelier-pc', version: 1, parts: [] })]) {
      expect(readFile(text)).toBeUndefined();
    }
  });

  it('writes a spreadsheet without live formulas', () => {
    const hostile = [product('c', 'cpu', '=HYPERLINK("x")')];
    const csv = toCsv(
      toPortable({ ...emptySelection(), cpu: 'c' }, (id) => hostile.find((p) => p.id === id), book).portable,
      categoryLabels,
    );
    expect(csv).toContain('"\'=HYPERLINK(""x"")"');
    expect(csv).toContain('"300,00"');
    expect(csv.startsWith('﻿')).toBe(true);
  });
});

describe('saved configurations', () => {
  const one = addSaved([], 'Jeu', selection, 'a');

  it('keeps names distinct and copies the selection', () => {
    const two = addSaved(one, 'Jeu', selection, 'b');
    expect(two.map((b) => b.name)).toEqual(['Jeu (2)', 'Jeu']);
    expect(two[0]!.selection).not.toBe(selection);
  });

  it('ignores an empty new name', () => {
    expect(renameSaved(one, 'a', '   ')[0]!.name).toBe('Jeu');
  });

  it('knows when a selection would be lost', () => {
    expect(isUnsaved(one, selection)).toBe(false);
    expect(isUnsaved(one, { ...selection, cpu: undefined })).toBe(true);
    expect(isUnsaved(one, emptySelection())).toBe(false);
  });

  it('drops only the damaged entries of a stored list', () => {
    expect(readSaved([...one, { id: 'broken' }, null])).toHaveLength(1);
    expect(readSaved('nonsense')).toEqual([]);
  });
});
