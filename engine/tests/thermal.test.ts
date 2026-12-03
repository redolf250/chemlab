import { describe, it, expect } from "vitest";
import {
  newWater, heatWater, thermometer, neutralisation, cupTemperature, enthalpyFromRise, kno3Solubility,
  saturationTemperature, solutionAt, recrystallise, AMBIENT_C,
} from "../src";

describe("heating water", () => {
  it("warms steadily, reaches 100 C and then stays there while mass falls", () => {
    let w = newWater(200);
    w = heatWater(w, 60, 400);
    expect(w.tempC).toBeGreaterThan(AMBIENT_C + 15);
    expect(w.tempC).toBeLessThan(100);
    w = heatWater(w, 300, 400);
    expect(w.tempC).toBe(100);
    const m = w.massG;
    w = heatWater(w, 60, 400);
    expect(w.tempC).toBe(100);
    expect(w.massG).toBeLessThan(m);
  });
  it("a bigger flame heats faster", () => {
    expect(heatWater(newWater(200), 60, 600).tempC).toBeGreaterThan(heatWater(newWater(200), 60, 300).tempC);
  });
  it("boiling dry is an error", () => {
    expect(() => heatWater(newWater(1), 4000, 600)).toThrow(/dry/);
  });
  it("thermometer reads to 0.5 C", () => {
    expect(thermometer(41.37)).toBe(41.5);
  });
});

describe("neutralisation", () => {
  const base = { acidConc: 1, acidCm3: 50, baseConc: 1, baseCm3: 50, tInitial: 25 };
  it("1 mol/dm3 HCl + NaOH, 50+50 cm3: rise of about 6.8 C", () => {
    const r = neutralisation({ ...base, acid: "HCl" });
    expect(r.deltaT).toBeCloseTo(6.83, 1);
    expect(r.molesWater).toBeCloseTo(0.05, 10);
  });
  it("weak acid releases a little less heat", () => {
    expect(neutralisation({ ...base, acid: "CH3COOH" }).deltaT).toBeLessThan(neutralisation({ ...base, acid: "HCl" }).deltaT);
  });
  it("the limiting reagent sets the heat", () => {
    const r = neutralisation({ ...base, acid: "HCl", baseCm3: 25 });
    expect(r.molesWater).toBeCloseTo(0.025, 10);
  });
  it("recovers -57.1 kJ/mol from the temperature rise", () => {
    const r = neutralisation({ ...base, acid: "HCl" });
    expect(enthalpyFromRise(r.deltaT, 100, r.molesWater)).toBeCloseTo(-57.1, 1);
  });
  it("cup cools towards the room after the peak", () => {
    const peak = 32;
    expect(cupTemperature(peak, 0)).toBe(peak);
    expect(cupTemperature(peak, 300)).toBeLessThan(peak);
    expect(cupTemperature(peak, 300)).toBeGreaterThan(AMBIENT_C);
  });
});

describe("solubility", () => {
  it("matches the tabulated points and interpolates", () => {
    expect(kno3Solubility(20)).toBeCloseTo(31.6, 5);
    expect(kno3Solubility(45)).toBeGreaterThan(63.9);
    expect(kno3Solubility(45)).toBeLessThan(85.5);
  });
  it("saturation temperature inverts solubility", () => {
    const t = saturationTemperature(5, 10); // 50 g per 100 g
    expect(kno3Solubility(t)).toBeCloseTo(50, 3);
    expect(t).toBeGreaterThan(30);
    expect(t).toBeLessThan(40);
  });
  it("crystals appear only after supercooling below the saturation temperature", () => {
    const t = saturationTemperature(5, 10);
    expect(solutionAt(5, 10, t + 5)).toBe("clear");
    expect(solutionAt(5, 10, t - 0.5)).toBe("clear");
    expect(solutionAt(5, 10, t - 2)).toBe("crystals");
  });
  it("too much salt never dissolves", () => {
    expect(solutionAt(30, 10, 100)).toBe("undissolved");
  });
});

describe("recrystallisation", () => {
  const sample = { totalG: 20, kno3Frac: 0.9 };
  it("sensible water volume gives good yield and pure crystals", () => {
    const r = recrystallise(sample, 12, 0);
    expect(r.undissolvedHotG).toBe(0);
    expect(r.yieldPercent).toBeGreaterThan(60);
    expect(r.purity).toBeCloseTo(1, 5);
  });
  it("too much water lowers the yield", () => {
    expect(recrystallise(sample, 60, 0).yieldPercent).toBeLessThan(recrystallise(sample, 12, 0).yieldPercent);
  });
  it("too little water leaves KNO3 undissolved and lets NaCl co-crystallise", () => {
    const r = recrystallise(sample, 4, 0);
    expect(r.undissolvedHotG).toBeGreaterThan(0);
    expect(r.purity).toBeLessThan(1);
  });
  it("cooling less loses yield", () => {
    expect(recrystallise(sample, 12, 30).yieldPercent).toBeLessThan(recrystallise(sample, 12, 0).yieldPercent);
  });
});
