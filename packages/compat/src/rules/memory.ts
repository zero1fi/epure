import type { Product } from '@pcb/domain';
import { finding, unknown, type Finding, type Rule } from '../types';

export const ramType: Rule = ({ ram, motherboard, cpu }) => ram.flatMap((kit) => {
  const out: Finding[] = [];
  const type = kit.spec.type;
  if (motherboard) {
    const wanted = motherboard.spec.memoryType;
    const parts = [kit, motherboard];
    if (!type || !wanted) {
      out.push(unknown('ram-type', parts, 'Type de mémoire non vérifié avec la carte mère.', [
        !type && 'type de la mémoire', !wanted && 'type accepté par la carte mère',
      ]));
    } else {
      out.push(type === wanted
        ? finding('ram-type', 'compatible', parts, `Mémoire ${type} acceptée par la carte mère.`)
        : finding('ram-type', 'incompatible', parts, `La mémoire est en ${type}, la carte mère n'accepte que la ${wanted}.`));
    }
  }
  const cpuTypes = cpu?.spec.memoryTypes;
  if (cpu && type && cpuTypes && !cpuTypes.includes(type)) {
    out.push(finding('ram-type-cpu', 'incompatible', [kit, cpu],
      `Le processeur ne prend pas en charge la ${type} (${cpuTypes.join(', ')}).`));
  }
  return out;
});

export const ramQuantity: Rule = ({ ram, motherboard }) => {
  if (!motherboard || !ram.length) return [];
  const parts: Product[] = [motherboard, ...ram];
  const { memorySlots, maxMemoryGb } = motherboard.spec;
  const knownModules = ram.every((k) => k.spec.modules !== undefined);
  const knownCapacity = knownModules && ram.every((k) => k.spec.moduleCapacityGb !== undefined);
  const out: Finding[] = [];

  if (memorySlots === undefined || !knownModules) {
    out.push(unknown('ram-slots', parts, 'Nombre de barrettes non vérifié.', [
      memorySlots === undefined && "nombre d'emplacements mémoire", !knownModules && 'nombre de barrettes du kit',
    ]));
  } else {
    const modules = ram.reduce((n, k) => n + k.spec.modules!, 0);
    out.push(modules <= memorySlots
      ? finding('ram-slots', 'compatible', parts, `${modules} barrette(s) pour ${memorySlots} emplacements.`)
      : finding('ram-slots', 'incompatible', parts, `${modules} barrettes pour seulement ${memorySlots} emplacements.`));
  }

  if (maxMemoryGb === undefined || !knownCapacity) {
    out.push(unknown('ram-capacity', parts, 'Capacité mémoire maximale non vérifiée.', ['capacité maximale ou capacité des barrettes'], false));
  } else {
    const total = ram.reduce((n, k) => n + k.spec.modules! * k.spec.moduleCapacityGb!, 0);
    out.push(total <= maxMemoryGb
      ? finding('ram-capacity', 'compatible', parts, `${total} Go pour un maximum de ${maxMemoryGb} Go.`)
      : finding('ram-capacity', 'incompatible', parts, `${total} Go dépassent le maximum de ${maxMemoryGb} Go de la carte mère.`));
  }

  if (ram.length > 1) {
    out.push(finding('ram-mixed-kits', 'attention', parts,
      'Plusieurs kits mémoire séparés : leur fonctionnement ensemble à la vitesse annoncée n’est pas garanti.'));
  }
  return out;
};

export const ramSpeed: Rule = ({ ram, motherboard, cpu }) => ram.flatMap((kit) => {
  const speed = kit.spec.speedMts;
  const type = kit.spec.type;
  const boardMax = motherboard?.spec.maxMemoryMts;
  const cpuMax = type ? cpu?.spec.maxMemoryMts?.[type] : undefined;
  if (!cpu && !motherboard) return [];
  const parts: Product[] = [kit, ...(motherboard ? [motherboard] : []), ...(cpu ? [cpu] : [])];

  if (speed === undefined || (boardMax === undefined && cpuMax === undefined)) {
    return [unknown('ram-speed', parts, 'Vitesse de la mémoire non vérifiée.', ['vitesses prises en charge'], false)];
  }
  if (boardMax !== undefined && speed > boardMax) {
    return [finding('ram-speed', 'attention', parts,
      `${speed} MT/s dépasse le maximum annoncé par la carte mère (${boardMax} MT/s) : la mémoire sera ralentie.`,
      { essential: false })];
  }
  if (cpuMax !== undefined && speed > cpuMax) {
    return [finding('ram-speed', 'attention', parts,
      `${speed} MT/s dépasse la vitesse officielle du processeur (${cpuMax} MT/s) : il faut activer le profil XMP/EXPO, sans garantie de stabilité.`,
      { essential: false })];
  }
  return [finding('ram-speed', 'compatible', parts, `${speed} MT/s dans les limites annoncées.`, { essential: false })];
});
