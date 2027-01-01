// 水源部署圖右側：供水操作都在圖裡，側欄只留精簡狀態；兩張圖放大時車輛不變形
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const r = createAppSandbox({ seed: 6 }).run(`(() => {
  S.spawn = 9e9;
  let inc = null;
  for (let i = 0; i < 900 && !inc; i++) {
    const v = spawnK({ k: 'mfire' }), s = wspSrc(v);
    if (/^hyd/.test(s.kind) && !v.relay && wspAlts(v).filter((a) => a !== s && /^hyd/.test(a.kind) && !wspNeedRelay(a)).length >= 2) inc = v;
    else { release(v, 0); S.inc.length = 0; }
  }
  inc.rev = 1;
  const us = S.units.filter((u) => u.st === 'idle' && u.code === '11').slice(0, 6);
  for (const u of us) { u.st = 'work'; u.inc = inc.id; u.crew = 4; u.x = inc.ax; u.y = inc.ay; }
  reindex();
  for (const x of wspAlts(inc)) x.chk = 1;
  const run = (sec) => { for (let t = 0; t < sec * 20; t++) { inc.work = 0; inc.left = 9e3; inc.wrap = 0; step(0.05); S.spawn = 9e9; } };
  run(40);
  const o = {}, w = () => wspOf(inc);
  // 側欄：摘要與開圖按鈕，沒有操作
  const brief = wspBriefHTML(inc, 0, 2);
  o['側欄精簡'] = brief.includes('data-wmap') && brief.includes('供水正常') && !/data-t?wsp=|技術細節/.test(brief);
  // 圖的右側：操作都在，沒有開圖按鈕
  const h = wmSideHTML(inc);
  o['右側有全部操作'] = ['data-wmop="s', 'data-wmop="d"', 'data-wmop="u"', '技術細節', '車上水箱', '水線'].every((k) => h.includes(k));
  o['右側沒有開圖按鈕'] = !h.includes('data-wmap');
  o['編號對得上'] = wspCands(inc).every((s, i) => h.includes('data-wmop="s' + s.id + '">' + wspMark(i)));
  // 改接
  const to = wspCands(inc).find((s) => !wspNeedRelay(s));
  wmOp(inc, 's' + to.id);
  o['可以改接'] = wspSrc(inc) === to;
  run(40);
  // 沒動過圖：加開走自動的鏈；配置過之後，加開的水源畫到圖上並直接鋪設
  wmpMirror(inc);
  wmpOf(inc).lines.at(-1).off[0] = [0.1, 0.1];
  wmpRun(inc);
  run(40);
  const n = wmpOf(inc).lines.length;
  wmOp(inc, 'd');
  o['加開的畫到圖上'] = w().chains.length === 2 && !!w().chains[1].ids && wmpOf(inc).lines.length > n && !wmpEdited(wmpOf(inc)) && inc.hooked === 1;
  // 圖上還有沒執行的改動：只畫上去，等玩家執行
  wmpOf(inc).lines[0].off[0] = [0.11, 0.1];
  const m = wmOp(inc, 'd');
  o['有改動就等執行'] = w().chains.length === 2 && (m.includes('執行') || m.includes('沒有'));
  // 「執行改動」跟其他按鈕同一組，說明文字在按鈕那一排之前，不會把它擠到下一排
  WMU.html = '';
  wmTray(inc);
  const tray = WMU.html, act = tray.indexOf('class="wmact"');
  o['執行改動不被說明擠走'] = act > 0 && tray.indexOf('data-wm="run"') > act && tray.indexOf('class="wmsay"') < tray.indexOf('class="wmrow"') && !tray.slice(act).includes('<span');
  // 訓練案不能開圖：側欄維持整張卡
  inc.train = 1;
  o['訓練案照舊'] = /data-wsp="d"/.test(wspBriefHTML(inc, 0, 2));
  delete inc.train;
  return o;
})()`);
check('202. 水源部署圖：供水狀態與操作都在圖的右側，側欄只留摘要', Object.values(r).every(Boolean), r);

const zoom = createAppSandbox({ seed: 5 }).run(`(() => {
  S.spawn = 9e9;
  let inc = null;
  for (let i = 0; i < 60 && !inc; i++) {
    const v = spawnK({ k: 'pileup' });
    auto(v); reindex();
    for (let t = 0; t < 8000 && !v.rev; t++) { step(0.05); S.spawn = 9e9; }
    tacOpen(v);
    if (v.tac && v.tac.traf && v.tac.traf.rd) inc = v;
  }
  TAC.road = true; TAC.rv = null;
  tacRoadAuto(inc, inc.tac);
  tW = 1100; tH = 400;
  const o = {}, B = inc.tac, T = B.traf, geo = () => tacRoadGeo(T.rd, T.up, tW, tH), g = document.createElement('canvas').getContext('2d');
  const car = () => {
    tacRoadDraw(g, tW, tH, inc, B, 1);
    const h = TAC.rdHits.filter((x) => x.t === 'veh' && x.id !== 'tma')[0];
    return h.w / h.h;
  };
  // 道路現場平時就在道路畫布上：只有拖曳車輛時才放慢成 1:2
  paused = false; tacPaceTick();
  const free = TAC.spd;
  tacRoadView(T.rd, tW).drag = { id: 1, mv: 1 }; tacPaceTick();
  o['拖曳車輛時 1:2'] = TAC.spd === TAC_PACE.hold && free !== TAC_PACE.hold;
  TAC.rv.drag = null;
  while (TAC.rv === null || TAC.rv.s < 8) { geo(); tacRoadZoom(inc, 1.3); }
  const r = [car()], x = tW / 3, y = tH / 2, m = geo().mx(x), l0 = geo().lw;
  tacRoadZoom(inc, 1.3, x, y);
  o['滑鼠下的位置不動'] = Math.abs(geo().mx(x) - m) < 0.01;
  o['車道一起變寬'] = geo().lw > l0 * 1.2;
  r.push(car());
  for (let i = 0; i < 9; i++) tacRoadZoom(inc, 1.3, x, y);
  r.push(car());
  o['車輛長寬比不變'] = r.every((v) => Math.abs(v - r[0]) < 0.05);
  o['放到最大'] = TAC.rv.s === TAC_RD_ZMAX && geo().over;
  tacRoadPan(inc, 0, -9999); const t0 = geo().top; tacRoadPan(inc, 0, 9999); const t1 = geo();
  o['上下看得到兩側'] = t0 >= 100 && t1.bot <= tH - 40;
  return { o, r };
})()`);
check('203. 道路配置圖：放大時車道與車輛長寬一起變，可以上下移動', Object.values(zoom.o).every(Boolean), zoom);
