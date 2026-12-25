// 全部收起與取消改動不動現場的護橋、改接先提醒再確定、讓車通過時的標題、按完說清楚做了什麼
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 40 }).run(`(() => {
  const o = {};
  const adv = (v, sec) => { for (let t = 0; t < sec * 20; t++) { S.spawn = 9e9; v.work = 0; v.left = 9e3; v.wrap = 0; step(0.05); } };
  let a = null;
  for (let i = 0; i < 3000 && !a; i++) {
    S.inc.length = 0;
    const v = spawnK({ k: 'mfire' }), s = wspSrc(v);
    if (/^hyd/.test(s.kind) && !wspFate(v, s) && v.relay === 1 && wspAlts(v).some((x) => x.id && /^hyd/.test(x.kind) && !wspFate(v, x) && x.m < 500)) a = v;
    else release(v, 0);
  }
  a.rev = 1;
  for (const u of S.units.filter((u) => u.st === 'idle' && u.code === '11').slice(0, 6)) { u.st = 'work'; u.inc = a.id; u.crew = 4; u.x = a.ax; u.y = a.ay; }
  reindex();
  adv(a, 40);
  wmpMirror(a);
  Object.assign(WMU, { on: true, id: a.id, box: wmpBox(a) });
  const W = wmpOf(a), at = W.lines.at(-1).cells[0];

  // 自動接的線：收起再取消，護橋還在
  W.ramps = [[at[0], at[1], 1]];
  WM_BTN.clear(a);
  const kept = W.ramps.length === 1 && !W.lines.length;
  WM_BTN.undo(a);
  wmpMirror(a);
  o['自動的護橋還在'] = kept && W.ramps.length === 1 && W.lines.length > 0;

  // 自己接的線也一樣
  W.lines[0].off[0][0] += 0.05;
  o['執行後護橋還在'] = wmpRun(a) === '' && W.ramps.length === 1;
  adv(a, 40);
  WM_BTN.clear(a);
  WM_BTN.undo(a);
  o['自己接的護橋還在'] = W.ramps.length === 1 && !wmpEdited(W);
  // 真的拆掉水帶，護橋才收回車上
  const L = W.live.lines;
  wmpRampKeep(W, []);
  o['沒有水帶就收回'] = !W.ramps.length && L.length > 0;

  // 讓車通過：標題不寫送水中 0
  Object.assign(wspOf(a), { burst: 0, clog: 0, open: 3 });
  const st = wmState(a, W);
  o['讓車通過的標題'] = /暫時斷水/.test(st) && !/送水中/.test(st);
  wspOf(a).open = 0;

  // 改接：第一次只提醒
  const s = wspAlts(a).find((x) => x.id && x.id !== wspSrc(a).id && /^hyd/.test(x.kind) && !wspFate(a, x) && x.m < 500), q = inflowOf(a), ids = JSON.stringify(wspChain(a).ids);
  const n1 = wmOp(a, 's' + s.id);
  o['改接先提醒'] = /斷水約/.test(n1) && inflowOf(a) === q && JSON.stringify(wspChain(a).ids) === ids;
  o['別的按鈕不算確定'] = !wmSure('auto');
  const n2 = wmOp(a, 's' + s.id);
  o['再按才改接'] = /^改接/.test(n2) && !/再按/.test(n2) && wspSrc(a).id === s.id && !a.hooked;

  // 按完說清楚
  o['大轉小'] = /大轉小/.test(wmOp(a, 'w')) && /改回/.test(wmOp(a, 'w'));
  o['自來水公司'] = /自來水公司/.test(wmOp(a, 'u'));
  return o;
})()`);
check(
  '212. 收起與取消改動不動現場的護橋，改接先提醒斷水，讓車通過與按鈕的說明寫清楚',
  Object.values(r).every(Boolean),
  r,
);
