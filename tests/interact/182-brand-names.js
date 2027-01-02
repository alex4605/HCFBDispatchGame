// 真實品牌改成通用名稱：舊存檔進行中案件的器材需求要跟著換，否則車上有器材也對不到
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 11 }).run(`(() => {
  const o = {};
  const inc = spawnK({ k: 'mrescue' });
  const names = () => JSON.stringify(inc.need);
  o.now = names().includes('捲式擔架') && !names().includes('SKED');
  // 倒回第 8 版的寫法，再遷移
  const snap = JSON.parse(JSON.stringify({ v: 8, s: { inc: [{ need: inc.need }], log: '急救先鋒' }, units: [{ it: ['自動 CPR 機（LUCAS）'] }] }).replaceAll('捲式擔架', 'SKED 軟式擔架'));
  o.old = JSON.stringify(snap.s).includes('SKED');
  saveMigrate(snap);
  o.need = JSON.stringify(snap.s.inc[0].need) === names();
  o.rest = snap.v === SAVE_VER && snap.s.log === 'CPR志願者' && snap.units[0].it[0] === '自動 CPR 機' && !snap.remap;
  return o;
})()`);
check('698. 第 8 版存檔的品牌名稱換成通用名稱，進行中案件的器材需求對得到', Object.values(r).every(Boolean), r);
