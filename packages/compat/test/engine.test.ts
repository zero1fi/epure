import { emptyBuild, type Build } from '@pcb/domain';
import { estimatePower } from '@pcb/power';
import { describe, expect, it } from 'vitest';
import { checkBuild, checkCandidate, type Status } from '../src';
import {
  aio, airCooler, cpu, fan, fullBuild, gpu, motherboard, pcCase, psu, ram, ssd,
} from './fixtures';

const statusOf = (build: Partial<Build>, ruleId: string): Status | undefined =>
  checkBuild({ ...emptyBuild(), ...build }).findings.find((f) => f.ruleId === ruleId)?.status;

describe('verdict global', () => {
  it('annonce compatible une configuration complète et vérifiée', () => {
    const report = checkBuild(fullBuild());
    expect(report.findings.filter((f) => f.status !== 'compatible')).toEqual([]);
    expect(report.verdict).toBe('compatible');
  });

  it('n’annonce jamais compatible avec une donnée essentielle absente', () => {
    const report = checkBuild(fullBuild({ case: pcCase({ maxGpuLengthMm: undefined }) }));
    expect(report.verdict).toBe('non_verifie');
    expect(report.counts.incompatible).toBe(0);
  });

  it('signale une configuration incomplète', () => {
    const report = checkBuild({ ...emptyBuild(), cpu: cpu() });
    expect(report.verdict).toBe('incomplet');
    expect(report.missingParts).toContain('motherboard');
    expect(report.missingParts).not.toContain('gpu');
  });

  it('donne la priorité à l’incompatibilité', () => {
    expect(checkBuild({ ...emptyBuild(), cpu: cpu(), motherboard: motherboard({ socket: 'LGA1700' }) }).verdict)
      .toBe('incompatible');
  });

  it('joint les sources aux constats', () => {
    const f = checkBuild(fullBuild()).findings.find((x) => x.ruleId === 'cpu-socket')!;
    expect(f.sources).toEqual(['https://example.test/test-cpu', 'https://example.test/test-motherboard']);
  });
});

describe('sockets et BIOS', () => {
  it.each([
    ['AM5', 'compatible'], ['AM4', 'incompatible'], [undefined, 'non_verifie'],
  ] as const)('carte mère %s', (socket, expected) => {
    expect(statusOf({ cpu: cpu(), motherboard: motherboard({ socket }) }, 'cpu-socket')).toBe(expected);
  });

  it('prévient qu’une mise à jour BIOS peut être nécessaire', () => {
    const board = motherboard({ cpuSupport: [{ cpuId: 'test-cpu', minBiosVersion: '2.10' }] });
    const f = checkBuild({ ...emptyBuild(), cpu: cpu(), motherboard: board }).findings.find((x) => x.ruleId === 'cpu-bios')!;
    expect(f.status).toBe('attention');
    expect(f.message).toContain('2.10');
  });

  it('distingue liste complète et liste partielle', () => {
    const complete = motherboard({ cpuSupport: [], cpuSupportComplete: true });
    const partial = motherboard({ cpuSupport: [] });
    expect(statusOf({ cpu: cpu(), motherboard: complete }, 'cpu-bios')).toBe('incompatible');
    expect(statusOf({ cpu: cpu(), motherboard: partial }, 'cpu-bios')).toBe('non_verifie');
  });

  it('vérifie la fixation du refroidissement', () => {
    expect(statusOf({ cpu: cpu(), cooler: airCooler({ sockets: ['LGA1700'] }) }, 'cooler-socket')).toBe('incompatible');
  });

  it('signale l’absence d’affichage possible', () => {
    expect(statusOf({ cpu: cpu({ integratedGraphics: false }) }, 'display-output')).toBe('attention');
  });
});

describe('mémoire', () => {
  it('refuse la DDR4 sur une carte DDR5', () => {
    expect(statusOf({ motherboard: motherboard(), ram: [ram({ type: 'DDR4' })] }, 'ram-type')).toBe('incompatible');
  });

  it('refuse plus de barrettes que d’emplacements', () => {
    const board = motherboard({ memorySlots: 2 });
    expect(statusOf({ motherboard: board, ram: [ram()] }, 'ram-slots')).toBe('compatible');
    expect(statusOf({ motherboard: board, ram: [ram(), ram()] }, 'ram-slots')).toBe('incompatible');
  });

  it('refuse un dépassement de capacité', () => {
    expect(statusOf({ motherboard: motherboard({ maxMemoryGb: 16 }), ram: [ram()] }, 'ram-capacity')).toBe('incompatible');
  });

  it('prévient quand un profil XMP/EXPO est nécessaire', () => {
    expect(statusOf({ cpu: cpu(), motherboard: motherboard(), ram: [ram({ speedMts: 6000 })] }, 'ram-speed')).toBe('attention');
  });

  it('ne conclut pas sans nombre de barrettes', () => {
    expect(statusOf({ motherboard: motherboard(), ram: [ram({ modules: undefined })] }, 'ram-slots')).toBe('non_verifie');
  });
});

describe('dimensions', () => {
  it.each([
    [340, 'compatible'], [358, 'attention'], [360, 'attention'], [361, 'incompatible'],
  ] as const)('GPU de %i mm dans un boîtier de 360 mm', (lengthMm, expected) => {
    expect(statusOf({ case: pcCase(), gpu: gpu({ lengthMm }) }, 'case-gpu-length')).toBe(expected);
  });

  it('vérifie l’épaisseur du GPU', () => {
    expect(statusOf({ case: pcCase(), gpu: gpu({ slotWidth: 4 }) }, 'case-gpu-width')).toBe('incompatible');
  });

  it('vérifie le format de carte mère', () => {
    expect(statusOf({ case: pcCase(), motherboard: motherboard({ formFactor: 'E-ATX' }) }, 'case-motherboard')).toBe('incompatible');
  });

  it('vérifie la hauteur du ventirad', () => {
    expect(statusOf({ case: pcCase(), cooler: airCooler({ heightMm: 171 }) }, 'case-cooler-height')).toBe('incompatible');
    expect(statusOf({ case: pcCase(), cooler: airCooler({ heightMm: undefined }) }, 'case-cooler-height')).toBe('non_verifie');
  });

  it('vérifie le dégagement mémoire', () => {
    expect(statusOf({ cooler: airCooler(), ram: [ram({ heightMm: 44 })] }, 'cooler-ram')).toBe('attention');
    expect(statusOf({ cooler: airCooler({ maxRamHeightMm: undefined }), ram: [ram()] }, 'cooler-ram')).toBe('non_verifie');
  });

  it('vérifie le format et la longueur de l’alimentation', () => {
    expect(statusOf({ case: pcCase(), psu: psu({ formFactor: 'SFX' }) }, 'case-psu-format')).toBe('attention');
    expect(statusOf({ case: pcCase({ psuFormFactors: ['SFX'] }), psu: psu() }, 'case-psu-format')).toBe('incompatible');
    expect(statusOf({ case: pcCase(), psu: psu({ lengthMm: 220 }) }, 'case-psu-length')).toBe('incompatible');
  });
});

describe('radiateurs et ventilateurs', () => {
  const base = { case: pcCase(), cooler: aio() };

  it('accepte un 360 à l’avant et le refuse en haut', () => {
    expect(statusOf({ ...base, radiatorZone: 'front' }, 'radiator-mount')).toBe('compatible');
    expect(statusOf({ ...base, radiatorZone: 'top' }, 'radiator-mount')).toBe('incompatible');
  });

  it('additionne radiateur et ventilateurs', () => {
    expect(statusOf(base, 'radiator-thickness')).toBe('compatible');
    expect(statusOf({ ...base, cooler: aio({ radiatorThicknessMm: 45 }) }, 'radiator-thickness')).toBe('incompatible');
    expect(statusOf({ ...base, cooler: aio({ fanThicknessMm: undefined }) }, 'radiator-thickness')).toBe('non_verifie');
  });

  it('ne conclut pas si les emplacements sont inconnus', () => {
    expect(statusOf({ ...base, case: pcCase({ mounts: undefined }) }, 'radiator-mount')).toBe('non_verifie');
  });

  it('compte les ventilateurs, tailles mélangées comprises', () => {
    const front = (quantity: number, sizeMm: 120 | 140 = 120) => ({ fan: fan({ sizeMm }), zone: 'front' as const, quantity });
    expect(statusOf({ case: pcCase(), fans: [front(3)] }, 'fan-mount')).toBe('compatible');
    expect(statusOf({ case: pcCase(), fans: [front(4)] }, 'fan-mount')).toBe('incompatible');
    expect(statusOf({ case: pcCase(), fans: [front(2), front(1, 140)] }, 'fan-mount')).toBe('incompatible');
  });

  it('refuse un emplacement inexistant', () => {
    expect(statusOf({ case: pcCase(), fans: [{ fan: fan(), zone: 'bottom', quantity: 1 }] }, 'fan-mount')).toBe('incompatible');
  });
});

describe('longueur GPU avec radiateur', () => {
  const limited = pcCase({
    mounts: [{
      zone: 'front', radiatorSizesMm: [240, 360], maxStackThicknessMm: 60,
      gpuLimits: [{ radiatorSizeMm: 360, maxGpuLengthMm: 300 }],
    }, { zone: 'top', radiatorSizesMm: [240] }],
  });
  const build = { case: limited, cooler: aio(), gpu: gpu({ lengthMm: 320 }) };

  it('applique la limite réduite, radiateur placé ou seul emplacement possible', () => {
    expect(statusOf(build, 'case-gpu-length')).toBe('incompatible');
    expect(statusOf({ ...build, radiatorZone: 'front' }, 'case-gpu-length')).toBe('incompatible');
  });

  it('ne l’applique pas si le radiateur peut aller ailleurs', () => {
    const smaller = { ...build, cooler: aio({ radiatorSizeMm: 240 }) };
    expect(statusOf(smaller, 'case-gpu-length')).toBe('compatible');
    expect(statusOf({ ...build, cooler: airCooler() }, 'case-gpu-length')).toBe('compatible');
  });
});

describe('alimentation et connecteurs', () => {
  const load = { cpu: cpu(), gpu: gpu() };

  it.each([
    [350, 'incompatible'], [550, 'attention'], [850, 'compatible'],
  ] as const)('alimentation de %i W', (wattageW, expected) => {
    expect(statusOf({ ...load, psu: psu({ wattageW }) }, 'psu-wattage')).toBe(expected);
  });

  it('ne conclut pas sans la consommation du GPU', () => {
    expect(statusOf({ ...load, gpu: gpu({ boardPowerW: undefined }), psu: psu() }, 'psu-wattage')).toBe('non_verifie');
  });

  it('vérifie les connecteurs GPU', () => {
    expect(statusOf({ gpu: gpu(), psu: psu({ connectors: { pcie8: 1 } }) }, 'psu-gpu-connectors')).toBe('incompatible');
    const native = gpu({ powerConnectors: { pcie6: 0, pcie8: 0, hpwr: 1 } });
    expect(statusOf({ gpu: native, psu: psu({ connectors: { pcie8: 3, hpwr: 0 } }) }, 'psu-gpu-connectors')).toBe('attention');
  });

  it('vérifie les connecteurs CPU', () => {
    expect(statusOf({ motherboard: motherboard(), psu: psu({ connectors: { eps8: 0 } }) }, 'psu-cpu-connectors')).toBe('incompatible');
  });

  it('détaille l’estimation de consommation', () => {
    const estimate = estimatePower(fullBuild());
    // 160 CPU + 250 GPU + 50 carte + 10 RAM + 8 SSD + 3 ventilateur
    expect(estimate.totalW).toBe(481);
    expect(estimate.missing).toEqual([]);
  });
});

describe('stockage', () => {
  it('refuse plus de SSD M.2 que d’emplacements', () => {
    const storage = [ssd('a'), ssd('b'), ssd('c')];
    expect(statusOf({ motherboard: motherboard(), storage }, 'storage-m2')).toBe('incompatible');
  });

  it('attribue au SSD SATA le seul emplacement qui l’accepte', () => {
    const storage = [ssd('a'), ssd('b', { interface: 'sata' })];
    expect(statusOf({ motherboard: motherboard(), storage }, 'storage-m2')).toBe('compatible');
  });

  it('ne conclut pas quand le protocole de l’emplacement est inconnu', () => {
    const board = motherboard({ m2Slots: [{ lengthsMm: [2280], nvme: true }] });
    const storage = [ssd('a', { interface: 'sata' })];
    expect(statusOf({ motherboard: board, storage }, 'storage-m2')).toBe('non_verifie');
  });

  it('compte les ports SATA', () => {
    const hdd = ssd('h', { kind: 'hdd', interface: 'sata', formFactor: '3.5' });
    expect(statusOf({ motherboard: motherboard({ sataPorts: 0 }), storage: [hdd] }, 'storage-sata')).toBe('incompatible');
  });
});

describe('filtrage du catalogue', () => {
  const build = { ...emptyBuild(), cpu: cpu() };

  it('écarte une carte mère d’un autre socket', () => {
    expect(checkCandidate(build, motherboard({ socket: 'LGA1851' })).status).toBe('incompatible');
  });

  it('garde une pièce non vérifiée sans la dire compatible', () => {
    expect(checkCandidate(build, motherboard({ socket: undefined })).status).toBe('non_verifie');
  });

  it('ne reproche pas à un candidat un problème qui ne le concerne pas', () => {
    const broken = { ...build, motherboard: motherboard({ socket: 'AM4' }) };
    expect(checkCandidate(broken, gpu()).status).toBe('compatible');
  });
});
