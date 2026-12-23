// 大地圖繪製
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
  if (c >= 10 && PYLON.length) drawPylons(c, x0, x1, y0, y1);
}
function drawTerrain(c, x0, x1, y0, y1) {
  for (let x = x0; x <= x1; x++)
    for (let y = y0; y <= y1; y++) {
      const k = K(x, y),
        t = TR[k],
        px = x * c,
        py = y * c,
        s = SH[k];
      if (t === 1) ctx.fillStyle = s < 0.5 ? '#0d2130' : '#0e2436';
      else if (t === 2) ctx.fillStyle = s < 0.5 ? '#15251a' : '#18291d';
      else if (t === 3) ctx.fillStyle = s < 0.5 ? '#1c2430' : '#202836';
      else if (t === 4)
        ctx.fillStyle = RUN[k]
          ? '#34343a'
          : CROP[k] === 10
            ? '#4a4e56'
            : CROP[k] === 11
              ? '#3a3b3e'
              : s < 0.5
                ? '#1f2a21'
                : '#212d23';
      else if (t === 5) {
        const cp = CROP[k];
        ctx.fillStyle =
          cp === 2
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
      } else if (t === 6) ctx.fillStyle = CROP[k] === 7 ? '#1d2633' : s < 0.5 ? '#12282f' : '#142c33';
      else if (t === 7) ctx.fillStyle = s < 0.5 ? '#262a2f' : '#2a2e33';
      else if (HILL[k])
        ctx.fillStyle = CROP[k] === 9 ? '#262a2e' : s < 0.5 ? '#1e2119' : '#22251c'; // 山坡郊區：帶綠的坡地
      else if (!inCity(x, y) || isSub(x, y))
        ctx.fillStyle = CROP[k] === 9 ? '#262a2e' : s < 0.5 ? '#1d1c19' : '#211f1b';
      else ctx.fillStyle = s < 0.33 ? '#171716' : s < 0.66 ? '#1b1b19' : '#1f1f1c';
      ctx.fillRect(px, py, c + 0.6, c + 0.6);
      // 山坡郊區：淡淡的等高線
      if (HILL[k] && c >= 10 && t !== 1 && !RD[k]) {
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
      if (RUN[k] && !RD[k] && c >= 6) {
        ctx.fillStyle = 'rgba(235,235,225,.7)';
        ctx.fillRect(px + c * 0.2, py + c * 0.47, c * 0.45, Math.max(1, c * 0.06));
      }
      if (t === 3 && c > 11 && s > 0.7) {
        ctx.fillStyle = '#2c3a4a';
        ctx.fillRect(px + c * 0.2, py + c * 0.2, c * 0.6, c * 0.6);
      }
      if (t === 2 && c > 11 && s > 0.74) {
        ctx.fillStyle = '#1f3a25';
        ctx.beginPath();
        ctx.arc(px + c * 0.5, py + c * 0.5, c * 0.16, 0, TAU);
        ctx.fill();
      }
      if (t === 1 && c > 11 && s > 0.62) {
        ctx.fillStyle = 'rgba(125,179,232,.13)';
        ctx.fillRect(px + c * 0.18, py + c * 0.42, c * 0.34, Math.max(1, c * 0.07));
        ctx.fillRect(px + c * 0.58, py + c * 0.66, c * 0.24, Math.max(1, c * 0.07));
      }
      const r = RD[k];
      if (r && c < 4 && !TUNS.has(k)) {
        ctx.fillStyle = r === 1 && !inCity(x, y) ? '#4a4433' : RCOL[r];
        ctx.fillRect(px, py, c + 0.6, c + 0.6);
      }
      if (CANAL[k] && c >= 8) drawCanal(x, y, px, py, c, r);
      if (c >= 34) terrainDetail(x, y, k, t, r, s, px, py, c);
    }
  shorePass(c, x0, x1, y0, y1);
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
      lmkDetail(L, px, py, c);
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
        if (a > 0.8 && c >= 60) {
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
  } else if (t === 4) airportDetail(x, y, k, px, py, c);
  else if (t === 7) {
    const z = ZONE[zoneAt(x - OX, y - OY)];
    if (z) parkDetail(k, px, py, c, z[5] === 'sci');
    else industryDetail(k, px, py, c);
  }
}
// 加工區與科學園區：大面積廠房，科學園區的屋頂是白色無塵室，旁邊有氣體鋼瓶區與綠帶
function parkDetail(k, px, py, c, sci) {
  const a = hsh(k, 1),
    R = (x, y, w, h, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(px + c * x, py + c * y, c * w, c * h);
    };
  R(0, 0, 1.01, 1.01, sci ? '#33402f' : '#34322d');
  if (a < 0.12) {
    // 停車場
    R(0.06, 0.08, 0.88, 0.84, '#2c2c2e');
    for (let i = 0; i < 12; i++)
      if (hsh(k, i + 20) > 0.3)
        R(0.12 + (i % 6) * 0.13, i > 5 ? 0.62 : 0.16, 0.08, 0.2, ['#8a8f98', '#6a3a34', '#3a5a7a'][i % 3]);
    return;
  }
  R(0.1, 0.12, 0.88, 0.8, 'rgba(0,0,0,.35)');
  R(0.05, 0.06, 0.88, 0.8, sci ? '#a9b2b8' : a < 0.5 ? '#6d7278' : '#5f6a5c');
  if (sci) {
    R(0.05, 0.06, 0.88, 0.05, '#d8dee2');
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) R(0.13 + i * 0.26, 0.2 + j * 0.3, 0.18, 0.18, '#7f8b94');
    if (a > 0.7) for (let i = 0; i < 4; i++) R(0.14 + i * 0.09, 0.88, 0.05, 0.08, '#4a8ab0');
  } else {
    // 鋸齒屋頂與天窗、卸貨碼頭的貨車
    for (let i = 0; i < 6; i++) R(0.09 + i * 0.14, 0.09, 0.03, 0.74, 'rgba(255,255,255,.13)');
    if (a > 0.6) for (let i = 0; i < 3; i++) R(0.14 + i * 0.27, 0.86, 0.12, 0.1, ['#d8d6cc', '#c8823a', '#4a6a8a'][i]);
  }
}
// 石化工業區：儲槽（圓頂、浮頂）、管架、廠房、燃燒塔
function industryDetail(k, px, py, c) {
  const a = hsh(k, 1);
  if (a < 0.45) {
    const n = a < 0.2 ? 1 : 4,
      r = n === 1 ? c * 0.38 : c * 0.18;
    for (let i = 0; i < n; i++) {
      const cx = px + (n === 1 ? c / 2 : c * (0.27 + (i % 2) * 0.46)),
        cy = py + (n === 1 ? c / 2 : c * (0.27 + (i >> 1) * 0.46));
      ctx.fillStyle = '#5f646b';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(230,230,225,.35)';
      ctx.lineWidth = Math.max(1, c * 0.02);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.beginPath();
      ctx.arc(cx - r * 0.25, cy - r * 0.25, r * 0.35, 0, TAU);
      ctx.fill();
    }
  } else if (a < 0.7) {
    ctx.fillStyle = '#454a52';
    ctx.fillRect(px + c * 0.08, py + c * 0.12, c * 0.84, c * 0.7);
    ctx.strokeStyle = 'rgba(255,255,255,.1)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(px + c * 0.08 + i * c * 0.14, py + c * 0.12);
      ctx.lineTo(px + c * 0.08 + i * c * 0.14, py + c * 0.82);
      ctx.stroke();
    }
  } else if (a < 0.92) {
    ctx.strokeStyle = '#8a8470';
    ctx.lineWidth = Math.max(1.5, c * 0.05);
    for (const o of [0.35, 0.5, 0.65]) {
      ctx.beginPath();
      ctx.moveTo(px, py + c * o);
      ctx.lineTo(px + c, py + c * o);
      ctx.stroke();
    }
    ctx.fillStyle = '#5a564a';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + c * (0.15 + i * 0.33), py + c * 0.28, c * 0.05, c * 0.44);
  } else {
    ctx.fillStyle = '#6a6e74';
    ctx.fillRect(px + c * 0.45, py + c * 0.2, c * 0.1, c * 0.6);
    // 燃燒塔的火焰會跳動，由 mapFlareDraw 每幀另外畫
  }
}
// 機場：跑道標線與跑道頭、滑行道黃線、停機坪與飛機、航廈、圍籬
function airportDetail(x, y, k, px, py, c) {
  const A = AP;
  if (!A) return;
  if (RUN[k]) {
    const end = x === A.x0 + 1 || !RUN[K(x + 1, y)] || !RUN[K(x - 1, y)];
    if (end) {
      ctx.fillStyle = 'rgba(240,240,232,.75)';
      for (let i = 0; i < 6; i++) ctx.fillRect(px + c * 0.3, py + c * (0.12 + i * 0.13), c * 0.4, c * 0.07);
    }
    ctx.fillStyle = 'rgba(255,220,120,.6)';
    for (const yy of [0.08, 0.88])
      for (let i = 0; i < 3; i++) ctx.fillRect(px + c * (0.15 + i * 0.33), py + c * yy, c * 0.05, c * 0.05);
    return;
  }
  const cp = CROP[k];
  if (cp === 10) {
    ctx.fillStyle = '#5a5f68';
    ctx.fillRect(px + c * 0.08, py, c * 0.84, c + 0.6);
    ctx.fillStyle = 'rgba(160,200,240,.35)';
    ctx.fillRect(px + c * 0.78, py, c * 0.08, c + 0.6);
    ctx.fillStyle = 'rgba(255,255,255,.08)';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + c * (0.2 + i * 0.2), py + c * 0.1, c * 0.08, c * 0.8);
    return;
  }
  if (cp === 11) {
    ctx.strokeStyle = 'rgba(240,200,80,.55)';
    ctx.lineWidth = Math.max(1, c * 0.025);
    ctx.beginPath();
    ctx.moveTo(px, py + c / 2);
    ctx.lineTo(px + c, py + c / 2);
    ctx.stroke();
    return;
  }
  // 跑道之間的草地；滑行道（跑道中間一列）與圍籬
  // 塔台、貨運站、修護棚廠、油庫
  if (cp === 12) {
    ctx.fillStyle = '#55595f';
    ctx.beginPath();
    ctx.arc(px + c / 2, py + c / 2, c * 0.32, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#8fc0e8';
    ctx.beginPath();
    ctx.arc(px + c / 2, py + c / 2, c * 0.2, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#2a2c30';
    ctx.lineWidth = 1;
    for (let a = 0; a < 8; a++) {
      ctx.beginPath();
      ctx.moveTo(px + c / 2, py + c / 2);
      ctx.lineTo(px + c / 2 + Math.cos(a * 0.785) * c * 0.2, py + c / 2 + Math.sin(a * 0.785) * c * 0.2);
      ctx.stroke();
    }
    return;
  }
  if (cp === 19) {
    ctx.fillStyle = '#5a6068';
    ctx.fillRect(px, py + c * 0.1, c + 0.6, c * 0.8);
    ctx.fillStyle = 'rgba(255,255,255,.1)';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + c * (0.1 + i * 0.22), py + c * 0.1, c * 0.04, c * 0.8);
    ctx.fillStyle = '#6b5a3a';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + c * (0.12 + i * 0.28), py + c * 0.92, c * 0.2, c * 0.06);
    return;
  }
  if (cp === 20) {
    ctx.fillStyle = '#6a6e74';
    ctx.fillRect(px, py + c * 0.06, c + 0.6, c * 0.88);
    ctx.strokeStyle = 'rgba(255,255,255,.12)';
    ctx.lineWidth = Math.max(1, c * 0.02);
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(px, py + c * 0.06 + i * c * 0.147);
      ctx.lineTo(px + c, py + c * 0.06 + i * c * 0.147);
      ctx.stroke();
    }
    return;
  }
  if (cp === 21) {
    for (const [a, b] of [
      [0.3, 0.3],
      [0.7, 0.3],
      [0.3, 0.7],
      [0.7, 0.7],
    ]) {
      ctx.fillStyle = '#d8d6cc';
      ctx.beginPath();
      ctx.arc(px + c * a, py + c * b, c * 0.16, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#8a8a84';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(240,80,60,.5)';
    ctx.strokeRect(px + c * 0.06, py + c * 0.06, c * 0.88, c * 0.88);
    return;
  }
  if (x === A.x0 || x === A.x1 || y === A.y0 || y === A.y1) {
    ctx.strokeStyle = 'rgba(200,200,190,.4)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    if (x === A.x0) {
      ctx.moveTo(px + 1, py);
      ctx.lineTo(px + 1, py + c);
    }
    if (x === A.x1) {
      ctx.moveTo(px + c - 1, py);
      ctx.lineTo(px + c - 1, py + c);
    }
    if (y === A.y0) {
      ctx.moveTo(px, py + 1);
      ctx.lineTo(px + c, py + 1);
    }
    if (y === A.y1) {
      ctx.moveTo(px, py + c - 1);
      ctx.lineTo(px + c, py + c - 1);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
// 灌溉水圳：沿相鄰水圳格連線，遇道路畫成涵洞（短暗格）
function drawCanal(x, y, px, py, c, r) {
  const w = Math.max(1, c * 0.09),
    cx = px + c / 2,
    cy = py + c / 2;
  ctx.strokeStyle = r ? 'rgba(20,40,52,.9)' : 'rgba(70,130,160,.75)';
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  let any = false;
  for (let i = 0; i < 4; i++) {
    const a = x + DIR[i][0],
      b = y + DIR[i][1];
    if (a < 0 || b < 0 || a >= N || b >= N) continue;
    const kk = K(a, b);
    if (CANAL[kk] || TR[kk] === 1) {
      any = true;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + (DIR[i][0] * c) / 2, cy + (DIR[i][1] * c) / 2);
      ctx.stroke();
    }
  }
  if (!any) {
    ctx.beginPath();
    ctx.moveTo(px + c * 0.2, cy);
    ctx.lineTo(px + c * 0.8, cy);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}
// 堤防：鄰接港屏溪的田邊畫一道堤
function levee(x, y, px, py, c) {
  for (let i = 0; i < 4; i++) {
    const a = x + DIR[i][0],
      b = y + DIR[i][1];
    if (a < 0 || b < 0 || a >= N || b >= N || TR[K(a, b)] !== 1 || inCity(a, b)) continue;
    ctx.fillStyle = '#4a4638';
    const w = c * 0.16;
    if (DIR[i][0]) ctx.fillRect(DIR[i][0] > 0 ? px + c - w : px, py, w, c + 0.6);
    else ctx.fillRect(px, DIR[i][1] > 0 ? py + c - w : py, c + 0.6, w);
    ctx.fillStyle = 'rgba(200,190,150,.25)';
    if (DIR[i][0]) ctx.fillRect(DIR[i][0] > 0 ? px + c - w * 0.55 : px + w * 0.35, py, Math.max(1, w * 0.2), c + 0.6);
    else ctx.fillRect(px, DIR[i][1] > 0 ? py + c - w * 0.55 : py + w * 0.35, c + 0.6, Math.max(1, w * 0.2));
  }
}
// 作物細節（放大時）：香蕉園、檳榔園、溫室、果園、旱作
function cropDetail(k, cp, px, py, c) {
  if (cp === 2) {
    // 香蕉：大葉叢，成行
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        const ox = px + c * (0.2 + i * 0.3) + (j % 2) * c * 0.06,
          oy = py + c * (0.2 + j * 0.3);
        ctx.fillStyle = 'rgba(90,150,60,.55)';
        ctx.beginPath();
        for (let a = 0; a < 5; a++) {
          const an = a * 1.257 + hsh(k, i * 3 + j);
          ctx.ellipse(ox + Math.cos(an) * c * 0.05, oy + Math.sin(an) * c * 0.05, c * 0.075, c * 0.03, an, 0, TAU);
        }
        ctx.fill();
      }
  } else if (cp === 3) {
    // 檳榔：細高樹幹的小樹冠，稀疏成排
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        if (hsh(k, i * 4 + j) < 0.25) continue;
        const ox = px + c * (0.14 + i * 0.24),
          oy = py + c * (0.14 + j * 0.24);
        ctx.fillStyle = 'rgba(0,0,0,.25)';
        ctx.fillRect(ox + c * 0.02, oy + c * 0.03, c * 0.05, c * 0.02);
        ctx.fillStyle = 'rgba(110,160,80,.7)';
        ctx.beginPath();
        ctx.arc(ox, oy, c * 0.045, 0, TAU);
        ctx.fill();
      }
  } else if (cp === 4) {
    // 溫室：白色網室，一排排屋脊
    ctx.fillStyle = 'rgba(210,214,206,.55)';
    ctx.fillRect(px + c * 0.06, py + c * 0.08, c * 0.88, c * 0.84);
    ctx.strokeStyle = 'rgba(120,124,118,.6)';
    ctx.lineWidth = Math.max(1, c * 0.02);
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(px + c * 0.06 + i * c * 0.176, py + c * 0.08);
      ctx.lineTo(px + c * 0.06 + i * c * 0.176, py + c * 0.92);
      ctx.stroke();
    }
  } else if (cp === 5) {
    // 果園：圓樹冠格狀種植
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        ctx.fillStyle = hsh(k, i + j * 3) > 0.5 ? 'rgba(80,130,60,.7)' : 'rgba(70,115,55,.7)';
        ctx.beginPath();
        ctx.arc(px + c * (0.2 + i * 0.3), py + c * (0.2 + j * 0.3), c * 0.1, 0, TAU);
        ctx.fill();
      }
  } else if (cp === 6) {
    // 旱作：土色畦溝
    ctx.strokeStyle = 'rgba(120,100,70,.4)';
    ctx.lineWidth = Math.max(1, c * 0.04);
    for (let i = 1; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(px + (c * i) / 7, py + c * 0.08);
      ctx.lineTo(px + (c * i) / 7, py + c * 0.92);
      ctx.stroke();
    }
  }
}
// 高壓電塔與電線
function drawPylons(c, x0, x1, y0, y1) {
  ctx.strokeStyle = 'rgba(190,190,180,.35)';
  ctx.lineWidth = 1;
  for (const o of [-0.12, 0.12]) {
    ctx.beginPath();
    PYLON.forEach((p, i) => {
      const x = p[0] * c,
        y = (p[1] + o) * c;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
  }
  for (const p of PYLON) {
    if (p[0] < x0 - 1 || p[0] > x1 + 2 || p[1] < y0 - 1 || p[1] > y1 + 2) continue;
    const x = p[0] * c,
      y = p[1] * c,
      s = Math.max(3, c * 0.18);
    ctx.strokeStyle = 'rgba(210,210,200,.7)';
    ctx.lineWidth = Math.max(1, c * 0.03);
    ctx.beginPath();
    ctx.moveTo(x - s, y - s);
    ctx.lineTo(x + s, y + s);
    ctx.moveTo(x + s, y - s);
    ctx.lineTo(x - s, y + s);
    ctx.stroke();
    ctx.strokeRect(x - s, y - s, s * 2, s * 2);
  }
}
