/** Radiator and case fan placement. */
import type { MountZone, Product } from '@pcb/domain';
import { finding, unknown, type Finding, type Rule } from '../types';

const zoneNames: Record<MountZone, string> = {
  front: 'à l’avant', top: 'en haut', rear: 'à l’arrière', bottom: 'en bas', side: 'sur le côté',
};

export const radiator: Rule = ({ case: pcCase, cooler, radiatorZone }) => {
  if (!pcCase || !cooler || cooler.spec.type !== 'aio') return [];
  const parts = [cooler, pcCase];
  const size = cooler.spec.radiatorSizeMm;
  const mounts = pcCase.spec.mounts;
  if (size === undefined || !mounts) {
    return [unknown('radiator-mount', parts, 'Emplacement du radiateur non vérifié.', [
      size === undefined && 'taille du radiateur', !mounts && 'emplacements radiateur du boîtier',
    ])];
  }

  const candidates = radiatorZone ? mounts.filter((m) => m.zone === radiatorZone) : mounts;
  const supporting = candidates.filter((m) => m.radiatorSizesMm?.includes(size));
  if (!supporting.length) {
    // Without the size list of every candidate zone, absence proves nothing.
    const incomplete = candidates.some((m) => m.radiatorSizesMm === undefined);
    if (incomplete) {
      return [unknown('radiator-mount', parts, `Support d’un radiateur ${size} mm non documenté.`, ['tailles de radiateur par zone'])];
    }
    const where = radiatorZone ? ` ${zoneNames[radiatorZone]}` : '';
    return [finding('radiator-mount', 'incompatible', parts, `Le boîtier n'accepte pas de radiateur ${size} mm${where}.`)];
  }

  const out: Finding[] = [finding('radiator-mount', 'compatible', parts,
    `Radiateur ${size} mm accepté ${supporting.map((m) => zoneNames[m.zone]).join(' ou ')}.`)];

  const { radiatorThicknessMm, fanThicknessMm } = cooler.spec;
  const stack = radiatorThicknessMm !== undefined && fanThicknessMm !== undefined
    ? radiatorThicknessMm + fanThicknessMm : undefined;
  const fitting = stack === undefined ? [] : supporting.filter(
    (m) => m.maxStackThicknessMm !== undefined && stack <= m.maxStackThicknessMm);

  if (fitting.length) {
    out.push(finding('radiator-thickness', 'compatible', parts,
      `Ensemble de ${stack} mm d'épaisseur : place suffisante ${fitting.map((m) => zoneNames[m.zone]).join(' ou ')}.`));
  } else if (stack === undefined || supporting.some((m) => m.maxStackThicknessMm === undefined)) {
    out.push(unknown('radiator-thickness', parts, 'Épaisseur radiateur + ventilateurs non vérifiée.', ['épaisseurs ou espace disponible']));
  } else {
    out.push(finding('radiator-thickness', 'incompatible', parts,
      `Radiateur + ventilateurs font ${stack} mm, plus que l'espace disponible.`));
  }
  return out;
};

export const caseFans: Rule = ({ case: pcCase, fans, cooler, radiatorZone }) => {
  if (!pcCase || !fans.length) return [];
  const mounts = pcCase.spec.mounts;
  const out: Finding[] = [];
  const zones = [...new Set(fans.map((p) => p.zone))];

  for (const zone of zones) {
    const placements = fans.filter((p) => p.zone === zone);
    const parts: Product[] = [pcCase, ...placements.map((p) => p.fan)];
    const mount = mounts?.find((m) => m.zone === zone);
    if (mounts && !mount) {
      out.push(finding('fan-mount', 'incompatible', parts, `Le boîtier n'a pas d'emplacement ventilateur ${zoneNames[zone]}.`));
      continue;
    }
    const sizes = new Set(placements.map((p) => p.fan.spec.sizeMm));
    if (!mount?.fans || sizes.has(undefined)) {
      out.push(unknown('fan-mount', parts, `Ventilateurs ${zoneNames[zone]} non vérifiés.`, ['emplacements ou taille des ventilateurs'], false));
      continue;
    }
    // Occupied share of the zone: each size has its own maximum.
    let share = 0;
    let unsupported: number | undefined;
    for (const { fan, quantity } of placements) {
      const slot = mount.fans.find((f) => f.sizeMm === fan.spec.sizeMm);
      if (!slot) unsupported = fan.spec.sizeMm;
      else share += quantity / slot.max;
    }
    if (unsupported !== undefined) {
      out.push(finding('fan-mount', 'incompatible', parts, `Ventilateur de ${unsupported} mm non accepté ${zoneNames[zone]}.`));
    } else if (share > 1 + 1e-9) {
      out.push(finding('fan-mount', 'incompatible', parts, `Trop de ventilateurs ${zoneNames[zone]}.`));
    } else if (cooler?.spec.type === 'aio' && radiatorZone === zone) {
      out.push(finding('fan-mount', 'attention', parts,
        `Le radiateur est aussi ${zoneNames[zone]} : vérifiez la place restante pour ces ventilateurs.`));
    } else {
      out.push(finding('fan-mount', 'compatible', parts, `Ventilateurs ${zoneNames[zone]} dans les emplacements prévus.`));
    }
  }
  return out;
};
