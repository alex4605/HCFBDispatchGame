// 路中人孔（rd.st 6）、吊臂倒向公共道路（rd.st 7）、隧道火警（rd.st 8）的單一道路畫布：
// 人孔下方的管道畫成路面下方的剖面；工地那一排接在道路旁；隧道把山體剖開，兩端洞口接一般道路。全部只影響畫面。
'use strict';

/** 依場區與版面決定 rd.st；不是道路現場的回傳 0 @param {any} B */
function tacRsStN(B) {
  const y = B.T && B.T.yard,
    v = B.L.var || '';
  if (y === 'pit') return v === 'road' ? 6 : 0;
  if (y === 'csite') return v === 'road' ? 7 : 0;
  if (y === 'tunnel') return 8;
  return TAC_RS_STN[v] || 0;
}
/** 道路斷面：隧道是同向兩車道，另外兩種是路肩加雙向各一車道 @param {number} st */
const tacRsYdLayout = (st) => {
  const t = st === 8;
  return { ln: t ? 2 : 1, opp: t ? 0 : 1, shd: t ? 0 : 1, wk: t ? [0, 1] : [0], wv: [] };
};
/** 店面或工地離路緣多遠（人行道） @param {any} R */
const tacRsYdWalk = (R) => Math.min(24, R.lw * 0.9);

/** 各排在畫面上的上下緣 @param {any} B @param {any} R tacRoadGeo */
function tacRsYdBands(B, R) {
  const st = B.traf.rd.st,
    lw = R.lw,
    wk = tacRsYdWalk(R),
    at = (/** @type {number} */ l) => [R.ly(l) - lw / 2, R.ly(l) + lw / 2],
    Y =
      st === 6
        ? [at(-1), at(0), [R.bot + wk + lw * 0.3, R.bot + wk + lw * 2.1]]
        : st === 7
          ? [[R.top - wk - lw * 0.9, R.top - wk], [at(-1)[0], at(0)[1]], at(1), [R.bot + wk, R.bot + wk + lw * 1.15]]
          : [[R.top - lw * 1.1, R.top - lw * 0.42], [R.top - lw * 0.42, R.top], at(0), at(1)];
  return tacRsSlRows(B).map((r, i) => ({ ...r, y0: Y[i][0], y1: Y[i][1] }));
}
/** 我方車輛不能停上去的範圍：打開的人孔、倒下的吊車與被壓的車、整座隧道 @param {any} B */
function tacRsYdObst(B) {
  const rd = B.traf.rd;
  if (rd.st === 8) return [0, 1].map((ln) => ({ x: 0, h: rd.Z + 1, ln }));
  const c = B.L.N.filter((/** @type {any} */ n) =>
      rd.st === 6 ? n.hole : tacRsSlRow(B, n) === 1 && /^(car|crane)$/.test(n.kind || ''),
    ).map((/** @type {any} */ n) => tacRdWreckBase(B, { c: n.c, l: 0 })),
    a = Math.min(...c.map((/** @type {any} */ o) => o.x - o.h)) - 1,
    b = Math.max(...c.map((/** @type {any} */ o) => o.x + o.h)) + 1;
  return (rd.st === 6 ? [0] : [-1, 0]).map((ln) => ({ x: (a + b) / 2, h: (b - a) / 2, ln }));
}
/** 空車道叫什麼；隧道的避難坑道沿用原本的名稱 @param {any} B @param {any} n */
function tacRsYdLaneN(B, n) {
  const st = B.traf.rd.st,
    i = tacRsSlRow(B, n);
  if (st === 8) return n.safe ? (n.twin ? '對向隧道' : '避難坑道') : i > 2 ? '內側車道' : '外側車道';
  if (st === 6) return i < 1 ? '路肩' : '車道';
  return i > 1 ? '對向車道' : '車道';
}

// ===== 靜態的一層 =====
/** @param {any} g @param {any} G tacRoadGeo @param {any} B @param {any} S0 tacRsGeo */
function tacRsYdGround(g, G, B, S0) {
  const st = B.traf.rd.st,
    b = tacRsYdBands(B, G),
    x0 = S0.bx,
    w = S0.bw,
    s = Math.max(3, G.v.s);
  g.save();
  if (st === 6) tacRsPitPanel(g, G, B, S0, b[2]);
  else if (st === 7) {
    // 工地：泥土地面與臨路圍籬
    const e = b[3],
      q = 8 * G.v.s,
      r = [x0 - q, e.y0, w + q * 2, e.y1 - e.y0 + 6],
      rnd = ydRnd(fnSite(B) % 9973);
    g.fillStyle = YD_GND.dirt.c;
    g.fillRect(r[0], r[1], r[2], r[3]);
    for (let i = 0; i < (r[2] * r[3]) / 40; i++) {
      g.fillStyle = YD_GND.dirt.sp[i % 3];
      ydBlob(g, r[0] + r[2] * rnd(), r[1] + r[3] * rnd(), s * (0.1 + 0.3 * rnd()), s * 0.12, rnd, 6);
      g.fill();
    }
    // 圍籬被吊臂扯倒，中間留一段缺口
    g.strokeStyle = '#c9c4b4';
    g.lineWidth = Math.max(2, s * 0.16);
    const m = x0 + w * 0.5;
    g.beginPath();
    for (const [a, c] of [
      [r[0], m - 4 * s],
      [m + 4 * s, r[0] + r[2]],
    ]) {
      g.moveTo(a, e.y0 - 2);
      g.lineTo(c, e.y0 - 2);
    }
    for (const x of [r[0], r[0] + r[2]]) {
      g.moveTo(x, e.y0 - 2);
      g.lineTo(x, r[1] + r[3]);
    }
    g.stroke();
  } else tacRsTunnel(g, G, B, S0, b);
  g.restore();
}
/** 路面下方的剖面：泥土、外框，人孔與管道之間拉引線 @param {any} g @param {any} G @param {any} B @param {any} S0 @param {any} e */
function tacRsPitPanel(g, G, B, S0, e) {
  const rnd = ydRnd(fnSite(B) % 9973),
    p = Math.max(6, G.lw * 0.2),
    r = [S0.bx - p, e.y0 - p, S0.bw + p * 2, e.y1 - e.y0 + p * 2],
    s = Math.max(3, G.v.s),
    n = B.L.N.find((/** @type {any} */ o) => o.hole);
  g.fillStyle = 'rgba(0,0,0,.45)';
  g.fillRect(r[0] + 4, r[1] + 5, r[2], r[3]);
  g.fillStyle = '#3a2d20';
  g.fillRect(r[0], r[1], r[2], r[3]);
  g.save();
  g.beginPath();
  g.rect(r[0], r[1], r[2], r[3]);
  g.clip();
  for (let i = 0; i < 260; i++) {
    g.fillStyle = ['rgba(122,92,60,.5)', 'rgba(20,14,8,.4)', 'rgba(150,138,118,.4)'][i % 3];
    ydBlob(g, r[0] + r[2] * rnd(), r[1] + r[3] * rnd(), s * (0.12 + 0.3 * rnd()), s * (0.1 + 0.16 * rnd()), rnd, 6);
    g.fill();
  }
  g.restore();
  if (!n) return;
  // 從人孔往下的引線：看得出剖面是哪裡的下方
  const h = S0.r(n.c),
    x = h[0] + h[2] / 2,
    q = h[2] * 0.3;
  g.fillStyle = 'rgba(12,10,8,.42)';
  g.beginPath();
  g.moveTo(x - q, h[1] + h[3] * 0.6);
  g.lineTo(x + q, h[1] + h[3] * 0.6);
  g.lineTo(x + q * 1.5, r[1]);
  g.lineTo(x - q * 1.5, r[1]);
  g.fill();
  g.strokeStyle = 'rgba(232,200,110,.6)';
  g.lineWidth = 1.4;
  g.setLineDash([5, 4]);
  for (const d of [-1, 1]) {
    g.beginPath();
    g.moveTo(x + d * q, h[1] + h[3] * 0.6);
    g.lineTo(x + d * q * 1.5, r[1]);
    g.stroke();
  }
  g.strokeRect(r[0], r[1], r[2], r[3]);
  g.setLineDash([]);
  if (G.v.s >= TAC_RS_NEAR) {
    g.font = '600 10px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(240,238,232,.85)';
    tacHaloTxt(g, '地下剖面（只能經人孔進出）', r[0] + 6, r[1] + Math.max(7, p / 2));
  }
  // 豎井的爬梯
  g.strokeStyle = 'rgba(190,188,180,.55)';
  g.lineWidth = Math.max(1, s * 0.07);
  g.beginPath();
  for (let y = h[1] + h[3] * 0.72; y < r[1]; y += s * 0.45) {
    g.moveTo(x - q * 0.45, y);
    g.lineTo(x + q * 0.45, y);
  }
  g.stroke();
}
/** 隧道：山體剖開看得到裡面，兩端是洞門 @param {any} g @param {any} G @param {any} B @param {any} S0 @param {any[]} b */
function tacRsTunnel(g, G, B, S0, b) {
  const x0 = S0.bx,
    x1 = x0 + S0.bw,
    s = Math.max(3, G.v.s),
    lw = G.lw,
    rnd = ydRnd((fnSite(B) + 71) % 9973),
    twin = B.L.N.some((/** @type {any} */ n) => n.safe && n.twin),
    y0 = b[0].y0 - lw * 0.55,
    y1 = G.bot + lw * 0.55;
  // 另一孔隧道的道路、避難坑道口的平台
  g.fillStyle = twin ? '#2a2c2f' : '#4a4d47';
  const far = twin ? 1e4 : 9 * s;
  g.fillRect(x0 - far, b[0].y0, S0.bw + far * 2, b[0].y1 - b[0].y0);
  if (twin) {
    g.fillStyle = RDA.white;
    for (const y of [b[0].y0 + 3, b[0].y1 - 4]) g.fillRect(x0 - far, y, S0.bw + far * 2, 1.2);
  }
  // 山體：草木蓋在外緣，中間是岩盤剖面
  for (const [x, k] of [
    [x0, 1],
    [x1, -1],
  ])
    for (let y = y0 - s * 2; y < y1 + s * 2; y += s * 1.1) {
      if ((y > b[0].y0 - s * 0.6 && y < b[0].y1 + s * 0.4) || (y > G.top - s * 0.6 && y < G.bot + s * 0.6)) continue;
      ydTree(g, x + k * s * (0.4 + rnd()), y, s * (0.9 + 0.5 * rnd()), rnd, Math.floor(rnd() * 3));
    }
  g.fillStyle = '#2b2720';
  g.fillRect(x0, y0, S0.bw, y1 - y0);
  for (let x = x0; x < x1; x += s * 1.6)
    for (const y of [y0, y1]) ydTree(g, x + s * rnd(), y + (rnd() - 0.5) * s, s * (0.9 + 0.6 * rnd()), rnd, Math.floor(rnd() * 3)); // prettier-ignore
  g.save();
  g.beginPath();
  g.rect(x0, y0 + s * 0.4, S0.bw, y1 - y0 - s * 0.8);
  g.clip();
  ydTunnel(g, { ...S0, by: y0, bh: y1 - y0 }, B, s);
  g.restore();
  // 洞門：混凝土端牆與黃黑警示
  const W = Math.max(5, s * 0.9);
  for (const [x, k] of [
    [x0, -1],
    [x1, 1],
  ])
    for (const [a, c] of [
      [b[0].y0, b[0].y1],
      [G.top, G.bot],
    ]) {
      const d = s * 0.55,
        xa = k < 0 ? x - W : x;
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(xa + 2, a - d + 3, W, c - a + d * 2);
      g.fillStyle = 'rgba(160,157,147,.9)';
      g.fillRect(xa, a - d, W, d);
      g.fillRect(xa, c, W, d);
      // 洞口的陰影：一進去就暗
      const q = g.createLinearGradient(x, 0, x - k * s * 3, 0);
      q.addColorStop(0, 'rgba(0,0,0,.5)');
      q.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = q;
      g.fillRect(k < 0 ? x : x - s * 3, a, s * 3, c - a);
      for (let y = a, i = 0; y < c; y += s * 0.5, i++) {
        g.fillStyle = i % 2 ? '#1c1c1a' : '#d9b02f';
        g.fillRect(k < 0 ? x - 2.5 : x, y, 2.5, Math.min(s * 0.5, c - y));
      }
    }
}

/** 路中人孔：和其他道路現場一樣從路的兩頭進出，不從工區側邊 @param {any} B @returns {boolean} */
function tacRsPitEnts(B) {
  if (B.traf || tacRsStN(B) !== 6) return false;
  const ln = B.L.N.filter((/** @type {any} */ n) => n.lane).sort((/** @type {any} */ a, /** @type {any} */ b) => a.gx - b.gx), // prettier-ignore
    end = (/** @type {string} */ s) => (s === 'w' ? ln[0] : ln[ln.length - 1]);
  B.ents = ['e', 'w'].map((side) => ({ side, c: end(side).c, lock: 0 }));
  if (B.arr !== 'e' && B.arr !== 'w') B.arr = 'e';
  return true;
}
/** 版面要不要上下翻面：地下管道固定在下方剖面、店面與避難坑道固定在上方 @param {any} B @param {number} st */
function tacRsYdFlip(B, st) {
  const k = B.L.N.find((/** @type {any} */ n) => (st === 6 ? n.pipe : st === 7 ? n.kind === 'shopf' : n.safe)),
    top = !!k && k.gy + k.gh / 2 < B.L.GH / 2;
  return k && top === (st === 6) ? 1 : 0;
}
