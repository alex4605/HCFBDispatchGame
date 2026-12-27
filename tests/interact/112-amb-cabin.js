// 互動回歸測試 412：5G 救護車的車內畫面（amb-cabin.js）——胸痛個案由上車到送醫逐步演，用藥照實際醫囑，不影響模擬
'use strict';

const { check, createAppSandbox } = require('./harness');

const cab = createAppSandbox({ seed: 11 }).run(`(() => {
  paused = true;
  const o = {}, P = emsProtoEnsure().unlocked;
  const c = SPAWNC.map((c) => ({ c, a: nbRoad(c[0], c[1]) })).find((x) => x.a);
  const amb = S.units.find((u) => isAmb(u) && u.tp) || S.units.find((u) => isAmb(u));
  const mk = (dx) => {
    const i = makeInc('ems', c.c, c.a, 'city', true, { ax: c.a[0], ay: c.a[1] });
    Object.assign(i.pm, { cc: MED.findIndex((m) => m.dx === dx), ohca: false, als: true });
    i.log = []; S.inc = [i]; i.rev = 1; i.work = 0;
    Object.assign(amb, { inc: i.id, st: 'work', at: S.t - 9, x: i.ax, y: i.ay, path: [], tp: 1, txT: 0 });
    reindex(); return i;
  };
  for (const id of ['stemi_read', 'ntg_sl', 'basic_diag']) P[id] = 2;
  for (const n of EMS_PROTO_TREE) if ((n.parts || []).some((x) => x.id === 'aspirin_po')) P[n.id] = 2;
  const ant = mk('stemiAnt');
  delete P.tele5g;
  o.no5g = ambcPanelHTML(ant) === '';
  P.tele5g = 1;
  emsAppliedOrders(ant); // 熟練度等欄位第一次用到才補上，先補好再比對
  const seed0 = JSON.stringify(S), r0 = RNG_ST;
  o.wait = ambcState(ant).k === 'wait' && ambcPanelHTML(ant).includes('id="ambCabin"');
  ant.work = ant.dur * 0.55;
  o.load = ambcState(ant).k === 'load' && !ambcState(ant).drive;
  ant.work = 0;
  o.pure = JSON.stringify(S) === seed0 && RNG_ST === r0;
  // 送醫：步驟只往前走，每一步都演到，塞車（剩下的路變長）也不倒退
  amb.st = 'tx'; ant.pm.vs2 = { hr: 104, bp: '138/84', sp: 88, bt: '36.4', av: 'A' };
  const seen = [], idx = [];
  for (let k = 0; k <= 60; k++) {
    amb.txT = k * 0.5; amb.path = Array.from({ length: Math.round((60 - k) * 0.8) + (k === 30 ? 20 : 0) }, () => [0, 0]);
    const s = ambcState(ant); idx.push(s.i + s.p);
    if (!seen.includes(s.k)) seen.push(s.k);
  }
  o.steps = seen.join() === 'lead,acq,send,read,rx,call,watch';
  o.fwd = idx.every((v, i) => !i || v >= idx[i - 1] - 1e-9);
  // 用藥照實際醫囑；右心室梗塞合併低血壓不給 NTG，醫師要講出來
  const A = ambcState(ant);
  o.rx = A.ids.includes('aspirin_po') && A.ids.includes('ntg_sl') && A.st[0].includes('V1');
  const rv = mk('stemiRv'); rv.pm.vs1 = { hr: 48, bp: '84/52', sp: 94, bt: '36.1', av: 'A' };
  const R = ambcState(rv);
  o.rv = !R.ids.includes('ntg_sl') && R.held.length === 1 && ambcDocSay({ ...R, k: 'rx' }).includes('先不要給');
  // 沒有判讀複訓時醫師不替現場判讀背書
  delete P.stemi_read;
  o.tp = !/梗塞/.test(ambcState(rv).say);
  P.stemi_read = 2;
  // 非胸痛、OHCA 不顯示
  const ot = mk('strokeRead'); ot.pm.cc = MED.findIndex((m) => m.imp === '首次癲癇發作（已停止）');
  o.other = ambcState(ot) === null;
  const oh = mk('stemiAnt'); oh.pm.ohca = true; o.ohca = ambcState(oh) === null;
  // 示範：每一步都畫得出來；點步驟會跳過去，暫停時停在那裡
  o.demo = ambcDemoHTML().includes('ambCabinDemo');
  ambcDemoAct('play'); ambcDemoAct('4');
  o.jump = ambcDemoState(999).k === 'read' && ambcDemoState(5).k === 'read';
  const g = document.createElement('canvas');
  Object.defineProperty(g, 'clientWidth', { value: 340 });
  for (let i = 0; i < AMBC_STEPS.length; i++) for (const p of [0.1, 0.7]) ambcPaint(g, { ...AMBC_DEMO, k: AMBC_STEPS[i].k, i, p, drive: i > 0 }, 3.3);
  ambcPaint(g, { ...AMBC_DEMO, vs: null, k: 'wait', i: -1, p: 0, drive: false }, 1);
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('412. 5G 車內畫面：胸痛個案逐步演、用藥照實際醫囑、沒有 5G 或非胸痛不顯示、不影響模擬', cab.ok, cab);
