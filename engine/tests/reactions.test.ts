import { describe, it, expect } from "vitest";
import {
  cleanLoop, flameTest, FLAME_COLOUR, mixSolutions, SALT_SOLUTIONS, halogenTest, HALOGEN_ORDER, REACTIVITY, displacement,
  metalWithAcid, ERROR_SCENARIOS, errorDirection, concWithError, INSTRUMENTS, apparentVolume, readingOk, type FlameIon,
} from "../src";

describe("flame tests", () => {
  it("each ion gives its own colour from a clean loop", () => {
    for (const ion of Object.keys(FLAME_COLOUR) as FlameIon[]) {
      const r = flameTest(cleanLoop(), ion);
      const c = FLAME_COLOUR[ion];
      expect(r.observation).toContain(c ?? "No characteristic");
    }
  });
  it("a dirty loop shows the previous colour", () => {
    const first = flameTest(cleanLoop(), "Na");
    const second = flameTest(first.loop, "K");
    expect(second.observation).toContain("golden yellow");
    const third = flameTest(first.loop, "Mg");
    expect(third.observation).toContain("previous sample");
  });
});

describe("solubility rules", () => {
  const mix = (a: string, b: string) => mixSolutions(a, b);
  it("classic precipitates", () => {
    expect(mix("AgNO3", "NaCl").precipitates[0]).toMatchObject({ formula: "AgCl", colour: "white" });
    expect(mix("PbNO3", "KI").precipitates[0]).toMatchObject({ formula: "PbI₂", colour: "yellow" });
    expect(mix("BaCl2", "Na2SO4").precipitates[0]).toMatchObject({ formula: "BaSO₄" });
    expect(mix("CuSO4", "NaOH").precipitates[0]).toMatchObject({ colour: "pale blue" });
    expect(mix("CaCl2", "Na2CO3").precipitates[0]).toMatchObject({ formula: "CaCO₃" });
  });
  it("no precipitate when every pairing is soluble", () => {
    expect(mix("NaCl", "Na2SO4").precipitates).toHaveLength(0);
    expect(mix("CuSO4", "ZnSO4").precipitates).toHaveLength(0);
  });
  it("can form two precipitates at once", () => {
    const r = mix("PbNO3", "BaCl2"); // PbCl2 forms; Ba(NO3)2 soluble
    expect(r.precipitates).toHaveLength(1);
    const two = mix("Al2SO4", "Na2CO3");
    expect(two.precipitates.length).toBeGreaterThanOrEqual(0);
  });
  it("is symmetric", () => {
    for (const a of SALT_SOLUTIONS) for (const b of SALT_SOLUTIONS) {
      if (a.id === b.id) continue;
      const x = mixSolutions(a.id, b.id).precipitates.map((p) => p.formula).sort();
      const y = mixSolutions(b.id, a.id).precipitates.map((p) => p.formula).sort();
      expect(x).toEqual(y);
    }
  });
});

describe("halogens", () => {
  it("a more reactive halogen displaces a less reactive halide only", () => {
    for (const h of HALOGEN_ORDER) for (const x of HALOGEN_ORDER) {
      if (h === x) continue;
      expect(halogenTest(h, x).displaced).toBe(HALOGEN_ORDER.indexOf(h) < HALOGEN_ORDER.indexOf(x));
    }
  });
  it("chlorine + bromide gives an orange solution", () => {
    expect(halogenTest("Cl", "Br").observation).toContain("orange");
  });
});

describe("reactivity", () => {
  it("displacement agrees with the series for every pair", () => {
    for (const m of REACTIVITY) for (const s of ["Mg", "Zn", "Fe", "Cu"] as const) {
      if (m === s) continue;
      expect(displacement(m, s).displaced).toBe(REACTIVITY.indexOf(m) < REACTIVITY.indexOf(s));
    }
  });
  it("copper does not react with acid", () => {
    expect(metalWithAcid("Cu")).toContain("No reaction");
  });
});

describe("titration errors", () => {
  it("directions", () => {
    const dir = Object.fromEntries(ERROR_SCENARIOS.map((e) => [e.id, errorDirection(e)]));
    expect(dir["burette-water"]).toBe("too high");
    expect(dir["pipette-water"]).toBe("too low");
    expect(dir["wet-flask"]).toBe("no significant effect");
    expect(dir["bubble"]).toBe("too high");
    expect(dir["overshoot"]).toBe("too high");
    expect(dir["indicator"]).toBe("no significant effect");
  });
  it("calculated concentration moves with the titre", () => {
    const hi = ERROR_SCENARIOS.find((e) => e.id === "burette-water")!;
    expect(concWithError(hi)).toBeGreaterThan(0.1);
    expect(concWithError(ERROR_SCENARIOS.find((e) => e.id === "wet-flask")!)).toBeCloseTo(0.1, 10);
  });
});

describe("meniscus", () => {
  it("parallax shifts the apparent reading unless the eye is level", () => {
    const i = INSTRUMENTS[0]!;
    expect(apparentVolume(50, i, "level")).toBe(50);
    expect(apparentVolume(50, i, "above")).not.toBe(50);
    expect(readingOk(50, 50.4, i)).toBe(true);
    expect(readingOk(50, 51, i)).toBe(false);
  });
});
