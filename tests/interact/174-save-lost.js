// 存檔保護：讀不出來的格子不當成空白、存不進去要提醒；火警現場的救護車不說水線的事
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  titleStart('cont', 1);
  saveWrite(saveSnapshot(), 1);
  const good = localStorage.getItem(saveKey(1));
  // 第 1 格損壞、第 2 格是較新版本存的：標出原因，不是空白
  localStorage.setItem(saveKey(1), good.slice(0, 900));
  const nv = JSON.stringify({ ...JSON.parse(good), v: SAVE_VER + 1 });
  localStorage.setItem(saveKey(2), nv);
  const h = saveHTML(true);
  o.shown = h.includes('存檔內容損壞') && h.includes('存檔版本不符') && ['raw:1', 'raw:2', 'del:1'].every((k) => h.includes('data-save="' + k + '"'));
  o.empty = !saveBad(3) && !h.includes('raw:3') && h.split('空白').length === 3;
  // 開新局跳過這兩格
  titleOpen('new', true);
  titleAct('start:cont');
  o.slot = saveSlot;
  saveAuto();
  o.kept = localStorage.getItem(saveKey(2)) === nv && !saveBad(3) && !!saveRead(3);
  // 其餘都滿：問要放哪一格時也列出來
  saveWrite(saveSnapshot(), 4);
  titleOpen('new', true);
  titleAct('start:cont');
  o.ask = TITLE.v === 'slot' && titleSlotsHTML().includes('讀不出來') && titleSlotsHTML().split('data-tt="slot:').length === 5;
  titleClose();
  // 讀不出來的格子也刪得掉
  saveAction('del:1'); saveAction('confirm');
  o.del = !localStorage.getItem(saveKey(1));
  return o;
})()`);
check(
  '641. 讀不出來的存檔標出原因、可匯出與刪除，開新局不會蓋掉',
  r.shown && r.empty && r.slot === 3 && r.kept && r.ask && r.del,
  r,
);

const w = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {}, real = localStorage.setItem, n = () => document.querySelectorAll('.toast, .ui-toast').length, said = [];
  titleStart('cont', 1);
  const t0 = uiToast;
  uiToast = (a) => said.push(a);
  saveAuto();
  o.quiet = !said.length;
  localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  saveAuto(); saveAuto();
  o.once = said.length === 1 && /自動存檔/.test(said[0]);
  localStorage.setItem = real;
  saveAuto();
  localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  saveAuto();
  o.again = said.length === 2;
  localStorage.setItem = real;
  uiToast = t0;
  return o;
})()`);
check('651. 自動存檔寫不進去會提醒一次，恢復後再失敗會再提醒', w.quiet && w.once && w.again, w);

const c = createAppSandbox({ seed: 7 }).run(`(() => {
  S.spawn = S.dspawn = 9e9;
  let inc;
  for (let i = 0; i < 400 && !(inc && inc.k === 'grassfire'); i++) inc = spawn({ k: 'grassfire' });
  S.inc = [inc];
  const am = S.units.find((u) => isAmb(u) && u.st === 'idle');
  send(inc, am);
  for (let i = 0; i < 30000 && onScene(inc).length < 1; i++) step(0.05);
  const n0 = inc.log.length;
  for (let i = 0; i < 20000 && S.inc.includes(inc); i++) step(0.05);
  const own = inc.log.slice(n0).filter((l) => String(l.s).includes(am.cs));
  return { n: own.length, wet: own.filter((l) => /水線守住|水線持續|持續射水|持續出水|離開水帶/.test(l.s)).map((l) => l.s).slice(0, 3) };
})()`);
check('652. 火警現場只有救護車時，不會回報水線守住、持續出水', c.n > 5 && !c.wet.length, c);
