// SYNTHETIC products from the engine fixtures.
import { describe, expect, it } from 'vitest';
import { cpu, motherboard, part, ram } from '../../../packages/compat/test/fixtures';
import { findCandidates } from '../lib/candidates';
import { addToSelection, emptySelection, selectionIds, toBuild } from '../lib/selection';

const processor = cpu();
const boards = [
  part('motherboard', { ...motherboard().spec, socket: 'LGA1700' }, 'intel'),
  part('motherboard', { ...motherboard().spec }, 'amd-ok'),
  part('motherboard', { ...motherboard().spec, socket: undefined }, 'amd-unknown'),
];
const catalogue = [processor, ...boards];
const byId = (id: string) => catalogue.find((p) => p.id === id);
const withCpu = addToSelection(emptySelection(), processor);

describe('recherche de candidats', () => {
  it('masque les incompatibles et les compte', () => {
    const page = findCandidates(catalogue, byId, { category: 'motherboard', selection: withCpu });
    expect(page.hidden).toBe(1);
    // Both remaining boards lack a verifiable point; the one with fewer unknowns comes first.
    expect(page.items.map((c) => c.product.id)).toEqual(['amd-ok', 'amd-unknown']);
    expect(page.items[1]!.status).toBe('non_verifie');
  });

  it('les montre à la demande, en dernier', () => {
    const page = findCandidates(catalogue, byId, { category: 'motherboard', selection: withCpu, includeIncompatible: true });
    expect(page.total).toBe(3);
    expect(page.items.at(-1)!.product.id).toBe('intel');
  });

  it('n’annonce aucun statut quand rien n’est contrôlable', () => {
    const page = findCandidates(catalogue, byId, { category: 'cpu', selection: emptySelection() });
    expect(page.items[0]!.status).toBeNull();
  });

  it('cherche tous les mots, sans tenir compte de la casse', () => {
    const page = findCandidates(catalogue, byId, { category: 'motherboard', selection: emptySelection(), search: 'test AMD-OK' });
    expect(page.items.map((c) => c.product.id)).toEqual(['amd-ok']);
  });
});

describe('sélection', () => {
  it('remplace une pièce unique et cumule la mémoire', () => {
    const kit = ram();
    let s = addToSelection(withCpu, kit);
    s = addToSelection(s, kit);
    expect(s.ram).toHaveLength(2);
    expect(selectionIds(s)).toEqual(['test-cpu', 'test-ram']);
  });

  it('ignore une référence disparue ou d’une autre catégorie', () => {
    const build = toBuild({ ...emptySelection(), cpu: 'absent', gpu: processor.id }, byId);
    expect(build.cpu).toBeUndefined();
    expect(build.gpu).toBeUndefined();
  });
});
