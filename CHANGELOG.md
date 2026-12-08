# Changelog

All notable changes to the EEE 106 Virtual Bench are recorded here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

## [1.3.0] — unreleased

### Added
- **Install app.** The lab is now an installable web app (PWA): `manifest.webmanifest`, app icons
  (including a maskable icon for Android) and a service worker (`sw.js`). An **Install app** button
  on the home page and in the sidebar opens the browser's install dialog in Chrome and Edge; on
  Safari (iPhone, iPad, Mac) and Firefox it shows the steps instead. It is hidden when the lab
  already runs as an installed app and on a local-file copy.
- **Works offline** once installed or visited: pages are fetched network-first (so updates after a
  deploy appear straight away), with the saved copy used only without a connection.
- `tests/pwa-check.js`: Chromium's installability check, service worker, offline reload, and both
  paths of the Install app button (10 checks).

### Fixed
- On phones, the Undo / Clear board / Lab sheet buttons above the breadboard no longer squeeze
  their labels onto two lines.

## [1.2.5] — 2026-12-08

### Added
- Developer credit, "Developed by Prionta (2506066)": in the bottom-left corner of the sidebar on
  computers, and at the bottom of the page on phones and tablets. Also in the README.

## [1.2.4] — 2026-12-04

### Changed
- **Main address is now the Firebase web app: <https://eee106-virtual-bench.web.app>.** Link
  previews (Open Graph and Twitter tags), the canonical address, the README, `CITATION.cff` and the
  user manual point there. GitHub Pages keeps working as a second address.

## [1.2.3] — 2026-12-04

### Added
- **Firebase Hosting setup**, like Kareerium: `firebase.json`, `.firebaserc` (project
  `eee106-virtual-bench`), a styled `404.html`, and deploy steps in the README. Only the 10 files of
  the web app are published; the ignore list also excludes the contents of hidden folders such as
  `.git` (the common `**/.*` rule alone would upload them). `index.html` and `/` are served with
  `no-cache`, so visitors always get the newest version; images and the PDF are cached for a day.
  The setup was tested with the Firebase hosting emulator.

### Changed
- The **User manual** button links to the PDF on the same site (relative link), so it works on both
  GitHub Pages and Firebase.

## [1.2.2] — 2026-12-04

### Added
- **Link preview image.** Sharing the site link (WhatsApp, Messenger, Facebook, LinkedIn, X) now
  shows a sharp 1200 × 630 card in the Research Trail style (`social-preview.png`), with Open Graph
  and Twitter tags. Previously the apps stretched the 180-pixel home-screen icon, which looked
  blurry. The old address `EEE106-Virtual-Lab.html` carries the same tags.
- Sharp 192 and 512-pixel icons (`icon-192.png`, `icon-512.png`) rendered from the vector logo.

## [1.2.1] — 2026-12-04

### Fixed
- **Selecting parts on the breadboard was unreliable**, especially diagonal ones. The hover
  highlights (the ring round the hole under the mouse and the outlines of connected holes) were
  drawn on top of the parts and caught the click, so the part was not selected and the hand cursor
  did not appear. A test that clicked a diagonal resistor 6 times exactly on its line selected it
  0 times. The highlights now let clicks through.
- Clickable areas were measured in board units and became very thin when the bench was zoomed
  out. They are now a fixed 22 px wide on screen (30 px on touch screens).
- A click that lands just beside a part (within 12 px, or 18 px on touch) now selects the nearest
  part instead of dragging the view. Where a wire crosses a part, the part wins; the wire can still
  be selected anywhere else along it.

- **Wire ends and part legs could be placed where nothing connects**: in the centre groove,
  in the gaps beside the rails, or in empty space off the board. Ends and legs now snap to the
  nearest hole, instrument terminal post or other part's leg, and a click anywhere else is refused
  (with a "not allowed" cursor and a short message). Wire bends may still go anywhere. Dragging a
  leg snaps it the same way, and dragging a whole part stops at the last position where all its
  legs land on allowed points. Finishing a wire with Esc, Enter or right-click drops a loose
  trailing bend. A bridge rectifier needs four free holes in a row.

### Added
- A soft highlight shows which part the mouse is over, with the hand cursor.
- UI tests for selecting diagonal parts (also where a wire crosses them and on a touch screen),
  selecting wires, deselecting, dragging and toggling switches, and for the placement rules above.

## [1.2.0] — 2026-12-03

### Changed
- **New look, matching the companion site Research Trail:** a navy sidebar with the four experiments
  (with pre-lab progress), the user manual, circuit export and import, and Text size and Theme
  controls; a hero card with Load buttons for each figure; Fraunces headings, Atkinson Hyperlegible
  text and Research Trail's colour palette, in light and dark. On phones and tablets the sidebar
  becomes a slide-in menu with experiment pills in a top bar.
- **The lab is now `index.html`.** The site address opens it directly. `EEE106-Virtual-Lab.html`
  only forwards old links and bookmarks, invisibly.
- The bench toolbar, scope controls and instrument headers adapt to the width of their column.
- The lab sheet sits beside the bench on screens 1520 px and wider, and below the instruments
  otherwise (with a **Lab sheet ↓** button), so the breadboard and oscilloscope get more room.
- The user manual, README screenshots and documentation are updated for the new layout.

### Added
- **User manual** for version 1.1: `docs/EEE106-Virtual-Bench-User-Manual.pdf` (27 pages, A4), with
  its editable source in `docs/manual/`. It covers the bench, every instrument, the circuit check,
  the lab sheet (principles, pre-lab check, comparison columns, export) and all four experiments.
- **User manual button** in the lab (and a link in "How the bench works"), so the manual
  can be opened from the lab itself.
- **Browser tab icon** (an oscilloscope screen), as SVG with PNG versions for Safari and phone home screens.

### Fixed
- A page saying "Opening the virtual lab…" flashed on screen before the lab appeared.
- The saved theme and text size are applied before the first paint, so the page does not flicker.
- `CITATION.cff`: author indentation, which made the file invalid YAML.
- The page title is now in the document head.

## [1.1.0] — 2026-12-02

A review focused on scientific reliability. All four experiments and their ready-made circuits
are unchanged in wiring and component values. See [TESTING.md](TESTING.md) for the test results.

### Fixed
- **Transient solver accuracy.** Replaced Backward-Euler integration with second-order BDF2.
  Backward Euler damped resonant circuits by 2.3 % in amplitude and made the filtered rectifier
  output (Expt 4 Fig 4) read 0.75 % low. Transient results now agree with the exact AC solution
  within 1 × 10⁻⁴.
- **Steady state is verified** for transient simulations: the solver integrates whole periods
  until two successive periods agree, instead of a fixed 30 periods. It warns if steady state is
  not reached.
- **Exact averaging windows.** The transient capture uses a whole number of steps per period, so
  rms, average and power readings no longer carry an error of up to about 0.1 %.
- **Diode solver failures are reported** instead of being ignored.
- **Node leakage (gmin) reduced** from 1 GΩ to 1 TΩ, removing an error of up to 3 × 10⁻⁴ in
  megohm-level circuits.
- A **shorted ammeter or wattmeter current coil** no longer makes the circuit unsolvable; it is
  reported with an explanation.
- **Invalid component values** (0 or negative R, L, C, lamp ratings) are refused in the part panel.
- **Saved and imported circuits are validated** and repaired, so a malformed file cannot break the page.
- Expt 1 Fig 2 instructions overstated the effect of the inductor's winding resistance at
  1–4 kHz. The text is corrected.

### Added
- **Circuit check** under the bench. It reports unconnected legs and wire ends, parts shorted
  within a breadboard strip, ammeters in parallel, voltmeters in series, a scope measuring a
  circuit with no earth reference, earth loops between earthed instruments, wires to
  instruments that are off the bench, invalid values, and the cause of short circuits. Affected
  parts are circled on the board. Intentionally floating circuits are not flagged.
- **Comparison with theory** in the lab tables: % deviation and phase-error columns for Expt 4
  Tables 2–3 and the Expt 3 power-factor table. The Expt 1 phase table now shows the handout
  formula **and** the value for the circuit as built, with the sign convention stated.
- **Expt 2 summary:** theoretical f₁, f₂ and bandwidth.
- **Key principles** and a four-question **pre-lab check** with explanations for each experiment.
- **Export all results** of an experiment as CSV (download, or copy where downloads are blocked).
  Export circuit can also download a `.json` file.
- **Pinch-to-zoom** on the bench and larger drag handles on touch screens.
- **Test suite:** `tests/run-tests.js` (170 scientific checks, Node.js only) and
  `tests/ui-smoke.js` (27 browser checks, Playwright).
- Documentation: `TESTING.md`, this changelog, `CITATION.cff`, an expanded `README.md` and
  screenshots in `docs/screenshots/`.

### Changed
- The script is split into an `engine` block (models and maths, no DOM access) and a `ui` block,
  still in the single file `EEE106-Virtual-Lab.html` (renamed to `index.html` in the next version).
- The ammeter and voltmeter mode button reads **RMS** instead of AC, because it measures true RMS
  including any DC component (unlike the multimeter's AC-coupled V~ range).

## [1.0.0] — 2026-12-02

First public version, uploaded to GitHub.

- Breadboard with connected strips and rails, jumper wires, and parts: resistor, capacitor,
  inductor, diode, bridge rectifier, lamp, switch, ammeter, voltmeter and ground.
- Instruments: function generator, two-channel oscilloscope with cursors and readouts,
  multimeter, two wattmeters, 230/12 V transformer, single-phase mains and a three-phase supply.
- AC steady-state (phasor) solver for linear circuits and a transient solver for diode circuits.
- Ready-made circuits, instructions and data tables for EEE 106 Experiments 1–4, with theory
  fill, plots and CSV copy.
- Colour-coded interface, light and dark themes, undo, and circuit export/import.
