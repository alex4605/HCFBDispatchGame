// 調車清單：任何車種都叫得到，每種來源有自己的後果；鄰縣用人情換，沒有人情才扣評鑑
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
  // 有人情就用人情，同一案同一縣市只算一次
  S.maCredit = 1;
  const rep = S.rep, a = src('pump', 'ma')[0];
  o['借得到'] = borrowGo(inc, a.id) && S.units.some((u) => u.ma && u.inc === inc.id && u.code === '11');
  const cty = a.id.slice(1, 3);
  o['用掉一點人情不扣評鑑'] = maFavor() === 0 && S.rep === rep;
  o['同一縣市不再扣'] = maAskCost(inc, cty, true).rep === 0 && borrowGo(inc, 'm' + cty + ':61') && S.rep === rep;
  o['另一個縣市要扣評鑑'] = maAskCost(inc, cty === 'tn' ? 'pt' : 'tn', true).rep === MA_COST_ONE;
  o['下一台換別的分隊'] = src('pump', 'ma').find((r) => r.id === a.id).n !== a.n;
  o['義消車每案一台'] = borrowGo(inc, 'vpump') && !src('pump', 'vol').length;
  own.forEach((u) => { u.oosT = 0; u.st = 'idle'; }); reindex();
  return o;
})()`);
check(
  '167. 調車清單：自家沒車時每一種車都叫得到，鄰縣逐台借、同一案每縣市算一次',
  Object.values(list).every(Boolean),
  list,
);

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
  const o = {}, inc = spawnK({ k: 'mfire' }); inc.rev = 1; inc.alarm = 3; reindex();
  // 支援外縣市：派出一半以上得到 1 點人情；婉拒沒有後果
  const no = mrNew(); S.mr.push(no);
  const rep0 = S.rep; mrDecline(no);
  o['婉拒沒有後果'] = S.rep === rep0 && maFavor() === 0 && !S.mr.length;
  const q = { ...mrNew(), need: [{ c: '11', n: 2 }] }; S.mr.push(q);
  const us = mrSel(q);
  mrToggle(q, us[0].id);
  o['逐台挑'] = mrSel(q).length === us.length - 1;
  mrToggle(q, us[0].id);
  mrSend(q);
  for (const id of q.us) findUnit(id).st = 'idle';
  reindex(); mrStep(1);
  o['支援換到人情'] = maFavor() === 1 && S.rep >= rep0;
  // 整組請求：先用人情；沒有人情才扣評鑑，而且只差額
  const k = Object.keys(MA_DEF).find((x) => MA_DEF[x].cty === 'tn' && maOK(inc, x));
  o['有人情不扣評鑑'] = maCost(inc, k) === 0 && /用 1 點人情/.test(maCostLbl(inc, k));
  S.maCredit = 0;
  const full = maCost(inc, k);
  maAskPay(inc, 'tn', true);
  o['沒有人情扣評鑑，借過一台只補差額'] = full > MA_COST_ONE && maCost(inc, k) === full - MA_COST_ONE;
  // 舊存檔的逐台帳：對方欠的換成人情，我們欠的不再追
  S.maLed = { tn: { owe: { 11: 3 }, cr: 0, day: 1, no: 2 }, pt: { owe: {}, cr: 2, day: 0, no: 0 } };
  o['舊存檔換成人情'] = maFavor() === 2 && S.maLed === undefined && maFavor() === 2;
  return o;
})()`);
check(
  '169. 跨縣市人情：支援一次加一點，向鄰縣開口先用人情、沒有才扣評鑑，舊的逐台帳換成人情',
  Object.values(debt).every(Boolean),
  debt,
);
