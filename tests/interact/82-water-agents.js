// 滅火劑與國道水源：泡沫策略按鈕、CAFS 省水、油料與鋰電池的差別、國道一律水庫車送水
'use strict';
const { check, createAppSandbox } = require('./harness');

const mk = (/** @type {string} */ k) => `(() => {
  S.spawn = 999;
  let inc = null;
  for (let i = 0; i < 60 && !(inc && inc.k === '${k}'); i++) { S.inc.length = 0; inc = spawn({ k: '${k}' }); }
  return inc && inc.k === '${k}' ? inc : null;
})()`;

const hw = createAppSandbox({ seed: 82 }).run(`(() => {
  const o = {}, inc = ${mk('truckfire')};
  if (!inc) return { why: 'noinc' };
  o.hiway = inc.z === 'hiway' && [4, 7].includes(cls(inc.x, inc.y)) && S.hyd.every((h) => wmHydWhy(inc, h));
  o.tender = inc.tender === 1 && !inc.draft && !inc.relay;
  o.tk = inc.need.filter((g) => g.c.includes('61')).reduce((a, g) => a + g.n, 0) >= 2;
  sendLv(inc, 2); reindex(); auto(inc);
  for (let n = 0; !inc.rev && n < 20000; n++) step(0.05);
  tacOpen(inc);
  const B = inc.tac;
  o.say = inc.log.concat(inc.radio || []).map((x) => JSON.stringify(x)).join().includes('國道上沒有消防栓');
  const h = tacWaterHTML(inc, B, 1, false);
  o.park = S.units.filter((u) => u.inc === inc.id && u.st === 'work' && !(u.path && u.path.length)).every((u) => cls(Math.round(u.x), Math.round(u.y)) === 4);
  o.panel = ['auto', 'always', 'off'].every((v) => h.includes('data-tfoam="' + v + '"'));
  // 有「水源」按鈕的案件，面板就是水源部署圖的右側
  o.map = wmSideHTML(inc).includes('data-tfoam="off"');
  // 切成只用清水：小組不再出泡沫、用水不打折
  const save0 = wagSave(inc);
  TAC_OPS_CLICK.tfoam('off', inc, B);
  o.off = tacRoe(B).foamPolicy === 'off' && wagSave(inc) === 1 && B.sq.every((q) => !q.foam);
  o.offHtml = tacWaterHTML(inc, B, 1, false).includes('data-tfoam="off" class="on"');
  TAC_OPS_CLICK.tfoam('auto', inc, B);
  o.back = wagSave(inc) === save0;
  // CAFS 真的省水：讓一輛 CAFS 幫浦車到場，用水 65%；改用清水就恢復
  const one = S.units.find((u) => u.inc === inc.id && u.code === '11'), st0 = one.st, vs0 = one.vstats;
  const only = inc.id;
  S.units.filter((u) => u !== one && u.inc === only).forEach((u) => (u.inc = -1 - only));
  reindex();
  one.st = 'work'; one.vstats = { ...vs0, waterSave: 0.65 };
  o.save = Math.abs(wagFull(inc, 2) / (wyeLoad(inc, 2) * LPS) - 0.65) < 1e-9;
  TAC_OPS_CLICK.tfoam('off', inc, B); o.saveOff = wagSave(inc) === 1; TAC_OPS_CLICK.tfoam('auto', inc, B);
  one.st = st0; one.vstats = vs0;
  S.units.filter((u) => u.inc === -1 - only).forEach((u) => (u.inc = only));
  reindex();
  // 滅火劑對不同火種的效果
  const cafs = { ty: 'pump', cafs: 1, code: '11', n: 4, pf: 1, vcfg: { foamPow: 1.2 } }, t57 = { ...cafs, code: '57' };
  const F = { fuel: 1, h: 1 }, X = { h: 1 }, L = { li: 1, h: 1 };
  const b = { ...B, k: 'house', chem: null, cells: [] };
  const pw = (q, c, foam) => tacAttackPow(b, q, c, foam, 1, 1, 1);
  o.oil = pw(t57, F, true) > pw(cafs, F, true) && pw(cafs, F, true) > 1.5 * pw(cafs, F, false);
  o.plain = Math.abs(pw(cafs, X, true) / pw(cafs, X, false) - 1) < 1e-9;
  o.li = tacFoamUse(b, cafs, L) === false && tacFoamUse(b, cafs, X) === true;
  o.pow = [pw(cafs, F, true), pw(t57, F, true), pw(cafs, X, true)].map((x) => +x.toFixed(3));
  return o;
})()`);
check(
  '239. 滅火劑與國道水源：國道火燒車不用消防栓、水庫車至少兩輛；水源面板切換泡沫；清水不省水；油料才有泡沫加成；鋰電池不打泡沫',
  Object.keys(hw).length > 10 && Object.values(hw).every((v) => v !== false),
  hw,
);

const tn = createAppSandbox({ seed: 83 }).run(`(() => {
  return {
${['tunnel', 'gasstn', 'mfire'].map((k) => `    ${k}: ((i) => !!i && !incNoHyd(i))(${mk(k)}),`).join('\n')}
  };
})()`);
check('240. 隧道、加油站與一般住宅火警照常使用消防栓', Object.values(tn).every(Boolean), tn);
