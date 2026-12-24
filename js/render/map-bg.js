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
          ? '#34362f'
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
  if (c >= 4 && c < 8) return;
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) {
      const k = K(x, y),
        r = RD[k];
      if (c >= 8) {
        if (CANAL[k]) drawCanal(x, y, x * c, y * c, c, r);
      } else if (r && !TUNS.has(k)) {
        ctx.fillStyle = r === 1 && !inCity(x, y) ? '#4a4433' : RCOL[r];
        ctx.fillRect(x * c, y * c, c + 0.6, c + 0.6);
      }
    }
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
      // 山坡郊區：淡淡的等高線
      if (HILL[k] && t !== 1 && !RD[k]) {
        ctx.strokeStyle = 'rgba(170,180,120,' + (0.05 + 0.012 * HILL[k]).toFixed(3) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(
          px + c * (0.3 + 0.4 * s),
          py + c * 1.5,
          c * (0.9 + 0.2 * (HILL[k] % 3)),
          Math.PI * 1.22,
          Math.PI * 1.78,
        );
        ctx.stroke();
      }
      if (t === 3 && s > 0.7) {
        ctx.fillStyle = '#2c3a4a';
        ctx.fillRect(px + c * 0.2, py + c * 0.2, c * 0.6, c * 0.6);
      }
      if (t === 2 && s > 0.74) {
        ctx.fillStyle = '#1f3a25';
        ctx.beginPath();
        ctx.arc(px + c * 0.5, py + c * 0.5, c * 0.16, 0, TAU);
        ctx.fill();
      }
      if (t === 1 && s > 0.62) {
        ctx.fillStyle = 'rgba(125,179,232,.13)';
        ctx.fillRect(px + c * 0.18, py + c * 0.42, c * 0.34, Math.max(1, c * 0.07));
        ctx.fillRect(px + c * 0.58, py + c * 0.66, c * 0.24, Math.max(1, c * 0.07));
      }
      if (CANAL[k]) drawCanal(x, y, px, py, c, RD[k]);
    }
  lodArt(c, () => {
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++) {
        const k = K(x, y);
        terrainDetail(x, y, k, TR[k], RD[k], SH[k], x * c, y * c, c);
      }
  });
}
// 放大後的街廓細節：建物量體、道路標線、港區貨櫃、綠地樹冠（以格子雜湊決定，畫面穩定不閃動）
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
  {
    const L = lmkAt(x, y);
    if (L) {
      if (!siteArtOf(L.m)) lmkDetail(L, px, py, c); // 整座園區由 sitePass 一次畫完
      return;
    }
  }
  if ((t === 0 || t === 2) && CROP[k] >= 13 && CROP[k] <= 23) schoolDetail(k, CROP[k], px, py, c);
  else if (t === 0 && inCity(x, y) && !isSub(x, y)) {
    const g = c * 0.07,
      n = s < 0.4 ? 3 : 2,
      q = (c - g * 2) / n;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const a = hsh(k, i * 3 + j);
        if (a < 0.18) continue;
        const bx = px + g + i * q + q * 0.08,
          by = py + g + j * q + q * 0.08,
          bw = q * (0.62 + 0.3 * hsh(k, i + j * 5 + 9)),
          bh = q * (0.62 + 0.3 * hsh(k, i * 7 + j + 4));
        const lv = 16 + ((a * 22) | 0);
        ctx.fillStyle = 'rgb(' + (lv + 12) + ',' + (lv + 11) + ',' + (lv + 8) + ')';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = 'rgba(255,255,255,.06)';
        ctx.fillRect(bx, by, bw, Math.max(1, bh * 0.12));
        if (a > 0.8 && c >= SC_MAP) {
          ctx.fillStyle = 'rgba(255,214,140,.12)';
          ctx.fillRect(bx + bw * 0.25, by + bh * 0.35, bw * 0.15, bh * 0.12);
          ctx.fillRect(bx + bw * 0.6, by + bh * 0.6, bw * 0.15, bh * 0.12);
        }
      }
  } else if (t === 5 && CROP[k] >= 2 && CROP[k] <= 6) {
    cropDetail(k, CROP[k], px, py, c);
    levee(x, y, px, py, c);
  } else if (t === 5) {
    // 農田：田埂分格，部分有作物行
    levee(x, y, px, py, c);
    const v = hsh(k, 7);
    ctx.strokeStyle = 'rgba(150,150,90,.16)';
    ctx.lineWidth = Math.max(1, c * 0.03);
    ctx.strokeRect(px + c * 0.04, py + c * 0.04, c * 0.92, c * 0.92);
    if (v < 0.5) {
      ctx.beginPath();
      ctx.moveTo(px + c * 0.5, py + c * 0.04);
      ctx.lineTo(px + c * 0.5, py + c * 0.96);
      ctx.stroke();
    }
    if (v > 0.35) {
      ctx.strokeStyle = v > 0.7 ? 'rgba(120,160,70,.22)' : 'rgba(170,160,80,.18)';
      for (let i = 1; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(px + c * 0.1, py + (c * i) / 6);
        ctx.lineTo(px + c * 0.9, py + (c * i) / 6);
        ctx.stroke();
      }
    }
    if (hsh(k, 8) > 0.93) {
      ctx.fillStyle = '#3a3226';
      ctx.fillRect(px + c * 0.62, py + c * 0.6, c * 0.22, c * 0.2);
      ctx.fillStyle = '#57493a';
      ctx.fillRect(px + c * 0.62, py + c * 0.6, c * 0.22, c * 0.05);
    }
  } else if (t === 6) {
    // 魚塭：堤岸、水面、打氣水車；部分為漁電共生（水面上的光電板）
    ctx.fillStyle = '#2b2c22';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    ctx.fillStyle = '#163a46';
    ctx.fillRect(px + c * 0.1, py + c * 0.1, c * 0.8, c * 0.8);
    if (CROP[k] === 7) {
      ctx.fillStyle = '#24344a';
      for (let i = 0; i < 4; i++) ctx.fillRect(px + c * 0.14, py + c * (0.14 + i * 0.19), c * 0.72, c * 0.13);
      ctx.fillStyle = 'rgba(160,190,230,.18)';
      for (let i = 0; i < 4; i++) ctx.fillRect(px + c * 0.14, py + c * (0.14 + i * 0.19), c * 0.72, c * 0.025);
      return;
    }
    if (hsh(k, 3) > 0.45) {
      const ax = px + c * (0.3 + 0.4 * hsh(k, 4)),
        ay = py + c * (0.3 + 0.4 * hsh(k, 5));
      ctx.strokeStyle = 'rgba(220,235,240,.55)';
      ctx.lineWidth = Math.max(1, c * 0.03);
      ctx.beginPath();
      ctx.arc(ax, ay, c * 0.09, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(220,235,240,.25)';
      ctx.beginPath();
      ctx.arc(ax, ay, c * 0.16, 0, TAU);
      ctx.fill();
    }
  } else if (t === 0) {
    // 郊區與鄉鎮：低矮透天與三合院，偶有廟宇、學校、鐵皮工廠
    const a = hsh(k, 1);
    if (CROP[k] === 9) {
      const cols = ['#3e4a56', '#4a4f55', '#56504a', '#3f4d4a'],
        cl = cols[(hsh(k, 6) * 4) | 0];
      ctx.fillStyle = cl;
      ctx.fillRect(px + c * 0.06, py + c * 0.1, c * 0.88, c * 0.74);
      ctx.strokeStyle = 'rgba(255,255,255,.1)';
      ctx.lineWidth = Math.max(1, c * 0.015);
      for (let i = 1; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(px + c * 0.06 + i * c * 0.11, py + c * 0.1);
        ctx.lineTo(px + c * 0.06 + i * c * 0.11, py + c * 0.84);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,.08)';
      ctx.fillRect(px + c * 0.06, py + c * 0.44, c * 0.88, c * 0.04);
      ctx.fillStyle = '#2c2b27';
      ctx.fillRect(px + c * 0.1, py + c * 0.86, c * 0.5, c * 0.1);
      return;
    }
    if (CROP[k] === 8) {
      ctx.fillStyle = '#3d4a2e';
      ctx.fillRect(px + c * 0.04, py + c * 0.04, c * 0.92, c * 0.92);
      ctx.strokeStyle = '#8a4a3a';
      ctx.lineWidth = Math.max(2, c * 0.07);
      ctx.beginPath();
      ctx.ellipse(px + c * 0.5, py + c * 0.55, c * 0.36, c * 0.24, 0, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = '#4a4540';
      ctx.fillRect(px + c * 0.08, py + c * 0.06, c * 0.84, c * 0.16);
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      ctx.fillRect(px + c * 0.47, py + c * 0.02, Math.max(1, c * 0.02), c * 0.1);
      return;
    }
    if (a < 0.05) {
      ctx.fillStyle = '#5a2a22';
      ctx.fillRect(px + c * 0.12, py + c * 0.18, c * 0.76, c * 0.6);
      ctx.fillStyle = '#b8862e';
      ctx.fillRect(px + c * 0.12, py + c * 0.44, c * 0.76, c * 0.06);
      ctx.fillStyle = '#d8b050';
      ctx.fillRect(px + c * 0.08, py + c * 0.16, c * 0.08, c * 0.08);
      ctx.fillRect(px + c * 0.84, py + c * 0.16, c * 0.08, c * 0.08);
      return;
    }
    const roof = ['#4a3a30', '#3a3a38', '#56402f', '#40362c'];
    if (a < 0.22) {
      ctx.fillStyle = roof[(hsh(k, 2) * 4) | 0];
      ctx.fillRect(px + c * 0.12, py + c * 0.12, c * 0.76, c * 0.22);
      ctx.fillRect(px + c * 0.12, py + c * 0.12, c * 0.22, c * 0.7);
      ctx.fillRect(px + c * 0.66, py + c * 0.12, c * 0.22, c * 0.7);
      return;
    }
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        if (hsh(k, i * 2 + j + 20) < 0.3) continue;
        ctx.fillStyle = roof[(hsh(k, i + j * 2 + 30) * 4) | 0];
        ctx.fillRect(px + c * (0.1 + i * 0.46), py + c * (0.1 + j * 0.46), c * 0.36, c * 0.34);
        ctx.fillStyle = 'rgba(255,255,255,.05)';
        ctx.fillRect(px + c * (0.1 + i * 0.46), py + c * (0.1 + j * 0.46), c * 0.36, c * 0.06);
      }
  } else if (t === 2) {
    ctx.fillStyle = 'rgba(40,74,46,.7)';
    for (let i = 0; i < 5; i++) {
      const a = hsh(k, i),
        b = hsh(k, i + 11);
      ctx.beginPath();
      ctx.arc(px + c * (0.15 + a * 0.7), py + c * (0.15 + b * 0.7), c * (0.07 + 0.06 * hsh(k, i + 23)), 0, TAU);
      ctx.fill();
    }
  } else if (t === 3 && FPORT.has(k)) {
    // 漁港：碼頭、港池與漁船
    ctx.fillStyle = '#1a3446';
    ctx.fillRect(px + c * 0.1, py + c * 0.1, c * 0.8, c * 0.8);
    ctx.fillStyle = '#6a6a62';
    ctx.fillRect(px, py, c + 0.6, c * 0.12);
    ctx.fillRect(px, py, c * 0.12, c + 0.6);
    const bc = ['#c8c4b8', '#4a7ab0', '#c86a3a'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = bc[i];
      ctx.save();
      ctx.translate(px + c * (0.32 + i * 0.2), py + c * (0.4 + 0.15 * (i % 2)));
      ctx.beginPath();
      ctx.moveTo(0, -c * 0.14);
      ctx.lineTo(c * 0.05, c * 0.1);
      ctx.lineTo(-c * 0.05, c * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (t === 3) {
    const cols = ['#6b3b2a', '#2f4f6b', '#5a5a3a', '#3d5a48'];
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 2; i++) {
        if (hsh(k, i * 4 + j) < 0.3) continue;
        ctx.fillStyle = cols[(hsh(k, i * 4 + j + 50) * 4) | 0];
        ctx.fillRect(px + c * (0.1 + i * 0.42), py + c * (0.1 + j * 0.21), c * 0.36, c * 0.16);
      }
  } else if (t === 7) {
    if (zoneAt(x - OX, y - OY) < 0) industryDetail(k, px, py, c); // 工業區與科學園區由 parkPass 整塊廠區一起畫
  }
}
