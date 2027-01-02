// 2027-01-02：匯入存檔的內容檢查：文字裡的 HTML 符號、損壞的欄位、套用失敗時回到原進度；正常存檔一字不差
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 4 }).run(`(() => {
  const o = {}, copy = (x) => JSON.parse(JSON.stringify(x));
  for (let i = 0; i < 4000; i++) { step(0.05); if (i % 50 === 0) { reindex(); for (const inc of S.inc) if (!onScene(inc).length) auto(inc); } }
  const base = saveSnapshot(), chk = (f) => { const v = copy(base); f(v); return saveCheck(v); };
  const same = copy(base);
  o.same = saveCheck(same) === '' && JSON.stringify(same) === JSON.stringify(base);
  const v = copy(base), P = '<b title="x">\\'&\`';
  v.units[0].cs += P; v.s.note = { ['k' + P]: [P] };
  v.s.bad = JSON.parse('{"__proto__":{"zz":1},"constructor":1,"ok":2}');
  o.clean = saveCheck(v) === '' && !/[<>'&\`]|\\\\"/.test(JSON.stringify(v)) && JSON.stringify(v.s.bad) === '{"ok":2}';
  let deep = {}; for (let i = 0; i < 20000; i++) deep = { d: deep };
  o.bad = [
    (x) => (x.s.nst = '<i>'), (x) => (x.s.nst = 9999), (x) => (x.s.money = 'x'), (x) => (x.s.rep = null), (x) => (x.s.day = Infinity),
    (x) => (x.uid = 1e300), (x) => (x.units = [null]), (x) => (x.units[0].si = 'length'), (x) => { x.v = 1; x.units = {}; }, (x) => (x.s.deep = deep),
  ].map((f) => chk(f)).every(Boolean);
  const br = copy(base); br.units[0].code = 'constructor';
  o.code = saveApply(br) === '' && S.units.length === base.units.length - 1;
  TITLE.on = false;
  saveApply(copy(base));
  S.money = 4321;
  const ix = reindex; let n = 0;
  reindex = () => { if (!n++) throw new Error('壞檔'); return ix(); };
  const err = saveLoad(copy(base), 0, '匯入的存檔');
  reindex = ix;
  o.back = !!err && S.money === 4321 && !S.side && S.units.length === base.units.length;
  // 匯入的存檔自動存到空格，不蓋掉自己的；四格都滿時先提醒
  for (const i of [1, 2, 3, 4]) localStorage.removeItem(saveKey(i));
  saveSetSlot(1); saveWrite(base, 1);
  saveLoadConfirm(copy(base), '匯入的存檔');
  const note = savePendHTML(), mine = localStorage.getItem(saveKey(1)); savePend = null;
  const bad = saveLoad(copy(base), 0, '匯入的存檔');
  S.side = ''; saveAuto();
  o.slot = note.includes('空白的第 2 格') && !bad && saveSlot === 2 && !!saveRead(2) && localStorage.getItem(saveKey(1)) === mine;
  for (const i of [3, 4]) saveWrite(base, i);
  saveLoadConfirm(copy(base), '匯入的存檔');
  o.full = savePendHTML().includes('蓋掉第 2 格'); savePend = null;
  saveLoadConfirm(copy(base), '第 1 格存檔', 1);
  o.own = !/自動存到|蓋掉/.test(savePendHTML()); savePend = null;
  return o;
})()`);
check(
  '645. 匯入存檔：正常存檔不變；HTML 符號換成全形；壞掉的欄位拒收；套用失敗回到原進度；自動存到空格',
  Object.values(r).every(Boolean),
  r,
);

{
  const q = createAppSandbox({ seed: 4 }).run(`(() => {
    globalThis.navigator ||= { userAgent: '' };
    const at = 'file:///C:/Users/someone/Downloads/game%20(1)/dist/app.bundle.js:12:3';
    inspErr({ message: '壞了 ' + at, stack: 'Error\\n    at step (' + at + ')\\n    at loop (' + at + ')' }, 'window');
    const t = JSON.stringify(inspReport()), old = JSON.parse(inspBase(JSON.stringify([{ m: 'x', st: 'at a (' + at + ')\\n at b (' + at + ')' }, { m: 'y' }])));
    return { hide: !/someone|file:/.test(t), keep: INSP.err[0].where.includes('step (app.bundle.js:12:3)'), lines: INSP.err[0].st.split('\\n').length === 3,
      old: old.length === 2 && old[0].st === 'at a (app.bundle.js:12:3)\\n at b (app.bundle.js:12:3)' };
  })()`);
  check('646. 督察報告只留程式檔名，不帶電腦上的資料夾路徑', Object.values(q).every(Boolean), q);
}
