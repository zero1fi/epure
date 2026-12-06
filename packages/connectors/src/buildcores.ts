/**
 * Connector for BuildCores OpenDB (CC BY-NC-SA 4.0).
 *
 * Conservative by design: the dataset often writes 0 or an empty list where a value is
 * unknown, so those become absent fields. Better "not verified" than a false conflict.
 */
import type { Category, Spec } from '@pcb/domain';
import type { CatalogueRecord, SourceInfo } from '@pcb/db';

export const buildcoresSource: SourceInfo = {
  name: 'BuildCores OpenDB',
  url: 'https://github.com/buildcores/buildcores-open-db',
  license: 'CC BY-NC-SA 4.0',
  commercialUse: false,
  historyAllowed: false,
};

export const buildcoresFolders = {
  CPU: 'cpu', Motherboard: 'motherboard', GPU: 'gpu', RAM: 'ram', PCCase: 'case',
  CPUCooler: 'cooler', PSU: 'psu', Storage: 'storage', CaseFan: 'fan',
} as const satisfies Record<string, Category>;

export type BuildcoresFolder = keyof typeof buildcoresFolders;

export interface Rejection { rejected: string }

// Raw records are untrusted JSON: every value goes through one of these readers.
type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const text = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
const bool = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined);
/** Positive number, 0 and negatives being "unknown". */
const num = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined;
const int = (v: unknown): number | undefined => {
  const n = num(v);
  return n !== undefined && Number.isInteger(n) ? n : undefined;
};
/** Non-negative integer where 0 is meaningful. */
const countOf = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : undefined;
const nonEmpty = <T>(items: T[]): T[] | undefined => (items.length ? [...new Set(items)] : undefined);
const oneOf = <T extends string | number>(v: unknown, allowed: readonly T[]): T | undefined =>
  allowed.find((a) => a === v);
const mapped = <T>(v: unknown, table: Record<string, T>): T | undefined => {
  const key = text(v);
  return key && Object.hasOwn(table, key) ? table[key] : undefined;
};
/** Drops absent keys so that "unknown" is never stored as a value. */
const compact = <T extends object>(spec: T): T =>
  Object.fromEntries(Object.entries(spec).filter(([, v]) => v !== undefined)) as T;

const memoryTypes = ['DDR3', 'DDR4', 'DDR5'] as const;
const fanSizes = [80, 92, 120, 140, 200] as const;
const radiatorSizes = [120, 140, 240, 280, 360, 420] as const;
const boardFormats = {
  ATX: 'ATX', 'Micro ATX': 'Micro-ATX', 'Mini-ITX': 'Mini-ITX', EATX: 'E-ATX',
} as const;
const psuFormats = {
  ATX: 'ATX', 'ATX/EPS': 'ATX', SFX: 'SFX', 'SFX-L': 'SFX-L', TFX: 'TFX', 'Flex ATX': 'Flex-ATX',
} as const;

export function normalizeSocket(v: unknown): string | undefined {
  const raw = text(v);
  // Multi-socket and soldered-CPU server boards are outside the scope of a PC builder.
  if (!raw || /^(\d+ x|Integrated)/i.test(raw)) return undefined;
  if (raw === 'TR4') return 'sTR4';
  const lga = /^LGA ?(\d{3,4})(v2)?( .*)?$/i.exec(raw);
  if (lga) return `LGA${lga[1]}${lga[3] ? lga[3].replaceAll(' ', '-') : ''}`;
  return raw;
}

const m2Lengths = [2230, 2242, 2260, 2280, 22110];

export function parseM2Lengths(v: unknown): number[] | undefined {
  const raw = text(v);
  if (!raw) return undefined;
  // 25 mm wide slots also take 22 mm drives of the same length.
  const found = (raw.match(/\d{4,5}/g) ?? [])
    .map((s) => Number(s.replace(/^25/, '22')))
    .filter((n) => m2Lengths.includes(n));
  // "2242-2280" is read as a range, "2242/2280" as a list.
  if (found.length === 2 && raw.includes('-')) {
    const [a, b] = found.map((n) => m2Lengths.indexOf(n)).sort((x, y) => x - y);
    return m2Lengths.slice(a, b! + 1);
  }
  return nonEmpty(found)?.sort((a, b) => m2Lengths.indexOf(a) - m2Lengths.indexOf(b));
}

function m2Slot(raw: unknown) {
  const slot = obj(raw);
  const bus = text(slot.interface) ?? '';
  const pcie = /pcie|gen ?\d/i.test(bus);
  const sata = /sata/i.test(bus);
  // A PCIe slot may or may not also take SATA drives when the record does not say.
  return compact({
    lengthsMm: parseM2Lengths(slot.size),
    nvme: pcie ? true : sata ? false : undefined,
    sata: sata ? true : undefined,
  });
}

function cpuPower(v: unknown) {
  const pins = list(v).flatMap((p) => String(p).split(',')).map((p) => /^\s*([48])[- ]?pin/i.exec(p)?.[1]);
  if (!pins.length || pins.includes(undefined)) return undefined;
  return { eps8: pins.filter((p) => p === '8').length, eps4: pins.filter((p) => p === '4').length };
}

function gpuPower(raw: unknown, boardPowerW: number | undefined) {
  const c = obj(raw);
  const pcie6 = countOf(c.pcie_6_pin) ?? 0;
  const pcie8 = countOf(c.pcie_8_pin) ?? 0;
  // Both names describe the same socket family: never add them up.
  const hpwr = Math.max(countOf(c.pcie_12VHPWR) ?? 0, countOf(c.pcie_12V_2x6) ?? 0);
  // No connector at all is only plausible for a card powered by the slot (75 W).
  if (pcie6 + pcie8 + hpwr === 0 && !(boardPowerW !== undefined && boardPowerW <= 75)) return undefined;
  return { pcie6, pcie8, hpwr };
}

const specs: { [F in BuildcoresFolder]: (r: Raw) => Spec<(typeof buildcoresFolders)[F]> | Rejection } = {
  CPU: (r) => {
    const s = obj(r.specifications);
    const cores = obj(r.cores);
    const perf = obj(obj(r.clocks).performance);
    const igpu = text(obj(s.integratedGraphics).model);
    return compact({
      socket: normalizeSocket(r.socket),
      family: text(r.series),
      architecture: text(r.microarchitecture),
      cores: int(cores.total),
      threads: int(cores.threads),
      baseClockGhz: num(perf.base),
      boostClockGhz: num(perf.boost),
      l3CacheMb: num(obj(r.cache).l3),
      tdpW: num(s.tdp),
      maxPowerW: num(s.ppt),
      memoryTypes: nonEmpty(list(obj(s.memory).types).flatMap((t) => oneOf(t, memoryTypes) ?? [])),
      integratedGraphics: igpu === undefined ? undefined : igpu !== 'None',
      includedCooler: bool(s.includesCooler),
    });
  },

  Motherboard: (r) => {
    const memory = obj(r.memory);
    const storage = obj(r.storage_devices);
    const socket = normalizeSocket(r.socket);
    if (!socket) return { rejected: 'socket hors périmètre ou absent' };
    const sata = (countOf(storage.sata_6_gb_s) ?? 0) + (countOf(storage.sata_3_gb_s) ?? 0);
    const m2 = list(r.m2_slots).filter((s) => obj(s).key !== 'E').map(m2Slot);
    const headers = obj(r.fan_headers);
    const fans = ['cpu_fan', 'case_fan', 'pump', 'cpu_opt'].flatMap((k) => countOf(headers[k]) ?? []);
    return compact({
      socket,
      chipset: text(r.chipset),
      formFactor: mapped(r.form_factor, boardFormats),
      memoryType: oneOf(memory.ram_type, memoryTypes),
      memorySlots: int(memory.slots),
      maxMemoryGb: int(memory.max),
      m2Slots: nonEmpty(m2),
      sataPorts: sata || undefined,
      cpuPowerConnectors: cpuPower(obj(r.power_connectors).cpu_power),
      fanHeaders: fans.length ? fans.reduce((a, b) => a + b, 0) : undefined,
      biosFlashback: bool(obj(r.bios_features).flashback),
    });
  },

  GPU: (r) => {
    const boardPowerW = num(r.tdp);
    return compact({
      chip: text(r.chipset),
      vramGb: num(r.memory),
      boostClockMhz: int(r.core_boost_clock),
      lengthMm: num(r.length),
      slotWidth: num(r.total_slot_width),
      boardPowerW,
      powerConnectors: gpuPower(r.power_connectors, boardPowerW),
    });
  },

  RAM: (r) => {
    const form = text(r.form_factor);
    if (form && /SO-DIMM/i.test(form)) return { rejected: 'mémoire pour portable (SO-DIMM)' };
    if (r.registered === 'Registered' || r.registered === 'Load Reduced') return { rejected: 'mémoire serveur' };
    const modules = obj(r.modules);
    return compact({
      type: oneOf(r.ram_type, memoryTypes),
      modules: int(modules.quantity),
      moduleCapacityGb: int(modules.capacity_gb),
      speedMts: int(r.speed),
      casLatency: int(r.cas_latency),
      profiles: nonEmpty(list(r.profile_support).flatMap((p) => oneOf(p, ['XMP', 'EXPO'] as const) ?? [])),
      heightMm: num(r.height),
      rgb: bool(r.rgb),
    });
  },

  PCCase: (r) => {
    const size = obj(r.dimensions_mm);
    return compact({
      widthMm: num(size.width),
      heightMm: num(size.height),
      depthMm: num(size.depth),
      motherboardFormFactors: nonEmpty(
        list(r.supported_motherboard_form_factors).flatMap((f) => mapped(f, boardFormats) ?? [])),
      maxGpuLengthMm: num(r.max_video_card_length),
      maxCpuCoolerHeightMm: num(r.max_cpu_cooler_height),
      psuFormFactors: nonEmpty(
        list(r.supported_power_supply_form_factors).flatMap((f) => mapped(f, psuFormats) ?? [])),
      maxPsuLengthMm: num(r.max_psu_length),
      drive35Bays: countOf(r.internal_3_5_bays),
      drive25Bays: countOf(r.internal_2_5_bays),
    });
  },

  CPUCooler: (r) => {
    const water = bool(r.water_cooled);
    const type = water === undefined ? undefined : water ? 'aio' as const : 'air' as const;
    return compact({
      type,
      sockets: nonEmpty(list(r.cpu_sockets).flatMap((s) => normalizeSocket(s) ?? [])),
      heightMm: type === 'air' ? num(r.height) : undefined,
      radiatorSizeMm: type === 'aio' ? oneOf(r.radiator_size, radiatorSizes) : undefined,
      fanSizeMm: oneOf(r.fan_size, fanSizes),
      includedFans: int(r.fan_quantity),
    });
  },

  PSU: (r) => {
    const c = obj(r.connectors);
    // For these three, 0 is too often "not filled in" to be trusted.
    return compact({
      wattageW: num(r.wattage),
      formFactor: mapped(r.form_factor, psuFormats),
      lengthMm: num(r.length),
      efficiency: text(r.efficiency_rating),
      connectors: compact({
        eps8: int(c.eps_8_pin),
        pcie8: int(c.pcie_6_plus_2_pin),
        hpwr: countOf(c.pcie_12vhpwr),
        sata: int(c.sata),
      }),
    });
  },

  Storage: (r) => {
    const form = text(r.form_factor) ?? '';
    const bus = text(r.interface) ?? '';
    const m2 = /^M\.2-(\d{4,5})$/.exec(form);
    const formFactor = m2 ? 'm2' as const : form === '2.5"' ? '2.5' as const : form === '3.5"' ? '3.5' as const : undefined;
    // Add-in cards, mSATA and SAS drives are not handled by the compatibility engine.
    if (!formFactor || /SAS/.test(bus)) return { rejected: 'format de stockage non géré' };
    return compact({
      kind: r.storage_type === 'SSD' ? 'ssd' as const : r.storage_type ? 'hdd' as const : undefined,
      interface: /PCIe/i.test(bus) ? 'nvme' as const : /SATA/i.test(bus) ? 'sata' as const : undefined,
      formFactor,
      m2LengthMm: m2 ? Number(m2[1]) : undefined,
      capacityGb: int(r.capacity),
    });
  },

  CaseFan: (r) => {
    if (r.isOEM === true) return { rejected: 'ventilateur non vendu séparément' };
    const sizeMm = oneOf(r.size, fanSizes);
    if (!sizeMm) return { rejected: 'taille de ventilateur non gérée' };
    const led = text(r.led);
    return compact({ sizeMm, rgb: led === undefined ? undefined : /RGB/i.test(led) });
  },
};

export function normalizeBuildcores(
  folder: BuildcoresFolder,
  raw: unknown,
  commit: string,
): CatalogueRecord | Rejection {
  const r = obj(raw);
  const meta = obj(r.metadata);
  const externalId = text(r.opendb_id);
  const name = text(meta.name);
  const brand = text(meta.manufacturer);
  // The id ends up in a URL, so it must look like one.
  if (!externalId || !/^[0-9a-f-]{36}$/i.test(externalId)) return { rejected: 'identifiant invalide' };
  if (!name || !brand) return { rejected: 'nom ou marque absent' };

  const spec = specs[folder](r);
  if ('rejected' in spec) return spec as Rejection;

  const verified = /^\d{4}-\d{2}-\d{2}/.exec(text(meta.last_manually_spec_verified_at) ?? '')?.[0];
  const mpn = text(list(meta.part_numbers)[0]);
  return {
    category: buildcoresFolders[folder],
    brand,
    name,
    ...(mpn ? { mpn } : {}),
    spec,
    externalId,
    recordUrl: `${buildcoresSource.url}/blob/${commit}/open-db/${folder}/${externalId}.json`,
    ...(verified ? { verifiedAt: verified } : {}),
  };
}
