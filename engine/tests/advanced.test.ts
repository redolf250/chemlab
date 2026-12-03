import { describe, it, expect } from "vitest";
import {
  GASES, GAS_TESTS, COLLECTIONS, RECIPES, gasTest, prepareGas, jarIsPure, collectionEfficiency, gas,
  electrolyse, FARADAY, cell, CELL_METALS, E0, halfCellPotential,
  thiosulphateTime, marbleVolume, marbleRateConstant, feScnComplexMoles, newFeScn, feScnApply, feScnIntensity, FESCN_ACTIONS,
  newCobalt, cobaltApply, cobaltFractionBlue, COBALT_ACTIONS,
  ORGANICS, ORGANIC_TESTS, organicTest, esterify, redoxEquivalenceCm3, redoxState, residueMass, dissolvedSalt, crystalsRecovered,
} from "../src";

describe("gases", () => {
  it("each gas passes exactly one test positively", () => {
    for (const g of GASES) expect(GAS_TESTS.filter((t) => gasTest(g.id, t).positive), g.formula).toHaveLength(1);
  });
  it("each test is positive for exactly one gas", () => {
    for (const t of GAS_TESTS) expect(GASES.filter((g) => gasTest(g.id, t).positive), t).toHaveLength(1);
  });
  it("every working recipe collects a pure jar by the right method", () => {
    const right: Record<string, string> = { H2: "over water", O2: "over water", CO2: "downward delivery", NH3: "upward delivery", Cl2: "downward delivery" };
    for (const r of RECIPES.filter((x) => x.gas)) {
      const p = prepareGas(r.id, r.needsHeat, right[r.gas!] as never);
      expect(jarIsPure(p), r.label).toBe(true);
    }
  });
  it("wrong collection methods fail for the physical reason", () => {
    expect(collectionEfficiency(gas("NH3"), "over water").eff).toBe(0);
    expect(collectionEfficiency(gas("H2"), "downward delivery").eff).toBeLessThan(0.1);
    expect(collectionEfficiency(gas("CO2"), "upward delivery").eff).toBeLessThan(0.1);
    expect(collectionEfficiency(gas("CO2"), "over water").eff).toBeLessThan(0.5);
  });
  it("distractor recipes make no gas, and heat-needing ones need heat", () => {
    expect(prepareGas("cu-hcl", false, "over water").produced).toBe(false);
    expect(prepareGas("h2o2", false, "over water").produced).toBe(false);
    expect(prepareGas("caco3-h2so4", false, "downward delivery").produced).toBe(false);
    expect(prepareGas("nh4cl-caoh", false, "upward delivery").produced).toBe(false);
    expect(prepareGas("nh4cl-caoh", true, "upward delivery").produced).toBe(true);
  });
  it("covers every collection method", () => { expect(COLLECTIONS).toHaveLength(3); });
});

describe("electrolysis", () => {
  it("copper deposited follows Faraday: 1 A for 600 s gives 0.197 g", () => {
    const r = electrolyse({ electrolyte: "CuSO4", electrodes: "carbon" }, 1, 600);
    expect(r.cathode.massGainG).toBeCloseTo((600 / (2 * FARADAY)) * 63.5, 8);
    expect(r.cathode.massGainG).toBeCloseTo(0.197, 3);
    expect(r.anode.product).toBe("oxygen");
  });
  it("copper electrodes: anode loses what the cathode gains", () => {
    const r = electrolyse({ electrolyte: "CuSO4", electrodes: "copper" }, 1, 600);
    expect(r.anode.massLossG).toBeCloseTo(r.cathode.massGainG, 10);
    expect(r.solution).toContain("blue colour stays");
  });
  it("acidified water gives H2 : O2 = 2 : 1 by volume", () => {
    const r = electrolyse({ electrolyte: "H2SO4", electrodes: "carbon" }, 1, 600);
    expect(r.cathode.gasCm3 / r.anode.gasCm3).toBeCloseTo(2, 8);
  });
  it("concentrated NaCl gives chlorine; dilute gives oxygen", () => {
    expect(electrolyse({ electrolyte: "NaClConc", electrodes: "carbon" }, 1, 60).anode.product).toBe("chlorine");
    expect(electrolyse({ electrolyte: "NaClDil", electrodes: "carbon" }, 1, 60).anode.product).toBe("oxygen");
  });
  it("rejects silly settings", () => {
    expect(() => electrolyse({ electrolyte: "CuSO4", electrodes: "carbon" }, 5, 60)).toThrow();
  });
});

describe("cells", () => {
  it("Zn/Cu at 1 mol/dm3 is 1.10 V with Zn the anode", () => {
    const r = cell("Zn", "Cu", 1, 1, true);
    expect(r.voltage).toBeCloseTo(1.1, 2);
    expect(r.anode).toBe("Zn");
    expect(r.cathode).toBe("Cu");
  });
  it("no salt bridge, no voltage", () => { expect(cell("Zn", "Cu", 1, 1, false).voltage).toBe(0); });
  it("diluting the cathode solution lowers the voltage", () => {
    expect(cell("Zn", "Cu", 1, 0.01, true).voltage).toBeLessThan(cell("Zn", "Cu", 1, 1, true).voltage);
  });
  it("every pair: anode is the more negative metal and voltage matches the E0 difference", () => {
    for (const a of CELL_METALS) for (const b of CELL_METALS) {
      if (a === b) continue;
      const r = cell(a, b, 1, 1, true);
      expect(E0[r.anode]).toBeLessThan(E0[r.cathode]);
      expect(r.voltage).toBeCloseTo(Math.abs(E0[a] - E0[b]), 2);
    }
    expect(halfCellPotential("Ag", 1)).toBe(0.8);
  });
});

describe("rates", () => {
  it("thiosulphate time is inversely proportional to concentration", () => {
    const t1 = thiosulphateTime(0.1, 25), t2 = thiosulphateTime(0.05, 25);
    expect(t2 / t1).toBeGreaterThan(1.9);
    expect(t2 / t1).toBeLessThan(2.1);
  });
  it("rate roughly doubles for each 10 C", () => {
    const r = thiosulphateTime(0.1, 25) / thiosulphateTime(0.1, 35);
    expect(r).toBeGreaterThan(1.85);
    expect(r).toBeLessThan(2.15);
  });
  it("powder is faster than lumps; gas volume rises and levels off", () => {
    expect(marbleRateConstant(1, "powder", 25)).toBeGreaterThan(marbleRateConstant(1, "lumps", 25));
    expect(marbleVolume(30, 1, "lumps", 25)).toBeLessThan(marbleVolume(300, 1, "lumps", 25));
    expect(marbleVolume(5000, 1, "lumps", 25)).toBeGreaterThan(58);
  });
});

describe("equilibrium", () => {
  it("adding Fe3+ or SCN- deepens the red; Ag+, OH- and water lighten it", () => {
    const s0 = newFeScn();
    const base = feScnIntensity(s0);
    expect(feScnIntensity(feScnApply(s0, "add Fe³⁺"))).toBeGreaterThan(base);
    expect(feScnIntensity(feScnApply(s0, "add SCN⁻"))).toBeGreaterThan(base);
    expect(feScnIntensity(feScnApply(s0, "add Ag⁺"))).toBeLessThan(base);
    expect(feScnIntensity(feScnApply(s0, "add OH⁻"))).toBeLessThan(base);
    expect(feScnIntensity(feScnApply(s0, "add water"))).toBeLessThan(base);
  });
  it("dilution shifts the position left (fewer moles of complex)", () => {
    const s0 = newFeScn();
    expect(feScnComplexMoles(feScnApply(s0, "add water"))).toBeLessThan(feScnComplexMoles(s0));
  });
  it("complex never exceeds the limiting reagent", () => {
    for (const a of FESCN_ACTIONS) { const s = feScnApply(newFeScn(), a); expect(feScnComplexMoles(s)).toBeLessThanOrEqual(Math.min(s.fe, s.scn) + 1e-12); }
  });
  it("cobalt chloride: heat, HCl -> blue; ice, water, Ag+ -> pink", () => {
    const s0 = newCobalt();
    const f0 = cobaltFractionBlue(s0);
    expect(f0).toBeCloseTo(0.5, 1);
    expect(cobaltFractionBlue(cobaltApply(s0, "heat"))).toBeGreaterThan(f0);
    expect(cobaltFractionBlue(cobaltApply(s0, "add conc. HCl"))).toBeGreaterThan(f0);
    expect(cobaltFractionBlue(cobaltApply(s0, "cool in ice"))).toBeLessThan(f0);
    expect(cobaltFractionBlue(cobaltApply(s0, "add water"))).toBeLessThan(f0);
    expect(cobaltFractionBlue(cobaltApply(s0, "add AgNO₃"))).toBeLessThan(f0);
    expect(COBALT_ACTIONS).toHaveLength(5);
  });
});

describe("organic", () => {
  it("every compound has a distinct pattern of results", () => {
    const sig = ORGANICS.map((o) => ORGANIC_TESTS.map((t) => organicTest(o.id, t)).join("|"));
    expect(new Set(sig).size).toBe(ORGANICS.length);
  });
  it("alkene decolourises bromine water; alkane does not", () => {
    expect(organicTest("hexene", "bromine water")).toContain("decolourised");
    expect(organicTest("hexane", "bromine water")).toContain("stays");
  });
});

describe("esterification", () => {
  it("about 1:1 in moles reaches roughly two thirds of the limiting reagent (K = 4)", () => {
    const eq = esterify(25.5, 20, true, 10000);
    expect(eq.yieldPercent).toBeGreaterThan(60);
    expect(eq.yieldPercent).toBeLessThan(75);
  });
  it("excess of one reagent increases the yield", () => {
    expect(esterify(10, 30, true, 1000).yieldPercent).toBeGreaterThan(esterify(10, 10, true, 1000).yieldPercent);
  });
  it("without catalyst almost nothing forms in practical time; with it more forms over time", () => {
    expect(esterify(10, 10, false, 60).yieldPercent).toBeLessThan(2);
    expect(esterify(10, 10, true, 60).yieldPercent).toBeGreaterThan(30);
    expect(esterify(10, 10, true, 10).yieldPercent).toBeLessThan(esterify(10, 10, true, 60).yieldPercent);
  });
});

describe("redox titration", () => {
  it("5Fe2+ : 1 MnO4-  and  5 C2O4 : 2 MnO4-", () => {
    expect(redoxEquivalenceCm3("Fe", 0.00125)).toBeCloseTo(12.5, 6);
    expect(redoxEquivalenceCm3("oxalate", 0.00125)).toBeCloseTo(25.0, 6);
  });
  it("colour sequence: decolourised, permanent pink at the endpoint, then purple", () => {
    const n = 0.0012; // equivalence 12.0 cm3
    expect(redoxState("Fe", n, 6, true, 25).endpoint).toBe(false);
    expect(redoxState("Fe", n, 12.05, true, 25).endpoint).toBe(true);
    expect(redoxState("Fe", n, 15, true, 25).overshoot).toBe(true);
  });
  it("unacidified gives brown MnO2 and a warning; cold oxalate is slow", () => {
    expect(redoxState("Fe", 0.0012, 5, false, 25).warning).toContain("acid");
    expect(redoxState("oxalate", 0.0012, 1, true, 20).warning).toContain("Warm");
    expect(redoxState("oxalate", 0.0012, 1, true, 65).warning).toBeNull();
  });
});

describe("sand and salt", () => {
  const m = { sandG: 6, saltG: 4 };
  it("too little water leaves salt in the residue unless washed", () => {
    expect(dissolvedSalt(m, 5)).toBeCloseTo(1.8, 8);
    expect(residueMass(m, 5, false)).toBeCloseTo(8.2, 8);
    expect(residueMass(m, 5, true)).toBe(6);
    expect(residueMass(m, 30, false)).toBe(6);
  });
  it("evaporating to dryness spits and loses salt; stopping early leaves salt in the mother liquor", () => {
    const early = crystalsRecovered(4, 6);
    const dry = crystalsRecovered(4, 0);
    expect(early.spat).toBe(false);
    expect(dry.spat).toBe(true);
    expect(dry.crystalsG).toBeLessThan(4);
    expect(early.crystalsG).toBeCloseTo(4 - 0.36 * 6, 8);
  });
});
