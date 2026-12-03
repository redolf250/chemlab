import { describe, it, expect } from "vitest";
import {
  CATIONS, ANIONS, ANION_TESTS, SAMPLES, cationTest, anionTest, consistentCations, sampleCationMoles, sample,
  type CationReagent,
} from "../src";

const n = 0.0002; // mol cation in a 2 cm3 tube of 0.1 mol dm-3

describe("cation tests", () => {
  it("nothing visible before any reagent, and for tiny amounts", () => {
    expect(cationTest("Cu", "NaOH", n, 0).state).toBe("no-change");
    expect(cationTest("Cu", "NaOH", n, n * 0.05).state).toBe("no-change");
  });

  for (const c of CATIONS) {
    for (const reagent of ["NaOH", "NH3", "NaCl"] as CationReagent[]) {
      const r = reagent === "NaOH" ? c.naoh : reagent === "NH3" ? c.nh3 : c.nacl;
      it(`${c.formula} + ${reagent}`, () => {
        if (!r.ppt) {
          expect(cationTest(c.id, reagent, n, n * 20).state).toBe("no-change");
          return;
        }
        const few = cationTest(c.id, reagent, n, n * 0.5 * r.needEq!);
        expect(few.state).toBe("ppt-forming");
        expect(few.ppt).toBe(r.ppt);
        const enough = cationTest(c.id, reagent, n, n * 1.05 * r.needEq!);
        expect(enough.state).toBe("ppt");
        const excess = cationTest(c.id, reagent, n, n * 20);
        if (r.dissolveEq) {
          expect(excess.state).toBe("dissolved");
          expect(excess.solutionColour).toBe(r.excessColour);
        } else {
          expect(excess.state).toBe("ppt-insoluble");
        }
      });
    }
  }

  it("depends on the amount of cation, not a flag: same reagent, more cation, not yet in excess", () => {
    const reagent = n * 4; // enough to dissolve Zn(OH)2 for n, but not for 3n
    expect(cationTest("Zn", "NaOH", n, reagent).state).toBe("dissolved");
    expect(cationTest("Zn", "NaOH", 3 * n, reagent).state).not.toBe("dissolved");
  });
});

describe("distinguishing cations", () => {
  const obs = (id: Parameters<typeof cationTest>[0], reagent: CationReagent) => {
    const o = cationTest(id, reagent, n, n * 20);
    return { reagent, state: o.state, pptSeen: o.pptSeen };
  };

  it("the full NaOH + NH3 tests in excess identify every cation uniquely given the solution colour", () => {
    for (const c of CATIONS) {
      const ev = [obs(c.id, "NaOH"), obs(c.id, "NH3"), obs(c.id, "NaCl")];
      const got = consistentCations(ev, c.solutionColour);
      expect(got, c.formula).toEqual([c.id]);
    }
  });

  it("NaOH alone cannot separate Zn, Pb and Al", () => {
    const got = consistentCations([obs("Zn", "NaOH")]);
    expect(got.sort()).toEqual(["Al", "Pb", "Zn"].sort());
  });

  it("NH3 in excess then separates Zn from Pb and Al, and NaCl separates Pb from Al", () => {
    const got = consistentCations([obs("Zn", "NaOH"), obs("Zn", "NH3")]);
    expect(got).toEqual(["Zn"]);
    expect(consistentCations([obs("Pb", "NaOH"), obs("Pb", "NH3")]).sort()).toEqual(["Al", "Pb"]);
    expect(consistentCations([obs("Pb", "NaOH"), obs("Pb", "NH3"), obs("Pb", "NaCl")])).toEqual(["Pb"]);
  });

  it("a precipitate not yet in excess is not enough to claim insolubility", () => {
    const just = cationTest("Zn", "NaOH", n, n * 2.1);
    expect(just.state).toBe("ppt");
    const got = consistentCations([{ reagent: "NaOH", state: just.state, pptSeen: just.pptSeen }]);
    expect(got).toContain("Zn");
  });
});

describe("anion tests", () => {
  it("each anion is positive for exactly one test", () => {
    for (const a of ANIONS) {
      const positives = ANION_TESTS.filter((t) => anionTest(a.id, t).positive);
      expect(positives, a.formula).toHaveLength(1);
    }
  });
  it("each test is positive for exactly one anion", () => {
    for (const t of ANION_TESTS) {
      expect(ANIONS.filter((a) => anionTest(a.id, t).positive)).toHaveLength(1);
    }
  });
});

describe("samples", () => {
  it("cation moles follow the formula (Al2(SO4)3 has two Al per formula unit)", () => {
    expect(sampleCationMoles(sample("Al2SO4"))).toBeCloseTo(0.0004, 10);
    expect(sampleCationMoles(sample("CuSO4"))).toBeCloseTo(0.0002, 10);
  });
  it("every sample's cation and anion exist in the tables", () => {
    for (const s of SAMPLES) {
      expect(CATIONS.some((c) => c.id === s.cation)).toBe(true);
      expect(ANIONS.some((a) => a.id === s.anion)).toBe(true);
    }
  });
});
