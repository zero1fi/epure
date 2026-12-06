/**
 * SYNTHETIC test data. These parts do not exist and must never enter the catalogue.
 */
import { emptyBuild, specSchemas, type Build, type Category, type Product, type Spec } from '@pcb/domain';

export function part<C extends Category>(category: C, spec: Spec<C>, id = `test-${category}`): Product<C> {
  specSchemas[category].parse(spec);
  return {
    id,
    category,
    brand: 'TEST',
    name: `TEST ${id}`,
    spec,
    sources: [{ name: 'fixture', url: `https://example.test/${id}`, retrievedAt: '2026-01-01' }],
  };
}

export const cpu = (spec: Spec<'cpu'> = {}) => part('cpu', {
  socket: 'AM5', maxPowerW: 160, memoryTypes: ['DDR5'], maxMemoryMts: { DDR5: 5200 },
  integratedGraphics: true, includedCooler: false, ...spec,
});

export const motherboard = (spec: Spec<'motherboard'> = {}) => part('motherboard', {
  socket: 'AM5', chipset: 'B650', formFactor: 'ATX', memoryType: 'DDR5', memorySlots: 4,
  maxMemoryGb: 192, maxMemoryMts: 7200, sataPorts: 4,
  m2Slots: [{ lengthsMm: [2280], nvme: true, sata: false }, { lengthsMm: [2280], nvme: true, sata: true }],
  cpuPowerConnectors: { eps8: 1, eps4: 0 }, biosFlashback: true,
  cpuSupport: [{ cpuId: 'test-cpu', sinceLaunch: true }], ...spec,
});

export const gpu = (spec: Spec<'gpu'> = {}) => part('gpu', {
  lengthMm: 300, slotWidth: 2.5, boardPowerW: 250, recommendedPsuW: 700,
  powerConnectors: { pcie6: 0, pcie8: 2, hpwr: 0 }, ...spec,
});

export const ram = (spec: Spec<'ram'> = {}) => part('ram', {
  type: 'DDR5', modules: 2, moduleCapacityGb: 16, speedMts: 5200, heightMm: 34, ...spec,
});

export const pcCase = (spec: Spec<'case'> = {}) => part('case', {
  motherboardFormFactors: ['ATX', 'Micro-ATX', 'Mini-ITX'], maxGpuLengthMm: 360, maxGpuSlotWidth: 3.5,
  maxCpuCoolerHeightMm: 170, psuFormFactors: ['ATX'], maxPsuLengthMm: 200,
  drive35Bays: 2, drive25Bays: 2,
  mounts: [
    { zone: 'front', fans: [{ sizeMm: 120, max: 3 }, { sizeMm: 140, max: 2 }], radiatorSizesMm: [240, 360], maxStackThicknessMm: 60 },
    { zone: 'top', fans: [{ sizeMm: 120, max: 2 }], radiatorSizesMm: [240], maxStackThicknessMm: 55 },
    { zone: 'rear', fans: [{ sizeMm: 120, max: 1 }], radiatorSizesMm: [] },
  ],
  ...spec,
});

export const airCooler = (spec: Spec<'cooler'> = {}) => part('cooler', {
  type: 'air', sockets: ['AM5', 'AM4'], heightMm: 155, maxRamHeightMm: 42, includedFans: 1, ...spec,
});

export const aio = (spec: Spec<'cooler'> = {}) => part('cooler', {
  type: 'aio', sockets: ['AM5'], radiatorSizeMm: 360, radiatorThicknessMm: 27, fanSizeMm: 120,
  fanThicknessMm: 25, includedFans: 3, ...spec,
});

export const psu = (spec: Spec<'psu'> = {}) => part('psu', {
  wattageW: 850, formFactor: 'ATX', lengthMm: 160,
  connectors: { eps8: 2, pcie8: 4, hpwr: 1, sata: 6 }, ...spec,
});

export const ssd = (id = 'test-storage', spec: Spec<'storage'> = {}) => part('storage', {
  kind: 'ssd', interface: 'nvme', formFactor: 'm2', m2LengthMm: 2280, capacityGb: 1000, ...spec,
}, id);

export const fan = (spec: Spec<'fan'> = {}) => part('fan', { sizeMm: 120, ...spec });

export const fullBuild = (over: Partial<Build> = {}): Build => ({
  ...emptyBuild(),
  cpu: cpu(), motherboard: motherboard(), gpu: gpu(), ram: [ram()], case: pcCase(),
  cooler: airCooler(), psu: psu(), storage: [ssd()], ...over,
});
