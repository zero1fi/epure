/**
 * Indicative power estimate. Based on documented maximum power for CPU and GPU,
 * plus explicit allowances for everything else. It is not a measurement.
 */
import type { Build } from '@pcb/domain';

/** Allowances in watts. Assumptions, shown to the user. */
export const allowancesW = {
  motherboard: 50,
  ramModule: 5,
  nvme: 8,
  sataSsd: 4,
  hdd: 10,
  fan: 3,
  aioPump: 10,
} as const;

export interface PowerLine {
  label: string;
  watts: number;
  basis: 'documented' | 'allowance';
}

export interface PowerEstimate {
  /** Sum of the known lines. A floor when `missing` is not empty. */
  totalW: number;
  lines: PowerLine[];
  missing: string[];
}

export function estimatePower(build: Build): PowerEstimate {
  const lines: PowerLine[] = [];
  const missing: string[] = [];
  const add = (label: string, watts: number, basis: PowerLine['basis'] = 'allowance') =>
    lines.push({ label, watts, basis });

  const { cpu, gpu, motherboard, cooler } = build;
  if (cpu) {
    if (cpu.spec.maxPowerW !== undefined) add('Processeur (maximum)', cpu.spec.maxPowerW, 'documented');
    else missing.push(`puissance maximale de ${cpu.name}`);
  }
  if (gpu) {
    if (gpu.spec.boardPowerW !== undefined) add('Carte graphique', gpu.spec.boardPowerW, 'documented');
    else missing.push(`consommation de ${gpu.name}`);
  }
  if (motherboard) add('Carte mère', allowancesW.motherboard);

  const modules = build.ram.reduce((n, kit) => n + (kit.spec.modules ?? 2), 0);
  if (modules) add('Mémoire', modules * allowancesW.ramModule);

  for (const drive of build.storage) {
    const { kind, interface: bus } = drive.spec;
    add(drive.name, kind === 'hdd' ? allowancesW.hdd : bus === 'sata' ? allowancesW.sataSsd : allowancesW.nvme);
  }

  let fans = build.fans.reduce((n, p) => n + p.quantity, 0);
  if (cooler) {
    fans += cooler.spec.includedFans ?? 0;
    if (cooler.spec.type === 'aio') add('Pompe AIO', allowancesW.aioPump);
  }
  if (fans) add('Ventilateurs', fans * allowancesW.fan);

  return { totalW: lines.reduce((sum, l) => sum + l.watts, 0), lines, missing };
}

export * from './heat';
