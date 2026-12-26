// 第二輪試玩修正：補水找不到路、缺水求援、走廊受困者、結束畫面讀檔、施政目標打勾
'use strict';
const { check, createAppSandbox } = require('./harness');

const w = createAppSandbox({ seed: 1 }).run(`(() => {
  TRAIN.pass = TRAIN.pass.map(() => true);
  S.spawn = 1e9;
  const o = { fill: 0, blocked: 0, ok: 0, big: true };
  // 1) 最近的消防栓大車到不了時，改去下一支（拿掉農地、魚塭旁的栓，才有夠多要補水的案件）
  S.hyd = S.hyd.filter((h) => TR[K(h[0], h[1])] !== 5 && TR[K(h[0], h[1])] !== 6);
  const u = S.units.find((q) => q.code === '61');
  const x0 = u.x, y0 = u.y;
  for (let n = 0; n < 4000 && o.blocked < 4; n++) {
    const i = spawn({ k: 'grassfire' });
    S.inc = [];
    if (!i || wspSrc(i).kind !== 'fill') continue;
    o.fill++;
    u.x = i.ax; u.y = i.ay; u.noFillT = 0;
    const near = [...S.hyd].sort((a, b) => Math.abs(a[0] - u.x) + Math.abs(a[1] - u.y) - Math.abs(b[0] - u.x) - Math.abs(b[1] - u.y))[0];
    if (chase(field(near[0], near[1], 1), u)) continue;
    o.blocked++;
    const r = refillPath(u);
    if (r) {
      o.ok++;
      const e = r.p.length ? r.p[r.p.length - 1] : [u.x, u.y];
      if (e[0] !== r.h[0] || e[1] !== r.h[1]) o.big = false;
    }
  }
  u.x = x0; u.y = y0;
  return o;
})()`);
// 2) 各用一座新城市，車輛都在隊
const dry = (kind, n) =>
  createAppSandbox({ seed: 1 }).run(`(() => {
  TRAIN.pass = TRAIN.pass.map(() => true);
  S.spawn = 1e9;
  // 2) 只派幫浦車、附近沒有消防栓：水用完後現場請求水庫車，同意後補上並結案
  const run = (kind, n) => {
    let i = null;
    for (let k = 0; k < 400 && !i; k++) {
      const x = spawn({ k: 'grassfire' });
      S.inc = [];
      if (x && wspSrc(x).kind === kind && (kind === 'fill' || wspChain(x).n > n)) i = x;
    }
    if (!i) return null;
    for (const q of S.units) if (q.inc) q.inc = null;
    S.inc = [i];
    reindex();
    S.cc.dispOn = false;
    for (let k = 0; k < 120; k++) step(0.1);
    const ps = S.units
      .filter((q) => q.st === 'idle' && ['11', '12', '16'].includes(q.code))
      .sort((a, b) => Math.hypot(a.x - i.x, a.y - i.y) - Math.hypot(b.x - i.x, b.y - i.y));
    for (const q of ps.slice(0, n)) send(i, q);
    const ask = [];
    let k = 0;
    for (; k < 16000 && S.inc.includes(i); k++) {
      step(0.1);
      S.spawn = 1e9;
      if (i.req) {
        if (/水箱見底/.test(i.req.s)) ask.push(i.req.c);
        answer(i, true, false);
      }
    }
    return { ask, done: !S.inc.includes(i) && !/逾時/.test(msg), t: k / 10 };
  };
  return run('${kind}', ${n});
})()`);
w.tank = dry('fill', 2);
w.chain = dry('hyd2', 1);
check('100a. 最近的消防栓大車到不了時，水庫車改去下一支到得了的', w.blocked >= 3 && w.ok === w.blocked && w.big, w);
check(
  '100b. 附近沒有消防栓又沒派水庫車：水用完後現場請求水庫車，同意後結案',
  w.tank && w.tank.ask[0] === '61' && w.tank.done,
  w.tank,
);
check(
  '100c. 離消防栓太遠、幫浦車湊不滿供水鏈：現場請求增派幫浦車，同意後結案',
  w.chain && w.chain.ask[0] === '11' && w.chain.done,
  w.chain,
);

const h = createAppSandbox({ seed: 5 }).run(`(() => {
  TRAIN.pass = TRAIN.pass.map(() => true);
  S.spawn = 1e9;
  const o = {};
  const i = spawn({ k: 'mfire' });
  S.inc = [i];
  i.dl = i.left = 1e6;
  sendLv(i, 2);
  arrSend(i);
  auto(i);
  for (let t = 0; t < 6000 && !i.rev; t++) step(0.1);
  tacOpen(i);
  const B = i.tac;
  B.sop = 0;
  for (let t = 0; t < 600; t++) step(0.1);
  // 火滅、房間都搜過，走廊還有一個沒人發現的人
  for (const x of B.cells) {
    x.h = 0; x.emb = 0; x.vic = 0; x.hid = 0; x.v = 0;
    if (x.ty === 'room') x.sl = 2;
  }
  B.civs = [];
  const c = B.cells.find((x) => x.f === 0 && x.ty !== 'room' && x.ty !== 'stair');
  o.none = tacHallVic(B).length;
  c.vic = 1; c.srch = 0; c.rep = 0;
  B.vtot = B.resc + B.lost + 1;
  const q = B.sq.find((x) => x.task === 'idle' && !x.down && !tacIn(x) && x.ty === 'pump');
  const s = tacSuggest(i, B, q);
  o.sug = s && [s[0], s[1] === c.f, s[2] === c.c];
  B.out = 1;
  o.txt = tacFinishHTML(i, B);
  B.out = 0;
  o.txt = /有人倒臥/.test(o.txt);
  o.sent = tacFinishGo(i, B, 'search');
  o.tgt = B.sq.some((x) => x.task === 'search' && x.tf === c.f && x.tc === c.c);
  for (let t = 0; t < 1800 && B.cells.some((x) => x.vic > 0); t++) step(0.1);
  o.left = B.cells.reduce((a, x) => a + x.vic, 0);
  // 還有房間沒搜過時不提前透露
  c.vic = 1;
  B.cells.find((x) => x.ty === 'room').sl = 0;
  o.hush = tacHallVic(B).length;
  return o;
})()`);
check(
  '100d. 房間都搜過後走廊還有人倒臥：建議與「派閒置小組」會去帶出，還沒搜完時不透露',
  h.none === 0 && String(h.sug) === 'search,true,true' && h.tgt && h.left === 0 && h.hush === 0,
  h,
);

const e = createAppSandbox({ seed: 3 }).run(`(() => {
  const o = {};
  termEnsure().y.goals[0] = 'arr';
  const gs = hqTermHTML();
  o.day1 = /案件不足 \\/ 目標 ≥ 70%(?! ✓)/.test(gs);
  S.over = true;
  o.empty = !detailHTML().includes('data-save="load') && detailHTML().includes('id="rs"');
  S.over = false;
  S.day = 9;
  saveWrite(saveSnapshot(), 2);
  S.rep = 0;
  S.over = true;
  o.btn = detailHTML().includes('data-save="load:2"');
  saveAction('load:2');
  o.ask = detailHTML().includes('data-save="confirm"');
  saveAction('confirm');
  o.back = !S.over && S.day === 9 && S.rep > 0;
  return o;
})()`);
check('100e. 結束畫面可以讀取存檔接回進度，沒有存檔時只有重新開始', e.empty && e.btn && e.ask && e.back, e);
check('100f. 案件不足的施政目標不打勾', e.day1, e);

const m = createAppSandbox({ seed: 3 }).run(`(() => {
  const o = {}, w0 = cw, h0 = ch, t = { x: SPOT[3].p[0], y: SPOT[3].p[1] };
  const fin = () => Number.isFinite(zoom) && Number.isFinite(cam.x) && Number.isFinite(cam.y);
  const mid = () => Math.abs((t.x + 0.5) * cell() - cam.x - cw / 2) < 2 && Math.abs((t.y + 0.5) * cell() - cam.y - ch / 2) < 2;
  const go = (f) => {
    cw = ch = 0;
    f(t);
    flyStep(1000); flyStep(1100); flyStep(9000);
    const hid = fin();
    cw = 390; ch = 700;
    flyResume();
    flyStep(10000); flyStep(10100); flyStep(19000);
    return hid && fin() && mid() && !flyWait;
  };
  o.fly = go(flyTo);
  o.center = go(center);
  cw = w0; ch = h0;
  return o;
})()`);
check('100g. 手機在別的分頁點案件：地圖座標不會壞掉，切回來時停在那件案件', m.fly && m.center, m);
