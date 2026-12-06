/**
 * Measured game results from Open GPU Benchmarks (CC BY 4.0).
 *
 * A figure is shown only for the same graphics chip with the same memory size, with the
 * conditions it was measured in. Nothing is interpolated, scaled or estimated.
 */
import { z } from 'zod';

export const BENCHMARK_SOURCE = {
  name: 'Open GPU Benchmarks',
  url: 'https://opengpubenchmarks.com',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/deed.fr',
  file: 'https://opengpubenchmarks.com/api/v1/official.json',
} as const;

const recordSchema = z.object({
  gpu_name: z.string(),
  vram_gb: z.number().nullish(),
  form_factor: z.string().nullish(),
  game: z.string(),
  game_type: z.string().nullish(),
  resolution: z.string(),
  graphics_preset: z.string(),
  upscaling: z.string().nullish(),
  frame_generation: z.union([z.boolean(), z.string()]).nullish(),
  avg_fps: z.number().positive(),
  p1_low: z.number().positive().nullish(),
  cpu: z.string(),
  os: z.string(),
  date: z.string().nullish(),
  synthetic: z.boolean(),
});

const fileSchema = z.object({
  _license: z.object({ name: z.literal('CC-BY-4.0') }),
  metadata: z.object({ synthetic_data: z.literal(false), generated_at: z.string().optional() }),
  records: z.array(z.unknown()),
});

export type BenchmarkRun = z.infer<typeof recordSchema>;

export interface Benchmarks {
  generatedAt?: string;
  runs: BenchmarkRun[];
  /** Records left out because they could not be read. */
  unreadable: number;
}

/** Throws when the file is not what it claims: another licence, or generated data. */
export function parseBenchmarks(json: unknown): Benchmarks {
  const file = fileSchema.parse(json);
  const parsed = file.records.map((r) => recordSchema.safeParse(r));
  const readable = parsed.flatMap((r) => (r.success ? [r.data] : []));
  const off = (v: BenchmarkRun['frame_generation']) => !v || v === 'off' || v === 'none';
  return {
    generatedAt: file.metadata.generated_at,
    unreadable: parsed.length - readable.length,
    // Real desktop game runs only: generated frames and synthetic tests are not comparable.
    runs: readable.filter((r) => !r.synthetic && off(r.frame_generation)
      && !/synthetic/i.test(r.game_type ?? '') && !/laptop|mobile|handheld/i.test(r.form_factor ?? '')),
  };
}

/** "MSI GeForce RTX 4070 SUPER Ventus" → "rtx 4070 super". */
export function chipKey(name: string): string | undefined {
  const match = /\b(rtx|gtx|rx|arc)\s*([ab]?\d{3,4})\s*(ti\s*super|ti|super|xtx|xt|gre)?\b/i.exec(name);
  return match ? match.slice(1).filter(Boolean).join(' ').replace(/\s+/g, ' ').toLowerCase() : undefined;
}

export interface GameResult {
  game: string;
  resolution: string;
  preset: string;
  upscaling?: string;
  cpu: string;
  os: string;
  avgFps: number;
  p1Low?: number;
  runs: number;
  latest?: string;
}

const mean = (values: number[]) => Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;

export function resultsFor(runs: BenchmarkRun[], gpu: { chip: string; vramGb?: number }): GameResult[] {
  const wanted = chipKey(gpu.chip);
  if (!wanted) return [];
  const groups = new Map<string, BenchmarkRun[]>();
  for (const run of runs) {
    if (chipKey(run.gpu_name) !== wanted) continue;
    // Same name, other memory size: a different card.
    if (gpu.vramGb && run.vram_gb && gpu.vramGb !== run.vram_gb) continue;
    // Two systems give different figures: they are never averaged together.
    const key = [run.game, run.resolution, run.graphics_preset, run.upscaling ?? '', run.cpu, run.os.toLowerCase()].join('|');
    groups.set(key, [...(groups.get(key) ?? []), run]);
  }
  return [...groups.values()].map((list) => {
    const first = list[0]!;
    const lows = list.flatMap((r) => r.p1_low ?? []);
    const upscaling = first.upscaling && !/^(off|none|native)$/i.test(first.upscaling) ? first.upscaling : undefined;
    return {
      game: first.game, resolution: first.resolution, preset: first.graphics_preset, upscaling, cpu: first.cpu,
      os: { windows: 'Windows', linux: 'Linux' }[first.os.toLowerCase()] ?? first.os,
      avgFps: mean(list.map((r) => r.avg_fps)), p1Low: lows.length ? mean(lows) : undefined,
      runs: list.length, latest: list.flatMap((r) => r.date ?? []).sort().at(-1),
    };
  }).sort((a, b) => a.game.localeCompare(b.game) || a.resolution.localeCompare(b.resolution) || a.preset.localeCompare(b.preset));
}
