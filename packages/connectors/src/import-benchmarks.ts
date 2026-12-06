/** Downloads the measured results into .data/, after checking licence and content. */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { BENCHMARK_SOURCE, parseBenchmarks } from './benchmarks';

const response = await fetch(BENCHMARK_SOURCE.file);
if (!response.ok) throw new Error(`Téléchargement impossible : HTTP ${response.status}`);
const text = await response.text();
const { runs, unreadable, generatedAt } = parseBenchmarks(JSON.parse(text));
if (!runs.length) throw new Error('Aucune mesure lisible : fichier non enregistré.');

const directory = path.resolve('.data/benchmarks');
await mkdir(directory, { recursive: true });
await writeFile(path.join(directory, 'official.json'), text);

const cards = new Set(runs.map((r) => r.gpu_name));
const games = new Set(runs.map((r) => r.game));
console.log(`${runs.length} mesures (${unreadable} illisibles écartées), publiées le ${generatedAt ?? 'date inconnue'}.`);
console.log(`Cartes : ${[...cards].join(' ; ')}`);
console.log(`Jeux : ${[...games].join(' ; ')}`);
console.log(`${BENCHMARK_SOURCE.name}, ${BENCHMARK_SOURCE.license}. Redémarrez le serveur.`);
