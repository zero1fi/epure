/** Validation of request bodies. */
import { categories, mountZoneSchema } from '@pcb/domain';
import { z } from 'zod';

const id = z.string().max(64);

export const selectionSchema = z.object({
  cpu: id.optional(),
  motherboard: id.optional(),
  gpu: id.optional(),
  case: id.optional(),
  cooler: id.optional(),
  psu: id.optional(),
  ram: z.array(id).max(8),
  storage: z.array(id).max(16),
  fans: z.array(z.object({ id, zone: mountZoneSchema, quantity: z.number().int().min(1).max(12) })).max(16),
  radiatorZone: mountZoneSchema.optional(),
});

export const candidateQuerySchema = z.object({
  category: z.enum(categories as [string, ...string[]]),
  selection: selectionSchema,
  search: z.string().max(120).optional(),
  brand: z.string().max(80).optional(),
  includeIncompatible: z.boolean().optional(),
  limit: z.number().int().min(1).max(400).optional(),
});

export const productsQuerySchema = z.object({
  ids: z.array(id).max(64).optional(),
  refs: z.array(id).max(64).optional(),
});

/** A configuration kept under a name in the browser. */
export const savedBuildSchema = z.object({
  id,
  name: z.string().min(1).max(80),
  selection: selectionSchema,
  updatedAt: z.iso.datetime(),
});

/** A price typed by the user, or carried by a file the user imported. */
export const priceSchema = z.object({
  cents: z.number().int().min(0).max(100_000_000),
  date: z.iso.date(),
  origin: z.enum(['user', 'import']),
});
