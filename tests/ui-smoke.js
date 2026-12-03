#!/usr/bin/env node
// Browser smoke test for the user interface (optional; needs Playwright with Chromium).
//
//   npm install --no-save playwright && npx playwright install chromium   (once)
//   node tests/ui-smoke.js
//
// Opens index.html (the app), clicks through every ready-made circuit in all four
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
  await page.goto('file://' + path.join(__dirname, '..', 'index.html'));
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(800);

  check('page loads with the Expt 2 circuit and a trace on the scope', await page.evaluate(() => !!(SIM.res && SIM.mtr.scope && SIM.mtr.scope[1].conn)));

  // every ready-made circuit, through the real buttons
  for (const tab of ['e1', 'e2', 'e3', 'e4']) {
    await page.click(`[data-gtab="${tab}"]`);
    const ids = await page.$$eval('#guide [data-preset]', (b) => b.map((x) => x.dataset.preset));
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

  // selecting parts on the breadboard with the mouse, including diagonal ones and ones crossed by a wire
  await page.click('[data-gtab="e2"]'); await page.click('#guide [data-preset="e2"]'); await page.waitForTimeout(150);
  await page.evaluate(() => { pushHist(); S.parts.push(mkPart('R', h('b', 30), h('h', 36), { R: 470 })); runSim(); select(null); document.querySelector('.benchcard').scrollIntoView(); });
  await page.waitForTimeout(250);
  const scr = (q) => page.evaluate((q) => { const v = svg.createSVGPoint(); v.x = q.x * P; v.y = q.y * P; const s = v.matrixTransform(svg.getScreenCTM()); return [s.x, s.y]; }, q);
  const diag = await page.evaluate(() => { const r = S.parts[S.parts.length - 1]; return { id: r.id, a: r.a, b: r.b }; });
  const [ax, ay] = await scr(diag.a), [bx, by] = await scr(diag.b);
  const L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / L, ny = (bx - ax) / L;
  let sel = 0, hand = 0, tries = 0;
  for (const f of [0.15, 0.3, 0.42, 0.58, 0.7, 0.85]) for (const off of [-9, -4, 0, 4, 9]) {
    const x = ax + (bx - ax) * f + nx * off, y = ay + (by - ay) * f + ny * off;
    await page.evaluate(() => select(null)); await page.mouse.move(x, y);
    if (await page.evaluate(() => svg.style.cursor === 'pointer')) hand++;
    await page.mouse.down(); await page.mouse.up();
    if (await page.evaluate((id) => SEL === id, diag.id)) sel++; tries++;
  }
  check('a diagonal resistor is selected by clicks up to 9 px from its line (also where a wire crosses it)', sel === tries, `${sel}/${tries}`);
  check('the hand cursor shows over the diagonal resistor', hand === tries, `${hand}/${tries}`);
  // a wire can still be selected away from parts; empty mat deselects; dragging moves the part
  const wireId = await page.evaluate(() => S.parts.find((p) => p.t === 'W' && p.pts[0].x === 63 && p.pts[0].y === 8).id);
  const [wx, wy] = await scr({ x: 52, y: 11 }); await page.mouse.click(wx, wy);
  check('a wire can be selected along its length', await page.evaluate((id) => SEL === id, wireId));
  const [ex, ey] = await scr({ x: 40, y: 27 }); await page.mouse.click(ex, ey);
  check('clicking empty space deselects', await page.evaluate(() => SEL == null));
  // the resistor runs from b30 (40,7) to h36 (46,14); grab its middle and drag two columns right
  const [mx, my] = await scr({ x: 43, y: 10.5 });
  const [tx, ty] = await scr({ x: 45, y: 10.5 });
  await page.mouse.move(mx, my); await page.mouse.down(); await page.mouse.move(tx, ty, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(100);
  check('dragging the diagonal resistor moves it by two columns', await page.evaluate((id) => { const p = S.parts.find((q) => q.id === id); return p.a.x === BX + 31 && p.b.x === BX + 37; }, diag.id));
  await page.click('#bUndo'); await page.waitForTimeout(100);
  // switch: click once to select, again to toggle
  await page.click('[data-gtab="e3"]'); await page.click('#guide [data-preset="e3f1"]'); await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('.benchcard').scrollIntoView()); await page.waitForTimeout(100);
  const sw = await page.evaluate(() => { const s = S.parts.find((p) => p.t === 'SW' && !p.v.on); return { id: s.id, m: { x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 } }; });
  const [sx, sy] = await scr(sw.m);
  await page.mouse.click(sx, sy); await page.waitForTimeout(80); await page.mouse.click(sx, sy); await page.waitForTimeout(150);
  check('a switch toggles with select-then-click', await page.evaluate((id) => S.parts.find((p) => p.id === id).v.on === true, sw.id));

  // touch screen (narrower bench, larger touch targets): the diagonal part is still easy to pick
  {
    const ctx = await browser.newContext({ viewport: { width: 820, height: 1000 }, hasTouch: true, isMobile: true });
    const t = await ctx.newPage();
    t.on('pageerror', (e) => errors.push('pageerror (touch): ' + e.message));
    await t.goto('file://' + path.join(__dirname, '..', 'index.html')); await t.waitForTimeout(700);
    await t.evaluate(() => { loadPreset('e2'); S.parts.push(mkPart('R', h('b', 30), h('h', 36), { R: 470 })); runSim(); select(null); document.querySelector('.benchcard').scrollIntoView(); });
    await t.waitForTimeout(300);
    const d2 = await t.evaluate(() => { const r = S.parts[S.parts.length - 1]; const m = svg.getScreenCTM(); const pt = (q) => { const v = svg.createSVGPoint(); v.x = q.x * P; v.y = q.y * P; const s = v.matrixTransform(m); return [s.x, s.y]; }; return { id: r.id, a: pt(r.a), b: pt(r.b) }; });
    let ok = 0, n = 0;
    for (const f of [0.2, 0.5, 0.8]) for (const off of [-12, 0, 12]) {
      const [x0, y0] = d2.a, [x1, y1] = d2.b, l = Math.hypot(x1 - x0, y1 - y0);
      await t.evaluate(() => select(null)); await t.touchscreen.tap(x0 + (x1 - x0) * f - (y1 - y0) / l * off, y0 + (y1 - y0) * f + (x1 - x0) / l * off); await t.waitForTimeout(40);
      if (await t.evaluate((id) => SEL === id, d2.id)) ok++; n++;
    }
    check('touch: taps up to 12 px from a diagonal part select it', ok === n, `${ok}/${n}`);
    await ctx.close();
  }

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
