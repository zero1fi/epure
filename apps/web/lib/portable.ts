/**
 * A configuration as it travels between browsers: share link, exported file, spreadsheet.
 * Parts are named by their source identifier (`ref`), which every installation shares.
 * Everything read back is untrusted and validated.
 */
import { mountZoneSchema, type Category, type MountZone, type Product } from '@pcb/domain';
import { z } from 'zod';
import type { Price, PriceBook } from './prices';
import { priceSchema } from './schemas';
import { addToSelection, emptySelection, singleSlots, type Selection } from './selection';

const ref = z.string().min(1).max(64);

const partSchema = z.object({
  ref,
  quantity: z.number().int().min(1).max(16),
  zone: mountZoneSchema.optional(),
  /** Informative only: the catalogue is authoritative for names. */
  category: z.string().max(20).optional(),
  name: z.string().max(300).optional(),
  price: priceSchema.optional(),
});

export const portableSchema = z.object({
  name: z.string().max(80).optional(),
  parts: z.array(partSchema).min(1).max(48),
  radiatorZone: mountZoneSchema.optional(),
});

export type Portable = z.infer<typeof portableSchema>;
type Part = Portable['parts'][number];

type Find = (id: string) => Product | undefined;

/** `missing` counts the selected products that cannot be carried over. */
export function toPortable(
  selection: Selection, find: Find, book: PriceBook = {}, name?: string,
): { portable: Portable; missing: number } {
  let missing = 0;
  const parts = new Map<string, Part>();
  const add = (id: string, quantity: number, zone?: MountZone) => {
    const product = find(id);
    if (!product?.ref) {
      missing++;
      return;
    }
    const existing = parts.get(id);
    if (existing) {
      existing.quantity += quantity;
      return;
    }
    parts.set(id, {
      ref: product.ref, quantity, category: product.category, name: product.name,
      ...(zone ? { zone } : {}),
      ...(book[id] ? { price: book[id] } : {}),
    });
  };
  for (const slot of singleSlots) {
    const id = selection[slot];
    if (id) add(id, 1);
  }
  for (const id of [...selection.ram, ...selection.storage]) add(id, 1);
  for (const fan of selection.fans) add(fan.id, fan.quantity, fan.zone);
  return {
    portable: {
      ...(name ? { name } : {}),
      parts: [...parts.values()],
      ...(selection.radiatorZone ? { radiatorZone: selection.radiatorZone } : {}),
    },
    missing,
  };
}

export interface Restored {
  selection: Selection;
  /** Parts of the incoming configuration that this catalogue does not have. */
  missing: number;
  prices: PriceBook;
  products: Product[];
}

export function fromPortable(portable: Portable, byRef: (ref: string) => Product | undefined): Restored {
  let selection = emptySelection();
  let missing = 0;
  const prices: PriceBook = {};
  const products: Product[] = [];
  for (const part of portable.parts) {
    const product = byRef(part.ref);
    if (!product) {
      missing++;
      continue;
    }
    products.push(product);
    if (part.price) prices[product.id] = { ...part.price, origin: 'import' } satisfies Price;
    const list = product.category === 'ram' || product.category === 'storage';
    const times = list ? part.quantity : 1;
    for (let i = 0; i < times; i++) selection = addToSelection(selection, product);
    if (product.category === 'fan') {
      selection.fans = selection.fans.map((f) => (f.id === product.id
        ? { id: f.id, zone: part.zone ?? f.zone, quantity: Math.min(12, part.quantity) }
        : f));
    }
  }
  selection.ram = selection.ram.slice(0, 8);
  selection.storage = selection.storage.slice(0, 16);
  selection.fans = selection.fans.slice(0, 16);
  if (portable.radiatorZone) selection.radiatorZone = portable.radiatorZone;
  return { selection, missing, prices, products };
}

// ---- Share link -----------------------------------------------------------------

/** Kept in the URL fragment, which browsers never send to the server. */
export const SHARE_KEY = '#partage=';
const MAX_SHARE = 6000;

const shareSchema = z.object({
  v: z.literal(1),
  n: z.string().max(80).optional(),
  p: z.array(z.tuple([ref, z.number().int()]).rest(mountZoneSchema)).max(48),
  r: mountZoneSchema.optional(),
});

/** Names and prices stay out of the link. */
export function encodeShare({ name, parts, radiatorZone }: Portable): string {
  const data = {
    v: 1, n: name, r: radiatorZone,
    p: parts.map((p) => (p.zone ? [p.ref, p.quantity, p.zone] : [p.ref, p.quantity])),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function decodeShare(text: string): Portable | undefined {
  if (!text || text.length > MAX_SHARE) return undefined;
  try {
    const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
    const json = new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
    const { n, p, r } = shareSchema.parse(JSON.parse(json));
    return portableSchema.parse({
      name: n, radiatorZone: r,
      parts: p.map(([partRef, quantity, zone]) => ({ ref: partRef, quantity, zone })),
    });
  } catch {
    return undefined;
  }
}

// ---- Files ----------------------------------------------------------------------

export const MAX_FILE_BYTES = 100_000;

const fileSchema = portableSchema.extend({ format: z.literal('atelier-pc'), version: z.literal(1) });

export const toFile = (portable: Portable, now = new Date()) => JSON.stringify({
  format: 'atelier-pc',
  version: 1,
  exportedAt: now.toISOString(),
  data: 'Noms issus de BuildCores OpenDB, CC BY-NC-SA 4.0 : https://github.com/buildcores/buildcores-open-db',
  ...portable,
}, null, 2);

export function readFile(text: string): Portable | undefined {
  if (text.length > MAX_FILE_BYTES) return undefined;
  try {
    const parsed = fileSchema.safeParse(JSON.parse(text));
    return parsed.success ? portableSchema.parse(parsed.data) : undefined;
  } catch {
    return undefined;
  }
}

/** One cell, quoted. Text that a spreadsheet would run as a formula is neutralised. */
function cell(value: string | number): string {
  const text = String(value);
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** Semicolons and decimal commas, as French spreadsheets expect. */
export function toCsv(portable: Portable, labels: Record<Category, string>): string {
  const amount = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');
  const rows: (string | number)[][] = [
    ['Catégorie', 'Composant', 'Quantité', 'Prix unitaire (EUR)', 'Total (EUR)', 'Date du prix', 'Origine du prix'],
    ...portable.parts.map((p) => [
      labels[p.category as Category] ?? '', p.name ?? p.ref, p.quantity,
      p.price ? amount(p.price.cents) : '', p.price ? amount(p.price.cents * p.quantity) : '',
      p.price?.date ?? '', p.price ? (p.price.origin === 'user' ? 'saisi par l’utilisateur' : 'fichier importé') : '',
    ]),
    ['Noms issus de BuildCores OpenDB (CC BY-NC-SA 4.0)'],
  ];
  // The byte order mark makes Excel read the accents correctly.
  return `﻿${rows.map((r) => r.map(cell).join(';')).join('\r\n')}\r\n`;
}
