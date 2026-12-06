/**
 * Prices come only from the user (typed, or in a file they imported). No price is ever
 * fetched, guessed or defaulted.
 */
import type { z } from 'zod';
import type { priceSchema } from './schemas';
import { singleSlots, type Selection } from './selection';

export type Price = z.infer<typeof priceSchema>;
/** Unit price per product id, shared by every saved configuration. */
export type PriceBook = Record<string, Price>;

/** Accepts "129,90", "129.9" or "1 299 €". Returns cents, or undefined when unreadable. */
export function parsePrice(text: string): number | undefined {
  const clean = text.replace(/[\s€]/g, '').replace(',', '.');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(clean)) return undefined;
  return Math.round(Number(clean) * 100);
}

const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
export const formatEuros = (cents: number) => euros.format(cents / 100);

/** Local calendar day, as YYYY-MM-DD. */
export function today(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

export const formatDay = (day: string) => day.split('-').reverse().join('/');

/** How many of each product the selection holds. */
export function quantities(selection: Selection): Map<string, number> {
  const count = new Map<string, number>();
  const add = (id: string, n: number) => count.set(id, (count.get(id) ?? 0) + n);
  for (const slot of singleSlots) {
    const id = selection[slot];
    if (id) add(id, 1);
  }
  for (const id of [...selection.ram, ...selection.storage]) add(id, 1);
  for (const fan of selection.fans) add(fan.id, fan.quantity);
  return count;
}

export interface Total {
  cents: number;
  /** Items counted in the total, and items left out for lack of a price. */
  priced: number;
  unpriced: number;
  /** Date of the oldest price used. */
  oldest?: string;
}

export function total(selection: Selection, book: PriceBook): Total {
  const result: Total = { cents: 0, priced: 0, unpriced: 0 };
  for (const [id, n] of quantities(selection)) {
    const price = book[id];
    if (!price) {
      result.unpriced += n;
      continue;
    }
    result.priced += n;
    result.cents += price.cents * n;
    if (!result.oldest || price.date < result.oldest) result.oldest = price.date;
  }
  return result;
}
