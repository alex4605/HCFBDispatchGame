// 大地圖繪製：道路分級、路口、漸縮段、國道路線標誌
// 由 map-bg.js 拆出：載入順序緊接在 map-bg.js 之後（同一個全域範圍，函式與常數照原順序）
'use strict';

// ===== 道路分級繪製 =====
// 地面道路樣式（依 RG）：w 路寬（格寬比例）、col 路面、cl 中線（yy 雙黃實線＝分向限制線、y 黃虛線＝分向線）、ed 路緣
// 近看標線（臺灣道路交通標誌標線號誌設置規則）：ln 車道線（白虛線，距中線公尺）、eg 路面邊線（白實線，距路緣公尺）
const RSTY = {};
RSTY[RGK.PROV] = { w: 0.8, col: '#5d594e', cl: 'yy', ed: 'rgba(235,230,215,.35)', ln: [3.5], eg: 1.2 };
RSTY[RGK.CNTY] = { w: 0.66, col: '#545045', cl: 'y', ed: 'rgba(235,230,215,.25)', eg: 1 };
RSTY[RGK.CITY] = { w: 0.6, col: '#43423c', cl: 'y', ed: '', eg: 1 };
RSTY[RGK.TWN] = { w: 0.48, col: '#4b473d', cl: 'y', ed: '', eg: 0.6 };
RSTY[RGK.IND] = { w: 0.32, col: '#5e5442', cl: '', ed: '' };
RSTY[RGK.PATH] = { w: 0.24, col: '#3f3d37', cl: '', ed: '' };
RSTY[RGK.UND] = { w: 0.56, col: '#2b2a25', cl: '', ed: '' };
RSTY[RGK.RAMP] = { w: 0.46, col: '#676050', cl: '', ed: '' };
RSTY[RGK.TWY] = { w: 0.66, col: '#2f3034', cl: 't', ed: '' }; // 滑行道：深色道面、黃色中線、藍色邊燈
RSTY[RGK.AIRS] = { w: 0.4, col: '#4a4a46', cl: '', ed: '' }; // 機場聯絡道
const CITY_MAIN = { w: 0.78, col: '#4a4943', cl: 'yy', ed: '', ln: [3.4], eg: 1 };
// 市區或鄉鎮聚落（路口畫行人穿越道、停止線退到穿越道外）
const mapUrban = (x, y) => inCity(x, y) || RTOWN.some((t) => Math.hypot(x - t.c[0], y - t.c[1]) <= t.r + 1);
const isHW = (k) => RD[k] === 4 || HWL[k] || (RD[k] === 7 && HG[k]);
const surf = (k) => RD[k] && RD[k] !== 4;
function sty(k) {
  const g = RG[k];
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
    if (ds.cv) {
      // 單一轉角：以格中心為控制點的二次曲線，兩端切線與直段一致，路面與標線都平順銜接
      ctx.moveTo(a[0], a[1]);
      ctx.quadraticCurveTo(cx, cy, b[0], b[1]);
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
    ctx.fillRect(cx - w / 2, cy - w / 2, w, w);
  }
}
const isTurn = (ds) =>
  ds.length === 2 && !ds.nc && DIR[ds[0]][0] !== -DIR[ds[1]][0] && DIR[ds[0]][1] !== -DIR[ds[1]][1];
// 路口格路面：各臂依所屬道路寬度繪製（不再整格套用路口本身寬度造成寬窄跳階），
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
  const ds = /** @type {number[] & {nc?:number, cv?:number}} */ ([]);
  // 相鄰格規定（與尋路共用 world.js 的 medParallel）：並排平行的兩條路不畫橫向連線，接縫改畫分隔島
  for (let i = 0; i < 4; i++) if (medRaw(x, y, i) && !medParallel(x, y, i)) ds.push(i);
  return ds;
}
// 直線路段寬窄銜接：往較窄鄰格的那半格畫成漸縮梯形（車道縮減漸變段），不再一刀切出階梯
// 回傳每個方向的鄰格半寬（像素；無漸變則為本格半寬）
function roadTaperHw(x, y, k, ds, c) {
  const own = (c * sty(k).w) / 2,
    out = [own, own, own, own];
  if (ds.length > 2 || isTurn(ds)) return out;
  for (const d of ds) {
    const a = x + DIR[d][0],
      b = y + DIR[d][1];
    const nk = K(a, b);
    // 鄰格若是路口或轉角，由路口格負責銜接
    const nd = roadLinks(a, b);
    if (nd.length > 2 || isTurn(nd)) continue;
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
function roadPass(c, x0, x1, y0, y1) {
  const hd = []; // 每格的高速公路連線方向
  const buck = {};
  const seams = []; // 平行並排道路的接縫（只記 +x、+y 方向，避免重複）
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) {
      const k = K(x, y);
      if (surf(k)) {
        const ds = roadLinks(x, y);
        for (const i of [0, 2]) if (medRaw(x, y, i) && medParallel(x, y, i)) seams.push([x, y, i]);
        // 轉角的對角格也是道路時（兩條平行路相鄰）不斜切
        if (ds.length === 2) {
          const a = x + DIR[ds[0]][0] + DIR[ds[1]][0],
            b = y + DIR[ds[0]][1] + DIR[ds[1]][1];
          if (a >= 0 && b >= 0 && a < N && b < N && surf(K(a, b))) ds.nc = 1;
        }
        // 單一轉角（前後都不是斜切轉角，即非樓梯狀斜路）改畫平順曲線
        if (isTurn(ds)) {
          let stair = false;
          for (const d of ds) {
            const a = x + DIR[d][0],
              b = y + DIR[d][1];
            if (a < 0 || b < 0 || a >= N || b >= N) continue;
            const nd = roadLinks(a, b);
            if (nd.length === 2 && nd.filter((i) => DIR[i][0]).length === 1) stair = true;
          }
          if (!stair) ds.cv = 1;
        }
        const g = RD[k] === 7 ? RGK.RAMP : RG[k] || RGK.CITY;
        (buck[g] = buck[g] || []).push([x, y, k, ds]);
      }
      if (isHW(k)) {
        const ds = [];
        for (let i = 0; i < 4; i++) {
          const a = x + DIR[i][0],
            b = y + DIR[i][1];
          if (a < 0 || b < 0 || a >= N || b >= N) continue;
          const nk = K(a, b);
          const fam = (g) => (g === RGK.EXP ? 2 : g ? 1 : 0); // 國道（高架、平面）同一族，快速道路另一族
          if (isHW(nk) && (fam(HG[nk]) === fam(HG[k]) || RD[k] === 7 || RD[nk] === 7)) ds.push(i);
        }
        hd.push([x, y, k, ds]);
      }
    }
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  const order = [RGK.PATH, RGK.IND, RGK.AIRS, RGK.TWY, RGK.TWN, RGK.CITY, RGK.UND, RGK.CNTY, RGK.PROV, RGK.RAMP];
  // 路面
  for (const g of order) {
    const L = buck[g];
    if (!L) continue;
    for (const [x, y, k, ds] of L) {
      const s = sty(k);
      ctx.strokeStyle = s.col;
      ctx.lineWidth = Math.max(c < 6 ? 1 : 1.2, c * s.w);
      if (ds.length >= 3 && c >= 8) roadJunction(x, y, k, ds, c);
      else {
        const hwd = c >= 8 ? roadTaperHw(x, y, k, ds, c) : null;
        const own = (c * s.w) / 2;
        if (hwd && hwd.some((h) => h !== own)) roadStraight(x, y, ds, c, hwd, own);
        else roadSeg(x * c, y * c, c, ds, 1);
      }
    }
  }
  // 平行並排道路接縫：補齊兩路之間的路面；有分隔島處（MEDB）畫緣石＋植栽帶＋行道樹，
  // 寬度足夠時在小路側畫路邊停車格（只在地面一般路段，不在橋、匝道或高架下）；開口處留白供換車道
  for (const [x, y, i] of seams) {
    const a = x + DIR[i][0],
      b = y + DIR[i][1];
    const kA = K(x, y),
      kB = K(a, b);
    const wA = sty(kA).w,
      wB = sty(kB).w,
      hA = (c * wA) / 2,
      hB = (c * wB) / 2;
    const hz = i === 0; // 並排在 x 方向（道路沿 y 延伸）
    const e0 = (hz ? x : y) * c + c / 2 + hA,
      e1 = (hz ? a : b) * c + c / 2 - hB;
    const along = (hz ? y : x) * c;
    const rect = (p0, p1, col, l0, l1) => {
      if (p1 <= p0) return;
      const q0 = l0 === undefined ? 0 : l0,
        q1 = l1 === undefined ? c + 0.4 : l1;
      ctx.fillStyle = col;
      if (hz) ctx.fillRect(p0, along + q0, p1 - p0, q1 - q0);
      else ctx.fillRect(along + q0, p0, q1 - q0, p1 - p0);
    };
    rect(e0, e1, sty(wA <= wB ? kA : kB).col);
    const shut = (MEDB[kA] >> i) & 1;
    if (!shut || c < 8 || e1 - e0 < 1.5) continue;
    const ppm = c / 20,
      G = e1 - e0;
    // 分隔島貼大路側（約 2 公尺）；剩餘空間在小路側做路邊停車
    const bigA = wA >= wB;
    const iw = G >= 6 * ppm ? 2 * ppm : Math.max(1, G * 0.7);
    const i0 = G >= 6 * ppm ? (bigA ? e0 + 0.3 * ppm : e1 - 0.3 * ppm - iw) : e0 + (G - iw) / 2,
      i1 = i0 + iw;
    // 開口兩端收圓頭：相鄰格不是分隔島時縮短 1.5 公尺
    const prev = hz ? K(x, y - 1) : K(x - 1, y),
      next = hz ? K(x, y + 1) : K(x + 1, y);
    const shutAt = (kk) => kk >= 0 && kk < N * N && (MEDB[kk] >> i) & 1;
    const l0 = shutAt(prev) ? 0 : 1.5 * ppm,
      l1 = shutAt(next) ? c + 0.4 : c - 1.5 * ppm;
    rect(i0, i1, '#8a867a', l0, l1);
    if (iw > 3) rect(i0 + 0.7, i1 - 0.7, '#3e5537', l0 + 0.7, l1 - 0.7);
    if (c < 34) continue;
    // 行道樹：約每 8 公尺一棵，樹冠略超出植栽帶
    const mid = (i0 + i1) / 2,
      tr = Math.max(1.5, Math.min(2.4 * ppm, iw * 1.2));
    for (let t = l0 + 4 * ppm; t < l1 - 2 * ppm; t += 8 * ppm) {
      const px = hz ? mid : along + t,
        py = hz ? along + t : mid;
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.beginPath();
      ctx.arc(px + tr * 0.25, py + tr * 0.3, tr, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#2f5d34';
      ctx.beginPath();
      ctx.arc(px, py, tr, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(120,170,90,.45)';
      ctx.beginPath();
      ctx.arc(px - tr * 0.3, py - tr * 0.3, tr * 0.5, 0, TAU);
      ctx.fill();
    }
    // 路邊停車格：每格完整白實線長方形框（2 公尺深 × 5.5 公尺長、格間 0.5 公尺），只在地面一般道路，橋、匝道、高架下不畫
    const ground = (kk) => RD[kk] !== 6 && RD[kk] !== 7 && !HWL[kk];
    const p0 = bigA ? i1 + 0.3 * ppm : e0 + 0.2 * ppm,
      p1 = bigA ? e1 - 0.2 * ppm : i0 - 0.3 * ppm;
    if (G >= 6 * ppm && p1 - p0 >= 2 * ppm && ground(kA) && ground(kB)) {
      const q0 = bigA ? p1 - 2 * ppm : p0,
        q1 = q0 + 2 * ppm,
        lw = Math.max(0.6, 0.12 * ppm),
        col = 'rgba(236,234,226,.55)',
        sl = 5.5 * ppm,
        pitch = 6 * ppm;
      const n = Math.floor((l1 - l0 - 0.4 * ppm + 0.5 * ppm) / pitch);
      const s0 = l0 + (l1 - l0 - (n * pitch - 0.5 * ppm)) / 2;
      for (let j = 0; j < n; j++) {
        const t0 = s0 + j * pitch,
          t1 = t0 + sl;
        rect(q0, q1, col, t0, t0 + lw);
        rect(q0, q1, col, t1 - lw, t1);
        rect(q0, q0 + lw, col, t0, t1);
        rect(q1 - lw, q1, col, t0, t1);
      }
    }
  }
  // 橋：欄杆
  if (c >= 14)
    for (const g of order) {
      const L = buck[g];
      if (!L) continue;
      for (const [x, y, k, ds] of L) {
        if (RD[k] !== 6 || HWL[k]) continue;
        const s = sty(k),
          w = (c * s.w) / 2 + c * 0.04;
        ctx.fillStyle = 'rgba(200,196,184,.55)';
        const hz = ds.some((d) => DIR[d][0]);
        if (hz) {
          ctx.fillRect(x * c, y * c + c / 2 - w - 1, c + 0.6, 1.5);
          ctx.fillRect(x * c, y * c + c / 2 + w, c + 0.6, 1.5);
        } else {
          ctx.fillRect(x * c + c / 2 - w - 1, y * c, 1.5, c + 0.6);
          ctx.fillRect(x * c + c / 2 + w, y * c, 1.5, c + 0.6);
        }
      }
    }
  // 標線
  if (c >= 20) {
    ctx.lineCap = 'butt';
    const ppm = c / 20;
    const sigSet = new Set(c >= 34 && typeof trafficSignalNodes === 'function' ? trafficSignalNodes() : []);
    // 一格的道路連線數（判斷路口；與路面同一套相鄰格規定）
    const nbr = (x, y) => (x < 0 || y < 0 || x >= N || y >= N || !surf(K(x, y)) ? 0 : roadLinks(x, y).length);
    for (const g of [RGK.TWN, RGK.CITY, RGK.CNTY, RGK.PROV, RGK.TWY]) {
      const L = buck[g];
      if (!L) continue;
      for (const [x, y, k, ds] of L) {
        const s = sty(k);
        if (!s.cl || (ds.length > 2 && s.cl !== 't')) continue;
        if (s.cl === 't') {
          ctx.setLineDash([]);
          ctx.strokeStyle = 'rgba(240,200,80,.75)';
          ctx.lineWidth = Math.max(1, c * 0.025);
          roadSeg(x * c, y * c, c, ds);
          if (c >= 34 && (x + y) % 2 === 0) {
            ctx.fillStyle = '#4a8aff';
            for (const o of [-0.32, 0.32]) {
              const hz = ds.some((d) => DIR[d][0]);
              ctx.beginPath();
              ctx.arc(
                x * c + c / 2 + (hz ? 0 : o * c),
                y * c + c / 2 + (hz ? o * c : 0),
                Math.max(1, c * 0.03),
                0,
                TAU,
              );
              ctx.fill();
            }
          }
          continue;
        }
        // 直線路段（含路底）才畫車道線與邊線；轉角只畫中線
        const straight =
          ds.length === 1 || (ds.length === 2 && DIR[ds[0]][0] === -DIR[ds[1]][0] && DIR[ds[0]][1] === -DIR[ds[1]][1]);
        const hz = ds.some((d) => DIR[d][0]);
        // 接近路口（相鄰格為三向以上路口）的方向
        const jd = straight ? ds.filter((d) => nbr(x + DIR[d][0], y + DIR[d][1]) >= 3) : [];
        if (s.cl === 'y') {
          // 分向線：黃虛線（線段 4 公尺、間距 6 公尺）；近路口改為雙黃實線（分向限制線）
          if (c >= 34 && jd.length && s.w >= 0.6) {
            ctx.setLineDash([]);
            ctx.strokeStyle = 'rgba(225,190,90,.7)';
            ctx.lineWidth = Math.max(1, c * 0.04);
            roadSeg(x * c, y * c, c, ds);
            ctx.strokeStyle = s.col;
            ctx.lineWidth = Math.max(0.6, c * 0.014);
            roadSeg(x * c, y * c, c, ds);
          } else {
            ctx.strokeStyle = 'rgba(225,190,90,.62)';
            ctx.lineWidth = Math.max(1, Math.min(c * 0.025, 0.15 * ppm + 0.6));
            ctx.setLineDash(c >= 34 ? [4 * ppm, 6 * ppm] : [c * 0.22, c * 0.12]);
            roadSeg(x * c, y * c, c, ds);
          }
        } else {
          ctx.setLineDash([]);
          ctx.strokeStyle = 'rgba(225,190,90,.7)';
          ctx.lineWidth = Math.max(1, c * (c >= 34 ? 0.04 : 0.05));
          roadSeg(x * c, y * c, c, ds);
          ctx.strokeStyle = s.col;
          ctx.lineWidth = Math.max(0.6, c * 0.014);
          roadSeg(x * c, y * c, c, ds);
        }
        ctx.setLineDash([]);
        if (c >= 34 && ds.cv) {
          // 平順轉角：邊線與車道線沿曲線偏移（兩端各自沿直段法線偏移，控制點取兩法線偏移和）
          const hw2 = (c * s.w) / 2,
            cx = x * c + c / 2,
            cy = y * c + c / 2,
            A = DIR[ds[0]],
            B = DIR[ds[1]];
          const curve = (o, dash) => {
            const nax = A[1],
              nay = -A[0],
              nbx = -B[1],
              nby = B[0];
            ctx.setLineDash(dash ? [4 * ppm, 6 * ppm] : []);
            ctx.beginPath();
            ctx.moveTo(cx + (A[0] * c) / 2 + nax * o, cy + (A[1] * c) / 2 + nay * o);
            ctx.quadraticCurveTo(
              cx + (nax + nbx) * o,
              cy + (nay + nby) * o,
              cx + (B[0] * c) / 2 + nbx * o,
              cy + (B[1] * c) / 2 + nby * o,
            );
            ctx.stroke();
          };
          ctx.strokeStyle = 'rgba(236,234,226,.55)';
          ctx.lineWidth = Math.max(0.8, 0.15 * ppm);
          if (s.eg) for (const sg of [-1, 1]) curve(sg * (hw2 - s.eg * ppm), false);
          if (s.ln) for (const m of s.ln) for (const sg of [-1, 1]) curve(sg * m * ppm, true);
          ctx.setLineDash([]);
        }
        if (c < 34 || !straight) continue;
        const hw = (c * s.w) / 2,
          px0 = x * c,
          py0 = y * c,
          mid = hz ? py0 + c / 2 : px0 + c / 2;
        const lw = Math.max(0.8, 0.15 * ppm);
        // 沿路方向的一條線：o 為距中線像素（正負兩側），dash 為虛線
        // 號誌路口前的機車停等區與汽車停止線之間不畫車道線（臨路口端 t0～t1 留白）
        let t0 = c,
          t1 = c;
        for (const d of jd) {
          const jx = x + DIR[d][0],
            jy = y + DIR[d][1];
          if (!sigSet.has(K(jx, jy))) continue;
          let hwX = 0;
          for (let e = 0; e < 4; e++) {
            if (DIR[e][0] * DIR[d][0] + DIR[e][1] * DIR[d][1] !== 0) continue;
            const a = jx + DIR[e][0],
              b = jy + DIR[e][1];
            if (a >= 0 && b >= 0 && a < N && b < N && surf(K(a, b))) hwX = Math.max(hwX, (c * sty(K(a, b)).w) / 2);
          }
          const cut = Math.max(0, hwX + 7.3 * ppm - c / 2);
          if (DIR[d][0] + DIR[d][1] > 0) {
            t0 = c - cut;
            t1 = c;
          } else {
            t0 = 0;
            t1 = cut;
          }
        }
        const line = (o, col, dash) => {
          ctx.fillStyle = col;
          const seg = dash ? 10 * ppm : c;
          const on = dash ? 4 * ppm : c;
          const base = hz ? px0 : py0;
          const put = (a, l) => {
            if (l <= 0) return;
            if (hz) ctx.fillRect(base + a, mid + o - lw / 2, l, lw);
            else ctx.fillRect(mid + o - lw / 2, base + a, lw, l);
          };
          for (let t = 0; t < c; t += seg) {
            const e = t + Math.min(on, c - t);
            // 扣掉留白區段
            put(t, Math.min(e, t0) - t);
            put(Math.max(t, t1), e - Math.max(t, t1));
          }
        };
        // 寬窄漸變的半格：直線標線留白，邊線改沿漸縮斜邊畫
        const hwd = roadTaperHw(x, y, k, ds, c);
        for (const d of ds) {
          if (hwd[d] >= hw - 0.5) continue;
          if (DIR[d][0] + DIR[d][1] > 0) {
            t0 = Math.min(t0, c / 2);
            t1 = c;
          } else {
            t0 = 0;
            t1 = Math.max(t1, c / 2);
          }
          if (!s.eg) continue;
          const dx = DIR[d][0],
            dy = DIR[d][1],
            ccx = px0 + c / 2,
            ccy = py0 + c / 2;
          ctx.strokeStyle = 'rgba(236,234,226,.55)';
          ctx.lineWidth = lw;
          ctx.beginPath();
          for (const sg of [-1, 1]) {
            const o0 = sg * (hw - s.eg * ppm),
              o1 = sg * Math.max(0.5 * ppm, hwd[d] - s.eg * ppm);
            ctx.moveTo(ccx - dy * o0, ccy + dx * o0);
            ctx.lineTo(ccx + (dx * c) / 2 - dy * o1, ccy + (dy * c) / 2 + dx * o1);
          }
          ctx.stroke();
        }
        // 路面邊線（白實線）：區隔車道與路肩／機慢車空間
        if (s.eg) for (const sg of [-1, 1]) line(sg * (hw - s.eg * ppm), 'rgba(236,234,226,.55)', false);
        // 車道線：白虛線；近路口一格改為白實線（禁止變換車道線）
        if (s.ln)
          for (const m of s.ln) for (const sg of [-1, 1]) line(sg * m * ppm, 'rgba(236,234,226,.55)', !jd.length);
        // 指向線：近路口的進入車道（右側通行）畫直行＋轉向箭頭
        if (s.ln && c >= 60)
          for (const d of jd) {
            const dx = DIR[d][0],
              dy = DIR[d][1];
            const rx = -dy,
              ry = dx;
            const ccx = px0 + c / 2 + dx * 2 * ppm,
              ccy = py0 + c / 2 + dy * 2 * ppm;
            const lanes = [s.ln[0] / 2, (s.ln[0] + (hw / ppm - s.eg)) / 2];
            lanes.forEach((lm, li) => {
              ctx.save();
              ctx.translate(ccx + rx * lm * ppm, ccy + ry * lm * ppm);
              ctx.rotate(Math.atan2(dy, dx));
              ctx.fillStyle = 'rgba(236,234,226,.62)';
              const A = 2.6 * ppm,
                w = 0.18 * ppm;
              ctx.fillRect(-A, -w, A * 1.4, w * 2);
              ctx.beginPath();
              ctx.moveTo(A, 0);
              ctx.lineTo(A * 0.35, -0.55 * ppm);
              ctx.lineTo(A * 0.35, 0.55 * ppm);
              ctx.fill();
              // 內側車道兼左轉、外側車道兼右轉
              const sd = li === 0 ? -1 : 1;
              ctx.fillRect(-A * 0.2, sd > 0 ? 0 : -0.9 * ppm, w * 2, 0.9 * ppm);
              ctx.beginPath();
              ctx.moveTo(-A * 0.2 + w, sd * 1.5 * ppm);
              ctx.lineTo(-A * 0.2 - 0.4 * ppm, sd * 0.8 * ppm);
              ctx.lineTo(-A * 0.2 + 0.4 * ppm + w * 2, sd * 0.8 * ppm);
              ctx.fill();
              ctx.restore();
            });
          }
      }
    }
    ctx.setLineDash([]);
  }
  // 行人穿越道（枕木紋：白色縱向粗線，線寬 0.45 公尺、間距 0.6 公尺，寬 3 公尺）＋市區路口 10 公尺紅線禁停
  if (c >= 34) {
    const ppm = c / 20;
    for (const g of [RGK.CITY, RGK.TWN, RGK.CNTY, RGK.PROV]) {
      const L = buck[g];
      if (!L) continue;
      for (const [x, y, k, ds] of L) {
        if (ds.length < 3) continue;
        const city = inCity(x, y);
        if (!mapUrban(x, y)) continue;
        const cx = x * c + c / 2,
          cy = y * c + c / 2;
        const hwAt = (d) => {
          const a = x + DIR[d][0],
            b = y + DIR[d][1];
          return (c * sty(a >= 0 && b >= 0 && a < N && b < N && surf(K(a, b)) ? K(a, b) : k).w) / 2;
        };
        for (const d of ds) {
          const dx = DIR[d][0],
            dy = DIR[d][1];
          // 該臂緊鄰另一個路口（兩路口相距不到一格）時，這一臂不畫穿越道與紅線，避免夾在兩路口之間
          if (roadLinks(x + dx, y + dy).length >= 3) continue;
          const hwO = hwAt(d);
          // 橫交道路半寬：垂直方向兩臂取較寬者
          let hwX = 0;
          for (const e of ds) if (DIR[e][0] * dx + DIR[e][1] * dy === 0) hwX = Math.max(hwX, hwAt(e));
          if (!hwX) hwX = hwAt(d);
          const a0 = hwX + 0.8 * ppm,
            a1 = a0 + 3 * ppm;
          const rect = (b0, b1, l0, l1) => mapSigRect(ctx, cx, cy, dx, dy, b0, b1, l0, l1);
          // 先蓋掉穿越道範圍內延伸過來的中線／車道線
          ctx.fillStyle = sty(k).col;
          rect(a0, a1, -hwO + 0.2 * ppm, hwO - 0.2 * ppm);
          ctx.fillStyle = 'rgba(232,230,222,.5)';
          const bw = 0.45 * ppm,
            pitch = 1.05 * ppm;
          for (let l = -hwO + 0.5 * ppm; l + bw <= hwO - 0.3 * ppm; l += pitch) rect(a0, a1, l, l + bw);
          // 紅線：交岔路口 10 公尺內禁止臨時停車（市區）
          if (city) {
            ctx.fillStyle = 'rgba(220,38,38,.75)';
            const rw = Math.max(0.8, 0.22 * ppm);
            for (const sg of [-1, 1])
              rect(hwX, hwX + 10 * ppm, sg * hwO - (sg > 0 ? rw : 0), sg * hwO + (sg < 0 ? rw : 0));
          }
        }
      }
    }
  }
  // 高速公路：先畫平面段，再畫高架（含陰影）
  ctx.lineCap = 'butt';
  const hsty = (g) =>
    g === RGK.EXP
      ? { w: 0.74, col: '#5d5a66' }
      : g === RGK.HWG
        ? { w: 0.86, col: '#615a4b' }
        : { w: 0.88, col: '#6b6454' };
  for (const pass of [0, 1]) {
    for (const [x, y, k, ds] of hd) {
      const g = HG[k] || RGK.HWE,
        el = g !== RGK.HWG;
      if ((pass === 1) !== el) continue;
      const s = hsty(g);
      if (el && c >= 6) {
        ctx.strokeStyle = 'rgba(0,0,0,.35)';
        ctx.lineWidth = c * s.w;
        ctx.save();
        ctx.translate(c * 0.14, c * 0.16);
        roadSeg(x * c, y * c, c, ds, 1);
        ctx.restore();
      }
      ctx.strokeStyle = s.col;
      ctx.lineWidth = Math.max(1.6, c * s.w);
      roadSeg(x * c, y * c, c, ds, 1);
    }
    if (c >= 16)
      for (const [x, y, k, ds] of hd) {
        const g = HG[k] || RGK.HWE,
          el = g !== RGK.HWG;
        if ((pass === 1) !== el || ds.length > 2) continue;
        const s = hsty(g);
        ctx.strokeStyle = 'rgba(235,232,220,.45)';
        ctx.lineWidth = Math.max(1, c * 0.02);
        ctx.setLineDash([c * 0.2, c * 0.14]);
        for (const o of [-0.17, 0.17]) {
          ctx.save();
          const hz = ds.some((d) => DIR[d][0]);
          ctx.translate(hz ? 0 : o * c * s.w, hz ? o * c * s.w : 0);
          roadSeg(x * c, y * c, c, ds);
          ctx.restore();
        }
        ctx.setLineDash([]);
        ctx.strokeStyle = el ? 'rgba(210,206,190,.5)' : 'rgba(140,170,110,.55)';
        ctx.lineWidth = Math.max(1, c * 0.03);
        for (const o of [-0.46, 0.46]) {
          ctx.save();
          const hz = ds.some((d) => DIR[d][0]);
          ctx.translate(hz ? 0 : o * c * s.w, hz ? o * c * s.w : 0);
          roadSeg(x * c, y * c, c, ds);
          ctx.restore();
        }
      }
  }
  // 地下道：畫在平面國道之上，道路進入國道路面處的出入口（暗色洞口與擋土牆）
  if (c >= 12) {
    const L = buck[RGK.UND] || [];
    for (const [x, y, k, ds] of L)
      for (const d of ds) {
        const s = sty(k),
          hw = (c * s.w) / 2,
          cx = x * c + c / 2,
          cy = y * c + c / 2,
          e = c * 0.43;
        ctx.fillStyle = 'rgba(0,0,0,.7)';
        if (DIR[d][0]) ctx.fillRect(cx + DIR[d][0] * e - c * 0.03, cy - hw, c * 0.06, hw * 2);
        else ctx.fillRect(cx - hw, cy + DIR[d][1] * e - c * 0.03, hw * 2, c * 0.06);
        ctx.fillStyle = 'rgba(190,186,170,.55)';
        if (DIR[d][0]) {
          ctx.fillRect(cx + DIR[d][0] * e - c * 0.03, cy - hw - 2, c * 0.06, 2);
          ctx.fillRect(cx + DIR[d][0] * e - c * 0.03, cy + hw, c * 0.06, 2);
        } else {
          ctx.fillRect(cx - hw - 2, cy + DIR[d][1] * e - c * 0.03, 2, c * 0.06);
          ctx.fillRect(cx + hw, cy + DIR[d][1] * e - c * 0.03, 2, c * 0.06);
        }
      }
  }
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
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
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
