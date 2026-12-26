// 大地圖底圖：底色、街廓建物與各種地景的分派；公園、工業區、農作等細節在 map-land.js
'use strict';
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function clamp() {
  const c = cell(),
    mx = c * N - cw,
    my = c * N - ch;
  cam.x = mx < 0 ? mx / 2 : Math.max(0, Math.min(mx, cam.x));
  cam.y = my < 0 ? my / 2 : Math.max(0, Math.min(my, cam.y));
}
function fit() {
  fly = null;
  zoomGo = 0;
  zoomT = performance.now();
  zoom = Math.max(0.12, Math.min(cw, ch) / (N * base));
  cam.x = (cell() * N - cw) / 2;
  cam.y = (cell() * N - ch) / 2;
  clamp();
}
let zoomT = 0; // 最後一次縮放時間：縮放中先拉伸舊底圖，停止後才重畫（map-cache.js）
function ctxSwap(n) {
  ctx = n;
}
// 地形之上的線狀物：道路（依等級）與高壓電塔線；底圖烘焙與即時繪製共用
function gridLines(c, x0, x1, y0, y1) {
  roadPass(c, Math.max(0, x0 - 1), Math.min(N - 1, x1 + 1), Math.max(0, y0 - 1), Math.min(N - 1, y1 + 1));
  coastWorks(c, x0, x1, y0, y1);
  tunnelWorks(c, x0, x1, y0, y1);
  if (c >= MAP_LOD_MID && PYLON.length) drawPylons(c, x0, x1, y0, y1);
}
/** 一格地形的底色（跟倍率無關） */
function terrainCol(x, y, k) {
  const t = TR[k],
    s = SH[k];
  if (t === 1) return s < 0.5 ? '#0d2130' : '#0e2436';
  if (t === 2) return s < 0.5 ? '#15251a' : '#18291d';
  if (t === 3) return s < 0.5 ? '#2b333e' : '#303944';
  if (t === 4)
    return RUN[k]
      ? '#34343a'
      : CROP[k] === 10
        ? '#4a4e56'
        : CROP[k] === 11
          ? '#3a3b3e'
          : s < 0.5
            ? '#1f2a21'
            : '#212d23';
  if (t === 5) {
    const cp = CROP[k];
    return cp === 2
      ? s < 0.5
        ? '#1e3019'
        : '#21341b'
      : cp === 3
        ? s < 0.5
          ? '#1b2b1d'
          : '#1d2e1f'
        : cp === 4
          ? '#2c3227'
          : cp === 5
            ? s < 0.5
              ? '#22301b'
              : '#25331d'
            : cp === 6
              ? s < 0.5
                ? '#2e2b1d'
                : '#322e1f'
              : s < 0.5
                ? '#262f1b'
                : '#29321d';
  }
  if (t === 6) return CROP[k] === 7 ? '#1d2633' : s < 0.5 ? '#12282f' : '#142c33';
  if (t === 7) return s < 0.5 ? '#262a2f' : '#2a2e33';
  if (HILL[k]) return CROP[k] === 9 ? '#262a2e' : s < 0.5 ? '#1e2119' : '#22251c'; // 山坡郊區：帶綠的坡地
  if (!inCity(x, y) || isSub(x, y)) return CROP[k] === 9 ? '#262a2e' : s < 0.5 ? '#1d1c19' : '#211f1b';
  return s < 0.33 ? '#171716' : s < 0.66 ? '#1b1b19' : '#1f1f1c';
}
/** 全市地形底色圖，一格一個像素；遠景整片放大貼上，不必畫六萬多個色塊 @type {{ src: any, cv: HTMLCanvasElement | null }} */
let TER_BASE = { src: null, cv: null };
function terrainBase() {
  if (TER_BASE.src === ROUTES && TER_BASE.cv) return TER_BASE.cv;
  const cv = document.createElement('canvas');
  cv.width = cv.height = N;
  const g = cv.getContext('2d'),
    im = g.createImageData(N, N),
    px = new Uint32Array(im.data.buffer);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const h = parseInt(terrainCol(x, y, K(x, y)).slice(1), 16);
      px[y * N + x] = 0xff000000 | ((h & 255) << 16) | (h & 0xff00) | (h >> 16);
    }
  g.putImageData(im, 0, 0);
  TER_BASE = { src: ROUTES, cv };
  return cv;
}
/** 遠景地形：底色一次貼上，再補運河；縮得很小時道路也只是色塊 */
function terrainFar(c, x0, x1, y0, y1) {
  const w = x1 - x0 + 1,
    h = y1 - y0 + 1;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(terrainBase(), x0, y0, w, h, x0 * c, y0 * c, w * c, h * c);
  ctx.imageSmoothingEnabled = true;
  reliefPass(c, x0, x1, y0, y1);
  if (c >= 4 && c < 8) return;
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) {
      const k = K(x, y),
        r = RD[k];
      if (c >= 8) {
        if (CANAL[k]) drawCanal(x, y, x * c, y * c, c, r);
      } else if (r && !inTunnel(k)) {
        ctx.fillStyle = r === 1 && !inCity(x, y) ? '#4a4433' : RCOL[r];
        ctx.fillRect(x * c, y * c, c + 0.6, c + 0.6);
      }
    }
  if (c >= 9) farRoofs(c, x0, x1, y0, y1);
}
function drawTerrain(c, x0, x1, y0, y1) {
  if (c < MAP_LOD_MID) terrainFar(c, x0, x1, y0, y1);
  else terrainNear(c, x0, x1, y0, y1);
  shorePass(c, x0, x1, y0, y1);
  sitePass(c, x0, x1, y0, y1);
}
function terrainNear(c, x0, x1, y0, y1) {
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) {
      const k = K(x, y),
        t = TR[k],
        px = x * c,
        py = y * c,
        s = SH[k];
      ctx.fillStyle = terrainCol(x, y, k);
      ctx.fillRect(px, py, c + 0.6, c + 0.6);
      if (t === 3 && s > 0.7) {
        ctx.fillStyle = '#2c3a4a';
        ctx.fillRect(px + c * 0.2, py + c * 0.2, c * 0.6, c * 0.6);
      }
      if (t === 1 && s > 0.62) {
        ctx.fillStyle = 'rgba(125,179,232,.13)';
        ctx.fillRect(px + c * 0.18, py + c * 0.42, c * 0.34, Math.max(1, c * 0.07));
        ctx.fillRect(px + c * 0.58, py + c * 0.66, c * 0.24, Math.max(1, c * 0.07));
      }
    }
  reliefPass(c, x0, x1, y0, y1);
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) if (CANAL[K(x, y)]) drawCanal(x, y, x * c, y * c, c, RD[K(x, y)]);
  lodArt(c, () => {
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++) {
        const k = K(x, y);
        terrainDetail(x, y, k, TR[k], MTNS.has(k) ? 0 : RD[k], SH[k], x * c, y * c, c);
      }
  });
}
/** 格子雜湊 0～1：畫面細節都用它決定，穩定不閃動 */
function hsh(k, i) {
  let h = (k * 2654435761 + i * 40503) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
function terrainDetail(x, y, k, t, r, s, px, py, c) {
  if (r) {
    // 道路本身由 roadPass 依等級繪製；市區道路格底下鋪人行道色
    if (inCity(x, y) && !isSub(x, y) && t === 0) {
      ctx.fillStyle = 'rgba(120,118,110,.13)';
      ctx.fillRect(px, py, c + 0.6, c + 0.6);
    }
    return;
  }
  const L = lmkAt(x, y);
  if (L) {
    if (!siteArtOf(L.m)) lmkDetail(L, px, py, c); // 整座園區由 sitePass 一次畫完
    return;
  }
  if ((t === 0 || t === 2) && CROP[k] >= 13 && CROP[k] <= 23) schoolDetail(k, CROP[k], px, py, c);
  else if (t === 0 && inCity(x, y) && !isSub(x, y)) cityBlockDetail(k, s, px, py, c);
  else if (t === 5) {
    if (CROP[k] >= 2 && CROP[k] <= 6) cropDetail(k, CROP[k], px, py, c);
    else paddyDetail(k, px, py, c);
    levee(x, y, px, py, c);
  } else if (t === 6) pondDetail(k, px, py, c);
  else if (t === 0) townDetail(x, y, k, px, py, c);
  else if (t === 2) forestDetail(x, y, k, px, py, c);
  else if (t === 3) (FPORT.has(k) ? fishDockDetail : containerDetail)(k, px, py, c);
  else if (t === 7 && zoneAt(x - OX, y - OY) < 0) industryDetail(k, px, py, c); // 工業區與科學園區由 parkPass 整塊廠區一起畫
}
