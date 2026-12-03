import { getSubstance, LabError } from "./substances";

/** Volume in cm3; contents as moles of each substance (WAEC units). */
export interface Solution {
  volumeCm3: number;
  moles: Record<string, number>;
}

export function makeSolution(substanceId: string, concMolPerDm3: number, volumeCm3: number): Solution {
  getSubstance(substanceId);
  return { volumeCm3, moles: { [substanceId]: (concMolPerDm3 * volumeCm3) / 1000 } };
}

/** Ideal mixing: volumes and moles add. Pure function. */
export function mix(a: Solution, b: Solution): Solution {
  const moles: Record<string, number> = { ...a.moles };
  for (const [id, n] of Object.entries(b.moles)) moles[id] = (moles[id] ?? 0) + n;
  return { volumeCm3: a.volumeCm3 + b.volumeCm3, moles };
}

/** Remove `volumeCm3` from a solution, returning [removed, remaining]. */
export function split(s: Solution, volumeCm3: number): [Solution, Solution] {
  if (volumeCm3 > s.volumeCm3 + 1e-12) {
    throw new LabError(`Cannot remove ${volumeCm3} cm3: only ${s.volumeCm3} cm3 available.`);
  }
  const f = s.volumeCm3 === 0 ? 0 : volumeCm3 / s.volumeCm3;
  const taken: Record<string, number> = {};
  const left: Record<string, number> = {};
  for (const [id, n] of Object.entries(s.moles)) {
    taken[id] = n * f;
    left[id] = n * (1 - f);
  }
  return [
    { volumeCm3, moles: taken },
    { volumeCm3: Math.max(0, s.volumeCm3 - volumeCm3), moles: left },
  ];
}
