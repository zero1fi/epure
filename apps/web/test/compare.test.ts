// SYNTHETIC products: invented names and figures, for the comparison logic only.
import type { Product } from '@pcb/domain';
import { describe, expect, it } from 'vitest';
import { compare } from '../lib/compare';

const cpu = (name: string, spec: Product<'cpu'>['spec']): Product => ({
  id: name, category: 'cpu', brand: 'Test', name, spec, sources: [],
});

describe('comparaison', () => {
  it('signale les lignes qui diffèrent et marque la valeur la plus haute', () => {
    const rows = compare([
      cpu('A', { socket: 'AM5', cores: 6, tdpW: 65 }),
      cpu('B', { socket: 'AM5', cores: 8, tdpW: 105 }),
    ]);
    const byLabel = Object.fromEntries(rows.map((r) => [r.label, r]));
    expect(byLabel['Socket']).toMatchObject({ differs: false });
    expect(byLabel['Cœurs']).toMatchObject({ differs: true });
    expect(byLabel['Cœurs']!.cells.map((c) => c.highest)).toEqual([false, true]);
    // Lower or higher TDP is not "better": it is never marked.
    expect(byLabel['TDP']!.cells.every((c) => !c.highest)).toBe(true);
  });

  it('garde une donnée inconnue inconnue et omet une ligne que personne ne documente', () => {
    const rows = compare([cpu('A', { socket: 'AM5', cores: 6 }), cpu('B', { socket: 'AM5' })]);
    const cores = rows.find((r) => r.label === 'Cœurs')!;
    expect(cores.cells.map((c) => c.text)).toEqual(['6', undefined]);
    expect(cores.cells.every((c) => !c.highest)).toBe(true);
    expect(rows.find((r) => r.label === 'Threads')).toBeUndefined();
  });

  it('ne marque rien quand les valeurs sont égales', () => {
    const rows = compare([cpu('A', { cores: 8 }), cpu('B', { cores: 8 })]);
    expect(rows[0]!.cells.every((c) => !c.highest)).toBe(true);
  });

  it('ne compare rien sans produit', () => {
    expect(compare([])).toEqual([]);
  });
});
