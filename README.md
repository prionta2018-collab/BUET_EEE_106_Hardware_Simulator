# EEE 106 Virtual Bench

A browser-based virtual lab for **EEE 106: Electrical Circuits II (Hardware)**, Experiments 1–4.
Build circuits on a breadboard, connect instruments with jumper wires, and take measurements
with a function generator, a 2-channel oscilloscope, a multimeter and wattmeters. A live circuit solver runs underneath.

**Live web app:** <https://eee106-virtual-bench.web.app>

Also on GitHub Pages: <https://prionta2018-collab.github.io/BUET_EEE_106_Hardware_Simulator/>

**User manual (PDF):** [docs/EEE106-Virtual-Bench-User-Manual.pdf](docs/EEE106-Virtual-Bench-User-Manual.pdf), a 27-page illustrated guide for students.

**Try it offline:** download `index.html` and open it in any browser. It's a single file with nothing to install.
(`EEE106-Virtual-Lab.html` is kept only so that old links still work; it forwards to `index.html`.)

![The Virtual Bench with the Experiment 2 circuit loaded](docs/screenshots/overview.png)

> **What the simulator is, and is not.** The circuit engine is checked against circuit theory
> and independent calculations (170 automated checks, see [TESTING.md](TESTING.md)). It solves
> its models correctly, but the models are idealised: real components, instruments and lab
> results differ. The simulator has **not** been validated against measurements from real
> laboratory equipment. Use it to prepare for and understand the hardware lab, not to replace it.

## Experiments covered

| Expt | Topic | Ready-made circuits |
|---|---|---|
| 1 | Reactance of L and C; series and parallel RLC; KVL/KCL | Fig 1, 2, 3(a/b/c), 4 |
| 2 | Series resonance (C = 100 nF, L = 9.6 mH, R = 330 Ω) | Fig 2 |
| 3 | Single-phase and 3-phase (two-wattmeter) power; power-factor correction | Fig 1–4 |
| 4 | L–C crossover frequency response; bridge rectifier with LC low-pass filter | Fig 2–4 |

Each experiment has step-by-step instructions and data tables. The tables calculate derived values,
can fill theoretical columns, plot frequency response, and copy as CSV.

**Experiment 1 – Reactance and RLC circuits.** Measure C and L from their reactance at several
frequencies using a 1 Ω current-sense resistor. Observe the voltage across each element of a series
RLC circuit at 1 kHz, measure phase with the scope cursors, and check KVL with phasors. Repeat for a
parallel circuit and check KCL.

**Experiment 2 – Series resonance.** Sweep the generator frequency across a series RLC circuit,
record the resistor voltage and its phase, find the resonant frequency, the half-power points,
the bandwidth and Q, and plot the frequency response.

**Experiment 3 – Power and power factor.** Measure single-phase lamp loads with a wattmeter, a
star-connected three-phase load with the two-wattmeter method (balanced, unbalanced, with and
without the neutral), and correct the power factor of an R–L load with a parallel capacitor.

**Experiment 4 – Frequency response and filtering.** Measure the magnitude and phase of a two-way
L–C crossover, then observe a bridge rectifier's output with and without an LC low-pass filter.

## Features

- **Breadboard:** connected strips (a–e, f–j) and power rails; hover a hole to see what it connects to
- **Parts:** resistor, capacitor, inductor (with winding resistance), diode, bridge rectifier, lamp, switch, ammeter, voltmeter, ground, coloured wires
- **Instruments:** function generator (sine/square/triangle), oscilloscope (coupling, Dual/Add/X-Y, trigger, Auto set, cursors, readouts), multimeter, two wattmeters, 230/12 V transformer, 1-phase mains, 3-phase supply
- **Realistic earthing:** the generator COM and scope ground are earthed, as on a real bench
- **Solver:** exact AC steady-state for linear circuits; transient simulation for diode circuits
- **Circuit check:** explains wiring mistakes (unconnected legs, shorted parts, ammeter in parallel, voltmeter in series, earth loops, a scope with no ground reference, invalid values) and circles the parts involved
- **Learning aids:** key principles and a short pre-lab check for each experiment; automatic % deviation from theory; export of all results as CSV
- Undo, export/import circuits as JSON, light and dark themes, works on phones (pinch to zoom)

| Oscilloscope | Circuit check | Lab sheet |
|---|---|---|
| ![Oscilloscope panel](docs/screenshots/oscilloscope.png) | ![Circuit check listing wiring problems](docs/screenshots/circuit-check.png) | ![Lab sheet with theory and plot](docs/screenshots/lab-sheet.png) |

## How to use it

1. **Pick an experiment** in the sidebar (on a phone: the *Expt 1–4* pills at the top, or the ☰ menu).
2. **Load the circuit** with the *Load* button at the top of the page, or *Load circuit* in the lab sheet.
   *Build it myself* starts from an empty board with the right instruments on the bench.
3. **Build or change circuits.** Choose a part in the toolbar, click the first hole, then the second.
   Select a part to change its value (SI prefixes work: `4.7k`, `100n`, `2.6m`, `47u`). Wires: click a
   hole, click empty spots for bends, finish on a hole or terminal post. `Ctrl+Z` undoes.
4. **Measure.** Set the generator, press *Auto set* on the oscilloscope, and read the scope, the
   multimeter and the meter readings. Use the scope's time cursors to measure phase (Δt × f × 360°).
5. **Check the circuit.** Any problem in your wiring appears under the bench with a suggested fix.
6. **Record.** Type readings into the tables. *Fill theory*, *Plot*, *Copy CSV* and *Export all results*
   prepare the data for your report.
7. **Adjust the display.** *Text size* and *Theme* (Auto, Light, Dark) are at the bottom of the sidebar
   (on a phone: the *Aa* and ◐ buttons). Your choice is remembered.

For a full walk-through with screenshots, read the [user manual](docs/EEE106-Virtual-Bench-User-Manual.pdf).

Your circuit, table entries and quiz answers are saved in your browser. Use *Export circuit* and
*Export all results* to keep copies or move them to another computer.

## Install as an app

Press **Install app** on the home page (or in the sidebar). In Chrome and Edge, on computers and
Android, the browser's install dialog opens. On iPhone, iPad and Mac Safari the button shows the
steps (*Share → Add to Home Screen*, or *File → Add to Dock*). The installed app opens in its own
window and **works offline** after the first visit. It updates itself whenever it is opened online.

## Technical architecture

The whole application is one static HTML file (`index.html`) with no build step, no framework and no server.
It runs on GitHub Pages or straight from disk. The interface follows the visual style of the companion
site [Research Trail](https://prionta2018-collab.github.io/research-trail/): a navy sidebar for navigation,
Fraunces headings, Atkinson Hyperlegible body text, light and dark themes and three text sizes.

| Part | Where | What it does |
|---|---|---|
| Engine | `<script id="engine">` in `index.html` | Circuit model, netlist, solvers, signal measurements, diagnostics, ready-made circuits, experiment data. No DOM access, so it is tested in Node. |
| UI | `<script id="ui">` | Breadboard rendering (SVG), interaction, oscilloscope (canvas), instrument panels, lab sheet, plots. |
| App | `manifest.webmanifest`, `sw.js` | Makes the lab installable; the service worker keeps an offline copy (pages network-first, so updates arrive straight away). |
| Tests | `tests/run-tests.js`, `tests/ui-smoke.js`, `tests/pwa-check.js` | Scientific validation (Node only) and a browser smoke test (Playwright). |

**Circuit solution.**
1. The breadboard, wires and closed switches are merged into electrical nodes with a union-find structure.
2. Parts and instruments become elements of a **modified nodal analysis (MNA)** system.
3. **Linear circuits with sine sources** are solved exactly in the frequency domain, one complex
   linear system per source frequency (superposition).
4. **Circuits with diodes or non-sine sources** are integrated in time with **BDF2** (second-order
   Gear) and Newton–Raphson for the diodes, until two successive periods agree. One window is then
   recorded for the oscilloscope and meters.
5. Instruments read rms, average, peak and fundamental phase from the result. Instrument input
   loads (1 MΩ scope, 10 MΩ meters, 1 MΩ wattmeter voltage coil) are part of the circuit.

The models and their idealisations are listed in [TESTING.md](TESTING.md#models-and-assumptions).

## Testing

```bash
node tests/run-tests.js           # 170 scientific checks; add --verbose for every value
node tests/ui-smoke.js            # optional browser test (needs Playwright + Chromium)
node tests/pwa-check.js           # optional: installable + offline check (needs Playwright + Chromium)
```

[TESTING.md](TESTING.md) lists the reference equations, the test circuits, the actual results,
the bugs found during the review, and the discrepancies students should expect.

## Known limitations

- Components and instruments are idealised: no tolerances, noise, temperature effects, instrument
  bandwidth or non-ideal transformer. Lamps use a constant (hot) resistance.
- Phase and frequency readouts refer to the lowest source frequency on the bench.
- *Fill theory* uses the handout's component values, not values you change on the board.
- The circuit check targets common wiring mistakes; it does not prove a circuit matches the handout.
- Saved work lives in one browser on one device unless you export it.

## Publishing on Firebase Hosting (like Kareerium)

The repository is ready for [Firebase Hosting](https://firebase.google.com/docs/hosting):
`firebase.json` publishes only the web app (10 files: `index.html`, the forwarding page, `404.html`,
the user manual PDF, icons and the preview image), never the README, tests or the `.git` folder.

One-time setup:

1. In the [Firebase console](https://console.firebase.google.com/), choose **Add project** and name
   it `eee106-virtual-bench`. If Firebase gives the project a different ID, put that ID in `.firebaserc`.
2. Install the Firebase CLI (needs Node.js): `npm install -g firebase-tools`, then `firebase login`.

To publish (and after every update), run this in the repository folder:

```bash
firebase deploy --only hosting
```

The lab then appears at `https://<project-id>.web.app`. The official site is
<https://eee106-virtual-bench.web.app>. GitHub Pages updates by itself when `main` changes;
Firebase updates only when you run `firebase deploy --only hosting` again.

## Hosting on GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → Branch: `main`, folder `/ (root)` → Save.
The site appears at `https://<your-username>.github.io/<repo-name>/`.

## Contributing

Contributions are welcome, especially from students and instructors who use the lab.

- **Report problems** as GitHub issues. For a simulation result you think is wrong, attach the
  circuit (*Export circuit*) and the value you expected, with the calculation behind it.
- **Real lab measurements** compared with the simulator would be very valuable; please include
  the instruments used and their settings.
- **Code changes:** keep the app a single static file with no dependencies. Keep the `engine` block
  free of DOM access. Run `node tests/run-tests.js` before submitting; a change to the engine
  should come with a test whose expected value is computed independently (see TESTING.md).
- Do not change the four experiments' circuits or component values without a reference to the
  official lab handouts.

Version history is in [CHANGELOG.md](CHANGELOG.md). To cite this software, use
[CITATION.cff](CITATION.cff) (GitHub shows a "Cite this repository" button).

## Credits

- Developed by Prionta (2506066)

## Note

This is a teaching aid. Mains and 3-phase voltages on a breadboard are simulated only and are never safe in a real lab.
