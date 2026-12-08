#!/usr/bin/env node
// Checks that the lab is an installable web app and works offline (optional; needs Playwright + Chromium).
//
//   node tests/pwa-check.js
//
// Serves the repository over http://127.0.0.1 (a secure context, like the real https site), then:
// asks Chromium whether the page is installable, checks the service worker, reloads with the network
// off, and exercises the Install app button (with a simulated install prompt, since a test browser
// never shows the real dialog).
'use strict';
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { console.log('SKIP: Playwright is not installed.'); process.exit(0); }

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
});

const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, detail });

server.listen(0, '127.0.0.1', async () => {
  const base = `http://127.0.0.1:${server.address().port}/`;
  // a persistent profile: Chromium does not offer installation in incognito-like contexts
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-pwa-'));
  const ctx = await chromium.launchPersistentContext(dir, { viewport: { width: 1440, height: 900 } });
  const page = ctx.pages()[0] || await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(base); await page.waitForTimeout(1500);
    const cdp = await ctx.newCDPSession(page);
    const man = await cdp.send('Page.getAppManifest');
    check('the manifest is found and parses without errors', man.url.endsWith('manifest.webmanifest') && (!man.errors || man.errors.length === 0), JSON.stringify(man.errors));
    await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 10000 }).catch(() => {});
    await page.reload(); await page.waitForTimeout(800);
    check('the service worker is installed and controls the page', await page.evaluate(() => !!navigator.serviceWorker.controller));
    const inst = await cdp.send('Page.getInstallabilityErrors');
    check('Chromium reports the page as installable', inst.installabilityErrors.length === 0, JSON.stringify(inst.installabilityErrors));
    check('the Install app button is shown on the home page and in the sidebar', await page.evaluate(() => [...document.querySelectorAll('[data-install]')].filter((b) => !b.hidden).length === 2));
    // no install prompt available: the button shows the steps
    await page.click('#heroTop [data-install]');
    check('without a browser prompt, the button shows install steps', await page.evaluate(() => !document.querySelector('#modal').hidden && /Install EEE 106 Virtual Bench/.test(document.querySelector('#modal').textContent)));
    await page.click('#mClose');
    // simulated beforeinstallprompt: the button must call prompt()
    await page.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__prompted = true; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); });
    await page.click('#heroTop [data-install]'); await page.waitForTimeout(100);
    check('with a browser prompt, the button opens it', await page.evaluate(() => window.__prompted === true));
    // offline: reload with the network off
    await ctx.setOffline(true);
    await page.reload(); await page.waitForTimeout(1200);
    check('the lab loads and simulates with the network off', await page.evaluate(() => document.title === 'EEE 106 Virtual Bench' && !!(SIM && SIM.res)));
    await ctx.setOffline(false);
    // the old-address forwarding page must not replace the saved lab
    await page.goto(base + 'EEE106-Virtual-Lab.html'); await page.waitForTimeout(800);
    await ctx.setOffline(true); await page.goto(base).catch(() => {}); await page.waitForTimeout(800);
    check('after visiting the old address, the saved offline copy is still the lab', await page.evaluate(() => typeof SIM !== 'undefined'));
    await ctx.setOffline(false);
  } catch (e) { check('test run', false, String(e)); }
  // a downloaded copy opened from disk cannot be installed: no button
  const filePage = await ctx.newPage();
  await filePage.goto('file://' + path.join(ROOT, 'index.html')); await filePage.waitForTimeout(800);
  check('on a local file, the Install app buttons are hidden', await filePage.evaluate(() => [...document.querySelectorAll('[data-install]')].every((b) => b.hidden)));
  check('no uncaught errors', errors.length === 0, errors.join('\n'));
  await ctx.close(); server.close();
  let fail = 0;
  for (const r of results) { if (!r.ok) fail++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${!r.ok && r.detail ? '\n     ' + r.detail : ''}`); }
  console.log(`\n${results.length - fail} of ${results.length} app checks passed.`);
  process.exit(fail ? 1 : 0);
});
