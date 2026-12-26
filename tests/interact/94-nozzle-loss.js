// 瞄子射型（水柱、水霧）與水損、泡沫隨射水時間擴散
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const SETUP = `
  S.spawn = 9e9; S.dspawn = 9e9;
  let inc = null;
  for (let i = 0; i < 80 && !(inc && inc.k === 'mfire'); i++) { S.inc.length = 0; inc = spawn({ k: 'mfire' }); }
  sendLv(inc, 1); reindex();
  const u = S.units.find((x) => x.inc === inc.id && x.code === '11') || S.units.find((x) => x.code === '11');
  Object.assign(u, { inc: inc.id, st: 'work', path: [], x: inc.x, y: inc.y }); reindex();
  inc.rev = 1; tacInit(inc); tacSync(inc); TAC.id = inc.id;
  const B = inc.tac, q = B.sq.find((x) => x.u === u.id), x = B.cells.find((c) => c.ty === 'room' && c.f === B.of && tacNb(B, c.f, c.c).length);
  tacRoe(B).foamPolicy = 'off'; B.roe && (B.roe.foamPolicy = 'off');
  Object.assign(q, { task: 'attack', f: x.f, c: x.c, tf: x.f, tc: x.c, mt: 0, line: 1, pf: 1, hl: 1, n: 3, down: 0, burst: 0, rdy: 0, cafs: 0, nzl: '' });
  const hit = (h, nz) => { q.nzl = nz; q.task = 'attack'; Object.assign(x, { h, s: 0.2, gh: 0.9, fuel: 0, v: 1, hp: 1 }); tacInAttack(inc, B, q, x, 0.5, 1, 1); return { d: h - x.h, gh: x.gh }; };`;

const nz = createAppSandbox({ seed: 7 }).run(`(() => {
  ${SETUP}
  const o = {};
  o['打火預設水柱'] = tacNzOf(inc, B, q) === 'jet';
  o['防護侷限預設水霧'] = ['confine', 'guard'].every((k) => tacNzOf(inc, B, { ...q, task: k }) === 'fog');
  const a = hit(0.8, 'jet'), b = hit(0.8, 'fog');
  o['旺火水柱較快'] = a.d > b.d * 1.2;
  o['水霧壓熱煙'] = b.gh < a.gh;
  const c = hit(0.15, 'jet'), d = hit(0.15, 'fog');
  o['小火兩種差不多'] = Math.abs(c.d - d.d) < 1e-6;
  q.nzl = ''; q.pc = 0;
  o['下令就換'] = tacOrder(inc, q, 'noz', -1, 0) && tacNzOf(inc, B, q) === 'fog' && q.task === 'attack' && !q.pc;
  o['看板有按鈕'] = tacNzChip(inc, B, q).includes('data-tnz') && tacNzChip(inc, B, q).includes('水霧');
  tacOrder(inc, q, 'noz', -1, 0); o['再按換回來'] = tacNzOf(inc, B, q) === 'jet';
  o['沒水線不能換'] = !!tacNzWhy(inc, B, { ...q, task: 'search' }) && !!tacNzWhy(inc, B, { ...q, ty: 'ladder', task: 'master' });
  return o;
})()`);
check('260. 水柱與水霧：自動選、玩家可換、效果不同，換射型不打斷手上的工作', Object.values(nz).every(Boolean), nz); // prettier-ignore

const ls = createAppSandbox({ seed: 7 }).run(`(() => {
  ${SETUP}
  const o = {}, spray = (sec) => { for (let t = 0; t < sec; t += 0.5) { q.f = q.tf = x.f; q.c = q.tc = x.c; tacWaterLossStep(inc, B, 0.5, 1); } };
  x.h = 0; for (const n of tacNb(B, x.f, x.c)) B.cd.delete(tacDK(B, x.f, x.c, n));
  spray(5); const k1 = tacWaterLv(x); spray(15); const k2 = tacWaterLv(x); spray(100); const k3 = tacWaterLv(x);
  o['越久越大'] = k1 > 0.05 && k1 < 0.2 && k2 > k1 * 2 && k3 > 0.8;
  o['漫到隔壁'] = tacNb(B, x.f, x.c).some((n) => !tacShut(B, x.f, x.c, n) && tacCel(B, x.f, n).wq > 0) || tacNb(B, x.f, x.c).every((n) => tacShut(B, x.f, x.c, n));
  o['滲到樓下'] = x.f === 0 || (tacCel(B, x.f - 1, x.c).wlk === 1 && tacCel(B, x.f - 1, x.c).wq > 0);
  o['說明寫程度'] = tacLossRows(x).some((r) => r[0].includes('重度'));
  o['報告有水損'] = tacLossSum(B).includes('水損');
  // 泡沫：先一小片、越打越開；消光後重新累積
  const y = { f: 0, c: 0, fmA: 0.9, fmAq: 4, h: 0 }, B2 = { F: 1, W: 1, cells: [y], sq: [], fmOn: 1 };
  o['泡沫越久越開'] = tacFoamLv(4, 1) < 0.2 && tacFoamLv(25, 1) > 0.5 && tacFoamLv(100, 1) > 0.95;
  y.fmA = 0.001; tacFoamMarkStep(B2, 10, 0); o['消光歸零'] = y.fmAq === undefined;
  return o;
})()`);
check('261. 水損與泡沫：射得越久範圍越大，會漫到隔壁、滲到樓下', Object.values(ls).every(Boolean), ls); // prettier-ignore
