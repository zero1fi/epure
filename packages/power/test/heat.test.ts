// SYNTHETIC parts from the compat fixtures: invented figures, for the logic only.
import { describe, expect, it } from 'vitest';
import { aio, airCooler, cpu, fan, fullBuild, gpu } from '../../compat/test/fixtures';
import { describeCooling } from '../src/heat';

describe('chaleur et refroidissement', () => {
  it('additionne les puissances documentées et ne calcule aucune température', () => {
    const r = describeCooling(fullBuild());
    expect(r.heatW).toBe(160 + 250);
    expect(r.sources.map((s) => s.label)).toEqual(['Processeur (puissance maximale)', 'Carte graphique']);
    expect(JSON.stringify(r)).not.toMatch(/°C/);
  });

  it('signale la puissance de refroidissement absente au lieu de l’inventer', () => {
    const r = describeCooling(fullBuild());
    expect(r.missing.some((m) => m.startsWith('puissance de refroidissement'))).toBe(true);
  });

  it('ne signale rien quand la puissance de refroidissement est documentée', () => {
    const r = describeCooling(fullBuild({ cooler: airCooler({ ratedCoolingW: 220 }) }));
    expect(r.missing).toEqual([]);
  });

  it('garde un total partiel quand une puissance manque', () => {
    const r = describeCooling(fullBuild({ gpu: gpu({ boardPowerW: undefined }) }));
    expect(r.heatW).toBe(160);
    expect(r.missing.some((m) => m.startsWith('consommation'))).toBe(true);
  });

  it('décrit le refroidisseur et compte les ventilateurs par zone', () => {
    const f = fan();
    const r = describeCooling(fullBuild({
      cooler: aio(),
      fans: [{ fan: f, zone: 'front', quantity: 2 }, { fan: f, zone: 'rear', quantity: 1 }, { fan: f, zone: 'front', quantity: 1 }],
    }));
    expect(r.cooler).toEqual(['Watercooling tout-en-un, radiateur 360 mm', '3 ventilateurs fournis']);
    expect(r.fans).toEqual([{ zone: 'front', count: 3 }, { zone: 'rear', count: 1 }]);
    expect(r.suppliedFans).toBe(3);
  });

  it('réclame un refroidisseur quand le processeur n’en fournit pas', () => {
    const r = describeCooling(fullBuild({ cooler: undefined, cpu: cpu({ includedCooler: false }) }));
    expect(r.missing).toContain('refroidisseur du processeur');
  });
});
