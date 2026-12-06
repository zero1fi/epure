/**
 * Writes the catalogue as static files for the hosted site: `npm run data:export`.
 *
 * Reads the local import (nothing is fetched), applies the manufacturer-page readings, and writes
 * one JSON file per family under `public/data`. Product ids become the source reference, which is
 * the same on every installation, so that a configuration kept in a visitor's browser survives a
 * new export.
 */
import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { categories, type Product } from '@pcb/domain';
import { getCatalogue } from '../lib/server/catalogue';
import { computeExample } from '../lib/server/example';

const root = path.resolve(process.cwd(), '../..');
const out = path.join(process.cwd(), 'public/data');

const { products } = await getCatalogue();
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const counts: Record<string, number> = {};
for (const category of categories) {
  const list = products.filter((p) => p.category === category).map((p): Product => ({ ...p, id: p.ref ?? p.id }));
  counts[category] = list.length;
  writeFileSync(path.join(out, `${category}.json`), JSON.stringify(list));
}

const example = await computeExample();
if (example) writeFileSync(path.join(out, 'example.json'), JSON.stringify(example));

const benchmarks = path.join(root, '.data/benchmarks/official.json');
if (existsSync(benchmarks)) copyFileSync(benchmarks, path.join(out, 'benchmarks.json'));

// The licence of the published data travels with it: the export clears the folder first.
writeFileSync(path.join(out, 'LICENCE.txt'), `Ces fichiers sont une conversion du catalogue BuildCores OpenDB
(https://github.com/buildcores/buildcores-open-db), licence CC BY-NC-SA 4.0
(https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr), avec des valeurs complétées
d'après les pages des fabricants. Usage non commercial uniquement, attribution
obligatoire, partage dans les mêmes conditions. Les données ont été converties et filtrées,
non vérifiées une à une.

benchmarks.json : Open GPU Benchmarks (https://opengpubenchmarks.com), licence CC BY 4.0.
`);

// The upstream commit the catalogue was imported from, read from the source links of the products.
const sourceCommit = products.flatMap((p) => p.sources.map((s) => /\/blob\/([0-9a-f]{40})\//.exec(s.url)?.[1] ?? [])).find(Boolean);

writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({
  generatedAt: new Date().toISOString(),
  source: { name: 'BuildCores OpenDB', repository: 'buildcores/buildcores-open-db', commit: sourceCommit },
  counts,
  benchmarks: existsSync(benchmarks),
}, null, 2));
console.log(`Exporté : ${products.length} références dans ${out}`);
