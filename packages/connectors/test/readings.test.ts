/** Synthetic TEST products. The real readings are only checked for validity. */
import { specSchemas, type Category, type Product } from '@pcb/domain';
import { describe, expect, it } from 'vitest';
import { applyReadings, readings, type Reading } from '../src/readings';

const product = (id: string, category: Category, spec: object = {}): Product =>
  ({ id, ref: `ref-${id}`, category, brand: 'TEST', name: `TEST ${id}`, spec, sources: [] });
const reading = (ref: string, extra: Partial<Reading>): Reading =>
  ({ ref, product: 'TEST', url: 'https://example.test/page', readAt: '2026-01-01', ...extra });

describe('applyReadings', () => {
  const catalogue = [product('case', 'case', { maxCpuCoolerHeightMm: 170 }), product('mb', 'motherboard'), product('cpu', 'cpu')];

  it('completes and replaces figures, reporting each difference, without touching the input', () => {
    const { products, conflicts } = applyReadings(catalogue, [
      reading('ref-case', { spec: { maxCpuCoolerHeightMm: 145, maxPsuLengthMm: 255 } }),
    ]);
    expect(products[0]!.spec).toEqual({ maxCpuCoolerHeightMm: 145, maxPsuLengthMm: 255 });
    expect(conflicts).toEqual([{ ref: 'ref-case', field: 'maxCpuCoolerHeightMm', imported: 170, read: 145 }]);
    expect(products[0]!.sources.map((s) => s.url)).toEqual(['https://example.test/page']);
    expect(catalogue[0]!.spec).toEqual({ maxCpuCoolerHeightMm: 170 });
  });

  it('turns processor refs into local ids and never claims a complete list', () => {
    const { products } = applyReadings(catalogue, [
      reading('ref-mb', { cpuSupport: [{ cpuRefs: ['ref-cpu', 'ref-gone'], minBiosVersion: '1' }] }),
    ]);
    expect(products[1]!.spec).toEqual({ cpuSupport: [{ cpuId: 'cpu', minBiosVersion: '1' }] });
  });

  it('lists readings whose product is absent', () => {
    expect(applyReadings(catalogue, [reading('nowhere', {})]).unmatched).toEqual(['nowhere']);
  });

  it('refuses an invalid figure', () => {
    expect(() => applyReadings(catalogue, [reading('ref-case', { spec: { maxPsuLengthMm: 0 } })])).toThrow();
  });
});

describe('recorded readings', () => {
  it('each name an https page and a day', () => {
    for (const r of readings) {
      expect(r.url).toMatch(/^https:\/\//);
      expect(r.readAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('are valid for one of the categories', () => {
    for (const r of readings.filter((x) => x.spec)) {
      expect(Object.values(specSchemas).some((schema) => schema.safeParse(r.spec).success), r.product).toBe(true);
    }
  });
});
