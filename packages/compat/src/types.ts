import type { Build, Category, Product } from '@pcb/domain';

export type Status = 'compatible' | 'attention' | 'incompatible' | 'non_verifie';

export interface Finding {
  ruleId: string;
  status: Status;
  /** An unverified essential check prevents announcing a fully compatible build. */
  essential: boolean;
  /** Ids of the products involved. */
  parts: string[];
  message: string;
  /** Data that would be needed to conclude. */
  missing?: string[];
  /** Source URLs of the involved products. */
  sources: string[];
}

export interface CompatOptions {
  /** GPU or cooler margin below which a warning is raised, in mm. */
  tightMarginMm: number;
  /** Recommended PSU headroom over the estimated draw (0.3 = 30 %). */
  psuHeadroom: number;
}

export const defaultOptions: CompatOptions = { tightMarginMm: 10, psuHeadroom: 0.3 };

export type Rule = (build: Build, options: CompatOptions) => Finding[];

interface FindingInput {
  essential?: boolean;
  missing?: (string | false | undefined)[];
}

/** Builds a finding, filling in part ids and sources from the products. */
export function finding(
  ruleId: string,
  status: Status,
  products: Product<Category>[],
  message: string,
  input: FindingInput = {},
): Finding {
  const missing = input.missing?.filter((m): m is string => typeof m === 'string');
  return {
    ruleId,
    status,
    essential: input.essential ?? true,
    parts: products.map((p) => p.id),
    message,
    ...(missing?.length ? { missing } : {}),
    sources: [...new Set(products.flatMap((p) => p.sources.map((s) => s.url)))],
  };
}

export function unknown(
  ruleId: string,
  products: Product<Category>[],
  message: string,
  missing: (string | false | undefined)[],
  essential = true,
): Finding {
  return finding(ruleId, 'non_verifie', products, message, { missing, essential });
}
