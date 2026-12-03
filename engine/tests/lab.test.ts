import { describe, it, expect } from "vitest";
import {
  newLab, applyAction, totalMoles, totalVolumeCm3, solvePH, makeSolution, LabError,
} from "../src/index";

function setup() {
  let lab = newLab([
    { id: "burette", kind: "burette", capacityCm3: 50 },
    { id: "flask", kind: "conical-flask", capacityCm3: 250 },
  ]);
  lab = applyAction(lab, { type: "fill", vessel: "burette", solution: makeSolution("NaOH", 0.1, 50) }).state;
  lab = applyAction(lab, { type: "fill", vessel: "flask", solution: makeSolution("HCl", 0.1, 25) }).state;
  return lab;
}

describe("apparatus state", () => {
  it("dispensing conserves material and updates both vessels", () => {
    const lab = setup();
    const before = { v: totalVolumeCm3(lab), n: totalMoles(lab, "NaOH") };
    const { state } = applyAction(lab, { type: "dispense", from: "burette", to: "flask", volumeCm3: 10.05 });
    expect(totalVolumeCm3(state)).toBeCloseTo(before.v, 9);
    expect(totalMoles(state, "NaOH")).toBeCloseTo(before.n, 12);
    expect(state.vessels["burette"]!.contents.volumeCm3).toBeCloseTo(39.95, 9);
    expect(state.vessels["flask"]!.contents.volumeCm3).toBeCloseTo(35.05, 9);
  });

  it("rejects impossible transfers with an explanation", () => {
    const lab = setup();
    expect(() => applyAction(lab, { type: "dispense", from: "burette", to: "flask", volumeCm3: 60 }))
      .toThrow(LabError);
    expect(() => applyAction(lab, { type: "dispense", from: "flask", to: "burette", volumeCm3: 25 }))
      .toThrow(/capacity|overflow/i);
  });

  it("burette dispenses in 0.05 cm3 steps only", () => {
    const lab = setup();
    expect(() => applyAction(lab, { type: "dispense", from: "burette", to: "flask", volumeCm3: 0.03 }))
      .toThrow(/0\.05/);
  });
});

describe("observations and history", () => {
  it("indicator turns pink past the endpoint", () => {
    let lab = setup();
    lab = applyAction(lab, { type: "addIndicator", vessel: "flask", indicator: "phenolphthalein" }).state;
    lab = applyAction(lab, { type: "dispense", from: "burette", to: "flask", volumeCm3: 24.9 }).state;
    let r = applyAction(lab, { type: "dispense", from: "burette", to: "flask", volumeCm3: 0.05 });
    expect(r.observations.join(" ")).toMatch(/colourless/);
    r = applyAction(r.state, { type: "dispense", from: "burette", to: "flask", volumeCm3: 0.3 });
    expect(r.observations.join(" ")).toMatch(/pink/);
    expect(solvePH(r.state.vessels["flask"]!.contents)).toBeGreaterThan(10);
    expect(r.state.history.length).toBe(6); // 2 fills + indicator + 3 dispenses
  });

  it("is deterministic: replaying the same actions gives identical state", () => {
    const run = () => {
      let lab = setup();
      lab = applyAction(lab, { type: "dispense", from: "burette", to: "flask", volumeCm3: 12.5 }).state;
      return JSON.stringify(lab);
    };
    expect(run()).toBe(run());
  });
});

describe("emptying", () => {
  it("empties a vessel and clears its indicator", () => {
    let lab = setup();
    lab = applyAction(lab, { type: "addIndicator", vessel: "flask", indicator: "phenolphthalein" }).state;
    const { state } = applyAction(lab, { type: "empty", vessel: "flask" });
    expect(state.vessels["flask"]!.contents.volumeCm3).toBe(0);
    expect(state.vessels["flask"]!.indicator).toBeUndefined();
  });
});
