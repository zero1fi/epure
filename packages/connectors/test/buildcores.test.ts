// SYNTHETIC raw records, shaped like BuildCores entries.
import { specSchemas } from '@pcb/domain';
import { describe, expect, it } from 'vitest';
import { normalizeBuildcores, normalizeSocket, parseM2Lengths, type BuildcoresFolder } from '../src';

const id = '00000000-0000-0000-0000-000000000001';

function spec(folder: BuildcoresFolder, body: object) {
  const raw = { opendb_id: id, metadata: { name: 'TEST', manufacturer: 'TEST', part_numbers: ['T-1'] }, ...body };
  const result = normalizeBuildcores(folder, raw, 'abc');
  if ('rejected' in result) return result;
  return specSchemas[result.category].parse(result.spec) as Record<string, unknown>;
}

describe('connecteur BuildCores', () => {
  it('harmonise les sockets', () => {
    expect(normalizeSocket('LGA 1700')).toBe('LGA1700');
    expect(normalizeSocket('LGA 1151v2')).toBe('LGA1151');
    expect(normalizeSocket('TR4')).toBe('sTR4');
    expect(normalizeSocket('2 x LGA 2011')).toBeUndefined();
  });

  it('lit les longueurs M.2, listes et plages', () => {
    expect(parseM2Lengths('2242/2260/2280')).toEqual([2242, 2260, 2280]);
    expect(parseM2Lengths('2242-2280')).toEqual([2242, 2260, 2280]);
    expect(parseM2Lengths('25110/22110/2580/2280')).toEqual([2280, 22110]);
    expect(parseM2Lengths(null)).toBeUndefined();
  });

  it('traite les zéros et listes vides comme inconnus', () => {
    expect(spec('CPU', { socket: 'AM5', specifications: { tdp: 65, ppt: 0, memory: { types: [] } } }))
      .toEqual({ socket: 'AM5', tdpW: 65 });
    expect(spec('PCCase', { max_video_card_length: 0, supported_power_supply_form_factors: [] })).toEqual({});
    expect(spec('PSU', { wattage: 750, connectors: { eps_8_pin: 0, pcie_12vhpwr: 0 } }))
      .toEqual({ wattageW: 750, connectors: { hpwr: 0 } });
  });

  it('ne prend jamais le TDP pour la puissance maximale', () => {
    expect(spec('CPU', { specifications: { tdp: 125 } })).not.toHaveProperty('maxPowerW');
  });

  it('ne déduit pas « aucun connecteur » pour une carte gourmande', () => {
    const none = { pcie_6_pin: 0, pcie_8_pin: 0, pcie_12VHPWR: 0, pcie_12V_2x6: 0 };
    expect(spec('GPU', { tdp: 300, power_connectors: none })).not.toHaveProperty('powerConnectors');
    expect(spec('GPU', { tdp: 55, power_connectors: none })).toHaveProperty('powerConnectors');
  });

  it('ne compte pas deux fois le connecteur 12V', () => {
    expect(spec('GPU', { tdp: 300, power_connectors: { pcie_12VHPWR: 1, pcie_12V_2x6: 1 } }))
      .toHaveProperty('powerConnectors', { pcie6: 0, pcie8: 0, hpwr: 1 });
  });

  it('ignore les emplacements Wi-Fi et laisse le SATA inconnu s’il n’est pas dit', () => {
    const board = spec('Motherboard', {
      socket: 'AM5',
      m2_slots: [{ size: '2280', key: 'M', interface: 'PCIe 4.0 x4' }, { size: '2230', key: 'E', interface: 'PCIe' }],
    });
    expect(board).toHaveProperty('m2Slots', [{ lengthsMm: [2280], nvme: true }]);
  });

  it('écarte la mémoire de portable', () => {
    expect(spec('RAM', { form_factor: '262-pin SO-DIMM' })).toEqual({ rejected: 'mémoire pour portable (SO-DIMM)' });
  });

  it('refuse un identifiant qui ne peut pas entrer dans une URL', () => {
    expect(normalizeBuildcores('CPU', { opendb_id: '../x', metadata: { name: 'a', manufacturer: 'b' } }, 'abc'))
      .toEqual({ rejected: 'identifiant invalide' });
  });
});
