/**
 * The catalogue as the hosted site has it: static JSON files written by `npm run data:export`,
 * read by the browser. Filtering and compatibility checks run here, with the same code as before.
 */
import { parseBenchmarks, resultsFor, type GameResult } from '@pcb/connectors/benchmarks';
import { categories, type Category, type Product } from '@pcb/domain';
import { findCandidates, type CandidatePage, type CandidateQuery } from '../candidates';
import { selectionIds, type Selection } from '../selection';

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? '';
const files = new Map<string, Promise<unknown>>();

function read<T>(name: string): Promise<T> {
  let pending = files.get(name);
  if (!pending) {
    pending = fetch(`${base}/data/${name}.json`).then((response) => {
      if (!response.ok) throw new Error(`${name}: ${response.status}`);
      return response.json();
    });
    // A failed download is retried on the next call.
    pending.catch(() => files.delete(name));
    files.set(name, pending);
  }
  return pending as Promise<T>;
}

const loadCategory = (category: Category) => read<Product[]>(category);

export const CATALOGUE_UNAVAILABLE = 'Catalogue indisponible, réessayez en rechargeant la page.';

/** Candidates of one family against the current selection. */
export async function candidates(query: CandidateQuery): Promise<CandidatePage> {
  const family = await loadCategory(query.category);
  // The checks need the products already chosen, whatever their family.
  const chosen = new Map<string, Product>();
  const wanted = new Set(selectionIds(query.selection));
  const others = categories.filter((c) => c !== query.category);
  for (const list of await Promise.all(others.filter((c) => needs(query.selection, c)).map(loadCategory))) {
    for (const p of list) if (wanted.has(p.id)) chosen.set(p.id, p);
  }
  for (const p of family) if (wanted.has(p.id)) chosen.set(p.id, p);
  return findCandidates(family, (id) => chosen.get(id), query);
}

/** Whether the selection holds something of this family, so that its file is worth loading. */
function needs(selection: Selection, category: Category): boolean {
  switch (category) {
    case 'ram': return selection.ram.length > 0;
    case 'storage': return selection.storage.length > 0;
    case 'fan': return selection.fans.length > 0;
    default: return Boolean(selection[category]);
  }
}

/** Products by id, or by source reference. Ids are the source reference on the hosted site. */
export async function findProducts(wanted: { ids?: string[]; refs?: string[] }): Promise<Product[]> {
  const keys = new Set([...(wanted.ids ?? []), ...(wanted.refs ?? [])]);
  if (!keys.size) return [];
  const lists = await Promise.all(categories.map(loadCategory));
  return lists.flatMap((list) => list.filter((p) => keys.has(p.id) || (p.ref !== undefined && keys.has(p.ref))));
}

export interface GpuResults {
  /** False when the measurements file is not part of this site. */
  imported: boolean;
  results: GameResult[];
  generatedAt?: string;
}

export async function gpuResults(product: Product | undefined): Promise<GpuResults> {
  let raw: unknown;
  try {
    raw = await read<unknown>('benchmarks');
  } catch {
    return { imported: false, results: [] };
  }
  const { runs, generatedAt } = parseBenchmarks(raw);
  if (product?.category !== 'gpu') return { imported: true, results: [], generatedAt };
  const { chip, vramGb } = (product as Product<'gpu'>).spec;
  return { imported: true, generatedAt, results: resultsFor(runs, { chip: chip ?? product.name, vramGb }) };
}
