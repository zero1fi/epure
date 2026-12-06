import type { MotherboardSpec, Product } from '@pcb/domain';
import { finding, unknown, type Finding, type Rule } from '../types';

type Slot = NonNullable<MotherboardSpec['m2Slots']>[number];
type Fit = 'yes' | 'no' | 'unknown';

function slotFit(slot: Slot, drive: Product<'storage'>): Fit {
  const { interface: bus, m2LengthMm } = drive.spec;
  const supported = bus ? slot[bus] : undefined;
  const protocol: Fit = supported === undefined ? 'unknown' : supported ? 'yes' : 'no';
  const length: Fit = !m2LengthMm || !slot.lengthsMm ? 'unknown' : slot.lengthsMm.includes(m2LengthMm) ? 'yes' : 'no';
  if (protocol === 'no' || length === 'no') return 'no';
  return protocol === 'yes' && length === 'yes' ? 'yes' : 'unknown';
}

/** Largest number of drives that can each get their own slot (augmenting paths). */
function maxMatching(drives: Product<'storage'>[], slots: Slot[], allow: (f: Fit) => boolean): number {
  const owner = new Array<number>(slots.length).fill(-1);
  const place = (d: number, seen: Set<number>): boolean => slots.some((slot, s) => {
    if (seen.has(s) || !allow(slotFit(slot, drives[d]!))) return false;
    seen.add(s);
    if (owner[s] === -1 || place(owner[s]!, seen)) {
      owner[s] = d;
      return true;
    }
    return false;
  });
  return drives.filter((_, d) => place(d, new Set())).length;
}

export const storageSlots: Rule = ({ motherboard, storage }) => {
  if (!motherboard || !storage.length) return [];
  const out: Finding[] = [];
  const m2 = storage.filter((d) => d.spec.formFactor === 'm2');
  const cabled = storage.filter((d) => d.spec.formFactor !== 'm2' && d.spec.interface === 'sata');
  const unclassified = storage.filter((d) => !d.spec.formFactor);

  if (unclassified.length) {
    out.push(unknown('storage-m2', [motherboard, ...unclassified], 'Format de stockage inconnu.', ['format du disque']));
  }

  if (m2.length) {
    const parts: Product[] = [motherboard, ...m2];
    const slots = motherboard.spec.m2Slots;
    if (!slots) {
      out.push(unknown('storage-m2', parts, 'Emplacements M.2 non vérifiés.', ['emplacements M.2 de la carte mère']));
    } else if (maxMatching(m2, slots, (f) => f !== 'no') < m2.length) {
      out.push(finding('storage-m2', 'incompatible', parts,
        `Impossible de loger ${m2.length} SSD M.2 dans les ${slots.length} emplacement(s) de la carte (nombre, longueur ou protocole).`));
    } else if (maxMatching(m2, slots, (f) => f === 'yes') < m2.length) {
      out.push(unknown('storage-m2', parts, 'Longueur ou protocole M.2 non vérifié.', ['détail des emplacements M.2']));
    } else {
      out.push(finding('storage-m2', 'compatible', parts, `${m2.length} SSD M.2 pour ${slots.length} emplacement(s).`));
    }
  }

  if (cabled.length) {
    const parts: Product[] = [motherboard, ...cabled];
    const ports = motherboard.spec.sataPorts;
    if (ports === undefined) {
      out.push(unknown('storage-sata', parts, 'Ports SATA non vérifiés.', ['nombre de ports SATA']));
    } else if (cabled.length > ports) {
      out.push(finding('storage-sata', 'incompatible', parts, `${cabled.length} disques SATA pour ${ports} port(s).`));
    } else {
      out.push(finding('storage-sata', 'compatible', parts, `${cabled.length} disque(s) SATA pour ${ports} port(s).`));
    }
  }
  return out;
};

export const driveBays: Rule = ({ case: pcCase, storage }) => {
  if (!pcCase) return [];
  const out: Finding[] = [];
  const large = storage.filter((d) => d.spec.formFactor === '3.5');
  const small = storage.filter((d) => d.spec.formFactor === '2.5');
  if (!large.length && !small.length) return out;
  const parts: Product[] = [pcCase, ...large, ...small];
  const { drive35Bays, drive25Bays } = pcCase.spec;
  if (drive35Bays === undefined || drive25Bays === undefined) {
    return [unknown('case-drive-bays', parts, 'Baies de disques non vérifiées.', ['baies 2,5" et 3,5"'], false)];
  }
  // Cases often share bays between both formats; the counts are treated as separate, hence a warning only.
  const ok = large.length <= drive35Bays && small.length <= drive25Bays + (drive35Bays - large.length);
  out.push(ok
    ? finding('case-drive-bays', 'compatible', parts, 'Baies de disques suffisantes.', { essential: false })
    : finding('case-drive-bays', 'attention', parts, 'Pas assez de baies annoncées pour tous les disques.', { essential: false }));
  return out;
};
