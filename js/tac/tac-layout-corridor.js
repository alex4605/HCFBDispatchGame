// 走廊式樓層版面：分租套房、回字型、十字／T 型、L 型，與端部梯、中央梯廳、單邊外廊（梯廳公寓、核心筒、U 型在 tac-layout-more.js）
'use strict';

/** @param {string} kind 案類 @param {Record<string, number>} [cvw] 指定情境自己的型態機率（quick-tac.js） */
function tacPickV(kind, cvw) {
  const w = cvw || TAC_CVW[kind] || { end: 1 };
  let r = rng() * Object.values(w).reduce((a, b) => a + b, 0);
  for (const k in w) {
    r -= w[k];
    if (r <= 0) return k;
  }
  return 'end';
}

/** 台灣分租套房／隔間雅房：Z 型狗腿窄廊＋輕隔間小套房＋無窗暗房 @param {any} D 見 tacLayBlocks */
function tacLayStudio(D) {
  const { K, two, R, L, SW, add, room, cuts, coreL, hallRow } = D;
  const H = 3.15 + R() * 0.35;
  L.GH = H;
  const ch = 0.44,
    yA = 0.84 + R() * 0.1,
    yB = H - 0.86 - ch - R() * 0.08;
  L.GW = SW + Math.max(2.7, K * 0.95);
  const midX = SW + (L.GW - SW) * (0.46 + R() * 0.08),
    mw = 0.44;
  L.thinW = 1;
  L.nm = '分租隔間套房';
  coreL(0, yA, yA + ch, R() < 0.5);
  hallRow(SW, midX, 0.85, 1.25, yA, ch);
  add({ ty: 'hall', gx: midX, gy: yA, gw: mw, gh: yB + ch - yA });
  hallRow(midX + mw, L.GW, 0.85, 1.25, yB, ch);
  const stRm = (x0, y0, w, h, dk) => {
    const r2 = room(x0, y0, w, h, Math.min(w, h) < 0.55 && R() < 0.3 ? 'bath' : 'bed');
    if (dk) r2.darkRm = 1;
    return r2;
  };
  const nw = cuts(SW, midX + mw, 0.58, 0.86);
  for (let i = 0; i < nw.length - 1; i++) stRm(nw[i], 0, nw[i + 1] - nw[i], yA, 0);
  const dkw = 0.68;
  if (midX - SW > dkw + 0.55) {
    const sw = cuts(SW, midX - dkw, 0.58, 0.9);
    for (let i = 0; i < sw.length - 1; i++) stRm(sw[i], yA + ch, sw[i + 1] - sw[i], H - (yA + ch), 0);
    stRm(midX - dkw, yA + ch, dkw, yB - (yA + ch), 1);
    stRm(midX - dkw, yB, dkw, H - yB, 0);
  } else {
    const sw = cuts(SW, midX, 0.58, 0.9);
    for (let i = 0; i < sw.length - 1; i++) stRm(sw[i], yA + ch, sw[i + 1] - sw[i], H - (yA + ch), 0);
  }
  if (L.GW - (midX + mw) > dkw + 0.55) {
    stRm(midX + mw, 0, dkw, yA + ch, 0);
    stRm(midX + mw, yA + ch, dkw, yB - (yA + ch), 1);
    const ne = cuts(midX + mw + dkw, L.GW, 0.58, 0.9);
    for (let i = 0; i < ne.length - 1; i++) stRm(ne[i], 0, ne[i + 1] - ne[i], yB, 0);
  } else {
    const ne = cuts(midX + mw, L.GW, 0.58, 0.9);
    for (let i = 0; i < ne.length - 1; i++) stRm(ne[i], 0, ne[i + 1] - ne[i], yB, 0);
  }
  const se = cuts(midX, L.GW, 0.58, 0.86);
  for (let i = 0; i < se.length - 1; i++) stRm(se[i], yB + ch, se[i + 1] - se[i], H - (yB + ch), 0);
  if (two) {
    coreL(L.GW, yB, yB + ch, R() < 0.5);
    L.GW += SW;
  }
}

/** 回字型／中庭環繞格局：中央天井或挑空中庭＋四面環繞走廊＋外圈隔間 @param {any} D 見 tacLayBlocks */
function tacLayRing(D) {
  const { K, kind, two, R, L, SW, unit, add, room, cuts, fillBand, hallRow } = D;
  const H = 3.45 + R() * 0.35;
  L.GH = H;
  const rd = 0.82 + R() * 0.1,
    ch = 0.46,
    y1 = rd,
    y2 = rd + ch,
    y3 = H - rd - ch,
    y4 = H - rd;
  const rw = Math.max(2.9, K * 1.02),
    xEnd = SW + rw,
    isle = /^(hospfire|nursing|skyscraper)$/.test(kind) && R() < 0.5, // 中間是一排無窗的內區房間，不是天井
    useAtr = !isle && (kind === 'skyscraper' || kind === 'deptfire' || (kind === 'hifire' && R() < 0.35));
  L.nm = isle ? '雙走廊內區格局' : useAtr ? '中庭挑空回字型' : '回字型天井格局';
  L.ct = 1;
  add({ ty: 'stair', gx: 0, gy: y2, gw: SW, gh: y3 - y2 });
  add({ ty: 'hall', gx: 0, gy: y1, gw: SW, gh: ch, lob: 1 });
  add({ ty: 'hall', gx: 0, gy: y3, gw: SW, gh: ch, lob: 1 });
  hallRow(SW, xEnd, 0.95, 1.45, y1, ch);
  hallRow(SW, xEnd, 0.95, 1.45, y3, ch);
  add({ ty: 'hall', gx: SW, gy: y2, gw: ch, gh: y3 - y2 });
  add({ ty: 'hall', gx: xEnd - ch, gy: y2, gw: ch, gh: y3 - y2 });
  if (isle) {
    const xs = cuts(SW + ch, xEnd - ch, 0.6, 1.05);
    for (let i = 0; i < xs.length - 1; i++) room(xs[i], y2, xs[i + 1] - xs[i], y3 - y2);
  } else if (useAtr) add({ ty: 'hall', gx: SW + ch, gy: y2, gw: rw - 2 * ch, gh: y3 - y2, atr: 1 });
  else room(SW + ch, y2, rw - 2 * ch, y3 - y2, 'court').court = 1;
  fillBand(0, xEnd, 0, y1, false, unit, false);
  fillBand(0, xEnd, y4, H, true, unit, false);
  if (two) {
    add({ ty: 'stair', gx: xEnd, gy: y2, gw: SW, gh: y3 - y2 });
    add({ ty: 'hall', gx: xEnd, gy: y1, gw: SW, gh: ch, lob: 1 });
    add({ ty: 'hall', gx: xEnd, gy: y3, gw: SW, gh: ch, lob: 1 });
    room(xEnd, 0, SW, y1);
    room(xEnd, y4, SW, H - y4);
    L.GW = xEnd + SW;
  } else {
    const ew = 0.82,
      ys = cuts(0, H, 0.72, 1.15);
    for (let i = 0; i < ys.length - 1; i++) room(xEnd, ys[i], ew, ys[i + 1] - ys[i]);
    L.GW = xEnd + ew;
  }
}

/** 十字型／T 型走廊（醫院護理站放射、大型商辦、養護機構） @param {any} D 見 tacLayBlocks */
function tacLayCross(D) {
  const { K, two, R, L, SW, unit, add, coreL, fillBand, hallRow } = D;
  const H = 3.4 + R() * 0.35;
  L.GH = H;
  const ch = 0.54,
    y0 = (H - ch) / 2,
    y1 = y0 + ch,
    isT = R() < 0.3;
  L.GW = SW + Math.max(3.0, K * 1.05);
  const cx = SW + (L.GW - SW) * (0.45 + R() * 0.1) - ch / 2,
    cx1 = cx + ch;
  L.nm = isT ? 'T 型走廊' : '十字型走廊';
  coreL(0, y0, y1, R() < 0.5);
  hallRow(SW, cx, 0.85, 1.3, y0, ch);
  add({ ty: 'hall', gx: cx, gy: y0, gw: ch, gh: ch });
  hallRow(cx1, L.GW, 0.85, 1.3, y0, ch);
  add({ ty: 'hall', gx: cx, gy: 0, gw: ch, gh: y0 });
  if (!isT) add({ ty: 'hall', gx: cx, gy: y1, gw: ch, gh: H - y1 });
  fillBand(SW, cx, 0, y0, false, unit, false);
  fillBand(cx1, L.GW, 0, y0, false, unit, false);
  if (isT) fillBand(SW, L.GW, y1, H, true, unit, true);
  else {
    fillBand(SW, cx, y1, H, true, unit, false);
    fillBand(cx1, L.GW, y1, H, true, unit, false);
  }
  if (two) {
    coreL(L.GW, y0, y1, R() < 0.5);
    L.GW += SW;
  }
}

/** L 型轉角走廊：主走廊遇轉角折向翼區 @param {any} D 見 tacLayBlocks */
function tacLayL(D) {
  const { K, two, R, L, SW, unit, add, room, cuts, coreL, fillBand, hallRow } = D;
  const H = 3.25 + R() * 0.35;
  L.GH = H;
  const ch = 0.54,
    y0 = 0.86 + R() * 0.18,
    y1 = y0 + ch;
  L.GW = SW + Math.max(2.9, K * 1.02);
  const er = 0.84,
    vx0 = L.GW - er - ch,
    vx1 = vx0 + ch;
  L.nm = 'L 型走廊';
  coreL(0, y0, y1, true);
  hallRow(SW, vx0, 0.85, 1.3, y0, ch);
  add({ ty: 'hall', gx: vx0, gy: y0, gw: ch, gh: ch });
  const vEnd = two ? H - SW : H;
  const vh = cuts(y1, vEnd, 0.85, 1.35);
  for (let i = 0; i < vh.length - 1; i++) add({ ty: 'hall', gx: vx0, gy: vh[i], gw: ch, gh: vh[i + 1] - vh[i] });
  if (two) add({ ty: 'stair', gx: vx0, gy: vEnd, gw: ch, gh: SW });
  fillBand(SW, vx1, 0, y0, false, unit, false);
  room(vx1, 0, er, y0);
  const eys = cuts(y0, H, 0.65, 1.1);
  for (let i = 0; i < eys.length - 1; i++) room(vx1, eys[i], er, eys[i + 1] - eys[i]);
  const iw = 0.85;
  if (vx0 - SW > iw + 0.7) {
    fillBand(SW, vx0 - iw, y1, H, true, unit, true);
    const iys = cuts(y1, H, 0.7, 1.15);
    for (let i = 0; i < iys.length - 1; i++) room(vx0 - iw, iys[i], iw, iys[i + 1] - iys[i]);
  } else fillBand(SW, vx0, y1, H, true, unit, false);
}

/** 既有三種基礎走廊：端部梯、中央梯廳、單邊外廊 @param {any} D 見 tacLayBlocks */
function tacLayCorr(D) {
  const { K, two, R, L, SW, unit, add, coreL, fillBand, hallRow } = D;
  const { cv } = L;
  const H = 2.7 + R() * 0.6;
  L.GH = H;
  const ch = 0.62;
  L.wc = !unit && R() < 0.35;
  L.nm = cv === 'center' ? '中央梯廳走廊' : cv === 'single' ? '單邊外廊' : '端部梯走廊';
  let y0, y1, top;
  if (cv === 'single') {
    const n = R() < 0.5;
    y0 = n ? 0 : H - ch;
    y1 = y0 + ch;
    top = !n;
  } else {
    y0 = (H - ch) / 2 - 0.3 + R() * 0.6;
    y1 = y0 + ch;
    top = R() < 0.5;
  }
  L.GW = SW + K;
  let segX;
  if (cv === 'center') {
    const cx = 0.9 + R() * (K - 1.8);
    coreL(cx, y0, y1, top);
    segX = [
      [0, cx],
      [cx + SW, L.GW],
    ];
  } else {
    coreL(0, y0, y1, top);
    segX = [[SW, L.GW]];
  }
  let br = null;
  if (cv === 'end' && R() < 0.55 && K >= 3) {
    br = { x: SW + 1 + R() * (K - 2.3), w: 0.5, north: R() < 0.5 };
  }
  for (const sg of segX) {
    hallRow(sg[0], sg[1], 0.9, 1.4, y0, ch);
  }
  if (br) add({ ty: 'hall', gx: br.x, gy: br.north ? 0 : y1, gw: br.w, gh: br.north ? y0 : H - y1 });
  const strip = (ya, yb, isN) => {
    if (yb - ya < 0.3) return;
    const nearTop = !isN;
    for (const s0 of segX) {
      const segs =
        br && br.north === isN && br.x >= s0[0] && br.x < s0[1]
          ? [
              [s0[0], br.x],
              [br.x + br.w, s0[1]],
            ]
          : [s0];
      for (const sg of segs) fillBand(sg[0], sg[1], ya, yb, nearTop, unit, true);
    }
  };
  strip(0, y0, true);
  strip(y1, H, false);
  if (two) {
    coreL(L.GW, y0, y1, cv === 'single' ? top : !top);
    L.GW += SW;
  }
}

/** 走廊式：場景指定或依用途抽一種 @param {any} D 見 tacLayBlocks */
function tacLayCorridor(D) {
  const cv = (D.L.cv = D.T.cv || tacPickV(D.kind, D.T.cvw || (D.T.home ? TAC_HOMEW : undefined)));
  if (cv === 'ship') tacLayShip(D);
  else if (cv === 'studio') tacLayStudio(D);
  else if (cv === 'ring') tacLayRing(D);
  else if (cv === 'cross') tacLayCross(D);
  else if (cv === 'lshape') tacLayL(D);
  else if (cv === 'point' || cv === 'quad') tacLayPoint(D, cv === 'quad');
  else if (cv === 'core') tacLayCoreTower(D);
  else if (cv === 'ushape') tacLayU(D);
  else tacLayCorr(D);
}
