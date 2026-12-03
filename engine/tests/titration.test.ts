import { describe, it, expect } from "vitest";
import {
  makeSolution, mix, solvePH, getIndicator, indicatorColour,
  titrationJump, isIndicatorSuitable,
} from "../src/index";

const jump = (acid: string, base: string, eq = 25) =>
  titrationJump(makeSolution(acid, 0.1, 25), makeSolution(base, 0.1, 1000), eq, 0.05);

describe("indicator colours", () => {
  it("phenolphthalein is colourless in acid and pink past the endpoint", () => {
    const pp = getIndicator("phenolphthalein");
    expect(indicatorColour(pp, 2)).toBe("colourless");
    expect(indicatorColour(pp, 10.776)).toBe("pink");
  });
  it("methyl orange is red in acid and yellow in alkali", () => {
    const mo = getIndicator("methyl orange");
    expect(indicatorColour(mo, 2)).toBe("red");
    expect(indicatorColour(mo, 7)).toBe("yellow");
  });
});

describe("indicator suitability (scenario 4: wrong indicator is explained)", () => {
  it("strong acid / strong base: methyl orange and phenolphthalein both suitable", () => {
    const j = jump("HCl", "NaOH");
    expect(isIndicatorSuitable(getIndicator("methyl orange"), j).suitable).toBe(true);
    expect(isIndicatorSuitable(getIndicator("phenolphthalein"), j).suitable).toBe(true);
  });
  it("weak acid / strong base: phenolphthalein suitable, methyl orange not", () => {
    const j = jump("CH3COOH", "NaOH");
    expect(isIndicatorSuitable(getIndicator("phenolphthalein"), j).suitable).toBe(true);
    const mo = isIndicatorSuitable(getIndicator("methyl orange"), j);
    expect(mo.suitable).toBe(false);
    expect(mo.explanation).toMatch(/methyl orange/i);
    expect(mo.explanation).toMatch(/equivalence|sharp|vertical|range/i);
  });
});

describe("overshoot", () => {
  it("one drop before the endpoint is colourless, 0.30 cm3 past it is pink", () => {
    const flask = makeSolution("HCl", 0.1, 25);
    const base = (v: number) => makeSolution("NaOH", 0.1, v);
    const pp = getIndicator("phenolphthalein");
    expect(indicatorColour(pp, solvePH(mix(flask, base(24.95))))).toBe("colourless");
    expect(indicatorColour(pp, solvePH(mix(flask, base(25.3))))).toBe("pink");
  });
});
