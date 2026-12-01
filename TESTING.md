# Testing and scientific validation

This document explains how the EEE 106 Virtual Bench circuit engine was checked, which
equations it was checked against, what the results were, and where the simulation
deliberately differs from real hardware.

> **Scope of the claims.** Everything below is a comparison of the simulator against
> **circuit theory** and against **independent numerical calculations**. It shows that the
> program solves its circuit models correctly. It is **not** an experimental validation:
> no measurements from real laboratory equipment have been compared with the simulator.
> Real components and instruments differ from the models described in
> [Models and assumptions](#models-and-assumptions).

## How to run the tests

```bash
node tests/run-tests.js            # 170 scientific checks, prints a summary
node tests/run-tests.js --verbose  # also prints every value and its error
```

Needs Node.js 16 or later and nothing else. The test runner loads the `<script id="engine">`
block from `EEE106-Virtual-Lab.html` into an isolated Node `vm` context, so it tests exactly
the code the browser runs.

The optional browser test exercises the user interface (every ready-made circuit through its
button, the circuit check, the instruments, the quiz, export and the phone layout) and fails on
any console error:

```bash
npm install --no-save playwright && npx playwright install chromium   # once
node tests/ui-smoke.js
```

## How expected values are obtained

The expected values are computed **inside the test file**, not by the engine:

* **Linear circuits:** closed-form phasor analysis using the test file's own complex-number
  functions. Where an instrument is connected (oscilloscope 1 MΩ, multimeter 10 MΩ,
  wattmeter voltage coil 1 MΩ, internal source resistance), its load is included in the
  expected value. Otherwise a correct simulator would appear to be "wrong" by that loading.
* **Diode rectifier without a filter:** the circuit has no energy-storage elements, so every
  instant is solved on its own by bisection of
  |v<sub>s</sub>| = I(R<sub>s</sub> + R<sub>L</sub>) + 2·nV<sub>T</sub>·ln(1 + I/I<sub>s</sub>).
  This is a different algorithm from the engine's Newton–Raphson MNA solver.
* **Diode rectifier with LC filter:** no closed form exists. It is checked by step-size
  convergence, by requiring that more settling periods do not change the answer, and by
  an energy balance.
* **Resonance search:** f<sub>r</sub>, f<sub>1</sub> and f<sub>2</sub> are located by bisection
  and golden-section search on the simulator's own output, then compared with the formulas.

## Reference equations

| Quantity | Equation |
|---|---|
| Reactance | X<sub>L</sub> = 2πfL, X<sub>C</sub> = 1/(2πfC) |
| Series RLC phase (∠V − ∠I) | ϕ = tan⁻¹((X<sub>L</sub> − X<sub>C</sub>)/R) |
| Parallel RLC phase (∠V − ∠I) | ϕ = tan⁻¹((1/X<sub>L</sub> − 1/X<sub>C</sub>)/(1/R)) |
| Series resonance | f<sub>r</sub> = 1/(2π√(LC)) |
| Quality factor (series) | Q = (1/R)·√(L/C) = f<sub>r</sub>/BW |
| Half-power frequencies | f<sub>1,2</sub> = f<sub>r</sub>·(√(1 + 1/(4Q²)) ∓ 1/(2Q)), so f<sub>2</sub> − f<sub>1</sub> = R/(2πL) and f<sub>r</sub> = √(f<sub>1</sub>f<sub>2</sub>) |
| Power | P = V<sub>rms</sub>I<sub>rms</sub>cos ϕ, S = V<sub>rms</sub>I<sub>rms</sub>, pf = P/S |
| Three-phase apparent power | S = √3·V<sub>L</sub>I<sub>L</sub> |
| Two-wattmeter method (Blondel) | P = P<sub>1</sub> + P<sub>2</sub> for any 3-wire load; balanced: tan ϕ = √3(P<sub>2</sub> − P<sub>1</sub>)/(P<sub>2</sub> + P<sub>1</sub>) |
| PF correction of an R–L branch | C = L/(R² + (ωL)²) |
| First-order crossover | V<sub>1</sub>/E = R/(R + 1/(jωC)), V<sub>2</sub>/E = R/(R + jωL), f<sub>c</sub> = 1/(2πRC) = R/(2πL) |
| Diode (Shockley) | I = I<sub>s</sub>(e<sup>V/(nV<sub>T</sub>)</sup> − 1), I<sub>s</sub> = 5 nA, n = 1.8, V<sub>T</sub> = 25.85 mV |
| Rectifier ripple | f<sub>ripple</sub> = 2 × 50 Hz = 100 Hz |
| LC filter corner | f<sub>0</sub> = 1/(2π√(LC)) |

## Results

All results below are from one run on 1 December 2026: Node.js v22.23.5 for
`tests/run-tests.js`, and Playwright 1.63.0 with Chromium 158.0.8127.36 for
`tests/ui-smoke.js`. **Result: 170 of 170 scientific checks and 27 of 27 UI checks passed.**
The tables quote representative values; `--verbose` prints all of them.

### T1 AC steady-state solver vs closed-form theory (40 checks)

The worst relative error in any amplitude was about 1 × 10⁻⁹, and the worst phase error
about 2 × 10⁻⁸ degrees. Tolerances were 10⁻⁶ relative and 10⁻⁴ degrees.

| Test circuit | Simulated | Theory |
|---|---|---|
| Expt 1 Fig 1, \|V<sub>C</sub>\| at 1 kHz (1 Ω + 47 µF, 5 Vpp) | 2.397636 V | 2.397636 V |
| Expt 1 Fig 3c, phase of I relative to V<sub>in</sub> | −82.95669° | −82.95669° |
| Expt 2, \|V<sub>R</sub>\| at 1 kHz | 0.4212190 V | 0.4212190 V |
| Expt 2, \|V<sub>R</sub>\| at 300 kHz | 0.03646561 V | 0.03646561 V |
| Expt 3 Fig 3, ∠I − ∠V<sub>in</sub> (20 Ω + 20 mH + 1 Ω, 50 Hz) | −16.65715° | −16.65715° |
| Expt 3 Fig 4, with C1 = 47 µF | +0.5642377° | +0.5642377° |
| Expt 4, \|V<sub>1</sub>\| at 6121.3 Hz (2 Vpp in) | 0.7070689 V peak | 0.7070689 V peak |
| Expt 4, \|V<sub>2</sub>\| at 30 kHz | 0.1999062 V peak | 0.1999062 V peak |

### T2 Kirchhoff's current law at every node (12 checks)

For every linear ready-made circuit, the currents into every node were summed from the
element equations (G·V, jωC·V, branch currents). The largest residual was 1.4 × 10⁻¹² A
(Expt 3, mains-level currents near 0.6 A). In the other circuits it was ≤ 7 × 10⁻¹⁶ A.

### T3 KVL and KCL from measured quantities (3 checks)

* **Expt 1 series, phasor KVL:** |V<sub>R</sub> + V<sub>L</sub> + V<sub>C</sub> − V<sub>s</sub>| = 1.7 × 10⁻²² V.
  The arithmetic sum of the magnitudes is 3.97 V against |V<sub>s</sub>| = 2.5 V. This
  illustrates why magnitudes must not be added.
* **Expt 1 parallel, KCL:** the branch currents from the three 1 Ω sense resistors add up to
  the measured source current within 2.3 µA. That difference is the current drawn by the
  oscilloscope's 1 MΩ input on the source rail (2.5 V / 1 MΩ ≈ 2.5 µA), not a solver error.

### T4 Series resonance, Expt 2 (12 checks)

With the oscilloscope connected across R, the effective series resistance is
330 Ω ∥ 1 MΩ = 329.89 Ω. The expected values use this.

| Quantity | Found from the simulator | Theory |
|---|---|---|
| f<sub>r</sub> (phase = 0) | 5136.704 Hz | 5136.704 Hz |
| f<sub>r</sub> (V<sub>R</sub> maximum) | 5136.704 Hz | 5136.704 Hz |
| f<sub>1</sub> | 3084.672 Hz | 3084.672 Hz |
| f<sub>2</sub> | 8553.818 Hz | 8553.818 Hz |
| BW = f<sub>2</sub> − f<sub>1</sub> | 5469.146 Hz | R/(2πL) = 5469.146 Hz |
| Q | 0.9392149 | 0.9392149 |
| \|V<sub>R</sub>\| at f<sub>r</sub> | 2.000000 V | 2 V |

The lab-sheet "Fill theory" values use the handout's R = 330 Ω and were checked separately:
f<sub>r</sub> = 5.137 kHz, Q = 0.939, f<sub>1</sub> = 3.084 kHz, f<sub>2</sub> = 8.555 kHz, BW = 5.471 kHz.

### T5 Single-phase and three-phase power, Expt 3 (13 checks)

| Test | Simulated | Expected |
|---|---|---|
| Fig 1, one 100 W lamp: wattmeter | 100.0393 W | 100.0393 W ¹ |
| Fig 1, three lamps: wattmeter | 299.8881 W | 299.8881 W ¹ |
| Fig 1, pf = P/(V·I) | 1.000000 | 1 |
| Fig 2 balanced: P<sub>1</sub>, P<sub>2</sub> | 150.1303 W each | equal |
| Fig 2 balanced: P<sub>1</sub> + P<sub>2</sub> | 300.2606 W | Σ lamps + coil loss = 300.2606 W |
| Balanced R–L star (100 Ω + 0.2 H), 3-wire: P<sub>1</sub> + P<sub>2</sub> | 1137.312 W | 1137.312 W |
| Same: ϕ from the tan formula | 0.56086 rad | tan⁻¹(ωL/R) = 0.56098 rad ² |
| Unbalanced (300/100/100 W), 3-wire: P<sub>1</sub> + P<sub>2</sub> | 420.197 W | 420.197 W |
| Unbalanced, 4-wire (neutral connected): P<sub>1</sub> + P<sub>2</sub> | 600.06 W | Σ lamps = 499.79 W ³ |
| Unbalanced, 4-wire: neutral current | 0.8692 A | 0.8696 A ² |

¹ Includes the wattmeter's 1 MΩ voltage coil and the 10 MΩ voltmeter, both connected after the current coil, and the 0.05 Ω supply resistance.
² The small difference is the 0.05 Ω internal supply resistance, which the simple formula ignores.
³ **Expected disagreement.** By Blondel's theorem a 4-wire system with an unbalanced load needs three wattmeters. The simulator reproduces this physics, which is the point of report question 3.

### T6 Transient solver vs exact steady state (15 checks)

The same linear circuits were solved both by the transient (time-step) solver and by the
phasor solver. Differences in fundamental amplitude and in rms were at most 1.0 × 10⁻⁴
relative (Expt 4 at 6121 Hz: 0.7071378 V against 0.7070689 V), with a tolerance of 2 × 10⁻⁴.
Every run reported steady state.

### T7 Bridge rectifier and LC filter, Expt 4 (13 checks)

| Test | Simulated | Expected |
|---|---|---|
| Unfiltered: max \|engine − independent solution\| over the whole waveform | 5.0 × 10⁻⁷ V | 0 |
| Unfiltered: average output | 9.261299 V | 9.261299 V |
| Unfiltered: peak | 15.29 V | 12√2 − 2V<sub>d</sub>(I<sub>pk</sub>) = 15.29 V |
| Unfiltered: ripple frequency | 100 Hz | 100 Hz |
| Filtered: mean, default step / ½ step / ¼ step | 14.4245 / 14.42482 / 14.42485 V | converges |
| Filtered: mean after 5 vs 80 settling periods | 14.4245 V / 14.4245 V | equal |
| Filtered: source power vs load power | 2.396 W vs 2.102 W | source > load (diode + winding losses) |
| Filtered ripple vs unfiltered | 4.70 Vpp vs 15.29 Vpp | smaller |

![Filtered rectifier output on the oscilloscope (Expt 4 Fig 4)](docs/screenshots/rectifier-filtered.png)

### T8 Instrument models, loading and grounding (8 checks)

* A 1 MΩ / 1 MΩ divider measured by the 10 MΩ multimeter (with the scope also on the node)
  reads 0.5702472 V against the loaded-divider theory of 0.5702474 V. This shows that
  instrument loading is modelled consistently.
* On a rectified wave the multimeter satisfies AC² + DC² = RMS² (10.54831 V).
* **Grounding, Expt 1 Fig 4:** with a floating generator the source-sense resistor shows
  0.515 V. With an earthed generator the earth connection shorts it (0 V) and the circuit
  check reports an earth loop. This is the behaviour of a real bench, where generator COM
  and scope ground share the mains earth.
* **Expt 1 measured phase vs lab-sheet theory:** see *Discrepancy 1* below.

### T9 Circuit diagnostics (28 checks)

* All 14 ready-made circuits produce **no** diagnostics.
* Ten deliberately faulty circuits each produce the expected message: invalid value,
  unconnected leg, dangling wire, part shorted in one strip, ammeter in parallel, voltmeter
  in series, scope on a circuit with no earth reference, earth loop, wire to an instrument
  that is off the bench, and ammeter shorted in one strip.
* Two short-circuits that make the equations unsolvable are named correctly: the generator
  shorted by a wire, and an ammeter straight across the generator.
* Two intentionally floating circuits produce **no** false alarm: a transformer-fed rectifier
  measured only with the floating multimeter, and the same circuit with no instruments.

### T10 Lab-sheet calculations and pre-lab answers (21 checks)

The automatic table columns (C(exp), L(exp), pf, S = √3VI, two-wattmeter pf) and the
Experiment 4 theory functions agree with independent calculations. Every numeric pre-lab quiz
answer was checked: X<sub>C</sub> = 3.39 Ω, f<sub>r</sub> = 5.14 kHz, Q = 0.94, BW = 5.47 kHz,
pf = 0.958, f<sub>c</sub> = 6.12 kHz, and a rectifier peak of ≈15.4 V against the simulated 15.29 V.

### T11 Saving and importing circuits (5 checks)

Export followed by import reproduces the circuit exactly. Files that are not circuits are
rejected, and unknown parts or bad values are dropped or repaired.

### UI smoke test (27 checks)

All 14 ready-made circuits load through their buttons, solve, and show a clean circuit check.
Fill theory and Plot work, a fault appears in the circuit check, clicking it selects the part,
and Undo removes it. Scope cursors, generator frequency entry, refusal of R = 0, the quiz, both
export dialogs and the 390 px phone layout (no horizontal scrolling) all work. No console
errors or uncaught exceptions occurred.

## Bugs found and fixed during this review

| # | Problem | Effect before the fix | Fix |
|---|---|---|---|
| 1 | Transient solver used Backward Euler | Numerical damping: −2.3 % amplitude at resonance in Expt 2 (square/triangle waves); the filtered rectifier mean was 14.32 V instead of the converged 14.42 V (−0.75 %) | Second-order BDF2 integration (error now ≤ 1 × 10⁻⁴) |
| 2 | Transient capture step did not divide the period exactly | Up to about 0.1 % error in rms, average and power readings | Whole number of steps per period |
| 3 | Fixed 30-period settling with no check | No guarantee of steady state for slow circuits | Integrates until two successive periods agree; warns if it cannot |
| 4 | Diode Newton iterations could fail silently | Possible wrong waveform with no warning | Non-convergence is counted and reported |
| 5 | Node-to-earth leak (gmin) of 1 GΩ | Up to 3 × 10⁻⁴ error in megohm-level circuits | Reduced to 1 TΩ; floating circuits still solve (T7, T9) |
| 6 | A shorted ammeter or wattmeter current coil made the equations singular | Generic "short circuit" error | The meter is skipped and a specific diagnostic explains the wiring |
| 7 | Imported or saved circuits were not validated | A malformed file could break the page | `normalizeState()` validates and repairs |
| 8 | Zero or negative R, L, C and lamp ratings were accepted | Division by zero clamped silently | Refused in the part panel; reported by the circuit check |
| 9 | Expt 1 phase table compared against the ideal handout formula only, with an unstated sign convention | Unexplained 3 % (series) and 22° (parallel) gaps for students | Shows both "handout formula" and "as built", with the convention stated |
| 10 | Ammeter/voltmeter "AC" mode actually reads true RMS including DC | Inconsistent with the multimeter's AC-coupled V~ | Relabelled "RMS"; documented below |
| 11 | Lab text said the 0.6 Ω winding resistance makes L(exp) drift at 1–4 kHz | The effect there is under 0.1 % | Text corrected (≈6.5 % only at 100 Hz) |

## Discrepancies students will meet (expected, explained)

1. **Expt 1 parallel circuit, phase of I<sub>in</sub>.** The handout's ideal formula gives
   ϕ = −89.76°. The circuit as built, with a 1 Ω sense resistor in every branch, gives
   ϕ = −67.56°. The simulator measures 67.557° for ∠I − ∠V<sub>in</sub>, i.e. ϕ = −67.56°.
   The cause is the 1 Ω resistor in series with C, whose reactance is only 3.39 Ω at 1 kHz.
   This is a property of the measurement method, not of the simulator. The lab sheet now shows both values.
2. **Expt 1 series circuit.** The handout formula with R = 1 Ω gives 85.58°. Including the
   inductor's 0.6 Ω winding resistance gives 82.96°, which is what the simulator measures.
3. **Expt 3 two-wattmeter with neutral.** With an unbalanced load and the neutral connected,
   P<sub>1</sub> + P<sub>2</sub> is not the total power (600 W against 500 W in T5). Opening
   the neutral switch restores agreement.
4. **Expt 4 LC filter.** With L = 2.6 mH and C = 220 µF the filter corner is
   f<sub>0</sub> ≈ 210 Hz, *above* the 100 Hz ripple. The ripple reduction (15.3 → 4.7 Vpp)
   comes mainly from the capacitor holding charge between diode conduction intervals. Because
   the preset inductor has no winding resistance, the lightly damped LC circuit also lets the
   output peak (16.9 V) exceed the unfiltered peak (15.3 V). A real inductor's resistance would
   reduce this overshoot.
5. **Instrument loading.** Readings include the loading of the 1 MΩ scope inputs, the 10 MΩ
   multimeter and voltmeter, and the 1 MΩ wattmeter voltage coils. The wattmeters are
   connected with the voltage coil after the current coil, so they also measure the coil's own
   power (about 0.05 W at 230 V). These are real effects, though real instruments have
   different values.

## Models and assumptions

| Item | Model in the simulator | Real-world differences not modelled |
|---|---|---|
| Resistor | Ideal, constant | Tolerance (±1–5 %), temperature drift, parasitic L/C |
| Capacitor | Ideal C | ESR, leakage, tolerance (electrolytics often ±20 %), voltage rating |
| Inductor | L in series with a user-set winding resistance r | Core loss, saturation, self-capacitance, frequency-dependent resistance |
| Diode | Shockley equation, I<sub>s</sub> = 5 nA, n = 1.8 (≈0.8 V at 150 mA) | Series resistance, junction capacitance, reverse recovery, breakdown, temperature |
| Lamp | Constant resistance V²/P at rated (hot) conditions | A real filament's resistance rises strongly with temperature; cold resistance is ~10× lower |
| Switch, wires, breadboard | Ideal (zero resistance) | Contact resistance, wire inductance, strip capacitance |
| Function generator | Ideal source, 0 Ω or 50 Ω output, COM earthed or floating | Amplitude flatness, distortion, current limit |
| Transformer | Ideal 50 Hz source with 0.5 Ω series resistance, floating | Leakage inductance, magnetising current, regulation, core saturation |
| Mains / 3-phase supply | Ideal 50 Hz sources with 0.05 Ω each, N earthed, sequence ABC | Supply impedance, harmonics, frequency and voltage variation |
| Oscilloscope | 1 MΩ inputs to an earthed ground, infinite bandwidth, no noise | Input capacitance (~15–20 pF), bandwidth limit, probe attenuation, vertical accuracy (±2–3 %) |
| Multimeter | 10 MΩ, true-RMS, floating, no bandwidth limit | Many meters are average-responding and bandwidth-limited; accuracy specs |
| Ammeter / voltmeter parts | 0 Ω / 10 MΩ, true RMS (AC + DC) or average | Burden voltage, moving-iron/moving-coil response |
| Wattmeter | 0 Ω current coil, 1 MΩ voltage coil, reads the average of v·i | Coil inductance, class accuracy |
| Every node | 1 TΩ conductance to earth (numerical gmin) | Not physical; effect below 10⁻⁶ relative in these circuits |

## Known limitations of the software

* **One frequency per measurement.** Phase and frequency readouts use the lowest source frequency.
  With two sources of different frequency on the bench at once (e.g. generator plus transformer),
  phase readings refer to the lower one.
* **Transient steps.** The settling stage uses up to 4000 steps per period of the lowest source
  frequency and at most 80 000 steps, so very stiff circuits (time constants far longer than the
  period) may report that steady state was not reached.
* **Theory columns use the handout values.** "Fill theory" uses the component values in the
  handouts and does not follow changes you make on the board.
* **Diagnostics are heuristic.** The checks target common student wiring mistakes. They do not
  prove a circuit is what the handout intends.
* **Not modelled:** component tolerances, noise, temperature effects, frequency limits of
  instruments, and non-ideal transformers. See the table above.
