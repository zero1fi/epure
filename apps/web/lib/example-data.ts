/** The home page example, written by `npm run data:export` and read at build time. */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Example } from './server/example';

export function readExample(): Example | undefined {
  const file = path.join(/*turbopackIgnore: true*/ process.cwd(), 'public/data/example.json');
  if (!existsSync(/*turbopackIgnore: true*/ file)) return undefined;
  return JSON.parse(readFileSync(/*turbopackIgnore: true*/ file, 'utf8')) as Example;
}
