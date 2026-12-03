import { useMemo, useState } from "react";
import {
  GASES, GAS_TESTS, COLLECTIONS, RECIPES, gas, gasTest, prepareGas, recipe, jarIsPure,
  ELECTROLYTES, electrolyse, FARADAY, CELL_METALS, METAL_LABEL, E0, cell, LabError,
  type GasId, type Collection, type GasTest, type Prepared, type Electrolyte, type Electrodes, type CellMetal, type ElectrolysisResult,
} from "@engine";
import { Page, Sel, useGrader, shuffle } from "./QuickBench";
import { BenchStage } from "./BenchStage";

type Mode = "gas-prep" | "gas-tests" | "electrolysis" | "cell";
const errText = (e: unknown) => (e instanceof LabError ? e.message : String(e));

/* --------------------------- gas preparation --------------------------- */

const TARGETS: GasId[] = ["H2", "O2", "CO2", "NH3"];
function GasPrep() {
  const grade = useGrader();
  const [target, setTarget] = useState<GasId>(() => shuffle(TARGETS)[0]!);
  const [rid, setRid] = useState("");
  const [heat, setHeat] = useState(false);
  const [method, setMethod] = useState<Collection | "">("");
  const [fume, setFume] = useState(false);
  const [prep, setPrep] = useState<Prepared | null>(null);
  const [tests, setTests] = useState<{ t: GasTest; text: string; positive: boolean }[]>([]);
  const [ans, setAns] = useState("");
  const [msg, setMsg] = useState("");

  const run = () => {
    if (!rid || !method) { setMsg("Choose the reagents and a collection method."); return; }
    setMsg(""); setPrep(prepareGas(rid, heat, method)); setTests([]);
  };
  const doTest = (t: GasTest) => {
    if (!prep || !prep.gas) { setMsg("There is no gas in the jar to test."); return; }
    const r = gasTest(prep.gas, t);
    // a poorly collected jar is mostly air: only the strongest tests still respond
    const text = prep.collectedCm3 < 40 ? "No clear result: the jar is mostly air." : r.text;
    setTests((x) => [...x, { t, text, positive: prep.collectedCm3 >= 40 && r.positive }]);
  };

  const submit = () => grade("gas-prep", "Preparation of common gases", `Prepare and collect ${gas(target).name}`, (add) => {
    const r = rid ? recipe(rid) : null;
    add(!!r && r.gas === target, 1, `${r!.label} makes ${gas(target).name}.`, `${r ? `${r.label} does not make ${gas(target).name}. ${r.note}` : "No reagents chosen."}`);
    add(!!prep && prep.gas === target && jarIsPure(prep), 1, "You collected a jar of the gas by a suitable method.", prep && prep.gas === target ? `The jar is mostly air. ${prep.notes[prep.notes.length - 1]}` : "You did not collect a jar of the gas.");
    add(tests.some((t) => t.positive), 1, "You confirmed the gas with its test.", "You did not confirm the gas with a positive test.");
    add(ans === target, 1, `The gas is ${gas(target).name}. Correct.`, `The gas prepared should be ${gas(target).name}.${ans ? ` You said ${gas(ans as GasId).name}.` : ""}`);
    if (r && r.gas && gas(r.gas).hazard.match(/fume|Toxic/)) add(fume, 1, "You used the fume cupboard for a toxic gas.", "Ammonia is toxic and pungent: it must be prepared in a fume cupboard.");
  });

  return (
    <Page title="Preparation of common gases" sub={`Prepare and collect a jar of ${gas(target).name} (${gas(target).formula}), then show by a test that it is the right gas.`}>
      <BenchStage spec={{ kind: "gas", method: method || "over water", produced: !!prep?.produced, collectedCm3: prep?.collectedCm3 ?? 0, heated: heat && !!prep?.produced, gasId: prep?.gas ?? null, seq: 0 }} />
      <div className="card"><h3>1 · Reagents</h3>
        <div className="reagent"><Sel value={rid} onChange={(v) => { setRid(v); setPrep(null); }} options={RECIPES.map((r) => [r.id, r.label])} ph="Choose reagents…" />
          <label><input type="checkbox" checked={heat} onChange={(e) => setHeat(e.target.checked)} /> Heat the flask</label>
          <label><input type="checkbox" checked={fume} onChange={(e) => setFume(e.target.checked)} /> Work in a fume cupboard</label></div></div>
      <div className="card"><h3>2 · Collect by</h3>
        <div className="reagent">{COLLECTIONS.map((c) => <button key={c} className={method === c ? "on" : ""} onClick={() => { setMethod(c); setPrep(null); }}>{c}</button>)}
          <button className="primary" onClick={run}>Prepare the gas</button></div>
        {msg && <div className="error">{msg}</div>}
        {prep && <div className="hint">{prep.notes.map((n, i) => <div key={i}>{n}</div>)}{prep.produced && <div><b>Collected: {prep.collectedCm3} cm³</b></div>}</div>}</div>
      <div className="card"><h3>3 · Test the gas in the jar</h3>
        <div className="reagent">{GAS_TESTS.map((t) => <button key={t} onClick={() => doTest(t)}>{t}</button>)}</div>
        {tests.map((t, i) => <div key={i} className="hint"><b>{t.t}:</b> {t.text}</div>)}
        <label className="reagent">The gas is: <Sel value={ans} onChange={setAns} options={GASES.map((g) => [g.id, `${g.name} (${g.formula})`])} /></label></div>
      <div className="reagent"><button className="primary" onClick={submit}>Submit report</button>
        <button onClick={() => { setTarget(shuffle(TARGETS)[0]!); setRid(""); setPrep(null); setTests([]); setAns(""); setMethod(""); setHeat(false); setFume(false); }}>New task</button></div>
    </Page>
  );
}

/* --------------------------- gas identification --------------------------- */

function GasTests() {
  const grade = useGrader();
  const [jars] = useState<GasId[]>(() => shuffle(GASES.map((g) => g.id)).slice(0, 4));
  const [log, setLog] = useState<Record<number, { t: GasTest; text: string }[]>>({});
  const [ans, setAns] = useState<Record<number, string>>({});
  const test = (i: number, t: GasTest) => setLog((l) => ({ ...l, [i]: [...(l[i] ?? []), { t, text: gasTest(jars[i]!, t).text }] }));
  const submit = () => grade("gas-tests", "Gas identification", "Four unknown gas jars", (add) => {
    jars.forEach((g, i) => add(ans[i] === g, 1, `Jar ${i + 1} is ${gas(g).name}. Correct.`, `Jar ${i + 1} is ${gas(g).name} (${gas(g).formula}).${ans[i] ? ` You said ${gas(ans[i] as GasId).name}.` : ""}`));
  });
  return (
    <Page title="Gas identification" sub="Four jars hold four different gases from: hydrogen, oxygen, carbon dioxide, ammonia and chlorine. Identify each with the standard tests. Chlorine and ammonia are toxic: this is a demonstration in a fume cupboard.">
      <table className="chemtable"><thead><tr><th>Jar</th><th>Tests</th><th>Observations</th><th>Your answer</th></tr></thead>
        <tbody>{jars.map((_, i) => (
          <tr key={i}><td><b>{i + 1}</b></td>
            <td><div className="reagent">{GAS_TESTS.map((t) => <button key={t} onClick={() => test(i, t)}>{t}</button>)}</div></td>
            <td>{(log[i] ?? []).map((l, j) => <div key={j} className="hint"><b>{l.t}:</b> {l.text}</div>)}</td>
            <td><Sel value={ans[i] ?? ""} onChange={(v) => setAns({ ...ans, [i]: v })} options={GASES.map((g) => [g.id, `${g.name}`])} /></td></tr>
        ))}</tbody></table>
      <button className="primary" onClick={submit}>Submit report</button>
    </Page>
  );
}

/* ------------------------------- electrolysis ------------------------------- */

interface Run { label: string; res: ElectrolysisResult; amps: number; secs: number }
function Electrolysis() {
  const grade = useGrader();
  const [elec, setElec] = useState<Electrolyte>("CuSO4");
  const [elds, setElds] = useState<Electrodes>("carbon");
  const [amps, setAmps] = useState(1);
  const [secs, setSecs] = useState(0);
  const [runs, setRuns] = useState<Run[]>([]);
  const [msg, setMsg] = useState("");
  const [ans, setAns] = useState({ cath: "", anC: "", anCu: "", ratio: "", mass: "" });
  const res = useMemo(() => (secs > 0 ? electrolyse({ electrolyte: elec, electrodes: elds }, amps, secs) : null), [elec, elds, amps, secs]);
  const label = `${ELECTROLYTES.find((e) => e.id === elec)!.label}, ${elds} electrodes`;
  const [running, setRunning] = useState(false);
  const bump = () => { setRunning(true); window.setTimeout(() => setRunning(false), 2200); };
  const record = () => { if (!res) { setMsg("Run the electrolysis first."); return; } setRuns((r) => [...r, { label, res, amps, secs }]); setMsg(""); };

  const submit = () => grade("electrolysis", "Electrolysis", "Copper(II) sulphate and acidified water", (add) => {
    add(ans.cath === "copper", 1, "Copper is deposited at the cathode from copper(II) sulphate solution.", "Cu²⁺ ions are discharged at the cathode, so copper is deposited.");
    add(ans.anC === "oxygen", 1, "With carbon electrodes oxygen is released at the anode (OH⁻ ions are discharged).", "With carbon electrodes in CuSO₄(aq), oxygen is released at the anode.");
    add(ans.anCu === "dissolves", 1, "With copper electrodes the anode dissolves and the blue colour stays the same.", "With copper electrodes the copper anode dissolves, replacing the Cu²⁺ that is removed at the cathode.");
    add(ans.ratio === "2:1", 1, "Hydrogen and oxygen are produced in a 2 : 1 volume ratio.", "Water decomposes as 2H₂O → 2H₂ + O₂, so hydrogen : oxygen = 2 : 1 by volume.");
    const expected = (1 * 600 / (2 * FARADAY)) * 63.5;
    const m = Number(ans.mass);
    add(ans.mass !== "" && Math.abs(m - expected) / expected <= 0.05, 2, `Mass of copper ${m} g is correct: Q = It = 600 C; n(e⁻) = Q ÷ 96 500; n(Cu) = n(e⁻) ÷ 2; m = n × 63.5.`, `For 1.00 A for 600 s: Q = 600 C, n(e⁻) = 600 ÷ 96 500, n(Cu) = half of that, m = n × 63.5 = ${expected.toFixed(3)} g.${ans.mass ? ` You wrote ${ans.mass}.` : ""}`);
  });

  return (
    <Page title="Electrolysis" sub="Choose an electrolyte and electrodes, set the current, and electrolyse in 60 s steps. Weigh electrodes and collect gases to see what is formed at each electrode.">
      <div className="card reagent">
        <Sel value={elec} onChange={(v) => { setElec(v as Electrolyte); setSecs(0); }} options={ELECTROLYTES.map((e) => [e.id, e.label])} />
        <Sel value={elds} onChange={(v) => { setElds(v as Electrodes); setSecs(0); }} options={[["carbon", "carbon (graphite) electrodes"], ["copper", "copper electrodes"]]} />
        <Sel value={String(amps)} onChange={(v) => { setAmps(Number(v)); setSecs(0); }} options={[["0.5", "0.5 A"], ["1", "1.0 A"], ["1.5", "1.5 A"]]} />
        <button onClick={() => { try { setSecs((s) => s + 60); setMsg(""); bump(); } catch (e) { setMsg(errText(e)); } }}>Run 60 s more</button>
        <button onClick={() => setSecs(0)}>Reset cell</button>
        <button onClick={record}>Record in table</button></div>
      {msg && <div className="error">{msg}</div>}
      <BenchStage spec={{ kind: "electro", electrolyte: elec, electrodes: elds, amps, secs, running, cathodeGasCm3: res?.cathode.gasCm3 ?? 0, anodeGasCm3: res?.anode.gasCm3 ?? 0, cathodeCu: res?.cathode.product === "copper", anodeCu: elds === "copper" && elec === "CuSO4" && secs > 0, fade: elec === "CuSO4" && elds === "carbon" ? secs / 1500 : 0 }} />
      <div className="card">
        <h3>{label}: {amps} A for {secs} s</h3>
        {res ? (
          <div className="hint">
            <div><b>Cathode (−):</b> {res.cathode.observation}{res.cathode.massGainG > 0 ? ` Mass gain ${res.cathode.massGainG.toFixed(3)} g.` : ""}{res.cathode.gasCm3 > 0 ? ` Gas collected: ${res.cathode.gasCm3.toFixed(0)} cm³.` : ""}</div>
            <div><b>Anode (+):</b> {res.anode.observation}{res.anode.massLossG > 0 ? ` Mass loss ${res.anode.massLossG.toFixed(3)} g.` : ""}{res.anode.gasCm3 > 0 ? ` Gas collected: ${res.anode.gasCm3.toFixed(0)} cm³.` : ""}</div>
            <div><b>Solution:</b> {res.solution}</div>
          </div>
        ) : <p className="hint">Not started. Click “Run 60 s more”.</p>}
      </div>
      <table className="chemtable"><thead><tr><th>Experiment</th><th>I / A</th><th>t / s</th><th>Cathode</th><th>Anode</th></tr></thead>
        <tbody>{runs.map((r, i) => <tr key={i}><td>{r.label}</td><td>{r.amps}</td><td>{r.secs}</td>
          <td>{r.res.cathode.product}{r.res.cathode.massGainG ? `, +${r.res.cathode.massGainG.toFixed(3)} g` : ""}{r.res.cathode.gasCm3 ? `, ${r.res.cathode.gasCm3.toFixed(0)} cm³` : ""}</td>
          <td>{r.res.anode.product}{r.res.anode.massLossG ? `, −${r.res.anode.massLossG.toFixed(3)} g` : ""}{r.res.anode.gasCm3 ? `, ${r.res.anode.gasCm3.toFixed(0)} cm³` : ""}</td></tr>)}</tbody></table>
      <div className="card"><h3>Conclusions</h3>
        <div className="reagent">Product at the cathode, CuSO₄(aq): <Sel value={ans.cath} onChange={(v) => setAns({ ...ans, cath: v })} options={[["copper", "copper"], ["hydrogen", "hydrogen"], ["oxygen", "oxygen"]]} /></div>
        <div className="reagent">Product at a carbon anode, CuSO₄(aq): <Sel value={ans.anC} onChange={(v) => setAns({ ...ans, anC: v })} options={[["oxygen", "oxygen"], ["copper", "copper"], ["hydrogen", "hydrogen"], ["chlorine", "chlorine"]]} /></div>
        <div className="reagent">Copper anode in CuSO₄(aq): <Sel value={ans.anCu} onChange={(v) => setAns({ ...ans, anCu: v })} options={[["dissolves", "dissolves (loses mass)"], ["gains", "gains a coating"], ["unchanged", "unchanged"]]} /></div>
        <div className="reagent">Volume ratio H₂ : O₂ from acidified water: <Sel value={ans.ratio} onChange={(v) => setAns({ ...ans, ratio: v })} options={[["1:1", "1 : 1"], ["2:1", "2 : 1"], ["1:2", "1 : 2"]]} /></div>
        <div className="reagent">Mass of copper deposited by 1.00 A in 600 s (Cu = 63.5, F = 96 500 C mol⁻¹) / g: <input style={{ width: 90 }} inputMode="decimal" value={ans.mass} onChange={(e) => setAns({ ...ans, mass: e.target.value })} /></div></div>
      <button className="primary" onClick={submit}>Submit report</button>
    </Page>
  );
}

/* ---------------------------------- cells ---------------------------------- */

function Cells() {
  const grade = useGrader();
  const [a, setA] = useState<CellMetal>("Zn");
  const [b, setB] = useState<CellMetal>("Cu");
  const [ca, setCa] = useState(1);
  const [cb, setCb] = useState(1);
  const [bridge, setBridge] = useState(true);
  const [shown, setShown] = useState<ReturnType<typeof cell> | null>(null);
  const [rows, setRows] = useState<{ a: CellMetal; b: CellMetal; v: number; anode: CellMetal; conc: boolean; bridge: boolean }[]>([]);
  const [ans, setAns] = useState({ e: "", anode: "", nobridge: "" });
  const [rank, setRank] = useState<string[]>(Array(6).fill(""));
  const [msg, setMsg] = useState("");

  const measure = () => {
    try { const r = cell(a, b, ca, cb, bridge); setShown(r); setRows((x) => [...x, { a, b, v: r.voltage, anode: r.anode, conc: ca === 1 && cb === 1, bridge }]); setMsg(""); } catch (e) { setMsg(errText(e)); }
  };
  const pairsDone = new Set(rows.filter((r) => r.bridge && r.conc).map((r) => [r.a, r.b].sort().join("-")));

  const submit = () => grade("cell", "Electrochemical cells", "Metal pairs and cell voltages", (add) => {
    add(pairsDone.size >= 5, 1, `You measured ${pairsDone.size} different metal pairs with 1.0 mol dm⁻³ solutions and a salt bridge.`, `You measured ${pairsDone.size} different pairs under standard conditions (1.0 mol dm⁻³, salt bridge). Measure at least 5.`);
    const e = Number(ans.e);
    add(ans.e !== "" && Math.abs(e - 1.1) <= 0.05, 1, "E(cell) for zinc/copper is 1.10 V.", `E(cell) = E(Cu²⁺/Cu) − E(Zn²⁺/Zn) = +0.34 − (−0.76) = 1.10 V.${ans.e ? ` You wrote ${ans.e}.` : ""}`);
    add(ans.anode === "Zn", 1, "Zinc is the anode (negative electrode): it is oxidised and dissolves.", "Zinc is more reactive, so it loses electrons: it is the anode and dissolves.");
    add(ans.nobridge === "0", 1, "Without a salt bridge the circuit is incomplete and no current flows (0 V).", "Without a salt bridge no ions can move between the half-cells, so the circuit is incomplete and the voltmeter reads 0 V.");
    const expected = [...CELL_METALS].sort((x, y) => E0[x] - E0[y]);
    add(rank.join() === expected.join(), 2, "Your electrochemical series is correct: Mg, Zn, Fe, Pb, Cu, Ag (strongest reducing agent first).", `The order from strongest reducing agent (most negative potential) is ${expected.map((m) => METAL_LABEL[m]).join(", ")}.`);
  });

  return (
    <Page title="Electrochemical cells" sub="Build a cell from two metals in solutions of their own ions. Measure the voltage for several pairs, then rank the metals.">
      <BenchStage spec={{ kind: "cell", a, b, bridge, volts: shown?.voltage ?? 0 }} />
      <div className="card reagent">
        <Sel value={a} onChange={(v) => setA(v as CellMetal)} options={CELL_METALS.map((m) => [m, METAL_LABEL[m]])} />
        in <Sel value={String(ca)} onChange={(v) => setCa(Number(v))} options={[["1", "1.0 mol dm⁻³"], ["0.1", "0.1 mol dm⁻³"], ["0.01", "0.01 mol dm⁻³"]]} />
        <b>|</b>
        <Sel value={b} onChange={(v) => setB(v as CellMetal)} options={CELL_METALS.map((m) => [m, METAL_LABEL[m]])} />
        in <Sel value={String(cb)} onChange={(v) => setCb(Number(v))} options={[["1", "1.0 mol dm⁻³"], ["0.1", "0.1 mol dm⁻³"], ["0.01", "0.01 mol dm⁻³"]]} />
        <label><input type="checkbox" checked={bridge} onChange={(e) => setBridge(e.target.checked)} /> Salt bridge</label>
        <button className="primary" onClick={measure}>Measure voltage</button></div>
      {msg && <div className="error">{msg}</div>}
      {shown && <div className="card"><h3 style={{ fontSize: 28 }}>{shown.voltage.toFixed(2)} V</h3><p className="hint">{shown.observation}</p></div>}
      <table className="chemtable"><thead><tr><th>Cell</th><th>1.0 mol dm⁻³?</th><th>Salt bridge</th><th>Voltage</th><th>Negative electrode</th></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}><td>{METAL_LABEL[r.a]} | {METAL_LABEL[r.b]}</td><td>{r.conc ? "yes" : "no"}</td><td>{r.bridge ? "yes" : "no"}</td><td>{r.v.toFixed(2)} V</td><td>{r.bridge ? METAL_LABEL[r.anode] : "–"}</td></tr>)}</tbody></table>
      <div className="card"><h3>Conclusions</h3>
        <div className="reagent">E(cell) of the Zn | Cu cell at 1.0 mol dm⁻³ / V: <input style={{ width: 80 }} inputMode="decimal" value={ans.e} onChange={(e) => setAns({ ...ans, e: e.target.value })} /></div>
        <div className="reagent">Anode in the Zn | Cu cell: <Sel value={ans.anode} onChange={(v) => setAns({ ...ans, anode: v })} options={[["Zn", "zinc"], ["Cu", "copper"]]} /></div>
        <div className="reagent">Voltage with no salt bridge: <Sel value={ans.nobridge} onChange={(v) => setAns({ ...ans, nobridge: v })} options={[["0", "0 V (no current)"], ["same", "the same as with a bridge"], ["half", "about half"]]} /></div>
        <div className="reagent">Metals, strongest reducing agent first:{rank.map((r, i) => <Sel key={i} value={r} onChange={(v) => setRank(rank.map((x, j) => (j === i ? v : x)))} options={CELL_METALS.map((m) => [m, METAL_LABEL[m]])} ph={`${i + 1}`} />)}</div></div>
      <button className="primary" onClick={submit}>Submit report</button>
    </Page>
  );
}

export function GasElectroBench({ mode }: { mode: Mode }) {
  if (mode === "gas-prep") return <GasPrep key={mode} />;
  if (mode === "gas-tests") return <GasTests key={mode} />;
  if (mode === "electrolysis") return <Electrolysis key={mode} />;
  return <Cells key={mode} />;
}
