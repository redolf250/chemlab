import { useMemo, useState } from "react";
import {
  newWater, heatWater, thermometer, neutralisation, cupTemperature, enthalpyFromRise, saturationTemperature,
  solutionAt, recrystallise, kno3Solubility, LabError, C_WATER,
  type WaterState, type NeutAcid,
} from "@engine";
import { useStore } from "../store";
import { BenchStage } from "./BenchStage";

type Mode = "heating-temp" | "neutralisation-heat" | "solubility-curve" | "recrystal";
type Fb = { ok: boolean; text: string };
interface Pt { x: number; y: number }

export function Chart({ pts, xLabel, yLabel, yMin, yMax, xMax, extra }: { pts: Pt[]; xLabel: string; yLabel: string; yMin: number; yMax: number; xMax: number; extra?: Pt[] }) {
  const W = 520, H = 260, L = 44, B = 36;
  const x = (v: number) => L + (v / xMax) * (W - L - 12);
  const y = (v: number) => H - B - ((v - yMin) / (yMax - yMin)) * (H - B - 12);
  const ticks = 5;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="curve" role="img" aria-label={`${yLabel} against ${xLabel}`}>
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const v = yMin + ((yMax - yMin) * i) / ticks;
        return <g key={i}><line x1={L} x2={W - 12} y1={y(v)} y2={y(v)} stroke="#2a3a4a" /><text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="10" fill="#9fb4c4">{v.toFixed(0)}</text></g>;
      })}
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const v = (xMax * i) / ticks;
        return <text key={i} x={x(v)} y={H - B + 14} textAnchor="middle" fontSize="10" fill="#9fb4c4">{v.toFixed(0)}</text>;
      })}
      {extra && extra.length > 1 && <path d={extra.map((p, i) => `${i ? "L" : "M"}${x(p.x)} ${y(p.y)}`).join(" ")} fill="none" stroke="#7bdcb5" strokeDasharray="4 3" />}
      {pts.length > 1 && <path d={[...pts].sort((a, b) => a.x - b.x).map((p, i) => `${i ? "L" : "M"}${x(p.x).toFixed(1)} ${y(p.y).toFixed(1)}`).join(" ")} fill="none" stroke="#5aa9e6" strokeWidth="1.5" />}
      {pts.map((p, i) => <circle key={i} cx={x(p.x)} cy={y(p.y)} r="3.5" fill="#f4a261" />)}
      <text x={W / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="#9fb4c4">{xLabel}</text>
      <text x={12} y={H / 2} fontSize="11" fill="#9fb4c4" transform={`rotate(-90 12 ${H / 2})`} textAnchor="middle">{yLabel}</text>
    </svg>
  );
}

const err = (e: unknown) => (e instanceof LabError ? e.message : String(e));
const FLAMES = [["Off", 0], ["Low", 250], ["Medium", 400], ["High", 600]] as const;

/* ----------------------------- heating curve ----------------------------- */

function HeatingCurve() {
  const addReport = useStore((s) => s.addReport);
  const [w, setW] = useState<WaterState>(() => newWater(200));
  const [power, setPower] = useState(400);
  const [rows, setRows] = useState<{ t: number; T: number }[]>([]);
  const [msg, setMsg] = useState("");
  const [bp, setBp] = useState("");
  const [why, setWhy] = useState("");

  const [burning, setBurning] = useState(false);
  const heat = (s: number) => { try { setW(heatWater(w, s, power)); setMsg(""); setBurning(true); window.setTimeout(() => setBurning(false), 1800); } catch (e) { setMsg(err(e)); } };
  const read = () => setRows((r) => [...r, { t: w.seconds, T: thermometer(w.tempC) }]);

  const submit = () => {
    const fb: Fb[] = [];
    let score = 0;
    const add = (ok: boolean, good: string, bad: string) => { if (ok) score++; fb.push({ ok, text: ok ? good : bad }); };
    add(rows.length >= 8, `You recorded ${rows.length} readings.`, `You recorded ${rows.length} readings. Take at least 8 so the shape of the curve is clear.`);
    const plateau = rows.filter((r) => r.T >= 99);
    add(plateau.length >= 3, "You kept recording while the water boiled, so the plateau shows.", "Keep heating and recording for a few readings after the water starts to boil so the flat part appears.");
    const b = Number(bp);
    add(bp !== "" && Math.abs(b - 100) <= 1.5, `Boiling point ${b} °C is correct (100 °C at normal pressure).`, `The temperature levels off at 100 °C.${bp ? ` You wrote ${bp}.` : " No boiling point given."}`);
    add(/energy|latent|bond|force|attract/i.test(why), "Good explanation: the heat energy is used to overcome forces between molecules, not to raise the temperature.", "Explain why the temperature stays constant while the water boils (think about what the heat energy is doing).");
    addReport({ experiment: "heating-temp", title: "Heating and temperature measurement", detail: "Heating curve of water", score, outOf: 4, feedback: fb });
  };

  return (
    <div className="prep">
      <div>
        <h1>Heating and temperature measurement</h1>
        <p className="sub">Heat 200 g of water in a beaker. Record the temperature every 30 s, and keep going after it boils.</p>
        <BenchStage spec={{ kind: "heat", power: burning ? power : 0, tempC: w.tempC, massG: w.massG }} />
        <div className="card"><h3>Burner</h3>
          <div className="reagent">{FLAMES.map(([n, p]) => <button key={n} className={power === p ? "on" : ""} onClick={() => setPower(p)}>{n} flame</button>)}</div></div>
        <div className="card"><h3>Heat</h3>
          <div className="reagent"><button onClick={() => heat(30)}>Heat 30 s</button><button onClick={() => heat(120)}>Heat 2 min</button>
            <button onClick={read}>Read thermometer and record</button></div>
          {msg && <div className="error">{msg}</div>}
          <p className="hint">Time {w.seconds} s · thermometer {thermometer(w.tempC).toFixed(1)} °C · water left {w.massG.toFixed(0)} g{w.tempC >= 100 ? " · bubbling vigorously" : ""}</p></div>
        <Chart pts={rows.map((r) => ({ x: r.t, y: r.T }))} xLabel="Time / s" yLabel="Temperature / °C" yMin={0} yMax={110} xMax={Math.max(600, ...rows.map((r) => r.t))} />
        <div className="card"><h3>Conclusion</h3>
          <label>Boiling point of water / °C <input value={bp} inputMode="decimal" onChange={(e) => setBp(e.target.value)} /></label>
          <label style={{ display: "block", marginTop: 8 }}>Why does the temperature stay constant while boiling?<br />
            <textarea rows={3} style={{ width: "100%" }} value={why} onChange={(e) => setWhy(e.target.value)} /></label>
          <div className="reagent"><button className="primary" onClick={submit}>Submit report</button>
            <button onClick={() => { setW(newWater(200)); setRows([]); setMsg(""); }}>Start again</button></div></div>
      </div>
    </div>
  );
}

/* ----------------------------- neutralisation ----------------------------- */

function Neutralisation() {
  const addReport = useStore((s) => s.addReport);
  const [acid, setAcid] = useState<NeutAcid>("HCl");
  const [mixedAt, setMixedAt] = useState<number | null>(null);
  const [clock, setClock] = useState(0);
  const [rows, setRows] = useState<{ t: number; T: number }[]>([]);
  const [dT, setDT] = useState("");
  const [dH, setDH] = useState("");

  const res = useMemo(() => neutralisation({ acid, acidConc: 1, acidCm3: 50, baseConc: 1, baseCm3: 50, tInitial: 25 }), [acid]);
  const tNow = mixedAt === null ? 25 : cupTemperature(res.tPeak, clock - mixedAt);
  const reading = Math.round(tNow * 10) / 10;
  const reset = (a: NeutAcid = acid) => { setAcid(a); setMixedAt(null); setClock(0); setRows([]); setDT(""); setDH(""); };

  const tick = () => { setClock((c) => c + 30); };
  const record = () => setRows((r) => [...r, { t: clock, T: reading }]);
  const mix = () => { if (mixedAt !== null) return; setMixedAt(clock); };

  const before = rows.filter((r) => mixedAt !== null && r.t < mixedAt);
  const after = rows.filter((r) => mixedAt !== null && r.t >= mixedAt);

  // extrapolation line of the cooling part back to mixing time (least squares)
  const fit = useMemo(() => {
    if (after.length < 3 || mixedAt === null) return null;
    const n = after.length, mx = after.reduce((s, r) => s + r.t, 0) / n, my = after.reduce((s, r) => s + r.T, 0) / n;
    const sxx = after.reduce((s, r) => s + (r.t - mx) ** 2, 0), sxy = after.reduce((s, r) => s + (r.t - mx) * (r.T - my), 0);
    if (!sxx) return null;
    const m = sxy / sxx, c = my - m * mx;
    return { m, c, atMix: m * mixedAt + c };
  }, [after, mixedAt]);

  const submit = () => {
    const fb: Fb[] = [];
    let score = 0;
    const add = (ok: boolean, good: string, bad: string) => { if (ok) score++; fb.push({ ok, text: ok ? good : bad }); };
    add(before.length >= 3, `You recorded the starting temperature ${before.length} times before mixing.`, "Record the temperature of the acid for at least 3 readings before adding the alkali.");
    add(after.length >= 6, `You recorded ${after.length} readings after mixing.`, "Keep recording for at least 6 readings after mixing so the cooling trend is clear.");
    const t = Number(dT);
    add(dT !== "" && Math.abs(t - res.deltaT) <= 0.5, `Your temperature rise ${t} °C is correct (${res.deltaT.toFixed(1)} °C after correcting for cooling).`, `The corrected temperature rise is ${res.deltaT.toFixed(1)} °C. Extrapolate the cooling line back to the time of mixing.${dT ? ` You wrote ${dT}.` : ""}`);
    const h = Number(dH);
    const mine = dT !== "" ? enthalpyFromRise(t, 100, res.molesWater) : NaN;
    add(dH !== "" && dT !== "" && Math.abs(h - mine) <= 1.5, "Your ΔH follows from your temperature rise (ΔH = −mcΔT ÷ n).", `With your ΔT, ΔH = −(100 × ${C_WATER} × ΔT) ÷ ${res.molesWater} = ${isNaN(mine) ? "?" : mine.toFixed(1)} kJ mol⁻¹. Check units (J to kJ) and the sign.`);
    add(dH !== "" && h < 0 && Math.abs(h - (-(res.deltaT * 100 * C_WATER) / res.molesWater / 1000)) <= 2.5, "ΔH is negative: the reaction is exothermic, and it matches the expected value.", `ΔH should be negative (exothermic) and close to ${enthalpyFromRise(res.deltaT, 100, res.molesWater).toFixed(1)} kJ mol⁻¹.`);
    addReport({ experiment: "neutralisation-heat", title: "Heat of neutralisation", detail: acid === "HCl" ? "HCl + NaOH" : "CH₃COOH + NaOH", score, outOf: 5, feedback: fb });
  };

  const pts = rows.map((r) => ({ x: r.t, y: r.T }));
  const extra = fit && mixedAt !== null ? [{ x: mixedAt, y: fit.atMix }, { x: Math.max(...rows.map((r) => r.t)), y: fit.m * Math.max(...rows.map((r) => r.t)) + fit.c }] : undefined;

  return (
    <div className="prep">
      <div>
        <h1>Heat of neutralisation</h1>
        <p className="sub">50 cm³ of 1.0 mol dm⁻³ acid in a lidded polystyrene cup; 50 cm³ of 1.0 mol dm⁻³ NaOH to be added. Density 1.0 g cm⁻³, c = {C_WATER} J g⁻¹ K⁻¹.</p>
        <BenchStage spec={{ kind: "cup", tempC: tNow, mixed: mixedAt !== null }} />
        <div className="card"><h3>Acid</h3>
          <div className="reagent">{(["HCl", "CH3COOH"] as NeutAcid[]).map((a) => <button key={a} className={acid === a ? "on" : ""} onClick={() => reset(a)}>{a === "HCl" ? "HCl" : "CH₃COOH"}</button>)}</div></div>
        <div className="card"><h3>Procedure</h3>
          <div className="reagent"><button onClick={record}>Record temperature</button><button onClick={tick}>Wait 30 s</button>
            <button disabled={mixedAt !== null || before.length === 0} onClick={mix}>Add the NaOH and stir</button></div>
          <p className="hint">Time {clock} s · thermometer {reading.toFixed(1)} °C {mixedAt !== null ? `· mixed at ${mixedAt} s` : "· not mixed yet"}</p></div>
        <Chart pts={pts} extra={extra} xLabel="Time / s" yLabel="Temperature / °C" yMin={20} yMax={35} xMax={Math.max(480, clock)} />
        {fit && <p className="hint">Dashed line: cooling trend extrapolated back to the time of mixing → {fit.atMix.toFixed(1)} °C (starting at 25.0 °C).</p>}
        <div className="card"><h3>Results</h3>
          <label>Temperature rise ΔT / °C <input value={dT} inputMode="decimal" onChange={(e) => setDT(e.target.value)} /></label>
          <label style={{ marginTop: 6 }}>ΔH of neutralisation / kJ mol⁻¹ <input value={dH} inputMode="decimal" onChange={(e) => setDH(e.target.value)} /></label>
          <div className="reagent"><button className="primary" onClick={submit}>Submit report</button><button onClick={() => reset()}>Start again</button></div></div>
      </div>
    </div>
  );
}

/* ----------------------------- solubility curve ----------------------------- */

const SALT_G = 10;
function SolubilityCurve() {
  const addReport = useStore((s) => s.addReport);
  const [water, setWater] = useState(10);
  const [temp, setTemp] = useState(100);
  const [pts, setPts] = useState<{ T: number; s: number }[]>([]);
  const [at50, setAt50] = useState("");

  const state = solutionAt(SALT_G, water, temp);
  const reading = thermometer(temp, 1);
  const cool = (d: number) => setTemp((t) => Math.max(0, t - d));
  const record = () => { setPts((p) => [...p, { T: reading, s: (SALT_G / water) * 100 }]); };
  const next = () => { setWater((w) => w + 5); setTemp(100); };

  const submit = () => {
    const fb: Fb[] = [];
    let score = 0;
    const add = (ok: boolean, pts: number, good: string, bad: string) => { if (ok) score += pts; fb.push({ ok, text: ok ? good : bad }); };
    add(pts.length >= 6, 1, `You collected ${pts.length} points.`, `You collected ${pts.length} points. Aim for at least 6.`);
    const span = pts.length ? Math.max(...pts.map((p) => p.T)) - Math.min(...pts.map((p) => p.T)) : 0;
    add(span >= 30, 1, "Your points cover a wide temperature range.", "Your points cover too narrow a temperature range. Use more water each time to reach lower temperatures.");
    const errs = pts.map((p) => Math.abs(p.T - saturationTemperature(SALT_G, (SALT_G / p.s) * 100)));
    const mean = errs.length ? errs.reduce((a, b) => a + b, 0) / errs.length : Infinity;
    add(mean <= 3.5, 2, "Your crystallisation temperatures are accurate. Cool in 1 °C steps near the point where crystals first appear.", `Your crystallisation temperatures are about ${isFinite(mean) ? mean.toFixed(1) : "?"} °C from the true values. Cool in 1 °C steps near the point where crystals first appear.`);
    const a = Number(at50);
    const truth = kno3Solubility(50);
    add(at50 !== "" && Math.abs(a - truth) <= 8, 2, `Your value ${a} g/100 g at 50 °C is close to the true ${truth.toFixed(0)} g/100 g.`, `Read the curve at 50 °C. The true value is ${truth.toFixed(0)} g/100 g.${at50 ? ` You wrote ${at50}.` : ""}`);
    addReport({ experiment: "solubility-curve", title: "Solubility and crystallisation", detail: "Solubility of KNO₃ against temperature", score, outOf: 6, feedback: fb });
  };

  return (
    <div className="prep">
      <div>
        <h1>Solubility and crystallisation</h1>
        <BenchStage spec={{ kind: "bath", tempC: temp, state }} />
        <p className="sub">{SALT_G.toFixed(1)} g of KNO₃ in a boiling tube with {water} cm³ of water. Cool slowly while stirring and note the temperature at which crystals <i>first</i> appear. Then add 5 cm³ more water, reheat and repeat.</p>
        <div className="card"><h3>Tube</h3>
          <p className="hint">{state === "undissolved" ? "Not all of the KNO₃ dissolves even at 100 °C. Add more water." : state === "crystals" ? "Crystals have appeared." : "Clear solution."}
            {" "}Thermometer {reading} °C.</p>
          <div className="reagent"><button onClick={() => cool(5)}>Cool 5 °C</button><button onClick={() => cool(1)}>Cool 1 °C</button>
            <button disabled={state !== "crystals"} onClick={record}>Record crystallisation temperature</button>
            <button onClick={next}>Add 5 cm³ water and reheat</button></div></div>
        <div className="card"><h3>Results</h3>
          <table className="chemtable"><thead><tr><th>Water / cm³</th><th>Crystallises at / °C</th><th>Solubility / g per 100 g water</th></tr></thead>
            <tbody>{pts.map((p, i) => <tr key={i}><td>{(SALT_G / p.s * 100).toFixed(0)}</td><td>{p.T}</td><td>{p.s.toFixed(1)}</td></tr>)}</tbody></table></div>
        <Chart pts={pts.map((p) => ({ x: p.T, y: p.s }))} xLabel="Temperature / °C" yLabel="Solubility / g per 100 g water" yMin={0} yMax={250} xMax={100} />
        <div className="card"><h3>Conclusion</h3>
          <label>Solubility of KNO₃ at 50 °C (from your graph) <input value={at50} inputMode="decimal" onChange={(e) => setAt50(e.target.value)} /></label>
          <div className="reagent"><button className="primary" onClick={submit}>Submit report</button><button onClick={() => { setWater(10); setTemp(100); setPts([]); setAt50(""); }}>Start again</button></div></div>
      </div>
    </div>
  );
}

/* ------------------------------ recrystallisation ------------------------------ */

const IMPURE = { totalG: 20, kno3Frac: 0.9 };
function Recrystal() {
  const addReport = useStore((s) => s.addReport);
  const [water, setWater] = useState("");
  const [finalT, setFinalT] = useState(0);
  const [done, setDone] = useState<null | { crystals: number; undissolved: number; chloride: boolean; waterG: number; T: number }>(null);
  const [tested, setTested] = useState<null | boolean>(null);
  const [yieldAns, setYieldAns] = useState("");
  const [msg, setMsg] = useState("");

  const run = () => {
    const w = Number(water);
    if (!(w > 0)) { setMsg("Choose how much hot water to use."); return; }
    const r = recrystallise(IMPURE, w, finalT);
    setDone({ crystals: Math.round(r.crystalsG * 100) / 100, undissolved: r.undissolvedHotG, chloride: r.crystalsG - (r.crystalsG * r.purity) > 0.05, waterG: w, T: finalT });
    setTested(null);
    setMsg(r.undissolvedHotG > 0.05 ? `Not all of the solid dissolved in ${w} cm³ of boiling water. The undissolved KNO₃ was removed in the hot filtration and is lost.` : `Everything dissolved in ${w} cm³ of boiling water. After cooling to ${finalT} °C, the crystals were filtered, washed with a little ice-cold water and dried.`);
  };

  const submit = () => {
    if (!done) { setMsg("Carry out the recrystallisation first."); return; }
    const fb: Fb[] = [];
    let score = 0;
    const add = (ok: boolean, good: string, bad: string) => { if (ok) score++; fb.push({ ok, text: ok ? good : bad }); };
    const theoretical = IMPURE.totalG * IMPURE.kno3Frac;
    const mine = (done.crystals / theoretical) * 100;
    const r = recrystallise(IMPURE, done.waterG, done.T);
    add(done.undissolved <= 0.05, "You used enough boiling water to dissolve all the KNO₃.", "You used too little water, so some KNO₃ did not dissolve and was lost. Use the minimum volume of boiling water that dissolves everything.");
    add(r.yieldPercent >= 55, `Good yield (${r.yieldPercent.toFixed(0)} %).`, `Low yield (${r.yieldPercent.toFixed(0)} %).${done.waterG > 25 ? " You used too much water, so much KNO₃ stayed dissolved." : ""}${done.T > 10 ? " Cooling further, in an ice bath, would crystallise more." : ""}`);
    add(tested === false, "The crystals gave no precipitate with silver nitrate: they are free of chloride.", tested === null ? "You did not test the crystals for chloride (the impurity is NaCl)." : "The crystals still contain NaCl. Too little water lets NaCl crystallise too.");
    const y = Number(yieldAns);
    add(yieldAns !== "" && Math.abs(y - mine) <= 2, `Your percentage yield ${y} % is correct (${done.crystals} ÷ ${theoretical.toFixed(1)} × 100).`, `Percentage yield = ${done.crystals} ÷ ${theoretical.toFixed(1)} × 100 = ${mine.toFixed(1)} %.${yieldAns ? ` You wrote ${yieldAns}.` : ""}`);
    addReport({ experiment: "recrystal", title: "Recrystallisation", detail: "Purifying KNO₃ contaminated with NaCl", score, outOf: 4, feedback: fb });
  };

  return (
    <div className="prep">
      <div>
        <h1>Recrystallisation</h1>
        <BenchStage spec={{ kind: "filter", mixed: !done, filtered: !!done, filtrateFrac: done ? 0.6 : 0, crystals: done ? Math.min(1, done.crystals / 10) : 0, dishLevel: 0 }} />
        <p className="sub">Purify 20.00 g of KNO₃ contaminated with NaCl (the sample is 90 % KNO₃ by mass). KNO₃ is far more soluble in hot water than in cold; NaCl is about equally soluble at all temperatures (36 g per 100 g water).</p>
        <div className="card"><h3>1 · Dissolve in boiling water</h3>
          <div className="reagent"><input style={{ width: 90 }} value={water} inputMode="decimal" onChange={(e) => setWater(e.target.value)} /> cm³ of boiling water</div></div>
        <div className="card"><h3>2 · Cool to</h3>
          <div className="reagent">{[30, 20, 10, 0].map((t) => <button key={t} className={finalT === t ? "on" : ""} onClick={() => setFinalT(t)}>{t} °C</button>)}
            <button className="primary" onClick={run}>Cool, filter, wash and dry</button></div>
          {msg && <p className="hint">{msg}</p>}</div>
        {done && (
          <div className="card"><h3>3 · Results</h3>
            <p>Mass of dry crystals: <b>{done.crystals.toFixed(2)} g</b></p>
            <div className="reagent"><button onClick={() => setTested(done.chloride)}>Test crystals with AgNO₃(aq)/HNO₃</button>
              {tested !== null && <span>{tested ? "White precipitate: chloride present." : "No precipitate: no chloride."}</span>}</div>
            <label style={{ marginTop: 6 }}>Percentage yield of KNO₃ <input value={yieldAns} inputMode="decimal" onChange={(e) => setYieldAns(e.target.value)} /></label>
            <div className="reagent"><button className="primary" onClick={submit}>Submit report</button></div></div>
        )}
        {!done && <div className="reagent"><button className="primary" onClick={submit}>Submit report</button></div>}
      </div>
    </div>
  );
}

export function ThermalBench({ mode }: { mode: Mode }) {
  if (mode === "heating-temp") return <HeatingCurve key={mode} />;
  if (mode === "neutralisation-heat") return <Neutralisation key={mode} />;
  if (mode === "solubility-curve") return <SolubilityCurve key={mode} />;
  return <Recrystal key={mode} />;
}
