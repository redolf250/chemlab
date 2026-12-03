/**
 * Electrolysis (Faraday's laws) and simple electrochemical cells (standard
 * electrode potentials with the Nernst correction for concentration).
 *
 * Simplifications: 100 % current efficiency; molar volume 24 dm3 mol-1 (rtp);
 * concentrated NaCl gives Cl2 at the anode, dilute NaCl gives O2; the Nernst
 * term is applied at 25 C; salt-bridge or junction potentials are ignored.
 */
import { LabError } from "./substances";

export const FARADAY = 96500; // C mol-1
export const MOLAR_VOLUME_DM3 = 24;

export type Electrolyte = "CuSO4" | "H2SO4" | "NaClConc" | "NaClDil";
export type Electrodes = "carbon" | "copper";

export interface Setup { electrolyte: Electrolyte; electrodes: Electrodes }
export const ELECTROLYTES: { id: Electrolyte; label: string }[] = [
  { id: "CuSO4", label: "copper(II) sulphate solution" },
  { id: "H2SO4", label: "dilute sulphuric acid (acidified water)" },
  { id: "NaClConc", label: "concentrated sodium chloride solution" },
  { id: "NaClDil", label: "dilute sodium chloride solution" },
];

export interface ElectrolysisResult {
  charge: number;
  cathode: { product: string; observation: string; mol: number; massGainG: number; gasCm3: number };
  anode: { product: string; observation: string; mol: number; massLossG: number; gasCm3: number };
  solution: string;
}

export function electrolyse(s: Setup, currentA: number, seconds: number): ElectrolysisResult {
  if (!(currentA > 0) || currentA > 2) throw new LabError("Set a current between 0 and 2 A.");
  if (!(seconds >= 0)) throw new LabError("Time cannot be negative.");
  const Q = currentA * seconds;
  const gasCm3 = (mol: number) => mol * MOLAR_VOLUME_DM3 * 1000;
  const cat = (product: string, observation: string, mol: number, mass = 0, gas = 0) => ({ product, observation, mol, massGainG: mass, gasCm3: gas });
  const an = (product: string, observation: string, mol: number, mass = 0, gas = 0) => ({ product, observation, mol, massLossG: mass, gasCm3: gas });

  if (s.electrolyte === "CuSO4") {
    const nCu = Q / (2 * FARADAY);
    const cathode = cat("copper", "A pink-brown coating of copper forms on the cathode.", nCu, nCu * 63.5);
    if (s.electrodes === "copper") {
      return { charge: Q, cathode, anode: an("Cu²⁺ ions", "The copper anode dissolves and gets thinner.", nCu, nCu * 63.5), solution: "The blue colour stays the same: Cu²⁺ is removed at the cathode and replaced at the anode." };
    }
    const nO2 = Q / (4 * FARADAY);
    return { charge: Q, cathode, anode: an("oxygen", "Bubbles of colourless gas form at the anode.", nO2, 0, gasCm3(nO2)), solution: "The blue colour fades as Cu²⁺ ions are used up, and the solution becomes acidic (H⁺ left behind)." };
  }
  if (s.electrolyte === "H2SO4") {
    const nH2 = Q / (2 * FARADAY), nO2 = Q / (4 * FARADAY);
    return { charge: Q, cathode: cat("hydrogen", "Bubbles of colourless gas at the cathode.", nH2, 0, gasCm3(nH2)),
      anode: an("oxygen", "Bubbles of colourless gas at the anode.", nO2, 0, gasCm3(nO2)), solution: "Water is being decomposed; the acid becomes more concentrated. The volume of hydrogen is twice that of oxygen." };
  }
  const nH2 = Q / (2 * FARADAY);
  const cathode = cat("hydrogen", "Bubbles of colourless gas at the cathode.", nH2, 0, gasCm3(nH2));
  if (s.electrolyte === "NaClConc") {
    const nCl = Q / (2 * FARADAY);
    return { charge: Q, cathode, anode: an("chlorine", "A greenish-yellow gas with a choking smell at the anode.", nCl, 0, gasCm3(nCl)), solution: "The solution becomes alkaline (OH⁻ left behind): universal indicator turns purple." };
  }
  const nO2 = Q / (4 * FARADAY);
  return { charge: Q, cathode, anode: an("oxygen", "Bubbles of colourless gas at the anode.", nO2, 0, gasCm3(nO2)), solution: "Mostly water is electrolysed; the solution becomes more concentrated." };
}

/* ---------------------------------- cells ---------------------------------- */

export type CellMetal = "Mg" | "Zn" | "Fe" | "Pb" | "Cu" | "Ag";
export const CELL_METALS: CellMetal[] = ["Mg", "Zn", "Fe", "Pb", "Cu", "Ag"];
export const E0: Record<CellMetal, number> = { Mg: -2.37, Zn: -0.76, Fe: -0.44, Pb: -0.13, Cu: 0.34, Ag: 0.8 };
const ELECTRONS: Record<CellMetal, number> = { Mg: 2, Zn: 2, Fe: 2, Pb: 2, Cu: 2, Ag: 1 };
export const METAL_LABEL: Record<CellMetal, string> = { Mg: "magnesium", Zn: "zinc", Fe: "iron", Pb: "lead", Cu: "copper", Ag: "silver" };

export function halfCellPotential(m: CellMetal, conc: number): number {
  if (!(conc > 0)) throw new LabError("The ion concentration must be positive.");
  return E0[m] + (0.0592 / ELECTRONS[m]) * Math.log10(conc);
}

export interface CellResult { voltage: number; anode: CellMetal; cathode: CellMetal; observation: string }

export function cell(a: CellMetal, b: CellMetal, concA: number, concB: number, saltBridge: boolean): CellResult {
  if (a === b) throw new LabError("Use two different metals.");
  const ea = halfCellPotential(a, concA), eb = halfCellPotential(b, concB);
  const [anode, cathode] = ea < eb ? [a, b] : [b, a];
  const v = Math.abs(ea - eb);
  if (!saltBridge) return { voltage: 0, anode, cathode, observation: "The voltmeter reads 0.00 V: the circuit is not complete without a salt bridge." };
  return {
    voltage: Math.round(v * 100) / 100, anode, cathode,
    observation: `The ${METAL_LABEL[anode]} electrode (negative, anode) slowly dissolves; ${METAL_LABEL[cathode]} is deposited on the ${METAL_LABEL[cathode]} electrode (positive, cathode). Electrons flow from ${METAL_LABEL[anode]} to ${METAL_LABEL[cathode]} in the wire.`,
  };
}
