/** Operations on the list of saved configurations. */
import type { z } from 'zod';
import { savedBuildSchema, selectionSchema } from './schemas';
import type { Selection } from './selection';

export type SavedBuild = z.infer<typeof savedBuildSchema>;

export const MAX_SAVED = 50;

const NAME_LENGTH = 80;
const cleanName = (name: string, fallback: string) => name.trim().slice(0, NAME_LENGTH) || fallback;

/** Adds a configuration at the top of the list, under a name not already used. */
export function addSaved(
  list: SavedBuild[], name: string, selection: Selection, id: string, now = new Date(),
): SavedBuild[] {
  const wanted = cleanName(name, 'Ma configuration');
  const taken = new Set(list.map((b) => b.name));
  let unique = wanted;
  for (let n = 2; taken.has(unique); n++) unique = `${wanted.slice(0, NAME_LENGTH - 6)} (${n})`;
  return [{ id, name: unique, selection: structuredClone(selection), updatedAt: now.toISOString() }, ...list];
}

export const overwriteSaved = (list: SavedBuild[], id: string, selection: Selection, now = new Date()) =>
  list.map((b) => (b.id === id ? { ...b, selection: structuredClone(selection), updatedAt: now.toISOString() } : b));

export const renameSaved = (list: SavedBuild[], id: string, name: string) =>
  list.map((b) => (b.id === id ? { ...b, name: cleanName(name, b.name) } : b));

export const sameSelection = (a: Selection, b: Selection) =>
  JSON.stringify(selectionSchema.parse(a)) === JSON.stringify(selectionSchema.parse(b));

export const isEmpty = (s: Selection) => sameSelection(s, { ram: [], storage: [], fans: [] });

/** True when replacing the current selection would lose it. */
export const isUnsaved = (list: SavedBuild[], selection: Selection) =>
  !isEmpty(selection) && !list.some((b) => sameSelection(b.selection, selection));

/** Reads a stored list, dropping only the entries that no longer validate. */
export const readSaved = (stored: unknown): SavedBuild[] =>
  Array.isArray(stored)
    ? stored.flatMap((entry) => {
      const parsed = savedBuildSchema.safeParse(entry);
      return parsed.success ? [parsed.data] : [];
    }).slice(0, MAX_SAVED)
    : [];
