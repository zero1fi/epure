/**
 * Side-by-side comparison of catalogue references of one family.
 *
 * Only what the catalogue knows is shown: an unknown value stays unknown, never zero.
 * Nothing is scored or ranked; the highest value of a few additive figures (cores, capacity…)
 * is only marked, and the lines where references differ are flagged.
 */
import type { Category, Product, Spec } from '@pcb/domain';

type Cell = string | number | boolean | undefined;

interface Row<C extends Category> {
  label: string;
  get: (spec: Spec<C>, product: Product<C>) => Cell;
  unit?: string;
  /** Mark the highest value: only for figures where more is plainly more. */
  highest?: boolean;
}

const list = (values: readonly (string | number)[] | undefined) => (values?.length ? values.join(', ') : undefined);
const sizes = (w?: number, h?: number, d?: number) => (w && h && d ? `${w} × ${h} × ${d} mm` : undefined);

const rows: { [C in Category]: Row<C>[] } = {
  cpu: [
    { label: 'Socket', get: (s) => s.socket },
    { label: 'Famille', get: (s) => s.family },
    { label: 'Architecture', get: (s) => s.architecture },
    { label: 'Cœurs', get: (s) => s.cores, highest: true },
    { label: 'Threads', get: (s) => s.threads, highest: true },
    { label: 'Fréquence de base', get: (s) => s.baseClockGhz, unit: 'GHz', highest: true },
    { label: 'Fréquence maximale', get: (s) => s.boostClockGhz, unit: 'GHz', highest: true },
    { label: 'Cache L3', get: (s) => s.l3CacheMb, unit: 'Mo', highest: true },
    { label: 'TDP', get: (s) => s.tdpW, unit: 'W' },
    { label: 'Puissance maximale soutenue', get: (s) => s.maxPowerW, unit: 'W' },
    { label: 'Mémoire prise en charge', get: (s) => list(s.memoryTypes) },
    { label: 'Mémoire : vitesse maximale', get: (s) => (s.maxMemoryMts ? Object.entries(s.maxMemoryMts).map(([t, v]) => `${t} ${v} MT/s`).join(', ') : undefined) },
    { label: 'Partie graphique intégrée', get: (s) => s.integratedGraphics },
    { label: 'Refroidisseur fourni', get: (s) => s.includedCooler },
  ],
  motherboard: [
    { label: 'Socket', get: (s) => s.socket },
    { label: 'Chipset', get: (s) => s.chipset },
    { label: 'Format', get: (s) => s.formFactor },
    { label: 'Type de mémoire', get: (s) => s.memoryType },
    { label: 'Emplacements mémoire', get: (s) => s.memorySlots },
    { label: 'Mémoire maximale', get: (s) => s.maxMemoryGb, unit: 'Go', highest: true },
    { label: 'Mémoire : vitesse maximale', get: (s) => s.maxMemoryMts, unit: 'MT/s' },
    { label: 'Emplacements M.2', get: (s) => s.m2Slots?.length },
    { label: 'Ports SATA', get: (s) => s.sataPorts },
    { label: 'Emplacements PCIe x16', get: (s) => s.pcieX16Slots },
    { label: 'Alimentation du processeur', get: (s) => s.cpuPowerConnectors && `${s.cpuPowerConnectors.eps8} × 8 broches${s.cpuPowerConnectors.eps4 ? `, ${s.cpuPowerConnectors.eps4} × 4 broches` : ''}` },
    { label: 'Prises de ventilateur', get: (s) => s.fanHeaders },
    { label: 'Mise à jour du BIOS sans processeur', get: (s) => s.biosFlashback },
  ],
  gpu: [
    { label: 'Puce graphique', get: (s) => s.chip },
    { label: 'Mémoire vidéo', get: (s) => s.vramGb, unit: 'Go', highest: true },
    { label: 'Fréquence maximale', get: (s) => s.boostClockMhz, unit: 'MHz', highest: true },
    { label: 'Longueur', get: (s) => s.lengthMm, unit: 'mm' },
    { label: 'Hauteur', get: (s) => s.heightMm, unit: 'mm' },
    { label: 'Épaisseur', get: (s) => s.slotWidth, unit: 'emplacements' },
    { label: 'Consommation de la carte', get: (s) => s.boardPowerW, unit: 'W' },
    { label: 'Alimentation conseillée', get: (s) => s.recommendedPsuW, unit: 'W' },
    {
      label: 'Alimentation requise',
      get: (s) => {
        const c = s.powerConnectors;
        if (!c) return undefined;
        const parts = [c.hpwr && `${c.hpwr} × 12V-2x6`, c.pcie8 && `${c.pcie8} × 8 broches`, c.pcie6 && `${c.pcie6} × 6 broches`].filter(Boolean);
        return parts.length ? parts.join(', ') : 'Aucun connecteur';
      },
    },
  ],
  ram: [
    { label: 'Type', get: (s) => s.type },
    { label: 'Barrettes', get: (s) => s.modules },
    { label: 'Capacité par barrette', get: (s) => s.moduleCapacityGb, unit: 'Go' },
    { label: 'Capacité totale', get: (s) => (s.modules && s.moduleCapacityGb ? s.modules * s.moduleCapacityGb : undefined), unit: 'Go', highest: true },
    { label: 'Vitesse annoncée', get: (s) => s.speedMts, unit: 'MT/s', highest: true },
    { label: 'Latence CAS', get: (s) => s.casLatency },
    { label: 'Profils', get: (s) => list(s.profiles) },
    { label: 'Hauteur', get: (s) => s.heightMm, unit: 'mm' },
    { label: 'RGB', get: (s) => s.rgb },
  ],
  case: [
    { label: 'Dimensions (L × H × P)', get: (s) => sizes(s.widthMm, s.heightMm, s.depthMm) },
    { label: 'Cartes mères acceptées', get: (s) => list(s.motherboardFormFactors) },
    { label: 'Carte graphique : longueur maximale', get: (s) => s.maxGpuLengthMm, unit: 'mm' },
    { label: 'Carte graphique : épaisseur maximale', get: (s) => s.maxGpuSlotWidth, unit: 'emplacements' },
    { label: 'Ventirad : hauteur maximale', get: (s) => s.maxCpuCoolerHeightMm, unit: 'mm' },
    { label: 'Alimentations acceptées', get: (s) => list(s.psuFormFactors) },
    { label: 'Alimentation : longueur maximale', get: (s) => s.maxPsuLengthMm, unit: 'mm' },
    { label: 'Baies 3,5"', get: (s) => s.drive35Bays },
    { label: 'Baies 2,5"', get: (s) => s.drive25Bays },
  ],
  cooler: [
    { label: 'Type', get: (s) => (s.type === 'aio' ? 'Watercooling tout-en-un' : s.type === 'air' ? 'Ventirad' : undefined) },
    { label: 'Sockets', get: (s) => list(s.sockets) },
    { label: 'Hauteur', get: (s) => s.heightMm, unit: 'mm' },
    { label: 'Radiateur', get: (s) => s.radiatorSizeMm, unit: 'mm' },
    { label: 'Épaisseur du radiateur', get: (s) => s.radiatorThicknessMm, unit: 'mm' },
    { label: 'Taille des ventilateurs', get: (s) => s.fanSizeMm, unit: 'mm' },
    { label: 'Ventilateurs fournis', get: (s) => s.includedFans },
    { label: 'Puissance dissipée annoncée', get: (s) => s.ratedCoolingW, unit: 'W', highest: true },
    { label: 'Mémoire : hauteur maximale sous le ventirad', get: (s) => s.maxRamHeightMm, unit: 'mm' },
  ],
  psu: [
    { label: 'Puissance', get: (s) => s.wattageW, unit: 'W', highest: true },
    { label: 'Format', get: (s) => s.formFactor },
    { label: 'Longueur', get: (s) => s.lengthMm, unit: 'mm' },
    { label: 'Rendement', get: (s) => s.efficiency },
    { label: 'Connecteurs processeur (8 broches)', get: (s) => s.connectors?.eps8 },
    { label: 'Connecteurs carte graphique (8 broches)', get: (s) => s.connectors?.pcie8 },
    { label: 'Câbles 12V-2x6', get: (s) => s.connectors?.hpwr },
    { label: 'Prises SATA', get: (s) => s.connectors?.sata },
  ],
  storage: [
    { label: 'Type', get: (s) => s.kind?.toUpperCase() },
    { label: 'Interface', get: (s) => (s.interface === 'nvme' ? 'NVMe' : s.interface === 'sata' ? 'SATA' : undefined) },
    { label: 'Format', get: (s) => (s.formFactor === 'm2' ? 'M.2' : s.formFactor ? `${s.formFactor}"` : undefined) },
    { label: 'Longueur M.2', get: (s) => s.m2LengthMm, unit: 'mm' },
    { label: 'Capacité', get: (s) => s.capacityGb, unit: 'Go', highest: true },
  ],
  fan: [
    { label: 'Taille', get: (s) => s.sizeMm, unit: 'mm' },
    { label: 'Épaisseur', get: (s) => s.thicknessMm, unit: 'mm' },
    { label: 'RGB', get: (s) => s.rgb },
  ],
};

export interface ComparedCell {
  /** What is shown; `undefined` when the catalogue does not say. */
  text?: string;
  /** The highest of the compared values, on a line where "more" is plainly more. */
  highest: boolean;
}

export interface ComparedRow {
  label: string;
  cells: ComparedCell[];
  /** The references do not all show the same thing on this line. */
  differs: boolean;
}

const show = (value: Cell, unit?: string): string | undefined => {
  if (value === undefined) return undefined;
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  const text = typeof value === 'number' ? value.toLocaleString('fr-FR') : value;
  return unit ? `${text} ${unit}` : text;
};

/** The products must all be of the same family: the caller guarantees it. */
export function compare(products: Product[]): ComparedRow[] {
  const first = products[0];
  if (!first) return [];
  const category = first.category as Category;
  const definitions = rows[category] as Row<Category>[];

  return definitions.flatMap((row) => {
    const values = products.map((p) => row.get(p.spec as never, p as never));
    // A line nobody documents says nothing: it is left out rather than shown empty.
    if (values.every((v) => v === undefined)) return [];
    const texts = values.map((v) => show(v, row.unit));
    const numbers = values.map((v) => (typeof v === 'number' ? v : undefined));
    const top = row.highest && new Set(numbers.filter((n) => n !== undefined)).size > 1
      ? Math.max(...numbers.filter((n): n is number => n !== undefined))
      : undefined;
    return [{
      label: row.label,
      differs: new Set(texts).size > 1,
      cells: texts.map((text, i) => ({ text, highest: top !== undefined && numbers[i] === top })),
    }];
  });
}
