/** Searches one category and evaluates each product against the current selection. */
import { checkCandidate, type Finding, type Status } from '@pcb/compat';
import type { Category, Product } from '@pcb/domain';
import { toBuild, type Selection } from './selection';

export interface Candidate {
  product: Product;
  /** Null when no check applies yet, so that nothing is claimed. */
  status: Status | null;
  findings: Finding[];
}

export interface CandidateQuery {
  category: Category;
  selection: Selection;
  search?: string;
  brand?: string;
  includeIncompatible?: boolean;
  limit?: number;
}

export interface CandidatePage {
  items: Candidate[];
  /** Matching products after filtering. */
  total: number;
  /** Matching products hidden because they are incompatible. */
  hidden: number;
  brands: string[];
}

const rank: Record<Status, number> = { compatible: 0, attention: 1, non_verifie: 2, incompatible: 3 };
/** These report a part still to be added, not a problem with the candidate. */
const completenessRules = new Set(['cooler-presence', 'display-output']);

function evaluate(findings: Finding[]) {
  const status: Status | null = !findings.length
    ? null
    : findings.some((f) => f.status === 'incompatible') ? 'incompatible'
      : findings.some((f) => f.status === 'non_verifie' && f.essential) ? 'non_verifie'
        : findings.some((f) => f.status === 'attention') ? 'attention'
          : 'compatible';
  return { status, findings, unverified: findings.filter((f) => f.status === 'non_verifie').length };
}

const normalize =(s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function findCandidates(
  catalogue: Product[],
  byId: (id: string) => Product | undefined,
  query: CandidateQuery,
): CandidatePage {
  const build = toBuild(query.selection, byId);
  const words = normalize(query.search ?? '').split(/\s+/).filter(Boolean);
  const inCategory = catalogue.filter((p) => p.category === query.category);
  const brands = [...new Set(inCategory.map((p) => p.brand))].sort((a, b) => a.localeCompare(b));

  const matching = inCategory.filter((p) => {
    if (query.brand && p.brand !== query.brand) return false;
    const haystack = normalize(`${p.brand} ${p.name} ${p.mpn ?? ''}`);
    return words.every((w) => haystack.includes(w));
  });

  const evaluated = matching.map((product) => ({
    product,
    ...evaluate(checkCandidate(build, product).findings.filter((f) => !completenessRules.has(f.ruleId))),
  }));

  const visible = query.includeIncompatible ? evaluated : evaluated.filter((c) => c.status !== 'incompatible');
  // Products whose name holds the words come before those matched by part number only.
  const byName = (p: Product) => words.filter((w) => !normalize(`${p.brand} ${p.name}`).includes(w)).length;
  visible.sort((a, b) =>
    rank[a.status ?? 'compatible'] - rank[b.status ?? 'compatible']
    || byName(a.product) - byName(b.product)
    || a.unverified - b.unverified
    // With nothing to check, put the best documented records first.
    || Object.keys(b.product.spec).length - Object.keys(a.product.spec).length
    || a.product.brand.localeCompare(b.product.brand)
    || a.product.name.localeCompare(b.product.name));

  return {
    items: visible.slice(0, query.limit ?? 40).map(({ product, status, findings }) => ({ product, status, findings })),
    total: visible.length,
    hidden: evaluated.length - visible.length,
    brands,
  };
}
