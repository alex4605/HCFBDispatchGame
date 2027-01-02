// 互動回歸測試 653：現場的預立醫囑（scene-orders.js）——核定後用得到的處置在現場演出來，不影響模擬
'use strict';

const { check, createAppSandbox } = require('./harness');

const ord = createAppSandbox({ seed: 57 }).run(`(() => {
  paused = true;
  const o = {}, g = document.createElement('canvas').getContext('2d'), P = emsProtoEnsure().unlocked;
  const c = SPAWNC.map((c) => ({ c, a: nbRoad(c[0], c[1]) })).find((x) => x.a), amb = S.units.find((u) => isAmb(u) && u.code === '91');
  const mk = (cc, k = 'ems', pm = {}) => {
    const i = makeInc(k, c.c, c.a, 'city', true, { ax: c.a[0], ay: c.a[1] });
    Object.assign(i.pm, { cc, ohca: false, noTx: false, als: true }, pm); i.log = []; i.rev = 1; i.work = 0; S.inc = [i];
    Object.assign(amb, { inc: i.id, st: 'work', at: S.t - 60, x: i.ax, y: i.ay, path: [], tp: 1, load: 0, crew: 3, mode: 'ALS', volEms: 0 }); reindex();
    return i;
  };
  const dx = (d) => MED.findIndex((m) => m.dx === d), imp = (n) => MED.findIndex((m) => m.imp === n);
  // 有適應症的醫囑都有現場畫法；表裡沒有寫錯的代號
  o.table = Object.keys(EMS_ORDER_IND).every((id) => SC_ORD[id]) && SC_ORD_SEQ.every((id) => EMS_ORDER_IND[id] || id === 'poct');
  // 核定前看不到、線上醫療指導先請示、升級後直接做
  const ids = (i) => scOrdList(i).map((x) => x.id);
  o.none = ids(mk(dx('alAna'))).length === 0;
  P.epi_im = 1; const a = mk(dx('alAna')), L1 = scOrdList(a);
  o.olmc = L1.length === 1 && L1[0].id === 'epi_im' && L1[0].ask && scOrdSay(L1[0], 0.1).startsWith('請示醫師') && !scOrdSay(L1[0], 0.8).includes('請示');
  P.epi_im = 2; o.lv2 = !scOrdList(mk(dx('alAna')))[0].ask;
  // 還沒查明、明顯死亡都沒有
  const r = mk(dx('alAna')); r.rev = 0; o.rev = ids(r).length === 0;
  // 依進度一項一項做，做完才推回車上
  P.dexamethasone = 2; const b = mk(dx('alAna')), n = scOrdList(b).length, full = b.dur * b.phs.indexOf('車內照護') / b.phs.length, at = (q) => { b.work = full * q; return scOrdAt(b, n); };
  o.steps = n === 2 && at(0).i === 0 && at(0.2).i === 0 && at(0.45).i === 1 && at(0.58).i === 2 && SC_ORD_T.end < SC_BOARD.out;
  // 胸痛：沒有 5G 在現場做；有車內畫面就留到車上，不重複
  for (const id of ['stemi_read', 'antiplatelet', 'ntg_sl']) P[id] = 2;
  const t0 = S.t; o.acs = ids(mk(dx('stemiAnt'))).join() === 'stemi_read,aspirin_po,ntg_sl,prasugrel';
  P.tele5g = 1; o.acs5g = ids(mk(dx('stemiAnt'))).length === 0 && !ambcState(S.inc[0]).gave;
  // 其他病況在現場給了，車內改成追蹤反應
  const s = ambcState(mk(dx('alAna'))), x = { ...s, k: 'rx', i: s.steps.findIndex((y) => y.k === 'rx'), p: 0.2 };
  o.gave = s.gave && s.steps[x.i].n === '追蹤用藥反應' && ambcNote(x).includes('在現場依預立醫囑') && !/準備/.test(ambcTalkOf(x)[1]);
  delete P.tele5g;
  // 全部核定：每一種畫法、OHCA、推上車都畫得出來，而且不動模擬與亂數
  for (const n of EMS_PROTO_TREE) if (n.id !== 'tele5g') P[n.id] = 2;
  const oh = mk(imp('到院前心跳停止'), 'ems', { ohca: true, ohcaShockable: 1, ohcaRhythm: 'vf', ohcaShocks: 3 }); o.ohca = ids(oh).includes('epi_ohca') && !scOrdOn(oh, amb);
  emsAppliedOrders(oh);
  const st = JSON.stringify(S), r0 = RNG_ST, xy = (v) => v * 120;
  scOhca(g, oh, [amb], 120, xy, xy, 0, 0, true);
  const all = SC_ORD_SEQ.map((id, k) => ({ id, ask: k % 2 === 0, doc: false }));
  all.forEach((_, i) => { for (const p of [0.1, 0.5, 0.67, 0.95]) { scOrdGear(g, 14, all, i, p, 1.3); scOrdBox(g, oh, amb, { L: all, i, p }, !!(i % 2), 1.3); scOrdCrew(g, oh, amb, { L: all, i, p }, 40, 16, 8, [60, 20], 0.5, 120); } });
  sel = oh.id; for (const q of [0.3, 0.9]) { oh.work = oh.dur * q; scOrdZoom(g, oh, [amb], 120, 0, 0, true); } oh.work = 0;
  scOrdGear(g, 14, all, all.length, 0, 2, true); scOrdCabin(g, 14, SC_ORD_SEQ, 2);
  for (let q = 0.59; q < 0.99; q += 0.1) scBoardCrew(g, oh, amb, q, 40, 16, 8, [60, 20]);
  o.pure = JSON.stringify(S) === st && RNG_ST === r0;
  // 科技樹說明寫得出現場會看到什麼；純制度類不寫
  o.tree = emsTreeSeeHTML(emsProtoNode('txa')).includes('TXA') && emsTreeSeeHTML(emsProtoNode('antiplatelet')).includes('Aspirin') && emsTreeSeeHTML(emsProtoNode('irb')) === '';
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('653. 現場的預立醫囑：核定後演出對應處置、線上醫療指導先請示、車內不重複給藥、不影響模擬', ord.ok, ord);
