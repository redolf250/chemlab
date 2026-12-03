import { useMemo, useState } from "react";
import {
  cleanLoop, flameTest, cleanLoopAction, FLAME_COLOUR, FLAME_ION_NAME, SALT_SOLUTIONS, salt, mixSolutions,
  halogenTest, HALOGEN_ORDER, HALOGEN_WATER_COLOUR, REACTIVITY, METAL_NAME, SALT_CATIONS, metalWithColdWater, metalWithAcid,
  displacement, ERROR_SCENARIOS, errorDirection, concWithError, INSTRUMENTS, apparentVolume, readingOk,
  makeSolution, mix, solvePH, getIndicator, indicatorColour, LabError,
  type FlameIon, type Loop, type Halogen, type Metal, type Eye, type Instrument,
} from "@engine";
import { useStore } from "../store";
import { BenchStage } from "./BenchStage";

type Mode = "flame" | "solubility-tests" | "apparatus-id" | "measure-volume" | "error-analysis" | "halogen" | "reactivity" | "naoh-purity";
type Fb = { ok: boolean; text: string };

export function useGrader() {
  const addReport = useStore((s) => s.addReport);
  return (experiment: string, title: string, detail: string, build: (add: (ok: boolean, pts: number, good: string, bad: string) => void) => void) => {
    const fb: Fb[] = [];
    let score = 0, out = 0;
    build((ok, pts, good, bad) => { out += pts; if (ok) score += pts; fb.push({ ok, text: ok ? good : bad }); });
    addReport({ experiment, title, detail, score, outOf: out, feedback: fb });
  };
}

export const shuffle = <T,>(a: T[]): T[] => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; } return b; };
export const Page = ({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) => (
  <div className="page quick"><h1>{title}</h1><p className="sub">{sub}</p>{children}</div>
);
export const Sel = ({ value, onChange, options, ph = "Choose…" }: { value: string; onChange: (v: string) => void; options: [string, string][]; ph?: string }) => (
  <select value={value} onChange={(e) => onChange(e.target.value)}><option value="">{ph}</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
);

/* ------------------------------- flame tests ------------------------------- */

const FLAME_HEX: Record<string, string> = { "golden yellow": "#ffb300", lilac: "#b48cff", "crimson red": "#e0143c", "brick red": "#e8531c", "apple green": "#7fe05a", "blue-green": "#25c9b0" };
const FLAME_POOL: FlameIon[] = ["Na", "K", "Li", "Ca", "Ba", "Cu", "Mg"];
function FlameTests() {
  const grade = useGrader();
  const [unknowns, setUnknowns] = useState<FlameIon[]>(() => shuffle(FLAME_POOL).slice(0, 5));
  const [loop, setLoop] = useState<Loop>(cleanLoop());
  const [obs, setObs] = useState<Record<number, string[]>>({});
  const [dirty, setDirty] = useState(false);
  const [log, setLog] = useState("The loop is clean.");
  const [flame, setFlame] = useState<{ hex: string | null; seq: number }>({ hex: null, seq: 0 });
  const [ans, setAns] = useState<Record<number, string>>({});

  const test = (i: number) => {
    if (loop.contaminant && loop.contaminant !== unknowns[i]) setDirty(true);
    const r = flameTest(loop, unknowns[i]!);
    setLoop(r.loop); setObs((o) => ({ ...o, [i]: [...(o[i] ?? []), r.observation] })); setLog(r.observation);
    const own = FLAME_COLOUR[unknowns[i]!];
    const old = loop.contaminant && loop.contaminant !== unknowns[i] ? FLAME_COLOUR[loop.contaminant] : null;
    const name = old ?? own;
    setFlame((f) => ({ hex: name ? FLAME_HEX[name] ?? null : null, seq: f.seq + 1 }));
  };
  const clean = () => { const r = cleanLoopAction(); setLoop(r.loop); setLog(r.observation); };

  const submit = () => grade("flame", "Flame tests", "Five unknown metal salts", (add) => {
    unknowns.forEach((ion, i) => add(ans[i] === ion, 1, `Sample ${i + 1} is ${FLAME_ION_NAME[ion]}${FLAME_COLOUR[ion] ? ` (${FLAME_COLOUR[ion]})` : " (no flame colour)"}. Correct.`, `Sample ${i + 1} is ${FLAME_ION_NAME[ion]}${FLAME_COLOUR[ion] ? ` (${FLAME_COLOUR[ion]})` : " (no flame colour)"}.${ans[i] ? ` You said ${FLAME_ION_NAME[ans[i] as FlameIon]}.` : ""}`));
    add(!dirty, 1, "You cleaned the loop between samples.", "You tested a sample on a loop still carrying the previous one, so the colours were mixed. Dip the loop in concentrated HCl and burn it clean between samples.");
  });

  return (
    <Page title="Flame tests" sub="Identify five unknown metal salts from their flame colours. Magnesium and iron give no characteristic colour.">
      <BenchStage spec={{ kind: "flame", hex: flame.hex, seq: flame.seq, labels: unknowns.map((_, i) => String(i + 1)) }} />
      <div className="card"><h3>Reference colours</h3>
        <p className="hint">{(Object.keys(FLAME_COLOUR) as FlameIon[]).map((k) => `${FLAME_ION_NAME[k]}: ${FLAME_COLOUR[k] ?? "none"}`).join(" · ")}</p></div>
      <div className="card"><h3>Loop</h3><div className="reagent"><button onClick={clean}>Clean the loop (conc. HCl, then flame)</button><span className="hint">{log}</span></div></div>
      <table className="chemtable"><thead><tr><th>Sample</th><th>Test</th><th>Observations</th><th>Your answer</th></tr></thead>
        <tbody>{unknowns.map((_, i) => (
          <tr key={i}><td><b>{i + 1}</b></td><td><button onClick={() => test(i)}>Hold in flame</button></td>
            <td>{(obs[i] ?? []).map((o, j) => <div key={j}>{o}</div>)}</td>
            <td><Sel value={ans[i] ?? ""} onChange={(v) => setAns({ ...ans, [i]: v })} options={FLAME_POOL.map((k) => [k, FLAME_ION_NAME[k]])} /></td></tr>
        ))}</tbody></table>
      <div className="reagent"><button className="primary" onClick={submit}>Submit report</button>
        <button onClick={() => { setUnknowns(shuffle(FLAME_POOL).slice(0, 5)); setObs({}); setAns({}); setLoop(cleanLoop()); setDirty(false); setLog("The loop is clean."); }}>New unknowns</button></div>
    </Page>
  );
}

/* ----------------------------- solubility tests ----------------------------- */

const PAIRS: [string, string][] = [["AgNO3", "NaCl"], ["BaCl2", "Na2SO4"], ["NaCl", "Na2SO4"], ["PbNO3", "KI"], ["CuSO4", "NaOH"], ["CaCl2", "Na2CO3"], ["ZnSO4", "MgSO4"], ["FeCl3", "NaOH"]];
function SolubilityTests() {
  const grade = useGrader();
  const [pred, setPred] = useState<Record<number, string>>({});
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const mixes = useMemo(() => PAIRS.map(([a, b]) => mixSolutions(a, b)), []);

  const submit = () => grade("solubility-tests", "Solubility tests", "Predicting precipitates", (add) => {
    PAIRS.forEach(([a, b], i) => {
      const actual = mixes[i]!.precipitates.length > 0;
      const p = pred[i];
      const label = `${salt(a).formula} + ${salt(b).formula}`;
      add(revealed[i] === true && p === (actual ? "yes" : "no"), 1, `${label}: you predicted correctly. ${mixes[i]!.text}`, `${label}: ${p ? `you predicted ${p === "yes" ? "a precipitate" : "no precipitate"}` : "no prediction made"}${revealed[i] ? "" : " before mixing"}. ${mixes[i]!.text}`);
    });
  });

  return (
    <Page title="Solubility tests" sub="For each pair of solutions, predict whether a precipitate forms, then mix them. Swap the partners: the cation of one with the anion of the other.">
      <BenchStage spec={{ kind: "tubes", tubes: PAIRS.map((_, i) => ({ id: i, liquid: "colourless", ppt: revealed[i] ? mixes[i]!.precipitates[0]?.colour ?? null : null, label: String(i + 1) })), bottles: [], active: null, dropSeq: 0, activeBottle: null }} />
      <div className="card"><p className="hint">Rules: all nitrates, and all Na⁺ and K⁺ salts, are soluble. Chlorides are soluble except AgCl and PbCl₂. Sulphates are soluble except BaSO₄ and PbSO₄. Most carbonates and hydroxides are insoluble.</p></div>
      <table className="chemtable"><thead><tr><th>Mix</th><th>Your prediction</th><th></th><th>Result</th></tr></thead>
        <tbody>{PAIRS.map(([a, b], i) => (
          <tr key={i}><td>{salt(a).formula}(aq) + {salt(b).formula}(aq)</td>
            <td><Sel value={pred[i] ?? ""} onChange={(v) => !revealed[i] && setPred({ ...pred, [i]: v })} options={[["yes", "precipitate forms"], ["no", "no precipitate"]]} /></td>
            <td><button disabled={!pred[i] || revealed[i]} onClick={() => setRevealed({ ...revealed, [i]: true })}>Mix</button></td>
            <td>{revealed[i] ? mixes[i]!.text : ""}</td></tr>
        ))}</tbody></table>
      <button className="primary" onClick={submit}>Submit report</button>
    </Page>
  );
}

/* ----------------------------- apparatus identification ----------------------------- */

const APPARATUS: [string, string][] = [
  ["burette", "A long graduated glass tube with a tap, used to add measured, variable volumes of a solution during a titration."],
  ["pipette", "A glass tube with one mark, used to deliver a fixed volume (e.g. 25.0 cm³) of a solution accurately."],
  ["volumetric flask", "A flat-bottomed flask with a long neck and a single mark, used to prepare a solution of exact volume."],
  ["conical flask", "A cone-shaped flask used to hold the solution being titrated; it can be swirled without spilling."],
  ["measuring cylinder", "A tall graduated cylinder used to measure approximate volumes of liquid."],
  ["beaker", "A wide, flat-bottomed container used to hold, mix and heat liquids; not accurate for measuring."],
  ["filter funnel", "A cone used with filter paper to separate an insoluble solid from a liquid."],
  ["crucible", "A small porcelain dish used to heat solids strongly, for example to drive off water of crystallisation."],
  ["tripod and gauze", "A stand with a wire mesh that supports a beaker or flask above a Bunsen burner."],
  ["thermometer", "Used to measure temperature, for example in heating curves and calorimetry."],
  ["evaporating dish", "A shallow porcelain basin used to evaporate a solution to obtain crystals."],
  ["dropping pipette", "A rubber-bulbed glass tube used to add liquid a drop at a time, for example indicator."],
];
function ApparatusId() {
  const grade = useGrader();
  const order = useMemo(() => shuffle(APPARATUS).slice(0, 10), []);
  const [ans, setAns] = useState<Record<number, string>>({});
  const names = useMemo(() => APPARATUS.map(([n]) => n).sort(), []);
  const submit = () => grade("apparatus-id", "Apparatus identification", "Names and uses", (add) => {
    order.forEach(([n], i) => add(ans[i] === n, 1, `${n}: correct.`, `This is the ${n}.${ans[i] ? ` You chose ${ans[i]}.` : ""}`));
  });
  return (
    <Page title="Apparatus identification" sub="Match each description of use to the apparatus.">
      {order.map(([, d], i) => (
        <div key={i} className="card reagent"><span style={{ flex: 1 }}><b>{i + 1}.</b> {d}</span>
          <Sel value={ans[i] ?? ""} onChange={(v) => setAns({ ...ans, [i]: v })} options={names.map((n) => [n, n])} /></div>
      ))}
      <button className="primary" onClick={submit}>Submit report</button>
    </Page>
  );
}

/* ------------------------------ measuring volumes ------------------------------ */

function Meniscus({ inst, value }: { inst: Instrument; value: number }) {
  const H = 220, top = 20, W = 140;
  const isBurette = inst.id === "burette";
  const yOf = (v: number) => (isBurette ? top + (v / inst.capacityCm3) * H : top + H - (v / inst.capacityCm3) * H);
  const major = inst.id === "cyl100" ? 10 : 5;
  const marks: number[] = [];
  for (let v = 0; v <= inst.capacityCm3; v += major) marks.push(v);
  const ym = yOf(value);
  return (
    <svg viewBox={`0 0 ${W} ${H + 40}`} width="160" height="260" aria-label={inst.name}>
      <rect x="50" y={top} width="34" height={H} fill="none" stroke="#9fb4c4" strokeWidth="2" />
      <rect x="51" y={isBurette ? ym : ym} width="32" height={isBurette ? top + H - ym : top + H - ym} fill="#5aa9e6" opacity="0.75" />
      {isBurette && <rect x="51" y={top} width="32" height={ym - top} fill="#eaf4fb" opacity="0.15" />}
      {marks.map((v) => <g key={v}><line x1="84" x2="96" y1={yOf(v)} y2={yOf(v)} stroke="#e6edf3" /><text x="100" y={yOf(v) + 4} fontSize="10" fill="#9fb4c4">{v}</text></g>)}
      <line x1="46" x2="88" y1={ym} y2={ym} stroke="#0b1a2b" strokeWidth="1.5" />
      <text x="2" y={ym + 4} fontSize="9" fill="#f4a261">meniscus</text>
    </svg>
  );
}

function MeasureVolume() {
  const grade = useGrader();
  const trials = useMemo(() => INSTRUMENTS.flatMap((inst) => [0, 1].map(() => {
    const step = inst.id === "burette" ? 0.05 : inst.id === "cyl25" ? 0.5 : 1;
    const v = Math.round((inst.capacityCm3 * (0.15 + Math.random() * 0.7)) / step) * step;
    return { inst, v: Math.round(v * 100) / 100 };
  })), []);
  const [i, setI] = useState(0);
  const [eye, setEye] = useState<Eye>("above");
  const [reading, setReading] = useState("");
  const [done, setDone] = useState<{ ok: boolean; eye: Eye; reading: number }[]>([]);
  const t = trials[i];
  const answer = () => {
    if (!t || reading === "") return;
    const r = Number(reading);
    setDone((d) => [...d, { ok: readingOk(t.v, r, t.inst) && eye === "level", eye, reading: r }]);
    setReading(""); setEye("above"); setI(i + 1);
  };
  const submit = () => grade("measure-volume", "Measuring volumes", `${trials.length} readings`, (add) => {
    trials.forEach((tr, k) => {
      const d = done[k];
      const unit = tr.inst.readTo;
      add(!!d && d.ok, 1, `${tr.inst.name}: correct, ${tr.v} cm³, read with your eye level with the meniscus.`,
        !d ? `${tr.inst.name}: not read.` : readingOk(tr.v, d.reading, tr.inst) ? `${tr.inst.name}: the value was right but your eye was ${d.eye} the meniscus, so it was luck. Read with your eye level (parallax error).` : `${tr.inst.name}: the true value was ${tr.v} cm³; you read ${d.reading}. Read the bottom of the meniscus to the nearest ${unit} cm³${d.eye !== "level" ? ", with your eye level" : ""}.`);
    });
  });
  return (
    <Page title="Measuring volumes" sub="Read the bottom of the meniscus. Put your eye level with it first: if you look from above or below, the meniscus seems to sit against the wrong mark (parallax).">
      {t ? (
        <div className="card reagent" style={{ alignItems: "flex-start" }}>
          <Meniscus inst={t.inst} value={apparentVolume(t.v, t.inst, eye)} />
          <div style={{ display: "grid", gap: 8 }}>
            <b>Reading {i + 1} of {trials.length}: {t.inst.name}</b>
            <div className="reagent">Eye position:{(["above", "level", "below"] as Eye[]).map((e) => <button key={e} className={eye === e ? "on" : ""} onClick={() => setEye(e)}>{e}</button>)}</div>
            <label>Reading / cm³ <input value={reading} inputMode="decimal" onChange={(e) => setReading(e.target.value)} /></label>
            <p className="hint">Scale: each division is {t.inst.divisionCm3} cm³. {t.inst.id === "burette" ? "Burette readings increase downwards. " : ""}Record to the nearest {t.inst.readTo} cm³.</p>
            <button onClick={answer}>Record reading</button>
          </div>
        </div>
      ) : <div className="card"><p>All readings recorded.</p></div>}
      <button className="primary" onClick={submit}>Submit report</button>
    </Page>
  );
}

/* -------------------------------- error analysis -------------------------------- */

function ErrorAnalysis() {
  const grade = useGrader();
  const [pred, setPred] = useState<Record<string, string>>({});
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const submit = () => grade("error-analysis", "Error analysis in titration", "Effect of six common errors", (add) => {
    for (const e of ERROR_SCENARIOS) {
      const d = errorDirection(e);
      add(shown[e.id] === true && pred[e.id] === d, 1, `${e.text} The titre is ${d}. ${e.why}`, `${e.text} The titre is ${d}${pred[e.id] ? `, not ${pred[e.id]}` : ""}${shown[e.id] ? "" : " (you did not run it)"}. ${e.why}`);
    }
  });
  return (
    <Page title="Error analysis in titration" sub="True titre: 25.00 cm³ of 0.100 mol dm⁻³ NaOH for 25.0 cm³ of acid. For each mistake, predict its effect on the titre, then run it.">
      {ERROR_SCENARIOS.map((e) => {
        const d = errorDirection(e);
        return (
          <div key={e.id} className="card"><p>{e.text}</p>
            <div className="reagent"><Sel value={pred[e.id] ?? ""} onChange={(v) => !shown[e.id] && setPred({ ...pred, [e.id]: v })} options={[["too high", "titre too high"], ["too low", "titre too low"], ["no significant effect", "no significant effect"]]} />
              <button disabled={!pred[e.id] || shown[e.id]} onClick={() => setShown({ ...shown, [e.id]: true })}>Run titration with this error</button></div>
            {shown[e.id] && <p className="hint">Titre {(25 + e.titreChangeCm3).toFixed(2)} cm³ → calculated acid concentration {concWithError(e).toFixed(4)} mol dm⁻³ ({(((concWithError(e) - 0.1) / 0.1) * 100).toFixed(1)} %). Effect: {d}.</p>}
          </div>
        );
      })}
      <button className="primary" onClick={submit}>Submit report</button>
    </Page>
  );
}

/* ------------------------------ halogen displacement ------------------------------ */

const HNAME: Record<Halogen, string> = { Cl: "chlorine", Br: "bromine", I: "iodine" };
function Halogens() {
  const grade = useGrader();
  const [tested, setTested] = useState<Record<string, string>>({});
  const [rank, setRank] = useState<string[]>(["", "", ""]);
  const [eq, setEq] = useState("");
  const run = (h: Halogen, x: Halogen) => setTested((t) => ({ ...t, [`${h}${x}`]: halogenTest(h, x).observation }));
  const EQS = ["Cl₂ + 2KBr → 2KCl + Br₂", "Br₂ + 2KCl → 2KBr + Cl₂", "Cl₂ + KBr → KCl + Br"];
  const submit = () => grade("halogen", "Halogen displacement", "Chlorine, bromine and iodine", (add) => {
    const n = Object.keys(tested).length;
    add(n >= 6, 1, `You tried ${n} combinations.`, `You tried ${n} combinations. Try at least six so the pattern is clear.`);
    add(rank.join() === HALOGEN_ORDER.join(), 2, "Reactivity decreases down the group: chlorine > bromine > iodine.", `The order is chlorine > bromine > iodine: a halogen displaces any halide below it in the group.${rank[0] ? ` You wrote ${rank.map((r) => HNAME[r as Halogen] ?? "?").join(" > ")}.` : ""}`);
    add(eq === EQS[0], 1, "Correct equation: Cl₂ + 2KBr → 2KCl + Br₂.", "The equation for chlorine and potassium bromide is Cl₂ + 2KBr → 2KCl + Br₂.");
  });
  return (
    <Page title="Halogen displacement" sub="Add each halogen water to each potassium halide solution and watch for a colour change.">
      <BenchStage spec={{ kind: "tubes", tubes: Object.keys(tested).map((k, i) => {
        const h = k.startsWith("Cl") ? "Cl" : k.startsWith("Br") ? "Br" : "I";
        const x = k.slice(h.length) as Halogen;
        const own: Record<string, string> = { Cl: "#d9e8a0", Br: "#f28c28", I: "#7a4a22" };
        const hex = halogenTest(h as Halogen, x).displaced ? own[x]! : own[h]!;
        return { id: i, liquid: hex, label: `${h[0]}${x[0]}` };
      }), bottles: [{ label: "Cl₂", colour: "#d9e8a0" }, { label: "Br₂", colour: "#f28c28" }, { label: "I₂", colour: "#7a4a22" }], active: null, dropSeq: Object.keys(tested).length, activeBottle: null }} />
      <table className="chemtable"><thead><tr><th></th>{HALOGEN_ORDER.map((x) => <th key={x}>K{x}(aq)</th>)}</tr></thead>
        <tbody>{HALOGEN_ORDER.map((h) => (
          <tr key={h}><td><b>{HNAME[h]} water</b> ({HALOGEN_WATER_COLOUR[h]})</td>
            {HALOGEN_ORDER.map((x) => <td key={x}><button onClick={() => run(h, x)}>Mix</button><div className="hint">{tested[`${h}${x}`]}</div></td>)}</tr>
        ))}</tbody></table>
      <div className="card"><h3>Conclusions</h3>
        <div className="reagent">Reactivity, most to least:{[0, 1, 2].map((i) => <Sel key={i} value={rank[i]!} onChange={(v) => setRank(rank.map((r, j) => (j === i ? v : r)))} options={HALOGEN_ORDER.map((h) => [h, HNAME[h]])} />)}</div>
        <div className="reagent">Equation for chlorine + potassium bromide: <Sel value={eq} onChange={setEq} options={EQS.map((e) => [e, e])} /></div></div>
      <button className="primary" onClick={submit}>Submit report</button>
    </Page>
  );
}

/* ------------------------------- reactivity series ------------------------------- */

function Reactivity() {
  const grade = useGrader();
  const [res, setRes] = useState<Record<string, string>>({});
  const [rank, setRank] = useState<string[]>(Array(6).fill(""));
  const set = (k: string, v: string) => setRes((r) => ({ ...r, [k]: v }));
  const submit = () => grade("reactivity", "Reactivity series of metals", "Water, acid and displacement tests", (add) => {
    const n = Object.keys(res).length;
    add(n >= 15, 1, `You carried out ${n} tests.`, `You carried out ${n} tests. Run the water and acid tests for each metal and at least some displacement reactions.`);
    let adjacent = 0;
    for (let i = 0; i < 5; i++) if (rank[i] === REACTIVITY[i] && rank[i + 1] === REACTIVITY[i + 1]) adjacent++;
    const full = rank.join() === REACTIVITY.join();
    add(full, 5, "Your series is correct: Na > Ca > Mg > Zn > Fe > Cu.", `The series is ${REACTIVITY.map((m) => METAL_NAME[m]).join(" > ")}. ${adjacent} of the 5 neighbouring pairs were in the right order in your answer.`);
  });
  const ms = REACTIVITY;
  return (
    <Page title="Reactivity series of metals" sub="React each metal with cold water, dilute HCl and the salt solutions of other metals, then rank them from most to least reactive.">
      <BenchStage spec={{ kind: "tubes", tubes: Object.keys(res).slice(-12).map((k, i) => {
        const t = k[0], m = k.slice(1, 3) as Metal, c = k.slice(3, 5) as Metal;
        const METAL_HEX: Record<string, string> = { Na: "#d8d8d4", Ca: "#c8c8c0", Mg: "#cfd3d6", Zn: "#aeb7bd", Fe: "#6b6f73", Cu: "#b5651d" };
        const fizzW: Record<string, number> = { Na: 1, Ca: 0.5, Mg: 0.1 }, fizzA: Record<string, number> = { Na: 1, Ca: 1, Mg: 0.9, Zn: 0.5, Fe: 0.2 };
        if (t === "d") { const d = displacement(m, c).displaced; return { id: i, liquid: c === "Cu" && !d ? "#4a90d9" : c === "Fe" && !d ? "#cfe6c7" : "#dcecf4", solid: d ? METAL_HEX[c] : METAL_HEX[m], label: `${m}${c}`.slice(0, 4) }; }
        return { id: i, liquid: t === "a" && m === "Fe" ? "#cfe6c7" : "#dcecf4", solid: METAL_HEX[m], bubbles: (t === "w" ? fizzW[m] : fizzA[m]) ?? 0, label: (t === "w" ? "W" : "A") + m };
      }), bottles: [], active: null, dropSeq: 0, activeBottle: null }} />
      <table className="chemtable"><thead><tr><th>Metal</th><th>Cold water</th><th>Dilute HCl</th></tr></thead>
        <tbody>{ms.map((m) => (
          <tr key={m}><td><b>{METAL_NAME[m]}</b></td>
            <td><button onClick={() => set(`w${m}`, metalWithColdWater(m))}>React</button><div className="hint">{res[`w${m}`]}</div></td>
            <td><button onClick={() => set(`a${m}`, metalWithAcid(m))}>React</button><div className="hint">{res[`a${m}`]}</div></td></tr>
        ))}</tbody></table>
      <h3>Displacement: metal in the salt solution</h3>
      <table className="chemtable"><thead><tr><th>Metal \ salt of</th>{SALT_CATIONS.map((c) => <th key={c}>{METAL_NAME[c]}</th>)}</tr></thead>
        <tbody>{ms.filter((m) => m !== "Na" && m !== "Ca").map((m) => (
          <tr key={m}><td><b>{METAL_NAME[m]}</b></td>
            {SALT_CATIONS.map((c) => c === m ? <td key={c}>–</td> : <td key={c}><button onClick={() => set(`d${m}${c}`, displacement(m, c as Metal).observation)}>Add</button><div className="hint">{res[`d${m}${c}`]}</div></td>)}</tr>
        ))}</tbody></table>
      <div className="card"><h3>Your series (most reactive first)</h3>
        <div className="reagent">{rank.map((r, i) => <Sel key={i} value={r} onChange={(v) => setRank(rank.map((x, j) => (j === i ? v : x)))} options={ms.map((m) => [m, METAL_NAME[m]])} ph={`${i + 1}`} />)}</div></div>
      <button className="primary" onClick={submit}>Submit report</button>
    </Page>
  );
}

/* --------------------------------- percentage purity --------------------------------- */

const PURITY = 0.88;
function Purity() {
  const grade = useGrader();
  const [mass, setMass] = useState("");
  const [weighed, setWeighed] = useState<number | null>(null);
  const [vol, setVol] = useState(0);
  const [titres, setTitres] = useState<number[]>([]);
  const [ans, setAns] = useState("");
  const [msg, setMsg] = useState("");
  const [ready, setReady] = useState(false);

  const weigh = () => { const m = Number(mass); if (!(m >= 0.5 && m <= 2)) { setMsg("Weigh between 0.50 g and 2.00 g of the sample."); return; } setWeighed(Math.round(m * 100) / 100); setMsg(""); setVol(0); setTitres([]); setReady(false); };
  const flaskMoles = weighed === null ? 0 : ((weighed * PURITY) / 40.0) / 10; // 25 cm3 of the 250 cm3 solution
  const flask = ready ? { volumeCm3: 25, moles: { NaOH: flaskMoles } } : null;
  const mixture = flask ? mix(flask, makeSolution("HCl", 0.1, vol)) : null;
  const pH = mixture && mixture.volumeCm3 > 0 ? solvePH(mixture) : null;
  const colour = pH === null ? "–" : indicatorColour(getIndicator("phenolphthalein"), pH);
  const add = (v: number) => { try { if (vol + v > 50) throw new LabError("The burette holds only 50 cm³."); setVol(Math.round((vol + v) * 100) / 100); setMsg(""); } catch (e) { setMsg(e instanceof LabError ? e.message : String(e)); } };

  const trueTitre = ((weighed ?? 0) * PURITY / 40 / 10) / 0.1 * 1000;
  const submit = () => grade("naoh-purity", "Percentage purity of a base", "Impure sodium hydroxide", (a) => {
    a(weighed !== null, 1, `You weighed ${weighed} g of the sample.`, "You did not weigh a sample.");
    const t = titres.slice(-2);
    a(t.length === 2 && Math.abs(t[0]! - t[1]!) <= 0.1, 1, "Your last two titres are concordant (within 0.10 cm³).", "Record at least two concordant titres (within 0.10 cm³).");
    if (weighed !== null) {
      const p = Number(ans);
      a(ans !== "" && Math.abs(p - PURITY * 100) <= 2, 2, `Your purity ${p} % is correct (the sample is ${PURITY * 100} % NaOH).`, `The purity is n(NaOH) × 40 ÷ mass × 100. With a titre of about ${trueTitre.toFixed(1)} cm³, n in 25 cm³ is titre × 0.100 ÷ 1000, ×10 for the whole 250 cm³, giving ${PURITY * 100} %.${ans ? ` You wrote ${ans} %.` : ""}`);
    }
  });

  return (
    <Page title="Percentage purity of a base" sub="A sample of impure NaOH pellets (the impurity is neutral). Weigh it, make up 250 cm³ of solution, titrate 25.0 cm³ portions with 0.100 mol dm⁻³ HCl using phenolphthalein, and find the percentage of NaOH.">
      <BenchStage spec={{ kind: "titr", fill: 1 - vol / 50, burColour: "#e8f3f9", flaskColour: colour === "pink" ? "#e0338a" : colour === "pale pink" ? "#f3c6dd" : "#e8f1f6", flaskLevel: ready ? 0.55 : 0, seq: Math.round(vol * 20) }} />
      <div className="card"><h3>1 · Weigh the sample</h3>
        <div className="reagent"><input style={{ width: 90 }} value={mass} inputMode="decimal" onChange={(e) => setMass(e.target.value)} placeholder="g" /><button onClick={weigh}>Weigh</button>{weighed !== null && <b>{weighed.toFixed(2)} g</b>}</div></div>
      <div className="card"><h3>2 · Prepare and pipette</h3>
        <p className="hint">Dissolve the sample, make up to 250 cm³ (use the standard-solution practical to practise this skill), then pipette 25.0 cm³ into a flask with phenolphthalein.</p>
        <button disabled={weighed === null} onClick={() => { setReady(true); setVol(0); }}>Dissolve, make up to 250 cm³ and pipette 25.0 cm³ into the flask</button></div>
      <div className="card"><h3>3 · Titrate with 0.100 mol dm⁻³ HCl</h3>
        <div className="reagent">{[10, 1, 0.1, 0.05].map((v) => <button key={v} disabled={!ready} onClick={() => add(v)}>+ {v} cm³</button>)}
          <button disabled={!ready} onClick={() => setTitres((t) => [...t, vol])}>Record titre</button>
          <button disabled={!ready} onClick={() => setVol(0)}>New flask</button></div>
        <p className="hint">Burette reading {vol.toFixed(2)} cm³ · flask is <b>{colour === "pale pink" ? "very pale pink" : colour === "pink" ? "pink" : colour === "colourless" ? "colourless" : colour}</b></p>
        {msg && <div className="error">{msg}</div>}
        <p className="hint">Titres recorded: {titres.map((t) => t.toFixed(2)).join(", ") || "none"}</p></div>
      <div className="card"><h3>4 · Result</h3><label>Percentage purity of the sample <input value={ans} inputMode="decimal" onChange={(e) => setAns(e.target.value)} /></label></div>
      <button className="primary" onClick={submit}>Submit report</button>
    </Page>
  );
}

export function QuickBench({ mode }: { mode: Mode }) {
  switch (mode) {
    case "flame": return <FlameTests key={mode} />;
    case "solubility-tests": return <SolubilityTests key={mode} />;
    case "apparatus-id": return <ApparatusId key={mode} />;
    case "measure-volume": return <MeasureVolume key={mode} />;
    case "error-analysis": return <ErrorAnalysis key={mode} />;
    case "halogen": return <Halogens key={mode} />;
    case "reactivity": return <Reactivity key={mode} />;
    default: return <Purity key={mode} />;
  }
}
