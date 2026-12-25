// 水源部署圖：消防栓狀況與進水方式、水帶從出水口接出、護橋蓋在水帶上並可以移動
'use strict';
const { check, createAppSandbox } = require('./harness.js');

// 一處佔水與攻擊的火場；want：這支栓在這一案的狀況
const SETUP = (want) => `
  S.spawn = 9e9;
  let inc = null;
  for (let i = 0; i < 1500 && !inc; i++) {
    const v = spawnK({ k: 'mfire' }), s = wspSrc(v);
    if (/^hyd/.test(s.kind) && !v.relay && wspFate(v, s) === '${want}' && wmpRoute(v, s.at).length > 4) inc = v;
    else { release(v, 0); S.inc.length = 0; }
  }
  inc.rev = 1;
  const us = S.units.filter((u) => u.st === 'idle' && u.code === '11').slice(0, 4);
  for (const u of us) { u.st = 'work'; u.inc = inc.id; u.crew = 4; u.x = inc.ax; u.y = inc.ay; }
  reindex();
  const s0 = wspSrc(inc), W = wmpOf(inc), o = {};
  const run = (sec) => { for (let t = 0; t < sec * 20; t++) { inc.work = 0; inc.left = 9e3; inc.wrap = 0; step(0.05); S.spawn = 9e9; } };`;

const blk = createAppSandbox({ seed: 6 }).run(`(() => {
  ${SETUP('blk')}
  wspOf(inc).auto = false;
  inc.pol = POL_ST.none;
  for (let i = 0; i < 40 && !s0.chk; i++) run(1);
  o['被車擋住接不了水'] = s0.flt === 'blk' && wspNoUse(s0) && !inc.hooked && wspSupply(inc) === 0;
  o['自動請警察'] = inc.pol !== POL_ST.none;
  inc.pol = POL_ST.going; inc.polT = 1e6;
  const c0 = s0.clrT;
  run(5);
  o['警察沒到不會移車'] = s0.clrT === c0;
  o['圖上說明原因'] = /等警察到場/.test(wmHydWhy(inc, s0.at));
  inc.pol = POL_ST.here;
  run(WS_CLR_T * 0.5);
  o['移車要花時間'] = s0.flt === 'blk' && s0.clrT < c0;
  run(WS_CLR_T);
  o['移走後可以用'] = !s0.flt;
  run(60);
  o['接上水'] = inc.hooked === 1 && wspSupply(inc) > 0;
  // 狀況只看案件與位置；只有地下式會被埋住
  const kinds = {};
  let same = true, bury = true, n = 0;
  for (let id = 1; id < 40; id++) for (const h of S.hyd.slice(0, 60)) {
    const f = wspFate({ id }, { at: h });
    n++;
    if (f) kinds[f] = (kinds[f] || 0) + 1;
    if (f !== wspFate({ id }, { at: h })) same = false;
    if (f === 'bury' && mapHydType(h[0], h[1]) !== 'u') bury = false;
  }
  const bad = Object.values(kinds).reduce((a, v) => a + v, 0) / n;
  o['四種狀況都有'] = ['dry', 'low', 'blk', 'bury'].every((k) => kinds[k]);
  o['比例合理'] = same && bury && Math.abs(bad - WS_FLT_P) < 0.03;
  return { o, kinds };
})()`);
check('204. 消防栓被車擋住：警察到場後花時間移車才能接水；地下式才會被埋住', Object.values(blk.o).every(Boolean), blk);

const inlet = createAppSandbox({ seed: 6 }).run(`(() => {
  ${SETUP('')}
  run(60);
  wmpMirror(inc);
  const l = W.lines[0];
  o['預設自然進水'] = wmpInlet(l) && l.hose === '65' && !s0.hard;
  // 圖上水帶從栓的出水口出來，接到佔水車
  Object.assign(WMU, { box: wmpBox(inc) });
  const px = wmLinePx(inc, l), g = wmHydGeo(l.cells[0], true), u = findUnit(l.to.id), c = wmpAt(inc, u);
  o['從消防栓拉出來'] = px.length >= 2 && Math.hypot(px[0][0] - g.x, px[0][1] - g.y) < WMV.c * 0.25 &&
    Math.hypot(px.at(-1)[0] - wmX(c[0]), px.at(-1)[1] - wmY(c[1])) < 1 && Math.hypot(px[0][0] - px.at(-1)[0], px[0][1] - px.at(-1)[1]) > 2;
  s0.flt = 'low';
  const low = wspSupply(inc);
  o['換硬管'] = wmpInletSet(inc, l) === '' && l.hose === 'hard' && wmpStock(inc).hard[1] === 1;
  o['要執行才算'] = wmpEdited(W) && wmpRun(inc) === '';
  run(60);
  o['加壓抽水水較多'] = s0.hard === 1 && wspSupply(inc) > low;
  o['水帶長度不變'] = s0.m === wspM(s0.d);
  wmpInletSet(inc, l);
  o['換回自然進水'] = l.hose === '65' && wmpRun(inc) === '';
  run(60);
  o['水量回到原來'] = !s0.hard && Math.abs(wspSupply(inc) - low) < 1;
  const keep = u.code;
  u.code = '16';
  o['沒有硬管的車不行'] = /沒有硬管/.test(wmpInletSet(inc, l)) && l.hose === '65';
  u.code = keep;
  return o;
})()`);
check('205. 進水方式：自然進水用一般水帶，加壓抽水要有硬管的車停在栓旁', Object.values(inlet).every(Boolean), inlet);

const ramp = createAppSandbox({ seed: 6 }).run(`(() => {
  ${SETUP('')}
  run(60);
  Object.assign(WMU, { on: true, id: inc.id });
  wmpMirror(inc);
  // 讓一台車的路線橫越水帶
  const cs = wmpCrossings(inc), cr = cs.find((v) => v.need <= 4), W0 = W.lines;
  o['找得到橫越處'] = !!cr && cr.pts.length > 0;
  const [cx, cy] = cr.at, n = DIR.map(([a, b]) => [cx + a, cy + b]).find((p) => wmpLanes(K(p[0], p[1])) && wmpHit(inc, -1, p, cr.at));
  const late = S.units.find((u) => u.st === 'idle' && u.code === '61');
  Object.assign(late, { st: 'go', inc: inc.id, x: n[0], y: n[1], path: [[cx, cy]] });
  const due = () => wmpCrossings(inc).find((v) => wmpSameC(v.at, cr.at));
  o['知道有車要過'] = due().cars.includes(late.id) && /鋪護橋/.test(wmLinesHTML(inc));
  o['沒護橋要拆水帶'] = wmpHit(inc, late.id, n, cr.at).t === 'hose';
  const [x, y] = cr.pts[0];
  o['放錯地方不收'] = wmpSnapRamp(inc, x + 30, y) !== '' && !W.ramps.length;
  o['一次鋪滿整條路'] = wmpSnapRamp(inc, x + 0.3, y + 0.2) === '' && due().have === Math.min(cr.need, wmpStock(inc).ramp[0]);
  o['吸到水帶上'] = wmpSameC(W.ramps[0], cr.at);
  const before = W.ramps[0].slice(0, 3).join();
  o['搬到空地會放回原位'] = wmpMoveRamp(inc, W.ramps[0], x + 30, y) !== '' && W.ramps[0].slice(0, 3).join() === before;
  const to = cs.find((v) => v !== cr && Math.hypot(v.pts[0][0] - x, v.pts[0][1] - y) > 1.3);
  if (to) {
    o['可以搬到另一處'] = wmpMoveRamp(inc, W.ramps[0], to.pts[0][0], to.pts[0][1]) === '' && W.ramps.length === 1 && !wmpSameC(W.ramps[0], cr.at);
    wmpMoveRamp(inc, W.ramps[0], x, y);
  }
  W.ramps[0][2] = cr.need;
  for (let t = 0; t < 200 && late.path.length; t++) { step(0.05); S.spawn = 9e9; inc.work = 0; inc.left = 9e3; }
  o['壓過去不斷水'] = W.ramps[0][3] === 1 && !(wspOf(inc).open > 0) && inc.hooked === 1;
  // 沒有人看著的案件照舊，不擋車
  WMU.on = false;
  o['沒人看的案件不擋車'] = wmpLiveOf(inc) === null;
  return o;
})()`);
check('206. 水帶護橋：蓋在水帶橫越車道的地方、可以搬動，車壓過去不斷水', Object.values(ramp).every(Boolean), ramp);
