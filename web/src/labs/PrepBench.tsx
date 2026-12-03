import { useState } from "react";
import {
  newPrep, prepAction, prepConc, massNeeded, solid, stockVolumeNeeded, newHeat, heat, crucibleReading,
  waterOfCrystallisationX, anhydrousMolarMass, LabError,
  type PrepState, type PrepAction, type HeatState,
} from "@engine";
import { useStore } from "../store";
import { BenchStage } from "./BenchStage";

type Mode = "standard" | "dilution" | "water-cryst";
type Fb = { ok: boolean; text: string };

const MARK = 250;

function Flask({ cm3, mark, overshot }: { cm3: number; mark: number; overshot: boolean }) {
  const frac = Math.min(1.04, cm3 / mark);
  const top = 150, bottom = 250; // body bottom y; neck from 20 to 150
  const y = bottom - frac * (bottom - 60);
  return (
    <svg viewBox="0 0 160 280" width="150" height="260" aria-label="Volumetric flask">
      <path d="M68 18 V112 C30 130 24 160 24 200 C24 245 50 262 80 262 C110 262 136 245 136 200 C136 160 130 130 92 112 V18" fill="none" stroke="#9fb4c4" strokeWidth="3" />
      <clipPath id="vf"><path d="M69.5 18 V112 C32 130 26 160 26 200 C26 243 51 260 80 260 C109 260 134 243 134 200 C134 160 128 130 90.5 112 V18 Z" /></clipPath>
      <g clipPath="url(#vf)"><rect x="0" y={y} width="160" height="280" fill={overshot ? "#8fb9d9" : "#5aa9e6"} opacity="0.8" /></g>
      <line x1="60" x2="100" y1={60} y2={60} stroke="#f4a261" strokeWidth="2" />
      <text x="106" y="64" fontSize="11" fill="#f4a261">{mark} cm³ mark</text>
      <text x="80" y="240" textAnchor="middle" fontSize="12" fill="#0b1a2b" fontWeight="700">{cm3 ? `${cm3.toFixed(1)} cm³` : ""}</text>
      <rect x="0" y={top} width="0" height="0" />
    </svg>
  );
}

function usePrep(markCm3: number) {
  const [st, setSt] = useState<PrepState>(() => newPrep(markCm3));
  const [error, setError] = useState("");
  const act = (a: PrepAction) => {
    try { setSt(prepAction(st, a)); setError(""); } catch (e) { setError(e instanceof LabError ? e.message : String(e)); }
  };
  const reset = () => { setSt(newPrep(markCm3)); setError(""); };
  return { st, act, error, reset };
}

function Log({ lines, error }: { lines: string[]; error: string }) {
  return (
    <div className="card">
      <h3>Observations</h3>
      {error && <div className="error">{error}</div>}
      {lines.length === 0 ? <p className="hint">Nothing yet.</p> : lines.slice(0, 6).map((l, i) => <div key={i} className={i ? "old" : ""}>{l}</div>)}
    </div>
  );
}

/* ----------------------------- standard solution ----------------------------- */

function Standard() {
  const addReport = useStore((s) => s.addReport);
  const { st, act, error, reset } = usePrep(MARK);
  const na = solid("Na2CO3");
  const [calc, setCalc] = useState("");
  const [mass, setMass] = useState("");
  const [water, setWater] = useState("100");
  const [reported, setReported] = useState("");

  const submit = () => {
    const fb: Fb[] = [];
    let score = 0;
    const add = (ok: boolean, good: string, bad: string) => { if (ok) score++; fb.push({ ok, text: ok ? good : bad }); };
    const need = massNeeded(na, 0.1, MARK);
    const c = Number(calc);
    add(calc !== "" && Math.abs(c - need) <= 0.02, `Calculated mass ${c} g is correct (n = CV, m = n × M = ${need.toFixed(2)} g).`, `The mass needed is ${need.toFixed(2)} g (0.100 × 0.250 × 105.99).${calc ? ` You calculated ${calc}.` : ""}`);
    add(st.weighedG !== null && Math.abs(st.weighedG - need) <= 0.05, "You weighed the correct mass to two decimal places.", st.weighedG === null ? "You never weighed the solid." : `You weighed ${st.weighedG} g; about ${need.toFixed(2)} g was needed.`);
    add(st.dissolved, "You dissolved the solid in a beaker before transferring.", "You did not dissolve the solid in a beaker first. Dry solid sticks in the funnel and dissolves slowly in the flask.");
    add(st.rinses >= 3, `You rinsed the beaker and funnel ${st.rinses} times.`, `You rinsed ${st.rinses} time(s). Rinse at least three times so no solute is left behind.`);
    add(Math.abs(st.flaskCm3 - MARK) <= 0.1 && !st.overshot, "The meniscus is on the mark.", st.overshot ? "You went past the mark, so the solution is too dilute." : "The flask is not made up to the mark.");
    const actual = prepConc(st);
    const rep = Number(reported);
    add(reported !== "" && actual > 0 && Math.abs(rep - actual) / actual <= 0.015, `Your reported concentration ${rep} mol dm⁻³ matches the solution you made (${actual.toFixed(4)} mol dm⁻³).`, `The solution you made is ${actual.toFixed(4)} mol dm⁻³.${reported ? ` You reported ${reported}.` : " No concentration reported."}`);
    addReport({ experiment: "standard", title: "Preparing a standard solution", detail: `250 cm³ of 0.100 mol dm⁻³ Na₂CO₃`, score, outOf: 6, feedback: fb });
  };

  return (
    <div className="prep">
      <div>
        <h1>Preparing a standard solution</h1>
        <BenchStage spec={{ kind: "vflask", frac: st.flaskCm3 / MARK, overshoot: st.overshot, grams: st.weighedG, beaker: st.dissolved && !st.transferred ? 0.5 : 0 }} />
        <p className="sub">Prepare <b>250 cm³ of 0.100 mol dm⁻³ sodium carbonate</b> (M = {na.molarMass} g mol⁻¹) in a volumetric flask.</p>
        <div className="card">
          <h3>1 · Calculate</h3>
          <label>Mass of Na₂CO₃ needed / g <input value={calc} inputMode="decimal" onChange={(e) => setCalc(e.target.value)} /></label>
        </div>
        <div className="card">
          <h3>2 · Weigh (balance reads to 0.01 g)</h3>
          <div className="reagent"><input value={mass} inputMode="decimal" onChange={(e) => setMass(e.target.value)} placeholder="mass / g" /><button onClick={() => act({ type: "weigh", solidId: "Na2CO3", massG: Number(mass) })}>Weigh solid</button>
            <b>{st.weighedG === null ? "–" : `${st.weighedG.toFixed(2)} g`}</b></div>
        </div>
        <div className="card">
          <h3>3 · Dissolve, transfer, rinse</h3>
          <div className="reagent">
            <input style={{ width: 70 }} value={water} inputMode="decimal" onChange={(e) => setWater(e.target.value)} /> cm³ water
            <button onClick={() => act({ type: "dissolve", waterCm3: Number(water) })}>Dissolve in beaker</button>
            <button onClick={() => act({ type: "transfer" })}>Transfer to flask</button>
            <button onClick={() => act({ type: "rinse" })}>Rinse beaker and funnel (10 cm³)</button>
          </div>
        </div>
        <div className="card">
          <h3>4 · Make up to the mark</h3>
          <div className="reagent">
            {[50, 10, 1, 0.1].map((v) => <button key={v} onClick={() => act({ type: "fill", volumeCm3: v })}>+ {v} cm³{v === 0.1 ? " (dropper)" : ""}</button>)}
          </div>
        </div>
        <div className="card">
          <h3>5 · Report</h3>
          <label>Concentration of your solution / mol dm⁻³ <input value={reported} inputMode="decimal" onChange={(e) => setReported(e.target.value)} /></label>
          <div className="reagent"><button className="primary" onClick={submit}>Submit report</button><button onClick={reset}>Start again</button></div>
        </div>
      </div>
      <div className="side"><Flask cm3={st.flaskCm3} mark={MARK} overshot={st.overshot} /><Log lines={st.log} error={error} /></div>
    </div>
  );
}

/* --------------------------------- dilution --------------------------------- */

function Dilution() {
  const addReport = useStore((s) => s.addReport);
  const { st, act, error, reset } = usePrep(MARK);
  const [calc, setCalc] = useState("");
  const [used, setUsed] = useState<number[]>([]);
  const STOCK = 0.2, TARGET = 0.04;

  const pipette = (v: number) => {
    const before = st.flaskCm3;
    act({ type: "pipette", stockConc: STOCK, stockSolidId: "NaCl", volumeCm3: v });
    if (before + v <= MARK + 0.1) setUsed((u) => [...u, v]);
  };

  const submit = () => {
    const fb: Fb[] = [];
    let score = 0;
    const add = (ok: boolean, good: string, bad: string) => { if (ok) score++; fb.push({ ok, text: ok ? good : bad }); };
    const need = stockVolumeNeeded(STOCK, TARGET, MARK);
    const c = Number(calc);
    add(calc !== "" && Math.abs(c - need) <= 0.1, `${need.toFixed(1)} cm³ of stock is needed (C₁V₁ = C₂V₂). Correct.`, `C₁V₁ = C₂V₂ gives V₁ = 0.0400 × 250 / 0.200 = ${need.toFixed(1)} cm³.${calc ? ` You calculated ${calc}.` : ""}`);
    const delivered = used.reduce((a, b) => a + b, 0);
    add(Math.abs(delivered - need) <= 0.1, `You delivered ${delivered} cm³ of stock.`, `You delivered ${delivered} cm³ of stock; ${need.toFixed(1)} cm³ was needed.`);
    add(Math.abs(st.flaskCm3 - MARK) <= 0.1 && !st.overshot, "The meniscus is on the mark.", st.overshot ? "You went past the mark." : "The flask is not made up to the mark.");
    const actual = prepConc(st);
    add(actual > 0 && Math.abs(actual - TARGET) / TARGET <= 0.01, `Final concentration ${actual.toFixed(4)} mol dm⁻³ is within 1 % of the target.`, `Final concentration ${actual.toFixed(4)} mol dm⁻³ is not within 1 % of ${TARGET}.`);
    addReport({ experiment: "dilution", title: "Dilution of solutions", detail: "250 cm³ of 0.0400 mol dm⁻³ from 0.200 mol dm⁻³ stock", score, outOf: 4, feedback: fb });
  };

  return (
    <div className="prep">
      <div>
        <h1>Dilution of solutions</h1>
        <BenchStage spec={{ kind: "vflask", frac: st.flaskCm3 / MARK, overshoot: st.overshot, grams: null, beaker: 0 }} />
        <p className="sub">Make <b>250 cm³ of 0.0400 mol dm⁻³</b> sodium chloride from a <b>0.200 mol dm⁻³</b> stock solution, using pipettes and a 250 cm³ volumetric flask.</p>
        <div className="card"><h3>1 · Calculate</h3>
          <label>Volume of stock needed / cm³ <input value={calc} inputMode="decimal" onChange={(e) => setCalc(e.target.value)} /></label></div>
        <div className="card"><h3>2 · Pipette the stock</h3>
          <div className="reagent">{[5, 10, 20, 25, 50].map((v) => <button key={v} onClick={() => pipette(v)}>{v} cm³ pipette</button>)}</div>
          <p className="hint">Delivered so far: {used.reduce((a, b) => a + b, 0)} cm³</p></div>
        <div className="card"><h3>3 · Make up to the mark</h3>
          <div className="reagent">{[100, 50, 10, 1, 0.1].map((v) => <button key={v} onClick={() => act({ type: "fill", volumeCm3: v })}>+ {v} cm³</button>)}</div></div>
        <div className="reagent"><button className="primary" onClick={submit}>Submit report</button><button onClick={() => { reset(); setUsed([]); }}>Start again</button></div>
      </div>
      <div className="side"><Flask cm3={st.flaskCm3} mark={MARK} overshot={st.overshot} /><Log lines={st.log} error={error} /></div>
    </div>
  );
}

/* ---------------------------- water of crystallisation ---------------------------- */

const CRUCIBLE = 18.43;

function WaterOfCryst() {
  const addReport = useStore((s) => s.addReport);
  const cu = solid("CuSO4");
  const [h, setH] = useState<HeatState | null>(null);
  const [mass, setMass] = useState("2.50");
  const [readings, setReadings] = useState<{ label: string; g: number }[]>([]);
  const [msg, setMsg] = useState("");
  const [xAns, setXAns] = useState("");
  const weigh = (label: string, state: HeatState) => setReadings((r) => [...r, { label, g: crucibleReading(state) }]);

  const start = () => {
    try {
      const st = newHeat("CuSO4", Number(mass), CRUCIBLE);
      setH(st); setReadings([{ label: "Empty crucible", g: CRUCIBLE }, { label: "Crucible + hydrated salt", g: crucibleReading(st) }]); setMsg("");
    } catch (e) { setMsg(e instanceof LabError ? e.message : String(e)); }
  };
  const [burning, setBurning] = useState(false);
  const warm = (m: number) => {
    if (!h) return;
    setBurning(true); window.setTimeout(() => setBurning(false), 1800);
    const nh = heat(h, m);
    setH(nh);
    setMsg(nh.waterLeft > 0.5 ? "The blue crystals are turning white at the edges." : nh.waterLeft > 0.05 ? "Most of the solid is white. A little blue remains." : "The solid is white and no more steam is seen.");
  };

  const weighings = readings.slice(2);
  const constant = weighings.length >= 2 && Math.abs(weighings[weighings.length - 1]!.g - weighings[weighings.length - 2]!.g) <= 0.01;

  const submit = () => {
    if (!h) { setMsg("Weigh in some hydrated salt first."); return; }
    const fb: Fb[] = [];
    let score = 0;
    const add = (ok: boolean, good: string, bad: string) => { if (ok) score++; fb.push({ ok, text: ok ? good : bad }); };
    add(constant, "You heated to constant mass (two consecutive weighings agree within 0.01 g).", "You did not heat to constant mass. Heat, cool and reweigh until two readings agree.");
    const last = weighings[weighings.length - 1];
    const anh = last ? last.g - CRUCIBLE : 0;
    const xCalc = last ? waterOfCrystallisationX(h.hydrateG, anh, anhydrousMolarMass(cu)) : 0;
    const x = Number(xAns);
    add(xAns !== "" && last !== undefined && Math.abs(x - xCalc) <= 0.3, `Your x = ${x} matches your data (x = ${xCalc.toFixed(2)}).`, `Your data give x = ${xCalc.toFixed(2)}.${xAns ? ` You wrote ${xAns}.` : " No value of x given."}`);
    add(constant && Math.round(xCalc) === 5, "The formula is CuSO₄·5H₂O.", constant ? `Your x rounds to ${Math.round(xCalc)}, not 5. Check your weighings.` : "Because you did not reach constant mass, x is too small (some water was left in).");
    addReport({ experiment: "water-cryst", title: "Water of crystallisation", detail: "Hydrated copper(II) sulphate", score, outOf: 3, feedback: fb });
  };

  return (
    <div className="prep">
      <div>
        <h1>Water of crystallisation</h1>
        <BenchStage spec={{ kind: "crucible", power: burning ? 400 : 0, waterLeft: h?.waterLeft ?? 1 }} />
        <p className="sub">Heat hydrated copper(II) sulphate to find the value of <b>x</b> in CuSO₄·xH₂O. A_r: Cu 63.5, S 32, O 16, H 1.</p>
        <div className="card"><h3>1 · Weigh in the salt</h3>
          <div className="reagent"><input value={mass} inputMode="decimal" onChange={(e) => setMass(e.target.value)} /> g of CuSO₄·xH₂O <button onClick={start}>Weigh crucible and salt</button></div></div>
        <div className="card"><h3>2 · Heat strongly, cool, reweigh</h3>
          <div className="reagent">
            <button disabled={!h} onClick={() => warm(1)}>Heat 1 minute</button>
            <button disabled={!h} onClick={() => warm(3)}>Heat 3 minutes</button>
            <button disabled={!h} onClick={() => h && weigh(`Weighing ${weighings.length + 1}`, h)}>Cool and weigh</button>
          </div>
          {msg && <p className="hint">{msg}</p>}</div>
        <div className="card"><h3>Readings</h3>
          <table className="chemtable"><tbody>{readings.map((r, i) => <tr key={i}><td>{r.label}</td><td>{r.g.toFixed(2)} g</td></tr>)}</tbody></table></div>
        <div className="card"><h3>3 · Conclusion</h3>
          <label>Value of x <input style={{ width: 80 }} value={xAns} inputMode="decimal" onChange={(e) => setXAns(e.target.value)} /></label>
          <div className="reagent"><button className="primary" onClick={submit}>Submit report</button></div></div>
      </div>
    </div>
  );
}

export function PrepBench({ mode }: { mode: Mode }) {
  if (mode === "standard") return <Standard key="s" />;
  if (mode === "dilution") return <Dilution key="d" />;
  return <WaterOfCryst key="w" />;
}
