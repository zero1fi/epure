/**
 * Technical specifications per category.
 *
 * Units: millimetres, watts, gigabytes, MT/s.
 * An unknown value is an absent field. Never use 0 or an empty list for "unknown":
 * an empty list means "documented as having none".
 */
import { z } from 'zod';

const mm = z.number().positive();
const watts = z.number().positive();
const count = z.number().int().nonnegative();
const positiveInt = z.number().int().positive();

export const socketSchema = z.string().min(1);
export const memoryTypeSchema = z.enum(['DDR3', 'DDR4', 'DDR5']);
export const motherboardFormFactorSchema = z.enum(['E-ATX', 'ATX', 'Micro-ATX', 'Mini-ITX']);
export const psuFormFactorSchema = z.enum(['ATX', 'SFX', 'SFX-L', 'TFX', 'Flex-ATX']);
export const mountZoneSchema = z.enum(['front', 'top', 'rear', 'bottom', 'side']);
export const fanSizeSchema = z.union([
  z.literal(80), z.literal(92), z.literal(120), z.literal(140), z.literal(200),
]);
export const radiatorSizeSchema = z.union([
  z.literal(120), z.literal(140), z.literal(240), z.literal(280), z.literal(360), z.literal(420),
]);

export const cpuSpecSchema = z.strictObject({
  socket: socketSchema.optional(),
  family: z.string().optional(),
  architecture: z.string().optional(),
  cores: positiveInt.optional(),
  threads: positiveInt.optional(),
  baseClockGhz: z.number().positive().optional(),
  boostClockGhz: z.number().positive().optional(),
  l3CacheMb: z.number().positive().optional(),
  tdpW: watts.optional(),
  /** Maximum sustained package power: PPT (AMD) or PL2 / Maximum Turbo Power (Intel). */
  maxPowerW: watts.optional(),
  memoryTypes: z.array(memoryTypeSchema).min(1).optional(),
  /** Highest officially supported speed per memory type, in MT/s. */
  maxMemoryMts: z.partialRecord(memoryTypeSchema, positiveInt).optional(),
  integratedGraphics: z.boolean().optional(),
  includedCooler: z.boolean().optional(),
});

export const cpuSupportEntrySchema = z.strictObject({
  cpuId: z.string(),
  minBiosVersion: z.string().optional(),
  /** True when the first retail BIOS of the board already supports this CPU. */
  sinceLaunch: z.boolean().optional(),
});

export const m2SlotSchema = z.strictObject({
  lengthsMm: z.array(positiveInt).min(1).optional(),
  /** Each protocol is true, false (documented as unsupported) or absent (unknown). */
  nvme: z.boolean().optional(),
  sata: z.boolean().optional(),
});

export const motherboardSpecSchema = z.strictObject({
  socket: socketSchema.optional(),
  chipset: z.string().optional(),
  formFactor: motherboardFormFactorSchema.optional(),
  memoryType: memoryTypeSchema.optional(),
  memorySlots: positiveInt.optional(),
  maxMemoryGb: positiveInt.optional(),
  maxMemoryMts: positiveInt.optional(),
  m2Slots: z.array(m2SlotSchema).optional(),
  sataPorts: count.optional(),
  pcieX16Slots: count.optional(),
  cpuPowerConnectors: z.strictObject({ eps8: count, eps4: count }).optional(),
  fanHeaders: count.optional(),
  biosFlashback: z.boolean().optional(),
  cpuSupport: z.array(cpuSupportEntrySchema).optional(),
  /** True only when `cpuSupport` is the manufacturer's whole list. */
  cpuSupportComplete: z.boolean().optional(),
});

export const gpuPowerConnectorsSchema = z.strictObject({
  pcie6: count.default(0),
  pcie8: count.default(0),
  /** 12VHPWR or 12V-2x6 sockets. */
  hpwr: count.default(0),
});

export const gpuSpecSchema = z.strictObject({
  chip: z.string().optional(),
  vramGb: z.number().positive().optional(),
  boostClockMhz: positiveInt.optional(),
  lengthMm: mm.optional(),
  heightMm: mm.optional(),
  /** Physical thickness in expansion slots, e.g. 2.5. */
  slotWidth: z.number().positive().optional(),
  boardPowerW: watts.optional(),
  recommendedPsuW: watts.optional(),
  powerConnectors: gpuPowerConnectorsSchema.optional(),
});

export const ramSpecSchema = z.strictObject({
  type: memoryTypeSchema.optional(),
  modules: positiveInt.optional(),
  moduleCapacityGb: positiveInt.optional(),
  /** Advertised speed, reached through the XMP/EXPO profile when above JEDEC. */
  speedMts: positiveInt.optional(),
  casLatency: positiveInt.optional(),
  profiles: z.array(z.enum(['XMP', 'EXPO'])).optional(),
  heightMm: mm.optional(),
  rgb: z.boolean().optional(),
});

export const caseMountSchema = z.strictObject({
  zone: mountZoneSchema,
  /** Maximum number of fans per size in this zone. */
  fans: z.array(z.strictObject({ sizeMm: fanSizeSchema, max: positiveInt })).optional(),
  radiatorSizesMm: z.array(radiatorSizeSchema).optional(),
  /** Room available for radiator plus fans. */
  maxStackThicknessMm: mm.optional(),
  /** Shorter graphics card limit while a radiator of this size sits in this zone. */
  gpuLimits: z.array(z.strictObject({ radiatorSizeMm: radiatorSizeSchema, maxGpuLengthMm: mm })).optional(),
});

export const caseSpecSchema = z.strictObject({
  widthMm: mm.optional(),
  heightMm: mm.optional(),
  depthMm: mm.optional(),
  motherboardFormFactors: z.array(motherboardFormFactorSchema).min(1).optional(),
  maxGpuLengthMm: mm.optional(),
  maxGpuSlotWidth: z.number().positive().optional(),
  maxCpuCoolerHeightMm: mm.optional(),
  psuFormFactors: z.array(psuFormFactorSchema).min(1).optional(),
  maxPsuLengthMm: mm.optional(),
  mounts: z.array(caseMountSchema).optional(),
  drive35Bays: count.optional(),
  drive25Bays: count.optional(),
});

export const coolerSpecSchema = z.strictObject({
  type: z.enum(['air', 'aio']).optional(),
  sockets: z.array(socketSchema).min(1).optional(),
  /** Air coolers: total height above the motherboard's CPU. */
  heightMm: mm.optional(),
  /** Air coolers: tallest module that fits under the cooler. Absent if unknown. */
  maxRamHeightMm: mm.optional(),
  /** Air coolers: true when documented as never overhanging the memory slots. */
  clearsAllRam: z.boolean().optional(),
  radiatorSizeMm: radiatorSizeSchema.optional(),
  radiatorThicknessMm: mm.optional(),
  fanSizeMm: fanSizeSchema.optional(),
  fanThicknessMm: mm.optional(),
  includedFans: count.optional(),
  ratedCoolingW: watts.optional(),
});

export const psuSpecSchema = z.strictObject({
  wattageW: watts.optional(),
  formFactor: psuFormFactorSchema.optional(),
  lengthMm: mm.optional(),
  efficiency: z.string().optional(),
  connectors: z.strictObject({
    /** 8-pin CPU (EPS) connectors, including 4+4. */
    eps8: count.optional(),
    /** 8-pin PCIe connectors, including 6+2. */
    pcie8: count.optional(),
    /** Native 12VHPWR / 12V-2x6 cables. */
    hpwr: count.optional(),
    sata: count.optional(),
  }).optional(),
});

export const storageSpecSchema = z.strictObject({
  kind: z.enum(['ssd', 'hdd']).optional(),
  interface: z.enum(['nvme', 'sata']).optional(),
  formFactor: z.enum(['m2', '2.5', '3.5']).optional(),
  m2LengthMm: positiveInt.optional(),
  capacityGb: positiveInt.optional(),
});

export const fanSpecSchema = z.strictObject({
  sizeMm: fanSizeSchema.optional(),
  thicknessMm: mm.optional(),
  rgb: z.boolean().optional(),
});

export type MemoryType = z.infer<typeof memoryTypeSchema>;
export type MountZone = z.infer<typeof mountZoneSchema>;
export type CpuSpec = z.infer<typeof cpuSpecSchema>;
export type MotherboardSpec = z.infer<typeof motherboardSpecSchema>;
export type GpuSpec = z.infer<typeof gpuSpecSchema>;
export type RamSpec = z.infer<typeof ramSpecSchema>;
export type CaseSpec = z.infer<typeof caseSpecSchema>;
export type CaseMount = z.infer<typeof caseMountSchema>;
export type CoolerSpec = z.infer<typeof coolerSpecSchema>;
export type PsuSpec = z.infer<typeof psuSpecSchema>;
export type StorageSpec = z.infer<typeof storageSpecSchema>;
export type FanSpec = z.infer<typeof fanSpecSchema>;
