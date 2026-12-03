import { useMemo, useState } from "react";
import { useStore, type Report } from "./store";
import { CHEMICALS, EXPERIMENTS, TOPICS, TOPIC_STYLE, metaOf, experimentById, type Experiment } from "./catalog";
import { Icon } from "./ui/icons";

const expOf = (r: Report) => r.experiment ?? "titration";
const pct = (r: Report) => (r.outOf ? r.score / r.outOf : 0);
const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const stamp = (t: number) => new Date(t).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const today = () => new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
const pad = (n: number) => String(n).padStart(2, "0");

function useProgress() {
  const reports = useStore((s) => s.reports);
  return useMemo(() => {
    const best = new Map<string, number>();
    for (const r of reports) best.set(expOf(r), Math.max(best.get(expOf(r)) ?? 0, pct(r)));
    return { best, reports };
  }, [reports]);
}

/* -------------------------------- dashboard -------------------------------- */

export function Dashboard() {
  const go = useStore((s) => s.go);
  const open = useStore((s) => s.openExperiment);
  const current = useStore((s) => s.experiment);
  const actions = useStore((s) => s.actions);
  const { best, reports } = useProgress();

  const ready = EXPERIMENTS.filter((e) => e.status === "ready");
  const done = ready.filter((e) => best.has(e.id));
  const avg = reports.length ? reports.reduce((s, r) => s + pct(r), 0) / reports.length : 0;
  const top = reports.length ? Math.max(...reports.map(pct)) : 0;
  const cur = experimentById(current);
  const started = current === "titration" && actions.length > 0;

  const topicStats = TOPICS.map((t) => {
    const all = ready.filter((e) => e.topic === t);
    const d = all.filter((e) => best.has(e.id));
    return { t, total: all.length, done: d.length, avg: d.length ? d.reduce((s, e) => s + (best.get(e.id) ?? 0), 0) / d.length : 0 };
  });
  const rank = (e: Experiment) => {
    const ts = topicStats.find((x) => x.t === e.topic)!;
    const lv = metaOf(e.id).level;
    return ts.done / Math.max(1, ts.total) + (lv === "Foundation" ? 0 : lv === "Core" ? 0.15 : 0.3);
  };
  const next = ready.filter((e) => !best.has(e.id) && e.id !== current).sort((a, b) => rank(a) - rank(b)).slice(0, 4);
  const history = [...reports].reverse().slice(-12);

  return (
    <div className="page fadein">
      <div className="pagehead">
        <h1>Dashboard</h1>
        <div className="right">{today()}</div>
      </div>

      <div className="continue">
        <div>
          <div className="kicker">{started ? "In progress" : reports.length ? "Next up" : "Start here"}</div>
          <h2>{cur?.title}</h2>
          <div className="hint">{cur?.topic} · about {metaOf(current).minutes} min</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="primary lg" onClick={() => open(current)}>{started ? "Resume" : "Open"} <Icon name="arrow" size={15} /></button>
          <button className="lg" onClick={() => go("library")}>All experiments</button>
        </div>
      </div>

      <div className="stats">
        <div><b>{done.length}<small> / {ready.length}</small></b><span>experiments completed</span></div>
        <div><b>{reports.length ? `${Math.round(avg * 100)}%` : "–"}</b><span>average score</span></div>
        <div><b>{reports.length ? `${Math.round(top * 100)}%` : "–"}</b><span>best score</span></div>
        <div><b>{reports.length}</b><span>reports submitted</span></div>
      </div>

      <div className="cols">
        <div>
          <div className="section-title"><h2>Suggested next</h2><button className="link" onClick={() => go("library")}>See all</button></div>
          {next.length === 0 ? <p className="empty">You have completed every experiment. Revisit any of them to improve your score.</p> : (
            <table className="ledger"><tbody>
              {next.map((e) => (
                <tr key={e.id} className="click" onClick={() => open(e.id)}>
                  <td><div className="title">{e.title}</div><div className="desc"><span className="legend"><span className="dot" style={{ background: TOPIC_STYLE[e.topic]!.colour }} />{TOPIC_STYLE[e.topic]!.short}</span> · {metaOf(e.id).level} · about {metaOf(e.id).minutes} min</div></td>
                  <td className="go"><Icon name="arrow" size={15} /></td>
                </tr>
              ))}
            </tbody></table>
          )}

          <div className="section-title"><h2>Recent reports</h2>{reports.length > 0 && <button className="link" onClick={() => go("reports")}>See all</button>}</div>
          {reports.length === 0 ? (
            <div className="empty"><h3>No reports yet</h3>Finish an experiment and submit your report. The score and feedback will appear here.</div>
          ) : (
            <table className="ledger"><tbody>
              {reports.slice(0, 5).map((r) => (
                <tr key={r.id} className="click" onClick={() => go("reports")}>
                  <td className="idx">{day(r.submittedAt)}</td>
                  <td><div className="title">{r.title ?? experimentById(expOf(r))?.title}</div>{r.detail && <div className="desc">{r.detail}</div>}</td>
                  <td className="num">{r.score}/{r.outOf}</td>
                </tr>
              ))}
            </tbody></table>
          )}
        </div>

        <div>
          <div className="section-title"><h2>By topic</h2></div>
          <table className="ledger"><tbody>
            {topicStats.map((s) => (
              <tr key={s.t}>
                <td><span className="legend"><span className="dot" style={{ background: TOPIC_STYLE[s.t]!.colour }} />{TOPIC_STYLE[s.t]!.short}</span>
                  <div className="bar" style={{ marginTop: 6 }}><i style={{ width: `${(s.done / Math.max(1, s.total)) * 100}%`, background: TOPIC_STYLE[s.t]!.colour }} /></div></td>
                <td className="num">{s.done}/{s.total}</td>
              </tr>
            ))}
          </tbody></table>

          <div className="section-title"><h2>Score history</h2></div>
          {history.length < 2 ? <p className="hint">Two or more reports are needed to draw a history.</p> : (
            <>
              <div className="bars" aria-label="Score of each recent report">{history.map((r) => <div key={r.id} style={{ height: `${pct(r) * 100}%` }} title={`${r.title}: ${r.score}/${r.outOf}`}><span>{Math.round(pct(r) * 100)}</span></div>)}</div>
              <p className="hint" style={{ marginTop: 8 }}>Percentage score of your last {history.length} reports, oldest on the left.</p>
            </>
          )}
        </div>
      </div>
      <p className="hint" style={{ marginTop: 40 }}>Progress is stored in this browser only.</p>
    </div>
  );
}

/* --------------------------------- library --------------------------------- */

function hazardTone(h: string): "red" | "amber" | "green" {
  if (/corrosive|toxic|carcinogen|explosive/i.test(h)) return "red";
  if (/flammable|oxidis|irritant|harmful|environmental|stain/i.test(h)) return "amber";
  return "green";
}

export function Library() {
  const open = useStore((s) => s.openExperiment);
  const { best } = useProgress();
  const [tab, setTab] = useState<"exp" | "chem">("exp");
  const [topic, setTopic] = useState("All");
  const [progress, setProgress] = useState<"all" | "todo" | "done">("all");
  const [q, setQ] = useState("");

  const match = (e: Experiment) => (topic === "All" || e.topic === topic)
    && (progress === "all" || (progress === "done") === best.has(e.id))
    && (e.title + e.blurb + e.topic).toLowerCase().includes(q.toLowerCase());
  const groups = TOPICS.map((t) => ({ t, items: EXPERIMENTS.filter((e) => e.topic === t && match(e)) })).filter((g) => g.items.length);
  const cats = ["All", ...Array.from(new Set(CHEMICALS.map((c) => c.category)))];
  const chems = CHEMICALS.filter((c) => (topic === "All" || c.category === topic) && (c.name + c.formula + c.uses).toLowerCase().includes(q.toLowerCase()));
  const count = (t: string) => (tab === "exp" ? EXPERIMENTS.filter((e) => t === "All" || e.topic === t).length : CHEMICALS.filter((c) => t === "All" || c.category === t).length);
  const order = TOPICS.flatMap((t) => EXPERIMENTS.filter((e) => e.topic === t));

  return (
    <div className="page fadein">
      <div className="pagehead">
        <div>
          <h1>{tab === "exp" ? "Experiments" : "Chemical inventory"}</h1>
          <p className="sub">{tab === "exp" ? `${EXPERIMENTS.length} practicals following the WASSCE chemistry syllabus; ${best.size} completed.` : `${CHEMICALS.length} chemicals, with the hazard of each and what it is used for.`}</p>
        </div>
        <div className="seg" role="tablist" style={{ margin: 0 }}>
          <button role="tab" className={tab === "exp" ? "on" : ""} onClick={() => { setTab("exp"); setTopic("All"); }}>Experiments</button>
          <button role="tab" className={tab === "chem" ? "on" : ""} onClick={() => { setTab("chem"); setTopic("All"); }}>Chemicals</button>
        </div>
      </div>

      <div className="toolbar">
        <div className="searchbox"><Icon name="search" size={15} /><input aria-label="Search" placeholder={tab === "exp" ? "Search experiments" : "Search chemicals or formulae"} value={q} onChange={(e) => setQ(e.target.value)} /></div>
        {tab === "exp" && (
          <div className="seg" style={{ margin: 0 }}>{([["all", "All"], ["todo", "Not started"], ["done", "Completed"]] as const).map(([k, l]) => <button key={k} className={progress === k ? "on" : ""} onClick={() => setProgress(k)}>{l}</button>)}</div>
        )}
      </div>
      <div className="filterrow">
        {(tab === "exp" ? ["All", ...TOPICS] : cats).map((t) => (
          <button key={t} className={`filterchip ${topic === t ? "on" : ""}`} onClick={() => setTopic(t)}>
            {tab === "exp" && t !== "All" && <span className="dot" style={{ background: TOPIC_STYLE[t]!.colour }} />}{t}<span className="n">{count(t)}</span>
          </button>
        ))}
      </div>

      {tab === "exp" ? (
        groups.length === 0 ? <div className="empty"><h3>No experiments match</h3>Try a different search, or clear the filters.</div> : groups.map((g) => (
          <section key={g.t}>
            <div className="section-title"><h2><span className="legend"><span className="dot" style={{ background: TOPIC_STYLE[g.t]!.colour }} />{g.t}</span></h2><span className="n">{g.items.length}</span></div>
            <table className="ledger">
              <thead><tr><th>No.</th><th>Experiment</th><th>Level</th><th className="num">Time</th><th className="num">Best</th><th /></tr></thead>
              <tbody>
                {g.items.map((e) => {
                  const b = best.get(e.id), m = metaOf(e.id), ready = e.status === "ready";
                  return (
                    <tr key={e.id} className={ready ? "click" : ""} onClick={() => ready && open(e.id)}>
                      <td className="idx">{pad(order.indexOf(e) + 1)}</td>
                      <td><div className="title">{e.title}</div><div className="desc">{e.blurb}</div>{e.needs && <p className="needs">Still to build: {e.needs}</p>}</td>
                      <td>{m.level}</td>
                      <td className="num">{m.minutes} min</td>
                      <td className="num">{b !== undefined ? <span className="done-pill">{Math.round(b * 100)}%</span> : <span style={{ color: "var(--ink-3)" }}>–</span>}</td>
                      <td className="go">{ready ? <button className="sm" onClick={(ev) => { ev.stopPropagation(); open(e.id); }}>{b !== undefined ? "Again" : "Start"}</button> : <span className="badge">{e.status === "engine" ? "Engine only" : "Planned"}</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        ))
      ) : (
        <table className="chemtable" style={{ marginTop: 14 }}>
          <thead><tr><th>Chemical</th><th>Formula</th><th>Supplied as</th><th>Hazard</th><th>Used for</th></tr></thead>
          <tbody>
            {chems.map((c) => (
              <tr key={c.name}>
                <td><b>{c.name}</b><div className="hint" style={{ fontSize: 12 }}>{c.category}</div></td>
                <td className="formula">{c.formula}</td><td>{c.form}</td>
                <td><span className={`hz ${hazardTone(c.hazard)}`}>{c.hazard}</span></td><td>{c.uses}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/* --------------------------------- reports --------------------------------- */

export function Reports() {
  const reports = useStore((s) => s.reports);
  const go = useStore((s) => s.go);
  const open = useStore((s) => s.openExperiment);
  const [sel, setSel] = useState<string | null>(null);
  const [filter, setFilter] = useState("All");
  const list = reports.filter((r) => filter === "All" || (experimentById(expOf(r))?.topic ?? "") === filter);
  const cur = list.find((r) => r.id === sel) ?? list[0];

  if (reports.length === 0) {
    return (
      <div className="page fadein">
        <div className="pagehead"><h1>Reports</h1></div>
        <div className="empty"><h3>No reports yet</h3>
          <p style={{ maxWidth: "52ch" }}>When you finish an experiment, press <b>Submit report</b>. You get a score and feedback on each part of your technique, and it is kept here.</p>
          <button className="primary" onClick={() => go("library")}>Choose an experiment</button></div>
      </div>
    );
  }

  const exp = cur ? experimentById(expOf(cur)) : undefined;
  const met = cur ? cur.feedback.filter((f) => f.ok).length : 0;
  return (
    <div className="page fadein">
      <div className="pagehead">
        <div><h1>Reports</h1><p className="sub">{reports.length} submitted. Select one to read the feedback.</p></div>
        <div className="seg" style={{ margin: 0 }}>{["All", ...TOPICS].map((t) => <button key={t} className={filter === t ? "on" : ""} onClick={() => setFilter(t)}>{t === "All" ? "All" : TOPIC_STYLE[t]!.short}</button>)}</div>
      </div>
      <div className="rmaster">
        <div className="rlist">
          {list.length === 0 && <p className="hint" style={{ padding: 12 }}>No reports in this topic.</p>}
          {list.map((r) => (
            <button key={r.id} className={`ritem ${cur?.id === r.id ? "on" : ""}`} onClick={() => setSel(r.id)}>
              <b>{r.title ?? exp?.title}</b><span className="sc">{r.score}/{r.outOf}</span><small>{stamp(r.submittedAt)}</small>
            </button>
          ))}
        </div>
        {cur && (
          <div className="rdetail">
            <div className="rhead">
              <div>
                <div className="hint">{exp?.topic}</div>
                <h2>{cur.title ?? exp?.title}</h2>
                <div className="sub">{cur.detail ?? (cur.acid === "HCl" ? "Solution A (HCl)" : cur.acid === "CH3COOH" ? "Solution B (CH₃COOH)" : "")} · {stamp(cur.submittedAt)}</div>
                <div className="actions">
                  <button onClick={() => open(expOf(cur))}>Try again</button>
                  <button className="ghost" onClick={() => window.print()}>Print</button>
                </div>
              </div>
              <div className="big">{cur.score}<small> / {cur.outOf}</small></div>
            </div>
            <div className="summary">
              <div><b>{Math.round(pct(cur) * 100)}%</b><span>score</span></div>
              <div><b>{met} of {cur.feedback.length}</b><span>criteria met</span></div>
            </div>
            <ul className="fb">
              {cur.feedback.map((f, i) => <li key={i} className={f.ok ? "ok" : "bad"}><span className="mark">{f.ok ? "✓" : "✗"}</span><span>{f.text}</span></li>)}
            </ul>
            <p className="hint" style={{ marginTop: 18 }}>Automatic feedback from the simulation. Teacher marking comes with the classroom features.</p>
          </div>
        )}
      </div>
    </div>
  );
}
