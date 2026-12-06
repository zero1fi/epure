/**
 * What the build produces as heat and what it brings to evacuate it, from catalogue figures only.
 *
 * No temperature is computed. The catalogue gives no cooling capacity for coolers nor any thermal
 * measurement, so a figure in °C would be invented. What can be said honestly is the heat the
 * documented maximum power of the processor and graphics card turns into, and the cooling hardware
 * chosen to face it. Everything unknown stays listed as unknown.
 */
import type { Build, MountZone } from '@pcb/domain';

export interface HeatSource {
  label: string;
  watts: number;
}

export interface CoolingReport {
  /** Documented maximum power of the processor and graphics card: almost all of it ends up as heat. */
  sources: HeatSource[];
  /** Sum of `sources`. A floor when `missing` is not empty. */
  heatW: number;
  /** What the processor cooler is, as far as the catalogue says. */
  cooler: string[];
  /** Fans placed in the case, per zone, plus those supplied with the cooler. */
  fans: { zone: MountZone; count: number }[];
  suppliedFans: number;
  /** What the catalogue does not say and what the report therefore cannot conclude. */
  missing: string[];
}

export function describeCooling(build: Build): CoolingReport {
  const { cpu, gpu, cooler } = build;
  const sources: HeatSource[] = [];
  const missing: string[] = [];

  if (cpu) {
    if (cpu.spec.maxPowerW !== undefined) sources.push({ label: 'Processeur (puissance maximale)', watts: cpu.spec.maxPowerW });
    else missing.push(`puissance maximale de ${cpu.name}`);
  }
  if (gpu) {
    if (gpu.spec.boardPowerW !== undefined) sources.push({ label: 'Carte graphique', watts: gpu.spec.boardPowerW });
    else missing.push(`consommation de ${gpu.name}`);
  }

  const coolerLines: string[] = [];
  if (cooler) {
    const { spec } = cooler;
    if (spec.type === 'aio') {
      coolerLines.push(spec.radiatorSizeMm ? `Watercooling tout-en-un, radiateur ${spec.radiatorSizeMm} mm` : 'Watercooling tout-en-un');
    } else if (spec.type === 'air') {
      coolerLines.push(spec.heightMm ? `Ventirad de ${spec.heightMm} mm de haut` : 'Ventirad');
    }
    if (spec.includedFans) coolerLines.push(`${spec.includedFans} ventilateur${spec.includedFans > 1 ? 's' : ''} fourni${spec.includedFans > 1 ? 's' : ''}`);
    // The one figure that would allow a margin: it is absent from the catalogue we import.
    if (spec.ratedCoolingW === undefined) missing.push(`puissance de refroidissement de ${cooler.name}`);
  } else if (cpu && cpu.spec.includedCooler !== true) {
    missing.push('refroidisseur du processeur');
  }

  const byZone = new Map<MountZone, number>();
  for (const p of build.fans) byZone.set(p.zone, (byZone.get(p.zone) ?? 0) + p.quantity);

  return {
    sources,
    heatW: sources.reduce((n, s) => n + s.watts, 0),
    cooler: coolerLines,
    fans: [...byZone].map(([zone, count]) => ({ zone, count })),
    suppliedFans: cooler?.spec.includedFans ?? 0,
    missing,
  };
}
