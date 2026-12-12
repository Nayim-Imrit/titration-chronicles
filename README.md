# The Titration Chronicles

**Made with deepseek-flash version 1017.**

A stylized, movie-like 3D chemistry lab where a miniature robot assistant learns lab
safety the hard way. Pip proposes the next experiment step; a pure TypeScript rule
engine has the final say. Every refused action becomes a science lesson that changes
the next decision.

The project is a self-contained GitHub showcase: React + TypeScript, a procedural
React Three Fiber scene, a deterministic chemistry/safety validator, a dual-mode
decision engine, and a Markdown lab report exporter. Mock mode is the default, so it
runs offline with zero API setup.

![The Titration Chronicles start screen](docs/start-screen.png)

## What is inside

- **A cinematic miniature lab.** A warm diorama bench with glassware, a burette on a
  steel stand, reagent shelf, fume hood, sink/eyewash sign, Bunsen burner, stirrer,
  and a glass observation tank on the corner of the bench.
- **Pip, an expressive robot partner.** Pip moves between stations, bobs, blinks,
  shakes its head when refused, and glows in a mood colour (curious, focused,
  cheerful, sheepish, triumphant).
- **Chemistry that is visible.** Flask liquid colour follows pH, bubbles rise during
  CO₂ evolution, undissolved carbonate reads as a chalky precipitate, and heating
  drives temperature and steam.
- **A deterministic safety layer.** Twelve pure rules gate every intent before any
  chemistry runs. The model can propose; only the rule engine can approve.
- **A memory stream.** Refusals append structured lessons to the lab notebook and are
  injected into up to two re-evaluation attempts.
- **Three authored experiments.** Intro titration, carbonate gas evolution, and an
  advanced exothermic-dilution challenge.
- **A film HUD.** Lab clock, objective progress, live vessel telemetry, Pip's
  subtitle, playback controls (1×, 3×, single step), a collapsible manual override
  deck, and an exportable lab report.
- **Optional live LLM mode.** Any OpenAI-compatible chat-completions endpoint can
  drive Pip. If it fails or times out, the mock planner takes over.

## Screenshots

**Running the titration.** Pip works the burette while the notebook records every
decision and the HUD shows live vessel telemetry.

![Pip mid-titration](docs/lab-running.png)

**The rule engine refuses a shortcut.** A blocked intent becomes a structured
scientific lesson, and the challenge stays visible for classroom discussion.

![Refusal overlay with CONTAM-01 lesson](docs/refusal-lesson.png)

**Objective met.** The report reconciles the notebook, the rule verdicts, and the
final vessel state.

![Completion dialog](docs/completion.png)

## The simulation loop

1. The lab clock advances **5 in-game minutes** per decision (1 minute per refusal),
   starting at 08:00.
2. The store serializes the current bench, vessels, burette, PPE, hood, notebook, and
   available reagents into a `DecisionContext`.
3. The decision engine returns a structured JSON intent.
4. The rule engine validates it against the physical state.
5. **SAFE** intents execute in the chemistry engine and animate the scene. **BLOCKED**
   intents play a soft warning chime, flash the HUD amber, make Pip shake its head,
   append a lesson, and retry the decision with the lesson injected (maximum two
   retries).
6. The notebook records the action, the verdict, and the scientific principle; the
   report can be exported at any time.

```mermaid
flowchart LR
  CLOCK[Lab clock] --> CONTEXT[buildDecisionContext]
  CONTEXT --> ENGINE{Decision engine}
  ENGINE -->|Mock heuristic| INTENT[JSON intent]
  ENGINE -->|Live LLM| INTENT
  INTENT --> RULES[Deterministic rule engine]
  RULES -->|SAFE| EXEC[Execute intent]
  EXEC --> CHEM[Chemistry + thermal engine]
  CHEM --> SCENE[3D scene + telemetry]
  RULES -->|BLOCKED| LESSON[Lesson + retry x2]
  LESSON --> CONTEXT
```

## The rulebook

The validator is ordinary TypeScript with no model calls, so it is unit-testable and
reproducible. A sample of the twelve rules:

| Rule | Category | Blocks |
| --- | --- | --- |
| `REACT-01` | Exothermic | Adding water directly to concentrated acid; water must go in first. |
| `PRESSURE-01` | Pressure | Heating a sealed vessel. |
| `HOOD-01` | Fume hood | Opening fuming/volatile reagents outside a running hood. |
| `CONTAM-01` | Contamination | Pipetting directly from a stock reagent bottle. |
| `BURETTE-01` | Equipment | Titrating from an empty burette. |
| `EMPTY-01` | Equipment | Heating an empty vessel. |
| `SEALED-01` | Pressure | Adding liquid to a sealed vessel. |
| `CAPACITY-01` | Equipment | Overfilling a vessel past its working volume. |
| `PPE-01` | PPE | Pouring/heating/titrating without splash goggles. |
| `PPE-02` | PPE | Handling corrosive concentrates without nitrile gloves. |
| `REAGENT-01` | Reagent | Using an unknown or unlabelled reagent. |
| `ACTION-01` | Equipment | Naming an unrecognised vessel or station. |

Every rule carries a title, a scientific principle, a student-facing lesson, and a
remediation. That content is reused by the refusal overlay, the notebook, the report,
and the model retry prompt.

## Scenarios

| # | Experiment | Difficulty | Goal |
| --- | --- | --- | --- |
| 01 | **The First Pink** | Intro | Titrate 50.00 mL of 0.100 M HCl with 0.100 M NaOH to pH 7.0 using phenolphthalein. |
| 02 | **The Chalk Fountain** | Intermediate | Evolve ≥ 12 mmol CO₂ from CaCO₃ + HCl, neutralise the excess acid, and leave ≥ 2 mmol chalk excess. |
| 03 | **The Quiet Volcano** | Advanced | Add 3.0 mL of 18 M H₂SO₄ to 95 mL of water inside a running fume hood, staying below 60 °C. |

Each scenario ships with its own initial lab state, success criteria, teaching
mistake, and a deliberate **challenge** button that asks the rule engine to refuse a
classic shortcut (for example, drawing NaOH straight from the stock bottle).

## Project layout

```text
src/
├── scene/        Procedural bench, glassware, fume hood, Pip, Professor Beaker,
│                 pH-reactive liquids, bubbles, precipitate, steam, camera
├── chemistry/    Strong acid/base pH, stoichiometry, carbonate/CO₂, thermal state,
│                 reagents, stations, vessel chemistry
├── rules/        Pure safety and chemical validator + rulebook + tests
├── ai/           Context serializer, prompt builder, mock heuristic, live adapter,
│                 intent parsing and resolution
├── simulation/   Zustand store, clock, memory stream, scenarios, action execution
├── report/       Markdown lab report builder and download
└── ui/           Film HUD, briefing, notebook, controls, refusal overlay, settings
```

Supporting folders:

- `docs/` — screenshots used by this README.
- `.github/workflows/ci.yml` — typecheck, test, and build on every push/PR.

## Tech stack

- React 18 + TypeScript 5.6
- React Three Fiber 8, three.js 0.169, drei, postprocessing
- Zustand 5 for deterministic simulation state
- Vite 5 for development and production builds
- Vitest 2 for the chemistry, rule engine, scenario, AI, store, and report suites
- Fraunces + Manrope variable fonts, bundled locally through `@fontsource-variable`

## Getting started

Requirements: Node.js 18+ (20+ recommended) and npm.

```bash
npm ci
npm run dev
```

Open the printed local URL. No API key, account, or network access is required in the
default Mock mode.

### Production build

```bash
npm run build
npm run preview
```

### Checks

```bash
npm run typecheck
npm test
```

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server. |
| `npm run build` | Typecheck and build the production bundle into `dist/`. |
| `npm run preview` | Serve the production build locally. |
| `npm test` | Run the Vitest suite. |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run typecheck` | Run TypeScript project checks without emitting. |

## Live LLM mode (optional)

Open the engine settings from the top bar, choose **Live LLM**, and provide an
OpenAI-compatible chat-completions endpoint, model name, and (if needed) an API key.
The default endpoint shape is `https://api.openai.com/v1/chat/completions`; base URLs
such as `https://host/v1` are expanded automatically.

- The API key is held **in memory for the current tab only**. It is never written to
  `localStorage`, logs, or the repository.
- Endpoint, model, temperature, and timeout are persisted locally; the key is not.
- Live requests go directly from the browser to the endpoint you configure. There is
  no backend proxy in this repository.
- If the request fails, times out, or returns malformed JSON, Pip falls back to the
  deterministic mock planner and surfaces the warning.
- Regardless of which engine proposes an action, the safety rule engine still signs
  off on it.

### Intent contract

```json
{
  "thought": "One measured aliquot, then re-read the meniscus.",
  "action": "TITRATE_DROP",
  "target": "flask",
  "amount_ml": 0.5
}
```

Supported actions: `EQUIP_PPE`, `MOVE_TO`, `POUR_REAGENT`, `TITRATE_DROP`,
`TOGGLE_FUME_HOOD`, `HEAT_VESSEL`, `STIR`.

## Manual override

The **Take the controls** deck lets a student build an intent by hand and previews
the rule-engine verdict before submitting it. The same deck exposes the scenario
challenge, so a class can deliberately trigger a refusal and discuss the lesson.
Completing a run disables manual submission until the experiment is restarted.

## Simulation model notes

- The chemistry is a pedagogical model, not a research-grade solver. Strong acid/base
  pH is computed from net mmol and volume; activity coefficients, weak-acid equilibria,
  and real mixing enthalpies are simplified.
- Temperature uses a water/glass heat capacity, neutralisation enthalpy, carbonate
  reaction enthalpy, and ambient cooling. It is tuned for readable classroom behaviour.
- The scene is procedural: there are no external models, textures, or audio files.
  Warning and completion chimes are synthesized with the Web Audio API.
- This is not a substitute for hands-on safety training or a real laboratory risk
  assessment.

## Accessibility and performance

- Icon-only controls carry accessible names; tabs, toggles, and pressed states are
  exposed to assistive technology.
- Refusals are announced through a polite live region, and colour is not the only
  signal: the verdict includes a rule ID, label, and explanation.
- The renderer caps DPR, uses a single shadow-casting key light, and keeps effects
  restrained for laptop GPUs. A WebGL-capable browser is required.

## Continuous integration

`.github/workflows/ci.yml` runs on pushes and pull requests:

1. `npm ci`
2. `npm run typecheck`
3. `npm test`
4. `npm run build`

## Publishing to GitHub

The repository is self-contained. If you are creating a fresh remote:

```bash
git remote add origin https://github.com/<your-account>/titration-chronicles.git
git push -u origin main
```

Suggested repository description: *A cinematic 3D chemistry lab with a deterministic
safety rule engine and a dual-mode AI lab partner.*

## Provenance

This project was made with **deepseek-flash version 1017**.

The 3D scene, UI, chemistry model, rulebook, prompts, tests, and documentation are
part of this repository. Fonts are distributed through their respective
`@fontsource-variable` packages; no third-party art assets are bundled.

## License

MIT. See [LICENSE](LICENSE).
