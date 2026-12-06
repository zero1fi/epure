// SYNTHETIC products from the engine fixtures.
import { emptyBuild } from '@pcb/domain';
import { describe, expect, it } from 'vitest';
import { aio, airCooler, fan, fullBuild, gpu, motherboard, pcCase, ram, ssd } from '../../compat/test/fixtures';
import { caseLook, layoutBuild, type ScenePart } from '../src';

const sized = () => pcCase({ widthMm: 230, heightMm: 470, depthMm: 450 });
const inside = (p: ScenePart, size: number[]) =>
  p.center.every((c, i) => Math.abs(c) + p.size[i]! / 2 <= size[i]! / 2 + 0.001);

describe('montage 3D', () => {
  it('reprend les dimensions du catalogue', () => {
    const scene = layoutBuild(fullBuild({ case: sized(), gpu: gpu({ lengthMm: 300, slotWidth: 3 }) }));
    expect(scene.case).toMatchObject({ size: [450, 470, 230], measured: true });
    const card = scene.parts.find((p) => p.kind === 'gpu')!;
    expect(card.size[0]).toBe(300);
    expect(card.size[1]).toBeCloseTo(3 * 20.32 - 2);
    expect(card.assumed).toEqual(['hauteur']);
  });

  it('garde dans le boîtier un montage courant', () => {
    const scene = layoutBuild(fullBuild({
      case: sized(), storage: [ssd(), ssd('hdd', { kind: 'hdd', interface: 'sata', formFactor: '3.5' })],
      fans: [{ fan: fan(), zone: 'front', quantity: 3 }, { fan: fan(), zone: 'rear', quantity: 1 }],
    }));
    expect(scene.parts.filter((p) => !inside(p, scene.case.size)).map((p) => p.key)).toEqual([]);
  });

  it('laisse dépasser une carte trop longue au lieu de la raccourcir', () => {
    const scene = layoutBuild(fullBuild({ case: sized(), gpu: gpu({ lengthMm: 480 }) }));
    const card = scene.parts.find((p) => p.kind === 'gpu')!;
    expect(inside(card, scene.case.size)).toBe(false);
  });

  it('habille le boîtier d’après son nom', () => {
    expect(caseLook('Fractal Design North Chalk White')).toEqual({ tone: 'white', front: 'slats' });
    expect(caseLook('Corsair 4000D Airflow Black')).toEqual({ tone: 'black', front: 'mesh' });
    expect(caseLook('Lian Li O11 Dynamic EVO')).toEqual({ tone: 'black', front: 'glass' });
    expect(caseLook('Boîtier sans indice')).toEqual({ tone: 'black', front: 'solid' });
  });

  it('signale un gabarit générique', () => {
    const scene = layoutBuild(fullBuild());
    expect(scene.case.measured).toBe(false);
    expect(scene.notes.join()).toContain('gabarit générique');
  });

  it('dessine les barrettes dans la limite des emplacements', () => {
    const scene = layoutBuild({ ...emptyBuild(), motherboard: motherboard({ memorySlots: 2 }), ram: [ram(), ram()] });
    expect(scene.parts.filter((p) => p.kind === 'ram')).toHaveLength(2);
    expect(scene.notes.join()).toContain('2 barrette(s)');
  });

  it('place le radiateur et ses ventilateurs dans la zone choisie', () => {
    const scene = layoutBuild(fullBuild({ case: sized(), cooler: aio(), radiatorZone: 'front' }));
    const radiator = scene.parts.find((p) => p.kind === 'radiator')!;
    expect(radiator.axis).toBe('x');
    expect(radiator.size).toEqual([27, 397, 120]);
    expect(scene.parts.filter((p) => p.key.startsWith('radiator-fan'))).toHaveLength(3);
  });

  it('ne dessine pas plus de ventilateurs que la paroi n’en contient', () => {
    const scene = layoutBuild(fullBuild({ case: sized(), fans: [{ fan: fan(), zone: 'top', quantity: 6 }] }));
    expect(scene.parts.filter((p) => p.kind === 'fan')).toHaveLength(3);
    expect(scene.notes.join()).toContain('non dessiné');
  });

  it('n’allume que les pièces annoncées RGB', () => {
    const scene = layoutBuild(fullBuild({ ram: [ram({ rgb: true })], cooler: airCooler() }));
    expect(scene.parts.filter((p) => p.rgb).map((p) => p.kind)).toEqual(['ram', 'ram']);
  });
});
