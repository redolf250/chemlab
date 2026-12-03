import { useMemo, useState } from "react";
import {
  makeSolution, titrationCurve, getIndicator, isIndicatorSuitable, titrationJump,
  type Solution, type Indicator,
} from "@engine";
import { useStore } from "../store";

interface System { id: string; label: string; titrand: Solution; titrant: Solution; eq: number; xmax: number; note: string }

const SYSTEMS: System[] = [
  { id: "sa-sb", label: "HCl titrated with NaOH (strong acid, strong base)", titrand: makeSolution("HCl", 0.1, 25), titrant: makeSolution("NaOH", 0.1, 50), eq: 25, xmax: 40, note: "" },
  { id: "wa-sb", label: "CH₃COOH titrated with NaOH (weak acid, strong base)", titrand: makeSolution("CH3COOH", 0.1, 25), titrant: makeSolution("NaOH", 0.1, 50), eq: 25, xmax: 40, note: "" },
  { id: "carb", label: "Na₂CO₃ titrated with HCl (to the second endpoint)", titrand: makeSolution("Na2CO3", 0.1, 25), titrant: makeSolution("HCl", 0.1, 80), eq: 50, xmax: 70, note: "The first endpoint (NaHCO₃) is at 25 cm³; the full neutralisation is at 50 cm³." },
];
const INDICATORS = ["methyl orange", "methyl red", "bromothymol blue", "phenolphthalein"].map(getIndicator);

const W = 520, H = 280, PAD = 36;

function endpointVolume(curve: { volumeCm3: number; pH: number }[], ind: Indicator): number | null {
  const mid = (ind.lo + ind.hi) / 2;
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1]!, b = curve[i]!;
    if ((a.pH - mid) * (b.pH - mid) <= 0 && a.pH !== b.pH) {
      return a.volumeCm3 + ((mid - a.pH) / (b.pH - a.pH)) * (b.volumeCm3 - a.volumeCm3);
    }
  }
  return null;
}

export function IndicatorLab() {
  const addReport = useStore((s) => s.addReport);
  const [sysId, setSysId] = useState(SYSTEMS[0]!.id);
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [shown, setShown] = useState<string>("phenolphthalein");
  const sys = SYSTEMS.find((s) => s.id === sysId)!;

  const curve = useMemo(() => titrationCurve(sys.titrand, sys.titrant, sys.xmax, 0.25), [sys]);
  const jump = useMemo(() => titrationJump(sys.titrand, sys.titrant, sys.eq, 0.05), [sys]);
  const ind = getIndicator(shown);

  const x = (v: number) => PAD + (v / sys.xmax) * (W - PAD - 10);
  const y = (p: number) => H - PAD - (p / 14) * (H - PAD - 10);
  const path = curve.map((p, i) => `${i ? "L" : "M"}${x(p.volumeCm3).toFixed(1)} ${y(p.pH).toFixed(1)}`).join(" ");

  const table = INDICATORS.map((i) => {
    const v = endpointVolume(curve, i);
    return { i, v, err: v === null ? null : v - sys.eq, verdict: isIndicatorSuitable(i, jump) };
  });

  const submit = () => {
    const fb: { ok: boolean; text: string }[] = [];
    let score = 0;
    for (const s of SYSTEMS) {
      const choice = picks[s.id];
      if (!choice) { fb.push({ ok: false, text: `${s.label}: no indicator chosen.` }); continue; }
      const verdict = isIndicatorSuitable(getIndicator(choice), titrationJump(s.titrand, s.titrant, s.eq, 0.05));
      if (verdict.suitable) score++;
      fb.push({ ok: verdict.suitable, text: `${s.label}: ${verdict.explanation}` });
    }
    addReport({ experiment: "indicator-choice", title: "Indicator selection", detail: "Choosing indicators for three titrations", score, outOf: SYSTEMS.length, feedback: fb });
  };

  return (
    <div className="page indlab">
      <h1>Indicator selection</h1>
      <p className="sub">Titration curves are computed from the same pH solver as the laboratory. 25.0 cm³ of 0.100 mol dm⁻³ solution in the flask, 0.100 mol dm⁻³ titrant in the burette.</p>
      <div className="filters">
        <select value={sysId} onChange={(e) => setSysId(e.target.value)}>{SYSTEMS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
        <select value={shown} onChange={(e) => setShown(e.target.value)}>{INDICATORS.map((i) => <option key={i.id}>{i.id}</option>)}</select>
      </div>
      {sys.note && <p className="hint">{sys.note}</p>}
      <svg viewBox={`0 0 ${W} ${H}`} className="curve" role="img" aria-label="Titration curve">
        <rect x={PAD} y={y(ind.hi)} width={W - PAD - 10} height={y(ind.lo) - y(ind.hi)} fill="#f4a261" opacity="0.35" />
        {[0, 2, 4, 6, 8, 10, 12, 14].map((p) => (
          <g key={p}><line x1={PAD} x2={W - 10} y1={y(p)} y2={y(p)} stroke="#2a3a4a" /><text x={PAD - 6} y={y(p) + 4} textAnchor="end" fontSize="10" fill="#9fb4c4">{p}</text></g>
        ))}
        <line x1={x(sys.eq)} x2={x(sys.eq)} y1={10} y2={H - PAD} stroke="#5aa9e6" strokeDasharray="4 3" />
        <text x={x(sys.eq) + 4} y={22} fontSize="10" fill="#5aa9e6">equivalence {sys.eq} cm³</text>
        <path d={path} fill="none" stroke="#7bdcb5" strokeWidth="2.5" />
        <text x={W / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="#9fb4c4">Volume of titrant added / cm³</text>
        <text x={12} y={H / 2} fontSize="11" fill="#9fb4c4" transform={`rotate(-90 12 ${H / 2})`} textAnchor="middle">pH</text>
        {[0, 10, 20, 30, 40, 50, 60, 70].filter((v) => v <= sys.xmax).map((v) => <text key={v} x={x(v)} y={H - PAD + 14} textAnchor="middle" fontSize="10" fill="#9fb4c4">{v}</text>)}
        <text x={W - 14} y={y((ind.lo + ind.hi) / 2) + 4} textAnchor="end" fontSize="10" fill="#f4a261">{ind.name} range {ind.lo}–{ind.hi}</text>
      </svg>
      <table className="chemtable">
        <thead><tr><th>Indicator</th><th>Colour change (pH)</th><th>Endpoint at / cm³</th><th>Error vs equivalence</th><th>Suitable?</th></tr></thead>
        <tbody>
          {table.map(({ i, v, err, verdict }) => (
            <tr key={i.id}>
              <td><b>{i.name}</b></td><td>{i.lo}–{i.hi} ({i.acidColour} → {i.baseColour})</td>
              <td>{v === null ? "no clear change" : v.toFixed(1)}</td>
              <td>{err === null ? "–" : `${err > 0 ? "+" : ""}${err.toFixed(1)} cm³`}</td>
              <td><span className={`badge ${verdict.suitable ? "ready" : "todo"}`}>{verdict.suitable ? "Yes" : "No"}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">{table.find((t) => t.i.id === shown)!.verdict.explanation}</p>

      <h2>Your choices</h2>
      <p className="sub">Pick the best indicator for each titration, then submit.</p>
      {SYSTEMS.map((s) => (
        <div key={s.id} className="reagent">
          <span style={{ flex: 1 }}>{s.label}</span>
          <select value={picks[s.id] ?? ""} onChange={(e) => setPicks({ ...picks, [s.id]: e.target.value })}>
            <option value="">Choose…</option>
            {INDICATORS.map((i) => <option key={i.id}>{i.id}</option>)}
          </select>
        </div>
      ))}
      <button className="primary" onClick={submit}>Submit report</button>
    </div>
  );
}
