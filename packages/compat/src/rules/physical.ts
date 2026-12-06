/** Dimensional rules: case versus motherboard, GPU, cooler, PSU; cooler versus RAM. */
import type { Build, Category, Product } from '@pcb/domain';
import { finding, unknown, type CompatOptions, type Finding, type Rule } from '../types';

interface FitCheck {
  ruleId: string;
  parts: Product<Category>[];
  label: string;
  size: number | undefined;
  max: number | undefined;
  essential?: boolean;
}

function fit({ ruleId, parts, label, size, max, essential = true }: FitCheck, options: CompatOptions): Finding {
  if (size === undefined || max === undefined) {
    return unknown(ruleId, parts, `${label} : dimension non vérifiée.`, [
      size === undefined && 'dimension de la pièce', max === undefined && 'limite du boîtier',
    ], essential);
  }
  const margin = Math.round((max - size) * 10) / 10;
  if (margin < 0) {
    return finding(ruleId, 'incompatible', parts,
      `${label} : ${size} mm pour ${max} mm disponibles, dépassement de ${-margin} mm.`, { essential });
  }
  if (margin < options.tightMarginMm) {
    return finding(ruleId, 'attention', parts,
      `${label} : ça rentre avec seulement ${margin} mm de marge (${size} / ${max} mm).`, { essential });
  }
  return finding(ruleId, 'compatible', parts, `${label} : ${size} / ${max} mm.`, { essential });
}

export const caseMotherboard: Rule = ({ case: pcCase, motherboard }) => {
  if (!pcCase || !motherboard) return [];
  const parts = [pcCase, motherboard];
  const accepted = pcCase.spec.motherboardFormFactors;
  const format = motherboard.spec.formFactor;
  if (!accepted || !format) {
    return [unknown('case-motherboard', parts, 'Format de carte mère non vérifié avec le boîtier.', [
      !accepted && 'formats acceptés par le boîtier', !format && 'format de la carte mère',
    ])];
  }
  return [accepted.includes(format)
    ? finding('case-motherboard', 'compatible', parts, `Le boîtier accepte la carte mère au format ${format}.`)
    : finding('case-motherboard', 'incompatible', parts, `Le boîtier n'accepte pas le format ${format} (${accepted.join(', ')}).`)];
};

/**
 * GPU limit imposed by the radiator, when every place it could go imposes one. With a
 * free position and another zone without such a limit, the radiator can simply go there.
 */
function radiatorGpuLimit({ case: pcCase, cooler, radiatorZone }: Build): number | undefined {
  const size = cooler?.spec.type === 'aio' ? cooler.spec.radiatorSizeMm : undefined;
  if (size === undefined) return undefined;
  const zones = (pcCase?.spec.mounts ?? []).filter(
    (m) => (radiatorZone ? m.zone === radiatorZone : m.radiatorSizesMm?.includes(size)));
  const limits = zones.map((m) => m.gpuLimits?.find((l) => l.radiatorSizeMm === size)?.maxGpuLengthMm);
  if (!limits.length || limits.some((l) => l === undefined)) return undefined;
  return Math.max(...(limits as number[]));
}

export const caseGpu: Rule = (build, options) => {
  const { case: pcCase, gpu, cooler } = build;
  if (!pcCase || !gpu) return [];
  const limit = radiatorGpuLimit(build);
  const reduced = limit !== undefined && limit < (pcCase.spec.maxGpuLengthMm ?? Infinity);
  const parts = [gpu, pcCase];
  const out = [fit({
    ruleId: 'case-gpu-length',
    parts: reduced ? [gpu, pcCase, cooler!] : parts,
    label: reduced ? 'Longueur de la carte graphique avec ce radiateur' : 'Longueur de la carte graphique',
    size: gpu.spec.lengthMm, max: reduced ? limit : pcCase.spec.maxGpuLengthMm,
  }, options)];

  const width = gpu.spec.slotWidth;
  const maxWidth = pcCase.spec.maxGpuSlotWidth;
  if (width === undefined || maxWidth === undefined) {
    out.push(unknown('case-gpu-width', parts, 'Épaisseur de la carte graphique non vérifiée.', ['épaisseur maximale ou épaisseur de la carte'], false));
  } else {
    out.push(width <= maxWidth
      ? finding('case-gpu-width', 'compatible', parts, `Épaisseur : ${width} slots pour ${maxWidth} disponibles.`)
      : finding('case-gpu-width', 'incompatible', parts, `La carte occupe ${width} slots, le boîtier en permet ${maxWidth}.`));
  }
  return out;
};

export const caseCooler: Rule = ({ case: pcCase, cooler }, options) => {
  if (!pcCase || !cooler || cooler.spec.type === 'aio') return [];
  const parts = [cooler, pcCase];
  if (!cooler.spec.type) {
    return [unknown('case-cooler-height', parts, 'Type de refroidissement inconnu.', ['type (air ou AIO)'])];
  }
  // A cooler margin of a few millimetres is normal; warn only when very tight.
  return [fit({
    ruleId: 'case-cooler-height', parts, label: 'Hauteur du ventirad',
    size: cooler.spec.heightMm, max: pcCase.spec.maxCpuCoolerHeightMm,
  }, { ...options, tightMarginMm: Math.min(options.tightMarginMm, 3) })];
};

export const casePsu: Rule = ({ case: pcCase, psu }, options) => {
  if (!pcCase || !psu) return [];
  const parts = [psu, pcCase];
  const out: Finding[] = [];
  const accepted = pcCase.spec.psuFormFactors;
  const format = psu.spec.formFactor;
  if (!accepted || !format) {
    out.push(unknown('case-psu-format', parts, "Format de l'alimentation non vérifié avec le boîtier.", ['format PSU']));
  } else if (accepted.includes(format)) {
    out.push(finding('case-psu-format', 'compatible', parts, `Le boîtier accepte l'alimentation au format ${format}.`));
  } else if (accepted.includes('ATX') && (format === 'SFX' || format === 'SFX-L')) {
    out.push(finding('case-psu-format', 'attention', parts, `Alimentation ${format} dans un emplacement ATX : un adaptateur est nécessaire.`));
  } else {
    out.push(finding('case-psu-format', 'incompatible', parts, `Le boîtier n'accepte pas le format ${format} (${accepted.join(', ')}).`));
  }
  out.push(fit({
    ruleId: 'case-psu-length', parts, label: "Longueur de l'alimentation",
    size: psu.spec.lengthMm, max: pcCase.spec.maxPsuLengthMm, essential: false,
  }, options));
  return out;
};

export const coolerRam: Rule = ({ cooler, ram }) => {
  if (!cooler || !ram.length || cooler.spec.type === 'aio') return [];
  const { clearsAllRam, maxRamHeightMm } = cooler.spec;
  return ram.map((kit) => {
    const parts = [cooler, kit];
    if (clearsAllRam) {
      return finding('cooler-ram', 'compatible', parts, 'Le ventirad ne surplombe pas les emplacements mémoire.');
    }
    const height = kit.spec.heightMm;
    if (maxRamHeightMm === undefined || height === undefined) {
      return unknown('cooler-ram', parts, 'Dégagement entre ventirad et mémoire non vérifié.', [
        maxRamHeightMm === undefined && 'dégagement mémoire du ventirad', height === undefined && 'hauteur des barrettes',
      ]);
    }
    return height <= maxRamHeightMm
      ? finding('cooler-ram', 'compatible', parts, `Barrettes de ${height} mm sous un dégagement de ${maxRamHeightMm} mm.`)
      // Many coolers allow raising the fan, so this is a warning rather than a hard conflict.
      : finding('cooler-ram', 'attention', parts,
        `Barrettes de ${height} mm pour ${maxRamHeightMm} mm de dégagement : le ventilateur devra être rehaussé, ou le montage sera impossible.`);
  });
};
