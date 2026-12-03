import { describe, it, expect } from "vitest";
import { makeSolution, mix, solvePH } from "../src/index";

// Expected values are hand-calculated (see comments), not produced by the engine.
describe("pH solver", () => {
  it("pure water is pH 7", () => {
    expect(solvePH({ volumeCm3: 100, moles: {} })).toBeCloseTo(7, 3);
  });

  it("0.100 mol/dm3 HCl is pH 1", () => {
    expect(solvePH(makeSolution("HCl", 0.1, 25))).toBeCloseTo(1, 2);
  });

  it("0.100 mol/dm3 ethanoic acid is ~2.88 (0.5*(4.76+1))", () => {
    expect(solvePH(makeSolution("CH3COOH", 0.1, 25))).toBeCloseTo(2.88, 1);
  });

  it("0.100 mol/dm3 NaOH is pH 13", () => {
    expect(solvePH(makeSolution("NaOH", 0.1, 25))).toBeCloseTo(13, 2);
  });
});

describe("neutralisation, strong acid + strong base", () => {
  const acid = makeSolution("HCl", 0.1, 25.0);
  const base = (v: number) => makeSolution("NaOH", 0.1, v);

  it("25.0 cm3 HCl + 25.0 cm3 NaOH (equal) is pH 7", () => {
    expect(solvePH(mix(acid, base(25.0)))).toBeCloseTo(7, 2);
  });

  it("changing quantities changes the result: 20.0 cm3 NaOH leaves acid, pH 1.954", () => {
    // excess H+ = 0.1*(25-20)/1000 / 0.045 dm3 = 0.011111 -> pH 1.954
    expect(solvePH(mix(acid, base(20.0)))).toBeCloseTo(1.954, 2);
  });

  it("30.0 cm3 NaOH leaves alkali, pH 11.959", () => {
    // excess OH- = 0.1*5/1000 / 0.055 = 0.0090909 -> pOH 2.0414 -> pH 11.959
    expect(solvePH(mix(acid, base(30.0)))).toBeCloseTo(11.959, 2);
  });

  it("overshooting by 0.30 cm3 gives pH 10.776", () => {
    // excess OH- = 0.1*0.30/1000 / 0.0503 = 5.964e-4 -> pOH 3.2244
    expect(solvePH(mix(acid, base(25.3)))).toBeCloseTo(10.776, 2);
  });
});

describe("weak acid / weak base systems", () => {
  it("ethanoic acid half-neutralised: pH = pKa = 4.76", () => {
    const s = mix(makeSolution("CH3COOH", 0.1, 25), makeSolution("NaOH", 0.1, 12.5));
    expect(solvePH(s)).toBeCloseTo(4.76, 1);
  });

  it("ethanoic acid at equivalence: sodium ethanoate 0.05 M, pH 8.73", () => {
    // pH = 7 + 0.5*(pKa + log10 c) = 7 + 0.5*(4.76 - 1.301)
    const s = mix(makeSolution("CH3COOH", 0.1, 25), makeSolution("NaOH", 0.1, 25));
    expect(solvePH(s)).toBeCloseTo(8.73, 1);
  });

  it("Na2CO3 + HCl, 1st equivalence (NaHCO3): pH ~ (pKa1+pKa2)/2 = 8.34", () => {
    const s = mix(makeSolution("Na2CO3", 0.1, 25), makeSolution("HCl", 0.1, 25));
    expect(solvePH(s)).toBeCloseTo(8.34, 0);
  });

  it("Na2CO3 + HCl, 2nd equivalence (H2CO3 0.0333 M): pH ~3.91", () => {
    // 0.5*(6.35 - log10 0.03333) = 3.91 (CO2 loss ignored)
    const s = mix(makeSolution("Na2CO3", 0.1, 25), makeSolution("HCl", 0.1, 50));
    expect(solvePH(s)).toBeCloseTo(3.91, 0);
  });
});

import { universalIndicatorColour, titrationCurve, makeSolution as mk, getIndicator as gi } from "../src";
import { solvePH as sp } from "../src";
describe("universal indicator and curves", () => {
  it("colour chart", () => {
    expect(universalIndicatorColour(1)).toBe("red");
    expect(universalIndicatorColour(7)).toBe("green");
    expect(universalIndicatorColour(13)).toBe("violet");
  });
  it("new substances give sensible pH", () => {
    expect(sp(mk("NaCl", 0.1, 25))).toBeCloseTo(7, 1);
    expect(sp(mk("CH3COONa", 0.1, 25))).toBeGreaterThan(8.5);
    expect(sp(mk("NaHCO3", 0.1, 25))).toBeGreaterThan(8);
    expect(sp(mk("NaHCO3", 0.1, 25))).toBeLessThan(9);
    expect(sp(mk("KOH", 0.1, 25))).toBeCloseTo(13, 1);
  });
  it("curve jumps across equivalence for HCl + NaOH", () => {
    const c = titrationCurve(mk("HCl", 0.1, 25), mk("NaOH", 0.1, 50), 40, 0.5);
    const at = (v: number) => c.find((p) => Math.abs(p.volumeCm3 - v) < 1e-6)!.pH;
    expect(at(24.5)).toBeLessThan(4);
    expect(at(25.5)).toBeGreaterThan(10);
    expect(gi("bromothymol blue").lo).toBe(6);
  });
});
