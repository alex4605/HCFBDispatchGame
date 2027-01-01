// 滑行道俯視圖：道面與道肩、轉角、跑道頭等待坪（EOR）、中心線、跑道等待線、告示牌；國際機場與空軍基地共用
// 滑行道在模擬裡是道路（車輛可行駛），畫面上不能套一般道路的畫法：map-roads.js 遇到滑行道格就略過，改由這裡整條畫一次
// 座標以格為單位，機場（或基地）左上角為原點；夜間燈光（site-lights.js）用同一組幾何，燈才會落在道面邊上
'use strict';

const TWY_COL = { top: '#3b3e42', shoulder: '#2b2e31', line: '#e0bb45', edge: 'rgba(224,187,69,.7)', stop: '#b3261e' };
/** 跑道外側的道肩到跑道格邊的距離；兩座機場的跑道畫法差一點點，取都蓋得到的值 */
const TWY_RWY_GAP = 0.04;
/**
 * 一條聯絡道：a～b 道面左右緣、cx 各中心線的 x、end 在哪一端（-1 西、1 東、0 中間）、pad 有沒有等待坪
 * @typedef {{ a: number, b: number, cx: number[], end: number, pad: boolean }} TwyLink
 * @typedef {{ x0: number, x1: number, yc: number, h: number, sg: number, yb: number, yr: number, yw: number, hold: number, r1: number, r2: number, links: TwyLink[] }} TwyGeo
 */
const TWY_GEO = /** @type {Map<any, TwyGeo>} */ (new Map());
/** 由飛行場配置算出滑行道的幾何；sg 為跑道在滑行道的哪一側（1 南、-1 北） @param {Airfield} F @returns {TwyGeo} */
function twyGeo(F) {
  const old = TWY_GEO.get(F);
  if (old) return old;
  const sg = F.ry > F.ty ? 1 : -1,
    h = 0.33,
    yc = F.ty + 0.5,
    yb = yc + sg * h, // 靠跑道那一側的道面邊
    yr = sg > 0 ? F.ry - TWY_RWY_GAP : F.ry + 1 + TWY_RWY_GAP, // 跑道道肩
    gap = Math.abs(yr - yb),
    x0 = F.r0 + 0.05,
    x1 = F.e - 0.05,
    n = F.links.length;
  const links = F.links.map((l, i) => {
    const end = i === 0 ? -1 : i === n - 1 ? 1 : 0,
      a = l + 0.14,
      b = l + 0.86,
      c = l + 0.5;
    // 最外側的聯絡道離跑道頭還有一段：整塊鋪成等待坪，外側多一條直通跑道頭的線
    const pad = end !== 0 && (end < 0 ? a - x0 : x1 - b) > 0.5;
    if (!end) return { a, b, cx: [c], end, pad };
    return end < 0
      ? { a: x0, b, cx: pad ? [c, x0 + 0.42] : [c], end, pad }
      : { a, b: x1, cx: pad ? [c, x1 - 0.42] : [c], end, pad };
  });
  const G = { x0, x1, yc, h, sg, yb, yr, yw: F.ry + 0.5, hold: yr - sg * 0.42 * gap, r1: 0.4 * gap, r2: 0.28 * gap, links }; // prettier-ignore
  TWY_GEO.set(F, G);
  return G;
}
/** 內凹的轉角：(x, y) 為兩條道面邊的交點，草地在 (dx, dy) 那一側；ey 往 y 方向壓進道面多少（靠跑道的不能壓到跑道上） */
function twyFillet(g, x, y, dx, dy, r, grow, ey) {
  const cx = x + dx * r,
    cy = y + dy * r,
    q = Math.max(0.01, r - grow),
    e = 0.08; // 壓進道面，蓋掉直角上多餘的邊線
  g.beginPath();
  g.moveTo(x - dx * e, y - dy * ey);
  g.lineTo(cx, y - dy * ey);
  g.lineTo(cx, cy - dy * q);
  const a0 = -dy * (Math.PI / 2),
    a1 = dx > 0 ? Math.PI : 0;
  g.arc(cx, cy, q, a0, a1 === 0 ? 0 : a0 < 0 ? -Math.PI : Math.PI, dx > 0 === dy > 0);
  g.lineTo(x - dx * e, cy);
  g.closePath();
  g.fill();
}
/** 整片道面塗一層；grow 往外擴多少（道肩為正，邊線往內縮為負） @param {any} g @param {TwyGeo} G @param {number} grow @param {string} col */
function twyPave(g, G, grow, col) {
  const { x0, x1, yc, h, sg, yb, yr, r1, r2 } = G,
    top = yc - sg * (h + grow),
    bot = yb + sg * grow,
    R = 0.3 + grow;
  g.fillStyle = col;
  // 平行滑行道：靠停機坪那一側的兩個外角收成圓角，另一側接聯絡道
  g.beginPath();
  g.moveTo(x0 - grow, bot);
  g.arcTo(x0 - grow, top, x1 + grow, top, R);
  g.arcTo(x1 + grow, top, x1 + grow, bot, R);
  g.lineTo(x1 + grow, bot);
  g.closePath();
  g.fill();
  for (const l of G.links) {
    const y = sg > 0 ? yc : yr;
    g.fillRect(l.a - grow, y, l.b - l.a + grow * 2, Math.abs(yr - yc));
    for (const s of [-1, 1]) {
      if (s === l.end) continue; // 跑道頭外側沒有轉角
      const x = s < 0 ? l.a : l.b;
      twyFillet(g, x, yb, s, sg, r1, grow, 0.08);
      // 邊線往內縮時弧線會越過接縫：裁在跑道道肩外
      g.save();
      g.beginPath();
      g.rect(x - 1, sg > 0 ? yr - 1 : yr, 2, 1);
      g.clip();
      twyFillet(g, x, yr, s, -sg, r2, grow, 0);
      g.restore();
    }
  }
}
/** 道面上一點是不是接著聯絡道的開口（含轉角） @param {TwyGeo} G */
const twyAtLink = (G, x, pad = 0) => G.links.some((l) => x > l.a - (l.end < 0 ? 9 : G.r1) - pad && x < l.b + (l.end > 0 ? 9 : G.r1) + pad); // prettier-ignore
/**
 * 滑行道邊燈的位置：沿著道面邊緣外側，避開聯絡道開口與接停機坪的地方
 * @param {TwyGeo} G @param {number[][]} [open] 靠停機坪那一側的開口 [起, 迄] @returns {number[][]}
 */
function twyEdgePts(G, open = []) {
  const { x0, x1, yc, h, sg, yb, yr, r1, r2 } = G,
    d = 0.035,
    o = [];
  const n = Math.round((x1 - x0 - 0.5) / 0.5);
  for (let i = 0; i <= n; i++) {
    const x = x0 + 0.25 + (i * (x1 - x0 - 0.5)) / n;
    if (!open.some(([a, b]) => x > a && x < b)) o.push([x, yc - sg * (h + d)]);
    if (!twyAtLink(G, x, 0.05)) o.push([x, yb + sg * d]);
  }
  for (const l of G.links)
    for (const s of [-1, 1]) {
      const x = s < 0 ? l.a : l.b,
        out = s === l.end;
      if (out) {
        for (let q = 0.1; q < 1; q += 0.2) o.push([x + s * d, yc + (yr - yc) * q]);
        continue;
      }
      // 轉角弧上兩盞、直段一盞、跑道側轉角一盞
      for (const a of [0.35, 1.2])
        o.push([x + s * (r1 - (r1 - d) * Math.sin(a)), yb + sg * (r1 - (r1 - d) * Math.cos(a))]);
      o.push([x + s * d, (yb + sg * r1 + yr - sg * r2) / 2]);
      o.push([x + s * (r2 - (r2 - d) * 0.75), yr - sg * (r2 - (r2 - d) * 0.66)]);
    }
  return o;
}
/** 道面中心線：平行滑行道一條，每個聯絡道由兩側彎進來，再彎上跑道中心線 @param {number} lw 線寬 */
function twyCentre(g, G, lw) {
  const { yc, yw, yr, sg, links } = G,
    r = Math.min(0.55, Math.abs(yr - yc) * 0.45),
    w = links[0].cx.at(-1),
    e = links[links.length - 1].cx.at(-1);
  g.strokeStyle = TWY_COL.line;
  g.lineWidth = lw;
  g.beginPath();
  g.moveTo(w + r, yc);
  g.lineTo(e - r, yc);
  for (const l of links)
    l.cx.forEach((x, i) => {
      // 往跑道頭的一側沒有滑行道，只從場內這一側彎進來
      for (const s of l.end ? [-l.end] : [-1, 1]) {
        g.moveTo(x + s * r, yc);
        g.quadraticCurveTo(x, yc, x, yc + sg * r);
      }
      // 緊鄰跑道頭的停在跑道邊：跑道號碼與入口標線上不畫滑行道中心線
      if (i || (l.end && !l.pad)) {
        g.lineTo(x, yr);
        return;
      }
      const q = 0.42;
      g.lineTo(x, yw - sg * q);
      for (const s of l.end ? [-l.end] : [-1, 1]) {
        g.moveTo(x, yw - sg * q);
        g.quadraticCurveTo(x, yw, x + s * q, yw);
      }
    });
  g.stroke();
}
/** 跑道等待線：滑行道這側兩條實線、跑道那側兩條虛線 @param {any} s sightPen */
function twyHold(s, G, l) {
  const { sg, hold } = G,
    a = l.a + 0.03,
    w = l.b - l.a - 0.06,
    t = 0.022,
    at = (i) => hold + sg * (i - 1.5) * 0.045 - t / 2;
  s.R(a, Math.min(at(0), at(3)) - 0.02, w, 0.135 + t + 0.04, 'rgba(18,19,21,.75)');
  for (const i of [0, 1]) s.R(a, at(i), w, t, TWY_COL.line);
  const n = Math.round(w / 0.085),
    p = w / n;
  for (const i of [2, 3]) for (let q = 0; q < n; q++) s.R(a + (q + 0.22) * p, at(i), p * 0.56, t, TWY_COL.line);
}
/** 告示牌：底座、影子、牌面 @param {string} bg @param {string} fg */
function twySign(s, g, x, y, txt, bg, fg) {
  const w = 0.05 + txt.length * 0.052,
    h = 0.1;
  s.R(x - w / 2 + 0.015, y - h / 2 + 0.02, w, h, 'rgba(0,0,0,.4)');
  s.R(x - w / 2 - 0.008, y - h / 2 - 0.008, w + 0.016, h + 0.016, '#15171a');
  s.R(x - w / 2, y - h / 2, w, h, bg);
  siteText(g, x, y + 0.004, 0, txt, 0.078, fg);
}
/** 等待坪上兩條進跑道路線之間的分隔標線（斜紋區，飛機不進入） */
function twyIsland(g, G, l) {
  const x = (l.cx[0] + l.cx[1]) / 2,
    ya = G.yb + G.sg * 0.02,
    yb = G.hold - G.sg * 0.16,
    y0 = Math.min(ya, yb),
    h = Math.abs(yb - ya),
    w = 0.34;
  g.save();
  g.beginPath();
  g.moveTo(x - w / 2, y0 + h);
  g.lineTo(x - w / 2, y0 + w / 2);
  g.arc(x, y0 + w / 2, w / 2, Math.PI, 0);
  g.lineTo(x + w / 2, y0 + h);
  g.closePath();
  g.clip();
  g.strokeStyle = TWY_COL.edge;
  g.lineWidth = 0.028;
  g.beginPath();
  for (let q = -w; q < h + w; q += 0.11) {
    g.moveTo(x - w / 2, y0 + q + w);
    g.lineTo(x + w / 2, y0 + q);
  }
  g.stroke();
  g.restore();
  g.strokeStyle = TWY_COL.edge;
  g.lineWidth = 0.02;
  g.beginPath();
  g.moveTo(x - w / 2, y0 + h);
  g.lineTo(x - w / 2, y0 + w / 2);
  g.arc(x, y0 + w / 2, w / 2, Math.PI, 0);
  g.lineTo(x + w / 2, y0 + h);
  g.closePath();
  g.stroke();
}
/**
 * 整套滑行道
 * @param {any} s sightPen @param {any} g 畫布 @param {Airfield} F
 * @param {{ open?: number[][], near?: boolean, lw?: number }} [o] open 停機坪那側的開口；near 要不要畫細節；lw 中心線寬
 */
function taxiwayArt(s, g, F, o = {}) {
  const G = twyGeo(F),
    { yc, h, sg, yb, yr, hold } = G,
    open = o.open || [],
    near = o.near !== false;
  twyPave(g, G, 0.07, TWY_COL.shoulder);
  if (near) {
    // 道面邊線：雙黃實線
    twyPave(g, G, -0.012, TWY_COL.edge);
    twyPave(g, G, -0.022, TWY_COL.top);
    twyPave(g, G, -0.034, TWY_COL.edge);
    twyPave(g, G, -0.044, TWY_COL.top);
    twyPaveRim(g, G);
  } else twyPave(g, G, 0, TWY_COL.top);
  // 接停機坪與聯絡道路的開口：沒有邊線
  for (const [a, b] of open) s.R(a, sg > 0 ? yc - h - 0.075 : yc + h - 0.06, b - a, 0.135, TWY_COL.top);
  if (near) {
    // 混凝土版縫與輪跡
    for (let x = G.x0 + 0.5; x < G.x1 - 0.3; x += 0.5) s.R(x, yc - h + 0.05, 0.008, h * 2 - 0.1, 'rgba(0,0,0,.16)');
    for (const q of [-0.09, 0.06]) s.R(G.x0 + 0.6, yc + q, G.x1 - G.x0 - 1.2, 0.03, 'rgba(16,17,18,.14)');
  }
  for (const l of G.links) if (l.pad && near) twyIsland(g, G, l);
  twyCentre(g, G, o.lw || 0.024);
  if (near || o.lw) for (const l of G.links) twyHold(s, G, l);
  if (!near) return;
  G.links.forEach((l, i) => {
    // 紅底白字：進跑道前的強制指示牌（兩側各一面）；黑底黃字：目前所在的滑行道
    const rw = l.end < 0 ? '09' : l.end > 0 ? '27' : '09-27',
      nm = 'A' + (i + 1);
    for (const q of [-1, 1]) {
      const x = q < 0 ? l.a - 0.22 : l.b + 0.22;
      if (q !== l.end) twySign(s, g, x, hold, rw, TWY_COL.stop, '#fff');
    }
    if (l.end <= 0) twySign(s, g, l.b + G.r1 + 0.5, yb + sg * 0.17, nm, '#15171a', '#ffd84a');
    else twySign(s, g, l.a - G.r1 - 0.5, yb + sg * 0.17, nm, '#15171a', '#ffd84a');
  });
  for (const [x, y] of twyEdgePts(G, open)) {
    s.O(x, y, 0.02, 0.02, '#14161a');
    s.O(x, y, 0.013, 0.013, '#4a8aff');
  }
  // 跑道側：道面與跑道道肩的接縫
  for (const l of G.links) s.R(l.a, yr - 0.006, l.b - l.a, 0.012, 'rgba(0,0,0,.3)');
}
/** 邊線往內縮會露出聯絡道接跑道的底端與兩道邊線之間的縫：補回道面最外圈 @param {any} g @param {TwyGeo} G */
function twyPaveRim(g, G) {
  g.fillStyle = TWY_COL.top;
  for (const l of G.links) g.fillRect(l.a + 0.05, G.sg > 0 ? G.yr - 0.06 : G.yr, l.b - l.a - 0.1, 0.06);
}

/** 停機坪接平行滑行道的地方：中心線 x（機場座標） */
const AIR_TAXI_IN = [12.5, 18.5, 25.5, 30.5];
/** 機場聯絡道路接到平行滑行道的欄 */
const AIR_ROAD_IN = [3, 21, 34];
const airTaxiOpen = () => [
  ...AIR_TAXI_IN.map((x) => [x - 0.36, x + 0.36]),
  ...AIR_ROAD_IN.map((x) => [x + 0.3, x + 0.7]),
];
/** 國際機場的滑行道：聯絡道路畫完之後、車輛之前 @param {number} c */
function airTaxiwayPass(c, x0, x1, y0, y1) {
  if (!AP || c < MAP_LOD_MID || AP.x0 > x1 + 1 || AP.x1 < x0 - 1 || AP.y0 > y1 + 1 || AP.y1 < y0 - 1) return;
  const g = ctx,
    near = mapLod(c) === 2,
    G = twyGeo(AIR_CIV);
  g.save();
  g.translate(AP.x0 * c, AP.y0 * c);
  g.scale(c, c);
  g.lineCap = 'butt';
  g.lineJoin = 'round';
  siteCullSet({ x0: AP.x0, y0: AP.y0 }, 0);
  const s = sightPen(g),
    lw = Math.max(0.024, 1 / c),
    top = G.yc - G.h;
  taxiwayArt(s, g, AIR_CIV, { open: airTaxiOpen(), near, lw });
  // 停機坪滑行線彎進平行滑行道，坪邊一道虛線為中間等待位置
  g.strokeStyle = TWY_COL.line;
  g.lineWidth = lw;
  g.beginPath();
  for (const [a, b] of AIR_LANE_X) {
    g.moveTo(a, AIR_LANE_Y);
    g.lineTo(b, AIR_LANE_Y);
  }
  for (const x of AIR_TAXI_IN) {
    g.moveTo(x, AIR_LANE_Y);
    g.lineTo(x, G.yc - 0.3);
    for (const q of [-1, 1]) {
      g.moveTo(x, G.yc - 0.3);
      g.quadraticCurveTo(x, G.yc, x + q * 0.3, G.yc);
    }
  }
  g.stroke();
  if (near) {
    for (const x of AIR_TAXI_IN)
      for (let i = 0; i < 7; i++) s.R(x - 0.33 + i * 0.1, top - 0.1, 0.06, 0.02, TWY_COL.line);
    // 聯絡道路進滑行道前：白色停止線與「停」牌
    for (const x of AIR_ROAD_IN) {
      s.R(x + 0.31, top - 0.14, 0.38, 0.035, '#eceae0');
      twySign(s, g, x + 0.84, top - 0.22, '停', TWY_COL.stop, '#fff');
    }
  }
  siteCull = null;
  g.restore();
}
/**
 * 滑行道旁的消防栓：道面外的草地上，不在道面上也不沿用一般道路的路緣標線；水平設施避免妨礙飛機，一律地下式
 * 回傳格式同 mapHydCurb；air 為真 @param {number} x @param {number} y
 */
function twyHydCurb(x, y) {
  const G = twyGeo(AIR_CIV),
    ap = apBox(),
    i = x - ap.x0,
    row = y - ap.y0;
  if (row === AL.twys[0]) {
    // 聯絡道開口與轉角外面最近的位置
    let along = 0;
    for (const d of [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1])
      if (!twyAtLink(G, i + 0.5 + d, 0.14)) {
        along = d;
        break;
      }
    return { nx: 0, ny: G.sg, ax: 1, ay: 0, hw: G.h, along, air: 1 };
  }
  const l = G.links[AL.links.indexOf(i)];
  // 跑道頭放在場內那一側，中間的放西側
  return { nx: l && l.end < 0 ? 1 : -1, ny: 0, ax: 0, ay: 1, hw: 0.36, along: -0.2 * G.sg, air: 1 };
}
