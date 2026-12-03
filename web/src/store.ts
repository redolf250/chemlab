import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  newLab, applyAction, makeSolution, solvePH, getIndicator, indicatorColour, LabError,
  type LabState, type Action,
} from "@engine";

export type Page = "dashboard" | "library" | "lab" | "reports";
export type View = "overview" | "burette" | "flask";
export type CamMode = "orbit" | "walk";

export interface Bottle {
  id: string;
  label: string;
  sub: string;
  kind: "reagent" | "indicator";
  substance?: string;
  conc?: number; // true concentration, mol dm-3 (hidden for unknowns)
  indicator?: string;
  colour: string;
  liquid: string;
  hazard: string;
  pos: [number, number, number];
}

export const BURETTE_CAPACITY = 50;
export const PIPETTE_CM3 = 25;

export const BOTTLES: Bottle[] = [
  { id: "naoh", label: "NaOH", sub: "0.100 mol dm⁻³", kind: "reagent", substance: "NaOH", conc: 0.1, colour: "#dbe9f6", liquid: "#cfe4f5", hazard: "Corrosive. Causes burns.", pos: [-0.95, 0, -0.34] },
  { id: "hcl", label: "Solution A", sub: "HCl, concentration unknown", kind: "reagent", substance: "HCl", conc: 0.085, colour: "#dbe9f6", liquid: "#d9ecf7", hazard: "Corrosive acid.", pos: [-0.62, 0, -0.34] },
  { id: "eth", label: "Solution B", sub: "CH₃COOH, concentration unknown", kind: "reagent", substance: "CH3COOH", conc: 0.092, colour: "#dbe9f6", liquid: "#d9ecf7", hazard: "Irritant. Flammable vapour.", pos: [-0.29, 0, -0.34] },
  { id: "mo", label: "Methyl orange", sub: "indicator", kind: "indicator", indicator: "methyl orange", colour: "#e8d6b3", liquid: "#f28c28", hazard: "Harmful if swallowed.", pos: [0.42, 0, -0.34] },
  { id: "mr", label: "Methyl red", sub: "indicator", kind: "indicator", indicator: "methyl red", colour: "#e8d6b3", liquid: "#d7263d", hazard: "Harmful if swallowed.", pos: [0.65, 0, -0.34] },
  { id: "pp", label: "Phenolphthalein", sub: "indicator", kind: "indicator", indicator: "phenolphthalein", colour: "#e8d6b3", liquid: "#e9eef2", hazard: "Handle with care.", pos: [0.88, 0, -0.34] },
];

export const bottleById = (id: string) => BOTTLES.find((b) => b.id === id)!;

export interface Trial { initial: string; final: string }
export interface Notebook {
  trials: Trial[]; // rough + 3
  observations: string;
  calcConc: string;
  conclusion: string;
}

export interface Report {
  id: string;
  submittedAt: number;
  /** experiment id; reports saved before this field existed are titrations */
  experiment?: string;
  title?: string;
  detail?: string;
  acid: string;
  score: number;
  outOf: number;
  feedback: { ok: boolean; text: string }[];
  notebook?: Notebook;
}

const emptyNotebook = (): Notebook => ({
  trials: Array.from({ length: 4 }, () => ({ initial: "", final: "" })),
  observations: "",
  calcConc: "",
  conclusion: "",
});

export function freshLab(): LabState {
  return newLab([
    { id: "burette", kind: "burette", capacityCm3: BURETTE_CAPACITY },
    { id: "flask", kind: "conical-flask", capacityCm3: 250 },
  ]);
}

function replay(actions: Action[]): LabState {
  let lab = freshLab();
  for (const a of actions) {
    try { lab = applyAction(lab, a).state; } catch { /* skip */ }
  }
  return lab;
}

export interface Pouring { bottleId: string; target: "flask" | "burette"; start: number; committed: boolean }

interface Store {
  page: Page;
  experiment: string;
  view: View;
  camMode: CamMode;
  lab: LabState;
  actions: Action[];
  selected: string | null;
  pouring: Pouring | null;
  tap: number;
  dropSeq: number;
  log: string[];
  error: string;
  showPH: boolean;
  notebookOpen: boolean;
  notebook: Notebook;
  reports: Report[];

  go: (p: Page) => void;
  openExperiment: (id: string) => void;
  addReport: (r: Omit<Report, "id" | "submittedAt" | "acid">) => string;
  setView: (v: View) => void;
  setCamMode: (m: CamMode) => void;
  select: (id: string | null) => void;
  startPour: (target: "flask" | "burette") => void;
  commitPour: () => void;
  endPour: () => void;
  setTap: (t: number) => void;
  drop: () => boolean;
  emptyFlask: () => void;
  resetLab: () => void;
  togglePH: () => void;
  toggleNotebook: () => void;
  setTrial: (i: number, key: keyof Trial, v: string) => void;
  setNotebookField: (k: "observations" | "calcConc" | "conclusion", v: string) => void;
  submitReport: () => string | null;
  clearError: () => void;
}

export const useStore = create<Store>()(
  persist(
    (set, get) => {
      const run = (a: Action): boolean => {
        try {
          const r = applyAction(get().lab, a);
          set((s) => ({
            lab: r.state,
            actions: [...s.actions, a],
            error: "",
            log: r.observations.length ? [r.observations[0]!, ...s.log].slice(0, 6) : s.log,
          }));
          return true;
        } catch (e) {
          set({ error: e instanceof LabError ? e.message : String(e) });
          return false;
        }
      };
      return {
        page: (["dashboard", "library", "lab", "reports"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "dashboard") as Page,
        experiment: "titration",
        view: "overview",
        camMode: "orbit" as CamMode,
        lab: freshLab(),
        actions: [],
        selected: null,
        pouring: null,
        tap: 0,
        dropSeq: 0,
        log: [],
        error: "",
        showPH: false,
        notebookOpen: false,
        notebook: emptyNotebook(),
        reports: [],

        go: (page) => set({ page }),
        openExperiment: (experiment) => set({ experiment, page: "lab" }),
        addReport: (r) => {
          const id = `R${Date.now().toString(36)}`;
          set((s) => ({ reports: [{ ...r, id, submittedAt: Date.now(), acid: "" }, ...s.reports], page: "reports" }));
          return id;
        },
        setView: (view) => set({ view }),
        setCamMode: (camMode) => set({ camMode, view: "overview" }),
        select: (selected) => set({ selected, error: "" }),
        startPour: (target) => {
          const { selected, pouring } = get();
          if (!selected || pouring) return;
          set({ pouring: { bottleId: selected, target, start: performance.now(), committed: false }, error: "" });
        },
        commitPour: () => {
          const p = get().pouring;
          if (!p || p.committed) return;
          const b = bottleById(p.bottleId);
          set({ pouring: { ...p, committed: true } });
          if (b.kind === "indicator") {
            if (p.target !== "flask") { set({ error: "Indicator goes in the conical flask, not the burette." }); return; }
            run({ type: "addIndicator", vessel: "flask", indicator: b.indicator! });
          } else if (p.target === "burette") {
            const room = BURETTE_CAPACITY - get().lab.vessels["burette"]!.contents.volumeCm3;
            if (room > 0.001) run({ type: "fill", vessel: "burette", solution: makeSolution(b.substance!, b.conc!, room) });
          } else {
            run({ type: "fill", vessel: "flask", solution: makeSolution(b.substance!, b.conc!, PIPETTE_CM3) });
          }
        },
        endPour: () => set({ pouring: null, selected: null }),
        setTap: (tap) => set({ tap }),
        drop: () => {
          const ok = run({ type: "dispense", from: "burette", to: "flask", volumeCm3: 0.05 });
          if (ok) set((s) => ({ dropSeq: s.dropSeq + 1 }));
          else set({ tap: 0 });
          return ok;
        },
        emptyFlask: () => { run({ type: "empty", vessel: "flask" }); },
        resetLab: () => set({ lab: freshLab(), actions: [], log: [], error: "", selected: null, pouring: null, tap: 0 }),
        togglePH: () => set((s) => ({ showPH: !s.showPH })),
        toggleNotebook: () => set((s) => ({ notebookOpen: !s.notebookOpen })),
        setTrial: (i, key, v) =>
          set((s) => ({ notebook: { ...s.notebook, trials: s.notebook.trials.map((t, j) => (j === i ? { ...t, [key]: v } : t)) } })),
        setNotebookField: (k, v) => set((s) => ({ notebook: { ...s.notebook, [k]: v } })),
        submitReport: () => {
          const s = get();
          const report = buildReport(s.notebook, s.actions, s.lab);
          if (!report) return null;
          set({ reports: [report, ...s.reports], notebook: emptyNotebook(), page: "reports" });
          return report.id;
        },
        clearError: () => set({ error: "" }),
      };
    },
    {
      name: "chemlab-v1",
      partialize: (s) => ({ actions: s.actions, notebook: s.notebook, reports: s.reports, experiment: s.experiment }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<Store>;
        const actions = p.actions ?? [];
        return { ...current, ...p, lab: replay(actions), actions };
      },
    },
  ),
);

/* ---------- derived helpers ---------- */

export const burette = (lab: LabState) => lab.vessels["burette"]!;
export const flask = (lab: LabState) => lab.vessels["flask"]!;
export const buretteReading = (lab: LabState) => BURETTE_CAPACITY - burette(lab).contents.volumeCm3;

export function flaskColour(lab: LabState): string {
  const f = flask(lab);
  if (!f.indicator || f.contents.volumeCm3 <= 0) return "colourless";
  return indicatorColour(getIndicator(f.indicator), solvePH(f.contents));
}

export function acidInFlask(lab: LabState): "HCl" | "CH3COOH" | null {
  const m = flask(lab).contents.moles;
  if ((m["HCl"] ?? 0) > 0) return "HCl";
  if ((m["CH3COOH"] ?? 0) > 0) return "CH3COOH";
  return null;
}

const num = (s: string) => (s.trim() === "" || isNaN(Number(s)) ? null : Number(s));

export function titres(nb: Notebook): (number | null)[] {
  return nb.trials.map((t) => {
    const a = num(t.initial), b = num(t.final);
    return a === null || b === null ? null : Math.round((b - a) * 100) / 100;
  });
}

/** Average of titres that agree within 0.10 cm3 (trials 1-3 only; the rough titration is excluded). */
export function concordantAverage(nb: Notebook): number | null {
  const v = titres(nb).slice(1).filter((x): x is number => x !== null && x > 0);
  if (v.length < 2) return null;
  let best: number[] = [];
  for (let i = 0; i < v.length; i++) {
    const group = v.filter((x) => Math.abs(x - v[i]!) <= 0.1 + 1e-9);
    if (group.length > best.length) best = group;
  }
  if (best.length < 2) return null;
  return best.reduce((a, b) => a + b, 0) / best.length;
}

export function trueAcidConc(acid: string): number {
  return acid === "CH3COOH" ? bottleById("eth").conc! : bottleById("hcl").conc!;
}

function buildReport(nb: Notebook, actions: Action[], lab: LabState): Report | null {
  const acid = acidInFlask(lab) ?? (actions.some((a) => a.type === "fill" && a.solution.moles["CH3COOH"]) ? "CH3COOH" : "HCl");
  const t = titres(nb);
  const filled = t.filter((x) => x !== null).length;
  if (filled === 0) return null;

  const feedback: { ok: boolean; text: string }[] = [];
  let score = 0;
  const OUT = 10;

  const rough = t[0];
  if (rough !== null && rough !== undefined) { score += 1; feedback.push({ ok: true, text: "You carried out a rough titration first." }); }
  else feedback.push({ ok: false, text: "No rough titration recorded. A rough titration shows roughly where the endpoint is." });

  const accurate = t.slice(1).filter((x): x is number => x !== null);
  if (accurate.length >= 3) { score += 2; feedback.push({ ok: true, text: "Three accurate titrations recorded." }); }
  else feedback.push({ ok: false, text: `Only ${accurate.length} accurate titration(s) recorded. Aim for three concordant titres.` });

  const avg = concordantAverage(nb);
  if (avg !== null) { score += 2; feedback.push({ ok: true, text: `Concordant titres (within 0.10 cm³). Average titre ${avg.toFixed(2)} cm³.` }); }
  else feedback.push({ ok: false, text: "Your titres are not concordant. Repeat until two or more agree within 0.10 cm³." });

  const truth = trueAcidConc(acid);
  const trueEnd = (truth * PIPETTE_CM3) / 0.1; // cm3 of 0.100 mol dm-3 NaOH at equivalence
  if (avg !== null) {
    const err = Math.abs(avg - trueEnd);
    if (err <= 0.15) { score += 2; feedback.push({ ok: true, text: `Your average titre is within 0.15 cm³ of the expected endpoint. Good technique.` }); }
    else if (avg > trueEnd) feedback.push({ ok: false, text: `Your titre is ${err.toFixed(2)} cm³ too high. You probably overshot the endpoint. Add the last drops more slowly.` });
    else feedback.push({ ok: false, text: `Your titre is ${err.toFixed(2)} cm³ too low. The indicator may have changed early or you stopped before the endpoint.` });
  }

  const calc = num(nb.calcConc);
  if (calc !== null) {
    const rel = Math.abs(calc - truth) / truth;
    if (rel <= 0.03) { score += 2; feedback.push({ ok: true, text: `Calculated concentration ${calc} mol dm⁻³ agrees with the true value within 3%.` }); }
    else feedback.push({ ok: false, text: `Calculated concentration ${calc} mol dm⁻³ is ${(rel * 100).toFixed(1)}% away from the true value. Check C₁V₁/n₁ = C₂V₂/n₂ and your units.` });
  } else feedback.push({ ok: false, text: "No calculated concentration entered." });

  if (nb.observations.trim().length > 10) { score += 1; feedback.push({ ok: true, text: "Observations recorded." }); }
  else feedback.push({ ok: false, text: "Describe the colour change you observed at the endpoint." });

  return { id: `R${Date.now().toString(36)}`, submittedAt: Date.now(), acid, score: Math.min(score, OUT), outOf: OUT, feedback, notebook: nb };
}
