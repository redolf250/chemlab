/**
 * Reaction rates and chemical equilibrium.
 *
 * Rates:  Na2S2O3 + 2HCl (disappearing cross) is first order in thiosulphate
 *         with the rate doubling for every 10 C; CaCO3 + HCl gas evolution follows
 *         V(t) = Vmax (1 - exp(-kt)) with k proportional to [HCl] and surface area.
 * Equilibria:  Fe3+ + SCN- <=> FeSCN2+ (Kc = 138 dm3 mol-1) and
 *         Co(H2O)6 2+ + 4Cl- <=> CoCl4 2- + 6H2O (endothermic, +50 kJ mol-1).
 *
 * Simplifications: ideal solutions; stopwatch readings carry a small repeatable
 * "human" error (up to 1.5 %); Ag+ and OH- are assumed to remove SCN- and Fe3+
 * completely (as AgSCN and Fe(OH)3 precipitate).
 */
import { LabError } from "./substances";

/* ---------------------------------- rates ---------------------------------- */

const wobble = (a: number, b: number): number => {
  const h = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return 1 + ((h - Math.floor(h)) - 0.5) * 0.03; // +-1.5 %
};

/** Time (s) for the cross to disappear for 0.100 mol/dm3-based dilutions at `tempC`. */
export function thiosulphateTime(conc: number, tempC: number): number {
  if (!(conc > 0)) throw new LabError("The thiosulphate concentration must be positive.");
  if (tempC < 0 || tempC > 80) throw new LabError("Choose a temperature between 0 and 80 °C.");
  const t = 40 * (0.1 / conc) * 2 ** ((25 - tempC) / 10);
  return Math.round(t * wobble(conc, tempC));
}

export type ChipSize = "lumps" | "powder";
export const MARBLE_VMAX_CM3 = 60;
export function marbleRateConstant(acid: number, size: ChipSize, tempC: number): number {
  const base = size === "powder" ? 0.03 : 0.004;
  return base * (acid / 1.0) * 2 ** ((tempC - 25) / 10);
}
export function marbleVolume(tSeconds: number, acid: number, size: ChipSize, tempC: number): number {
  const v = MARBLE_VMAX_CM3 * (1 - Math.exp(-marbleRateConstant(acid, size, tempC) * tSeconds));
  return Math.round(v * wobble(tSeconds, acid * 7 + tempC) * 10) / 10;
}

/* ------------------------------ Fe3+ / SCN- ------------------------------ */

export const K_FESCN = 138;
export interface FeScn { fe: number; scn: number; volCm3: number } // total moles of Fe3+ and SCN- (free + complexed)

export function feScnComplexMoles(s: FeScn): number {
  const V = s.volCm3 / 1000;
  const F = s.fe / V, S = s.scn / V;
  const a = K_FESCN, b = -(K_FESCN * (F + S) + 1), c = K_FESCN * F * S;
  const x = (-b - Math.sqrt(b * b - 4 * a * c)) / (2 * a);
  return x * V;
}
export const newFeScn = (): FeScn => ({ fe: 2e-5, scn: 2e-5, volCm3: 10 });
export type FeScnAction = "add Fe³⁺" | "add SCN⁻" | "add Ag⁺" | "add OH⁻" | "add water";
export const FESCN_ACTIONS: FeScnAction[] = ["add Fe³⁺", "add SCN⁻", "add Ag⁺", "add OH⁻", "add water"];

export function feScnApply(s: FeScn, a: FeScnAction): FeScn {
  const amt = 4e-5; // moles added per action; water adds 10 cm3
  switch (a) {
    case "add Fe³⁺": return { ...s, fe: s.fe + amt, volCm3: s.volCm3 + 0.5 };
    case "add SCN⁻": return { ...s, scn: s.scn + amt, volCm3: s.volCm3 + 0.5 };
    case "add Ag⁺": return { ...s, scn: Math.max(0, s.scn - amt), volCm3: s.volCm3 + 0.5 };
    case "add OH⁻": return { ...s, fe: Math.max(1e-9, s.fe - amt / 3), volCm3: s.volCm3 + 0.5 };
    case "add water": return { ...s, volCm3: s.volCm3 + 10 };
  }
}
/** Intensity of the red colour (concentration of FeSCN2+ in mmol/dm3). */
export const feScnIntensity = (s: FeScn): number => (feScnComplexMoles(s) / (s.volCm3 / 1000)) * 1000;
export const feScnColour = (s: FeScn): string => { const i = feScnIntensity(s); return i < 0.1 ? "almost colourless (very pale yellow)" : i < 0.7 ? "pale orange-red" : i < 1.1 ? "orange-red" : i < 1.5 ? "blood red" : "deep red"; };

/* -------------------------------- cobalt chloride -------------------------------- */

export interface Cobalt { clMol: number; volCm3: number; tempK: number }
export const newCobalt = (): Cobalt => ({ clMol: 0.04, volCm3: 10, tempK: 298 });
export const COBALT_ACTIONS = ["add conc. HCl", "add water", "heat", "cool in ice", "add AgNO₃"] as const;
export type CobaltAction = (typeof COBALT_ACTIONS)[number];

const K0 = 1 / 256;
const DH = 50000; // J/mol
export function cobaltFractionBlue(s: Cobalt): number {
  const cl = s.clMol / (s.volCm3 / 1000);
  const K = K0 * Math.exp((DH / 8.314) * (1 / 298 - 1 / s.tempK));
  const R = K * cl ** 4;
  return R / (1 + R);
}
export function cobaltApply(s: Cobalt, a: CobaltAction): Cobalt {
  switch (a) {
    case "add conc. HCl": return { ...s, clMol: s.clMol + 0.01, volCm3: s.volCm3 + 1 };
    case "add water": return { ...s, volCm3: s.volCm3 + 5 };
    case "heat": return { ...s, tempK: 345 };
    case "cool in ice": return { ...s, tempK: 273 };
    case "add AgNO₃": return { ...s, clMol: Math.max(0, s.clMol - 0.015), volCm3: s.volCm3 + 1 };
  }
}
export const cobaltColour = (s: Cobalt): string => { const f = cobaltFractionBlue(s); return f < 0.25 ? "pink" : f < 0.45 ? "pink-purple" : f < 0.65 ? "purple" : f < 0.85 ? "blue-purple" : "blue"; };
