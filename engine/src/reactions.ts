/**
 * Table-driven chemistry for small practicals: flame tests, solubility rules
 * (double decomposition), halogen displacement, the reactivity series,
 * systematic errors in a titration, and meniscus reading.
 *
 * All outcomes come from the tables below, one row per fact, so each can be
 * checked against a textbook. Simplifications are noted next to each table.
 */
import { LabError } from "./substances";

/* ------------------------------ flame tests ------------------------------ */

export type FlameIon = "Na" | "K" | "Li" | "Ca" | "Ba" | "Cu" | "Mg" | "Fe3";
export const FLAME_COLOUR: Record<FlameIon, string | null> = {
  Na: "golden yellow", K: "lilac", Li: "crimson red", Ca: "brick red", Ba: "apple green", Cu: "blue-green", Mg: null, Fe3: null,
};
export const FLAME_ION_NAME: Record<FlameIon, string> = {
  Na: "Na⁺", K: "K⁺", Li: "Li⁺", Ca: "Ca²⁺", Ba: "Ba²⁺", Cu: "Cu²⁺", Mg: "Mg²⁺", Fe3: "Fe³⁺",
};

export interface Loop { contaminant: FlameIon | null }
export const cleanLoop = (): Loop => ({ contaminant: null });

/**
 * Hold a loop wet with `ion`'s solution in the flame. If the loop was last used for a
 * different ion and not cleaned, the earlier colour is seen as well.
 */
export function flameTest(loop: Loop, ion: FlameIon): { loop: Loop; observation: string } {
  const own = FLAME_COLOUR[ion];
  const old = loop.contaminant && loop.contaminant !== ion ? FLAME_COLOUR[loop.contaminant] : null;
  let observation: string;
  if (old && own) observation = `A mixture of ${old} (from the dirty loop) and ${own}.`;
  else if (old) observation = `${old[0]!.toUpperCase()}${old.slice(1)}, from the previous sample still on the loop. The new sample gives no flame colour of its own.`;
  else observation = own ? `The flame turns ${own}.` : "No characteristic flame colour.";
  return { loop: { contaminant: ion }, observation };
}

/** Dip in concentrated HCl and burn until no colour remains. */
export const cleanLoopAction = (): { loop: Loop; observation: string } => ({ loop: cleanLoop(), observation: "The loop is clean: the flame stays blue." });

/* ----------------------------- solubility rules ----------------------------- */

export type SolCation = "Na" | "K" | "Ag" | "Pb" | "Ba" | "Ca" | "Cu" | "Fe3" | "Fe2" | "Zn" | "Mg" | "Al";
export type SolAnion = "Cl" | "SO4" | "I" | "CO3" | "OH" | "NO3";

export interface Salt { id: string; formula: string; name: string; cation: SolCation; anion: SolAnion }
/** Solutions that can be taken from the shelf. */
export const SALT_SOLUTIONS: Salt[] = [
  { id: "AgNO3", formula: "AgNO₃", name: "silver nitrate", cation: "Ag", anion: "NO3" },
  { id: "PbNO3", formula: "Pb(NO₃)₂", name: "lead(II) nitrate", cation: "Pb", anion: "NO3" },
  { id: "BaCl2", formula: "BaCl₂", name: "barium chloride", cation: "Ba", anion: "Cl" },
  { id: "CaCl2", formula: "CaCl₂", name: "calcium chloride", cation: "Ca", anion: "Cl" },
  { id: "CuSO4", formula: "CuSO₄", name: "copper(II) sulphate", cation: "Cu", anion: "SO4" },
  { id: "FeCl3", formula: "FeCl₃", name: "iron(III) chloride", cation: "Fe3", anion: "Cl" },
  { id: "FeSO4", formula: "FeSO₄", name: "iron(II) sulphate", cation: "Fe2", anion: "SO4" },
  { id: "ZnSO4", formula: "ZnSO₄", name: "zinc sulphate", cation: "Zn", anion: "SO4" },
  { id: "MgSO4", formula: "MgSO₄", name: "magnesium sulphate", cation: "Mg", anion: "SO4" },
  { id: "Al2SO4", formula: "Al₂(SO₄)₃", name: "aluminium sulphate", cation: "Al", anion: "SO4" },
  { id: "NaCl", formula: "NaCl", name: "sodium chloride", cation: "Na", anion: "Cl" },
  { id: "NaI", formula: "NaI", name: "sodium iodide", cation: "Na", anion: "I" },
  { id: "KI", formula: "KI", name: "potassium iodide", cation: "K", anion: "I" },
  { id: "Na2SO4", formula: "Na₂SO₄", name: "sodium sulphate", cation: "Na", anion: "SO4" },
  { id: "Na2CO3", formula: "Na₂CO₃", name: "sodium carbonate", cation: "Na", anion: "CO3" },
  { id: "NaOH", formula: "NaOH", name: "sodium hydroxide", cation: "Na", anion: "OH" },
];
export const salt = (id: string): Salt => {
  const s = SALT_SOLUTIONS.find((x) => x.id === id);
  if (!s) throw new LabError(`Unknown solution "${id}".`);
  return s;
};

/** Insoluble pairs and the precipitate colour. Everything else is soluble (nitrates, Na⁺, K⁺ salts always are). */
const INSOLUBLE: Partial<Record<SolCation, Partial<Record<SolAnion, { colour: string; formula: string }>>>> = {
  Ag: { Cl: { colour: "white", formula: "AgCl" }, I: { colour: "yellow", formula: "AgI" }, CO3: { colour: "pale yellow", formula: "Ag₂CO₃" }, OH: { colour: "brown", formula: "Ag₂O" } },
  Pb: { Cl: { colour: "white", formula: "PbCl₂" }, SO4: { colour: "white", formula: "PbSO₄" }, I: { colour: "yellow", formula: "PbI₂" }, CO3: { colour: "white", formula: "PbCO₃" }, OH: { colour: "white", formula: "Pb(OH)₂" } },
  Ba: { SO4: { colour: "white", formula: "BaSO₄" }, CO3: { colour: "white", formula: "BaCO₃" } },
  Ca: { CO3: { colour: "white", formula: "CaCO₃" } },
  Cu: { CO3: { colour: "green-blue", formula: "CuCO₃" }, OH: { colour: "pale blue", formula: "Cu(OH)₂" } },
  Fe3: { CO3: { colour: "reddish-brown", formula: "Fe(OH)₃" }, OH: { colour: "reddish-brown", formula: "Fe(OH)₃" } },
  Fe2: { CO3: { colour: "green-white", formula: "FeCO₃" }, OH: { colour: "green", formula: "Fe(OH)₂" } },
  Zn: { CO3: { colour: "white", formula: "ZnCO₃" }, OH: { colour: "white", formula: "Zn(OH)₂" } },
  Mg: { CO3: { colour: "white", formula: "MgCO₃" }, OH: { colour: "white", formula: "Mg(OH)₂" } },
  Al: { OH: { colour: "white", formula: "Al(OH)₃" } },
};

export const pairPrecipitate = (c: SolCation, a: SolAnion) => INSOLUBLE[c]?.[a] ?? null;

export interface MixResult { precipitates: { colour: string; formula: string }[]; text: string }

/** Double decomposition: swap partners and see which new pair is insoluble. */
export function mixSolutions(aId: string, bId: string): MixResult {
  const a = salt(aId), b = salt(bId);
  if (a.id === b.id) throw new LabError("Mix two different solutions.");
  const found: { colour: string; formula: string }[] = [];
  for (const p of [pairPrecipitate(a.cation, b.anion), pairPrecipitate(b.cation, a.anion)]) {
    if (p && !found.some((f) => f.formula === p.formula)) found.push(p);
  }
  const text = found.length === 0
    ? "No visible change: no precipitate forms. All the ions stay in solution."
    : found.map((p) => `A ${p.colour} precipitate of ${p.formula} forms.`).join(" ");
  return { precipitates: found, text };
}

/* ---------------------------- halogen displacement ---------------------------- */

export type Halogen = "Cl" | "Br" | "I";
export const HALOGEN_ORDER: Halogen[] = ["Cl", "Br", "I"]; // most reactive first
export const HALOGEN_WATER_COLOUR: Record<Halogen, string> = { Cl: "pale green", Br: "orange", I: "brown" };

export function halogenTest(halogen: Halogen, halide: Halogen): { displaced: boolean; observation: string; equation: string | null } {
  if (HALOGEN_ORDER.indexOf(halogen) < HALOGEN_ORDER.indexOf(halide)) {
    const colour = halide === "Br" ? "orange" : "brown";
    const x2 = halide === "Br" ? "Br₂" : "I₂";
    const h2 = halogen === "Cl" ? "Cl₂" : "Br₂";
    return {
      displaced: true,
      observation: `The ${HALOGEN_WATER_COLOUR[halogen]} halogen water changes to ${colour}: ${x2} has been displaced.`,
      equation: `${h2} + 2K${halide === "Br" ? "Br" : "I"} → 2K${halogen === "Cl" ? "Cl" : "Br"} + ${x2}`,
    };
  }
  return { displaced: false, observation: `No reaction. The solution stays ${HALOGEN_WATER_COLOUR[halogen]}.`, equation: null };
}

/* ----------------------------- reactivity series ----------------------------- */

export type Metal = "Na" | "Ca" | "Mg" | "Zn" | "Fe" | "Cu";
export const REACTIVITY: Metal[] = ["Na", "Ca", "Mg", "Zn", "Fe", "Cu"]; // most reactive first
export const METAL_NAME: Record<Metal, string> = { Na: "sodium", Ca: "calcium", Mg: "magnesium", Zn: "zinc", Fe: "iron", Cu: "copper" };

export function metalWithColdWater(m: Metal): string {
  switch (m) {
    case "Na": return "Vigorous reaction: it melts into a ball, darts about and fizzes. Hydrogen is given off; the solution turns universal indicator purple.";
    case "Ca": return "Steady fizzing; the metal sinks and the water turns cloudy white (calcium hydroxide).";
    case "Mg": return "Only a few tiny bubbles on the surface, very slowly.";
    default: return "No visible reaction.";
  }
}
export function metalWithAcid(m: Metal): string {
  switch (m) {
    case "Na": return "Dangerously violent. Not carried out in the school laboratory.";
    case "Ca": return "Very vigorous fizzing; the metal dissolves quickly.";
    case "Mg": return "Rapid fizzing; the tube gets warm and the magnesium dissolves.";
    case "Zn": return "Steady stream of bubbles.";
    case "Fe": return "A few bubbles, slowly; the solution turns pale green.";
    case "Cu": return "No reaction.";
  }
}
export const SALT_CATIONS: Metal[] = ["Mg", "Zn", "Fe", "Cu"];
export function displacement(metal: Metal, saltCation: Metal): { displaced: boolean; observation: string } {
  if (metal === saltCation) throw new LabError("Use a different metal and salt.");
  const higher = REACTIVITY.indexOf(metal) < REACTIVITY.indexOf(saltCation);
  if (!higher) return { displaced: false, observation: "No change." };
  const dep: Record<Metal, string> = {
    Na: "", Ca: "", Mg: "a grey deposit", Zn: "a grey deposit of zinc", Fe: "a brown-grey deposit of iron", Cu: "a reddish-brown deposit of copper",
  };
  const fade = saltCation === "Cu" ? "The blue colour fades" : saltCation === "Fe" ? "The pale green colour fades" : "The solution stays colourless";
  return { displaced: true, observation: `${fade} and ${dep[saltCation]} forms on the ${METAL_NAME[metal]}.` };
}

/* -------------------------- systematic titration errors -------------------------- */

export interface ErrorScenario { id: string; text: string; titreChangeCm3: number; why: string }
const TITRE = 25.0;
export const ERROR_SCENARIOS: ErrorScenario[] = [
  { id: "burette-water", text: "The burette was rinsed with distilled water, not NaOH solution, before filling.", titreChangeCm3: TITRE * 0.02,
    why: "Water left on the wall dilutes the NaOH, so more volume is needed to supply the same moles of base." },
  { id: "pipette-water", text: "The pipette was rinsed with distilled water, not the acid, before measuring the acid.", titreChangeCm3: -TITRE * 0.02,
    why: "Water in the pipette dilutes the acid, so fewer moles of acid are delivered and less NaOH is needed." },
  { id: "wet-flask", text: "The conical flask was wet with distilled water when the acid was added.", titreChangeCm3: 0,
    why: "Water in the flask does not change the number of moles of acid, so the titre is unchanged." },
  { id: "bubble", text: "An air bubble in the burette tip was expelled during the titration.", titreChangeCm3: 0.15,
    why: "The volume of the bubble was counted as titrant delivered although none entered the flask, so the titre is too high." },
  { id: "overshoot", text: "Two drops of NaOH were added after the endpoint.", titreChangeCm3: 0.10,
    why: "Each drop is about 0.05 cm³, so the final reading is 0.10 cm³ too high." },
  { id: "indicator", text: "Ten drops of methyl orange were used instead of two.", titreChangeCm3: 0.05,
    why: "The indicator is itself a weak acid and reacts with a very little NaOH. The effect is below the precision of a burette reading." },
];
export const errorDirection = (e: ErrorScenario): "too high" | "too low" | "no significant effect" =>
  Math.abs(e.titreChangeCm3) < 0.08 ? "no significant effect" : e.titreChangeCm3 > 0 ? "too high" : "too low";

/** Concentration of the acid calculated with the erroneous titre (0.100 mol dm-3 NaOH vs 25.0 cm3 acid, true titre 25.0). */
export const concWithError = (e: ErrorScenario): number => (0.1 * (TITRE + e.titreChangeCm3)) / 25;

/* ------------------------------ meniscus reading ------------------------------ */

export interface Instrument { id: string; name: string; capacityCm3: number; divisionCm3: number; readTo: number; tolerance: number }
export const INSTRUMENTS: Instrument[] = [
  { id: "cyl100", name: "100 cm³ measuring cylinder", capacityCm3: 100, divisionCm3: 1, readTo: 0.5, tolerance: 0.5 },
  { id: "cyl25", name: "25 cm³ measuring cylinder", capacityCm3: 25, divisionCm3: 0.5, readTo: 0.25, tolerance: 0.25 },
  { id: "burette", name: "50 cm³ burette", capacityCm3: 50, divisionCm3: 0.1, readTo: 0.05, tolerance: 0.05 },
];
export type Eye = "above" | "level" | "below";
/** Apparent shift of the meniscus against the scale (in divisions) from parallax. */
export const parallaxDivisions = (eye: Eye): number => (eye === "above" ? 0.8 : eye === "below" ? -0.8 : 0);
export const apparentVolume = (trueCm3: number, i: Instrument, eye: Eye): number => trueCm3 + parallaxDivisions(eye) * i.divisionCm3;
export const readingOk = (trueCm3: number, reading: number, i: Instrument): boolean => Math.abs(reading - trueCm3) <= i.tolerance + 1e-9;
