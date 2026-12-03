/**
 * Substance registry.
 *
 * Every substance is described by how it contributes to the ionic charge
 * balance of a solution, which is all the pH solver needs:
 *   cationEq       charge-equivalents of non-reacting cation per mole (Na+ -> 1)
 *   strongAnionEq  charge-equivalents of fully-dissociated anion per mole (Cl- -> 1)
 *   weakPKas       successive pKa values of a weak (poly)protic acid family
 *
 * Limitations (documented, deliberate): H2SO4 is treated as fully dissociating
 * in both steps (HSO4- pKa 1.99 ignored); CO2 loss from carbonic acid is ignored.
 */
export interface Substance {
  id: string;
  name: string;
  formula: string;
  molarMass: number; // g/mol
  cationEq: number;
  strongAnionEq: number;
  weakPKas: number[];
}

const list: Substance[] = [
  { id: "HCl", name: "hydrochloric acid", formula: "HCl", molarMass: 36.46, cationEq: 0, strongAnionEq: 1, weakPKas: [] },
  { id: "H2SO4", name: "sulphuric acid", formula: "H2SO4", molarMass: 98.08, cationEq: 0, strongAnionEq: 2, weakPKas: [] },
  { id: "NaOH", name: "sodium hydroxide", formula: "NaOH", molarMass: 40.0, cationEq: 1, strongAnionEq: 0, weakPKas: [] },
  { id: "CH3COOH", name: "ethanoic acid", formula: "CH3COOH", molarMass: 60.05, cationEq: 0, strongAnionEq: 0, weakPKas: [4.76] },
  { id: "NaCl", name: "sodium chloride", formula: "NaCl", molarMass: 58.44, cationEq: 1, strongAnionEq: 1, weakPKas: [] },
  { id: "NaHCO3", name: "sodium hydrogencarbonate", formula: "NaHCO3", molarMass: 84.01, cationEq: 1, strongAnionEq: 0, weakPKas: [6.35, 10.33] },
  { id: "CH3COONa", name: "sodium ethanoate", formula: "CH3COONa", molarMass: 82.03, cationEq: 1, strongAnionEq: 0, weakPKas: [4.76] },
  { id: "KOH", name: "potassium hydroxide", formula: "KOH", molarMass: 56.11, cationEq: 1, strongAnionEq: 0, weakPKas: [] },
  { id: "Na2CO3", name: "sodium carbonate", formula: "Na2CO3", molarMass: 105.99, cationEq: 2, strongAnionEq: 0, weakPKas: [6.35, 10.33] },
];

const registry = new Map(list.map((s) => [s.id, s]));

export class LabError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LabError";
  }
}

export function getSubstance(id: string): Substance {
  const s = registry.get(id);
  if (!s) throw new LabError(`Unknown substance "${id}". It is not in the substance registry.`);
  return s;
}
