import { estimatePower } from '@pcb/power';
import type { Product } from '@pcb/domain';
import { finding, unknown, type Rule } from '../types';

export const psuWattage: Rule = (build, options) => {
  const { psu, gpu, cpu } = build;
  if (!psu || (!cpu && !gpu)) return [];
  const parts: Product[] = [psu, ...(cpu ? [cpu] : []), ...(gpu ? [gpu] : [])];
  const wattage = psu.spec.wattageW;
  if (wattage === undefined) {
    return [unknown('psu-wattage', parts, "Puissance de l'alimentation inconnue.", ["puissance de l'alimentation"])];
  }
  const estimate = estimatePower(build);
  if (estimate.totalW > wattage) {
    return [finding('psu-wattage', 'incompatible', parts,
      `Consommation estimée d'au moins ${estimate.totalW} W pour une alimentation de ${wattage} W.`)];
  }
  if (estimate.missing.length) {
    return [unknown('psu-wattage', parts, "Puissance nécessaire impossible à estimer complètement.", estimate.missing)];
  }
  const wanted = Math.ceil(estimate.totalW * (1 + options.psuHeadroom));
  const vendor = gpu?.spec.recommendedPsuW;
  if (vendor !== undefined && wattage < vendor) {
    return [finding('psu-wattage', 'attention', parts,
      `${wattage} W, sous les ${vendor} W recommandés par le fabricant de la carte graphique.`)];
  }
  if (wattage < wanted) {
    return [finding('psu-wattage', 'attention', parts,
      `Marge faible : ${estimate.totalW} W estimés pour ${wattage} W (${wanted} W conseillés).`)];
  }
  return [finding('psu-wattage', 'compatible', parts, `${estimate.totalW} W estimés pour ${wattage} W disponibles.`)];
};

export const psuGpuConnectors: Rule = ({ psu, gpu }) => {
  if (!psu || !gpu) return [];
  const parts = [gpu, psu];
  const need = gpu.spec.powerConnectors;
  const have = psu.spec.connectors;
  if (!need || !have || (need.pcie6 + need.pcie8 > 0 && have.pcie8 === undefined) || (need.hpwr > 0 && have.hpwr === undefined)) {
    return [unknown('psu-gpu-connectors', parts, "Connecteurs d'alimentation de la carte graphique non vérifiés.", [
      !need && 'connecteurs de la carte graphique', "connecteurs de l'alimentation",
    ])];
  }
  // 6+2 pin plugs serve both 6 and 8 pin sockets.
  const classic = need.pcie6 + need.pcie8;
  if (classic > (have.pcie8 ?? 0)) {
    return [finding('psu-gpu-connectors', 'incompatible', parts,
      `La carte demande ${classic} connecteur(s) PCIe, l'alimentation en fournit ${have.pcie8}.`)];
  }
  const missingHpwr = need.hpwr - (have.hpwr ?? 0);
  if (missingHpwr > 0) {
    return [finding('psu-gpu-connectors', 'attention', parts,
      "La carte utilise un connecteur 12V-2x6 / 12VHPWR que l'alimentation n'a pas nativement : un adaptateur adapté à la puissance de la carte est nécessaire.")];
  }
  return [finding('psu-gpu-connectors', 'compatible', parts, "L'alimentation fournit les connecteurs de la carte graphique.")];
};

export const psuCpuConnectors: Rule = ({ psu, motherboard }) => {
  if (!psu || !motherboard) return [];
  const parts = [psu, motherboard];
  const need = motherboard.spec.cpuPowerConnectors;
  const have = psu.spec.connectors?.eps8;
  if (!need || have === undefined) {
    return [unknown('psu-cpu-connectors', parts, "Connecteurs d'alimentation du processeur non vérifiés.", ['connecteurs CPU'])];
  }
  const required = need.eps8 + need.eps4;
  if (have === 0 && required > 0) {
    return [finding('psu-cpu-connectors', 'incompatible', parts, "L'alimentation n'a pas de connecteur CPU (EPS).")];
  }
  if (have < required) {
    return [finding('psu-cpu-connectors', 'attention', parts,
      `La carte mère a ${required} prises CPU, l'alimentation ${have} câble(s). Le premier 8 broches suffit généralement, vérifiez le manuel.`)];
  }
  return [finding('psu-cpu-connectors', 'compatible', parts, 'Connecteurs CPU suffisants.')];
};

export const sataPower: Rule = ({ psu, storage }) => {
  const drives = storage.filter((d) => d.spec.interface === 'sata' && d.spec.formFactor !== 'm2');
  if (!psu || !drives.length) return [];
  const parts: Product[] = [psu, ...drives];
  const have = psu.spec.connectors?.sata;
  if (have === undefined) {
    return [unknown('psu-sata', parts, 'Nombre de prises SATA inconnu.', ['prises SATA'], false)];
  }
  return [drives.length <= have
    ? finding('psu-sata', 'compatible', parts, 'Prises SATA suffisantes.')
    : finding('psu-sata', 'attention', parts, `${drives.length} disques pour ${have} prises SATA : un répartiteur serait nécessaire.`)];
};
