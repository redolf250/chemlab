/**
 * Qualitative analysis: cation tests with NaOH(aq) / NH3(aq) and anion tests.
 *
 * Outcomes are computed from the amount of reagent actually added relative to
 * the amount of cation in the tube (hydroxide equivalents per mole), so "a few
 * drops" and "in excess" give different, correct observations.
 *
 * Deliberate simplifications (documented):
 *  - NH3(aq) is treated as supplying OH- equivalents 1:1 (it is a weak base, so
 *    real tubes need somewhat more); thresholds are chosen to match school practice.
 *  - Anion tests assume the reagent is added in excess, as in the WASSCE practical.
 *  - Only soluble-salt samples are offered, so no sample precipitates by itself.
 */
import { LabError } from "./substances";

export type CationId = "Ca" | "Cu" | "Fe2" | "Fe3" | "Zn" | "Pb" | "Al" | "Mg" | "Na";
export type AnionId = "CO3" | "SO4" | "Cl" | "NO3";
export type CationReagent = "NaOH" | "NH3" | "NaCl";
export const CATION_REAGENTS: CationReagent[] = ["NaOH", "NH3", "NaCl"];

export interface Response {
  /** precipitate colour, or null if nothing precipitates */
  ppt: string | null;
  pptFormula?: string;
  /** hydroxide equivalents per mole of cation needed to finish precipitating */
  needEq?: number;
  /** equivalents per mole at which the precipitate has fully redissolved (omit if insoluble in excess) */
  dissolveEq?: number;
  /** colour of the solution once the precipitate redissolves */
  excessColour?: string;
  note?: string;
}

export interface Cation {
  id: CationId;
  name: string;
  formula: string;
  solutionColour: string; // colour of the aqueous sample
  naoh: Response;
  nh3: Response;
  /** sodium chloride solution (chloride test, separates Pb²⁺) */
  nacl: Response;
}

const RAW: Omit<Cation, "nacl">[] = [
  { id: "Ca", name: "calcium", formula: "Ca²⁺", solutionColour: "colourless",
    naoh: { ppt: "white", pptFormula: "Ca(OH)₂", needEq: 2 }, nh3: { ppt: null } },
  { id: "Mg", name: "magnesium", formula: "Mg²⁺", solutionColour: "colourless",
    naoh: { ppt: "white", pptFormula: "Mg(OH)₂", needEq: 2 }, nh3: { ppt: "white", pptFormula: "Mg(OH)₂", needEq: 2 } },
  { id: "Cu", name: "copper(II)", formula: "Cu²⁺", solutionColour: "blue",
    naoh: { ppt: "pale blue", pptFormula: "Cu(OH)₂", needEq: 2 },
    nh3: { ppt: "pale blue", pptFormula: "Cu(OH)₂", needEq: 2, dissolveEq: 8, excessColour: "deep blue" } },
  { id: "Fe2", name: "iron(II)", formula: "Fe²⁺", solutionColour: "pale green",
    naoh: { ppt: "green", pptFormula: "Fe(OH)₂", needEq: 2, note: "The precipitate turns brown on standing in air." },
    nh3: { ppt: "green", pptFormula: "Fe(OH)₂", needEq: 2, note: "The precipitate turns brown on standing in air." } },
  { id: "Fe3", name: "iron(III)", formula: "Fe³⁺", solutionColour: "yellow-brown",
    naoh: { ppt: "reddish-brown", pptFormula: "Fe(OH)₃", needEq: 3 }, nh3: { ppt: "reddish-brown", pptFormula: "Fe(OH)₃", needEq: 3 } },
  { id: "Zn", name: "zinc", formula: "Zn²⁺", solutionColour: "colourless",
    naoh: { ppt: "white", pptFormula: "Zn(OH)₂", needEq: 2, dissolveEq: 4, excessColour: "colourless" },
    nh3: { ppt: "white", pptFormula: "Zn(OH)₂", needEq: 2, dissolveEq: 8, excessColour: "colourless" } },
  { id: "Pb", name: "lead(II)", formula: "Pb²⁺", solutionColour: "colourless",
    naoh: { ppt: "white", pptFormula: "Pb(OH)₂", needEq: 2, dissolveEq: 4, excessColour: "colourless" },
    nh3: { ppt: "white", pptFormula: "Pb(OH)₂", needEq: 2 } },
  { id: "Al", name: "aluminium", formula: "Al³⁺", solutionColour: "colourless",
    naoh: { ppt: "white", pptFormula: "Al(OH)₃", needEq: 3, dissolveEq: 4, excessColour: "colourless" },
    nh3: { ppt: "white", pptFormula: "Al(OH)₃", needEq: 3 } },
  { id: "Na", name: "sodium", formula: "Na⁺", solutionColour: "colourless",
    naoh: { ppt: null }, nh3: { ppt: null } },
];

export const CATIONS: Cation[] = RAW.map((c) => ({
  ...c,
  nacl: c.id === "Pb" ? { ppt: "white", pptFormula: "PbCl₂", needEq: 2 } : { ppt: null },
}));

const response = (c: Cation, reagent: CationReagent): Response => (reagent === "NaOH" ? c.naoh : reagent === "NH3" ? c.nh3 : c.nacl);
const REAGENT_NAME: Record<CationReagent, string> = { NaOH: "sodium hydroxide", NH3: "aqueous ammonia", NaCl: "sodium chloride solution" };

export const cation = (id: CationId): Cation => {
  const c = CATIONS.find((x) => x.id === id);
  if (!c) throw new LabError(`Unknown cation "${id}".`);
  return c;
};

export type TubeState = "no-change" | "ppt-forming" | "ppt" | "ppt-insoluble" | "ppt-partly-dissolved" | "dissolved";

export interface CationObservation {
  state: TubeState;
  ppt: string | null;
  /** colour of the precipitate that formed at some stage (kept after it redissolves) */
  pptSeen: string | null;
  solutionColour: string;
  text: string;
  /** structured result used for grading/inference */
  dissolvedInExcess: boolean;
}

/**
 * Observation after adding `reagentMoles` of NaOH or NH3 to a tube holding `cationMoles`.
 * If the cation moles are 0 nothing is happening.
 */
export function cationTest(id: CationId, reagent: CationReagent, cationMoles: number, reagentMoles: number): CationObservation {
  const c = cation(id);
  const r = response(c, reagent);
  const reagentName = REAGENT_NAME[reagent];
  const base = { solutionColour: c.solutionColour, dissolvedInExcess: false };
  if (reagentMoles <= 0 || cationMoles <= 0) {
    return { ...base, state: "no-change", ppt: null, pptSeen: null, text: `No reagent added yet. The solution is ${c.solutionColour}.` };
  }
  if (!r.ppt || !r.needEq) {
    return { ...base, state: "no-change", ppt: null, pptSeen: null, text: `No visible change. No precipitate with ${reagentName}, even in excess.` };
  }
  const eq = reagentMoles / cationMoles;
  const note = r.note ? ` ${r.note}` : "";
  if (eq < 0.1 * r.needEq) {
    return { ...base, state: "no-change", ppt: null, pptSeen: null, text: `No visible change yet. The solution is still ${c.solutionColour}.` };
  }
  if (eq < r.needEq) {
    return { ...base, state: "ppt-forming", ppt: r.ppt, pptSeen: r.ppt, text: `A ${r.ppt} precipitate begins to form.${note}` };
  }
  if (!r.dissolveEq) {
    if (eq < 1.5 * r.needEq) return { ...base, state: "ppt", ppt: r.ppt, pptSeen: r.ppt, text: `A ${r.ppt} precipitate.${note}` };
    return { ...base, state: "ppt-insoluble", ppt: r.ppt, pptSeen: r.ppt, text: `A ${r.ppt} precipitate, insoluble in excess ${reagentName}.${note}` };
  }
  if (eq < (r.needEq + r.dissolveEq) / 2) {
    return { ...base, state: "ppt", ppt: r.ppt, pptSeen: r.ppt, text: `A ${r.ppt} precipitate.${note}` };
  }
  if (eq < r.dissolveEq) {
    return { ...base, state: "ppt-partly-dissolved", ppt: r.ppt, pptSeen: r.ppt, text: `The ${r.ppt} precipitate is dissolving.` };
  }
  return {
    state: "dissolved", ppt: null, pptSeen: r.ppt, solutionColour: r.excessColour ?? "colourless", dissolvedInExcess: true,
    text: `The precipitate dissolves in excess ${reagentName} giving a ${r.excessColour ?? "colourless"} solution.`,
  };
}

/* ------------------------------- anions ------------------------------- */

export type AnionTest = "dilute HCl" | "acidified BaCl2" | "acidified AgNO3" | "NaOH + Al foil (warm)";
export const ANION_TESTS: AnionTest[] = ["dilute HCl", "acidified BaCl2", "acidified AgNO3", "NaOH + Al foil (warm)"];

export interface Anion {
  id: AnionId;
  name: string;
  formula: string;
  results: Record<AnionTest, { positive: boolean; text: string }>;
}

const neg = (t: string) => ({ positive: false, text: t });
export const ANIONS: Anion[] = [
  { id: "CO3", name: "carbonate", formula: "CO₃²⁻", results: {
    "dilute HCl": { positive: true, text: "Colourless gas evolved with effervescence. The gas turns limewater milky (carbon dioxide)." },
    "acidified BaCl2": neg("No visible change."),
    "acidified AgNO3": neg("No visible change."),
    "NaOH + Al foil (warm)": neg("No gas that turns damp red litmus blue."),
  } },
  { id: "SO4", name: "sulphate", formula: "SO₄²⁻", results: {
    "dilute HCl": neg("No visible change."),
    "acidified BaCl2": { positive: true, text: "A white precipitate, insoluble in the dilute acid." },
    "acidified AgNO3": neg("No precipitate."),
    "NaOH + Al foil (warm)": neg("No gas that turns damp red litmus blue."),
  } },
  { id: "Cl", name: "chloride", formula: "Cl⁻", results: {
    "dilute HCl": neg("No visible change."),
    "acidified BaCl2": neg("No precipitate."),
    "acidified AgNO3": { positive: true, text: "A white precipitate that dissolves in dilute aqueous ammonia (silver chloride)." },
    "NaOH + Al foil (warm)": neg("No gas that turns damp red litmus blue."),
  } },
  { id: "NO3", name: "nitrate", formula: "NO₃⁻", results: {
    "dilute HCl": neg("No visible change."),
    "acidified BaCl2": neg("No precipitate."),
    "acidified AgNO3": neg("No precipitate."),
    "NaOH + Al foil (warm)": { positive: true, text: "A colourless gas with a pungent smell turns damp red litmus paper blue (ammonia)." },
  } },
];

export const anion = (id: AnionId): Anion => {
  const a = ANIONS.find((x) => x.id === id);
  if (!a) throw new LabError(`Unknown anion "${id}".`);
  return a;
};

export function anionTest(id: AnionId, test: AnionTest): { positive: boolean; text: string } {
  return anion(id).results[test];
}

/* ------------------------------- samples ------------------------------- */

export interface Sample {
  id: string;
  cation: CationId;
  anion: AnionId;
  formula: string;
  name: string;
  /** concentration of the salt in the sample, mol dm-3 */
  conc: number;
  cationPerFormula: number; // moles of cation per mole of salt
}

const S = (id: string, c: CationId, a: AnionId, formula: string, name: string, n = 1): Sample =>
  ({ id, cation: c, anion: a, formula, name, conc: 0.1, cationPerFormula: n });

/** Soluble salts only. */
export const SAMPLES: Sample[] = [
  S("CuSO4", "Cu", "SO4", "CuSO₄", "copper(II) sulphate"),
  S("FeSO4", "Fe2", "SO4", "FeSO₄", "iron(II) sulphate"),
  S("FeCl3", "Fe3", "Cl", "FeCl₃", "iron(III) chloride"),
  S("ZnSO4", "Zn", "SO4", "ZnSO₄", "zinc sulphate"),
  S("PbNO3", "Pb", "NO3", "Pb(NO₃)₂", "lead(II) nitrate"),
  S("Al2SO4", "Al", "SO4", "Al₂(SO₄)₃", "aluminium sulphate", 2),
  S("CaCl2", "Ca", "Cl", "CaCl₂", "calcium chloride"),
  S("MgSO4", "Mg", "SO4", "MgSO₄", "magnesium sulphate"),
  S("Na2CO3", "Na", "CO3", "Na₂CO₃", "sodium carbonate", 2),
  S("NaCl", "Na", "Cl", "NaCl", "sodium chloride"),
  S("Na2SO4", "Na", "SO4", "Na₂SO₄", "sodium sulphate", 2),
  S("NaNO3", "Na", "NO3", "NaNO₃", "sodium nitrate"),
];

export const sample = (id: string): Sample => {
  const s = SAMPLES.find((x) => x.id === id);
  if (!s) throw new LabError(`Unknown sample "${id}".`);
  return s;
};

export const TUBE_SAMPLE_CM3 = 2;
export const DROP_CM3 = 0.05;

export function sampleCationMoles(s: Sample, volumeCm3 = TUBE_SAMPLE_CM3): number {
  return (s.conc * volumeCm3 * s.cationPerFormula) / 1000;
}

/** Cations whose NaOH and NH3 behaviour is consistent with what was observed. */
export interface CationEvidence { reagent: CationReagent; state: TubeState; pptSeen: string | null }

export function consistentCations(evidence: CationEvidence[], solutionColour?: string): CationId[] {
  return CATIONS.filter((c) => {
    if (solutionColour && c.solutionColour !== solutionColour) return false;
    return evidence.every((e) => {
      const r = response(c, e.reagent);
      if (e.state === "no-change") return !r.ppt;
      if (!r.ppt || e.pptSeen !== r.ppt) return false;
      if (e.state === "dissolved") return !!r.dissolveEq;
      if (e.state === "ppt-insoluble") return !r.dissolveEq;
      return true; // still forming or not yet in excess: colour is all we know
    });
  }).map((c) => c.id);
}
