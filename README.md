# EEE 106 Virtual Bench

A browser-based virtual lab for **EEE 106: Electrical Circuits II (Hardware)**, Experiments 1–4.
Build circuits on a breadboard, connect instruments with jumper wires, and take measurements
with a function generator, a 2-channel oscilloscope, a multimeter and wattmeters. A live circuit solver runs underneath.

**Try it:** open `EEE106-Virtual-Lab.html` in any browser. It's a single file with nothing to install.
`index.html` only forwards to it, so the GitHub Pages address opens the lab directly.

## Experiments covered

| Expt | Topic | Ready-made circuits |
|---|---|---|
| 1 | Reactance of L and C; series and parallel RLC; KVL/KCL | Fig 1, 2, 3(a/b/c), 4 |
| 2 | Series resonance (C = 100 nF, L = 9.6 mH, R = 330 Ω) | Fig 2 |
| 3 | Single-phase and 3-phase (two-wattmeter) power; power-factor correction | Fig 1–4 |
| 4 | L–C crossover frequency response; bridge rectifier with LC low-pass filter | Fig 2–4 |

Each experiment has step-by-step instructions and data tables. The tables calculate derived values,
can fill theoretical columns, plot frequency response, and copy as CSV.

## Features

- **Breadboard:** connected strips (a–e, f–j) and power rails; hover a hole to see what it connects to
- **Parts:** resistor, capacitor, inductor (with winding resistance), diode, bridge rectifier, lamp, switch, ammeter, voltmeter, ground, coloured wires
- **Instruments:** function generator (sine/square/triangle), oscilloscope (coupling, Dual/Add/X-Y, trigger, Auto set, cursors, readouts), multimeter, two wattmeters, 230/12 V transformer, 1-phase mains, 3-phase supply
- **Realistic earthing:** the generator COM and scope ground are earthed, as on a real bench
- **Solver:** exact AC steady-state for linear circuits; transient simulation for diode circuits
- Undo, export/import circuits as JSON, light and dark themes, works on phones

## Hosting on GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → Branch: `main`, folder `/ (root)` → Save.
The site appears at `https://<your-username>.github.io/<repo-name>/` (it forwards to `EEE106-Virtual-Lab.html`).

## Note

This is a teaching aid. Mains and 3-phase voltages on a breadboard are simulated only and are never safe in a real lab.
