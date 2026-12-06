/**
 * Turns a build into positioned, sized volumes for the 3D view.
 *
 * Millimetres. Origin at the centre of the case. x: rear (−) to front (+);
 * y: floor (−) to top (+); z: motherboard tray (−) to glass side panel (+).
 *
 * Sizes come from the catalogue when known, otherwise from the format standard or an
 * assumption; each part says which. Positions assume a conventional tower and are
 * estimates: no catalogue field describes them. This module never decides
 * compatibility, the compat engine does.
 */
import type { Build, MountZone, Product } from '@pcb/domain';

export type Vec3 = [number, number, number];

export type PartKind =
  | 'motherboard' | 'cpu' | 'gpu' | 'ram' | 'air-cooler' | 'pump' | 'radiator' | 'fan' | 'psu' | 'drive' | 'm2';

export interface ScenePart {
  key: string;
  kind: PartKind;
  /** Absent for placeholders. */
  productId?: string;
  label: string;
  center: Vec3;
  size: Vec3;
  /** Direction of travel in exploded view. */
  explode: Vec3;
  /** Axis through a fan or radiator. */
  axis?: 'x' | 'y' | 'z';
  /** Lights up with the chosen RGB colour. */
  rgb?: boolean;
  /** Air coolers: number of fin stacks drawn. */
  towers?: 1 | 2;
  /** Motherboards: number of memory slots drawn. */
  slots?: number;
  /** What is not a catalogue figure. */
  assumed: string[];
}

/** How a case is dressed. Read from its name: the catalogue has no field for it. */
export interface CaseLook {
  tone: 'black' | 'white';
  front: 'mesh' | 'slats' | 'glass' | 'solid';
}

export interface SceneLayout {
  case: { size: Vec3; productId?: string; label: string; measured: boolean; look: CaseLook };
  parts: ScenePart[];
  notes: string[];
}

type Format = 'E-ATX' | 'ATX' | 'Micro-ATX' | 'Mini-ITX';

/** Nominal board sizes of each format: depth (x) × height (y) in a tower. */
const boardSizes: Record<Format, [number, number]> = {
  'E-ATX': [330, 305], ATX: [244, 305], 'Micro-ATX': [244, 244], 'Mini-ITX': [170, 170],
};

/** Stand-in envelopes (width, height, depth) when the case has no dimensions. */
const genericCases: Record<Format, Vec3> = {
  'E-ATX': [240, 520, 500], ATX: [230, 470, 450], 'Micro-ATX': [210, 420, 420], 'Mini-ITX': [200, 380, 360],
};

const WALL = 6;
const TRAY = 24;
const BOARD_T = 2;
const SLOT_MM = 20.32;
const FAN_T = 25;

/** Well-known series first, then the words manufacturers put in product names. */
export function caseLook(name: string): CaseLook {
  const tone = /\b(white|snow|blanc|chalk)\b/i.test(name) ? 'white' : 'black';
  const front = /fractal.*\bnorth\b/i.test(name) ? 'slats'
    : /\b(o11|c8|vision|aquarium|panoramic|y60|y40|h6)\b/i.test(name) ? 'glass'
      : /mesh|air ?flow|\bair\b|\b4000d\b|lancool|torrent|\bflow\b|\bpop\b/i.test(name) ? 'mesh'
        : 'solid';
  return { tone, front };
}

/** Series sold with two fin stacks. */
const twinTowers = /ak620|nh-d1[45]|phantom spirit|peerless assassin|dark rock pro|frost commander|\bfc140\b|\bpa120\b|\bps120\b|assassin (iii|iv|x)|dual tower|twin tower/i;

function envelope(build: Build): SceneLayout['case'] {
  const spec = build.case?.spec;
  const base = {
    productId: build.case?.id, label: build.case?.name ?? 'Banc ouvert', look: caseLook(build.case?.name ?? ''),
  };
  if (spec?.widthMm && spec.heightMm && spec.depthMm) {
    return { ...base, size: [spec.depthMm, spec.heightMm, spec.widthMm], measured: true };
  }
  const largest = (['E-ATX', 'ATX', 'Micro-ATX', 'Mini-ITX'] as const)
    .find((f) => spec?.motherboardFormFactors?.includes(f) || build.motherboard?.spec.formFactor === f) ?? 'ATX';
  const [w, h, d] = genericCases[largest];
  return { ...base, size: [d, h, w], measured: false };
}

export function layoutBuild(build: Build): SceneLayout {
  const pcCase = envelope(build);
  const [D, H, W] = pcCase.size;
  const parts: ScenePart[] = [];
  const notes = ['Positions intérieures estimées : disposition de tour classique.'];
  if (build.case) notes.push('Habillage du boîtier (façade, couleur) déduit de son nom : approximatif.');
  if (build.case && !pcCase.measured) {
    notes.push('Dimensions du boîtier absentes du catalogue : gabarit générique, sans valeur de mesure.');
  }

  const format: Format = build.motherboard?.spec.formFactor ?? 'ATX';
  const [bw, bh] = boardSizes[format];
  const itx = format === 'Mini-ITX';
  const left = -D / 2 + 14;
  const top = H / 2 - Math.min(40, Math.max(12, (H - bh) * 0.25));
  const boardZ = -W / 2 + TRAY;
  /** Front face of the board, where components sit. */
  const face = boardZ + BOARD_T;
  const socket: [number, number] = [left + (itx ? 78 : 98), top - (itx ? 68 : 82)];

  const add = (part: ScenePart) => parts.push(part);

  if (build.motherboard) {
    add({
      key: 'motherboard', kind: 'motherboard', productId: build.motherboard.id, label: build.motherboard.name,
      center: [left + bw / 2, top - bh / 2, boardZ + BOARD_T / 2], size: [bw, bh, BOARD_T], explode: [0, 0, 0],
      slots: build.motherboard.spec.memorySlots ?? (itx ? 2 : 4),
      assumed: [build.motherboard.spec.formFactor ? `cotes nominales du format ${format}` : 'format inconnu, ATX supposé'],
    });
  }

  if (build.cpu) {
    add({
      key: 'cpu', kind: 'cpu', productId: build.cpu.id, label: build.cpu.name,
      center: [socket[0], socket[1], face + 3], size: [42, 42, 6], explode: [0, 0, 70],
      assumed: ['dimensions du boîtier processeur'],
    });
  }

  layoutMemory(build, { add, notes, left, top, face, itx });

  const { gpu } = build;
  if (gpu) {
    const length = gpu.spec.lengthMm ?? 280;
    const slots = gpu.spec.slotWidth ?? 2;
    const height = gpu.spec.heightMm ?? 120;
    const thickness = Math.max(18, slots * SLOT_MM - 2);
    const slotY = top - (itx ? 150 : 162);
    add({
      key: 'gpu', kind: 'gpu', productId: gpu.id, label: gpu.name,
      center: [-D / 2 + WALL + length / 2, slotY - thickness / 2, face + height / 2],
      size: [length, thickness, height], explode: [0, -30, 150],
      assumed: [
        !gpu.spec.lengthMm && 'longueur', !gpu.spec.slotWidth && 'épaisseur', !gpu.spec.heightMm && 'hauteur',
      ].filter((x): x is string => Boolean(x)),
    });
  }

  const { psu } = build;
  if (psu) {
    const sfx = psu.spec.formFactor === 'SFX' || psu.spec.formFactor === 'SFX-L';
    const width = sfx ? 125 : 150;
    const height = sfx ? 63.5 : 86;
    const length = psu.spec.lengthMm ?? (psu.spec.formFactor === 'SFX' ? 100 : sfx ? 130 : 160);
    add({
      key: 'psu', kind: 'psu', productId: psu.id, label: psu.name,
      center: [-D / 2 + WALL + length / 2, -H / 2 + WALL + height / 2, 0],
      size: [length, height, Math.min(width, W - 2 * WALL)], explode: [-40, -110, 60],
      assumed: [!psu.spec.lengthMm && 'longueur', 'section standard du format'].filter((x): x is string => Boolean(x)),
    });
  }

  layoutCooling(build, { add, notes, D, H, W, face, socket });
  layoutStorage(build, { add, notes, D, H, left, top, face, itx });

  return { case: pcCase, parts, notes };
}

interface Ctx {
  add: (part: ScenePart) => void;
  notes: string[];
}

function layoutMemory(
  build: Build,
  { add, notes, left, top, face, itx }: Ctx & { left: number; top: number; face: number; itx: boolean },
) {
  const modules = build.ram.flatMap((kit) => Array.from({ length: kit.spec.modules ?? 2 }, () => kit));
  const slots = build.motherboard?.spec.memorySlots ?? (itx ? 2 : 4);
  if (modules.length > slots) notes.push(`${modules.length - slots} barrette(s) sans emplacement, non dessinée(s).`);
  // Two sticks on a four slot board usually go in slots 2 and 4.
  const order = slots >= 4 && modules.length <= 2 ? [1, 3] : Array.from({ length: slots }, (_, i) => i);

  modules.slice(0, slots).forEach((kit, i) => {
    const height = kit.spec.heightMm ?? 34;
    const x = left + (itx ? 134 : 166) + order[i]! * 10;
    add({
      key: `ram-${i}`, kind: 'ram', productId: kit.id, label: kit.name,
      center: [x, top - 12 - 133.35 / 2, face + height / 2], size: [7, 133.35, height], explode: [40, 20, 110],
      rgb: kit.spec.rgb === true,
      assumed: [!kit.spec.heightMm && 'hauteur', !kit.spec.modules && 'nombre de barrettes'].filter((x): x is string => Boolean(x)),
    });
  });
}

function layoutCooling(
  build: Build,
  { add, notes, D, H, W, face, socket }: Ctx & { D: number; H: number; W: number; face: number; socket: [number, number] },
) {
  const { cooler, fans } = build;
  /** Depth already taken by a radiator in a zone, so that fans are drawn inside it. */
  const taken: Partial<Record<MountZone, number>> = {};

  if (cooler?.spec.type === 'aio') {
    add({
      key: 'pump', kind: 'pump', productId: cooler.id, label: cooler.name,
      center: [socket[0], socket[1], face + 6 + 24], size: [70, 70, 48], explode: [0, 20, 130],
      assumed: ['dimensions du bloc pompe'],
    });

    const size = cooler.spec.radiatorSizeMm ?? 240;
    const fanSize = cooler.spec.fanSizeMm ?? (size % 140 === 0 ? 140 : 120);
    const long = size + 37;
    const thickness = cooler.spec.radiatorThicknessMm ?? 27;
    const fanThickness = cooler.spec.fanThicknessMm ?? FAN_T;
    const zone: MountZone = build.radiatorZone ?? (long <= D - 40 && size <= 280 ? 'top' : 'front');
    if (!build.radiatorZone) notes.push('Emplacement du radiateur supposé ; choisissez-le dans le récapitulatif.');
    const assumed = [
      !cooler.spec.radiatorSizeMm && 'taille du radiateur',
      !cooler.spec.radiatorThicknessMm && 'épaisseur du radiateur',
      'longueur hors tout',
    ].filter((x): x is string => Boolean(x));

    const place = mountFrame(zone, D, H, W);
    add({
      key: 'radiator', kind: 'radiator', productId: cooler.id, label: cooler.name,
      center: place.at(0, thickness / 2), size: place.box(long, fanSize, thickness), axis: place.axis,
      explode: place.explode, assumed,
    });
    const count = cooler.spec.includedFans ?? Math.round(size / fanSize);
    const rows = Math.min(count, Math.round(size / fanSize));
    for (let i = 0; i < rows; i++) {
      add({
        key: `radiator-fan-${i}`, kind: 'fan', productId: cooler.id, label: `Ventilateur de ${cooler.name}`,
        center: place.at((i - (rows - 1) / 2) * fanSize, thickness + fanThickness / 2),
        size: place.box(fanSize, fanSize, fanThickness), axis: place.axis, explode: place.explode, assumed: [],
      });
    }
    taken[zone] = thickness + fanThickness;
  } else if (cooler) {
    const height = cooler.spec.heightMm ?? 150;
    // The advertised height is measured from the processor, about 7 mm above the board.
    add({
      key: 'air-cooler', kind: 'air-cooler', productId: cooler.id, label: cooler.name,
      center: [socket[0], socket[1] + 4, face + 6 + height / 2], size: [112, 125, height], explode: [0, 40, 190],
      towers: twinTowers.test(cooler.name) ? 2 : 1,
      assumed: [!cooler.spec.heightMm && 'hauteur', 'largeur et profondeur', 'forme des ailettes et caloducs']
        .filter((x): x is string => Boolean(x)),
    });
  }

  const zones = [...new Set(fans.map((p) => p.zone))];
  for (const zone of zones) {
    const list = fans.filter((p) => p.zone === zone)
      .flatMap((p) => Array.from({ length: p.quantity }, () => p.fan));
    const place = mountFrame(zone, D, H, W);
    const total = list.reduce((n, f) => n + (f.spec.sizeMm ?? 120), 0);
    let cursor = -total / 2;
    let hidden = 0;
    list.forEach((fan, i) => {
      const size = fan.spec.sizeMm ?? 120;
      const along = cursor + size / 2;
      cursor += size;
      // Never draw a fan outside the case.
      if (total > place.span) {
        if (-total / 2 + (i + 1) * size > -total / 2 + place.span) { hidden++; return; }
      }
      const shift = total > place.span ? (total - place.span) / 2 : 0;
      add(casefan(fan, zone, i, place.at(along + shift, (taken[zone] ?? 0) + FAN_T / 2), place, size));
    });
    if (hidden) notes.push(`${hidden} ventilateur(s) trop encombrant(s) pour cet emplacement, non dessiné(s).`);
  }
}

function casefan(
  fan: Product<'fan'>, zone: MountZone, i: number, center: Vec3, place: ReturnType<typeof mountFrame>, size: number,
): ScenePart {
  return {
    key: `fan-${zone}-${i}`, kind: 'fan', productId: fan.id, label: fan.name, center,
    size: place.box(size, size, fan.spec.thicknessMm ?? FAN_T), axis: place.axis, explode: place.explode,
    rgb: fan.spec.rgb === true,
    assumed: [!fan.spec.thicknessMm && 'épaisseur'].filter((x): x is string => Boolean(x)),
  };
}

/** Local frame of a mounting zone: `along` runs on the wall, `inward` goes into the case. */
function mountFrame(zone: MountZone, D: number, H: number, W: number) {
  const box = (along: number, across: number, depth: number): Vec3 => {
    if (zone === 'front' || zone === 'rear') return [depth, along, across];
    if (zone === 'top' || zone === 'bottom') return [along, depth, across];
    return [along, across, depth];
  };
  const at = (along: number, inward: number): Vec3 => {
    switch (zone) {
      case 'front': return [D / 2 - WALL - inward, along, 0];
      case 'rear': return [-D / 2 + WALL + inward, H / 2 - 110 + along, 0];
      case 'top': return [along, H / 2 - WALL - inward, 0];
      case 'bottom': return [along + 40, -H / 2 + WALL + inward, 0];
      case 'side': return [D / 2 - 90, along, -W / 2 + TRAY + inward];
    }
  };
  const explode: Record<MountZone, Vec3> = {
    front: [140, 0, 0], rear: [-140, 0, 0], top: [0, 140, 0], bottom: [0, -140, 0], side: [90, 0, 60],
  };
  return {
    box,
    at,
    axis: zone === 'front' || zone === 'rear' ? 'x' as const : zone === 'side' ? 'z' as const : 'y' as const,
    span: (zone === 'top' || zone === 'bottom' ? D : H) - 2 * WALL,
    explode: explode[zone],
  };
}

function layoutStorage(
  build: Build,
  { add, notes, D, H, left, top, face, itx }:
  Ctx & { D: number; H: number; left: number; top: number; face: number; itx: boolean },
) {
  let m2 = 0;
  let bay = 0;
  build.storage.forEach((drive, i) => {
    const { formFactor, m2LengthMm } = drive.spec;
    const base = { key: `storage-${i}`, productId: drive.id, label: drive.name };
    if (formFactor === 'm2') {
      // The catalogue stores the M.2 format code: 2280 is 22 mm wide and 80 mm long.
      const length = m2LengthMm ? Number(String(m2LengthMm).slice(2)) : 80;
      const y = [top - 140, top - 215, top - 245, top - 275][m2++];
      if (y === undefined || (itx && m2 > 1)) {
        notes.push(`${drive.name} : emplacement M.2 non représenté.`);
        return;
      }
      add({
        ...base, kind: 'm2', center: [left + 60 + length / 2, y, face + 2], size: [length, 22, 3.5],
        explode: [0, 0, 90], assumed: ['emplacement sur la carte mère'],
      });
      return;
    }
    const large = formFactor === '3.5';
    const size: Vec3 = large ? [147, 26, 101.6] : [100, 7, 70];
    add({
      ...base, kind: 'drive', size,
      center: [D / 2 - 30 - size[0] / 2, -H / 2 + WALL + size[1] / 2 + bay++ * 34, 0],
      explode: [90, -60, 90], assumed: ['emplacement de la baie'],
    });
  });
}
