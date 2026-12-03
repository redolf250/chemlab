/**
 * Thermal models: heating water on a burner, calorimetry of neutralisation,
 * and the temperature dependence of solubility (KNO3) with recrystallisation.
 *
 * Deliberate simplifications (documented):
 *  - Heating is integrated in 1 s steps with Newton heat loss to a 25 C room;
 *    at 100 C all the net power goes to vaporisation (no superheating).
 *  - Neutralisation uses literature enthalpies (strong/strong -57.1, ethanoic
 *    acid/NaOH -55.2 kJ per mol of water) and ideal solution properties
 *    (density 1.00 g/cm3, c = 4.18 J g-1 K-1); the cup then cools exponentially.
 *  - KNO3 solubility is interpolated linearly between tabulated points.
 *    Solutions supercool by 1.5 C before crystals first appear.
 */
import { LabError } from "./substances";

export const C_WATER = 4.18; // J g-1 K-1
export const L_VAP = 2260; // J g-1
export const AMBIENT_C = 25;
export const LOSS_W_PER_K = 0.8;

/* ------------------------------ heating water ------------------------------ */

export interface WaterState { massG: number; tempC: number; seconds: number }
export const newWater = (massG: number): WaterState => {
  if (!(massG > 0)) throw new LabError("Put some water in the beaker first.");
  return { massG, tempC: AMBIENT_C, seconds: 0 };
};

/** Heat for `seconds` with a burner delivering `powerW` into the water. */
export function heatWater(w: WaterState, seconds: number, powerW: number): WaterState {
  if (!(seconds > 0)) throw new LabError("Heat for a positive time.");
  if (powerW < 0) throw new LabError("The burner power cannot be negative.");
  let { massG, tempC } = w;
  const steps = Math.round(seconds);
  for (let i = 0; i < steps; i++) {
    if (massG <= 0.5) throw new LabError("The beaker has boiled dry. Never heat an empty vessel.");
    const net = powerW - LOSS_W_PER_K * (tempC - AMBIENT_C);
    if (tempC >= 100 - 1e-9 && net > 0) { massG -= net / L_VAP; tempC = 100; }
    else tempC = Math.min(100, tempC + net / (massG * C_WATER));
  }
  return { massG, tempC, seconds: w.seconds + steps };
}

/** Thermometer: 0.5 C resolution. */
export const thermometer = (t: number, resolution = 0.5): number => Math.round(t / resolution) * resolution;

/* ----------------------------- neutralisation ----------------------------- */

export type NeutAcid = "HCl" | "CH3COOH";
export const NEUT_ENTHALPY_KJ: Record<NeutAcid, number> = { HCl: -57.1, CH3COOH: -55.2 };

export interface NeutInput { acid: NeutAcid; acidConc: number; acidCm3: number; baseConc: number; baseCm3: number; tInitial: number }
export interface NeutResult { molesWater: number; deltaT: number; tPeak: number }

export function neutralisation(i: NeutInput): NeutResult {
  const nAcid = (i.acidConc * i.acidCm3) / 1000;
  const nBase = (i.baseConc * i.baseCm3) / 1000;
  const n = Math.min(nAcid, nBase);
  const heatJ = n * Math.abs(NEUT_ENTHALPY_KJ[i.acid]) * 1000;
  const massG = i.acidCm3 + i.baseCm3;
  const deltaT = heatJ / (massG * C_WATER);
  return { molesWater: n, deltaT, tPeak: i.tInitial + deltaT };
}

export const COOLING_TAU_S = 900;
/** Cup temperature `seconds` after mixing (peak reached at t = 0, then Newton cooling to the room). */
export const cupTemperature = (tPeak: number, seconds: number): number =>
  AMBIENT_C + (tPeak - AMBIENT_C) * Math.exp(-seconds / COOLING_TAU_S);

/** Enthalpy change per mole of water formed, kJ mol-1, from a temperature rise. */
export const enthalpyFromRise = (deltaT: number, totalCm3: number, molesWater: number): number =>
  (-(totalCm3 * C_WATER * deltaT) / molesWater) / 1000;

/* ------------------------------- solubility ------------------------------- */

/** g KNO3 per 100 g water. */
export const KNO3_SOLUBILITY: [number, number][] = [
  [0, 13.3], [10, 20.9], [20, 31.6], [30, 45.8], [40, 63.9], [50, 85.5], [60, 110], [70, 138], [80, 169], [90, 202], [100, 246],
];
export const SUPERCOOL_C = 1.5;

export function kno3Solubility(tC: number): number {
  const t = Math.max(0, Math.min(100, tC));
  for (let i = 1; i < KNO3_SOLUBILITY.length; i++) {
    const [t0, s0] = KNO3_SOLUBILITY[i - 1]!, [t1, s1] = KNO3_SOLUBILITY[i]!;
    if (t <= t1) return s0 + ((t - t0) / (t1 - t0)) * (s1 - s0);
  }
  return KNO3_SOLUBILITY[KNO3_SOLUBILITY.length - 1]![1];
}

/** Temperature at which a solution of `salt` g in `waterG` g water is exactly saturated. */
export function saturationTemperature(saltG: number, waterG: number): number {
  const need = (saltG / waterG) * 100;
  if (need > kno3Solubility(100)) return Infinity;
  if (need <= kno3Solubility(0)) return 0;
  let lo = 0, hi = 100;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (kno3Solubility(mid) < need) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/** What is seen on slow cooling from a clear hot solution: "undissolved" if it never dissolves, even at 100 C. */
export function solutionAt(saltG: number, waterG: number, tC: number): "undissolved" | "clear" | "crystals" {
  const sat = saturationTemperature(saltG, waterG);
  if (sat === Infinity) return "undissolved";
  if (tC >= sat) return "clear";
  return tC <= sat - SUPERCOOL_C ? "crystals" : "clear";
}

/* ----------------------------- recrystallisation ----------------------------- */

export interface Impure { totalG: number; kno3Frac: number }
export const NACL_SOL_G_PER_100 = 36; // roughly constant between 0 and 100 C
export const WASH_LOSS_G = 0.3;

export interface RecrystResult {
  kno3G: number;
  naclG: number;
  undissolvedHotG: number;
  crystalsG: number; // total mass of crystals collected
  purity: number; // fraction KNO3 in the crystals
  yieldPercent: number; // of the KNO3 originally present
}

export function recrystallise(sample: Impure, waterG: number, finalTempC: number): RecrystResult {
  if (!(waterG > 0)) throw new LabError("Add some water first.");
  const kno3 = sample.totalG * sample.kno3Frac;
  const nacl = sample.totalG - kno3;
  const dissolvedHot = Math.min(kno3, (kynoSol(100) * waterG) / 100);
  const undissolved = kno3 - dissolvedHot;
  const keepInSolution = (kynoSol(finalTempC) * waterG) / 100;
  const kno3Crystals = Math.max(0, dissolvedHot - keepInSolution - WASH_LOSS_G);
  const naclCo = Math.max(0, nacl - (NACL_SOL_G_PER_100 * waterG) / 100);
  const crystals = kno3Crystals + naclCo;
  return {
    kno3G: kno3, naclG: nacl, undissolvedHotG: undissolved, crystalsG: crystals,
    purity: crystals > 0 ? kno3Crystals / crystals : 0,
    yieldPercent: (kno3Crystals / kno3) * 100,
  };
}
const kynoSol = kno3Solubility;
