/**
 * Solution preparation: weighing solids, dissolving, transferring to a
 * volumetric flask, rinsing, making up to the mark, dilution by pipette,
 * and heating a hydrated salt to find its water of crystallisation.
 *
 * Losses are modelled, not scripted: skipping the rinse leaves solute behind,
 * and adding water past the mark cannot be undone, so mistakes change the
 * resulting concentration exactly as they do in a real laboratory.
 *
 * Deliberate simplifications: volumes are additive; the solution is ideal;
 * residue fractions (2 % left in the beaker and funnel, 3 % if the dry solid is
 * tipped straight into the flask) are typical values, not measurements.
 */
import { LabError } from "./substances";

export interface Solid {
  id: string;
  name: string;
  formula: string;
  molarMass: number; // g/mol, of the solid as supplied
  /** number of water molecules of crystallisation, 0 for anhydrous */
  waterX: number;
}

const H2O = 18.02;
export const SOLIDS: Solid[] = [
  { id: "Na2CO3", name: "anhydrous sodium carbonate", formula: "Na₂CO₃", molarMass: 105.99, waterX: 0 },
  { id: "NaCl", name: "sodium chloride", formula: "NaCl", molarMass: 58.44, waterX: 0 },
  { id: "H2C2O4", name: "ethanedioic acid dihydrate", formula: "H₂C₂O₄·2H₂O", molarMass: 126.07, waterX: 2 },
  { id: "CuSO4", name: "hydrated copper(II) sulphate", formula: "CuSO₄·5H₂O", molarMass: 249.72, waterX: 5 },
];

export const solid = (id: string): Solid => {
  const s = SOLIDS.find((x) => x.id === id);
  if (!s) throw new LabError(`Unknown solid "${id}".`);
  return s;
};

/** Mass (g) needed for `volumeCm3` of solution of concentration `conc` mol dm-3. */
export const massNeeded = (s: Solid, conc: number, volumeCm3: number): number => (conc * volumeCm3 * s.molarMass) / 1000;

/* --------------------------- volumetric flask --------------------------- */

export interface PrepState {
  markCm3: number;
  weighedG: number | null;
  solidId: string | null;
  beakerMoles: number;
  beakerCm3: number;
  residualMoles: number; // solute left on the beaker / funnel after transfer
  dissolved: boolean;
  flaskMoles: number;
  flaskCm3: number;
  rinses: number;
  transferred: boolean;
  overshot: boolean;
  log: string[];
}

export type PrepAction =
  | { type: "weigh"; solidId: string; massG: number }
  | { type: "dissolve"; waterCm3: number }
  | { type: "transfer" }
  | { type: "rinse" }
  | { type: "fill"; volumeCm3: number }
  | { type: "pipette"; stockConc: number; stockSolidId: string; volumeCm3: number };

export const RESOLUTION_G = 0.01;
export const OVERSHOOT_TOL_CM3 = 0.1;

export function newPrep(markCm3: number): PrepState {
  return {
    markCm3, weighedG: null, solidId: null, beakerMoles: 0, beakerCm3: 0, residualMoles: 0, dissolved: false,
    flaskMoles: 0, flaskCm3: 0, rinses: 0, transferred: false, overshot: false, log: [],
  };
}

export function prepAction(st: PrepState, a: PrepAction): PrepState {
  const s: PrepState = { ...st, log: [...st.log] };
  const say = (t: string) => s.log.unshift(t);
  switch (a.type) {
    case "weigh": {
      const sol = solid(a.solidId);
      if (!(a.massG > 0)) throw new LabError("Weigh a positive mass of solid.");
      const mass = Math.round(a.massG / RESOLUTION_G) * RESOLUTION_G;
      s.weighedG = Math.round(mass * 100) / 100;
      s.solidId = sol.id;
      s.beakerMoles = mass / sol.molarMass;
      say(`The balance reads ${s.weighedG.toFixed(2)} g of ${sol.formula}.`);
      break;
    }
    case "dissolve": {
      if (s.weighedG === null) throw new LabError("Weigh the solid first.");
      if (s.transferred) throw new LabError("The solid has already been transferred.");
      if (!(a.waterCm3 > 0) || a.waterCm3 > 150) throw new LabError("Use between 0 and 150 cm³ of distilled water to dissolve the solid.");
      s.beakerCm3 += a.waterCm3;
      s.dissolved = true;
      say(`The solid dissolves in ${s.beakerCm3.toFixed(0)} cm³ of water. Stir until no crystals remain.`);
      break;
    }
    case "transfer": {
      if (s.weighedG === null) throw new LabError("Weigh the solid first.");
      if (s.transferred) throw new LabError("Already transferred.");
      const lossFrac = s.dissolved ? 0.02 : 0.03;
      s.residualMoles = s.beakerMoles * lossFrac;
      s.flaskMoles += s.beakerMoles - s.residualMoles;
      s.flaskCm3 += s.beakerCm3;
      s.beakerMoles = 0; s.beakerCm3 = 0;
      s.transferred = true;
      say(s.dissolved
        ? "You pour the solution into the volumetric flask through a funnel. A little solution is left on the beaker and funnel."
        : "You tip the dry solid straight into the flask. Some solid sticks to the funnel and the neck, and it dissolves slowly.");
      break;
    }
    case "rinse": {
      if (!s.transferred) throw new LabError("Transfer the solution to the flask before rinsing the beaker.");
      if (s.flaskCm3 + 10 > s.markCm3 + OVERSHOOT_TOL_CM3) throw new LabError("The flask has no room for more rinsings. Stop at the mark.");
      s.rinses += 1;
      const back = s.residualMoles * 0.7;
      s.residualMoles -= back;
      s.flaskMoles += back;
      s.flaskCm3 += 10;
      say(`You rinse the beaker and funnel into the flask (rinse ${s.rinses}).`);
      break;
    }
    case "fill": {
      if (!s.transferred && s.flaskMoles === 0) throw new LabError("There is nothing in the flask yet.");
      if (!(a.volumeCm3 > 0)) throw new LabError("Add a positive volume of water.");
      s.flaskCm3 += a.volumeCm3;
      if (s.flaskCm3 > s.markCm3 * 1.04) throw new LabError("The flask has overflowed. Empty it and start again.");
      if (s.flaskCm3 > s.markCm3 + OVERSHOOT_TOL_CM3) { s.overshot = true; say("You have gone past the graduation mark. The solution is now too dilute and cannot be corrected."); }
      else if (Math.abs(s.flaskCm3 - s.markCm3) <= OVERSHOOT_TOL_CM3) say("The bottom of the meniscus is on the mark.");
      else say(`The solution is ${(s.markCm3 - s.flaskCm3).toFixed(1)} cm³ below the mark.`);
      break;
    }
    case "pipette": {
      solid(a.stockSolidId);
      if (![5, 10, 20, 25, 50].includes(a.volumeCm3)) throw new LabError("Pipettes are available as 5, 10, 20, 25 and 50 cm³.");
      if (s.flaskCm3 + a.volumeCm3 > s.markCm3 + OVERSHOOT_TOL_CM3) throw new LabError("That would take the flask past the mark.");
      s.solidId = a.stockSolidId;
      s.flaskMoles += (a.stockConc * a.volumeCm3) / 1000;
      s.flaskCm3 += a.volumeCm3;
      s.transferred = true;
      say(`You deliver ${a.volumeCm3} cm³ of stock solution into the flask.`);
      break;
    }
  }
  return s;
}

export const prepConc = (s: PrepState): number => (s.flaskCm3 > 0 ? s.flaskMoles / (s.flaskCm3 / 1000) : 0);

/** C1 V1 = C2 V2: volume of stock needed. */
export const stockVolumeNeeded = (stockConc: number, targetConc: number, finalCm3: number): number => (targetConc * finalCm3) / stockConc;

/* --------------------- water of crystallisation --------------------- */

export interface HeatState {
  solidId: string;
  crucibleG: number;
  hydrateG: number; // mass of the hydrate weighed in
  waterLeft: number; // fraction of the water still present (1 = fully hydrated)
  minutes: number;
}

export function newHeat(solidId: string, hydrateG: number, crucibleG: number): HeatState {
  if (solid(solidId).waterX === 0) throw new LabError("This solid is anhydrous: there is no water of crystallisation to drive off.");
  if (!(hydrateG > 0)) throw new LabError("Weigh in some hydrated solid first.");
  return { solidId, crucibleG, hydrateG, waterLeft: 1, minutes: 0 };
}

/** Heat strongly for `minutes`; each minute drives off 55 % of the remaining water. */
export function heat(h: HeatState, minutes: number): HeatState {
  if (!(minutes > 0)) throw new LabError("Heat for a positive time.");
  return { ...h, waterLeft: h.waterLeft * 0.45 ** minutes, minutes: h.minutes + minutes };
}

export function crucibleReading(h: HeatState): number {
  const s = solid(h.solidId);
  const waterMass = (h.hydrateG * s.waterX * H2O) / s.molarMass;
  const anhydrous = h.hydrateG - waterMass;
  return Math.round((h.crucibleG + anhydrous + waterMass * h.waterLeft) * 100) / 100;
}

/** Value of x in M·xH2O from the mass of hydrate and of anhydrous residue. */
export function waterOfCrystallisationX(hydrateG: number, anhydrousG: number, anhydrousMolarMass: number): number {
  const water = (hydrateG - anhydrousG) / H2O;
  const salt = anhydrousG / anhydrousMolarMass;
  return water / salt;
}

export const anhydrousMolarMass = (s: Solid): number => s.molarMass - s.waterX * H2O;
