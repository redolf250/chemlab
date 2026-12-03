# ChemLab

A web-based virtual chemistry laboratory for Ghana's Senior High Schools, built around WASSCE Chemistry practicals. Students work with apparatus and reagents, observe what happens, and receive a marked report.

The full product concept is in [`writing-block.md`](writing-block.md). This repository implements the student laboratory. The teacher tools, school accounts and AI-assisted tutoring described there are not built yet.

> **Content status:** the reagent lists, experiment levels, timings and chemistry tables have not yet been checked against the WAEC syllabus or reviewed by a chemistry teacher. The simulations use simplified models.

## Getting started

You need [Node.js](https://nodejs.org/) 18 or later.

```bash
cd web
npm install
npm run dev
```

Then open http://localhost:5173.

For a production build, run `npm run build` in `web/`. The output goes to `web/dist/`.

## Tests

The chemistry lives in the engine, which has its own tests:

```bash
cd engine
npm install
npm test           # vitest
npm run typecheck
```

## Experiments

There are 31 experiments. The titration runs in a full 3D laboratory, most others have a 3D bench view, and a few are 2D only.

| Topic | Experiments |
| --- | --- |
| General laboratory skills | Apparatus identification, measuring volumes, preparing a standard solution, dilution, filtration and crystallisation, recrystallisation, heating and temperature measurement, pH determination |
| Quantitative analysis | Acid-base titration, indicator selection, percentage purity of a base, redox titration with KMnO₄, water of crystallisation, titration error analysis |
| Qualitative analysis | Cations, anions, flame tests, gas identification, solubility tests, organic functional groups, unknown salt analysis |
| Other practical areas | Electrolysis, electrochemical cells, gas preparation, halogen displacement, reactivity series, reaction rates, chemical equilibrium, heat of neutralisation, solubility curve, esterification |

## Project layout

```
engine/            Simulation engine: pure TypeScript, no UI
  src/             Chemistry modules (titration, pH, qualitative analysis, thermal, electrochemistry, ...)
  tests/           Vitest tests
web/               React app (Vite, zustand, three.js via react-three-fiber)
  src/catalog.ts   List of chemicals and experiments
  src/labs/        Experiment benches
  src/lab/         3D laboratory and bench scenes
  src/pages.tsx    Dashboard, experiment library and reports
```

The web app imports the engine directly from source through the `@engine` alias, so the engine needs no build step.

## How it works

- **The engine decides the outcomes.** It is made of pure functions and chemistry tables, and each module header documents the simplifications it makes. The interface draws what the engine returns.
- **Progress stays in the browser.** Reports and notebook entries are saved in `localStorage`. There is no server or sign-in, so clearing browser data erases them.

## Adding an experiment

1. Put the chemistry in a module under `engine/src/`, export it from `engine/src/index.ts` and add tests.
2. Add the entry to `EXPERIMENTS` (and its level and duration to `META`) in `web/src/catalog.ts`.
3. Build or extend a bench in `web/src/labs/` and route the experiment id to it in `web/src/App.tsx`.
