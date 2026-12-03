import { useStore, BOTTLES, bottleById, buretteReading, flask, flaskColour, titres, concordantAverage, acidInFlask, trueAcidConc } from "../store";
import { solvePH, getIndicator } from "@engine";
import { LabScene } from "./Scene";

function Guide() {
  const actions = useStore((s) => s.actions);
  const lab = useStore((s) => s.lab);
  const nb = useStore((s) => s.notebook);
  const f = flask(lab);
  const filledBurette = actions.some((a) => a.type === "fill" && a.vessel === "burette");
  const pipetted = actions.some((a) => a.type === "fill" && a.vessel === "flask");
  const indicated = !!f.indicator;
  const dispensed = actions.some((a) => a.type === "dispense");
  const colour = flaskColour(lab);
  const endpoint = indicated && colour !== getIndicator(f.indicator!).acidColour;
  const recorded = nb.trials.some((t) => t.final.trim() !== "");
  const steps: [string, boolean][] = [
    ["Select NaOH, then click the burette to fill it", filledBurette],
    ["Select Solution A or B, then click the flask to pipette 25.0 cm³", pipetted],
    ["Select an indicator, then click the flask to add 2 drops", indicated],
    ["Open the tap (drag the red lever down, or hold Space)", dispensed],
    ["Slow to single drops near the endpoint (press F)", endpoint],
    ["Record initial and final readings in the notebook", recorded],
    ["Repeat for concordant titres, then submit your report", concordantAverage(nb) !== null],
  ];
  const firstOpen = steps.findIndex(([, d]) => !d);
  return (
    <div className="panel guide">
      <h3>Practical: Acid-base titration</h3>
      <ol>
        {steps.map(([t, d], i) => (
          <li key={i} className={d ? "done" : i === firstOpen ? "next" : ""}>
            <span className="tick">{d ? "✓" : i + 1}</span>{t}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Equipment() {
  const view = useStore((s) => s.view);
  const setView = useStore((s) => s.setView);
  const emptyFlask = useStore((s) => s.emptyFlask);
  const resetLab = useStore((s) => s.resetLab);
  const showPH = useStore((s) => s.showPH);
  const togglePH = useStore((s) => s.togglePH);
  const camMode = useStore((s) => s.camMode);
  const setCamMode = useStore((s) => s.setCamMode);
  return (
    <div className="panel equip">
      <h3>View mode</h3>
      <div className="row">
        <button className={camMode === "orbit" ? "on" : ""} onClick={() => setCamMode("orbit")}>Orbit bench</button>
        <button className={camMode === "walk" ? "on" : ""} onClick={() => setCamMode("walk")}>Walk around lab</button>
      </div>
      <h3>Camera</h3>
      <div className="row">
        {(["overview", "burette", "flask"] as const).map((v) => (
          <button key={v} className={view === v ? "on" : ""} onClick={() => setView(v)}>{v === "burette" ? "Read burette" : v === "flask" ? "Flask" : "Bench"}</button>
        ))}
      </div>
      <h3>Tools</h3>
      <div className="row">
        <button className={showPH ? "on" : ""} onClick={togglePH}>pH meter</button>
        <button onClick={emptyFlask}>Empty and rinse flask</button>
        <button className="danger" onClick={() => confirm("Clear the bench and start over?") && resetLab()}>Reset bench</button>
      </div>
    </div>
  );
}

function Inventory() {
  const selected = useStore((s) => s.selected);
  const pouring = useStore((s) => s.pouring);
  const b = selected ? bottleById(selected) : null;
  return (
    <div className="panel inventory">
      <h3>Chemical inventory</h3>
      {b ? (
        <div className="selected">
          <b>{b.label}</b>
          <div>{b.sub}</div>
          <div className="hazard">⚠ {b.hazard}</div>
          <p className="hint">{pouring ? "Pouring..." : b.kind === "indicator" ? "Now click the conical flask to add 2 drops." : b.id === "naoh" ? "Now click the burette to fill it to the 0.00 mark." : "Now click the conical flask to pipette 25.0 cm³."}</p>
        </div>
      ) : (
        <p className="hint">Click a bottle on the back of the bench to pick it up.</p>
      )}
      <ul className="chems">
        {BOTTLES.map((x) => (
          <li key={x.id} className={x.id === selected ? "sel" : ""} onClick={() => !pouring && useStore.getState().select(x.id === selected ? null : x.id)}>
            <i style={{ background: x.liquid }} />{x.label}<small>{x.sub}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Measurements() {
  const lab = useStore((s) => s.lab);
  const showPH = useStore((s) => s.showPH);
  const f = flask(lab);
  const reading = buretteReading(lab);
  const colour = flaskColour(lab);
  return (
    <div className="panel measure">
      <h3>Measurements</h3>
      <div className="big">{reading.toFixed(2)}<small> cm³</small></div>
      <div className="label">Burette reading</div>
      <div className="grid2">
        <div><b>{f.contents.volumeCm3.toFixed(2)}</b> cm³<div className="label">In flask</div></div>
        <div><b>25.0</b> °C<div className="label">Temperature</div></div>
      </div>
      {showPH && (
        <div className="phbox">pH {f.contents.volumeCm3 > 0 ? solvePH(f.contents).toFixed(2) : "–"}</div>
      )}
      <div className="label">Flask appearance: <b>{f.contents.volumeCm3 > 0 ? (f.indicator ? colour : "clear, colourless") : "empty"}</b></div>
    </div>
  );
}

function Observations() {
  const log = useStore((s) => s.log);
  const error = useStore((s) => s.error);
  return (
    <div className="panel obs">
      <h3>Observations</h3>
      {error && <div className="error">{error}</div>}
      {log.length === 0 ? <p className="hint">Nothing observed yet.</p> : log.map((l, i) => <div key={i} className={i ? "old" : ""}>{l}</div>)}
    </div>
  );
}

function TapPad() {
  const setTap = useStore((s) => s.setTap);
  const drop = useStore((s) => s.drop);
  const tap = useStore((s) => s.tap);
  const hold = (v: number) => ({
    onPointerDown: (e: React.PointerEvent) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setTap(v); },
    onPointerUp: () => setTap(0),
    onPointerCancel: () => setTap(0),
  });
  return (
    <div className="tappad">
      <button onClick={() => drop()}>1 drop <kbd>F</kbd></button>
      <button className={tap > 0 && tap < 0.5 ? "on" : ""} {...hold(0.3)}>Hold: drip <kbd>Space</kbd></button>
      <button className={tap >= 0.5 ? "on" : ""} {...hold(0.9)}>Hold: run <kbd>Shift+Space</kbd></button>
    </div>
  );
}

function Notebook() {
  const open = useStore((s) => s.notebookOpen);
  const toggle = useStore((s) => s.toggleNotebook);
  const nb = useStore((s) => s.notebook);
  const lab = useStore((s) => s.lab);
  const setTrial = useStore((s) => s.setTrial);
  const setField = useStore((s) => s.setNotebookField);
  const submit = useStore((s) => s.submitReport);
  const t = titres(nb);
  const avg = concordantAverage(nb);
  const reading = buretteReading(lab).toFixed(2);
  const acid = acidInFlask(lab);
  const names = ["Rough", "1", "2", "3"];
  return (
    <>
      <button className="nbtoggle" onClick={toggle}>Notebook {open ? "›" : "‹"}</button>
      <aside className={`notebook ${open ? "open" : ""}`}>
        <h2>Laboratory notebook</h2>
        <p className="hint">Read the burette scale yourself. “Use burette” copies the current reading into a cell.</p>
        <table>
          <thead><tr><th>Titration</th><th>Initial / cm³</th><th>Final / cm³</th><th>Titre / cm³</th></tr></thead>
          <tbody>
            {nb.trials.map((tr, i) => (
              <tr key={i}>
                <td>{names[i]}</td>
                {(["initial", "final"] as const).map((k) => (
                  <td key={k}>
                    <input value={tr[k]} inputMode="decimal" onChange={(e) => setTrial(i, k, e.target.value)} />
                    <button title="Use burette reading" onClick={() => setTrial(i, k, reading)}>↤</button>
                  </td>
                ))}
                <td className="titre">{t[i] === null ? "–" : t[i]!.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="avg">Average of concordant titres (within 0.10 cm³): <b>{avg === null ? "–" : `${avg.toFixed(2)} cm³`}</b></div>
        <label>Observations
          <textarea rows={3} value={nb.observations} onChange={(e) => setField("observations", e.target.value)} placeholder="What colour change did you see at the endpoint?" />
        </label>
        <label>Concentration of the acid (mol dm⁻³)
          <input value={nb.calcConc} inputMode="decimal" onChange={(e) => setField("calcConc", e.target.value)} placeholder="C(acid) = C(base) × V(base) / V(acid)" />
        </label>
        <label>Conclusion
          <textarea rows={2} value={nb.conclusion} onChange={(e) => setField("conclusion", e.target.value)} />
        </label>
        {acid && <p className="hint">Reaction: {acid === "HCl" ? "HCl + NaOH → NaCl + H₂O" : "CH₃COOH + NaOH → CH₃COONa + H₂O"} (1 : 1). Acid volume = 25.0 cm³.</p>}
        <button className="primary" onClick={() => { if (!submit()) alert("Record at least one titration before submitting."); }}>Submit laboratory report</button>
      </aside>
    </>
  );
}

export function LabPage() {
  const selected = useStore((s) => s.selected);
  const camMode = useStore((s) => s.camMode);
  void trueAcidConc;
  return (
    <div className="labpage">
      <LabScene />
      <div className="hud left"><Equipment /><Guide /></div>
      <div className="hud right"><Inventory /><Measurements /><Observations /></div>
      <TapPad />
      {camMode === "walk" && (
        <div className="walkhint"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk · drag to look · hold <kbd>Shift</kbd> to run</div>
      )}
      {selected && <div className="banner">Selected: {bottleById(selected).label}. Click the flask or burette, or click empty space to put it down.</div>}
      <Notebook />
    </div>
  );
}
