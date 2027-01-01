// 大地圖繪製：道路分級、路口、漸縮段、國道路線標誌
// 由 map-bg.js 拆出：載入順序緊接在 map-bg.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

// ===== 道路分級繪製 =====
// 地面道路樣式（依 RG）：w 路寬（格寬比例）、col 路面、cl 中線（yy 雙黃實線＝分向限制線、y 黃虛線＝分向線）、ed 路緣
// 近看標線（臺灣道路交通標誌標線號誌設置規則）：ln 車道線（白虛線，距中線公尺）、eg 路面邊線（白實線，距路緣公尺）
const RSTY = {};
RSTY[RGK.PROV] = { w: 0.8, col: '#5d594e', cl: 'yy', ln: [3.5], eg: 1.2 };
RSTY[RGK.CNTY] = { w: 0.66, col: '#545045', cl: 'y', eg: 1 };
RSTY[RGK.CITY] = { w: 0.6, col: '#43423c', cl: 'y', eg: 1 };
RSTY[RGK.TWN] = { w: 0.48, col: '#4b473d', cl: 'y', eg: 0.6 };
RSTY[RGK.IND] = { w: 0.32, col: '#5e5442', cl: '' };
RSTY[RGK.PATH] = { w: 0.24, col: '#3f3d37', cl: '' };
RSTY[RGK.RAMP] = { w: 0.46, col: '#676050', cl: '' };
RSTY[RGK.TWY] = { w: 0.66, col: '#3b3e42', cl: 't' }; // 滑行道：只有遠景用這裡的路面，放大後由 site-taxiway.js 整條畫
RSTY[RGK.AIRS] = { w: 0.4, col: '#4a4a46', cl: '' }; // 機場聯絡道
const CITY_MAIN = { w: 0.78, col: '#4a4943', cl: 'yy', ln: [3.4], eg: 1 };
// 市區或鄉鎮聚落（路口畫行人穿越道、停止線退到穿越道外）
const mapUrban = (x, y) => inCity(x, y) || RTOWN.some((t) => Math.hypot(x - t.c[0], y - t.c[1]) <= t.r + 1);
const isHW = (k) => RD[k] === 4 || HWL[k] || (RD[k] === 7 && HG[k]);
const surf = (k) => RD[k] && RD[k] !== 4;
/** 鑽過平面國道下方的路：寬度與標線跟原本那條路一樣（漸暗的引道由 roadUnderDip 疊上去） */
const undSty = (k) =>
  RSTY[RGF[k]] ||
  (RD[k] === 3
    ? inCity(Math.floor(k / N), k % N)
      ? CITY_MAIN
      : RSTY[RGK.CNTY]
    : RSTY[RD[k] === 1 ? RGK.TWN : RGK.CITY]);
function sty(k) {
  const g = RG[k];
  if (g === RGK.UND) return undSty(k);
  if (g === RGK.CITY && RD[k] === 3) return CITY_MAIN;
  return RSTY[g] || RSTY[RGK.CITY];
}
// 一格的連線：兩向垂直（樓梯狀斜路或轉角）畫成斜切直線，其餘從中心連到各邊中點
// fill：是否補中心方塊（路面用；標線不補）
function roadSeg(px, py, c, ds, fill) {
  const cx = px + c / 2,
    cy = py + c / 2,
    em = (d) => [cx + (DIR[d][0] * c) / 2, cy + (DIR[d][1] * c) / 2];
  ctx.beginPath();
  if (ds.length === 2 && !ds.nc && DIR[ds[0]][0] !== -DIR[ds[1]][0] && DIR[ds[0]][1] !== -DIR[ds[1]][1]) {
    // 斜切：從一邊中點直接連到另一邊中點，略為延伸到格外，與相鄰格的直段接合不留縫
    const a = em(ds[0]),
      b = em(ds[1]);
    if (ds.tn) {
      turnTrace(ds.tn, cx, cy, c, () => 0);
      ctx.stroke();
      return;
    }
    const ex = (b[0] - a[0]) * 0.08,
      ey = (b[1] - a[1]) * 0.08;
    ctx.moveTo(a[0] - ex, a[1] - ey);
    ctx.lineTo(b[0] + ex, b[1] + ey);
    ctx.stroke();
    return;
  }
  for (const d of ds) {
    const e = em(d);
    ctx.moveTo(cx, cy);
    ctx.lineTo(e[0], e[1]);
  }
  ctx.stroke();
  if (fill) {
    const w = ctx.lineWidth;
    ctx.fillStyle = ctx.strokeStyle;
    // 路底收成圓頭，其他補滿中心方塊
    if (ds.length === 1) {
      ctx.beginPath();
      ctx.arc(cx, cy, w / 2, 0, TAU);
      ctx.fill();
    } else ctx.fillRect(cx - w / 2, cy - w / 2, w, w);
  }
}
const isTurn = (ds) =>
  ds.length === 2 && !ds.nc && DIR[ds[0]][0] !== -DIR[ds[1]][0] && DIR[ds[0]][1] !== -DIR[ds[1]][1];
// 路口格路面：各臂依所屬道路寬度繪製（避免整格套用路口寬度造成寬窄跳階），
// 中央方塊取兩向最寬者，相鄰兩臂之間補路緣轉角圓弧（約 6 公尺半徑，受格內空間限制）
function roadJunction(x, y, k, ds, c) {
  const cx = x * c + c / 2,
    cy = y * c + c / 2,
    own = (c * sty(k).w) / 2;
  const hwOf = (d) => {
    const a = x + DIR[d][0],
      b = y + DIR[d][1];
    const nk = a >= 0 && b >= 0 && a < N && b < N ? K(a, b) : -1;
    return nk >= 0 && surf(nk) ? Math.min(own, (c * sty(nk).w) / 2) : own;
  };
  const hw = [0, 0, 0, 0];
  for (const d of ds) hw[d] = Math.max(0.6, hwOf(d));
  let hV = 0,
    hH = 0;
  for (const d of ds) {
    if (DIR[d][0]) hH = Math.max(hH, hw[d]);
    else hV = Math.max(hV, hw[d]);
  }
  if (!hV) hV = hH;
  if (!hH) hH = hV;
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fillRect(cx - hV, cy - hH, hV * 2, hH * 2);
  for (const d of ds) {
    const dx = DIR[d][0],
      dy = DIR[d][1],
      h = hw[d];
    if (dx) ctx.fillRect(dx > 0 ? cx : x * c, cy - h, c / 2 + 0.4, h * 2);
    else ctx.fillRect(cx - h, dy > 0 ? cy : y * c, h * 2, c / 2 + 0.4);
  }
  if (c < 14) return;
  for (const dh of ds) {
    if (!DIR[dh][0]) continue;
    for (const dv of ds) {
      if (DIR[dv][0]) continue;
      // 兩臂之間的對角格也是路（兩路並排）時不做圓角
      const a = x + DIR[dh][0] + DIR[dv][0],
        b = y + DIR[dh][1] + DIR[dv][1];
      if (a >= 0 && b >= 0 && a < N && b < N && surf(K(a, b))) continue;
      const sx = DIR[dh][0],
        sy = DIR[dv][1];
      const ix = cx + sx * hw[dv],
        iy = cy + sy * hw[dh];
      const r = Math.min(0.3 * c, c / 2 - Math.max(hw[dv], hw[dh]) - 0.5);
      if (r < 1.5) continue;
      ctx.beginPath();
      ctx.moveTo(ix + sx * r, iy);
      ctx.arcTo(ix, iy, ix, iy + sy * r, r);
      ctx.lineTo(ix, iy);
      ctx.closePath();
      ctx.fill();
    }
  }
}
/** 繪製用的道路連線方向（已排除平行並排的橫向連線） */
function roadLinks(x, y) {
  if (ROAD_LINKS.src !== ROUTES) ROAD_LINKS = { src: ROUTES, m: [] };
  const k = K(x, y);
  return ROAD_LINKS.m[k] || (ROAD_LINKS.m[k] = roadLinksAt(x, y));
}
/** 各格的道路接法與倍率無關，算過就存著；換地圖時 ROUTES 會換新 @type {{ src: any, m: RoadLinks[] }} */
let ROAD_LINKS = { src: null, m: [] };
/**
 * 一格道路接往哪幾個方向；nc 不斜切、sm 與鄰路並排的接縫方向；tn、bk 每次畫路時依倍率重填
 * @typedef {number[] & { nc?: number, sm?: number[], tn?: RoadTurn | null, bk?: boolean }} RoadLinks
 * @returns {RoadLinks}
 */
function roadLinksAt(x, y) {
  const ds = /** @type {RoadLinks} */ ([]);
  // 相鄰格規定（與尋路共用 world.js 的 medParallel）：並排平行的兩條路不畫橫向連線，接縫改畫分隔島
  for (let i = 0; i < 4; i++) if (medRaw(x, y, i) && !medParallel(x, y, i)) ds.push(i);
  ds.sm = [0, 2].filter((i) => medRaw(x, y, i) && medParallel(x, y, i));
  // 轉角的對角格也是道路時（兩條平行路相鄰）不斜切
  if (ds.length === 2) {
    const a = x + DIR[ds[0]][0] + DIR[ds[1]][0],
      b = y + DIR[ds[0]][1] + DIR[ds[1]][1];
    if (a >= 0 && b >= 0 && a < N && b < N && surf(K(a, b))) ds.nc = 1;
  }
  return ds;
}
// 直線路段寬窄銜接：往較窄鄰格的那半格畫成漸縮梯形（車道縮減漸變段），避免一刀切出階梯
// 回傳每個方向的鄰格半寬（像素；無漸變則為本格半寬）
function roadTaperHw(x, y, k, ds, c) {
  const own = (c * sty(k).w) / 2,
    out = [own, own, own, own];
  if (ds.length > 2 || isTurn(ds)) return out;
  for (const d of ds) {
    const a = x + DIR[d][0],
      b = y + DIR[d][1];
    const nk = K(a, b);
    // 鄰格若是路口，由路口格負責銜接
    if (roadLinks(a, b).length > 2) continue;
    const hw = (c * sty(nk).w) / 2;
    if (hw < own - 0.5) out[d] = hw;
  }
  return out;
}
function roadStraight(x, y, ds, c, hwd, own) {
  const cx = x * c + c / 2,
    cy = y * c + c / 2;
  ctx.fillStyle = ctx.strokeStyle;
  // 路底（單向）才補中心方塊；兩向直通由兩段梯形在中心接合，避免方塊蓋掉漸變段
  if (ds.length === 1) ctx.fillRect(cx - own, cy - own, own * 2, own * 2);
  for (const d of ds) {
    const dx = DIR[d][0],
      dy = DIR[d][1],
      h1 = hwd[d];
    const ex = cx + (dx * c) / 2 + dx * 0.4,
      ey = cy + (dy * c) / 2 + dy * 0.4;
    ctx.beginPath();
    ctx.moveTo(cx - dy * own, cy + dx * own);
    ctx.lineTo(ex - dy * h1, ey + dx * h1);
    ctx.lineTo(ex + dy * h1, ey - dx * h1);
    ctx.lineTo(cx + dy * own, cy - dx * own);
    ctx.closePath();
    ctx.fill();
  }
}
/** 把畫面內的路格依等級分桶，順便收集路底與並排接縫 */
function roadBuckets(c, x0, x1, y0, y1) {
  const buck = {};
  /** @type {RoadEnd[]} */
  const ends = [];
  const seams = []; // 平行並排道路的接縫（只記 +x、+y 方向，避免重複）
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) {
      const k = K(x, y);
      if (surf(k) && !inTunnel(k)) {
        const ds = roadLinks(x, y);
        for (const i of ds.sm || []) seams.push([x, y, i]);
        ds.tn = c >= 8 && isTurn(ds) ? turnAt(x, y) : null;
        ds.bk = false;
        const end = roadEndOf(x, y, k, ds);
        if (end) ends.push(end);
        if (RG[k] === RGK.TWY ? c >= MAP_LOD_MID : RG[k] !== RGK.AIRS && onAirport(x, y)) continue; // 滑行道不套道路畫法；鋪路時誤伸進機場草地的巷子不畫
        const g = RD[k] === 7 ? RGK.RAMP : RG[k] || RGK.CITY;
        (buck[g] = buck[g] || []).push([x, y, k, ds]);
      }
    }
  return { buck, ends, seams };
}
/** 一格路面 */
function roadSurface(x, y, k, ds, c) {
  const s = sty(k);
  ctx.strokeStyle = s.col;
  ctx.lineWidth = Math.max(c < 6 ? 1 : 1.2, c * s.w);
  if (ds.length >= 3 && c >= 8) roadJunction(x, y, k, ds, c);
  else if (ds.tn) turnSurface(ds.tn, x, y, c);
  else {
    const hwd = c >= 8 ? roadTaperHw(x, y, k, ds, c) : null;
    const own = (c * s.w) / 2;
    if (hwd && hwd.some((h) => h !== own)) roadStraight(x, y, ds, c, hwd, own);
    else roadSeg(x * c, y * c, c, ds, 1);
  }
  if (c >= 8 && ds.length > 1 && !ds.tn) ds.bk = roadBlockFill(x, y, c, ds);
}
/** 道路：路面 → 分隔島 → 橋欄杆 → 標線 → 穿越道 → 地下道引道 → 國道 */
function roadPass(c, x0, x1, y0, y1) {
  const { buck, ends, seams } = roadBuckets(c, x0, x1, y0, y1);
  /** @param {number[]} gs 道路等級，依序畫 @param {(x: number, y: number, k: number, ds: any) => void} fn */
  const each = (gs, fn) => {
    for (const g of gs) for (const [x, y, k, ds] of buck[g] || []) fn(x, y, k, ds);
  };
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  const order = [RGK.PATH, RGK.IND, RGK.AIRS, RGK.TWY, RGK.TWN, RGK.CITY, RGK.UND, RGK.CNTY, RGK.PROV, RGK.RAMP];
  roadEndPads(ends, c);
  each(order, (x, y, k, ds) => roadSurface(x, y, k, ds, c));
  airTaxiwayPass(c, x0, x1, y0, y1);
  for (const [x, y, i] of seams) roadSeam(x, y, i, c);
  if (c >= 14) each(order, (x, y, k, ds) => roadBridgeRail(x, y, k, ds, c));
  if (c >= 20) {
    ctx.lineCap = 'butt';
    const sigSet = new Set(c >= 34 ? trafficSignalNodes() : []);
    each([RGK.TWN, RGK.CITY, RGK.CNTY, RGK.PROV, RGK.UND], (x, y, k, ds) => roadCellMarks(x, y, k, ds, c, sigSet));
    ctx.setLineDash([]);
  }
  if (c >= 34) each([RGK.CITY, RGK.TWN, RGK.CNTY, RGK.PROV, RGK.UND], (x, y, k, ds) => roadCrosswalk(x, y, k, ds, c));
  roadEndTops(ends, c);
  if (c >= 12) each([RGK.UND], (x, y, k, ds) => roadUnderDip(x, y, k, ds, c));
  hwPass(c, x0, x1, y0, y1);
  ctx.lineCap = 'butt';
  ctx.setLineDash([]);
}
// 路線標誌：國道（綠底）、快速道路與省道（白底）、縣道（黃底）、鄉道（灰底），中低倍率顯示
function routeShields(c, x0, x1, y0, y1) {
  if (c < 7 || c > 70) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 10px ' + FONT;
  const gap = Math.max(14, Math.round(220 / c));
  for (const r of ROUTES) {
    const n = r.cells.length;
    if (n < 6) continue;
    for (let i = Math.floor(gap / 2); i < n; i += gap) {
      const [x, y] = r.cells[i];
      if (x < x0 || x > x1 || y < y0 || y > y1 || inTunnel(K(x, y))) continue;
      const sx = (x + 0.5) * c,
        sy = (y + 0.5) * c,
        tw = ctx.measureText(r.n).width + 8;
      const hw = r.g === RGK.HWE || r.g === RGK.HWG,
        bg = hw
          ? '#2f6a3c'
          : r.g === RGK.EXP || r.g === RGK.PROV
            ? '#e6e2d6'
            : r.g === RGK.CNTY
              ? '#d9bf63'
              : '#9aa0a6',
        fg = hw ? '#fff' : '#1a1a18';
      ctx.fillStyle = 'rgba(0,0,0,.5)';
      rr(sx - tw / 2 + 1, sy - 7, tw, 15, 3);
      ctx.fill();
      ctx.fillStyle = bg;
      rr(sx - tw / 2, sy - 8, tw, 15, 3);
      ctx.fill();
      ctx.fillStyle = fg;
      ctx.fillText(r.n, sx, sy);
    }
  }
  ctx.restore();
}
