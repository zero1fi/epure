/** The user's selection, stored as product ids, and its conversion to a Build. */
import { emptyBuild, type Build, type Category, type MountZone, type Product } from '@pcb/domain';

export const singleSlots = ['cpu', 'motherboard', 'gpu', 'case', 'cooler', 'psu'] as const;
export type SingleSlot = (typeof singleSlots)[number];

export interface Selection extends Partial<Record<SingleSlot, string>> {
  ram: string[];
  storage: string[];
  fans: { id: string; zone: MountZone; quantity: number }[];
  radiatorZone?: MountZone;
}

export const emptySelection = (): Selection => ({ ram: [], storage: [], fans: [] });

export const selectionIds = (s: Selection): string[] => [
  ...new Set([...singleSlots.flatMap((k) => s[k] ?? []), ...s.ram, ...s.storage, ...s.fans.map((f) => f.id)]),
];

/** Products that are no longer in the catalogue are silently left out. */
export function toBuild(s: Selection, find: (id: string) => Product | undefined): Build {
  const get = <C extends Category>(id: string | undefined, category: C) => {
    const p = id ? find(id) : undefined;
    return p?.category === category ? (p as Product<C>) : undefined;
  };
  const build = emptyBuild();
  for (const slot of singleSlots) {
    const product = get(s[slot], slot);
    if (product) Object.assign(build, { [slot]: product });
  }
  build.ram = s.ram.flatMap((id) => get(id, 'ram') ?? []);
  build.storage = s.storage.flatMap((id) => get(id, 'storage') ?? []);
  build.fans = s.fans.flatMap(({ id, zone, quantity }) => {
    const fan = get(id, 'fan');
    return fan ? [{ fan, zone, quantity }] : [];
  });
  if (s.radiatorZone) build.radiatorZone = s.radiatorZone;
  return build;
}

export function addToSelection(s: Selection, product: Product): Selection {
  switch (product.category) {
    case 'ram': return { ...s, ram: [...s.ram, product.id] };
    case 'storage': return { ...s, storage: [...s.storage, product.id] };
    case 'fan': return s.fans.some((f) => f.id === product.id)
      ? s
      : { ...s, fans: [...s.fans, { id: product.id, zone: 'front', quantity: 1 }] };
    default: return { ...s, [product.category]: product.id };
  }
}
