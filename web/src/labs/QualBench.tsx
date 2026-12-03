import { useMemo, useState } from "react";
import {
  CATIONS, ANIONS, ANION_TESTS, SAMPLES, CATION_REAGENTS, TUBE_SAMPLE_CM3, DROP_CM3,
  cation, anion, cationTest, anionTest, sampleCationMoles, consistentCations,
  type Sample, type CationReagent, type AnionTest, type CationEvidence, type CationObservation,
} from "@engine";
import { useStore } from "../store";
import { BenchStage } from "./BenchStage";

type Mode = "cations" | "anions" | "salt-analysis";

const REAGENT_CONC = 1.0; // mol dm-3 for NaOH, NH3 and NaCl
const MAX_TUBES = 6;
const EXCESS_DROPS = 20;

const LIQUID: Record<string, string> = {
  colourless: "#e4f0f6", blue: "#4a90d9", "deep blue": "#1f3f9a", "pale green": "#cfe6c7",
  "yellow-brown": "#c9a24a", yellow: "#e8d44d",
};
const PPT: Record<string, string> = {
  white: "#f4f4f1", "pale blue": "#8fc1ec", green: "#6f9a63", "reddish-brown": "#8a3b1c",
};
const REAGENT_LABEL: Record<CationReagent, string> = { NaOH: "NaOH(aq) 1 mol dm⁻³", NH3: "NH₃(aq) 1 mol dm⁻³", NaCl: "NaCl(aq) 1 mol dm⁻³" };

interface Tube {
  id: number;
  kind: "cation" | "anion" | "fresh";
  reagent?: CationReagent;
  drops: number;
  anionTest?: AnionTest;
}

function pickSample(mode: Mode): Sample {
  const pool = SAMPLES.filter((s) => (mode === "cations" ? s.cation !== "Na" : mode === "anions" ? s.cation === "Na" : true));
  return pool[Math.floor(Math.random() * pool.length)]!;
}

function TubeSvg({ liquid, ppt, level = 1, dissolving = false }: { liquid: string; ppt?: string | null; level?: number; dissolving?: boolean }) {
  return (
    <svg viewBox="0 0 60 150" width="64" height="150" aria-hidden>
      <path d="M12 8 V118 a18 18 0 0 0 36 0 V8" fill="none" stroke="#9fb4c4" strokeWidth="3" strokeLinecap="round" />
      <clipPath id="tubeclip"><path d="M13.5 8 V118 a16.5 16.5 0 0 0 33 0 V8 Z" /></clipPath>
      <g clipPath="url(#tubeclip)">
        <rect x="0" y={135 - 85 * level} width="60" height={85 * level + 20} fill={liquid} opacity="0.9" />
        {ppt && <rect x="0" y={dissolving ? 122 : 108} width="60" height="40" fill={ppt} opacity={dissolving ? 0.55 : 0.95} />}
      </g>
    </svg>
  );
}

export function QualBench({ mode }: { mode: Mode }) {
  const addReport = useStore((s) => s.addReport);
  const [sample, setSample] = useState<Sample>(() => pickSample(mode));
  const [tubes, setTubes] = useState<Tube[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [ansCation, setAnsCation] = useState("");
  const [ansAnion, setAnsAnion] = useState("");
  const [inference, setInference] = useState("");
  const [showEvidence, setShowEvidence] = useState(false);
  const [dropSeq, setDropSeq] = useState(0);
  const [lastReagent, setLastReagent] = useState<string | null>(null);
  const nextId = useMemo(() => ({ n: 1 }), []);

  const cationMoles = sampleCationMoles(sample);
  const sampleColour = cation(sample.cation).solutionColour;
  const wantCation = mode !== "anions";
  const wantAnion = mode !== "cations";

  const observe = (t: Tube): { text: string; obs?: CationObservation; positive?: boolean } => {
    if (t.kind === "cation" && t.reagent) {
      const obs = cationTest(sample.cation, t.reagent, cationMoles, t.drops * DROP_CM3 * REAGENT_CONC / 1000);
      return { text: obs.text, obs };
    }
    if (t.kind === "anion" && t.anionTest) {
      const r = anionTest(sample.anion, t.anionTest);
      return { text: r.text, positive: r.positive };
    }
    return { text: `${TUBE_SAMPLE_CM3} cm³ of the unknown. It is a ${sampleColour} solution.` };
  };

  const newTube = (): number | null => {
    if (tubes.length >= MAX_TUBES) { setError(`The rack holds ${MAX_TUBES} tubes. Empty a tube first.`); return null; }
    const id = nextId.n++;
    setTubes((ts) => [...ts, { id, kind: "fresh", drops: 0 }]);
    setActive(id);
    setError("");
    return id;
  };
  const removeTube = (id: number) => { setTubes((ts) => ts.filter((t) => t.id !== id)); if (active === id) setActive(null); };

  const addDrops = (reagent: CationReagent, n: number) => {
    let id = active;
    if (id === null) { id = newTube(); if (id === null) return; }
    const t = tubes.find((x) => x.id === id);
    if (t && (t.kind === "anion" || (t.reagent && t.reagent !== reagent))) {
      setError("This tube already has a different reagent in it. Use a fresh test tube for each test.");
      return;
    }
    setError("");
    setDropSeq((q) => q + 1);
    setLastReagent(reagent);
    setTubes((ts) => {
      const exists = ts.some((x) => x.id === id);
      const base = exists ? ts : [...ts, { id: id!, kind: "fresh" as const, drops: 0 }];
      return base.map((x) => (x.id === id ? { ...x, kind: "cation", reagent, drops: x.drops + n } : x));
    });
  };

  const runAnion = (test: AnionTest) => {
    let id = active;
    if (id === null) { id = newTube(); if (id === null) return; }
    const t = tubes.find((x) => x.id === id);
    if (t && t.kind !== "fresh") { setError("Use a fresh test tube for each test."); return; }
    setError("");
    setDropSeq((q) => q + 1);
    setLastReagent(test);
    setTubes((ts) => {
      const exists = ts.some((x) => x.id === id);
      const base = exists ? ts : [...ts, { id: id!, kind: "fresh" as const, drops: 0 }];
      return base.map((x) => (x.id === id ? { ...x, kind: "anion", anionTest: test } : x));
    });
  };

  const results = tubes.map((t) => ({ t, o: observe(t) }));
  const cationEvidence: CationEvidence[] = results
    .filter((r) => r.o.obs)
    .map((r) => ({ reagent: r.t.reagent!, state: r.o.obs!.state, pptSeen: r.o.obs!.pptSeen }));
  const anionTried = results.filter((r) => r.t.kind === "anion");

  const grade = () => {
    const fb: { ok: boolean; text: string }[] = [];
    let score = 0, out = 0;
    const add = (ok: boolean, pts: number, good: string, bad: string) => { out += pts; if (ok) score += pts; fb.push({ ok, text: ok ? good : bad }); };

    if (wantCation) {
      const used = (r: CationReagent) => tubes.some((t) => t.reagent === r && t.drops > 0);
      add(used("NaOH"), 1, "You tested the sample with sodium hydroxide.", "You did not test with sodium hydroxide.");
      add(used("NH3"), 1, "You tested the sample with aqueous ammonia.", "You did not test with aqueous ammonia.");
      const excess = results.some((r) => r.o.obs && (r.o.obs.state === "dissolved" || r.o.obs.state === "ppt-insoluble" || (r.o.obs.state === "no-change" && r.t.drops >= EXCESS_DROPS)));
      add(excess, 1, "You added reagent in excess and noted whether the precipitate dissolved.", "You never added reagent in excess. Whether a precipitate dissolves in excess is what separates Zn²⁺, Pb²⁺ and Al³⁺ from the rest.");
      const truth = sample.cation;
      const correct = ansCation === truth;
      add(correct, 1, `The cation is ${cation(truth).formula}. Correct.`, ansCation ? `The cation is not ${cation(ansCation as never).formula}. It is ${cation(truth).formula}.` : "No cation answer given.");
      const cands = consistentCations(cationEvidence, sampleColour);
      const unique = cands.length === 1 && cands[0] === truth;
      add(unique, 1, "Your tests were enough to identify the cation without guessing.",
        `Your tests alone do not isolate the cation. They fit ${cands.map((c) => cation(c).formula).join(", ")}. ${cands.includes("Pb") && cands.includes("Al") ? "NaOH and NH₃ cannot separate Pb²⁺ from Al³⁺; add sodium chloride solution." : "Try the other reagents, in excess."}`);
    }
    if (wantAnion) {
      add(anionTried.length >= 1, 1, `You ran ${anionTried.length} anion test(s).`, "You ran no anion tests.");
      const positive = anionTried.some((r) => r.o.positive);
      add(positive, 2, "You found a positive anion test.", "None of your tests was positive. Try the other anion tests.");
      const truth = sample.anion;
      add(ansAnion === truth, 2, `The anion is ${anion(truth).formula}. Correct.`, ansAnion ? `The anion is not ${anion(ansAnion as never).formula}. It is ${anion(truth).formula}.` : "No anion answer given.");
    }
    add(inference.trim().length > 15, 1, "You wrote an inference to support your answer.", "Write your inference: what do your observations show, and why?");
    return { fb, score, out };
  };

  const submit = () => {
    if (tubes.length === 0) { setError("Carry out at least one test first."); return; }
    const { fb, score, out } = grade();
    addReport({
      experiment: mode,
      title: mode === "cations" ? "Identification of a cation" : mode === "anions" ? "Identification of an anion" : "Analysis of an unknown salt",
      detail: `Unknown was ${sample.name} (${sample.formula})`,
      score, outOf: out, feedback: fb,
    });
  };

  const candidates = consistentCations(cationEvidence, sampleColour);
  const title = mode === "cations" ? "Identification of cations" : mode === "anions" ? "Identification of anions" : "Analysis of an unknown salt";

  return (
    <div className="qual">
      <div className="qmain">
        <h1>{title}</h1>
        <p className="sub">
          Unknown sample <b>X</b>: {mode === "anions" ? "a sodium salt" : mode === "cations" ? "a salt with an unknown cation" : "an unknown salt"}. It is a <b>{sampleColour}</b> solution.
          {" "}Each test tube takes {TUBE_SAMPLE_CM3} cm³ of X. A drop is {DROP_CM3} cm³.
        </p>

        <BenchStage spec={{ kind: "qual", tubes: results.map((r, i) => ({ id: r.t.id, liquid: r.o.obs?.solutionColour ?? sampleColour, ppt: r.o.obs?.ppt ?? null, label: String(i + 1) })), active, dropSeq, reagent: lastReagent }} />

        {wantCation && (
          <section className="card">
            <h3>Cation reagents</h3>
            {CATION_REAGENTS.map((r) => (
              <div key={r} className="reagent">
                <span>{REAGENT_LABEL[r]}</span>
                <button onClick={() => addDrops(r, 1)}>+1 drop</button>
                <button onClick={() => addDrops(r, 5)}>+5 drops</button>
                <button onClick={() => addDrops(r, EXCESS_DROPS)}>+ excess ({EXCESS_DROPS})</button>
              </div>
            ))}
          </section>
        )}
        {wantAnion && (
          <section className="card">
            <h3>Anion tests</h3>
            <div className="reagent">
              {ANION_TESTS.map((t) => <button key={t} onClick={() => runAnion(t)}>{t}</button>)}
            </div>
          </section>
        )}

        {error && <div className="error">{error}</div>}

        <section className="rack">
          {results.map(({ t, o }, i) => (
            <div key={t.id} className={`tube ${active === t.id ? "active" : ""}`} onClick={() => setActive(t.id)}>
              <TubeSvg
                liquid={LIQUID[o.obs?.solutionColour ?? sampleColour] ?? LIQUID["colourless"]!}
                ppt={o.obs?.ppt ? PPT[o.obs.ppt] ?? "#ddd" : null}
                dissolving={o.obs?.state === "ppt-partly-dissolved"}
              />
              <b>Tube {i + 1}</b>
              <small>{t.kind === "cation" ? `${t.reagent}, ${t.drops} drops` : t.kind === "anion" ? t.anionTest : "sample only"}</small>
              <p>{o.text}</p>
              <button onClick={(e) => { e.stopPropagation(); removeTube(t.id); }}>Empty</button>
            </div>
          ))}
          {tubes.length < MAX_TUBES && <button className="newtube" onClick={() => newTube()}>+ New test tube of X</button>}
        </section>
      </div>

      <aside className="qside card">
        <h3>Your answer</h3>
        {wantCation && (
          <label>Cation in X
            <select value={ansCation} onChange={(e) => setAnsCation(e.target.value)}>
              <option value="">Choose…</option>
              {CATIONS.map((c) => <option key={c.id} value={c.id}>{c.formula} ({c.name})</option>)}
            </select>
          </label>
        )}
        {wantAnion && (
          <label>Anion in X
            <select value={ansAnion} onChange={(e) => setAnsAnion(e.target.value)}>
              <option value="">Choose…</option>
              {ANIONS.map((a) => <option key={a.id} value={a.id}>{a.formula} ({a.name})</option>)}
            </select>
          </label>
        )}
        <label>Inference
          <textarea rows={4} value={inference} onChange={(e) => setInference(e.target.value)} placeholder="What do your observations show?" />
        </label>
        {wantCation && (
          <>
            <button onClick={() => setShowEvidence((v) => !v)}>{showEvidence ? "Hide" : "Check"} my evidence</button>
            {showEvidence && (
              <p className="hint">
                {cationEvidence.length === 0 ? "Do some cation tests first."
                  : `So far your tests fit: ${candidates.length ? candidates.map((c) => cation(c).formula).join(", ") : "nothing in the table. Recheck your observations."}`}
              </p>
            )}
          </>
        )}
        <button className="primary" onClick={submit}>Submit report</button>
        <button onClick={() => { if (confirm("Get a new unknown? Your tubes will be cleared.")) { setSample(pickSample(mode)); setTubes([]); setActive(null); setAnsCation(""); setAnsAnion(""); setInference(""); setError(""); } }}>New unknown sample</button>
      </aside>
    </div>
  );
}
