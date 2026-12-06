/** Imports a local clone of BuildCores OpenDB into the local database. */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { importRecords, openDatabase, type CatalogueRecord } from '@pcb/db';
import { buildcoresFolders, buildcoresSource, normalizeBuildcores, type BuildcoresFolder } from './buildcores';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const clone = resolve(process.argv[2] ?? join(root, '.data/buildcores-open-db'));
const database = resolve(process.argv[3] ?? join(root, '.data/db'));

const git = (...args: string[]) => execFileSync('git', ['-C', clone, ...args], { encoding: 'utf8' }).trim();
const commit = git('rev-parse', 'HEAD');

const records: CatalogueRecord[] = [];
const rejected: Record<string, number> = {};
const reject = (reason: string) => { rejected[reason] = (rejected[reason] ?? 0) + 1; };

for (const folder of Object.keys(buildcoresFolders) as BuildcoresFolder[]) {
  const dir = join(clone, 'open-db', folder);
  // Sorted so that the record kept among duplicates is the same on every run.
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    } catch {
      reject('JSON illisible');
      continue;
    }
    const result = normalizeBuildcores(folder, raw, commit);
    if ('rejected' in result) reject(result.rejected);
    else records.push(result);
  }
}

const db = await openDatabase(database);
const report = await importRecords(
  db, buildcoresSource, { id: commit, retrievedAt: new Date().toISOString().slice(0, 10) }, records, rejected,
);
console.log(JSON.stringify({ commit, ...report }, null, 2));
await db.$client.close();
