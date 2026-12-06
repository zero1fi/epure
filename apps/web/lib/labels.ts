/** French labels and short spec summaries. */
import type { Status, Verdict } from '@pcb/compat';
import type { Category, MountZone, Product, Spec } from '@pcb/domain';

export const categoryOrder: Category[] = [
  'cpu', 'motherboard', 'ram', 'gpu', 'cooler', 'storage', 'psu', 'case', 'fan',
];

export const categoryLabels: Record<Category, string> = {
  cpu: 'Processeur',
  motherboard: 'Carte mère',
  ram: 'Mémoire',
  gpu: 'Carte graphique',
  cooler: 'Refroidissement',
  storage: 'Stockage',
  psu: 'Alimentation',
  case: 'Boîtier',
  fan: 'Ventilateurs',
};

export const zoneLabels: Record<MountZone, string> = {
  front: 'Avant', top: 'Haut', rear: 'Arrière', bottom: 'Bas', side: 'Côté',
};

export const statusLabels: Record<Status, { label: string; mark: string }> = {
  compatible: { label: 'Aucun conflit', mark: '✓' },
  attention: { label: 'Attention', mark: '!' },
  incompatible: { label: 'Incompatible', mark: '✕' },
  non_verifie: { label: 'Non vérifié', mark: '?' },
};

export function verdictText(verdict: Verdict, unverified: number): { title: string; status: Status } {
  switch (verdict) {
    case 'incompatible': return { title: 'Incompatible', status: 'incompatible' };
    case 'incomplet': return { title: 'Configuration incomplète', status: 'non_verifie' };
    case 'non_verifie': return {
      title: `Aucun conflit détecté, ${unverified} point${unverified > 1 ? 's' : ''} non vérifié${unverified > 1 ? 's' : ''}`,
      status: 'non_verifie',
    };
    case 'attention': return { title: 'Compatible avec réserves', status: 'attention' };
    case 'compatible': return { title: 'Compatible sur les contrôles effectués', status: 'compatible' };
  }
}

export const uncheckedTopics = [
  'dégagement entre radiateur, carte mère et mémoire',
  'lignes PCIe / M.2 partagées avec les ports SATA',
  'connecteurs de ventilateurs et RGB',
  'longueur des câbles d’alimentation',
  'liste de mémoires validées (QVL)',
];

const join = (...parts: (string | number | false | undefined)[]) => parts.filter(Boolean).join(' / ');

/** One line of key figures. Unknown values are omitted, never guessed. */
export function summarize(product: Product): string {
  const spec = <C extends Category>() => product.spec as Spec<C>;
  switch (product.category) {
    case 'cpu': {
      const s = spec<'cpu'>();
      return join(s.socket, s.cores && `${s.cores} cœurs / ${s.threads ?? '?'} threads`,
        s.boostClockGhz && `${s.boostClockGhz} GHz`, s.tdpW && `TDP ${s.tdpW} W`);
    }
    case 'motherboard': {
      const s = spec<'motherboard'>();
      return join(s.socket, s.chipset, s.formFactor, s.memoryType);
    }
    case 'gpu': {
      const s = spec<'gpu'>();
      return join(s.chip, s.vramGb && `${s.vramGb} Go`, s.lengthMm && `${s.lengthMm} mm`,
        s.slotWidth && `${s.slotWidth} slots`, s.boardPowerW && `${s.boardPowerW} W`);
    }
    case 'ram': {
      const s = spec<'ram'>();
      return join(s.type, s.modules && s.moduleCapacityGb && `${s.modules} × ${s.moduleCapacityGb} Go`,
        s.speedMts && `${s.speedMts} MT/s`, s.casLatency && `CL${s.casLatency}`, s.heightMm && `${s.heightMm} mm`);
    }
    case 'case': {
      const s = spec<'case'>();
      return join(s.motherboardFormFactors?.[0], s.maxGpuLengthMm && `GPU ≤ ${s.maxGpuLengthMm} mm`,
        s.maxCpuCoolerHeightMm && `ventirad ≤ ${s.maxCpuCoolerHeightMm} mm`);
    }
    case 'cooler': {
      const s = spec<'cooler'>();
      return join(s.type === 'aio' ? 'Watercooling AIO' : s.type === 'air' && 'Ventirad',
        s.radiatorSizeMm && `radiateur ${s.radiatorSizeMm} mm`, s.heightMm && `hauteur ${s.heightMm} mm`);
    }
    case 'psu': {
      const s = spec<'psu'>();
      return join(s.wattageW && `${s.wattageW} W`, s.formFactor, s.efficiency, s.lengthMm && `${s.lengthMm} mm`);
    }
    case 'storage': {
      const s = spec<'storage'>();
      return join(s.capacityGb && (s.capacityGb >= 1000 ? `${s.capacityGb / 1000} To` : `${s.capacityGb} Go`),
        s.kind?.toUpperCase(), s.interface === 'nvme' ? 'NVMe' : s.interface === 'sata' && 'SATA',
        s.formFactor === 'm2' ? `M.2 ${s.m2LengthMm ?? ''}` : s.formFactor && `${s.formFactor}"`);
    }
    case 'fan': {
      const s = spec<'fan'>();
      return join(s.sizeMm && `${s.sizeMm} mm`, s.rgb && 'RGB');
    }
  }
}
