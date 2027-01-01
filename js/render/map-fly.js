// 戰略地圖：現場模式的案件標籤、鏡頭飛行、邊緣提示、小地圖與點選判定（由 map-draw.js 拆出）
'use strict';
// 地圖現場模式的門檻（每格像素）
const SC_MAP = 56,
  SC_FADE = 12;
// 現場模式下的案件標籤：案類、報數與受困、作業進度，畫在災點上方
function mapIncTag(inc, d, c, m) {
  const cx = (inc.x + 0.5) * c,
    cy = (inc.y + 0.5) * c - c * 1.15;
  const lb =
    (inc.rev
      ? d.n
      : ldgWait(inc)
        ? '等待' + (ldgSoft(inc) ? '落地' : '迫降') + ' · ' + ldgTxt(inc)
        : '未到場 · 災情未明') +
    (inc.rev && inc.pm.lvl > 1 ? '　第' + inc.pm.lvl + '報' : '') +
    (inc.rev && inc.pm.trap > 0 ? '　困' + inc.pm.trap : '');
  const k = mapTagK(c);
  ctx.font = '600 ' + Math.max(11, m * 0.3) * k + 'px ' + FONT;
  const tw = ctx.measureText(lb).width + 16 * k,
    th = Math.max(18, m * 0.48) * k,
    col = inc.rev ? d.col : C.unk;
  ctx.fillStyle = 'rgba(10,10,9,.82)';
  rr(cx - tw / 2, cy - th / 2, tw, th, 4);
  ctx.fill();
  ctx.fillStyle = col;
  ctx.fillRect(cx - tw / 2, cy - th / 2, 4, th);
  const fr = Math.max(0, Math.min(1, inc.work > 0 ? inc.work / inc.dur : inc.left / inc.max));
  ctx.fillStyle = 'rgba(255,255,255,.12)';
  ctx.fillRect(cx - tw / 2 + 4, cy + th / 2 - 3, tw - 4, 3);
  ctx.fillStyle = col;
  ctx.fillRect(cx - tw / 2 + 4, cy + th / 2 - 3, (tw - 4) * fr, 3);
  ctx.fillStyle = '#eceae3';
  ctx.fillText(lb, cx + 2, cy - 1);
  if (sel === inc.id) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    rr(cx - tw / 2 - 3, cy - th / 2 - 3, tw + 6, th + 6, 6);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
// 現場圖層的文字原本隨格子放大；地圖放大時格子很大，用代理把字級限制在 max 像素內
function fontCap(g, max) {
  if (g._cap && g._capMax === max) return g._cap;
  g._capMax = max;
  return (g._cap = new Proxy(g, {
    get: (o, k) => {
      const v = o[k];
      return typeof v === 'function' ? v.bind(o) : v;
    },
    set: (o, k, v) => {
      if (k === 'font') v = String(v).replace(/([\d.]+)px/, (a, n) => Math.min(+n, max) + 'px');
      o[k] = v;
      return true;
    },
  }));
}
// 選取案件時鏡頭飛到現場：先拉遠、移過去、再拉近（距離越遠拉得越高；就在附近則直接滑過去）。
// 貼著近景橫掃半張地圖時沿途的細節來不及畫；拉遠只用到現成的整張底圖，途中同時把目的地的近景先畫好（map-cache.js）
/** @typedef {{ t0: number, dur: number, k: number, x0: number, y0: number, x1: number, y1: number, S: number, at: (s: number) => [number, number], c1: number, to: { x: number, y: number }, sheet: boolean }} MapFly */
/** @type {MapFly | null} */
let fly = null;
const FLY_C = 84; // 飛到現場時的每格像素（高於 SC_MAP，進入地圖現場模式）
const FLY_RHO = 1.3; // 拉遠的程度：越大飛得越高
/**
 * 拉遠再拉近的路徑（van Wijk 平滑縮放）：w 為畫面寬（格）、d 為距離（格）
 * @param {number} w0 @param {number} w1 @param {number} d
 * @returns {{ S: number, at: (s: number) => [number, number] }} 路徑長，以及走到 s 時的 [移動比例, 畫面寬]
 */
function flyPath(w0, w1, d) {
  if (d < 0.01) {
    const L = Math.log(w1 / w0);
    return { S: Math.abs(L) / FLY_RHO, at: (s) => [1, w0 * Math.exp(L * s)] };
  }
  const p2 = FLY_RHO * FLY_RHO,
    b = (w, sg) => (w1 * w1 - w0 * w0 + sg * p2 * p2 * d * d) / (2 * w * p2 * d),
    r = (v) => -Math.asinh(v),
    r0 = r(b(w0, 1)),
    len = (r(b(w1, -1)) - r0) / FLY_RHO;
  return {
    S: len,
    at: (s) => {
      const q = r0 + FLY_RHO * len * s;
      return [((w0 / p2) * (Math.cosh(r0) * Math.tanh(q) - Math.sinh(r0))) / d, (w0 * Math.cosh(r0)) / Math.cosh(q)];
    },
  };
}
/** 地圖隱藏（手機切到別的分頁）時要去的地方：等地圖顯示再過去；still：直接置中，不飛 @type {{ x: number, y: number, still?: boolean } | null} */
let flyWait = null;
/** 地圖重新顯示：去隱藏期間點選的地方 */
function flyResume() {
  const o = flyWait;
  if (!o) return;
  if (o.still) center(o);
  else flyTo(o);
}
function flyTo(o) {
  flyWait = null;
  if (!cw || !ch) {
    // 看不到地圖時寬高是 0，算不出路徑
    flyWait = { x: o.x, y: o.y };
    return;
  }
  const c0 = cell(),
    c1 = Math.max(zoom, Math.min(6, FLY_C / base)) * base,
    x0 = (cam.x + cw / 2) / c0,
    y0 = (cam.y + ch / 2) / c0,
    x1 = o.x + 0.5,
    y1 = o.y + 0.5,
    P = flyPath(cw / c0, cw / c1, Math.hypot(x1 - x0, y1 - y0)),
    lim = (v, m) => (m < 0 ? m / 2 : Math.max(0, Math.min(m, v)));
  fly = {
    t0: -1,
    dur: Math.max(0.6, Math.min(1.3, P.S * 0.32)),
    k: 0,
    sheet: false,
    x0,
    y0,
    x1,
    y1,
    ...P,
    c1,
    to: { x: lim(x1 * c1 - cw / 2, c1 * N - cw), y: lim(y1 * c1 - ch / 2, c1 * N - ch) },
  };
}
function flyStep(ts) {
  if (!fly) return;
  if (fly.t0 < 0) fly.t0 = ts;
  const k = (fly.k = Math.min(1, (ts - fly.t0) / 1000 / fly.dur)),
    [e, w] = fly.at(k * k * (3 - 2 * k));
  zoomT = performance.now();
  if (k >= 1) {
    zoom = fly.c1 / base;
    cam.x = fly.to.x;
    cam.y = fly.to.y;
    fly = null;
    return;
  }
  zoom = cw / w / base;
  const c = cell();
  cam.x = (fly.x0 + (fly.x1 - fly.x0) * e) * c - cw / 2;
  cam.y = (fly.y0 + (fly.y1 - fly.y0) * e) * c - ch / 2;
  clamp();
}
// 畫面外案件的邊緣指標（地圖現場模式）：貼在畫面邊緣指向案件，點按飛過去
const EDGE = [];
function mapEdgeTags(c) {
  const mx = cw / 2,
    my = ch / 2,
    pad = 22;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const inc of S.inc) {
    const sx = (inc.x + 0.5) * c - cam.x,
      sy = (inc.y + 0.5) * c - cam.y;
    if (sx > -c * 0.5 && sx < cw + c * 0.5 && sy > -c * 0.5 && sy < ch + c * 0.5) continue;
    const dx = sx - mx,
      dy = sy - my,
      k = Math.min((mx - pad) / Math.max(1e-6, Math.abs(dx)), (my - pad) / Math.max(1e-6, Math.abs(dy)));
    const ex = mx + dx * k,
      ey = my + dy * k,
      d = KIND[inc.k],
      col = inc.rev ? d.col : C.unk,
      a = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(a);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(9, -6);
    ctx.lineTo(9, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(10,10,9,.85)';
    ctx.beginPath();
    ctx.arc(ex, ey, 12, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = sel === inc.id ? '#fff' : col;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#eceae3';
    ctx.font = '600 12px ' + FONT;
    ctx.fillText(inc.rev ? d.ch : '？', ex, ey + 0.5);
    ctx.font = '500 10px ' + FONT;
    const lb = inc.rev ? d.n : '未到場',
      tw = ctx.measureText(lb).width + 6,
      ly = ey + (ey > ch - 40 ? -22 : 22);
    ctx.fillStyle = 'rgba(10,10,9,.8)';
    rr(ex - tw / 2, ly - 7, tw, 14, 3);
    ctx.fill();
    ctx.fillStyle = '#b9b5ac';
    ctx.fillText(lb, ex, ly);
    EDGE.push({ x: ex, y: ey, id: inc.id });
  }
}
// 全市縮圖（地圖現場模式右下角）：顯示目前視野與各案件，點按移動視野
const MINI = { cv: /** @type {HTMLCanvasElement | null} */ (null), key: '', x: 0, y: 0, s: 0 };
function miniMap(c) {
  const s = Math.min(150, Math.max(96, Math.min(cw, ch) * 0.22)),
    x = cw - s - 12,
    y = ch - s - 12;
  MINI.x = x;
  MINI.y = y;
  MINI.s = s;
  const key = s + ',' + dpr + ',' + S.mapV;
  if (MINI.key !== key) {
    MINI.key = key;
    const mc = MINI.cv || (MINI.cv = document.createElement('canvas'));
    mc.width = Math.round(s * dpr);
    mc.height = Math.round(s * dpr);
    const g = cv2d(mc),
      q = (s * dpr) / N;
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) {
        const k = K(i, j),
          tt = TR[k];
        g.fillStyle =
          RD[k] && !inTunnel(k)
            ? RD[k] === 4
              ? '#6a6050'
              : '#3a3a35'
            : tt === 1
              ? '#14324a'
              : tt === 2
                ? '#1c3322'
                : tt === 3
                  ? '#263040'
                  : tt === 4
                    ? '#26282c'
                    : tt === 5
                      ? '#242d1c'
                      : tt === 6
                        ? '#173540'
                        : tt === 7
                          ? '#33373d'
                          : '#1c1c1a';
        g.fillRect(i * q, j * q, q + 0.5, q + 0.5);
      }
  }
  ctx.fillStyle = 'rgba(10,10,9,.85)';
  rr(x - 4, y - 4, s + 8, s + 8, 6);
  ctx.fill();
  if (MINI.cv) ctx.drawImage(MINI.cv, x, y, s, s);
  const q = s / N;
  for (const inc of S.inc) {
    const d = KIND[inc.k];
    ctx.fillStyle = inc.rev ? d.col : C.unk;
    ctx.beginPath();
    ctx.arc(x + (inc.x + 0.5) * q, y + (inc.y + 0.5) * q, sel === inc.id ? 4 : 2.6, 0, TAU);
    ctx.fill();
    if (sel === inc.id) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x + (cam.x / c) * q, y + (cam.y / c) * q, Math.max(3, (cw / c) * q), Math.max(3, (ch / c) * q));
  ctx.strokeStyle = 'rgba(255,255,255,.18)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 0.5, y - 0.5, s + 1, s + 1);
}
// 地圖現場模式的點按判定：縮圖（回傳 true 表示已處理）與邊緣指標
function mapOverlayHit(sx, sy) {
  if (cell() < SC_MAP) return false;
  if (MINI.s && sx >= MINI.x - 4 && sx <= MINI.x + MINI.s + 4 && sy >= MINI.y - 4 && sy <= MINI.y + MINI.s + 4) {
    const c = cell(),
      q = MINI.s / N,
      wx = Math.max(0, Math.min(N, (sx - MINI.x) / q)),
      wy = Math.max(0, Math.min(N, (sy - MINI.y) / q));
    fly = null;
    cam.x = wx * c - cw / 2;
    cam.y = wy * c - ch / 2;
    clamp();
    return true;
  }
  for (const e of EDGE)
    if (Math.hypot(sx - e.x, sy - e.y) < 16) {
      selInc(e.id);
      return true;
    }
  return false;
}
// 地圖現場模式點選車輛：回傳最近的現場車輛 id（同步右側車道對齊座標）
function mapUnitHit(x, y) {
  const c = cell();
  let best = null,
    bd = 0.5;
  for (const u of S.units) {
    if (u.st === 'idle' || u.st === 'oos' || (u.st === 'away' && !mrOnRoad(u))) continue;
    if (mapInGarage(u)) continue;
    const [ux, uy] = mapUnitPos(u, c);
    const d = Math.hypot(ux / c - x, uy / c - y);
    if (d < bd) {
      bd = d;
      best = u.id;
    }
  }
  return best;
}
// 地圖現場模式的夜間：整體壓暗、住家窗光、路燈；窗光位置與街廓細節的建物量體一致
let _lampGlow = null;
function mapNight(c, x0, x1, y0, y1, nf) {
  ctx.fillStyle = 'rgba(8,12,28,' + (0.55 * nf).toFixed(3) + ')';
  ctx.fillRect(x0 * c, y0 * c, (x1 - x0 + 1) * c, (y1 - y0 + 1) * c);
  if (c < 34) return;
  if (!_lampGlow) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv2d(cv);
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,210,140,.32)');
    gr.addColorStop(1, 'rgba(255,210,140,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    _lampGlow = cv;
  }
  const fl = 0.75 + 0.25 * Math.sin(S.t * 0.7),
    rad = c * 0.6,
    lampCol = 'rgba(255,230,180,' + (0.9 * nf).toFixed(2) + ')';
  const lampAt = (/** @type {number} */ gx, /** @type {number} */ gy) => {
    ctx.save();
    ctx.globalAlpha = nf;
    ctx.drawImage(_lampGlow, gx - rad, gy - rad, rad * 2, rad * 2);
    ctx.restore();
    ctx.fillStyle = lampCol;
    ctx.fillRect(gx - 1.5, gy - 1.5, 3, 3);
  };
  mapNightGround(c, x0, x1, y0, y1, nf, fl, lampAt);
  hwLamps(c, x0, x1, y0, y1, (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ k) => {
    if (!skyDark((k / N) | 0, k % N)) lampAt(x, y);
  });
  siteLampsNear(c, x0, x1, y0, y1, nf);
}
/** 地面層的路燈與住家窗光（畫在高架橋底下） */
function mapNightGround(c, x0, x1, y0, y1, nf, fl, lampAt) {
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) {
      const k = K(x, y),
        t = TR[k],
        r = RD[k],
        px = x * c,
        py = y * c,
        s = SH[k];
      if (skyDark(x, y) || inTunnel(k) || lmkAt(x, y) || onAirport(x, y)) continue; // 停電區、隧道沒有燈；地標與機場另外畫
      if (r) {
        if (r <= 3 && hsh(k, 50) > (inCity(x, y) ? 0.55 : 0.85)) {
          if (!hwOn(x + 0.08, y + 0.08)) lampAt(px + c * 0.08, py + c * 0.08);
        }
        continue;
      }
      if (t !== 0) continue;
      ctx.fillStyle = 'rgba(255,206,130,' + (0.75 * nf * fl).toFixed(3) + ')';
      const deck = hwCover().near[k];
      if (inCity(x, y)) {
        const g = c * 0.07,
          n = s < 0.4 ? 3 : 2,
          q = (c - g * 2) / n;
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            if (hsh(k, i * 3 + j) < 0.18 || hsh(k, i * 3 + j + 60) < 0.45) continue;
            const bx = px + g + i * q + q * 0.08,
              by = py + g + j * q + q * 0.08,
              bw = q * (0.62 + 0.3 * hsh(k, i + j * 5 + 9)),
              bh = q * (0.62 + 0.3 * hsh(k, i * 7 + j + 4));
            for (let w = 0; w < 3; w++)
              if (hsh(k, i * 9 + j * 3 + w + 70) > 0.4) {
                const wx = bx + bw * (0.15 + w * 0.27),
                  wy = by + bh * (0.3 + 0.3 * hsh(k, w + 80));
                if (!deck || !hwOn(wx / c, wy / c))
                  ctx.fillRect(wx, wy, Math.max(1.5, bw * 0.12), Math.max(1.5, bh * 0.1));
              }
          }
      } else if (hsh(k, 40) > 0.35 && !hwOn(x + 0.2 + 0.5 * hsh(k, 41), y + 0.25 + 0.4 * hsh(k, 42))) {
        ctx.fillRect(
          px + c * (0.2 + 0.5 * hsh(k, 41)),
          py + c * (0.25 + 0.4 * hsh(k, 42)),
          Math.max(2, c * 0.07),
          Math.max(2, c * 0.06),
        );
      }
    }
}
