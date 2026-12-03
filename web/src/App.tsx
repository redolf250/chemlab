import { lazy, Suspense, useEffect } from "react";
import { useStore, type Page } from "./store";
import { QualBench } from "./labs/QualBench";
import { IndicatorLab } from "./labs/IndicatorLab";
import { PhLab } from "./labs/PhLab";
import { PrepBench } from "./labs/PrepBench";
import { ThermalBench } from "./labs/ThermalBench";
import { QuickBench } from "./labs/QuickBench";
import { GasElectroBench } from "./labs/GasElectroBench";
import { KineticsBench } from "./labs/KineticsBench";
import { Dashboard, Library, Reports } from "./pages";
import { EXPERIMENTS, TOPIC_STYLE, metaOf, experimentById } from "./catalog";
import { Icon, LogoMark, type IconName } from "./ui/icons";
import { useTheme, useNavCollapsed } from "./ui/theme";
import "./styles.css";

const LabPage = lazy(() => import("./lab/LabPage").then((m) => ({ default: m.LabPage })));

function Bench() {
  const id = useStore((s) => s.experiment);
  if (id === "cations" || id === "anions" || id === "salt-analysis") return <QualBench key={id} mode={id} />;
  if (id === "indicator-choice") return <IndicatorLab />;
  if (id === "ph-measure") return <PhLab />;
  if (id === "heating-temp" || id === "neutralisation-heat" || id === "solubility-curve" || id === "recrystal") return <ThermalBench mode={id} />;
  if (["flame", "solubility-tests", "apparatus-id", "measure-volume", "error-analysis", "halogen", "reactivity", "naoh-purity"].includes(id)) return <QuickBench mode={id as never} />;
  if (["gas-prep", "gas-tests", "electrolysis", "cell"].includes(id)) return <GasElectroBench mode={id as never} />;
  if (["rate", "equilibrium", "organic-tests", "esterification", "redox", "filtration"].includes(id)) return <KineticsBench mode={id as never} />;
  if (id === "standard" || id === "dilution" || id === "water-cryst") return <PrepBench mode={id} />;
  return <LabPage />;
}

/** Breadcrumb bar and meta chips above every experiment. The 3D titration lab is full-screen, so it gets a slim bar too. */
function ExperimentFrame() {
  const id = useStore((s) => s.experiment);
  const go = useStore((s) => s.go);
  const e = experimentById(id);
  const m = metaOf(id);
  const t = e ? TOPIC_STYLE[e.topic] : null;
  const fullscreen = id === "titration";
  return (
    <div className="fadein" style={fullscreen ? { position: "absolute", inset: 0, display: "flex", flexDirection: "column" } : undefined}>
      <div className="xbar">
        <div className="crumbs">
          <button className="ghost sm" onClick={() => go("library")} aria-label="Back to experiments"><Icon name="back" size={15} /> Experiments</button>
          <Icon name="chevR" size={14} />
          <span>{e?.topic}</span>
          <Icon name="chevR" size={14} />
          <b>{e?.title}</b>
        </div>
        <div className="xmeta">
          {t && <span className="chip"><span className="dot" style={{ background: t.colour }} />{t.short}</span>}
          <span className="chip">{m.level}</span>
          <span className="chip">about {m.minutes} min</span>
        </div>
      </div>
      <div style={fullscreen ? { position: "relative", flex: 1, minHeight: 0 } : undefined}>
        <Suspense fallback={<div className="page"><p className="sub">Loading experiment…</p></div>}>
          <Bench />
        </Suspense>
      </div>
    </div>
  );
}

const NAV: { page: Page; label: string; icon: IconName; group: string }[] = [
  { page: "dashboard", label: "Dashboard", icon: "dashboard", group: "Learn" },
  { page: "library", label: "Experiments", icon: "flask", group: "Learn" },
  { page: "lab", label: "Laboratory", icon: "beaker", group: "Practice" },
  { page: "reports", label: "Reports", icon: "report", group: "Practice" },
];

export function App() {
  const page = useStore((s) => s.page);
  const go = useStore((s) => s.go);
  const experiment = useStore((s) => s.experiment);
  const reportCount = useStore((s) => s.reports.length);
  const [theme, toggleTheme] = useTheme();
  const [collapsed, toggleNav] = useNavCollapsed();

  // keep the URL hash and the page in sync so refresh and back/forward work
  useEffect(() => { if (location.hash.slice(1) !== page) location.hash = page; }, [page]);
  useEffect(() => {
    const onHash = () => { const h = location.hash.slice(1) as Page; if (["dashboard", "library", "lab", "reports"].includes(h)) go(h); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [go]);
  useEffect(() => { document.title = page === "lab" ? `${experimentById(experiment)?.title ?? "Laboratory"} · ChemLab` : `${NAV.find((n) => n.page === page)?.label} · ChemLab`; }, [page, experiment]);

  const groups = Array.from(new Set(NAV.map((n) => n.group)));
  return (
    <div className={`app ${collapsed ? "collapsed" : ""}`}>
      <aside className="sidebar" aria-label="Main navigation">
        <button className="brand" onClick={() => go("dashboard")} aria-label="ChemLab home">
          <LogoMark />
          <div><b>ChemLab</b><small>Virtual chemistry laboratory</small></div>
        </button>
        {groups.map((g) => (
          <div key={g}>
            <div className="nav-group">{g}</div>
            {NAV.filter((n) => n.group === g).map((n) => (
              <button key={n.page} className={`nav-item ${page === n.page ? "on" : ""}`} onClick={() => go(n.page)} title={n.label} aria-current={page === n.page ? "page" : undefined}>
                <Icon name={n.icon} size={17} stroke={1.6} />
                <span className="grow">
                  {n.label}
                  {n.page === "lab" && <small>{experimentById(experiment)?.title}</small>}
                </span>
                {n.page === "reports" && reportCount > 0 && <span className="count">{reportCount}</span>}
              </button>
            ))}
          </div>
        ))}
        <div className="sidebar-foot">
          <div className="foot-actions">
            <button className="ghost" onClick={toggleTheme} title="Switch theme" aria-label="Toggle theme"><Icon name={theme === "dark" ? "sun" : "moon"} size={16} /><span>{theme === "dark" ? "Light theme" : "Dark theme"}</span></button>
            <button className="ghost" onClick={toggleNav} title={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-label="Toggle sidebar"><Icon name="panel" size={16} /><span>{collapsed ? "Expand" : "Collapse"}</span></button>
          </div>
          <div className="who"><b>Student</b>SHS Chemistry, WASSCE</div>
        </div>
      </aside>
      <main id="main">
        {page === "dashboard" && <Dashboard />}
        {page === "library" && <Library />}
        {page === "lab" && <ExperimentFrame />}
        {page === "reports" && <Reports />}
      </main>
    </div>
  );
}

export const EXPERIMENT_COUNT = EXPERIMENTS.length;
