import { LabError } from "./substances";
import { mix, split, type Solution } from "./solution";
import { solvePH } from "./ph";
import { getIndicator, indicatorColour } from "./indicators";

export type VesselKind = "burette" | "conical-flask" | "beaker";

export interface Vessel {
  id: string;
  kind: VesselKind;
  capacityCm3: number;
  contents: Solution;
  indicator?: string;
}

export type Action =
  | { type: "fill"; vessel: string; solution: Solution }
  | { type: "addIndicator"; vessel: string; indicator: string }
  | { type: "dispense"; from: string; to: string; volumeCm3: number }
  | { type: "empty"; vessel: string };

export interface LabState {
  vessels: Record<string, Vessel>;
  history: Action[];
}

export interface ActionResult {
  state: LabState;
  observations: string[];
}

export const BURETTE_STEP_CM3 = 0.05;
const EPS = 1e-9;

export function newLab(vessels: { id: string; kind: VesselKind; capacityCm3: number }[]): LabState {
  const map: Record<string, Vessel> = {};
  for (const v of vessels) map[v.id] = { ...v, contents: { volumeCm3: 0, moles: {} } };
  return { vessels: map, history: [] };
}

function get(state: LabState, id: string): Vessel {
  const v = state.vessels[id];
  if (!v) throw new LabError(`There is no apparatus "${id}" on the bench.`);
  return v;
}

function observe(v: Vessel): string[] {
  if (!v.indicator || v.contents.volumeCm3 <= 0) return [];
  const colour = indicatorColour(getIndicator(v.indicator), solvePH(v.contents));
  return [`The solution in the ${v.id} is ${colour}.`];
}

/** Pure: returns a new state, never mutates the input. Throws LabError on invalid actions. */
export function applyAction(state: LabState, action: Action): ActionResult {
  const vessels = { ...state.vessels };
  let observations: string[] = [];

  switch (action.type) {
    case "fill": {
      const v = get(state, action.vessel);
      const merged = mix(v.contents, action.solution);
      if (merged.volumeCm3 > v.capacityCm3 + EPS) {
        throw new LabError(`The ${v.id} would overflow: capacity is ${v.capacityCm3} cm3.`);
      }
      vessels[v.id] = { ...v, contents: merged };
      observations = observe(vessels[v.id]!);
      break;
    }
    case "addIndicator": {
      const v = get(state, action.vessel);
      getIndicator(action.indicator);
      vessels[v.id] = { ...v, indicator: action.indicator };
      observations = observe(vessels[v.id]!);
      break;
    }
    case "empty": {
      const v = get(state, action.vessel);
      vessels[v.id] = { ...v, contents: { volumeCm3: 0, moles: {} }, indicator: undefined };
      observations = [`The ${v.id} has been emptied and rinsed.`];
      break;
    }
    case "dispense": {
      const from = get(state, action.from);
      const to = get(state, action.to);
      const vol = action.volumeCm3;
      if (!(vol > 0)) throw new LabError("The volume to dispense must be greater than zero.");
      if (from.kind === "burette") {
        const steps = vol / BURETTE_STEP_CM3;
        if (Math.abs(steps - Math.round(steps)) > 1e-6) {
          throw new LabError(`A burette is read in steps of ${BURETTE_STEP_CM3} cm3; ${vol} cm3 cannot be delivered.`);
        }
      }
      if (vol > from.contents.volumeCm3 + EPS) {
        throw new LabError(`The ${from.id} only contains ${from.contents.volumeCm3} cm3; you asked for ${vol} cm3.`);
      }
      if (to.contents.volumeCm3 + vol > to.capacityCm3 + EPS) {
        throw new LabError(`The ${to.id} would overflow: capacity is ${to.capacityCm3} cm3.`);
      }
      const [taken, left] = split(from.contents, vol);
      vessels[from.id] = { ...from, contents: left };
      vessels[to.id] = { ...to, contents: mix(to.contents, taken) };
      observations = observe(vessels[to.id]!);
      break;
    }
  }
  return { state: { vessels, history: [...state.history, action] }, observations };
}

export function totalVolumeCm3(state: LabState): number {
  return Object.values(state.vessels).reduce((s, v) => s + v.contents.volumeCm3, 0);
}

export function totalMoles(state: LabState, substanceId: string): number {
  return Object.values(state.vessels).reduce((s, v) => s + (v.contents.moles[substanceId] ?? 0), 0);
}
