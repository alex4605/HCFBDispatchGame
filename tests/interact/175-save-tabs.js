// 同時開兩個分頁：自動存檔不互相蓋掉，兩邊提醒，共用紀錄合併
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {}, said = [];
  uiToast = (a) => said.push(a);
  const day = () => [1, 2, 3, 4].map((i) => (saveRead(i) ? saveRead(i).s.day : 0)).join();
  // 別的分頁把某一格存成第 d 日
  const other = (slot, d) => { const v = saveSnapshot(); v.s.day = d; v.ts += 5000 + d; localStorage.setItem(saveKey(slot), JSON.stringify(v)); };
  titleStart('cont', 1);
  S.day = 2; saveAuto(); S.day = 3; saveAuto();
  o.alone = day() === '3,0,0,0' && saveSlot === 1 && !said.length;
  other(1, 9);
  S.day = 4; saveAuto();
  o.moved = day() === '9,4,0,0' && saveSlot === 2 && said.length === 1;
  S.day = 5; saveAuto();
  o.stay = day() === '9,5,0,0' && said.length === 1;
  // 四格都滿：不存，只提醒一次；玩家自己選一格就恢復
  other(3, 7); other(4, 8); other(2, 6);
  S.day = 10; saveAuto(); S.day = 11; saveAuto();
  o.full = day() === '9,6,7,8' && said.length === 2;
  saveAction('auto:3'); S.day = 12; saveAuto();
  o.pick = day() === '9,6,12,8' && said.length === 2;
  return o;
})()`);
check(
  '660. 存檔被另一個分頁存過：自動存檔改放空格，四格都滿就暫停並提醒，玩家選格後恢復',
  Object.values(r).every((v) => v === true),
  r,
);

const t = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {}, said = [];
  uiToast = (a) => said.push(a);
  tabHear({ id: 'b', slot: 1 });
  o.idle = !said.length; // 還沒選格子的分頁不算在玩
  titleStart('cont', 1);
  localStorage.removeItem(TAB_KEY);
  tabHear({ id: 'b', slot: 2 }); tabHear({ id: TAB_ID, slot: 1 });
  o.other = !said.length;
  tabHear({ id: 'b', slot: 1 });
  o.warn = said.length === 1 && JSON.parse(localStorage.getItem(TAB_KEY)).re === true;
  localStorage.removeItem(TAB_KEY);
  tabHear({ id: 'b', slot: 1, re: true });
  o.noLoop = said.length === 2 && !localStorage.getItem(TAB_KEY);
  ACH.d = { a: 1 }; ACH.c = { x: 5, y: 1 }; ACH.k = {}; ACH.n = [];
  achMerge({ d: { a: 9, b: 2 }, c: { x: 3, y: 4 }, k: { gas: 1 }, n: ['a', 'b'] });
  o.ach = JSON.stringify(ACH.d) === '{"a":1,"b":2}' && ACH.c.x === 5 && ACH.c.y === 4 && ACH.k.gas === 1 && ACH.n.join() === 'b';
  quickBest = { p: { g: 'A', avg: 90, n: 3 }, q: { g: 'B', avg: 70, n: 1 } };
  quickMerge({ p: { g: 'B', avg: 80, n: 5 }, q: { g: 'S', avg: 99, n: 1 }, z: { g: 'C', avg: 60, n: 1 } });
  o.quick = quickBest.p.g === 'A' && quickBest.p.n === 5 && quickBest.q.g === 'S' && quickBest.z.g === 'C';
  TRAIN.pass = TRAIN.pass.map((_, i) => (i === 0 ? 1 : 0));
  trainMerge({ pass: [0, 1] });
  o.train = TRAIN.pass.slice(0, 3).join() === '1,1,0';
  return o;
})()`);
check(
  '661. 兩個分頁玩同一格時兩邊都提醒一次；成就、快速戰術成績與訓練過關合併',
  Object.values(t).every((v) => v === true),
  t,
);
