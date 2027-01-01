// 街道類現場（車禍、火燒車、電線掉落、路面坍陷、國道、隧道）場區內的路面：整條街一次畫完，再由 tacYardCell 疊上車輛與店面
// 版面節點仍是一格一格的空間；這裡依節點的上下界算出車道、停車格與人行道，只負責畫面
'use strict';

/** 停在路上、不需要自己鋪底色的節點 */
const TAC_ONROAD = /^(car|cab|bus|busc|cargo|scoot|tankr|garb|bay|wire|ftree|fsign)$/;
/** @type {WeakMap<any, any>} */
const TAC_STREET = new WeakMap();

/**
 * 場區裡的道路：ya～yb 車道上下界（格）、rows 各車道列、bays 路邊停車列、walk 人行道列、on 底下是路面的節點
 * @param {any} B @returns {any} 沒有街道時為 null
 */
function tacStreet(B) {
  const L = B.L;
  if (!B.out || B.ship || !L) return null;
  if (TAC_STREET.has(L)) return TAC_STREET.get(L);
  const v = L.var || '',
    y = B.T && B.T.yard,
    k =
      y === 'road'
        ? v === 'lot' ? 'lot' : v === 'alley' ? 'alley' : v === 'ind' ? 'ind' : 'city'
        : y === 'hwy'
          ? v === 'city' ? 'city' : v === 'mtn' ? 'mtn' : 'fwy'
          : y === 'sink'
            ? v === 'slide' ? 'mtn' : 'city'
            : y === 'tunnel' ? 'tun' : ''; // prettier-ignore
  let st = null;
  const ln = L.N.filter((/** @type {any} */ n) => n.lane && !n.walk && !n.safe && n.gy !== undefined);
  if (k && ln.length) {
    const sh = ln.filter((/** @type {any} */ n) => n.shd),
      dr = ln.filter((/** @type {any} */ n) => !n.shd),
      R = dr.length ? dr : ln,
      ya = Math.min(...R.map((/** @type {any} */ n) => n.gy)),
      yb = Math.max(...R.map((/** @type {any} */ n) => n.gy + n.gh)),
      walk = L.N.filter((/** @type {any} */ n) => n.walk),
      hm = L.N.filter((/** @type {any} */ n) => n.kind === 'home'),
      w0 = Math.min(...walk.map((/** @type {any} */ n) => n.gy + n.gh)),
      w1 = Math.max(...walk.map((/** @type {any} */ n) => n.gy)),
      cut = [...new Set(R.map((/** @type {any} */ n) => +n.gy.toFixed(3)))].sort((a, b) => a - b),
      lo = walk.length ? w0 : k === 'alley' ? Math.min(...hm.map((/** @type {any} */ n) => n.gy + n.gh)) : ya,
      hi = walk.length ? w1 : k === 'alley' ? Math.max(...hm.map((/** @type {any} */ n) => n.gy)) : yb,
      on = new Set();
    for (const n of L.N) {
      const m = n.gy + n.gh / 2;
      if (n.lane && !n.safe) on.add(n.c);
      else if (m > lo && m < hi && TAC_ONROAD.test(n.kind || '')) on.add(n.c);
    }
    st = {
      k,
      y,
      ya,
      yb,
      lo,
      hi,
      cut,
      walk: walk.length > 0,
      sh: sh.map((/** @type {any} */ n) => [n.gy, n.gy + n.gh]),
      on,
    };
  }
  TAC_STREET.set(L, st);
  return st;
}

/** @param {any} g @param {any} G @param {any} B @param {Record<string, any>} R 四周道路斷面（tacRoadCut） */
function tacStreetDraw(g, G, B, R) {
  const S0 = tacStreet(B);
  if (!S0) return;
  const M = G.vs || 4,
    X = rdaAx(g, true, M),
    Y = (/** @type {number} */ v) => G.by + v * G.t,
    a0 = R.w ? R.w.k1 : G.bx - 5,
    a1 = R.e ? R.e.k0 : G.bx + G.bw + 5;
  g.fillStyle = '#24231f';
  g.fillRect(G.bx - 5, G.by - 5, G.bw + 10, G.bh + 10);
  const C = { X, M, Y, a0, a1, g, G, B, S: S0, in0: G.bx, in1: G.bx + G.bw, jw: !!R.w, je: !!R.e };
  if (S0.k === 'lot') tacStLot(C);
  else if (S0.k === 'fwy' || S0.k === 'tun') tacStFwy(C);
  else if (S0.k === 'mtn') tacStMtn(C);
  else if (S0.k === 'alley') tacStAlley(C);
  else tacStCity(C);
  if (S0.k === 'tun') ydTunnel(g, G, B, M);
  tacStAged(C);
}

/** 補丁與裂縫（國道、隧道與停車場除外），停車列與人行道不畫 @param {any} C */
function tacStAged(C) {
  const { X, Y, a0, a1, S, B, M } = C;
  if (S.k === 'fwy' || S.k === 'tun' || S.k === 'lot') return;
  const w = tacRoadWear(B) + (S.k === 'alley' ? 0.15 : 0);
  rdaRoadWear(X, a0, a1, Y(S.ya) + M, Y(S.yb) - M, tacRoadSeed(B), Math.min(1, w));
}

/** 市區與工業區街道：兩側人行道、路邊停車格、雙向車道，兩端接橫向道路 @param {any} C */
function tacStCity(C) {
  const { X, M, Y, a0, a1, S, g } = C,
    tone = S.k === 'ind' ? 'plain' : 'brick',
    c0 = Y(S.ya),
    c1 = Y(S.yb);
  // 路緣：有停車列時貼著停車格外側，否則從車道外緣讓出一條人行道
  const side = S.walk
      ? [Math.max(Y(S.lo), (Y(S.lo) + c0) / 2 - 1.35 * M), Math.min(Y(S.hi), (c1 + Y(S.hi)) / 2 + 1.35 * M)]
      : [c0 + Math.min(1.9 * M, (c1 - c0) * 0.12), c1 - Math.min(1.9 * M, (c1 - c0) * 0.12)],
    w0 = S.walk ? Y(S.lo) - 0.3 * C.G.t : c0,
    w1 = S.walk ? Y(S.hi) + 0.3 * C.G.t : c1,
    k0 = side[0],
    k1 = side[1];
  rdaAsphalt(X, a0, a1, k0, k1, 7);
  tacStMouth(C, k0, k1);
  rdaGutter(X, a0, a1, k0, 1);
  rdaGutter(X, a0, a1, k1, -1);
  rdaWalk(X, a0, a1, k0, w0, tone);
  rdaWalk(X, a0, a1, k1, w1, tone);
  rdaWalkWear(X, a0, a1, k0, w0, tacRoadSeed(C.B) + 1, tacRoadWear(C.B));
  rdaWalkWear(X, a0, a1, k1, w1, tacRoadSeed(C.B) + 2, tacRoadWear(C.B));
  const d0 = S.walk ? Math.max(k0, c0) : k0,
    d1 = S.walk ? Math.min(k1, c1) : k1,
    red = 5.5 * M;
  for (const l of [k0 + 0.14 * M, k1 - 0.14 * M]) {
    rdaCurb(X, a0, a1, l, S.walk ? RDA.yel : RDA.red);
    rdaCurb(X, a0, a0 + red, l, RDA.red);
    rdaCurb(X, a1 - red, a1, l, RDA.red);
  }
  if (S.walk) tacStBays(C);
  // 兩端路口：枕木紋與停止線
  const ends = [];
  for (const [e, k, j] of [
    [a0, 1, C.jw],
    [a1, -1, C.je],
  ]) {
    if (!j) continue;
    rdaZebra(X, e + k * 1.4 * M, e + k * 4 * M, d0 + 0.4 * M, d1 - 0.4 * M);
    ends.push([e, k]);
  }
  const b0 = a0 + (C.jw ? 4.8 * M : 0),
    b1 = a1 - (C.je ? 4.8 * M : 0);
  if (!S.walk && S.y === 'hwy') return tacStOneWay(C, k0, k1, b0, b1, ends);
  // 中線：兩列車道的交界（沒有就取正中央）
  const cut = S.cut.length === 2 && S.y === 'road' ? Y(S.cut[1]) : (k0 + k1) / 2,
    twoWay = (d1 - d0) / M >= 5.5;
  if (!twoWay) return;
  rdaDouble(X, b0, b1, cut);
  for (const [e, k] of ends) {
    // 靠右行駛：往東走下半邊、往西走上半邊
    const up = k > 0,
      l0 = up ? d0 + 0.2 * M : cut + 0.2 * M,
      l1 = up ? cut - 0.2 * M : d1 - 0.2 * M;
    if (l1 - l0 < 1.6 * M) continue;
    rdaStop(X, e, k, l0, l1, 5, l1 - l0 > 2.4 * M);
  }
  for (const [p, q, d] of [
    [d0, cut, -1],
    [cut, d1, 1],
  ]) {
    const w = (q - p) / M,
      in3 = d > 0 ? p + 3.3 * M : q - 3.3 * M; // 靠中線的快車道外緣
    if (w >= 5) {
      rdaLine(X, b0, b1, in3, RDA.white, 0.12);
      const m = d > 0 ? (in3 + q) / 2 : (p + in3) / 2;
      for (const f of [0.3, 0.72]) rdaMoto(g, a0 + (a1 - a0) * f, m, X.ang(d), M, 0.95);
    }
    const c = w >= 5 ? (d > 0 ? p + 1.65 * M : q - 1.65 * M) : (p + q) / 2,
      xa = d > 0 ? a1 - 13 * M : a0 + 13 * M;
    if (w >= 2.4 && a1 - a0 > 24 * M) rdaArrow(g, xa, c, X.ang(d), M, w >= 5 ? 'sl' : 'slr');
    if (w >= 2.4 && a1 - a0 > 34 * M) rdaText(g, '慢', xa - d * 8 * M, c, X.ang(d), M, RDA.white, 1.4);
  }
}
/** 街口：蓋掉橫向道路在開口處的路緣標線與側溝 @param {any} C @param {number} k0 @param {number} k1 */
function tacStMouth(C, k0, k1) {
  const { X, M, a0, a1 } = C;
  if (C.jw) X.rect(a0 - 0.6 * M, a0 + 1, k0, k1, RDA.asph);
  if (C.je) X.rect(a1 - 1, a1 + 0.6 * M, k0, k1, RDA.asph);
}
/** 同向兩車道（車禍現場的本向車道）：內側「禁行機車」、外側慢車道 @param {any} C @param {number} k0 @param {number} k1 @param {number} b0 @param {number} b1 @param {any[]} ends */
function tacStOneWay(C, k0, k1, b0, b1, ends) {
  const { X, M, S, Y, g, B, a0, a1 } = C,
    // 車流往哪一邊：上游在東側時往西開
    d = B.traf && B.traf.up === 'w' ? 1 : -1,
    e = ends.find((/** @type {any} */ n) => n[1] === -d),
    mid = S.cut.length > 1 ? Y(S.cut[1]) : (k0 + k1) / 2,
    slow = k0 + 2.1 * M;
  let z = 0;
  if (e) z = rdaStop(X, e[0], e[1], k0 + 0.3 * M, k1 - 0.3 * M, 5, true);
  const u = d < 0 && z ? a0 + z : b0,
    v = d > 0 && z ? a1 - z : b1;
  rdaDash(X, u, v, mid, RDA.white);
  rdaLine(X, u, v, slow, RDA.white, 0.12);
  rdaLine(X, u, v, k1 - 0.5 * M, RDA.yel, 0.12);
  const at = (/** @type {number} */ m) => (d < 0 ? u + m * M : v - m * M);
  for (const m of [3, 21]) rdaMoto(g, at(m), (k0 + slow) / 2, X.ang(d), M, 0.95);
  rdaArrow(g, at(4), (slow + mid) / 2, X.ang(d), M, 'sr');
  rdaArrow(g, at(4), (mid + k1) / 2, X.ang(d), M, 'sl');
  rdaText(g, '禁行機車', at(14), (mid + k1) / 2, X.ang(d), M, RDA.yel);
  rdaText(g, '50', at(25), (slow + mid) / 2, X.ang(d), M, RDA.yel, 1.6);
}
/** 路邊停車格與機車停車格：框住 tacCarRow、機車列實際畫車的位置 @param {any} C */
function tacStBays(C) {
  const { X, M, B, G, S } = C;
  for (const n of B.L.N) {
    if (!S.on.has(n.c) || n.lane) continue;
    const m = n.gy + n.gh / 2;
    if (m > S.ya && m < S.yb) continue;
    const r = G.r(n.c),
      cy = r[1] + r[3] / 2;
    if (n.kind === 'scoot') {
      const w = Math.min(r[2] * 0.12, 0.8 * M),
        h = Math.min(r[3] * 0.85, 2 * M) / 2 + 0.12 * M,
        k = Math.max(2, Math.floor((r[2] - 6) / (w * 1.6))),
        st = (r[2] - 6 - w * 2) / Math.max(1, k - 1),
        x0 = r[0] + 3 + w - st / 2;
      rdaBays(X, x0, x0 + st * k, cy - h, cy + h, k);
    } else {
      const k = Math.max(1, Math.round(r[2] / (6 * M))),
        w = Math.min(r[2] - 2, k * 6 * M);
      rdaBays(X, r[0] + (r[2] - w) / 2, r[0] + (r[2] + w) / 2, cy - 1.15 * M, cy + 1.15 * M, k);
    }
  }
}
/** 巷弄：沒有分向線，一側是標線型人行道，兩旁機車停車格 @param {any} C */
function tacStAlley(C) {
  const { X, M, Y, a0, a1, S, g } = C,
    c0 = Y(S.ya),
    c1 = Y(S.yb),
    gw = Math.min(1.3 * M, (c1 - c0) * 0.3);
  rdaAsphalt(X, a0, a1, Y(S.lo), Y(S.hi), 5, '#292a2a');
  tacStMouth(C, Y(S.lo), Y(S.hi));
  tacStBays(C);
  rdaGreenWalk(X, a0 + 2 * M, a1 - 2 * M, c1 - gw, c1);
  rdaLine(X, a0, a1, c0 + 0.2 * M, RDA.red, 0.12);
  const mid = (c0 + c1 - gw) / 2;
  for (const [e, k, j] of [
    [a0, 1, C.jw],
    [a1, -1, C.je],
  ]) {
    if (!j) continue;
    rdaStop(X, e, k, c0 + 0.5 * M, c1 - gw - 0.3 * M, 1.2, false);
    rdaText(g, '停', e + k * 4.4 * M, mid, X.ang(-k), M, RDA.white, 1.4);
  }
  rdaText(g, '消防通道', (a0 + a1) / 2, mid, X.ang(1), M, RDA.white, 1.1);
}
/** 平面停車場：一格一台的停車格、車道箭頭 @param {any} C */
function tacStLot(C) {
  const { X, M, Y, a0, a1, S, B, G, g } = C;
  rdaAsphalt(X, a0, a1, G.by - 5, G.by + G.bh + 5, 9);
  const w = rdaLw(M, 0.1);
  for (const n of B.L.N) {
    if (n.lane || !S.on.has(n.c)) continue;
    const r = G.r(n.c);
    for (const x of [r[0], r[0] + r[2] - w]) X.rect(x, x + w, r[1] + 2, r[1] + r[3] - 2, RDA.white);
    // 車輪擋
    X.rect(r[0] + r[2] * 0.25, r[0] + r[2] * 0.75, r[1] + 4, r[1] + 4 + Math.max(2, 0.16 * M), '#a19e94');
  }
  S.cut.forEach((/** @type {number} */ v, /** @type {number} */ i) => {
    const n = B.L.N.find((/** @type {any} */ q) => q.lane && Math.abs(q.gy - v) < 0.01);
    if (!n) return;
    for (const f of [0.25, 0.7]) rdaArrow(g, a0 + (a1 - a0) * f, Y(v + n.gh / 2), X.ang(i % 2 ? 1 : -1), M, 's');
  });
}
/** 國道、快速道路與隧道：路肩、車道線、護欄；隧道內是雙白線與維修步道 @param {any} C */
function tacStFwy(C) {
  const { X, M, Y, a0, a1, S, g, B, G } = C,
    tun = S.k === 'tun',
    d = B.traf && B.traf.up === 'w' ? 1 : -1,
    lo = Math.min(S.ya, ...S.sh.map((/** @type {number[]} */ q) => q[0])),
    hi = Math.max(S.yb, ...S.sh.map((/** @type {number[]} */ q) => q[1]));
  rdaAsphalt(X, a0, a1, Y(lo), Y(hi), 11, tun ? '#303032' : '#2e2f31');
  const e0 = Y(S.ya) + (S.sh.length ? 0 : 0.9 * M),
    e1 = Y(S.yb) - (S.sh.length > 1 && hi > S.yb ? 0 : 0.9 * M);
  rdaLine(X, a0, a1, e0, RDA.white, 0.2);
  rdaLine(X, a0, a1, e1, RDA.white, 0.2);
  S.cut.slice(1).forEach((/** @type {number} */ v) => {
    const l = Y(v);
    if (tun) for (const o of [-0.16, 0.16]) rdaLine(X, a0, a1, l + o * M, RDA.white, 0.1);
    else {
      rdaDash(X, a0, a1, l, RDA.white, 4, 6, 0.15);
      // 反光標記：虛線之間每 10 公尺一顆
      const p = 10 * M;
      for (let a = Math.ceil(a0 / p) * p + 7 * M; a < a1; a += p) X.rect(a - 1, a + 1.5, l - 1, l + 1.5, '#e8d9a0');
    }
  });
  if (!tun)
    S.cut.forEach((/** @type {number} */ v, /** @type {number} */ i) => {
      const nx = S.cut[i + 1] || S.yb;
      rdaArrow(g, d > 0 ? a1 - 7 * M : a0 + 7 * M, Y((v + nx) / 2), X.ang(d), M * 1.25, 's');
    });
  // 護欄：沿路肩（或邊線）外緣
  for (const [l, k] of [
    [Y(lo), 1],
    [Y(hi), -1],
  ]) {
    const w = (tun ? 0.7 : 0.45) * M;
    X.rect(a0, a1, l, l + k * w, tun ? '#605e58' : '#85837b');
    X.rect(a0, a1, l + k * w * 0.4, l + k * w * 0.62, tun ? '#c9a23a' : '#aaa79d');
    for (let a = Math.ceil(a0 / (6 * M)) * 6 * M; a < a1; a += 6 * M) X.rect(a, a + 1, l, l + k * w, '#33322e');
  }
  if (tun) {
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.fillRect(G.bx - 5, Y(lo), G.bw + 10, Y(hi) - Y(lo));
  }
}
/** 山區道路：雙黃線、路面邊線、水泥側溝與外側護欄 @param {any} C */
function tacStMtn(C) {
  const { X, M, Y, a0, a1, S } = C,
    c0 = Y(S.ya),
    c1 = Y(S.yb);
  rdaAsphalt(X, a0, a1, c0, c1, 13, '#30302e');
  X.rect(a0, a1, c0, c0 + 0.9 * M, '#6a685f');
  X.rect(a0, a1, c0 + 0.25 * M, c0 + 0.65 * M, '#23241f');
  rdaLine(X, a0, a1, c0 + 1.5 * M, RDA.white, 0.15);
  rdaLine(X, a0, a1, c1 - 1.1 * M, RDA.white, 0.15);
  rdaDouble(X, a0, a1, S.cut.length === 2 && S.y === 'hwy' ? Y(S.cut[1]) : (c0 + c1) / 2);
  // 外側 W 型鋼板護欄與反光片
  X.rect(a0, a1, c1 - 0.45 * M, c1 - 0.15 * M, '#a9aaa6');
  for (let a = Math.ceil(a0 / (4 * M)) * 4 * M; a < a1; a += 4 * M) {
    X.rect(a - 0.15 * M, a + 0.15 * M, c1 - 0.6 * M, c1, '#5f605c');
    X.rect(a - 1, a + 1.5, c1 - 0.45 * M, c1 - 0.15 * M, '#e0752c');
  }
}
