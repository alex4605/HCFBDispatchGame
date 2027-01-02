// 互動回歸測試 653：車內畫面的預立醫囑（amb-cabin-orders.js）——核定後用得到的處置在車上演出來，不影響模擬
'use strict';

const { check, createAppSandbox } = require('./harness');

const ord = createAppSandbox({ seed: 57 }).run(`(() => {
  paused = true;
  const o = {}, P = emsProtoEnsure().unlocked, g = document.createElement('canvas');
  Object.defineProperty(g, 'clientWidth', { value: 340 });
  const c = SPAWNC.map((c) => ({ c, a: nbRoad(c[0], c[1]) })).find((x) => x.a), amb = S.units.find((u) => isAmb(u) && u.code === '91');
  const mk = (cc, k = 'ems', pm = {}) => {
    const i = makeInc(k, c.c, c.a, 'city', true, { ax: c.a[0], ay: c.a[1] });
    Object.assign(i.pm, { cc, ohca: false, noTx: false, als: true }, pm); i.log = []; i.rev = 1; i.work = 0; S.inc = [i];
    Object.assign(amb, { inc: i.id, st: 'work', at: S.t - 60, x: i.ax, y: i.ay, path: [], tp: 1, load: 0, crew: 3, mode: 'ALS', volEms: 0 }); reindex();
    return i;
  };
  const dx = (d) => MED.findIndex((m) => m.dx === d), imp = (n) => MED.findIndex((m) => m.imp === n);
  const rx = (i, p) => { const s = ambcState(i); return { ...s, k: 'rx', i: s.steps.findIndex((y) => y.k === 'rx'), p }; }, ids = (i) => ambcState(i).ords.map((x) => x.id).join();
  P.tele5g = 1;
  // 有適應症的醫囑都有車內畫法（上車前做完的除外）；表裡沒有寫錯的代號
  o.table = Object.keys(EMS_ORDER_IND).every((id) => AMBC_ORD[id] || ['drone_aed', 'prehosp_md'].includes(id)) && AMBC_ORD_SEQ.every((id) => EMS_ORDER_IND[id] || id === 'poct');
  // 核定前沒有；線上醫療指導先視訊請示，升級後直接做、醫師不連線
  o.none = ids(mk(dx('alAna'))) === '' && !ambcState(S.inc[0]).steps.some((x) => x.k === 'rx');
  P.epi_im = 1; const A = mk(dx('alAna')), a1 = rx(A, 0.1), a2 = rx(A, 0.8);
  o.olmc = ids(A) === 'epi_im' && ambcOrdAt(a1).ask && ambcTalkOf(a1)[1].includes('可以嗎') && !ambcOrdAt(a2).ask && ambcDocOn(a2) && ambcInfoHTML(a2, false).includes('可以執行');
  P.epi_im = 2; const b = rx(mk(dx('alAna')), 0.1); o.lv2 = !ambcOrdAt(b).ask && !ambcDocOn(b) && ambcStepName(b).includes('大腿注射腎上腺素');
  // 一項一項做；還沒輪到、做完都不再算正在做
  P.dexamethasone = 2; const s = rx(mk(dx('alAna')), 0), at = (p) => ambcOrdAt({ ...s, p }).i;
  o.steps = s.ords.length === 2 && at(0) === 0 && at(0.49) === 0 && at(0.51) === 1 && at(1) === 1 &&
    ambcOrdAt({ ...s, i: 1, k: s.steps[1].k }).i === -1 && ambcOrdAt({ ...s, i: s.i + 1, k: s.steps[s.i + 1].k }).i === 2;
  // 接上呼吸機以後不再畫甦醒球
  const v = { ...s, ords: [{ id: 'vent_train', nm: '', ask: false, doc: false }] }; o.vent = !ambcOrdVent({ ...v, p: 0.5 }) && ambcOrdVent({ ...v, i: s.i + 1, k: 'watch' });
  // 全部核定：每一種畫法都畫得出來，不動模擬與亂數
  for (const n of EMS_PROTO_TREE) P[n.id] = 2;
  const oh = mk(imp('到院前心跳停止'), 'ems', { ohca: true, ohcaShockable: 1, ohcaRhythm: 'vf', ohcaShocks: 3 }); o.ohca = ids(oh).includes('epi_ohca');
  emsAppliedOrders(oh);
  const st = JSON.stringify(S), r0 = RNG_ST, all = AMBC_ORD_SEQ.filter((id) => AMBC_ORD[id].k).map((id, k) => ({ id, nm: id, ask: k % 2 === 0, doc: k % 5 === 0 })), R = rx(oh, 0);
  for (const ty of ['ohca', 'med', 'acs']) for (let k = 0; k < all.length; k++) for (const p of [0.1, 0.65, 0.95]) ambcPaint(g, { ...R, ty, ords: all, p: (k + p) / all.length }, 1.3);
  ambcPaint(g, { ...R, ords: all, i: R.i + 1, k: 'watch', p: 0.5 }, 2);
  o.pure = JSON.stringify(S) === st && RNG_ST === r0;
  // 科技樹說明寫得出車內會看到什麼；純制度類不寫
  o.tree = emsTreeSeeHTML(emsProtoNode('txa')).includes('TXA') && emsTreeSeeHTML(emsProtoNode('antiplatelet')).includes('Aspirin') && emsTreeSeeHTML(emsProtoNode('irb')) === '';
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('653. 車內的預立醫囑：核定後演出對應處置、線上醫療指導先請示、不影響模擬', ord.ok, ord);
