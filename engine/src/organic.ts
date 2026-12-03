/**
 * Organic functional-group tests, esterification, redox titration with
 * KMnO4, and separation of a sand and salt mixture.
 *
 * Simplifications: the esterification equilibrium constant is 4 (typical
 * textbook value) and rate depends only on the presence of acid catalyst; the
 * permanganate end-point model ignores the (tiny) excess needed to show colour.
 */
import { LabError } from "./substances";

/* ---------------------------- organic tests ---------------------------- */

export type OrganicId = "ethanol" | "ethanoic" | "hexene" | "hexane" | "glucose" | "propanone";
export type OrganicTest = "bromine water" | "acidified dichromate (warm)" | "sodium hydrogencarbonate" | "Benedict's (heat)" | "universal indicator" | "ignite" | "add to water";
export const ORGANIC_TESTS: OrganicTest[] = ["bromine water", "acidified dichromate (warm)", "sodium hydrogencarbonate", "Benedict's (heat)", "universal indicator", "ignite", "add to water"];

export interface Organic { id: OrganicId; name: string; formula: string; results: Record<OrganicTest, string> }
export const ORGANICS: Organic[] = [
  { id: "ethanol", name: "ethanol", formula: "C₂H₅OH", results: {
    "bromine water": "The orange colour stays.", "acidified dichromate (warm)": "Orange turns green (the alcohol is oxidised).", "sodium hydrogencarbonate": "No change.",
    "Benedict's (heat)": "Stays blue.", "universal indicator": "Green: neutral.", ignite: "Burns with a pale blue, almost invisible flame.", "add to water": "Mixes completely." } },
  { id: "ethanoic", name: "ethanoic acid", formula: "CH₃COOH", results: {
    "bromine water": "The orange colour stays.", "acidified dichromate (warm)": "No change: stays orange.", "sodium hydrogencarbonate": "Effervescence; the gas turns limewater milky (carbon dioxide).",
    "Benedict's (heat)": "Stays blue.", "universal indicator": "Orange: acidic (pH about 3).", ignite: "Does not catch fire easily.", "add to water": "Mixes completely. Smell of vinegar." } },
  { id: "hexene", name: "hexene", formula: "C₆H₁₂", results: {
    "bromine water": "Orange bromine water is decolourised quickly (an alkene).", "acidified dichromate (warm)": "No change: stays orange.", "sodium hydrogencarbonate": "No change.",
    "Benedict's (heat)": "Stays blue.", "universal indicator": "Green: neutral.", ignite: "Burns with a yellow, very smoky flame.", "add to water": "Does not mix: forms a separate layer on top." } },
  { id: "hexane", name: "hexane", formula: "C₆H₁₄", results: {
    "bromine water": "The orange colour stays (no reaction in the dark).", "acidified dichromate (warm)": "No change: stays orange.", "sodium hydrogencarbonate": "No change.",
    "Benedict's (heat)": "Stays blue.", "universal indicator": "Green: neutral.", ignite: "Burns with a yellow, slightly smoky flame.", "add to water": "Does not mix: forms a separate layer on top." } },
  { id: "glucose", name: "glucose solution", formula: "C₆H₁₂O₆", results: {
    "bromine water": "The orange colour stays.", "acidified dichromate (warm)": "Slowly turns green on warming (a reducing sugar).", "sodium hydrogencarbonate": "No change.",
    "Benedict's (heat)": "Blue turns to a brick-red precipitate on heating (a reducing sugar).", "universal indicator": "Green: neutral.", ignite: "The solution does not burn.", "add to water": "Already a solution in water." } },
  { id: "propanone", name: "propanone", formula: "CH₃COCH₃", results: {
    "bromine water": "The orange colour stays.", "acidified dichromate (warm)": "No change: stays orange.", "sodium hydrogencarbonate": "No change.",
    "Benedict's (heat)": "Stays blue.", "universal indicator": "Green: neutral.", ignite: "Burns with a yellow, non-smoky flame.", "add to water": "Mixes completely. Sweet smell of nail-varnish remover." } },
];
export const organic = (id: OrganicId): Organic => { const o = ORGANICS.find((x) => x.id === id); if (!o) throw new LabError(`Unknown compound "${id}".`); return o; };
export const organicTest = (id: OrganicId, t: OrganicTest): string => organic(id).results[t];

/* ------------------------------ esterification ------------------------------ */

export const K_ESTER = 4;
const D = { ethanol: 0.789, acid: 1.049, ester: 0.902 };
const M = { ethanol: 46.07, acid: 60.05, ester: 88.11 };

export interface EsterResult { esterMol: number; esterCm3: number; yieldPercent: number; equilibriumPercent: number; smell: string; limiting: "ethanol" | "ethanoic acid" }

export function esterify(ethanolCm3: number, acidCm3: number, catalyst: boolean, minutes: number): EsterResult {
  if (!(ethanolCm3 > 0) || !(acidCm3 > 0)) throw new LabError("Add some ethanol and some ethanoic acid.");
  if (!(minutes >= 0)) throw new LabError("Time cannot be negative.");
  const a = (ethanolCm3 * D.ethanol) / M.ethanol, b = (acidCm3 * D.acid) / M.acid;
  const k = K_ESTER;
  const x = (k * (a + b) - Math.sqrt(k * k * (a + b) ** 2 - 4 * (k - 1) * k * a * b)) / (2 * (k - 1));
  const tau = catalyst ? 25 : 5000;
  const f = 1 - Math.exp(-minutes / tau);
  const n = x * f;
  const lim = Math.min(a, b);
  return {
    esterMol: n, esterCm3: (n * M.ester) / D.ester, yieldPercent: (n / lim) * 100, equilibriumPercent: (x / lim) * 100,
    smell: n > 2e-4 ? "A sweet, fruity smell (like pear drops / nail-varnish remover) once the acid is washed out with sodium carbonate." : "Mostly the sharp smell of vinegar: very little ester has formed.",
    limiting: a <= b ? "ethanol" : "ethanoic acid",
  };
}

/* ------------------------------ redox titration ------------------------------ */

export type RedoxSystem = "Fe" | "oxalate";
export const MNO4_CONC = 0.02;
export const redoxEquivalenceCm3 = (sys: RedoxSystem, analyteMol: number): number =>
  ((sys === "Fe" ? analyteMol / 5 : (analyteMol * 2) / 5) / MNO4_CONC) * 1000;

export interface RedoxView { colour: string; endpoint: boolean; overshoot: boolean; warning: string | null }
export function redoxState(sys: RedoxSystem, analyteMol: number, addedCm3: number, acidified: boolean, tempC: number): RedoxView {
  const eq = redoxEquivalenceCm3(sys, analyteMol);
  if (addedCm3 <= 0) return { colour: sys === "Fe" ? "pale green" : "colourless", endpoint: false, overshoot: false, warning: null };
  if (!acidified) return { colour: "brown (MnO₂ precipitate forms)", endpoint: false, overshoot: false, warning: "No acid was added: permanganate is reduced only to brown MnO₂. The titration is not valid. Add dilute sulphuric acid first." };
  const slow = sys === "oxalate" && tempC < 55 && addedCm3 < eq * 0.15;
  if (addedCm3 < eq - 0.04) {
    return { colour: slow ? "purple, fading very slowly" : sys === "Fe" ? "pale yellow-green (purple is decolourised at once)" : "colourless (purple is decolourised at once)", endpoint: false, overshoot: false,
      warning: slow ? "The reaction is very slow when cold at the start. Warm the ethanedioic acid to 60–70 °C." : null };
  }
  if (addedCm3 <= eq + 0.15) return { colour: "pale permanent pink", endpoint: true, overshoot: false, warning: null };
  return { colour: "deep purple", endpoint: false, overshoot: true, warning: "You have gone well past the end-point." };
}

/* -------------------------- sand and salt separation -------------------------- */

export const NACL_G_PER_100G_WATER = 36;
export interface SandSalt { sandG: number; saltG: number }
export function dissolvedSalt(m: SandSalt, waterG: number): number {
  return Math.min(m.saltG, (NACL_G_PER_100G_WATER * waterG) / 100);
}
/** Mass of the dry residue on the filter paper: sand plus any undissolved salt unless washed. */
export function residueMass(m: SandSalt, waterG: number, washedWithWater: boolean): number {
  const undissolved = m.saltG - dissolvedSalt(m, waterG);
  return m.sandG + (washedWithWater ? 0 : undissolved);
}
/** Crystals recovered after evaporating the filtrate until `remainingWaterG` is left and cooling to room temperature. */
export function crystalsRecovered(saltInFiltrateG: number, remainingWaterG: number): { crystalsG: number; spat: boolean } {
  const spat = remainingWaterG < 1;
  const inSolution = (NACL_G_PER_100G_WATER * Math.max(0, remainingWaterG)) / 100;
  const raw = Math.max(0, saltInFiltrateG - inSolution);
  return { crystalsG: spat ? raw * 0.92 : raw, spat };
}
