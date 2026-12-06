/** CPU, motherboard and cooler socket rules, BIOS support, display output. */
import { finding, unknown, type Rule } from '../types';

export const cpuSocket: Rule = ({ cpu, motherboard }) => {
  if (!cpu || !motherboard) return [];
  const parts = [cpu, motherboard];
  const a = cpu.spec.socket;
  const b = motherboard.spec.socket;
  if (!a || !b) {
    return [unknown('cpu-socket', parts, 'Socket processeur / carte mère non vérifié.', [
      !a && 'socket du processeur', !b && 'socket de la carte mère',
    ])];
  }
  return [a === b
    ? finding('cpu-socket', 'compatible', parts, `Socket ${a} commun au processeur et à la carte mère.`)
    : finding('cpu-socket', 'incompatible', parts, `Le processeur est en ${a}, la carte mère en ${b}.`)];
};

export const cpuBios: Rule = ({ cpu, motherboard }) => {
  if (!cpu || !motherboard) return [];
  // A socket mismatch is already reported; BIOS support is then irrelevant.
  if (cpu.spec.socket && motherboard.spec.socket && cpu.spec.socket !== motherboard.spec.socket) return [];

  const parts = [cpu, motherboard];
  const { cpuSupport, cpuSupportComplete, biosFlashback, chipset } = motherboard.spec;
  const entry = cpuSupport?.find((e) => e.cpuId === cpu.id);

  if (!entry) {
    if (cpuSupport && cpuSupportComplete) {
      return [finding('cpu-bios', 'incompatible', parts,
        `${cpu.name} est absent de la liste de support complète de la carte mère${chipset ? ` (chipset ${chipset})` : ''}.`)];
    }
    return [unknown('cpu-bios', parts, 'Support du processeur par le BIOS non vérifié.',
      ['liste de support CPU du fabricant de la carte mère'])];
  }
  if (entry.sinceLaunch) {
    return [finding('cpu-bios', 'compatible', parts, 'Processeur pris en charge dès le premier BIOS de la carte.')];
  }
  const version = entry.minBiosVersion ? `le BIOS ${entry.minBiosVersion} ou plus récent` : 'une mise à jour du BIOS';
  const flashback = biosFlashback === true
    ? ' La carte permet de mettre à jour le BIOS sans processeur compatible.'
    : biosFlashback === false
      ? ' La carte ne permet pas la mise à jour sans processeur compatible.'
      : '';
  return [finding('cpu-bios', 'attention', parts,
    `Ce processeur nécessite ${version}. Une carte neuve peut être livrée avec une version antérieure.${flashback}`)];
};

export const coolerSocket: Rule = ({ cpu, motherboard, cooler }) => {
  if (!cooler) return [];
  const host = cpu ?? motherboard;
  if (!host) return [];
  const socket = cpu?.spec.socket ?? motherboard?.spec.socket;
  const parts = [cooler, host];
  if (!socket || !cooler.spec.sockets) {
    return [unknown('cooler-socket', parts, 'Fixation du refroidissement sur le socket non vérifiée.', [
      !socket && 'socket de la plateforme', !cooler.spec.sockets && 'sockets pris en charge par le refroidissement',
    ])];
  }
  return [cooler.spec.sockets.includes(socket)
    ? finding('cooler-socket', 'compatible', parts, `Le refroidissement prend en charge le socket ${socket}.`)
    : finding('cooler-socket', 'incompatible', parts, `Le refroidissement n'annonce pas de fixation pour le socket ${socket}.`)];
};

export const coolerPresence: Rule = ({ cpu, cooler }) => {
  if (!cpu || cooler) return [];
  if (cpu.spec.includedCooler === true) {
    return [finding('cooler-presence', 'compatible', [cpu], 'Le processeur est livré avec un refroidissement.')];
  }
  if (cpu.spec.includedCooler === false) {
    return [finding('cooler-presence', 'attention', [cpu],
      "Le processeur n'est pas livré avec un refroidissement : il faut en ajouter un.")];
  }
  return [unknown('cooler-presence', [cpu], 'Présence d’un refroidissement fourni inconnue.', ['refroidissement inclus'])];
};

export const displayOutput: Rule = ({ cpu, gpu }) => {
  if (!cpu || gpu) return [];
  if (cpu.spec.integratedGraphics === true) {
    return [finding('display-output', 'compatible', [cpu], "Affichage assuré par la partie graphique du processeur.")];
  }
  if (cpu.spec.integratedGraphics === false) {
    return [finding('display-output', 'attention', [cpu],
      "Ce processeur n'a pas de partie graphique : sans carte graphique, le PC n'affichera rien.")];
  }
  return [unknown('display-output', [cpu], 'Sortie vidéo sans carte graphique non vérifiée.', ['partie graphique intégrée'])];
};
