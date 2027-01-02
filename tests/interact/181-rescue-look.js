// 救助現場俯視圖：怪手的動作與停放位置、人孔、列車、貨輪、人群等新畫法；只影響畫面，不動模擬
'use strict';
const { check, createAppSandbox } = require('./harness');

const a = createAppSandbox({ seed: 8 }).run(`(() => {
  const o = {}, g = $('tcv').getContext('2d');
  // 挖一輪：手臂先收、裝了料才迴轉，倒完轉回來；頭尾接得上
  const N = 90, ps = Array.from({ length: N + 1 }, (_, i) => excPose((i / N) * 9, 9));
  o.pose = ps.every((p, i) => !i || Math.abs(p.sw - ps[i - 1].sw) < 0.15 && Math.abs(p.k - ps[i - 1].k) < 0.05)
    && ps.some((p) => p.sw > 0.99 && p.load) && ps.every((p) => p.sw >= 0 && p.sw <= 1 && p.k > 0.7 && p.k <= 1);
  const open = (k, ok) => {
    for (let i = 0; i < 300; i++) {
      S.inc.length = 0;
      const c = spawn({ k });
      if (!c || c.k !== k) continue;
      sendLv(c, 2); reindex(); auto(c);
      let n = 0; while (!c.rev && n < 20000) { step(0.05); n++; }
      tacInit(c);
      if (!ok || ok(c.tac)) return c;
    }
    return null;
  };
  // 停放位置：建物壓在靠邊的瓦礫上；露天現場在車道或同一格裡，不在別人的屋頂上
  for (const k of ['collapse', 'crane', 'slide']) {
    const inc = open(k, (T) => T.cells.some((x) => x.rub && x.f === T.bf)), B = inc.tac;
    tacOpen(inc);
    TAC.pl = { w: 1130, h: 720 };
    tW = 1130; tH = 720;
    const G = tacGeo(B);
    o['at_' + k] = B.cells.filter((x) => x.rub && x.f === B.bf).every((x) => {
      const p = tacExcAt(G, B, [x.f, x.c]), q = G.r(x.c),
        inR = (r) => p.x >= r[0] - 1 && p.x <= r[0] + r[2] + 1 && p.y >= r[1] - 1 && p.y <= r[1] + r[3] + 1;
      return Number.isFinite(p.x + p.y) && Math.hypot(p.x - p.tx, p.y - p.ty) > G.t * 0.15
        && (!B.out || inR(q) || B.L.N.some((n) => n.ty === 'hall' && inR(G.r(n.c))));
    });
    const x = B.cells.find((y) => y.rub && y.f === B.bf);
    const st = RNG_ST, car = skyCar, hs = [];
    skyCar = (...v) => { hs.push(v[4]); car(...v); }; // 車高要在受光表裡，否則夜間被車燈照到會出錯
    for (const act of ['dig', 'go', '']) {
      B.exc = { on: 1, at: 0, f: x.f, c: x.c, to: act ? [x.f, x.c] : null, act, t: 2, n: 2 };
      for (const T of [0.5, 3, 5, 7]) tacExcDraw(g, G, B, B.bf, T);
    }
    skyCar = car;
    o['lit_' + k] = hs.length > 0 && hs.every((h) => !!SKY_ROOF[h]);
    o['rng_' + k] = RNG_ST === st;
    // 道路畫布也要看得到怪手
    if (k === 'slide') {
      const old = g.fillText, seen = [], sq = B.sq;
      B.sq = []; // 只看怪手，小組與車輛由 127 驗證
      g.fillText = (t) => seen.push(t);
      B.exc = { on: 1, at: 0, f: x.f, c: x.c, to: [x.f, x.c], act: 'dig', t: 2, n: 2 };
      tacRsPeople(g, inc, B, G, 1);
      g.fillText = old;
      B.sq = sq;
      o.road = !!G.rs && seen.includes('營建義消');
    }
    tacClose();
  }
  // 其他救助現場：每一格都畫得出來，座標正常，狀態改變（送風、斷電、清除、拆解）也畫得出來
  for (const k of ['train', 'transit', 'derail', 'holdgas', 'cranehit', 'sewer', 'tree', 'powerline', 'crowd', 'hazmat']) {
    const inc = open(k), B = inc.tac;
    tacOpen(inc);
    TAC.pl = { w: 1130, h: 720 };
    tW = 1130; tH = 720;
    const G = tacGeo(B), r0 = RNG_ST, bad = [], keep = {};
    for (const f of ['translate', 'moveTo', 'lineTo', 'arc', 'fillRect', 'ellipse']) {
      keep[f] = g[f];
      g[f] = (...v) => { if (v.some((q) => typeof q === 'number' && !Number.isFinite(q))) bad.push(f); };
    }
    for (const on of [0, 1]) {
      B.ppv = on; B.pwOn = on; B.treeClr = on; if (B.eod) B.eod.disarmed = on;
      for (const n of B.L.N) tacYardCell(g, G, B, n, tacCel(B, 0, n.c), G.r(n.c));
    }
    Object.assign(g, keep);
    o['cell_' + k] = !bad.length && RNG_ST === r0;
    tacClose();
  }
  return o;
})()`);
check(
  '664. 救助現場俯視圖：怪手動作連貫、停在瓦礫邊或車道上，各種現場都畫得出來，不動模擬亂數',
  Object.values(a).every(Boolean),
  a,
);
