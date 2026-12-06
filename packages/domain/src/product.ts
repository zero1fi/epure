import { z } from 'zod';
import {
  caseSpecSchema, coolerSpecSchema, cpuSpecSchema, fanSpecSchema, gpuSpecSchema,
  motherboardSpecSchema, psuSpecSchema, ramSpecSchema, storageSpecSchema,
  type MountZone,
} from './specs';

export const specSchemas = {
  cpu: cpuSpecSchema,
  motherboard: motherboardSpecSchema,
  gpu: gpuSpecSchema,
  ram: ramSpecSchema,
  case: caseSpecSchema,
  cooler: coolerSpecSchema,
  psu: psuSpecSchema,
  storage: storageSpecSchema,
  fan: fanSpecSchema,
} as const;

export type Category = keyof typeof specSchemas;
export const categories = Object.keys(specSchemas) as Category[];

export type Spec<C extends Category> = z.infer<(typeof specSchemas)[C]>;

export interface SourceRef {
  name: string;
  url: string;
  /** ISO date the data was retrieved from the source. */
  retrievedAt: string;
  /** ISO date of the last manual verification, absent if never verified. */
  verifiedAt?: string;
}

export interface Product<C extends Category = Category> {
  id: string;
  category: C;
  /** Identifier within the data source. Unlike `id`, it is the same on every installation. */
  ref?: string;
  brand: string;
  name: string;
  /** Manufacturer part number. */
  mpn?: string;
  spec: Spec<C>;
  sources: SourceRef[];
}

export interface FanPlacement {
  fan: Product<'fan'>;
  zone: MountZone;
  quantity: number;
}

export interface Build {
  cpu?: Product<'cpu'>;
  motherboard?: Product<'motherboard'>;
  gpu?: Product<'gpu'>;
  /** One entry per kit; the same kit twice is two entries. */
  ram: Product<'ram'>[];
  case?: Product<'case'>;
  cooler?: Product<'cooler'>;
  psu?: Product<'psu'>;
  storage: Product<'storage'>[];
  fans: FanPlacement[];
  /** Chosen radiator position for an AIO. */
  radiatorZone?: MountZone;
}

export const emptyBuild = (): Build => ({ ram: [], storage: [], fans: [] });
