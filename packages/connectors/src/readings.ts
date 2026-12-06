/**
 * Figures read from manufacturer pages, one product at a time, to complete the imported
 * catalogue. Each entry names its page and the day it was read.
 *
 * Rules: copy only what the page prints, for the exact model it covers. A figure here
 * replaces the imported one. Read by an AI assistant and not re-checked by a person
 * unless `verifiedAt` is set.
 */
import { specSchemas, type Product, type Spec } from '@pcb/domain';

export interface Reading {
  /** `ref` of the product: its identifier in the imported source. */
  ref: string;
  /** For people reading this file. */
  product: string;
  url: string;
  readAt: string;
  /** Set only once a person has checked the figures against the page. */
  verifiedAt?: string;
  spec?: Record<string, unknown>;
  /** Motherboards: supported processors, by `ref`. Never assumed to be the whole list. */
  cpuSupport?: { cpuRefs: string[]; minBiosVersion?: string; sinceLaunch?: boolean }[];
  /** What the page leaves unclear. */
  note?: string;
}

export const READING_SOURCE = 'Page du fabricant';

export const readings: Reading[] = [
  {
    ref: '835f4a47-295d-4ad3-b15a-6fb8ea53de1f',
    product: 'Asus TUF GAMING B650-PLUS WIFI (liste des processeurs)',
    url: 'https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/helpdesk_cpu',
    readAt: '2026-12-06',
    cpuSupport: [
      // Ryzen 5 7600: "all PCB, all BIOS".
      { cpuRefs: ['6b03b443-7b22-491c-b301-7e2a285359df'], sinceLaunch: true },
      // Ryzen 7 7800X3D, boxed. The tray part number is not told apart on the page.
      { cpuRefs: ['4dcfffec-423b-4052-8aca-db6c0f84bb43'], minBiosVersion: '1409' },
      { cpuRefs: ['7ab840c3-8c52-4ced-a65c-7b0922ca479e'], minBiosVersion: '2613' },
    ],
    note: 'Le 9800X3D figure sur deux lignes (« tous BIOS » et « 2613 ») : la plus prudente est retenue.',
  },
  {
    ref: '835f4a47-295d-4ad3-b15a-6fb8ea53de1f',
    product: 'Asus TUF GAMING B650-PLUS WIFI (caractéristiques)',
    url: 'https://www.asus.com/motherboards-components/motherboards/tuf-gaming/tuf-gaming-b650-plus-wifi/techspec/',
    readAt: '2026-12-06',
    spec: { maxMemoryMts: 7600 },
    note: 'Vitesse annoncée « 7600+ (OC) », qui dépend du processeur et des barrettes.',
  },
  {
    ref: '2fb6caf5-4060-48a2-869d-49e68b9f4e9e',
    product: 'DeepCool AK620, R-AK620-BKNNMT-G',
    url: 'https://www.deepcool.com/products/Cooling/cpuaircoolers/AK620-High-Performance-CPU-Cooler-1700-AM5/2021/13067.shtml',
    readAt: '2026-12-06',
    spec: { heightMm: 160, maxRamHeightMm: 43, fanSizeMm: 120, fanThicknessMm: 25 },
    note: '43 mm avec les deux ventilateurs ; 59 mm avec un seul.',
  },
  {
    ref: '9834e59d-4f80-495f-bb60-288e6c60aac1',
    product: 'ARCTIC Liquid Freezer III 360 A-RGB noir (plan coté, ACFRE00144A)',
    url: 'https://support.arctic.de/products/liquid-freezer-iii-360-a-rgbr2/techdocs/Liquid%20Freezer%20III%20360%20A-RGB%20-%202D%20Drawing.pdf',
    readAt: '2026-12-06',
    spec: { radiatorThicknessMm: 38, fanThicknessMm: 25 },
  },
  {
    ref: '38e47072-dd15-40c5-b299-d1b90c7f597c',
    product: 'Fractal Design North Chalk White, panneau mesh',
    url: 'https://www.fractal-design.com/products/cases/north/north/',
    readAt: '2026-12-06',
    spec: {
      maxCpuCoolerHeightMm: 145,
      maxGpuLengthMm: 355,
      maxPsuLengthMm: 255,
      mounts: [
        {
          zone: 'front', fans: [{ sizeMm: 120, max: 3 }, { sizeMm: 140, max: 2 }],
          radiatorSizesMm: [120, 140, 240, 280, 360], gpuLimits: [{ radiatorSizeMm: 360, maxGpuLengthMm: 300 }],
        },
        { zone: 'top', fans: [{ sizeMm: 120, max: 2 }, { sizeMm: 140, max: 2 }], radiatorSizesMm: [120, 240] },
        // The side radiator entry reads "2x 120/140 mm", too vague to name radiator sizes.
        { zone: 'side', fans: [{ sizeMm: 120, max: 2 }, { sizeMm: 140, max: 2 }] },
        { zone: 'rear', fans: [{ sizeMm: 120, max: 1 }], radiatorSizesMm: [120] },
      ],
    },
    note: 'La base importée indiquait 170 mm de hauteur de ventirad. Les autres variantes du North ne sont pas modifiées.',
  },
];

export interface Conflict {
  ref: string;
  field: string;
  imported: unknown;
  read: unknown;
}

export interface Applied {
  products: Product[];
  /** Imported figures that a reading replaced with a different one. */
  conflicts: Conflict[];
  /** Readings whose product is not in this catalogue. */
  unmatched: string[];
}

/** Completes products with the readings. Throws when a reading is not a valid specification. */
export function applyReadings(products: Product[], list: Reading[]): Applied {
  const byRef = new Map(products.flatMap((p) => (p.ref ? [[p.ref, p] as const] : [])));
  const changed = new Map<string, Product>();
  const conflicts: Conflict[] = [];
  const unmatched: string[] = [];

  for (const reading of list) {
    const original = byRef.get(reading.ref);
    if (!original) {
      unmatched.push(reading.ref);
      continue;
    }
    const current = changed.get(original.id) ?? original;
    const spec: Record<string, unknown> = { ...current.spec };
    for (const [field, value] of Object.entries(reading.spec ?? {})) {
      const before = spec[field];
      if (before !== undefined && JSON.stringify(before) !== JSON.stringify(value)) {
        conflicts.push({ ref: reading.ref, field, imported: before, read: value });
      }
      spec[field] = value;
    }
    if (reading.cpuSupport) {
      spec.cpuSupport = reading.cpuSupport.flatMap(({ cpuRefs, ...entry }) => cpuRefs.flatMap((ref) => {
        const cpu = byRef.get(ref);
        return cpu ? [{ cpuId: cpu.id, ...entry }] : [];
      }));
    }
    changed.set(original.id, {
      ...current,
      spec: specSchemas[current.category].parse(spec) as Spec<typeof current.category>,
      sources: [...current.sources, {
        name: READING_SOURCE, url: reading.url, retrievedAt: reading.readAt,
        ...(reading.verifiedAt ? { verifiedAt: reading.verifiedAt } : {}),
      }],
    });
  }
  return { products: products.map((p) => changed.get(p.id) ?? p), conflicts, unmatched };
}
