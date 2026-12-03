import { mix, type Solution } from "./solution";
import { solvePH } from "./ph";
import { LabError } from "./substances";

export interface Indicator {
  id: string;
  name: string;
  lo: number; // transition range start (pH)
  hi: number; // transition range end (pH)
  acidColour: string;
  midColour: string;
  baseColour: string;
}

const list: Indicator[] = [
  { id: "methyl orange", name: "methyl orange", lo: 3.1, hi: 4.4, acidColour: "red", midColour: "orange", baseColour: "yellow" },
  { id: "methyl red", name: "methyl red", lo: 4.4, hi: 6.2, acidColour: "red", midColour: "orange", baseColour: "yellow" },
  { id: "bromothymol blue", name: "bromothymol blue", lo: 6.0, hi: 7.6, acidColour: "yellow", midColour: "green", baseColour: "blue" },
  { id: "phenolphthalein", name: "phenolphthalein", lo: 8.3, hi: 10.0, acidColour: "colourless", midColour: "pale pink", baseColour: "pink" },
];

export function getIndicator(id: string): Indicator {
  const i = list.find((x) => x.id === id);
  if (!i) throw new LabError(`Unknown indicator "${id}".`);
  return i;
}

export function indicatorColour(ind: Indicator, pH: number): string {
  if (pH < ind.lo) return ind.acidColour;
  if (pH > ind.hi) return ind.baseColour;
  return ind.midColour;
}

export interface TitrationJump {
  pHBefore: number; // one burette step before equivalence
  pHAfter: number; // one burette step after equivalence
  pHEquivalence: number;
}

/** pH either side of equivalence, one burette resolution step away. */
export function titrationJump(
  titrand: Solution,
  titrantStock: Solution,
  equivalenceCm3: number,
  stepCm3: number,
): TitrationJump {
  const at = (v: number) => {
    const [added] = [{ volumeCm3: v, moles: scaled(titrantStock, v) }];
    return solvePH(mix(titrand, added));
  };
  return {
    pHBefore: at(equivalenceCm3 - stepCm3),
    pHAfter: at(equivalenceCm3 + stepCm3),
    pHEquivalence: at(equivalenceCm3),
  };
}

function scaled(s: Solution, volumeCm3: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(s.moles)) out[id] = (n * volumeCm3) / s.volumeCm3;
  return out;
}

/**
 * An indicator is suitable when its colour-change range falls inside the
 * near-vertical part of the titration curve (one burette step either side of
 * equivalence); otherwise the colour changes gradually, well away from the endpoint.
 */
export function isIndicatorSuitable(ind: Indicator, j: TitrationJump): { suitable: boolean; explanation: string } {
  const overlaps = ind.hi >= j.pHBefore && ind.lo <= j.pHAfter;
  const range = `${ind.lo}-${ind.hi}`;
  const jumpTxt = `pH ${j.pHBefore.toFixed(1)} to ${j.pHAfter.toFixed(1)}`;
  return overlaps
    ? { suitable: true, explanation: `${ind.name} changes colour (pH ${range}) within the sharp pH change near equivalence (${jumpTxt}), so the endpoint is clear.` }
    : { suitable: false, explanation: `${ind.name} changes colour at pH ${range}, outside the sharp pH change near equivalence (${jumpTxt}). The colour would change too early or too late and the endpoint would not match the equivalence point.` };
}

/** Universal indicator colour at a given pH (standard school colour chart). */
export function universalIndicatorColour(pH: number): string {
  if (pH < 3) return "red";
  if (pH < 4.5) return "orange-red";
  if (pH < 5.5) return "orange";
  if (pH < 6.5) return "yellow";
  if (pH < 7.5) return "green";
  if (pH < 9) return "blue";
  if (pH < 11) return "blue-violet";
  return "violet";
}

export interface CurvePoint { volumeCm3: number; pH: number }

/** pH of the titrand as titrant is added, from 0 to maxCm3 in steps of stepCm3. */
export function titrationCurve(titrand: Solution, titrantStock: Solution, maxCm3: number, stepCm3: number): CurvePoint[] {
  const out: CurvePoint[] = [];
  for (let v = 0; v <= maxCm3 + 1e-9; v += stepCm3) {
    const vol = Math.round(v * 1e6) / 1e6;
    out.push({ volumeCm3: vol, pH: solvePH(mix(titrand, { volumeCm3: vol, moles: scaled(titrantStock, vol) })) });
  }
  return out;
}
