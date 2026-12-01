// Loads the <script id="engine"> block of EEE106-Virtual-Lab.html into an isolated
// Node vm context, so the circuit engine can be tested without a browser.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadEngine() {
  const file = path.join(__dirname, '..', 'EEE106-Virtual-Lab.html');
  const html = fs.readFileSync(file, 'utf8');
  const m = html.match(/<script id="engine">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('engine block not found in EEE106-Virtual-Lab.html');
  const ctx = vm.createContext({ console, Math, Number, JSON, Float64Array, Int32Array, Map, Set });
  vm.runInContext(m[1], ctx, { filename: 'engine' });
  // Top-level let/const live in the context's global lexical scope: reach them with run().
  return { ctx, run: (code) => vm.runInContext(code, ctx) };
}
module.exports = { loadEngine };
