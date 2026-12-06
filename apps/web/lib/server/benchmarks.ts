/** Reads the locally imported measurements. Nothing is fetched while the site runs. */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { parseBenchmarks, resultsFor, type GameResult } from '@pcb/connectors/benchmarks';
import type { Product } from '@pcb/domain';

export interface GpuResults {
  /** False until `npm run benchmarks:import` has been run. */
  imported: boolean;
  results: GameResult[];
  generatedAt?: string;
}

export function gpuResults(product: Product | undefined): GpuResults {
  const file = path.resolve(/*turbopackIgnore: true*/ process.cwd(), '../..', '.data/benchmarks/official.json');
  if (!existsSync(/*turbopackIgnore: true*/ file)) return { imported: false, results: [] };
  try {
    const { runs, generatedAt } = parseBenchmarks(JSON.parse(readFileSync(/*turbopackIgnore: true*/ file, 'utf8')));
    if (product?.category !== 'gpu') return { imported: true, results: [], generatedAt };
    const { chip, vramGb } = (product as Product<'gpu'>).spec;
    return { imported: true, generatedAt, results: resultsFor(runs, { chip: chip ?? product.name, vramGb }) };
  } catch (error) {
    console.error('Fichier de mesures illisible :', error);
    return { imported: false, results: [] };
  }
}
