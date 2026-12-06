'use client';

import type { MountZone, Product } from '@pcb/domain';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { today, type PriceBook } from './prices';
import type { Restored } from './portable';
import { addSaved, isUnsaved, MAX_SAVED, overwriteSaved, readSaved, renameSaved, type SavedBuild } from './saved';
import { priceSchema, selectionSchema } from './schemas';
import { addToSelection, emptySelection, type Selection, type SingleSlot } from './selection';

export const STORAGE_KEY = 'pcb-selection';

interface BuilderState {
  selection: Selection;
  saved: SavedBuild[];
  /** Saved configuration the selection was opened from or saved to. */
  currentId?: string;
  prices: PriceBook;
  /** Details of the selected products; not persisted, reloaded from the server. */
  products: Record<string, Product>;
  add: (product: Product) => void;
  removeSingle: (slot: SingleSlot) => void;
  removeAt: (list: 'ram' | 'storage', index: number) => void;
  removeFan: (id: string) => void;
  setFan: (id: string, change: Partial<{ zone: MountZone; quantity: number }>) => void;
  setRadiatorZone: (zone: MountZone | undefined) => void;
  remember: (products: Product[]) => void;
  reset: () => void;
  /** Pass undefined to remove the price. */
  setPrice: (id: string, cents: number | undefined) => void;
  saveAs: (name: string) => void;
  saveCurrent: () => void;
  open: (id: string) => void;
  rename: (id: string, name: string) => void;
  duplicate: (id: string) => void;
  remove: (id: string) => void;
  /** Replaces the selection with a received one, first saving the current one if needed. */
  receive: (restored: Restored) => void;
}

export const useBuilder = create<BuilderState>()(
  persist(
    (set) => {
      const update = (change: (s: Selection) => Selection) => set((state) => ({ selection: change(state.selection) }));
      return {
        selection: emptySelection(),
        saved: [],
        prices: {},
        products: {},
        add: (product) => set((state) => ({
          selection: addToSelection(state.selection, product),
          products: { ...state.products, [product.id]: product },
        })),
        removeSingle: (slot) => update((s) => {
          const next = { ...s };
          delete next[slot];
          return next;
        }),
        removeAt: (list, index) => update((s) => ({ ...s, [list]: s[list].filter((_, i) => i !== index) })),
        removeFan: (id) => update((s) => ({ ...s, fans: s.fans.filter((f) => f.id !== id) })),
        setFan: (id, change) => update((s) => ({ ...s, fans: s.fans.map((f) => (f.id === id ? { ...f, ...change } : f)) })),
        setRadiatorZone: (zone) => update((s) => ({ ...s, radiatorZone: zone })),
        remember: (list) => set((state) => ({
          products: { ...state.products, ...Object.fromEntries(list.map((p) => [p.id, p])) },
        })),
        reset: () => set({ selection: emptySelection(), currentId: undefined }),
        setPrice: (id, cents) => set((state) => {
          const prices = { ...state.prices };
          if (cents === undefined) delete prices[id];
          else prices[id] = { cents, date: today(), origin: 'user' };
          return { prices };
        }),
        saveAs: (name) => set((state) => {
          if (state.saved.length >= MAX_SAVED) return {};
          const id = crypto.randomUUID();
          return { saved: addSaved(state.saved, name, state.selection, id), currentId: id };
        }),
        saveCurrent: () => set((state) => (state.currentId
          ? { saved: overwriteSaved(state.saved, state.currentId, state.selection) }
          : {})),
        open: (id) => set((state) => {
          const found = state.saved.find((b) => b.id === id);
          return found ? { selection: structuredClone(found.selection), currentId: id } : {};
        }),
        rename: (id, name) => set((state) => ({ saved: renameSaved(state.saved, id, name) })),
        duplicate: (id) => set((state) => {
          const found = state.saved.find((b) => b.id === id);
          return found && state.saved.length < MAX_SAVED
            ? { saved: addSaved(state.saved, `${found.name} — copie`, found.selection, crypto.randomUUID()) }
            : {};
        }),
        remove: (id) => set((state) => ({
          saved: state.saved.filter((b) => b.id !== id),
          ...(state.currentId === id ? { currentId: undefined } : {}),
        })),
        receive: ({ selection, prices, products }) => set((state) => ({
          saved: isUnsaved(state.saved, state.selection) && state.saved.length < MAX_SAVED
            ? addSaved(state.saved, 'Avant ouverture', state.selection, crypto.randomUUID())
            : state.saved,
          selection,
          currentId: undefined,
          // A price already entered here wins over the incoming one.
          prices: { ...prices, ...state.prices },
          products: { ...state.products, ...Object.fromEntries(products.map((p) => [p.id, p])) },
        })),
      };
    },
    {
      name: STORAGE_KEY,
      version: 1,
      skipHydration: true,
      partialize: ({ selection, saved, currentId, prices }) => ({ selection, saved, currentId, prices }),
      // Stored data may be stale or edited by hand: keep each part only when it validates.
      merge: (stored, current) => {
        const data = (stored ?? {}) as Record<string, unknown>;
        const selection = selectionSchema.safeParse(data.selection);
        const saved = readSaved(data.saved);
        const prices = Object.fromEntries(Object.entries((data.prices ?? {}) as object).flatMap(([id, value]) => {
          const parsed = priceSchema.safeParse(value);
          return parsed.success ? [[id, parsed.data]] : [];
        }));
        return {
          ...current,
          selection: selection.success ? selection.data : current.selection,
          saved,
          currentId: saved.some((b) => b.id === data.currentId) ? (data.currentId as string) : undefined,
          prices,
        };
      },
    },
  ),
);
