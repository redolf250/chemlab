/**
 * Content catalogue: every chemical and experiment the platform intends to
 * offer, with an honest implementation status.
 *
 *  ready   chemistry implemented in the engine, tested, playable in the lab
 *  engine  the engine knows the substance but it is not on the bench yet
 *  todo    needs implementation (see `needs` for what is missing)
 */
export type Status = "ready" | "engine" | "todo";

export type ChemCategory =
  | "Acids" | "Bases" | "Salt solutions" | "Indicators" | "Solids and metals"
  | "Gases" | "Organic" | "Reagents and tests";

export interface Chemical {
  name: string;
  formula: string;
  category: ChemCategory;
  form: string; // how it is supplied
  hazard: string;
  status: Status;
  uses: string;
}

const C = (name: string, formula: string, category: ChemCategory, form: string, hazard: string, uses: string, status: Status = "todo"): Chemical =>
  ({ name, formula, category, form, hazard, uses, status });

export const CHEMICALS: Chemical[] = [
  // Acids
  C("Hydrochloric acid", "HCl", "Acids", "aqueous solution", "Corrosive", "Titration, cation/anion tests, gas preparation", "ready"),
  C("Ethanoic acid", "CH₃COOH", "Acids", "aqueous solution", "Irritant, flammable vapour", "Titration (weak acid), esterification", "ready"),
  C("Sulphuric acid", "H₂SO₄", "Acids", "aqueous solution", "Corrosive", "Titration, electrolysis, sulphate test", "ready"),
  C("Nitric acid", "HNO₃", "Acids", "aqueous solution", "Corrosive, oxidising", "Acidifying for halide and sulphate tests"),
  C("Ethanedioic (oxalic) acid", "H₂C₂O₄", "Acids", "solid / solution", "Toxic", "Standardising KMnO₄ (redox titration)", "ready"),

  // Bases
  C("Sodium hydroxide", "NaOH", "Bases", "aqueous solution", "Corrosive", "Titration, cation tests", "ready"),
  C("Sodium carbonate", "Na₂CO₃", "Bases", "solid / solution", "Irritant", "Primary standard, carbonate test", "ready"),
  C("Aqueous ammonia", "NH₃(aq)", "Bases", "aqueous solution", "Corrosive, pungent", "Cation tests (excess NH₃)", "ready"),
  C("Potassium hydroxide", "KOH", "Bases", "aqueous solution", "Corrosive", "Titration, saponification", "engine"),
  C("Calcium hydroxide (limewater)", "Ca(OH)₂", "Bases", "aqueous solution", "Irritant", "CO₂ test", "ready"),

  // Salt solutions
  C("Copper(II) sulphate", "CuSO₄", "Salt solutions", "solid / solution", "Harmful, environmental", "Cation test, electrolysis, displacement, hydrated crystals", "ready"),
  C("Iron(II) sulphate", "FeSO₄", "Salt solutions", "solid / solution", "Irritant", "Cation test, redox titration with KMnO₄", "ready"),
  C("Iron(III) chloride", "FeCl₃", "Salt solutions", "solid / solution", "Corrosive", "Cation test", "ready"),
  C("Zinc sulphate", "ZnSO₄", "Salt solutions", "solution", "Irritant", "Cation test", "ready"),
  C("Lead(II) nitrate", "Pb(NO₃)₂", "Salt solutions", "solution", "Toxic", "Cation test, precipitation", "ready"),
  C("Aluminium sulphate", "Al₂(SO₄)₃", "Salt solutions", "solution", "Irritant", "Cation test (amphoteric hydroxide)", "ready"),
  C("Calcium chloride", "CaCl₂", "Salt solutions", "solution", "Irritant", "Cation test, flame test", "ready"),
  C("Magnesium sulphate", "MgSO₄", "Salt solutions", "solution", "Low hazard", "Cation test", "ready"),
  C("Sodium chloride", "NaCl", "Salt solutions", "solid / solution", "Low hazard", "Chloride test, solubility, flame test", "ready"),
  C("Sodium sulphate", "Na₂SO₄", "Salt solutions", "solution", "Low hazard", "Sulphate test", "ready"),
  C("Sodium nitrate", "NaNO₃", "Salt solutions", "solution", "Oxidising", "Nitrate test (brown ring)", "ready"),
  C("Potassium iodide", "KI", "Salt solutions", "solution", "Low hazard", "Halogen displacement", "ready"),
  C("Potassium bromide", "KBr", "Salt solutions", "solution", "Low hazard", "Halogen displacement", "ready"),
  C("Silver nitrate", "AgNO₃", "Salt solutions", "solution", "Corrosive, stains skin", "Halide test", "ready"),
  C("Barium chloride", "BaCl₂", "Salt solutions", "solution", "Toxic", "Sulphate test", "ready"),
  C("Potassium manganate(VII)", "KMnO₄", "Salt solutions", "solution", "Oxidising, stains", "Redox titration", "ready"),
  C("Sodium thiosulphate", "Na₂S₂O₃", "Salt solutions", "solution", "Low hazard", "Reaction rates, iodine titration", "ready"),

  // Indicators
  C("Methyl orange", "indicator", "Indicators", "dropper bottle", "Harmful if swallowed", "Strong acid / weak base titrations", "ready"),
  C("Methyl red", "indicator", "Indicators", "dropper bottle", "Harmful if swallowed", "Strong acid / weak base titrations", "ready"),
  C("Phenolphthalein", "indicator", "Indicators", "dropper bottle", "Handle with care", "Strong base titrations, weak acid / strong base", "ready"),
  C("Litmus (red and blue)", "indicator", "Indicators", "paper / solution", "Low hazard", "Acid-base test"),
  C("Universal indicator", "indicator", "Indicators", "solution / paper", "Low hazard", "pH determination", "ready"),
  C("Bromothymol blue", "indicator", "Indicators", "dropper bottle", "Low hazard", "Near-neutral titrations", "ready"),

  // Solids and metals
  C("Magnesium ribbon", "Mg", "Solids and metals", "ribbon", "Flammable solid", "Reactivity series, reaction rates, burning", "ready"),
  C("Zinc granules", "Zn", "Solids and metals", "granules", "Low hazard", "Hydrogen preparation, displacement", "ready"),
  C("Iron filings", "Fe", "Solids and metals", "filings", "Low hazard", "Mixtures, displacement, rusting", "ready"),
  C("Copper turnings", "Cu", "Solids and metals", "turnings", "Low hazard", "Displacement, electrodes", "ready"),
  C("Calcium carbonate (marble chips)", "CaCO₃", "Solids and metals", "chips", "Low hazard", "CO₂ preparation, reaction rates", "ready"),
  C("Manganese(IV) oxide", "MnO₂", "Solids and metals", "powder", "Harmful", "Catalyst, oxygen preparation", "ready"),
  C("Copper(II) oxide", "CuO", "Solids and metals", "powder", "Harmful", "Making salts, reduction"),
  C("Sodium chloride (rock salt) mixture", "NaCl + sand", "Solids and metals", "mixture", "Low hazard", "Filtration, evaporation, crystallisation", "ready"),
  C("Hydrated copper(II) sulphate", "CuSO₄·5H₂O", "Solids and metals", "crystals", "Harmful", "Water of crystallisation", "ready"),
  C("Carbon (graphite) electrodes", "C", "Solids and metals", "rods", "Low hazard", "Electrolysis", "ready"),

  // Gases
  C("Hydrogen", "H₂", "Gases", "generated", "Highly flammable", "Preparation, squeaky pop test", "ready"),
  C("Oxygen", "O₂", "Gases", "generated", "Oxidising", "Preparation, glowing splint test", "ready"),
  C("Carbon dioxide", "CO₂", "Gases", "generated", "Asphyxiant", "Preparation, limewater test", "ready"),
  C("Ammonia", "NH₃", "Gases", "generated", "Toxic, pungent", "Preparation, damp litmus test", "ready"),
  C("Chlorine", "Cl₂", "Gases", "generated", "Toxic", "Bleaching test, displacement", "ready"),

  // Organic
  C("Ethanol", "C₂H₅OH", "Organic", "liquid", "Flammable", "Oxidation, esterification, combustion", "ready"),
  C("Hexane / hexene", "C₆H₁₂", "Organic", "liquid", "Flammable", "Bromine water test (unsaturation)", "ready"),
  C("Bromine water", "Br₂(aq)", "Reagents and tests", "solution", "Toxic, corrosive", "Test for alkenes", "ready"),

  // Reagents and tests
  C("Distilled water", "H₂O", "Reagents and tests", "wash bottle", "None", "Dissolving, rinsing, dilution", "ready"),
  C("Acidified potassium dichromate(VI)", "K₂Cr₂O₇", "Reagents and tests", "solution", "Toxic, carcinogen", "Oxidation of alcohols", "ready"),
  C("Fehling's / Benedict's solution", "Cu²⁺ complex", "Reagents and tests", "solution", "Irritant", "Test for reducing sugars", "ready"),
  C("Starch solution", "(C₆H₁₀O₅)ₙ", "Reagents and tests", "solution", "Low hazard", "Iodine indicator"),
  C("Sodium hydrogencarbonate", "NaHCO₃", "Reagents and tests", "solid", "Low hazard", "Test for acids, thermal decomposition", "ready"),
];

export interface Experiment {
  id: string;
  title: string;
  topic: string;
  blurb: string;
  status: Status;
  /** What has to be built before it can be opened (for todo items). */
  needs?: string;
}

const E = (id: string, topic: string, title: string, blurb: string, needs?: string, status: Status = "todo"): Experiment =>
  ({ id, title, topic, blurb, status, needs });

export const EXPERIMENTS: Experiment[] = [
  // Quantitative analysis
  E("titration", "Quantitative analysis", "Acid-base titration", "Find the concentration of an unknown acid with standard NaOH. Rough plus three concordant titres, indicator choice, calculation.", undefined, "ready"),
  E("indicator-choice", "Quantitative analysis", "Indicator selection", "Compare methyl orange and phenolphthalein for strong/weak acid titrations and see which gives a sharp endpoint.", undefined, "ready"),
  E("naoh-purity", "Quantitative analysis", "Percentage purity of a base", "Titrate an impure solid sample and compute its percentage purity.", undefined, "ready"),
  E("redox", "Quantitative analysis", "Redox titration with KMnO₄", "Determine Fe²⁺ or ethanedioate concentration; self-indicating endpoint.", undefined, "ready"),
  E("water-cryst", "Quantitative analysis", "Water of crystallisation", "Heat hydrated CuSO₄ and find the value of x from the mass lost.", undefined, "ready"),
  E("error-analysis", "Quantitative analysis", "Error analysis in titration", "Study parallax, overshoot and rinsing errors and their effect on the titre.", undefined, "ready"),

  // General laboratory skills
  E("apparatus-id", "General laboratory skills", "Apparatus identification", "Identify and name common apparatus and describe their uses.", undefined, "ready"),
  E("measure-volume", "General laboratory skills", "Measuring volumes", "Use measuring cylinder, pipette and burette; read the meniscus correctly.", undefined, "ready"),
  E("standard", "General laboratory skills", "Preparing a standard solution", "Weigh a solid, dissolve it and make up to the mark in a volumetric flask.", undefined, "ready"),
  E("dilution", "General laboratory skills", "Dilution of solutions", "Prepare a dilute solution from stock using C₁V₁ = C₂V₂.", undefined, "ready"),
  E("filtration", "General laboratory skills", "Filtration and crystallisation", "Separate sand and salt, then crystallise the salt from solution.", undefined, "ready"),
  E("recrystal", "General laboratory skills", "Recrystallisation", "Purify an impure solid by dissolving hot and cooling.", undefined, "ready"),
  E("heating-temp", "General laboratory skills", "Heating and temperature measurement", "Heat water with a burner, record temperature against time and plot a graph.", undefined, "ready"),
  E("ph-measure", "General laboratory skills", "pH determination", "Measure the pH of common solutions with universal indicator and a pH meter.", undefined, "ready"),

  // Qualitative analysis
  E("cations", "Qualitative analysis", "Identification of cations", "Use NaOH(aq) and NH₃(aq) to identify Cu²⁺, Fe²⁺, Fe³⁺, Zn²⁺, Pb²⁺, Al³⁺, Ca²⁺.", undefined, "ready"),
  E("anions", "Qualitative analysis", "Identification of anions", "Carbonate, sulphate, chloride and nitrate tests with observations.", undefined, "ready"),
  E("flame", "Qualitative analysis", "Flame tests", "Identify Na⁺, K⁺, Ca²⁺, Cu²⁺ from flame colour.", undefined, "ready"),
  E("gas-tests", "Qualitative analysis", "Gas identification", "Test for H₂, O₂, CO₂, NH₃ and Cl₂ with splint, limewater and litmus.", undefined, "ready"),
  E("solubility-tests", "Qualitative analysis", "Solubility tests", "Decide which salts dissolve in water and which form precipitates.", undefined, "ready"),
  E("organic-tests", "Qualitative analysis", "Tests for organic groups", "Bromine water for unsaturation, acidified dichromate for alcohols, Benedict's for sugars.", undefined, "ready"),
  E("salt-analysis", "Qualitative analysis", "Analysis of an unknown salt", "Combine cation and anion tests to name an unknown salt (WASSCE style).", undefined, "ready"),

  // Other practical areas
  E("electrolysis", "Other practical areas", "Electrolysis", "Electrolysis of CuSO₄(aq) and acidified water; observe products at each electrode.", undefined, "ready"),
  E("cell", "Other practical areas", "Electrochemical cells", "Build a Daniell cell and measure cell voltage for different metal pairs.", undefined, "ready"),
  E("gas-prep", "Other practical areas", "Preparation of common gases", "Prepare and collect H₂, CO₂ and O₂ by the correct method.", undefined, "ready"),
  E("halogen", "Other practical areas", "Halogen displacement", "React halogens with halide salts and rank their reactivity.", undefined, "ready"),
  E("reactivity", "Other practical areas", "Reactivity series of metals", "React metals with water, acid and metal-salt solutions and rank them.", undefined, "ready"),
  E("rate", "Other practical areas", "Reaction rates", "Sodium thiosulphate with HCl (disappearing cross) and marble chips with acid; plot rate against concentration and temperature.", undefined, "ready"),
  E("equilibrium", "Other practical areas", "Chemical equilibrium", "Observe shifts in the Fe³⁺/SCN⁻ or CrO₄²⁻/Cr₂O₇²⁻ systems with changing conditions.", undefined, "ready"),
  E("neutralisation-heat", "Other practical areas", "Heat of neutralisation", "Measure the temperature rise when HCl reacts with NaOH in a calorimeter.", undefined, "ready"),
  E("solubility-curve", "Other practical areas", "Solubility and crystallisation", "Determine solubility of KNO₃ at different temperatures and plot a curve.", undefined, "ready"),
  E("esterification", "Other practical areas", "Organic preparation (esterification)", "Prepare an ester from ethanol and ethanoic acid and identify it by smell.", undefined, "ready"),
];

/* ------------------------------ presentation metadata ------------------------------ */

export type Level = "Foundation" | "Core" | "Advanced";
export interface Meta { minutes: number; level: Level }
const foundation = (minutes: number): Meta => ({ minutes, level: "Foundation" });
const core = (minutes: number): Meta => ({ minutes, level: "Core" });
const advanced = (minutes: number): Meta => ({ minutes, level: "Advanced" });

const META: Record<string, Meta> = {
  "apparatus-id": foundation(10), "measure-volume": foundation(10), "ph-measure": foundation(15), flame: foundation(15), "solubility-tests": foundation(15),
  "heating-temp": foundation(20), filtration: foundation(20), "gas-tests": foundation(15), halogen: foundation(15), reactivity: foundation(20),
  "organic-tests": foundation(20), "error-analysis": foundation(15),
  titration: core(30), standard: core(25), dilution: core(20), cations: core(25), anions: core(20), "indicator-choice": core(20), "water-cryst": core(25),
  "neutralisation-heat": core(25), "solubility-curve": core(30), recrystal: core(25), "gas-prep": core(20), electrolysis: core(25), cell: core(25),
  equilibrium: core(20), rate: core(30), esterification: core(25),
  "salt-analysis": advanced(35), "naoh-purity": advanced(35), redox: advanced(35),
};
export const metaOf = (id: string): Meta => META[id] ?? core(20);

export const TOPICS = ["General laboratory skills", "Quantitative analysis", "Qualitative analysis", "Other practical areas"] as const;
export const TOPIC_STYLE: Record<string, { colour: string; icon: "beaker" | "scale" | "search" | "atom"; short: string }> = {
  "General laboratory skills": { colour: "var(--t-gen)", icon: "beaker", short: "Lab skills" },
  "Quantitative analysis": { colour: "var(--t-quant)", icon: "scale", short: "Quantitative" },
  "Qualitative analysis": { colour: "var(--t-qual)", icon: "search", short: "Qualitative" },
  "Other practical areas": { colour: "var(--t-other)", icon: "atom", short: "Other practicals" },
};
export const experimentById = (id: string) => EXPERIMENTS.find((e) => e.id === id);
