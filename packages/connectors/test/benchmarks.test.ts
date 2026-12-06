// SYNTHETIC records: invented cards, games and figures, for the parser only.
import { describe, expect, it } from 'vitest';
import { chipKey, parseBenchmarks, resultsFor } from '../src/benchmarks';

const run = (over: Record<string, unknown> = {}) => ({
  gpu_name: 'TEST GeForce RTX 9999 Ti', vram_gb: 12, form_factor: 'desktop', game: 'Jeu fictif', resolution: '1440p',
  graphics_preset: 'High', upscaling: null, frame_generation: false, avg_fps: 100, p1_low: 80, cpu: 'CPU fictif',
  os: 'windows', date: '2026-01-01', synthetic: false, ...over,
});
const file = (records: unknown[], synthetic = false) => ({
  _license: { name: 'CC-BY-4.0' }, metadata: { synthetic_data: synthetic }, records,
});

describe('mesures en jeu', () => {
  it('refuse un fichier annoncé comme généré', () => {
    expect(() => parseBenchmarks(file([run()], true))).toThrow();
  });

  it('écarte les images générées, les valeurs synthétiques et les lignes illisibles', () => {
    const parsed = parseBenchmarks(file([
      run(), run({ synthetic: true }), run({ frame_generation: true }), run({ form_factor: 'laptop' }), { game: 'x' },
    ]));
    expect(parsed.runs).toHaveLength(1);
    expect(parsed.unreadable).toBe(1);
  });

  it('ne confond pas deux puces voisines ni deux tailles de mémoire', () => {
    const { runs } = parseBenchmarks(file([run(), run({ avg_fps: 110 })]));
    expect(resultsFor(runs, { chip: 'GeForce RTX 9999 Ti', vramGb: 12 })).toMatchObject([{ avgFps: 105, runs: 2 }]);
    expect(resultsFor(runs, { chip: 'GeForce RTX 9999', vramGb: 12 })).toEqual([]);
    expect(resultsFor(runs, { chip: 'GeForce RTX 9999 Ti', vramGb: 16 })).toEqual([]);
  });

  it('ne mélange pas deux systèmes', () => {
    const { runs } = parseBenchmarks(file([run(), run({ os: 'linux', avg_fps: 60 })]));
    expect(resultsFor(runs, { chip: 'GeForce RTX 9999 Ti' }).map((r) => [r.os, r.avgFps]))
      .toEqual(expect.arrayContaining([['Windows', 100], ['Linux', 60]]));
  });

  it('reconnaît le nom de la puce', () => {
    expect(chipKey('MSI GeForce RTX 4070 SUPER Ventus 2X')).toBe('rtx 4070 super');
    expect(chipKey('Radeon RX 7900 XTX')).toBe('rx 7900 xtx');
    expect(chipKey('Arc B580')).toBe('arc b580');
    expect(chipKey('Carte inconnue')).toBeUndefined();
  });
});
