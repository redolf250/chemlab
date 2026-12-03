/**
 * Gas preparation, collection and identification.
 *
 * Whether a gas is collected depends on its density relative to air and on its
 * solubility in water, and whether a preparation works depends on the
 * reagents and conditions, as in the school laboratory. Each recipe and each
 * test result is one table row.
 *
 * Simplification: collection efficiencies (0 to 1) are qualitative stand-ins for
 * "good", "poor" and "none"; the yield of gas is a fixed 100 cm3 for a working recipe.
 */
import { LabError } from "./substances";

export type GasId = "H2" | "O2" | "CO2" | "NH3" | "Cl2";
export type Collection = "over water" | "downward delivery" | "upward delivery";
export const COLLECTIONS: Collection[] = ["over water", "downward delivery", "upward delivery"];
export type GasTest = "lit splint" | "glowing splint" | "limewater" | "damp red litmus" | "damp blue litmus";
export const GAS_TESTS: GasTest[] = ["lit splint", "glowing splint", "limewater", "damp red litmus", "damp blue litmus"];

export interface Gas {
  id: GasId;
  name: string;
  formula: string;
  denser: boolean; // denser than air
  solubility: "insoluble" | "slightly soluble" | "very soluble";
  hazard: string;
  tests: Record<GasTest, { positive: boolean; text: string }>;
}

const no = (t = "No change.") => ({ positive: false, text: t });
export const GASES: Gas[] = [
  { id: "H2", name: "hydrogen", formula: "H₂", denser: false, solubility: "insoluble", hazard: "Highly flammable; explosive with air.", tests: {
    "lit splint": { positive: true, text: "The gas burns with a squeaky pop." }, "glowing splint": no("The glowing splint is not relit."),
    limewater: no(), "damp red litmus": no(), "damp blue litmus": no() } },
  { id: "O2", name: "oxygen", formula: "O₂", denser: true, solubility: "insoluble", hazard: "Oxidising; makes fires burn fiercely.", tests: {
    "lit splint": no("The splint burns more brightly."), "glowing splint": { positive: true, text: "The glowing splint relights." },
    limewater: no(), "damp red litmus": no(), "damp blue litmus": no() } },
  { id: "CO2", name: "carbon dioxide", formula: "CO₂", denser: true, solubility: "slightly soluble", hazard: "Asphyxiant in high concentration.", tests: {
    "lit splint": no("The flame is put out."), "glowing splint": no("The glowing splint goes out."),
    limewater: { positive: true, text: "Limewater turns milky (cloudy white)." }, "damp red litmus": no(), "damp blue litmus": no("The litmus turns slightly red (weakly acidic).") } },
  { id: "NH3", name: "ammonia", formula: "NH₃", denser: false, solubility: "very soluble", hazard: "Toxic, pungent. Use a fume cupboard.", tests: {
    "lit splint": no("The flame is put out."), "glowing splint": no("The glowing splint goes out."),
    limewater: no(), "damp red litmus": { positive: true, text: "Damp red litmus turns blue (pungent smell)." }, "damp blue litmus": no() } },
  { id: "Cl2", name: "chlorine", formula: "Cl₂", denser: true, solubility: "slightly soluble", hazard: "Toxic. Demonstration in a fume cupboard only.", tests: {
    "lit splint": no("The flame is put out."), "glowing splint": no("The glowing splint goes out."),
    limewater: no(), "damp red litmus": no("The litmus is bleached white."), "damp blue litmus": { positive: true, text: "Damp blue litmus turns red, then is bleached white. The gas is greenish-yellow." } } },
];
export const gas = (id: GasId): Gas => { const g = GASES.find((x) => x.id === id); if (!g) throw new LabError(`Unknown gas "${id}".`); return g; };

export function gasTest(id: GasId, test: GasTest): { positive: boolean; text: string } {
  return gas(id).tests[test];
}

export interface Recipe { id: string; label: string; gas: GasId | null; needsHeat: boolean; equation: string; note: string }
export const RECIPES: Recipe[] = [
  { id: "zn-hcl", label: "Zinc granules + dilute HCl", gas: "H2", needsHeat: false, equation: "Zn + 2HCl → ZnCl₂ + H₂", note: "Steady bubbling." },
  { id: "cu-hcl", label: "Copper turnings + dilute HCl", gas: null, needsHeat: false, equation: "", note: "No reaction: copper is below hydrogen in the reactivity series." },
  { id: "h2o2-mno2", label: "Hydrogen peroxide + manganese(IV) oxide", gas: "O2", needsHeat: false, equation: "2H₂O₂ → 2H₂O + O₂ (MnO₂ catalyst)", note: "Rapid bubbling; MnO₂ is not used up." },
  { id: "h2o2", label: "Hydrogen peroxide alone", gas: null, needsHeat: false, equation: "", note: "Hardly any bubbles without a catalyst." },
  { id: "caco3-hcl", label: "Marble chips + dilute HCl", gas: "CO2", needsHeat: false, equation: "CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂", note: "Effervescence." },
  { id: "caco3-h2so4", label: "Marble chips + dilute H₂SO₄", gas: null, needsHeat: false, equation: "", note: "Fizzes briefly, then stops: insoluble CaSO₄ coats the marble." },
  { id: "nh4cl-caoh", label: "Ammonium chloride + calcium hydroxide, heated", gas: "NH3", needsHeat: true, equation: "2NH₄Cl + Ca(OH)₂ → CaCl₂ + 2H₂O + 2NH₃", note: "Pungent gas given off on heating." },
  { id: "mno2-hcl", label: "Manganese(IV) oxide + concentrated HCl, heated", gas: "Cl2", needsHeat: true, equation: "MnO₂ + 4HCl → MnCl₂ + 2H₂O + Cl₂", note: "Greenish-yellow gas. Fume cupboard only." },
];
export const recipe = (id: string): Recipe => { const r = RECIPES.find((x) => x.id === id); if (!r) throw new LabError(`Unknown recipe "${id}".`); return r; };

/** Fraction of the gas that ends up in the jar for each collection method. */
export function collectionEfficiency(g: Gas, method: Collection): { eff: number; note: string } {
  if (method === "over water") {
    if (g.solubility === "insoluble") return { eff: 1, note: "The gas bubbles through and displaces the water in the jar." };
    if (g.solubility === "slightly soluble") return { eff: 0.35, note: `${g.name} dissolves in water, so little is collected.` };
    return { eff: 0, note: `${g.name} is very soluble: it dissolves in the water and nothing is collected.` };
  }
  if (method === "downward delivery") {
    return g.denser ? { eff: 0.95, note: "The denser gas sinks and pushes the air up out of the jar." }
      : { eff: 0.05, note: `${g.name} is lighter than air and rises out of the open jar.` };
  }
  return !g.denser ? { eff: 0.95, note: "The lighter gas rises and pushes the air down out of the inverted jar." }
    : { eff: 0.05, note: `${g.name} is denser than air and falls out of the inverted jar.` };
}

export interface Prepared { gas: GasId | null; produced: boolean; collectedCm3: number; notes: string[] }
export const YIELD_CM3 = 100;

export function prepareGas(recipeId: string, heated: boolean, method: Collection): Prepared {
  const r = recipe(recipeId);
  const notes = [r.note];
  if (!r.gas) return { gas: null, produced: false, collectedCm3: 0, notes };
  if (r.needsHeat && !heated) { notes.push("Nothing happens until the mixture is heated."); return { gas: null, produced: false, collectedCm3: 0, notes }; }
  if (!r.needsHeat && heated) notes.push("Heating is not needed for this reaction.");
  const g = gas(r.gas);
  const c = collectionEfficiency(g, method);
  notes.push(c.note);
  return { gas: g.id, produced: true, collectedCm3: Math.round(YIELD_CM3 * c.eff), notes };
}

/** Is the jar mostly the right gas? Poorly collected gas is mixed with air. */
export const jarIsPure = (p: Prepared): boolean => p.produced && p.collectedCm3 >= 80;
