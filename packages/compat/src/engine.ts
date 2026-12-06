import type { Build, Category, Product } from '@pcb/domain';
import { caseFans, radiator } from './rules/cooling';
import { ramQuantity, ramSpeed, ramType } from './rules/memory';
import { caseCooler, caseGpu, casePsu, caseMotherboard, coolerRam } from './rules/physical';
import { coolerPresence, coolerSocket, cpuBios, cpuSocket, displayOutput } from './rules/platform';
import { psuCpuConnectors, psuGpuConnectors, psuWattage, sataPower } from './rules/power';
import { driveBays, storageSlots } from './rules/storage';
import { defaultOptions, type CompatOptions, type Finding, type Rule, type Status } from './types';

export const rules: Rule[] = [
  cpuSocket, cpuBios, coolerSocket, coolerPresence, displayOutput,
  ramType, ramQuantity, ramSpeed,
  caseMotherboard, caseGpu, caseCooler, casePsu, coolerRam,
  radiator, caseFans,
  psuWattage, psuGpuConnectors, psuCpuConnectors, sataPower,
  storageSlots, driveBays,
];

export type Verdict =
  | 'incompatible'
  | 'incomplet'
  | 'non_verifie'
  | 'attention'
  | 'compatible';

export interface Report {
  verdict: Verdict;
  findings: Finding[];
  counts: Record<Status, number>;
  /** Components still needed for a working PC. */
  missingParts: Category[];
}

function missingParts(build: Build): Category[] {
  const missing: Category[] = [];
  if (!build.cpu) missing.push('cpu');
  if (!build.motherboard) missing.push('motherboard');
  if (!build.ram.length) missing.push('ram');
  if (!build.storage.length) missing.push('storage');
  if (!build.psu) missing.push('psu');
  if (!build.case) missing.push('case');
  if (!build.cooler && build.cpu?.spec.includedCooler !== true) missing.push('cooler');
  if (!build.gpu && build.cpu?.spec.integratedGraphics !== true) missing.push('gpu');
  return missing;
}

export function checkBuild(build: Build, options: Partial<CompatOptions> = {}): Report {
  const merged = { ...defaultOptions, ...options };
  const findings = rules.flatMap((rule) => rule(build, merged));
  const counts: Record<Status, number> = { compatible: 0, attention: 0, incompatible: 0, non_verifie: 0 };
  for (const f of findings) counts[f.status]++;
  const missing = missingParts(build);

  const verdict: Verdict = counts.incompatible
    ? 'incompatible'
    : missing.length
      ? 'incomplet'
      : findings.some((f) => f.status === 'non_verifie' && f.essential)
        ? 'non_verifie'
        : counts.attention
          ? 'attention'
          : 'compatible';

  return { verdict, findings, counts, missingParts: missing };
}

/** The build obtained by choosing `product`. RAM and storage are added, other parts replaced. */
export function withProduct(build: Build, product: Product): Build {
  switch (product.category) {
    case 'ram': return { ...build, ram: [...build.ram, product as Product<'ram'>] };
    case 'storage': return { ...build, storage: [...build.storage, product as Product<'storage'>] };
    // Fans need a zone, chosen by the caller.
    case 'fan': return build;
    default: return { ...build, [product.category]: product };
  }
}

export interface CandidateResult {
  status: Status;
  /** Findings that involve the candidate. */
  findings: Finding[];
}

/** Evaluates a catalogue product against the current build, to filter the selection list. */
export function checkCandidate(
  build: Build,
  product: Product,
  options: Partial<CompatOptions> = {},
): CandidateResult {
  const findings = checkBuild(withProduct(build, product), options)
    .findings.filter((f) => f.parts.includes(product.id));
  const status: Status = findings.some((f) => f.status === 'incompatible')
    ? 'incompatible'
    : findings.some((f) => f.status === 'non_verifie' && f.essential)
      ? 'non_verifie'
      : findings.some((f) => f.status === 'attention')
        ? 'attention'
        : 'compatible';
  return { status, findings };
}
