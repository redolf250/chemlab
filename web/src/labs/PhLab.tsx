import { useMemo, useState } from "react";
import { makeSolution, solvePH, universalIndicatorColour } from "@engine";
import { useStore } from "../store";
import { BenchStage } from "./BenchStage";

const HEX: Record<string, string> = {
  red: "#d7263d", "orange-red": "#ee5a24", orange: "#f28c28", yellow: "#f4d23c", green: "#3fae5a",
  blue: "#3a7bd5", "blue-violet": "#5b4bc4", violet: "#7b2fa8",
};

interface Spec { name: string; formula: string; kind: "acidic" | "neutral" | "alkaline"; pH: number; lesson: string }

const mk = (name: string, formula: string, id: string | null, conc: number, lesson: string): Spec => {
  const pH = id ? solvePH(makeSolution(id, conc, 25)) : solvePH({ volumeCm3: 25, moles: {} });
  return { name, formula, pH, kind: pH < 6.5 ? "acidic" : pH > 7.5 ? "alkaline" : "neutral", lesson };
};

const ORDER: Spec[] = [
  mk("hydrochloric acid, 0.1 mol dm⁻³", "HCl", "HCl", 0.1, "A strong acid is fully ionised, so 0.1 mol dm⁻³ gives pH 1."),
  mk("hydrochloric acid, 0.001 mol dm⁻³", "HCl", "HCl", 0.001, "Diluting a strong acid 100 times raises the pH by 2."),
  mk("ethanoic acid, 0.1 mol dm⁻³", "CH₃COOH", "CH3COOH", 0.1, "A weak acid is only partly ionised, so the pH is higher than for HCl of the same concentration."),
  mk("sodium chloride, 0.1 mol dm⁻³", "NaCl", "NaCl", 0.1, "Salt of a strong acid and a strong base: neutral."),
  mk("distilled water", "H₂O", null, 0, "Pure water is neutral, pH 7 at 25 °C."),
  mk("sodium ethanoate, 0.1 mol dm⁻³", "CH₃COONa", "CH3COONa", 0.1, "A salt can be alkaline: ethanoate ions react with water (hydrolysis) and raise the pH."),
  mk("sodium hydrogencarbonate, 0.1 mol dm⁻³", "NaHCO₃", "NaHCO3", 0.1, "Weakly alkaline, which is why it is used as a mild antacid."),
  mk("sodium carbonate, 0.1 mol dm⁻³", "Na₂CO₃", "Na2CO3", 0.1, "Carbonate ions are a stronger base than hydrogencarbonate."),
  mk("sodium hydroxide, 0.1 mol dm⁻³", "NaOH", "NaOH", 0.1, "A strong base is fully ionised, so 0.1 mol dm⁻³ gives pH 13."),
];

const SEED = [3, 7, 0, 5, 8, 2, 6, 1, 4]; // fixed shuffle so the letters do not give the answer away
const SOL = SEED.map((i) => ORDER[i]!);
const LETTERS = "ABCDEFGHI";

export function PhLab() {
  const addReport = useStore((s) => s.addReport);
  const [ui, setUi] = useState<Record<number, boolean>>({});
  const [meter, setMeter] = useState<Record<number, boolean>>({});
  const [est, setEst] = useState<Record<number, string>>({});
  const [cls, setCls] = useState<Record<number, string>>({});
  const chart = useMemo(() => Array.from({ length: 14 }, (_, i) => i + 1), []);

  const submit = () => {
    const fb: { ok: boolean; text: string }[] = [];
    let score = 0;
    SOL.forEach((s, i) => {
      const c = cls[i];
      const okC = c === s.kind;
      if (okC) score++;
      const e = Number(est[i]);
      const hasE = est[i] !== undefined && est[i] !== "" && !isNaN(e);
      const okE = hasE && Math.abs(e - s.pH) <= 1;
      if (okE) score++;
      fb.push({ ok: okC && okE, text: `Solution ${LETTERS[i]} was ${s.name} (pH ${s.pH.toFixed(1)}, ${s.kind}). ${okC ? "" : `You classified it as ${c ?? "nothing"}. `}${okE ? "" : hasE ? `Your pH estimate ${e} is more than 1 unit away. ` : "No pH estimate. "}${s.lesson}` });
    });
    addReport({ experiment: "ph-measure", title: "pH determination", detail: `${SOL.length} unknown solutions`, score, outOf: SOL.length * 2, feedback: fb });
  };

  return (
    <div className="page phlab">
      <h1>pH determination</h1>
      <p className="sub">Nine unknown solutions. Add universal indicator to read an approximate pH from the colour chart, or dip the pH meter. Classify each solution and estimate its pH.</p>
      <BenchStage spec={{ kind: "tubes", tubes: SOL.map((sp, i) => ({ id: i, liquid: ui[i] ? HEX[universalIndicatorColour(sp.pH)]! : "colourless", label: LETTERS[i]! })), bottles: [{ label: "UI", colour: "#8fd16a" }], active: null, dropSeq: Object.keys(ui).length, activeBottle: Object.keys(ui).length ? 0 : null }} />
      <div className="uichart">{chart.map((p) => <i key={p} style={{ background: HEX[universalIndicatorColour(p)] }}>{p}</i>)}</div>
      <table className="chemtable">
        <thead><tr><th>Solution</th><th>Universal indicator</th><th>pH meter</th><th>Your classification</th><th>Your pH estimate</th></tr></thead>
        <tbody>
          {SOL.map((s, i) => (
            <tr key={i}>
              <td><b>{LETTERS[i]}</b></td>
              <td>{ui[i] ? <span className="swatch" style={{ background: HEX[universalIndicatorColour(s.pH)] }}>{universalIndicatorColour(s.pH)}</span> : <button onClick={() => setUi({ ...ui, [i]: true })}>Add indicator</button>}</td>
              <td>{meter[i] ? <b>{s.pH.toFixed(1)}</b> : <button onClick={() => setMeter({ ...meter, [i]: true })}>Dip meter</button>}</td>
              <td><select value={cls[i] ?? ""} onChange={(e) => setCls({ ...cls, [i]: e.target.value })}><option value="">Choose…</option><option value="acidic">acidic</option><option value="neutral">neutral</option><option value="alkaline">alkaline</option></select></td>
              <td><input style={{ width: 70 }} inputMode="decimal" value={est[i] ?? ""} onChange={(e) => setEst({ ...est, [i]: e.target.value })} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className="primary" onClick={submit}>Submit report</button>
    </div>
  );
}
