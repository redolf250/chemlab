import { useMemo, useState } from "react";
import {
  thiosulphateTime, marbleVolume, type ChipSize,
  newFeScn, feScnApply, feScnComplexMoles, feScnColour, feScnIntensity, FESCN_ACTIONS, type FeScnAction,
  newCobalt, cobaltApply, cobaltFractionBlue, cobaltColour, COBALT_ACTIONS, type CobaltAction,
  ORGANICS, ORGANIC_TESTS, organic, organicTest, esterify,
  redoxEquivalenceCm3, redoxState, MNO4_CONC, dissolvedSalt, residueMass, crystalsRecovered, LabError,
  type OrganicId, type OrganicTest, type RedoxSystem,
} from "@engine";
import { Page, Sel, useGrader, shuffle } from "./QuickBench";
import { Chart } from "./ThermalBench";
import { BenchStage } from "./BenchStage";

type Mode = "rate" | "equilibrium" | "organic-tests" | "esterification" | "redox" | "filtration";
const errText = (e: unknown) => (e instanceof LabError ? e.message : String(e));
const mixColour = (a: string, b: string, t: number): string => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `rgb(${[0, 1, 2].map((i) => Math.round(x[i]! + (y[i]! - x[i]!) * Math.max(0, Math.min(1, t)))).join(",")})`;
};

/* ---------------------------------- rates ---------------------------------- */

interface ThioRow { conc: number; T: number; t: number }
function Rates() {
  const grade = useGrader();
  const [tab, setTab] = useState<"thio" | "marble">("thio");
  const [vol, setVol] = useState(50);
  const [T, setT] = useState(25);
  const [rows, setRows] = useState<ThioRow[]>([]);
  const [runs, setRuns] = useState<{ size: ChipSize; acid: number; T: number }[]>([]);
  const [ans, setAns] = useState({ order: "", temp: "", powder: "", acid: "" });
  const conc = (0.1 * vol) / 50;
  const [seq, setSeq] = useState(0);
  const run = () => { setSeq((q) => q + 1); setRows((r) => [...r, { conc, T, t: thiosulphateTime(conc, T) }]); };
  const std = rows.filter((r) => r.T === 25);
  const atConc = rows.filter((r) => Math.abs(r.conc - 0.1) < 1e-9);

  const [size, setSize] = useState<ChipSize>("lumps");
  const [acid, setAcid] = useState(1);
  const [mT, setMT] = useState(25);
  const series = useMemo(() => Array.from({ length: 11 }, (_, i) => ({ x: i * 30, y: marbleVolume(i * 30, acid, size, mT) })), [size, acid, mT]);
  const initial = (r: { size: ChipSize; acid: number; T: number }) => marbleVolume(30, r.acid, r.size, r.T) / 30;
  const has = (f: (r: { size: ChipSize; acid: number; T: number }) => boolean) => runs.some(f);

  const submit = () => grade("rate", "Reaction rates", "Thiosulphate/HCl and marble/acid", (add) => {
    add(new Set(std.map((r) => r.conc)).size >= 4, 1, `You timed ${new Set(std.map((r) => r.conc)).size} different concentrations at 25 °C.`, "Time at least 4 different concentrations at 25 °C.");
    add(new Set(atConc.map((r) => r.T)).size >= 3, 1, `You timed ${new Set(atConc.map((r) => r.T)).size} different temperatures with 0.100 mol dm⁻³.`, "Time at least 3 temperatures using the full-strength (0.100 mol dm⁻³) thiosulphate.");
    add(ans.order === "first", 1, "The rate is proportional to concentration: first order in thiosulphate (halving the concentration doubles the time).", "Halving the concentration doubles the time, so rate ∝ concentration: first order.");
    add(ans.temp === "double", 1, "A 10 °C rise roughly doubles the rate.", "Each 10 °C rise roughly doubles the rate (the time is about halved).");
    add(has((r) => r.size === "powder") && has((r) => r.size === "lumps") && ans.powder === "faster", 1, "Powder reacts faster: more surface area is exposed to the acid.", "Compare lumps and powder; powder has a larger surface area and reacts faster.");
    add(has((r) => r.acid === 2) && has((r) => r.acid === 1) && ans.acid === "double", 1, "Doubling the acid concentration roughly doubles the initial rate.", "Run 1.0 and 2.0 mol dm⁻³ acid and compare the initial gradients: doubling the concentration doubles the rate.");
  });

  return (
    <Page title="Reaction rates" sub="Two experiments: the disappearing cross (Na₂S₂O₃ + HCl) and CO₂ from marble chips and acid.">
      <BenchStage spec={{ kind: "rate", mode: tab === "thio" ? "cross" : "marble", seq, volFrac: series[10]!.y / 60, powder: size === "powder" }} />
      <div className="tabs"><button className={tab === "thio" ? "on" : ""} onClick={() => setTab("thio")}>Thiosulphate + HCl</button><button className={tab === "marble" ? "on" : ""} onClick={() => setTab("marble")}>Marble + acid</button></div>
      {tab === "thio" ? (
        <>
          <div className="card reagent">
            <Sel value={String(vol)} onChange={(v) => setVol(Number(v))} options={[50, 40, 30, 20, 10].map((v) => [String(v), `${v} cm³ thiosulphate + ${50 - v} cm³ water`])} />
            <Sel value={String(T)} onChange={(v) => setT(Number(v))} options={[15, 25, 35, 45, 55].map((v) => [String(v), `${v} °C`])} />
            <button className="primary" onClick={run}>Add 5 cm³ HCl, start stopwatch, stop when the cross disappears</button></div>
          <p className="hint">Concentration of thiosulphate: {conc.toFixed(3)} mol dm⁻³ (0.100 mol dm⁻³ stock diluted to 50 cm³).</p>
          <table className="chemtable"><thead><tr><th>[Na₂S₂O₃] / mol dm⁻³</th><th>T / °C</th><th>Time / s</th><th>Rate = 1000 ÷ t</th></tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i}><td>{r.conc.toFixed(3)}</td><td>{r.T}</td><td>{r.t}</td><td>{(1000 / r.t).toFixed(1)}</td></tr>)}</tbody></table>
          <div className="reagent">
            <Chart pts={std.map((r) => ({ x: r.conc * 1000, y: 1000 / r.t }))} xLabel="[Na₂S₂O₃] / mmol dm⁻³ (25 °C)" yLabel="Rate (1000 ÷ t)" yMin={0} yMax={Math.max(30, ...std.map((r) => 1000 / r.t))} xMax={100} />
            <Chart pts={atConc.map((r) => ({ x: r.T, y: 1000 / r.t }))} xLabel="Temperature / °C (0.100 mol dm⁻³)" yLabel="Rate (1000 ÷ t)" yMin={0} yMax={Math.max(30, ...atConc.map((r) => 1000 / r.t))} xMax={60} />
          </div>
        </>
      ) : (
        <>
          <div className="card reagent">
            <Sel value={size} onChange={(v) => setSize(v as ChipSize)} options={[["lumps", "marble lumps"], ["powder", "marble powder"]]} />
            <Sel value={String(acid)} onChange={(v) => setAcid(Number(v))} options={[["0.5", "0.5 mol dm⁻³ HCl"], ["1", "1.0 mol dm⁻³ HCl"], ["2", "2.0 mol dm⁻³ HCl"]]} />
            <Sel value={String(mT)} onChange={(v) => setMT(Number(v))} options={[["25", "25 °C"], ["35", "35 °C"], ["45", "45 °C"]]} />
            <button className="primary" onClick={() => { setSeq((q) => q + 1); setRuns((r) => [...r, { size, acid, T: mT }]); }}>Record this run</button></div>
          <Chart pts={series} xLabel="Time / s" yLabel="Volume of CO₂ / cm³" yMin={0} yMax={60} xMax={300} />
          <p className="hint">Initial rate (gradient over the first 30 s): {(series[1]!.y / 30).toFixed(2)} cm³ s⁻¹</p>
          <table className="chemtable"><thead><tr><th>Marble</th><th>[HCl]</th><th>T / °C</th><th>Initial rate / cm³ s⁻¹</th></tr></thead>
            <tbody>{runs.map((r, i) => <tr key={i}><td>{r.size}</td><td>{r.acid}</td><td>{r.T}</td><td>{initial(r).toFixed(2)}</td></tr>)}</tbody></table>
        </>
      )}
      <div className="card"><h3>Conclusions</h3>
        <div className="reagent">Order with respect to thiosulphate: <Sel value={ans.order} onChange={(v) => setAns({ ...ans, order: v })} options={[["zero", "zero"], ["first", "first"], ["second", "second"]]} /></div>
        <div className="reagent">Effect of a 10 °C rise on the rate: <Sel value={ans.temp} onChange={(v) => setAns({ ...ans, temp: v })} options={[["same", "little effect"], ["double", "roughly doubles it"], ["quadruple", "roughly quadruples it"]]} /></div>
        <div className="reagent">Marble powder compared with lumps: <Sel value={ans.powder} onChange={(v) => setAns({ ...ans, powder: v })} options={[["faster", "reacts faster"], ["slower", "reacts slower"], ["same", "same rate"]]} /></div>
        <div className="reagent">Doubling the acid concentration: <Sel value={ans.acid} onChange={(v) => setAns({ ...ans, acid: v })} options={[["same", "no change in rate"], ["double", "roughly doubles the initial rate"], ["quadruple", "roughly quadruples it"]]} /></div></div>
      <button className="primary" onClick={submit}>Submit report</button>
    </Page>
  );
}

/* -------------------------------- equilibrium -------------------------------- */

function Equilibrium() {
  const grade = useGrader();
  const [fePred, setFePred] = useState<Record<string, string>>({});
  const [feShown, setFeShown] = useState<Record<string, boolean>>({});
  const [coPred, setCoPred] = useState<Record<string, string>>({});
  const [coShown, setCoShown] = useState<Record<string, boolean>>({});
  const fe0 = newFeScn(), co0 = newCobalt();
  const feDir = (a: FeScnAction) => (feScnComplexMoles(feScnApply(fe0, a)) > feScnComplexMoles(fe0) ? "right" : "left");
  const coDir = (a: CobaltAction) => (cobaltFractionBlue(cobaltApply(co0, a)) > cobaltFractionBlue(co0) ? "right" : "left");
  const feHex = (a: FeScnAction) => mixColour("#f6e8b4", "#8b0f0f", feScnIntensity(feScnApply(fe0, a)) / 1.8);
  const coHex = (a: CobaltAction) => mixColour("#e8a0b8", "#2f5fd0", cobaltFractionBlue(cobaltApply(co0, a)));

  const submit = () => grade("equilibrium", "Chemical equilibrium", "Le Chatelier's principle", (add) => {
    for (const a of FESCN_ACTIONS) {
      const d = feDir(a);
      add(feShown[a] === true && fePred[a] === d, 1, `Fe³⁺/SCN⁻, ${a}: the position shifts to the ${d}. Correct.`, `Fe³⁺/SCN⁻, ${a}: the position shifts to the ${d}${fePred[a] ? ` (you predicted ${fePred[a]})` : ""}${feShown[a] ? "" : " (not tested)"}.`);
    }
    for (const a of COBALT_ACTIONS) {
      const d = coDir(a);
      add(coShown[a] === true && coPred[a] === d, 1, `CoCl₄²⁻/Co(H₂O)₆²⁺, ${a}: the position shifts to the ${d}. Correct.`, `CoCl₄²⁻/Co(H₂O)₆²⁺, ${a}: the position shifts to the ${d}${coPred[a] ? ` (you predicted ${coPred[a]})` : ""}${coShown[a] ? "" : " (not tested)"}.`);
    }
  });

  return (
    <Page title="Chemical equilibrium" sub="Predict how the position of each equilibrium shifts, then apply the change. Right means more of the products on the right-hand side of the equation.">
      <BenchStage spec={{ kind: "tubes", tubes: [
        { id: 100, liquid: mixColour("#f6e8b4", "#8b0f0f", feScnIntensity(fe0) / 1.8), label: "Fe" },
        ...FESCN_ACTIONS.filter((a) => feShown[a]).map((a, i) => ({ id: i, liquid: feHex(a), label: a.replace("add ", "").slice(0, 3) })),
        { id: 200, liquid: mixColour("#e8a0b8", "#2f5fd0", cobaltFractionBlue(co0)), label: "Co" },
        ...COBALT_ACTIONS.filter((a) => coShown[a]).map((a, i) => ({ id: 300 + i, liquid: coHex(a), label: a.replace("add ", "").slice(0, 3) })),
      ], bottles: [], active: null, dropSeq: Object.keys(feShown).length + Object.keys(coShown).length, activeBottle: null }} />
      <div className="card"><h3>Fe³⁺(aq) + SCN⁻(aq) ⇌ FeSCN²⁺(aq)  (pale yellow + colourless ⇌ red)</h3>
        <p className="hint">Start: 10 cm³ of orange-red solution ({feScnColour(fe0)}).</p>
        {FESCN_ACTIONS.map((a) => (
          <div key={a} className="reagent"><span style={{ minWidth: 110 }}>{a}</span>
            <Sel value={fePred[a] ?? ""} onChange={(v) => !feShown[a] && setFePred({ ...fePred, [a]: v })} options={[["right", "shifts right"], ["left", "shifts left"]]} ph="Predict" />
            <button disabled={!fePred[a] || feShown[a]} onClick={() => setFeShown({ ...feShown, [a]: true })}>Apply</button>
            {feShown[a] && <><span className="swatch" style={{ background: feHex(a) }}>{feScnColour(feScnApply(fe0, a))}</span><span className="hint">shifts {feDir(a)}</span></>}</div>
        ))}</div>
      <div className="card"><h3>Co(H₂O)₆²⁺ + 4Cl⁻ ⇌ CoCl₄²⁻ + 6H₂O  (pink ⇌ blue), forward reaction endothermic</h3>
        <p className="hint">Start: 10 cm³ of purple cobalt chloride solution in about 4 mol dm⁻³ chloride ({cobaltColour(co0)}).</p>
        {COBALT_ACTIONS.map((a) => (
          <div key={a} className="reagent"><span style={{ minWidth: 110 }}>{a}</span>
            <Sel value={coPred[a] ?? ""} onChange={(v) => !coShown[a] && setCoPred({ ...coPred, [a]: v })} options={[["right", "shifts right (more blue)"], ["left", "shifts left (more pink)"]]} ph="Predict" />
            <button disabled={!coPred[a] || coShown[a]} onClick={() => setCoShown({ ...coShown, [a]: true })}>Apply</button>
            {coShown[a] && <><span className="swatch" style={{ background: coHex(a) }}>{cobaltColour(cobaltApply(co0, a))}</span><span className="hint">shifts {coDir(a)}</span></>}</div>
        ))}</div>
      <button className="primary" onClick={submit}>Submit report</button>
    </Page>
  );
}

/* ------------------------------- organic tests ------------------------------- */

function organicColour(text: string): { c: string; b: number } {
  if (/turns green/i.test(text)) return { c: "#6f9a63", b: 0 };
  if (/decolourised/i.test(text)) return { c: "#e8f1f6", b: 0 };
  if (/brick-red/i.test(text)) return { c: "#a8321c", b: 0 };
  if (/Effervescence/i.test(text)) return { c: "#dcecf4", b: 0.8 };
  if (/Orange: acidic|orange colour stays|stays orange/i.test(text)) return { c: "#f28c28", b: 0 };
  if (/Stays blue/i.test(text)) return { c: "#4a90d9", b: 0 };
  if (/Green: neutral/i.test(text)) return { c: "#7fbf5a", b: 0 };
  return { c: "#dcecf4", b: 0 };
}

function OrganicTests() {
  const grade = useGrader();
  const [unknowns] = useState<OrganicId[]>(() => shuffle(ORGANICS.map((o) => o.id)).slice(0, 4));
  const [log, setLog] = useState<Record<number, { t: OrganicTest; text: string }[]>>({});
  const [ans, setAns] = useState<Record<number, string>>({});
  const test = (i: number, t: OrganicTest) => setLog((l) => ({ ...l, [i]: [...(l[i] ?? []), { t, text: organicTest(unknowns[i]!, t) }] }));
  const submit = () => grade("organic-tests", "Tests for organic groups", "Four unknown organic liquids", (add) => {
    unknowns.forEach((u, i) => add(ans[i] === u, 1, `Liquid ${i + 1} is ${organic(u).name}. Correct.`, `Liquid ${i + 1} is ${organic(u).name} (${organic(u).formula}).${ans[i] ? ` You said ${organic(ans[i] as OrganicId).name}.` : ""}`));
  });
  return (
    <Page title="Tests for organic groups" sub="Four unknown liquids come from: ethanol, ethanoic acid, hexene, hexane, glucose solution and propanone. Plan your tests: two compounds may need more than one test to separate them.">
      <BenchStage spec={{ kind: "tubes", tubes: unknowns.map((_, i) => { const l = log[i] ?? []; const o = organicColour(l.length ? l[l.length - 1]!.text : ""); return { id: i, liquid: o.c, bubbles: o.b, label: String(i + 1) }; }), bottles: [], active: null, dropSeq: Object.values(log).reduce((n, l) => n + l.length, 0), activeBottle: null }} />
      <table className="chemtable"><thead><tr><th>Liquid</th><th>Tests</th><th>Observations</th><th>Your answer</th></tr></thead>
        <tbody>{unknowns.map((_, i) => (
          <tr key={i}><td><b>{i + 1}</b></td>
            <td><div className="reagent" style={{ maxWidth: 260 }}>{ORGANIC_TESTS.map((t) => <button key={t} onClick={() => test(i, t)}>{t}</button>)}</div></td>
            <td>{(log[i] ?? []).map((l, j) => <div key={j} className="hint"><b>{l.t}:</b> {l.text}</div>)}</td>
            <td><Sel value={ans[i] ?? ""} onChange={(v) => setAns({ ...ans, [i]: v })} options={ORGANICS.map((o) => [o.id, o.name])} /></td></tr>
        ))}</tbody></table>
      <button className="primary" onClick={submit}>Submit report</button>
    </Page>
  );
}

/* ------------------------------- esterification ------------------------------- */

function Esterification() {
  const grade = useGrader();
  const [eth, setEth] = useState(10);
  const [acid, setAcid] = useState(10);
  const [cat, setCat] = useState(false);
  const [mins, setMins] = useState(30);
  const [out, setOut] = useState<ReturnType<typeof esterify> | null>(null);
  const [ranWithCat, setRanWithCat] = useState(false);
  const [ans, setAns] = useState({ yield: "", role: "", excess: "" });
  const [running, setRunning] = useState(false);
  const react = () => { try { const r = esterify(eth, acid, cat, mins); setOut(r); if (cat) setRanWithCat(true); setRunning(true); window.setTimeout(() => setRunning(false), 3500); } catch (e) { alert(errText(e)); } };
  const ester = out ? Math.round(out.esterCm3 * 10) / 10 : 0;

  const submit = () => grade("esterification", "Organic preparation (esterification)", "Ethyl ethanoate", (add) => {
    add(ranWithCat, 1, "You used concentrated sulphuric acid as a catalyst.", "Run the reaction with the catalyst (a few drops of concentrated H₂SO₄).");
    if (out) {
      const mol = (ester * 0.902) / 88.11;
      const lim = Math.min((eth * 0.789) / 46.07, (acid * 1.049) / 60.05);
      const y = (mol / lim) * 100;
      add(ans.yield !== "" && Math.abs(Number(ans.yield) - y) <= 4, 2, `Your percentage yield ${ans.yield} % is correct (${ester} cm³ × 0.902 ÷ 88.11 ÷ moles of limiting reagent).`, `Percentage yield = n(ester) ÷ n(limiting reagent) × 100. n(ester) = ${ester} × 0.902 ÷ 88.11 = ${mol.toFixed(4)} mol; limiting reagent ${lim.toFixed(4)} mol; yield ${y.toFixed(1)} %.${ans.yield ? ` You wrote ${ans.yield}.` : ""}`);
    } else add(false, 2, "", "Run the reaction and calculate the percentage yield.");
    add(ans.role === "rate", 1, "The catalyst speeds up the approach to equilibrium; it does not change the position or the final yield.", "A catalyst speeds up how fast equilibrium is reached. It does not change the equilibrium position.");
    add(ans.excess === "excess", 1, "Using an excess of one reactant pushes the equilibrium towards the ester, raising the yield based on the other.", "To raise the yield, use an excess of one reactant: this shifts the equilibrium towards the ester.");
  });

  return (
    <Page title="Organic preparation (esterification)" sub="Ethanol + ethanoic acid ⇌ ethyl ethanoate + water. Densities: ethanol 0.789, ethanoic acid 1.049, ethyl ethanoate 0.902 g cm⁻³. M: 46.07, 60.05, 88.11.">
      <BenchStage spec={{ kind: "reflux", running, catalyst: cat, ester: out ? out.esterCm3 / 20 : 0 }} />
      <div className="card reagent">
        <Sel value={String(eth)} onChange={(v) => setEth(Number(v))} options={[["10", "10 cm³ ethanol"], ["20", "20 cm³ ethanol"], ["30", "30 cm³ ethanol"]]} />
        <Sel value={String(acid)} onChange={(v) => setAcid(Number(v))} options={[["10", "10 cm³ ethanoic acid"], ["20", "20 cm³ ethanoic acid"], ["30", "30 cm³ ethanoic acid"]]} />
        <label><input type="checkbox" checked={cat} onChange={(e) => setCat(e.target.checked)} /> a few drops of concentrated H₂SO₄</label>
        <Sel value={String(mins)} onChange={(v) => setMins(Number(v))} options={[["10", "reflux 10 min"], ["30", "reflux 30 min"], ["60", "reflux 1 h"], ["120", "reflux 2 h"]]} />
        <button className="primary" onClick={react}>Reflux, then wash with sodium carbonate solution</button></div>
      {out && <div className="card"><p className="hint">{out.smell}</p>
        <p>Volume of ester layer collected: <b>{ester.toFixed(1)} cm³</b></p></div>}
      <div className="card"><h3>Conclusions</h3>
        <div className="reagent">Percentage yield of ethyl ethanoate: <input style={{ width: 80 }} inputMode="decimal" value={ans.yield} onChange={(e) => setAns({ ...ans, yield: e.target.value })} /> %</div>
        <div className="reagent">The role of the sulphuric acid: <Sel value={ans.role} onChange={(v) => setAns({ ...ans, role: v })} options={[["rate", "speeds up the approach to equilibrium"], ["yield", "moves the equilibrium to the right"], ["reactant", "is a reactant that is used up"]]} /></div>
        <div className="reagent">To get a higher yield: <Sel value={ans.excess} onChange={(v) => setAns({ ...ans, excess: v })} options={[["excess", "use an excess of one reactant"], ["equal", "keep exactly equal amounts"], ["time", "reflux for much longer (no limit)"]]} /></div></div>
      <button className="primary" onClick={submit}>Submit report</button>
    </Page>
  );
}

/* ------------------------------- redox titration ------------------------------- */

const REDOX_TRUE: Record<RedoxSystem, number> = { Fe: 0.048, oxalate: 0.05 };
function Redox() {
  const grade = useGrader();
  const [sys, setSys] = useState<RedoxSystem>("Fe");
  const [acidified, setAcid] = useState(false);
  const [tempC, setTempC] = useState(20);
  const [vol, setVol] = useState(0);
  const [titres, setTitres] = useState<number[]>([]);
  const [triedBad, setTriedBad] = useState(false);
  const [ans, setAns] = useState("");
  const analyteMol = (REDOX_TRUE[sys] * 25) / 1000;
  const view = redoxState(sys, analyteMol, vol, acidified, tempC);
  const add = (v: number) => { const n = Math.round((vol + v) * 100) / 100; if (n > 50) return; if (!acidified) setTriedBad(true); setVol(n); };
  const factor = sys === "Fe" ? 5 : 2.5;
  const flaskReset = () => { setVol(0); setAcid(false); setTempC(20); };

  const submit = () => grade("redox", "Redox titration with KMnO₄", sys === "Fe" ? "Iron(II) sulphate" : "Ethanedioic acid", (a) => {
    const t = titres.slice(-2);
    a(t.length === 2 && Math.abs(t[0]! - t[1]!) <= 0.1, 1, "Your last two titres are concordant.", "Record two concordant titres (within 0.10 cm³).");
    a(!triedBad, 1, "You acidified the flask before titrating.", "You added permanganate before acidifying the solution. Without acid you get brown MnO₂ instead of Mn²⁺.");
    const mean = t.length ? t.reduce((x, y) => x + y, 0) / t.length : 0;
    const c = (mean * MNO4_CONC) * factor / 25;
    a(ans !== "" && mean > 0 && Math.abs(Number(ans) - c) / c <= 0.03 && Math.abs(c - REDOX_TRUE[sys]) / REDOX_TRUE[sys] <= 0.05, 2,
      `Concentration ${ans} mol dm⁻³ is correct (${sys === "Fe" ? "5Fe²⁺ : 1MnO₄⁻" : "5C₂O₄²⁻ : 2MnO₄⁻"}).`,
      `Using ${sys === "Fe" ? "MnO₄⁻ + 8H⁺ + 5Fe²⁺ → Mn²⁺ + 5Fe³⁺ + 4H₂O (1 : 5)" : "2MnO₄⁻ + 16H⁺ + 5C₂O₄²⁻ → 2Mn²⁺ + 10CO₂ + 8H₂O (2 : 5)"}: concentration = ${(mean * MNO4_CONC * factor / 25).toFixed(4)} mol dm⁻³ from your mean titre ${mean.toFixed(2)} cm³. The true value is ${REDOX_TRUE[sys]}.${ans ? ` You wrote ${ans}.` : ""}`);
  });

  return (
    <Page title="Redox titration with KMnO₄" sub={`Titrate 25.0 cm³ of ${sys === "Fe" ? "iron(II) sulphate" : "ethanedioic acid"} solution with 0.0200 mol dm⁻³ potassium manganate(VII). Permanganate is its own indicator.`}>
      <BenchStage spec={{ kind: "titr", fill: 1 - vol / 50, burColour: "#7b1fa2", flaskColour: /^deep purple/.test(view.colour) ? "#7b1fa2" : /pink/.test(view.colour) ? "#f0b9d6" : /^brown/.test(view.colour) ? "#8b5a2b" : /^purple, fading/.test(view.colour) ? "#a45fb3" : /^pale yellow-green/.test(view.colour) ? "#e5eab0" : /^pale green/.test(view.colour) ? "#dbe9cf" : "#e8f1f6", flaskLevel: acidified ? 0.6 : 0.35, seq: Math.round(vol * 20) }} />
      <div className="card reagent">
        <Sel value={sys} onChange={(v) => { setSys(v as RedoxSystem); flaskReset(); setTitres([]); setTriedBad(false); setAns(""); }} options={[["Fe", "Fe²⁺ (iron(II) sulphate)"], ["oxalate", "H₂C₂O₄ (ethanedioic acid)"]]} />
        <button disabled={acidified || vol > 0} onClick={() => setAcid(true)}>Add 20 cm³ dilute H₂SO₄ to the flask</button>
        {sys === "oxalate" && <button onClick={() => setTempC(65)}>Warm the flask to 65 °C</button>}
        <span className="hint">Flask: {acidified ? "acidified" : "not acidified"}{sys === "oxalate" ? `, ${tempC} °C` : ""}</span></div>
      <div className="card"><h3>Burette</h3>
        <div className="reagent">{[10, 1, 0.1, 0.05].map((v) => <button key={v} onClick={() => add(v)}>+ {v} cm³</button>)}
          <button onClick={() => setTitres((t) => [...t, vol])} disabled={vol === 0}>Record titre</button><button onClick={flaskReset}>New flask</button></div>
        <p>Reading: <b>{vol.toFixed(2)} cm³</b></p>
        <p className="hint">Flask appearance: <b>{view.colour}</b></p>
        {view.warning && <div className="error">{view.warning}</div>}
        <p className="hint">Titres: {titres.map((t) => t.toFixed(2)).join(", ") || "none"}. Equivalence at about {redoxEquivalenceCm3(sys, analyteMol).toFixed(1)} cm³ (not shown to students in a real exam).</p></div>
      <div className="card"><label>Concentration of the {sys === "Fe" ? "Fe²⁺" : "H₂C₂O₄"} solution / mol dm⁻³ <input style={{ width: 100 }} inputMode="decimal" value={ans} onChange={(e) => setAns(e.target.value)} /></label></div>
      <button className="primary" onClick={submit}>Submit report</button>
    </Page>
  );
}

/* ----------------------------- filtration and crystallisation ----------------------------- */

const MIX = { sandG: 6, saltG: 4 };
function Filtration() {
  const grade = useGrader();
  const [water, setWater] = useState(0);
  const [filtered, setFiltered] = useState(false);
  const [washVol, setWashVol] = useState(0);
  const [dried, setDried] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [crystals, setCrystals] = useState<number | null>(null);
  const [spat, setSpat] = useState(false);
  const [ans, setAns] = useState({ sand: "", salt: "" });
  const effWater = water + washVol;
  const filtrateWater = Math.max(0, effWater - 2);
  const saltInFiltrate = dissolvedSalt(MIX, effWater);
  const residue = residueMass(MIX, effWater, false);
  const residueReading = Math.round((residue + (dried ? 0 : 2.5)) * 100) / 100;

  const addWater = (v: number) => { if (filtered) return; setWater((w) => w + v); };
  const wash = () => { if (!filtered) return; setWashVol((w) => w + 10); };
  const evaporate = (v: number) => {
    const cur = remaining ?? filtrateWater;
    setRemaining(Math.max(0, Math.round((cur - v) * 10) / 10));
    setCrystals(null);
  };
  const cool = () => { const r = crystalsRecovered(saltInFiltrate, remaining ?? filtrateWater); setCrystals(Math.round(r.crystalsG * 100) / 100); setSpat(r.spat); };

  const submit = () => grade("filtration", "Filtration and crystallisation", "Separating sand and salt", (add) => {
    add(filtered && washVol > 0 && dried, 1, "You filtered, washed the residue and dried it before weighing.", "Filter, wash the residue with water (to remove salt) and dry it before weighing.");
    const sand = Number(ans.sand);
    add(ans.sand !== "" && filtered && Math.abs(sand - MIX.sandG) <= 0.3 && Math.abs((residue / 10) * 100 - sand * 10) < 100, 1, "Your sand mass is within 0.3 g of the true value (6.0 g).", `The dry, washed residue is sand: ${MIX.sandG.toFixed(1)} g.${ans.sand ? ` You wrote ${ans.sand}.` : ""} Unwashed residue still holds salt.`);
    add(crystals !== null && !spat, 1, "You evaporated until crystals were about to form, then cooled: good crystals with nothing lost by spitting.", crystals === null ? "You did not recover crystals from the filtrate." : "You evaporated to dryness, which makes the salt spit and gives poor powdery crystals. Stop when crystals first appear on a glass rod, then cool.");
    add(crystals !== null && crystals >= 0.65 * MIX.saltG, 1, `You recovered ${crystals} g of salt (${((crystals ?? 0) / MIX.saltG * 100).toFixed(0)} % of the 4.0 g in the mixture).`, `You recovered ${crystals ?? 0} g of the 4.0 g of salt. Wash the residue with water so no salt is lost, and do not stop evaporating too early.`);
    const salt = Number(ans.salt);
    add(ans.salt !== "" && Math.abs(salt - 40) <= 5, 1, "The mixture is 40 % salt and 60 % sand.", `The mixture is 6.0 g sand and 4.0 g salt: 60 % sand, 40 % salt.${ans.salt ? ` You wrote ${ans.salt} % salt.` : ""}`);
  });

  return (
    <Page title="Filtration and crystallisation" sub="You have 10.0 g of a sand and salt mixture. Separate it, find the percentage of each, and crystallise the salt from the solution. Salt dissolves at 36 g per 100 g of water.">
      <BenchStage spec={{ kind: "filter", mixed: water > 0 && !filtered, filtered, filtrateFrac: filtered ? Math.min(1, (remaining ?? filtrateWater) / 50) : 0, crystals: crystals !== null ? Math.min(1, crystals / 4) : 0, dishLevel: 0 }} />
      <div className="card"><h3>1 · Dissolve</h3>
        <div className="reagent">{[10, 25].map((v) => <button key={v} onClick={() => addWater(v)}>+ {v} cm³ water</button>)}<span className="hint">Water added: {water} cm³ · stir well</span>
          <button className="primary" disabled={water === 0 || filtered} onClick={() => setFiltered(true)}>Filter</button></div></div>
      {filtered && <div className="card"><h3>2 · Residue</h3>
        <div className="reagent"><button onClick={wash}>Wash residue with 10 cm³ water</button><button onClick={() => setDried(true)} disabled={dried}>Dry residue in an oven</button>
          <span className="hint">Washed with {washVol} cm³ · Balance reads <b>{residueReading.toFixed(2)} g</b>{dried ? "" : " (still damp)"}</span></div></div>}
      {filtered && <div className="card"><h3>3 · Crystallise the salt</h3>
        <div className="reagent"><button onClick={() => evaporate(5)}>Evaporate 5 cm³</button><button onClick={() => evaporate(1)}>Evaporate 1 cm³</button>
          <button className="primary" onClick={cool}>Cool, filter and dry the crystals</button>
          <span className="hint">Solution left: {(remaining ?? filtrateWater).toFixed(1)} cm³</span></div>
        {crystals !== null && <p>Mass of dry crystals: <b>{crystals.toFixed(2)} g</b>{spat ? ". The solution spat and the crystals are poor (powdery)." : "."}</p>}</div>}
      <div className="card"><h3>Results</h3>
        <div className="reagent">Mass of sand in the mixture / g: <input style={{ width: 80 }} inputMode="decimal" value={ans.sand} onChange={(e) => setAns({ ...ans, sand: e.target.value })} /></div>
        <div className="reagent">Percentage of salt in the mixture: <input style={{ width: 80 }} inputMode="decimal" value={ans.salt} onChange={(e) => setAns({ ...ans, salt: e.target.value })} /> %</div></div>
      <div className="reagent"><button className="primary" onClick={submit}>Submit report</button>
        <button onClick={() => { setWater(0); setFiltered(false); setWashVol(0); setDried(false); setRemaining(null); setCrystals(null); setSpat(false); }}>Start again</button></div>
    </Page>
  );
}

export function KineticsBench({ mode }: { mode: Mode }) {
  switch (mode) {
    case "rate": return <Rates key={mode} />;
    case "equilibrium": return <Equilibrium key={mode} />;
    case "organic-tests": return <OrganicTests key={mode} />;
    case "esterification": return <Esterification key={mode} />;
    case "redox": return <Redox key={mode} />;
    default: return <Filtration key={mode} />;
  }
}
