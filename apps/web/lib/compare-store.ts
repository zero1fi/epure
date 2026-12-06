'use client';

import type { Product } from '@pcb/domain';
import { create } from 'zustand';

/** References put aside to be compared. Kept in memory only: a comparison is for the moment. */
export const MAX_COMPARED = 3;

interface CompareState {
  items: Product[];
  toggle: (product: Product) => void;
  remove: (id: string) => void;
  clear: () => void;
}

export const useCompare = create<CompareState>()((set) => ({
  items: [],
  toggle: (product) => set(({ items }) => {
    if (items.some((p) => p.id === product.id)) return { items: items.filter((p) => p.id !== product.id) };
    // Only references of one family can be set side by side: another family starts a new list.
    if (items[0] && items[0].category !== product.category) return { items: [product] };
    if (items.length >= MAX_COMPARED) return {};
    return { items: [...items, product] };
  }),
  remove: (id) => set(({ items }) => ({ items: items.filter((p) => p.id !== id) })),
  clear: () => set({ items: [] }),
}));
