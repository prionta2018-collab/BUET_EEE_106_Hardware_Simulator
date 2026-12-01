#!/usr/bin/env node
// Scientific validation suite for the EEE 106 Virtual Bench circuit engine.
//
//   node tests/run-tests.js            run everything, print a summary
//   node tests/run-tests.js --verbose  also print every individual check
//
// Expected values are computed HERE, independently of the engine: closed-form circuit
// theory with this file's own complex arithmetic, and (for the rectifier) a separate
// per-instant diode solver. Nothing in this file calls the engine's theory helpers to
// produce an expected value. No dependencies beyond Node.js (>= 16).
'use strict';
const { loadEngine } = require('./load-engine.js');
const E = loadEngine();
const run = (c) => E.run(c);
const VERBOSE = process.argv.includes('--verbose');

// ---------------------------------------------------------------- tiny test framework
const results = []; let group = '';
function section(name) { group = name; }
function check(name, ok, detail = '') { results.push({ group, name, ok: !!ok, detail }); }
function near(name, sim, th, relTol, absTol = 0, unit = '') {
  const err = Math.abs(sim - th), lim = Math.max(absTol, relTol * Math.abs(th));
  check(name, Number.isFinite(sim) && err <= lim,
    `sim ${fmt(sim)}${unit}, expected ${fmt(th)}${unit}, |error| ${err.toExponential(2)} (limit ${lim.toExponential(1)})`);
}
const fmt = (v) => (Number.isFinite(v) ? (+v.toPrecision(7)).toString() : String(v));

// ---------------------------------------------------------------- independent complex maths
const C = (re, im = 0) => ({ re, im });
const add = (a, b) => C(a.re + b.re, a.im + b.im);
const mul = (a, b) => C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const div = (a, b) => { const d = b.re * b.re + b.im * b.im; return C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d); };
const par = (a, b) => div(mul(a, b), add(a, b));
const mag = (a) => Math.hypot(a.re, a.im);
const ang = (a) => (Math.atan2(a.im, a.re) * 180) / Math.PI;
const wrap = (d) => ((d + 540) % 360) - 180;
const ZR = (r) => C(r), ZC = (c, w) => C(0, -1 / (w * c)), ZL = (l, w, r = 0) => C(r, w * l);
const SCOPE = ZR(1e6), DMM = ZR(1e7);
// The engine's sine source sin(ωt) has phasor amplitude∠−90° (cosine reference).
const VS = (amp) => C(0, -amp);

// ---------------------------------------------------------------- engine helpers
function preset(id, extra = '') { run(`PRESETS.${id}(); { ${extra} }`); return run('simulate()'); }
function chPhasor(o, i) { // fundamental phasor of scope channel i (at the lowest source frequency)
  const w = 2 * Math.PI * o.res.fund;
  run(`globalThis.__s = simulate().mtr.scope[${i}].sig`);
  const [re, im] = run(`sfund(__s, ${w})`); return C(re, im);
}
const chPhase = (o) => wrap(ang(chPhasor(o, 1)) - ang(chPhasor(o, 0)));

// =============================================================== T1  AC steady state vs closed form
section('T1 AC steady-state solver vs closed-form theory');
for (const f of [500, 1000, 1500, 2000]) { // Expt 1 Fig 1: R1 = 1 Ω, C1 = 47 µF, CH2 across C
  const o = preset('e1f1', `S.gen.f=${f}`), w = 2 * Math.PI * f;
  const Zc = par(ZC(47e-6, w), SCOPE), Vc = mul(VS(2.5), div(Zc, add(ZR(1), Zc)));
  near(`E1 Fig1 |VC| at ${f} Hz`, mag(chPhasor(o, 1)), mag(Vc), 1e-6);
}
for (const f of [1000, 4000]) { // Expt 1 Fig 2: inductor 2.6 mH with 0.6 Ω winding
  const o = preset('e1f2', `S.gen.f=${f}`), w = 2 * Math.PI * f;
  const Zl = par(ZL(2.6e-3, w, 0.6), SCOPE), V = mul(VS(2.5), div(Zl, add(ZR(1), Zl)));
  near(`E1 Fig2 |VL| at ${f} Hz`, mag(chPhasor(o, 1)), mag(V), 1e-6);
  near(`E1 Fig2 phase(VL)−phase(Vs) at ${f} Hz`, chPhase(o), wrap(ang(V) - ang(VS(2.5))), 0, 1e-4, '°');
}
{ // Expt 1 Fig 3 a/b/c at 1 kHz
  const w = 2 * Math.PI * 1000, R = ZR(1), L = ZL(2.6e-3, w, 0.6), Cc = ZC(47e-6, w);
  const cases = { e1f3a: Cc, e1f3b: L, e1f3c: R }; // element at the grounded end, seen by CH2
  for (const [id, Zend] of Object.entries(cases)) {
    const o = preset(id); const Zm = par(Zend, SCOPE);
    const Ztot = add(add(R, L), Cc); const Z = add(Ztot, add(Zm, C(-Zend.re, -Zend.im)));
    const V = mul(VS(2.5), div(Zm, Z));
    near(`E1 ${id} |CH2|`, mag(chPhasor(o, 1)), mag(V), 1e-6);
    near(`E1 ${id} phase CH2−CH1`, chPhase(o), wrap(ang(V) - ang(VS(2.5))), 0, 1e-4, '°');
  }
}
for (const f of [1000, 3084, 5136.7, 8555, 20000, 300000]) { // Expt 2
  const o = preset('e2', `S.gen.f=${f}`), w = 2 * Math.PI * f, Rp = par(ZR(330), SCOPE);
  const V = mul(VS(2), div(Rp, add(add(ZC(100e-9, w), ZL(9.6e-3, w)), Rp)));
  near(`E2 |VR| at ${f} Hz`, mag(chPhasor(o, 1)), mag(V), 1e-6);
  near(`E2 phase(VR)−phase(Vs) at ${f} Hz`, chPhase(o), wrap(ang(V) - 0 + 90), 0, 1e-4, '°');
}
{ // Expt 3 Fig 3 / Fig 4 at 50 Hz: phase of the current (CH2 across 1 Ω) relative to Vin
  const w = 2 * Math.PI * 50;
  const o3 = preset('e3f3'), Z3 = add(add(ZR(20), ZL(20e-3, w)), par(ZR(1), SCOPE));
  near('E3 Fig3 ∠I−∠Vin', chPhase(o3), -ang(Z3), 0, 1e-4, '°');
  const o4 = preset('e3f4'), Z4 = add(par(add(ZR(20), ZL(20e-3, w)), ZC(47e-6, w)), par(ZR(1), SCOPE));
  near('E3 Fig4 ∠I−∠Vin', chPhase(o4), -ang(Z4), 0, 1e-4, '°');
}
for (const f of [100, 1000, 6121.3, 30000]) { // Expt 4 crossover, CH2 on V1 (C then R1)
  const o = preset('e4f2', `S.gen.f=${f}`), w = 2 * Math.PI * f, Rp = par(ZR(100), SCOPE);
  const V1 = mul(VS(1), div(Rp, add(ZC(260e-9, w), Rp)));
  near(`E4 |V1| at ${f} Hz`, mag(chPhasor(o, 1)), mag(V1), 1e-6);
  near(`E4 ∠V1 at ${f} Hz`, chPhase(o), wrap(ang(V1) + 90), 0, 1e-4, '°');
  // V2: move the CH2 probe to column 30 (top half), across R2 after L
  const o2 = preset('e4f2', `S.gen.f=${f}; const w=S.parts.find(p=>p.t==='W'&&p.pts[0].x===63&&p.pts[0].y===8); w.pts[w.pts.length-2]={x:40,y:11}; w.pts[w.pts.length-1]={x:40,y:10}; w.pts[w.pts.length-3]={x:61,y:11};`);
  const V2 = mul(VS(1), div(Rp, add(ZL(2.6e-3, w), Rp)));
  near(`E4 |V2| at ${f} Hz`, mag(chPhasor(o2, 1)), mag(V2), 1e-6);
}

// =============================================================== T2  KCL residual at every node
section('T2 Kirchhoff’s current law at every node (all linear presets)');
for (const id of run('Object.keys(PRESETS)')) {
  run(`PRESETS.${id}()`); const o = run('simulate()');
  if (o.res.mode !== 'p') continue;
  const r = run(`(()=>{ const net=buildNet(), res=solveP(net); let worst=0, scale=0;
    for(const c of res.comps){ const n=net.N-1; const Ir=new Float64Array(n+1), Ii=new Float64Array(n+1);
      const V=i=>i?[c.re[i-1],c.im[i-1]]:[0,0];
      const flow=(a,b,ir,ii)=>{ Ir[a]+=ir; Ii[a]+=ii; Ir[b]-=ir; Ii[b]-=ii; scale=Math.max(scale,Math.hypot(ir,ii)); };
      for(let i=1;i<net.N;i++){ const [vr,vi]=V(i); Ir[i]+=GMIN*vr; Ii[i]+=GMIN*vi; }
      for(const e of net.els){ const [ar,ai]=V(e.a),[br,bi]=V(e.b), dr=ar-br, di=ai-bi;
        if(e.k==='R') flow(e.a,e.b,e.g*dr,e.g*di);
        else if(e.k==='C') flow(e.a,e.b,-c.w*e.C*di,c.w*e.C*dr);
        else { const k=net.N-1+e.br; flow(e.a,e.b,c.re[k],c.im[k]); } }
      for(let i=1;i<net.N;i++) worst=Math.max(worst,Math.hypot(Ir[i],Ii[i])); }
    return [worst,scale]; })()`);
  check(`${id}: largest net current into any node`, r[0] <= 1e-9 * Math.max(1, r[1]),
    `max residual ${r[0].toExponential(2)} A, largest branch current ${r[1].toExponential(2)} A`);
}

// =============================================================== T3  KVL and KCL with "measured" quantities
section('T3 KVL (series) and KCL (parallel) from measured quantities');
{ // Expt 1 series, 1 kHz: element voltages from node phasors; VR + VL + VC must equal the applied voltage
  run('PRESETS.e1f3a()');
  const v = run(`(()=>{ const net=buildNet(), res=solveP(net), c=res.comps[0];
    const V=i=>i?[c.re[i-1],c.im[i-1]]:[0,0]; const out={};
    for(const p of S.parts.filter(p=>['R','L','C'].includes(p.t))){ const k=net.PK[p.id]; const a=V(net.nd(k[0])),b=V(net.nd(k[1])); out[p.t]=[a[0]-b[0],a[1]-b[1]]; }
    const s=V(net.nd(net.T['scope.CH1'])); out.S=s; return out; })()`);
  const sum = add(add(C(...v.R), C(...v.L)), C(...v.C)), Vs = C(...v.S);
  near('E1 series: |VR+VL+VC − Vs| (phasor KVL)', mag(add(sum, C(-Vs.re, -Vs.im))), 0, 0, 1e-9, ' V');
  const arith = mag(C(...v.R)) + mag(C(...v.L)) + mag(C(...v.C));
  check('E1 series: arithmetic sum of |V| exceeds |Vs| (so magnitudes must not be added)', arith > mag(Vs) * 1.05,
    `|VR|+|VL|+|VC| = ${fmt(arith)} V, |Vs| = ${fmt(mag(Vs))} V`);
}
{ // Expt 1 parallel: branch currents from their 1 Ω sense resistors must add up to the source current
  run('PRESETS.e1f4()');
  const v = run(`(()=>{ const net=buildNet(), res=solveP(net), c=res.comps[0];
    const V=i=>i?[c.re[i-1],c.im[i-1]]:[0,0]; const out=[];
    for(const p of S.parts.filter(p=>p.t==='R'&&p.v.R===1)){ const k=net.PK[p.id]; const a=V(net.nd(k[0])),b=V(net.nd(k[1])); out.push([p.a.x,(a[0]-b[0])/1,(a[1]-b[1])/1]); }
    return out; })()`);
  // the source sense resistor is the one at x = 13 (columns 3-7); its current flows into the generator COM
  const src = v.find((r) => r[0] === 13), br = v.filter((r) => r[0] !== 13);
  const sum = br.reduce((s, r) => add(s, C(r[1], r[2])), C(0));
  near('E1 parallel: |iR+iC+iL − iin| (phasor KCL; scope taps 1 MΩ draw a little)', mag(add(sum, C(src[1], src[2]))), 0, 0, 1e-5 * mag(sum), ' A');
}

// =============================================================== T4  resonance, bandwidth, Q
section('T4 Series resonance (Expt 2): fr, f1, f2, bandwidth, Q');
{
  // the scope's 1 MΩ input is across R, so the effective series resistance is 330 Ω ∥ 1 MΩ
  const L = 9.6e-3, Cc = 100e-9, R = 330 * 1e6 / (330 + 1e6), f0 = 1 / (2 * Math.PI * Math.sqrt(L * Cc)), Q = Math.sqrt(L / Cc) / R;
  const k = Math.sqrt(1 + 1 / (4 * Q * Q)), f1 = f0 * (k - 1 / (2 * Q)), f2 = f0 * (k + 1 / (2 * Q));
  const amp = (f) => { const o = preset('e2', `S.gen.f=${f}`); return mag(chPhasor(o, 1)); };
  const phase = (f) => chPhase(preset('e2', `S.gen.f=${f}`));
  // locate the zero-phase frequency by bisection on the simulator only
  let lo = 1000, hi = 30000; for (let i = 0; i < 60; i++) { const m = Math.sqrt(lo * hi); if (phase(m) > 0) lo = m; else hi = m; }
  const fr = Math.sqrt(lo * hi);
  near('fr from simulator (phase = 0) vs 1/(2π√LC)', fr, f0, 2e-5, 0, ' Hz');
  // golden-section search for the amplitude peak
  let a = 3000, b = 9000; const g = (Math.sqrt(5) - 1) / 2;
  for (let i = 0; i < 70; i++) { const c1 = b - g * (b - a), c2 = a + g * (b - a); if (amp(c1) > amp(c2)) b = c2; else a = c1; }
  near('fr from simulator (VR maximum) vs 1/(2π√LC)', (a + b) / 2, f0, 1e-4, 0, ' Hz');
  const peak = amp(f0), target = peak / Math.SQRT2;
  const solve = (x, y) => { for (let i = 0; i < 60; i++) { const m = (x + y) / 2; if ((amp(m) - target) * (amp(x) - target) > 0) x = m; else y = m; } return (x + y) / 2; };
  const s1 = solve(500, f0), s2 = solve(f0, 60000);
  near('lower half-power frequency f1', s1, f1, 2e-5, 0, ' Hz');
  near('upper half-power frequency f2', s2, f2, 2e-5, 0, ' Hz');
  near('bandwidth f2 − f1 vs R/(2πL)', s2 - s1, R / (2 * Math.PI * L), 5e-5, 0, ' Hz');
  near('Q = fr/BW vs (1/R)√(L/C)', f0 / (s2 - s1), Q, 5e-5);
  near('fr = √(f1·f2)', Math.sqrt(s1 * s2), f0, 2e-5, 0, ' Hz');
  near('|VR| at resonance equals |Vs| (2 V peak)', peak, 2, 1e-6, 0, ' V');
  // The lab-sheet theory function must agree with the same closed form
  // The lab sheet uses the handout's R = 330 Ω (no scope loading); check it against the same formula with R = 330
  const Qh = Math.sqrt(L / Cc) / 330, kh = Math.sqrt(1 + 1 / (4 * Qh * Qh));
  const tf = run(`(()=>{ const t=EXPTS.find(e=>e.id==='e2').tables.find(t=>t.id==='e2t3'); const rows=[t.cols.map(()=>'')]; t.theory(rows); return rows[0]; })()`);
  near('lab sheet: fr theory (kHz)', +tf[0], f0 / 1000, 0, 0.0005);
  near('lab sheet: Q theory (R = 330 Ω)', +tf[6], Qh, 0, 0.0005);
  near('lab sheet: f1 theory (kHz)', +tf[7], f0 * (kh - 1 / (2 * Qh)) / 1000, 0, 0.0005);
  near('lab sheet: f2 theory (kHz)', +tf[8], f0 * (kh + 1 / (2 * Qh)) / 1000, 0, 0.0005);
}

// =============================================================== T5  single- and three-phase power
section('T5 Single-phase and three-phase power (Expt 3)');
{ // Fig 1: lamps at 230 V. W1 also sees its own voltage coil (1 MΩ) and V1 (10 MΩ), both after the current coil.
  for (const nOn of [1, 2, 3]) {
    const o = preset('e3f1', `S.parts.filter(p=>p.t==='SW').forEach((p,i)=>p.v.on=i<${nOn});`);
    const Rl = 230 * 230 / 100, Rload = 1 / (nOn / Rl + 1 / 1e6 + 1 / 1e7);
    const I = 230 / (Rload + 0.05), P = I * I * Rload;
    near(`Fig1 ${nOn} lamp(s): wattmeter reading`, o.mtr.W1.P, P, 1e-6, 0, ' W');
    const am = run(`(()=>{const o=simulate(); const a=S.parts.find(p=>p.t==='AM'), v=S.parts.find(p=>p.t==='VM'); return [o.mtr[a.id].v,o.mtr[v.id].v];})()`);
    near(`Fig1 ${nOn} lamp(s): pf = P/(V·I)`, o.mtr.W1.P / (am[0] * am[1]), 1, 1e-6);
  }
}
{ // Fig 2 balanced resistive star (with neutral): P1 = P2, total = 3 V²/R (plus voltage-coil loading)
  const o = preset('e3f2');
  near('Fig2 balanced: P1 = P2', o.mtr.W1.P, o.mtr.W2.P, 1e-9, 0, ' W');
  const lamps = run(`S.parts.filter(p=>p.t==='LAMP').map(p=>simulate().mtr[p.id].v)`);
  const lampSum = lamps.reduce((a, b) => a + b, 0);
  const coils = 2 * (230 * Math.sqrt(3)) ** 2 / 1e6; // two 1 MΩ voltage coils across line voltage
  near('Fig2 balanced: P1 + P2 = Σ lamp power + voltage-coil loss', o.mtr.W1.P + o.mtr.W2.P, lampSum + coils, 2e-4, 0, ' W');
}
{ // Synthetic balanced R–L star, 3-wire (neutral switch open): checks the tan-formula for ϕ
  // each phase: 0.05 Ω supply resistance + R + jωL; the two 1 MΩ voltage coils add V_L²/1 MΩ each
  const R = 100, L = 0.2, w = 2 * Math.PI * 50, Z = Math.hypot(R + 0.05, w * L), phi = Math.atan2(w * L, R);
  run(`PRESETS.e3f2();
    for(const lp of S.parts.filter(p=>p.t==='LAMP')){ lp.t='R'; lp.v={R:${R}}; }
    for(const am of S.parts.filter(p=>p.t==='AM'&&p.a.y!==7)){ am.t='L'; am.v={L:${L},r:0}; }
    S.parts.find(p=>p.t==='SW').v.on=false;`);
  const o = run('simulate()');
  const P1 = o.mtr.W1.P, P2 = o.mtr.W2.P, Vl = Math.sqrt(3) * 230 * Math.hypot(R, w * L) / Z;
  const Ptrue = 3 * (230 / Z) ** 2 * R + 2 * Vl * Vl / 1e6;
  near('R–L star, 3-wire: P1 + P2 = 3·I²R (+ coil loss)', P1 + P2, Ptrue, 1e-5, 0, ' W');
  near('R–L star: ϕ from tan⁻¹(√3(P2−P1)/(P2+P1)) vs tan⁻¹(ωL/R)', Math.abs(Math.atan(Math.sqrt(3) * (P2 - P1) / (P2 + P1))), phi, 2e-3, 0, ' rad');
}
{ // Unbalanced (300/100/100 W): Blondel — correct for 3 wires, not for 4
  const total = (o) => run(`S.parts.filter(p=>p.t==='LAMP').map(p=>simulate().mtr[p.id].v).reduce((a,b)=>a+b,0)`);
  const o3 = preset('e3f2', "S.parts.filter(p=>p.t==='LAMP')[0].v.W=300; S.parts.find(p=>p.t==='SW').v.on=false;");
  const coils = 2 * (230 * Math.sqrt(3)) ** 2 / 1e6;
  near('unbalanced, 3-wire: P1 + P2 = Σ lamp power (+ coil loss, approx.)', o3.mtr.W1.P + o3.mtr.W2.P, total() + coils, 2e-3, 0, ' W');
  const o4 = preset('e3f2', "S.parts.filter(p=>p.t==='LAMP')[0].v.W=300;");
  const err = (o4.mtr.W1.P + o4.mtr.W2.P) / total() - 1;
  check('unbalanced, 4-wire (neutral connected): two wattmeters do NOT give the total (expected physics)', Math.abs(err) > 0.1,
    `P1+P2 = ${fmt(o4.mtr.W1.P + o4.mtr.W2.P)} W vs Σ lamps ${fmt(total())} W (${(err * 100).toFixed(1)} %)`);
  const iN = run(`(()=>{const o=simulate(); const n=S.parts.filter(p=>p.t==='AM').find(p=>p.a.y===7); return o.mtr[n.id].v;})()`);
  near('unbalanced 4-wire: neutral current = |Ia+Ib+Ic| = (1.304−0.435) A', iN, 230 / (230 * 230 / 300) - 230 / 529, 2e-3, 0, ' A');
}

// =============================================================== T6  transient solver accuracy
section('T6 Transient solver (BDF2) vs exact steady state for linear circuits');
for (const [id, extra, tol] of [['e2', 'S.gen.f=5136.7', 2e-4], ['e2', 'S.gen.f=1000', 2e-4], ['e1f3c', '', 2e-4], ['e4f2', 'S.gen.f=6121.3', 2e-4], ['e3f4', '', 2e-4]]) {
  run(`PRESETS.${id}(); ${extra}`);
  const r = run(`(()=>{ const net=buildNet(), n=net.nd(net.T['scope.CH2']), ph=solveP(net), tr=solveT(net,10*S.scope.tdiv), w=2*Math.PI*ph.fund;
    const a=sfund(sigNodes(ph,n,0),w), b=sfund(sigNodes(tr,n,0),w); return [Math.hypot(...a),Math.hypot(...b),srms(sigNodes(ph,n,0)),srms(sigNodes(tr,n,0)),tr.settled]; })()`);
  near(`${id} ${extra}: fundamental amplitude, transient vs phasor`, r[1], r[0], tol);
  near(`${id} ${extra}: rms, transient vs phasor`, r[3], r[2], tol);
  check(`${id} ${extra}: transient reached steady state`, r[4] === true);
}

// =============================================================== T7  rectifier and filter
section('T7 Bridge rectifier and LC filter (Expt 4)');
{ // Unfiltered: purely resistive, so every instant can be solved on its own (independent solver)
  const o = preset('e4f3'); const res = o.res;
  const sig = run('simulate().mtr.scope[0].sig');
  const Is = 5e-9, nVt = 1.8 * 0.025852, Rs = 0.5, RL = 1 / (1 / 100 + 1 / 1e6), Vp = 12 * Math.SQRT2, w = 2 * Math.PI * 50;
  const vout = (t) => { const vs = Math.abs(Vp * Math.sin(w * t)); let lo = 0, hi = vs / (Rs + RL) + 1e-12;
    for (let k = 0; k < 200; k++) { const m = (lo + hi) / 2; if (m * (Rs + RL) + 2 * nVt * Math.log(1 + m / Is) > vs) hi = m; else lo = m; } return lo * RL; };
  let maxErr = 0; for (let i = 0; i <= res.nC; i++) maxErr = Math.max(maxErr, Math.abs(sig.d[i] - vout(res.t0abs + i * res.dt)));
  near('unfiltered: waveform vs independent per-instant diode solution (max error)', maxErr, 0, 0, 1e-5, ' V');
  let m = 0; const N = 40000; for (let i = 0; i < N; i++) m += vout(i / N / 50); m /= N;
  near('unfiltered: average (DC) output', run('smean(simulate().mtr.scope[0].sig)'), m, 1e-4, 0, ' V');
  near('unfiltered: ripple frequency', run('sfreq(simulate().mtr.scope[0].sig)'), 100, 1e-6, 0, ' Hz');
  const vmin = Math.min(...sig.d);
  check('unfiltered: output never goes negative', vmin > -1e-3, `minimum ${fmt(vmin)} V`);
  near('unfiltered: peak = 12√2 − 2·Vd(I_peak)', Math.max(...sig.d), vout(0.005), 1e-5, 0, ' V');
}
{ // Filtered: numerical convergence, steady state and energy balance
  run('PRESETS.e4f4()');
  const stat = (sc, mp) => run(`(()=>{ const net=buildNet(), r=solveT(net,0.05,{stepScale:${sc},minPeriods:${mp}}); const lp=S.parts.find(p=>p.t==='R'&&p.v.R===100);
    const k=net.PK[lp.id], s=sigNodes(r,net.nd(k[0]),net.nd(k[1])), [a,b]=sminmax(s);
    const e=net.els.find(x=>x.tag==='xfmr'); const Psrc=-sprod(sigNodes(r,e.a,e.b),sigBr(r,e.br));
    return {mean:smean(s),min:a,max:b,f:sfreq(s),Psrc,Pload:srms(s)**2/100,settled:r.settled,nc:r.nonConv}; })()`);
  const s1 = stat(1, 5), s2 = stat(2, 5), s4 = stat(4, 5), sl = stat(1, 80);
  near('filtered: mean output, default step vs ½ step', s1.mean, s2.mean, 5e-4, 0, ' V');
  near('filtered: mean output, ½ step vs ¼ step (convergence)', s2.mean, s4.mean, 1e-4, 0, ' V');
  near('filtered: peak-to-peak ripple, default vs ¼ step', s1.max - s1.min, s4.max - s4.min, 3e-3, 0, ' V');
  near('filtered: settled after 5 periods = after 80 periods', s1.mean, sl.mean, 1e-6, 0, ' V');
  check('filtered: steady state reached and Newton converged at every step', s1.settled && s1.nc === 0);
  check('filtered: energy balance, source power > load power (diode and winding losses)', s1.Psrc > s1.Pload && s1.Psrc < 1.5 * s1.Pload,
    `source ${fmt(s1.Psrc)} W, load ${fmt(s1.Pload)} W`);
  near('filtered: ripple frequency', s1.f, 100, 1e-6, 0, ' Hz');
  const unf = run('PRESETS.e4f3(); (()=>{const s=simulate().mtr.scope[0].sig; const [a,b]=sminmax(s); return b-a;})()');
  check('filtered: ripple is smaller than without the filter', s1.max - s1.min < 0.5 * unf, `${fmt(s1.max - s1.min)} Vpp vs ${fmt(unf)} Vpp`);
}

// =============================================================== T8  instruments, loading and grounding
section('T8 Instrument models, loading and grounding');
{ // 1 MΩ / 1 MΩ divider measured by the 10 MΩ multimeter: loading must match theory
  run(`PRESETS.e1f1(); S.parts=S.parts.filter(p=>!(p.t==='R'||p.t==='C'));
    S.parts.push(mkPart('R',h('b',10),h('b',14),{R:1e6}), mkPart('R',h('c',14),h('c',18),{R:1e6}));
    S.parts.push(mkWire([[49,24],[49,21],[24,21],[24,9]]), mkWire([[47,24],[47,22],[28,22],[28,9]]));`);
  const o = run('simulate()');
  // CH2 (1 MΩ) is also on column 14
  const bottom = par(par(ZR(1e6), DMM), SCOPE), V = 2.5 / Math.SQRT2 * mag(div(bottom, add(ZR(1e6), bottom)));
  near('multimeter on a 1 MΩ divider reads the loaded value', o.mtr.dmm.ac, V, 1e-6, 0, ' V');
}
{ // multimeter AC (rms of the AC part) and DC (average) on the rectified wave: ac² + dc² = rms²
  run(`PRESETS.e4f3(); S.parts.push(mkWire([[49,24],[49,21],[26,21],[26,15]]), mkWire([[47,24],[47,22],[33,22],[33,16]]), mkWire([[33,16],[32,16]]));`);
  const o = run('simulate()'); const rms = run('srms(simulate().mtr.scope[0].sig)');
  near('multimeter: AC² + DC² = true RMS² on a rectified waveform', Math.hypot(o.mtr.dmm.ac, o.mtr.dmm.dc), rms, 1e-3, 0, ' V');
}
{ // Earthed generator in Expt 1 Fig 4: the earth shorts the source-sense resistor (real lab behaviour)
  // chPhasor() reads the circuit that is currently loaded, so measure straight after each preset
  const fl = preset('e1f4', "const w=S.parts.find(p=>p.t==='W'&&p.pts[0].x===63&&p.pts[0].y===8); w.pts=[{x:63,y:8},{x:61,y:8},{x:61,y:17},{x:13,y:17},{x:13,y:16}];");
  const vfl = mag(chPhasor(fl, 1));
  const ea = preset('e1f4', "S.gen.float=false; const w=S.parts.find(p=>p.t==='W'&&p.pts[0].x===63&&p.pts[0].y===8); w.pts=[{x:63,y:8},{x:61,y:8},{x:61,y:17},{x:13,y:17},{x:13,y:16}];");
  const vea = mag(chPhasor(ea, 1));
  check('floating generator: source-sense resistor shows the input current', vfl > 1e-2, `|CH2| = ${fmt(vfl)} V`);
  check('earthed generator: the same resistor is shorted through earth (reads ~0)', vea < 1e-6, `|CH2| = ${fmt(vea)} V`);
  check('earthed generator: an earth-loop warning is shown', ea.diag.some((d) => /Earth loop/.test(d.msg)));
}
{ // Expt 1 Fig 4: measured phase between Vin and iin vs the "as built" theory in the lab sheet
  const o = preset('e1f4', "const w=S.parts.find(p=>p.t==='W'&&p.pts[0].x===63&&p.pts[0].y===8); w.pts=[{x:63,y:8},{x:61,y:8},{x:61,y:17},{x:13,y:17},{x:13,y:16}];");
  const measured = wrap(chPhase(o) + 180); // the source-sense resistor sees −iin
  const tf = run(`(()=>{ const t=EXPTS.find(e=>e.id==='e1').tables.find(t=>t.id==='e1t5b'); const rows=t.rows.map(r=>t.cols.map((_,i)=>r[i]!=null?String(r[i]):'')); t.theory(rows); return rows; })()`);
  near('Expt 1 Fig 4: measured ∠I−∠Vin vs lab sheet "as built" −ϕ', measured, -(+tf[1][3]), 0, 0.02, '°');
  check('Expt 1 Fig 4: the handout\'s ideal formula differs strongly here (1 Ω sense vs XC = 3.4 Ω)', Math.abs((+tf[1][2]) - (+tf[1][3])) > 15,
    `ideal ${tf[1][2]}°, as built ${tf[1][3]}°`);
  const os = preset('e1f3c');
  near('Expt 1 Fig 3c: measured ∠I−∠Vin vs lab sheet "as built" −ϕ', chPhase(os), -(+tf[0][3]), 0, 0.02, '°');
}

// =============================================================== T9  diagnostics
section('T9 Circuit diagnostics (no false alarms; faults are caught)');
for (const id of run('Object.keys(PRESETS)')) {
  const o = preset(id);
  check(`${id}: no diagnostics on the ready-made circuit`, !o.err && o.diag.length === 0, o.diag.map((d) => d.msg).join(' | '));
}
const faults = [
  ['invalid value (R = 0)', "PRESETS.e2(); S.parts.find(p=>p.t==='R').v.R=0;", /must be greater than 0/],
  ['unconnected leg', "PRESETS.e2(); S.parts.push(mkPart('R',h('b',40),h('b',44),{R:100}));", /not connected to anything/],
  ['dangling wire end', 'PRESETS.e2(); S.parts.push(mkWire([[30,7],[30,12]]));', /wire end .* not connected/],
  ['part shorted in one strip', "PRESETS.e2(); S.parts.push(mkPart('R',h('b',22),h('d',22),{R:100}));", /short-circuited/],
  ['ammeter in parallel with a resistor', "PRESETS.e2(); S.parts.push(mkPart('AM',h('a',18),h('a',22)));", /in parallel with R1/],
  ['voltmeter in series', "PRESETS.e2(); S.parts=S.parts.filter(p=>!(p.t==='W'&&p.pts[0].x===32&&p.pts[0].y===10)); S.parts.push(mkPart('VM',{x:32,y:10},{x:32,y:19}));", /in series/],
  ['scope on a circuit with no earth reference', "PRESETS.e4f3(); S.parts=S.parts.filter(p=>!(p.t==='W'&&p.pts[0].x===63&&p.pts[0].y===11));", /no connection to the scope ground/],
  ['earth loop (scope ground on the wrong node)', "PRESETS.e2(); const w=S.parts.find(p=>p.t==='W'&&p.pts[0].x===63&&p.pts[0].y===11); w.pts=[{x:63,y:11},{x:62,y:11},{x:62,y:9},{x:28,y:9}];", /Earth loop/],
  ['wire to an instrument that is off the bench', 'PRESETS.e2(); S.inst.scope=false;', /not on the bench/],
  ['ammeter with both legs in one strip', "PRESETS.e2(); S.parts.push(mkPart('AM',h('a',30),h('e',30)));", /ammeter\) is short-circuited/],
];
for (const [name, code, re] of faults) { run(`{ ${code} }`); const o = run('simulate()'); check(`detects: ${name}`, o.diag.some((d) => re.test(d.msg)), o.diag.map((d) => d.msg).join(' | ') || '(nothing reported)'); }
for (const [name, code, re] of [
  ['generator output shorted by a wire', 'PRESETS.e2(); S.parts.push(mkWire([[13,3],[13,19]]));', /function generator output/],
  ['ammeter straight across the generator', "PRESETS.e2(); S.parts.push(mkPart('AM',{x:13,y:3},{x:13,y:19}));", /ammeter/],
]) { run(code); const o = run('simulate()'); check(`explains: ${name}`, o.err && re.test(o.err), o.err || '(no error)'); }
for (const [name, code] of [
  ['floating rectifier measured only by the (floating) multimeter', "PRESETS.e4f3(); S.inst.scope=false; S.parts=S.parts.filter(p=>!(p.t==='W'&&p.pts[0].x===63)); S.parts.push(mkWire([[49,24],[49,21],[26,21],[26,15]]),mkWire([[47,24],[47,22],[33,22],[33,16]]),mkWire([[33,16],[32,16]]));"],
  ['floating transformer circuit with no instruments', "PRESETS.e4f3(); S.inst.scope=false; S.inst.dmm=false; S.parts=S.parts.filter(p=>!(p.t==='W'&&p.pts[0].x>=60));"],
]) { run(code); const o = run('simulate()'); check(`no false alarm: ${name}`, !o.err && o.diag.length === 0, o.diag.map((d) => d.msg).join(' | ')); }

// =============================================================== T10 lab-sheet maths and quiz answers
section('T10 Lab-sheet calculations and pre-lab answers');
{
  const t = (ex, id) => `EXPTS.find(e=>e.id==='${ex}').tables.find(t=>t.id==='${id}')`;
  const r1 = run(`(()=>{ const r=['1000','47µ','','2.397636','0.7531','','']; ${t('e1', 'e1t1')}.fn(r); return r; })()`);
  near('Table 1: C(exp) = I/(2πfV)', run(`parseSI('${r1[5]}')`), 0.7531 / (2 * Math.PI * 1000 * 2.397636), 1e-3, 0, ' F');
  const r2 = run(`(()=>{ const r=['2000','2.6m','','1.0','0.03','','']; ${t('e1', 'e1t2')}.fn(r); return r; })()`);
  near('Table 2: L(exp) = V/(2πfI)', run(`parseSI('${r2[5]}')`), 1 / (2 * Math.PI * 2000 * 0.03), 1e-3, 0, ' H');
  const r3 = run(`(()=>{ const r=['1','230','1.3','','299','']; ${t('e3', 'e3t1')}.fn(r); return r; })()`);
  near('Expt 3 Table 1: pf = P/(VI)', +r3[5], 299 / (230 * 1.3), 0, 6e-4);
  const r4 = run(`(()=>{ const r=['','','','398','0.4347','','150.1','150.1','','','']; ${t('e3', 'e3t2')}.fn(r); return r; })()`);
  near('Expt 3 Table 2: S = √3·VL·IL', +r4[5], Math.sqrt(3) * 398 * 0.4347, 0, 0.06);
  near('Expt 3 Table 2: pf from tan formula, balanced resistive = 1', +r4[10], 1, 0, 6e-4);
  for (const f of [100, 6121.3, 30000]) {
    const th = run(`TH.e4(${f},1)`), w = 2 * Math.PI * f, H = div(ZR(100), add(ZR(100), ZC(260e-9, w)));
    near(`Expt 4 theory |V1| at ${f} Hz`, th[0], 2 * mag(H), 1e-9, 0, ' Vpp'); near(`Expt 4 theory ∠V1 at ${f} Hz`, th[1], ang(H), 0, 1e-9, '°');
    const th2 = run(`TH.e4(${f},2)`), H2 = div(ZR(100), add(ZR(100), ZL(2.6e-3, w)));
    near(`Expt 4 theory |V2| at ${f} Hz`, th2[0], 2 * mag(H2), 1e-9, 0, ' Vpp');
  }
  const q = run('QUIZ');
  const val = (s) => parseFloat(String(s).match(/-?\d+(\.\d+)?/)[0]); // first number in the option text
  near('quiz e1 Q1: XC of 47 µF at 1 kHz', val(q.e1[0].o[q.e1[0].a]), 1 / (2 * Math.PI * 1000 * 47e-6), 0, 0.006, ' Ω');
  near('quiz e2 Q1: fr', val(q.e2[0].o[q.e2[0].a]), 1 / (2 * Math.PI * Math.sqrt(9.6e-3 * 100e-9)) / 1000, 0, 0.006, ' kHz');
  near('quiz e2 Q3: Q', val(q.e2[2].o[q.e2[2].a]), Math.sqrt(9.6e-3 / 100e-9) / 330, 0, 0.006);
  near('quiz e2 Q4: BW', val(q.e2[3].o[q.e2[3].a]), 330 / (2 * Math.PI * 9.6e-3) / 1000, 0, 0.006, ' kHz');
  near('quiz e3 Q1: pf', val(q.e3[0].o[q.e3[0].a]), 21 / Math.hypot(21, 6.28), 0, 6e-4);
  near('quiz e4 Q1: crossover', val(q.e4[0].o[q.e4[0].a]), 1 / (2 * Math.PI * 100 * 260e-9) / 1000, 0, 0.006, ' kHz');
  const pk = run('PRESETS.e4f3(); (()=>{const [a,b]=sminmax(simulate().mtr.scope[0].sig); return b;})()');
  check('quiz e4 Q4: "≈ 15.4 V" is within 0.2 V of the simulated peak', Math.abs(val(q.e4[3].o[q.e4[3].a]) - pk) < 0.2, `simulated ${fmt(pk)} V`);
}

// =============================================================== T11 saved/imported circuits
section('T11 Saving and importing circuits');
for (const id of ['e1f4', 'e3f2', 'e4f4']) {
  run(`PRESETS.${id}()`); const a = run('JSON.stringify(S)');
  check(`${id}: export → import is lossless`, run(`JSON.stringify(normalizeState(JSON.parse(${JSON.stringify(a)})))`) === a);
}
check('import rejects something that is not a circuit', (() => { try { run('normalizeState({hello:1})'); return false; } catch (e) { return true; } })());
check('import drops unknown parts and repairs bad values', run(`(()=>{ const s=normalizeState({parts:[{t:'R',a:{x:1,y:2},b:{x:3,y:2},v:{R:'x'}},{t:'??'},{t:'W',pts:[{x:1,y:1}]}],gen:{f:'bad'}}); return s.parts.length===1 && s.parts[0].v.R===1000 && s.gen.f===1000; })()`));

// ---------------------------------------------------------------- report
const groups = [...new Set(results.map((r) => r.group))];
let fail = 0;
for (const g of groups) {
  const rs = results.filter((r) => r.group === g), bad = rs.filter((r) => !r.ok); fail += bad.length;
  console.log(`${bad.length ? 'FAIL' : 'PASS'}  ${g}  (${rs.length - bad.length}/${rs.length})`);
  for (const r of rs) if (VERBOSE || !r.ok) console.log(`      ${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${r.detail ? '\n           ' + r.detail : ''}`);
}
console.log(`\n${results.length - fail} of ${results.length} checks passed.`);
process.exit(fail ? 1 : 0);
