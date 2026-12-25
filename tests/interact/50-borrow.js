// 調車清單：任何車種都叫得到，每種來源有自己的後果；人情帳會來討、還了就恢復
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const list = createAppSandbox({ seed: 3 }).run(`(() => {
  S.spawn = 9e9;
  const inc = spawnK({ k: 'rtc' }); inc.rev = 1; reindex();
  const o = {}, src = (k, s) => borrowList(inc, k).filter((r) => r.src === s);
  // 自家的車全部不能動：每一種車都還有人能來
  const own = S.units.slice();
  own.forEach((u) => { u.oosT = 9e9; u.st = 'oos'; }); reindex();
  o['自家全滿時每種車都叫得到'] = TAC_REQ.every(([k]) => borrowList(inc, k).length > 0);
  // 沒有行動指揮車也能借，只是比較慢
  const t0 = src('pump', 'ma')[0].eta;
  const mcv = own.find((u) => u.code === '指'); mcv.inc = inc.id; mcv.st = 'work'; reindex();
  o['沒有行動指揮車較慢'] = t0 - src('pump', 'ma')[0].eta === MA_NO_MCV;
  mcv.inc = null; mcv.st = 'oos'; reindex();
  // 借一台就記一台
  const rep = S.rep, a = src('pump', 'ma')[0];
  o['借得到'] = borrowGo(inc, a.id) && S.units.some((u) => u.ma && u.inc === inc.id && u.code === '11');
  const cty = a.id.slice(1, 3);
  o['記一台幫浦車'] = maLed(cty).owe[11] === 1 && S.rep === rep;
  o['下一台換別的分隊'] = src('pump', 'ma').find((r) => r.id === a.id).n !== a.n;
  o['義消車每案一台'] = borrowGo(inc, 'vpump') && !src('pump', 'vol').length;
  own.forEach((u) => { u.oosT = 0; u.st = 'idle'; }); reindex();
  return o;
})()`);
check('167. 調車清單：自家沒車時每一種車都叫得到，鄰縣逐台借、逐台記', Object.values(list).every(Boolean), list);

const cost = createAppSandbox({ seed: 4 }).run(`(() => {
  S.spawn = 9e9;
  const o = {}, a = spawnK({ k: 'mfire' }), b = spawnK({ k: 'rtc' }); a.rev = b.rev = 1; reindex();
  // 別的案件上的車：抽走之後原案少一車
  const u = nearest(a, ['11']); send(a, u); reindex();
  const row = borrowList(b, 'pump').find((r) => r.u === u);
  o['列出別案的車'] = !!row && row.src === 'case';
  o['抽得走'] = borrowGo(b, row.id) && u.inc === b.id && u.st === 'go' && u.turn < 5;
  // 人不夠：召回之後開得出去，隔天那個分隊人變少
  const v = S.units.find((x) => x.st === 'idle' && x.code === '11' && hrCounted(x));
  for (const x of S.units) if (x !== v && x.si === v.si && x.st === 'idle' && hrCheck(v, false).ok) { x.st = 'work'; x.crew = 4; x.inc = a.id; hrDirty(); }
  const on = hrShift(v.si).on, call = hrCallNeed(v);
  o['人力不足'] = !hrCheck(v, false).ok && call > 0;
  o['召回後出動'] = borrowGo(b, 'u' + v.id) && v.inc === b.id && v.turn > 60;
  S.day++; hrDirty();
  o['隔天人變少'] = hrShift(v.si).on < on;
  S.day += HR_CALL_DAYS; hrDaily(); hrDirty();
  o['幾天後恢復'] = !S.hr.call[v.si];
  return o;
})()`);
check(
  '168. 調車的後果：抽別案的車那邊就少一車；召回休假的人，之後幾天排班變薄',
  Object.values(cost).every(Boolean),
  cost,
);

const debt = createAppSandbox({ seed: 5 }).run(`(() => {
  S.spawn = 9e9; S.mr = []; reindex();
  const o = {};
  maOwe('tn', '61'); maOwe('tn', '11'); maOwe('tn', '11');
  let r; for (let i = 0; i < 40 && !(r && r.cty === 'tn'); i++) r = mrNew();
  o['來要借過的車種'] = r.need[0].c === '11' && r.need[0].n === 2 && r.need[1].c === '61';
  S.mr.push(r);
  const s0 = maSlow('tn'), n0 = maPack('tn').length, rep = S.rep;
  mrDecline(r);
  o['婉拒不扣分但變慢變少'] = S.rep === rep && maSlow('tn') > s0 && maPack('tn').length < n0;
  S.day += 5;
  o['拖越久越慢'] = maSlow('tn') > s0 + 0.4 + 0.3;
  let q; for (let i = 0; i < 40 && !(q && q.cty === 'tn'); i++) q = mrNew();
  S.mr.push(q);
  const us = mrSel(q);
  mrToggle(q, us[0].id);
  o['逐台挑'] = mrSel(q).length === us.length - 1;
  mrToggle(q, us[0].id);
  mrSend(q);
  for (const id of q.us) findUnit(id).st = 'idle';
  mrStep(1);
  o['還清就恢復'] = !maOweN('tn') && maSlow('tn') === 1 && !maLed('tn').no;
  // 舊存檔的互助信用併入同一本帳
  delete S.maLed; S.maCredit = 3;
  o['舊存檔併帳'] = maLed('tn').cr === 2 && maLed('pt').cr === 1 && S.maCredit === undefined;
  return o;
})()`);
check(
  '169. 人情帳：對方來要借過的車種，婉拒不扣分但下次更慢更少，還清就恢復',
  Object.values(debt).every(Boolean),
  debt,
);
