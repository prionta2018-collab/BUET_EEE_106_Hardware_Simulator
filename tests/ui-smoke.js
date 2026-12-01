#!/usr/bin/env node
// Browser smoke test for the user interface (optional; needs Playwright with Chromium).
//
//   npm install --no-save playwright && npx playwright install chromium   (once)
//   node tests/ui-smoke.js
//
// Opens EEE106-Virtual-Lab.html, clicks through every ready-made circuit in all four
// experiments, and exercises the main controls. Fails on any console error or uncaught exception.
'use strict';
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP: Playwright is not installed (see the header of this file).'); process.exit(0); }

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g(oogleapis|static)/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto('file://' + path.join(__dirname, '..', 'EEE106-Virtual-Lab.html'));
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(800);

  check('page loads with the Expt 2 circuit and a trace on the scope', await page.evaluate(() => !!(SIM.res && SIM.mtr.scope && SIM.mtr.scope[1].conn)));

  // every ready-made circuit, through the real buttons
  for (const tab of ['e1', 'e2', 'e3', 'e4']) {
    await page.click(`[data-gtab="${tab}"]`);
    const ids = await page.$$eval('[data-preset]', (b) => b.map((x) => x.dataset.preset));
    for (const id of ids) {
      await page.click(`[data-preset="${id}"]`);
      await page.waitForTimeout(150);
      const st = await page.evaluate(() => ({ err: SIM.err, diag: (SIM.diag || []).length, ok: document.querySelector('#diag .dg.ok') !== null }));
      check(`${tab}/${id}: loads, solves, circuit check is clean`, !st.err && st.diag === 0 && st.ok, JSON.stringify(st));
    }
    // fill theory / plot where offered
    // these buttons re-render the sheet, so click them by selector, one at a time
    for (const id of await page.$$eval('[data-th]', (b) => b.map((x) => x.dataset.th))) await page.click(`[data-th="${id}"]`);
    for (const id of await page.$$eval('[data-plot]', (b) => b.map((x) => x.dataset.plot))) await page.click(`[data-plot="${id}"]`);
  }
  check('plots render after Fill theory', await page.evaluate(() => document.querySelectorAll('.plot svg').length > 0));

  // diagnostics show up in the UI and highlight the part
  await page.click('[data-gtab="e2"]'); await page.click('[data-preset="e2"]'); await page.waitForTimeout(150);
  await page.evaluate(() => { pushHist(); S.parts.push(mkPart('R', h('b', 40), h('b', 44), { R: 100 })); runSim(); });
  check('circuit check lists an unconnected leg', await page.evaluate(() => /not connected/.test(document.querySelector('#diag').textContent)));
  await page.click('#diag [data-dg="0"]');
  check('clicking a finding selects the part', await page.evaluate(() => SEL != null && S.parts.find((p) => p.id === SEL).t === 'R'));
  await page.click('#bUndo'); await page.waitForTimeout(100);
  check('undo removes it again', await page.evaluate(() => (SIM.diag || []).length === 0));

  // instruments
  await page.click('#bAuto'); await page.click('[data-step="tdiv"][data-d="1"]'); await page.click('[data-seg="cur"][data-v="time"]');
  check('scope cursors readout appears', await page.evaluate(() => /Δt/.test(document.querySelector('#meas').textContent)));
  await page.fill('#gF', '5'); await page.click('#pGen [data-seg="funit"][data-v="kHz"]'); await page.waitForTimeout(150);
  check('generator frequency entry (5 kHz) reaches the circuit', await page.evaluate(() => Math.abs(S.gen.f - 5000) < 1e-6));

  // property validation
  await page.evaluate(() => select(S.parts.find((p) => p.t === 'R').id));
  await page.fill('#pp_R', '0'); await page.press('#pp_R', 'Enter'); await page.waitForTimeout(100);
  check('a resistance of 0 is refused', await page.evaluate(() => S.parts.find((p) => p.t === 'R').v.R === 330));

  // quiz
  await page.click('[data-gtab="e1"]');
  await page.evaluate(() => { document.querySelector('#guide .quiz').open = true; });
  await page.click('[data-qz="e1:0:0"]');
  check('quiz marks the correct answer', await page.evaluate(() => /Correct/.test(document.querySelector('#guide .quiz').textContent)));

  // export dialogs
  await page.click('[data-exportall="e1"]');
  check('Export all results opens with CSV text', await page.evaluate(() => /Table 1/.test(document.querySelector('#mTxt').value)));
  await page.click('#mClose');
  await page.click('#bExport');
  const json = await page.evaluate(() => document.querySelector('#mTxt').value);
  check('Export circuit produces JSON that normalizeState accepts', await page.evaluate((j) => { try { normalizeState(JSON.parse(j)); return true; } catch (e) { return false; } }, json));
  await page.click('#mClose');

  // phone width: no horizontal page scroll
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
  check('no horizontal scrolling at 390 px width', await page.evaluate(() => document.documentElement.scrollWidth <= 391));

  check('no console errors or uncaught exceptions', errors.length === 0, errors.join('\n'));
  await browser.close();

  let fail = 0;
  for (const r of results) { if (!r.ok) fail++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${!r.ok && r.detail ? '\n     ' + r.detail : ''}`); }
  console.log(`\n${results.length - fail} of ${results.length} UI checks passed.`);
  process.exit(fail ? 1 : 0);
})();
