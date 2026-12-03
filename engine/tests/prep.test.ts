import { describe, it, expect } from "vitest";
import {
  newPrep, prepAction, prepConc, massNeeded, solid, stockVolumeNeeded, newHeat, heat, crucibleReading,
  waterOfCrystallisationX, anhydrousMolarMass, type PrepState,
} from "../src";

const careful = (mass: number): PrepState => {
  let s = newPrep(250);
  s = prepAction(s, { type: "weigh", solidId: "Na2CO3", massG: mass });
  s = prepAction(s, { type: "dissolve", waterCm3: 100 });
  s = prepAction(s, { type: "transfer" });
  for (let i = 0; i < 3; i++) s = prepAction(s, { type: "rinse" });
  return s;
};

describe("standard solution", () => {
  it("mass needed for 250 cm3 of 0.100 mol/dm3 Na2CO3 is 2.65 g", () => {
    expect(massNeeded(solid("Na2CO3"), 0.1, 250)).toBeCloseTo(2.65, 2);
  });

  it("careful technique gives the target concentration within 1%", () => {
    let s = careful(2.65);
    s = prepAction(s, { type: "fill", volumeCm3: 250 - s.flaskCm3 });
    expect(Math.abs(prepConc(s) - 0.1) / 0.1).toBeLessThan(0.01);
    expect(s.overshot).toBe(false);
  });

  it("not rinsing leaves solute behind: concentration is low", () => {
    let s = newPrep(250);
    s = prepAction(s, { type: "weigh", solidId: "Na2CO3", massG: 2.65 });
    s = prepAction(s, { type: "dissolve", waterCm3: 100 });
    s = prepAction(s, { type: "transfer" });
    s = prepAction(s, { type: "fill", volumeCm3: 250 - s.flaskCm3 });
    expect(prepConc(s)).toBeLessThan(0.0985);
  });

  it("tipping dry solid into the flask loses more than dissolving first", () => {
    const direct = (() => {
      let s = newPrep(250);
      s = prepAction(s, { type: "weigh", solidId: "Na2CO3", massG: 2.65 });
      s = prepAction(s, { type: "transfer" });
      return prepAction(s, { type: "fill", volumeCm3: 250 });
    })();
    const dissolved = (() => {
      let s = newPrep(250);
      s = prepAction(s, { type: "weigh", solidId: "Na2CO3", massG: 2.65 });
      s = prepAction(s, { type: "dissolve", waterCm3: 100 });
      s = prepAction(s, { type: "transfer" });
      return prepAction(s, { type: "fill", volumeCm3: 150 });
    })();
    expect(prepConc(direct)).toBeLessThan(prepConc(dissolved));
  });

  it("going past the mark cannot be undone and dilutes the solution", () => {
    let s = careful(2.65);
    s = prepAction(s, { type: "fill", volumeCm3: 250 - s.flaskCm3 + 5 });
    expect(s.overshot).toBe(true);
    expect(prepConc(s)).toBeLessThan(0.0985);
  });

  it("rejects out-of-order actions", () => {
    expect(() => prepAction(newPrep(250), { type: "dissolve", waterCm3: 50 })).toThrow(/Weigh/);
    expect(() => prepAction(newPrep(250), { type: "rinse" })).toThrow(/Transfer/);
  });

  it("balance reads to 0.01 g", () => {
    const s = prepAction(newPrep(250), { type: "weigh", solidId: "NaCl", massG: 1.2345 });
    expect(s.weighedG).toBeCloseTo(1.23, 5);
  });
});

describe("dilution", () => {
  it("50 cm3 of 0.200 mol/dm3 makes 250 cm3 of 0.0400 mol/dm3", () => {
    expect(stockVolumeNeeded(0.2, 0.04, 250)).toBeCloseTo(50, 8);
    let s = newPrep(250);
    s = prepAction(s, { type: "pipette", stockConc: 0.2, stockSolidId: "NaCl", volumeCm3: 25 });
    s = prepAction(s, { type: "pipette", stockConc: 0.2, stockSolidId: "NaCl", volumeCm3: 25 });
    s = prepAction(s, { type: "fill", volumeCm3: 250 - s.flaskCm3 });
    expect(prepConc(s)).toBeCloseTo(0.04, 8);
  });
  it("only standard pipette sizes", () => {
    expect(() => prepAction(newPrep(250), { type: "pipette", stockConc: 0.2, stockSolidId: "NaCl", volumeCm3: 7 })).toThrow(/Pipettes/);
  });
});

describe("water of crystallisation", () => {
  it("rejects anhydrous solids", () => {
    expect(() => newHeat("NaCl", 2, 18)).toThrow(/anhydrous/);
  });
  it("mass falls with heating and levels off at the anhydrous mass", () => {
    let h = newHeat("CuSO4", 2.5, 18.2);
    const m0 = crucibleReading(h);
    expect(m0).toBeCloseTo(20.7, 2);
    h = heat(h, 1);
    const m1 = crucibleReading(h);
    expect(m1).toBeLessThan(m0);
    for (let i = 0; i < 12; i++) h = heat(h, 1);
    const mEnd = crucibleReading(h);
    const anh = 2.5 * (anhydrousMolarMass(solid("CuSO4")) / solid("CuSO4").molarMass);
    expect(mEnd).toBeCloseTo(18.2 + anh, 2);
  });
  it("recovers x = 5 from constant-mass data", () => {
    let h = newHeat("CuSO4", 2.5, 18.2);
    for (let i = 0; i < 15; i++) h = heat(h, 1);
    const anhydrous = crucibleReading(h) - 18.2;
    const x = waterOfCrystallisationX(2.5, anhydrous, anhydrousMolarMass(solid("CuSO4")));
    expect(x).toBeGreaterThan(4.9);
    expect(x).toBeLessThan(5.1);
  });
  it("stopping too early gives too small an x (less water driven off)", () => {
    let h = newHeat("CuSO4", 2.5, 18.2);
    h = heat(h, 2);
    const x = waterOfCrystallisationX(2.5, crucibleReading(h) - 18.2, anhydrousMolarMass(solid("CuSO4")));
    expect(x).toBeLessThan(5);
  });
});
