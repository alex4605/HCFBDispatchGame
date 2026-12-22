// 戰術現場的夜晚與雨天：室外變暗，由路燈、車頭燈、警示燈、窗內燈光與火光照亮；雨天有雨絲、漣漪與濕地反光
// 只負責畫面：天色與雨勢沿用大地圖（dayNF、sirenWx、skyBolt），不用 rng()、不改遊戲狀態；室內不受影響
'use strict';
/** 車頭燈光錐（朝 +x） */
let TAC_BEAM = null;
function tacSkyBeam() {
  if (TAC_BEAM) return TAC_BEAM;
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 96;
  const g = cv.getContext('2d'),
    gr = g.createRadialGradient(0, 48, 2, 0, 48, 126);
  gr.addColorStop(0, 'rgba(255,240,205,.6)');
  gr.addColorStop(0.4, 'rgba(255,236,196,.24)');
  gr.addColorStop(1, 'rgba(255,236,196,0)');
  g.fillStyle = gr;
  // 兩盞燈各一道，中間重疊處較亮
  for (const y of [36, 60]) {
    g.beginPath();
    g.moveTo(0, y - 5);
    g.lineTo(128, y - 34);
    g.lineTo(128, y + 34);
    g.lineTo(0, y + 5);
    g.fill();
  }
  return (TAC_BEAM = cv);
}
/** 發光圓點 @param {number} a 透明度 @param {number} [ry] 直向半徑（濕地倒影拉長用） */
function tacSkyGlow(g, rgb, x, y, r, a, ry) {
  if (a < 0.01) return;
  const h = ry || r;
  g.globalAlpha = Math.min(1, a);
  g.drawImage(skySpr(rgb, 0.7), x - r, y - h, r * 2, h * 2);
}
/** 只留室外：扣掉建物內部與左側樓層列；露天場區與屋頂整片都算室外 */
function tacSkyClip(g, B, G, vf) {
  const x0 = G.sw > 0 ? G.sx + G.sw + 4 : 0;
  g.beginPath();
  g.rect(x0, 0, tW - x0, tH);
  if (!B.out && vf < B.F) g.rect(G.bx, G.by, G.bw, G.bh);
  g.clip('evenodd');
}
/** 停妥或行進中車輛的車頭燈與警示燈 @param {boolean} wet 濕地倒影 */
function tacSkyVehLights(g, nf, wet) {
  for (const id in TAC.tv || {}) {
    const v = TAC.tv[id],
      hx = v.vert ? 0 : -1,
      hy = v.vert ? -1 : 0,
      L = Math.min(150, v.len * 1.7);
    g.globalAlpha = 0.75 * nf;
    g.save();
    g.translate(v.x + (hx * v.len) / 2, v.y + (hy * v.len) / 2);
    g.rotate(v.vert ? -Math.PI / 2 : Math.PI);
    g.drawImage(tacSkyBeam(), 0, -v.wid * 1.5, L, v.wid * 3);
    g.restore();
    const red = Math.sin(S.t * 9 + Number(id) * 1.7) > 0,
      rgb = red ? '255,46,40' : '255,120,60',
      r = v.len * (red ? 1.1 : 0.7);
    tacSkyGlow(g, rgb, v.x, v.y, r, (red ? 0.5 : 0.2) * nf);
    if (wet) tacSkyGlow(g, rgb, v.x, v.y + v.wid, v.wid * 0.7, (red ? 0.5 : 0.15) * nf, v.wid * 2.6);
  }
}
/** 地面（畫在四周道路之後、車輛之前）：變暗、路燈、車燈、窗光與火光 */
function tacSkyGround(g, inc, B, G, vf) {
  const nf = dayNF(),
    wx = sirenWx(),
    x0 = G.sw > 0 ? G.sx + G.sw + 4 : 0;
  if (nf < 0.02 && !wx) return;
  g.save();
  g.fillStyle = 'rgba(3,7,18,' + (0.5 * nf + 0.16 * (wx ? wx.rain : 0) * (1 - nf)).toFixed(3) + ')';
  g.fillRect(x0, 0, tW - x0, tH);
  g.globalCompositeOperation = 'lighter';
  // 路燈：道路外側每隔一段一盞；停電時不亮
  if (nf > 0.02 && !skyDark(inc.x, inc.y))
    for (const s of TAC_SIDES) {
      if (!B.sd[s].road) continue;
      const b = G.band[s],
        hz = s === 'n' || s === 's',
        len = hz ? b[2] : b[3];
      for (let a = 60; a < len; a += 170) {
        const x = hz ? b[0] + a : s === 'w' ? b[0] + 6 : b[0] + b[2] - 6,
          y = hz ? (s === 'n' ? b[1] + 6 : b[1] + b[3] - 6) : b[1] + a;
        tacSkyGlow(g, '255,190,110', x, y, 62, 0.42 * nf);
        tacSkyGlow(g, '255,236,200', x, y, 7, nf);
        if (wx) tacSkyGlow(g, '255,200,130', x, y + 22, 7, 0.55 * nf, 34);
      }
    }
  tacSkyVehLights(g, Math.max(nf, wx ? 0.35 : 0), !!wx);
  g.restore();
}
/** 樓層畫好之後：露天場區變暗、窗光、外牆被警示燈映紅 */
function tacSkyLight(g, B, G, vf) {
  const nf = dayNF();
  if (nf < 0.02) return;
  const t = G.t,
    open = B.out || vf >= B.F;
  g.save();
  if (open) {
    g.fillStyle = 'rgba(3,7,18,' + (0.4 * nf).toFixed(3) + ')';
    g.fillRect(G.bx, G.by, G.bw, G.bh);
  }
  g.globalCompositeOperation = 'lighter';
  if (open) {
    // 露天火點自己照亮周圍
    if (vf < B.F)
      for (const n of B.L.N) {
        const h = tacCel(B, vf, n.c).h;
        if (h < 0.08) continue;
        const c = G.ctr(n.c),
          fl = 0.85 + 0.15 * Math.sin(S.t * 11 + n.c * 2.3);
        tacSkyGlow(g, '255,120,40', c[0], c[1], t * (0.8 + 0.8 * h), 0.5 * h * nf * fl);
      }
  } else {
    // 牆外一圈：警示燈映在外牆上
    g.save();
    g.beginPath();
    g.rect(G.bx - 9, G.by - 9, G.bw + 18, G.bh + 18);
    g.rect(G.bx + 4, G.by + 4, G.bw - 8, G.bh - 8);
    g.clip('evenodd');
    for (const id in TAC.tv || {}) {
      const v = TAC.tv[id];
      if (Math.sin(S.t * 9 + Number(id) * 1.7) > 0) tacSkyGlow(g, '255,40,36', v.x, v.y, v.len * 1.9, 0.75 * nf);
    }
    g.restore();
    // 窗外：起火戶是跳動的橘光，其他有電的房間是淡黃燈光
    g.save();
    tacSkyClip(g, B, G, vf);
    const pow = B.pwOn !== false && B.pwOn !== 0 && vf >= B.bf;
    for (const n of B.L.N) {
      if (!n.wins || vf < B.bf) continue;
      const x = tacCel(B, vf, n.c),
        h = x.h;
      if (h < 0.1 && !(pow && x.s < 0.3 && (x.char || 0) < 0.2 && hsh(n.c * 7 + vf, 33) > 0.45)) continue;
      const fl = 0.8 + 0.2 * Math.sin(S.t * 12 + n.c * 2.3);
      for (const s of n.wins) {
        const p = tacWinPt(G, n.c, s),
          d = TAC_SDV[s];
        if (h >= 0.1)
          tacSkyGlow(
            g,
            '255,112,36',
            p[0] + d[0] * t * 0.2,
            p[1] + d[1] * t * 0.2,
            t * (0.4 + 0.45 * h),
            0.8 * fl * nf,
          );
        else tacSkyGlow(g, '255,220,150', p[0] + d[0] * 6, p[1] + d[1] * 6, t * 0.36, 0.4 * nf);
      }
    }
    g.restore();
  }
  g.restore();
}
/** 雨絲與漣漪；呼叫端先設好裁切範圍 @param {{rain: number, wind: number}} wx */
function tacSkyRain(g, wx, x0, y0, x1, y1) {
  const T = skyClock(),
    D = 240,
    lean = wx.wind ? 1 : 0;
  // 漣漪：每個位置輪流出現
  g.lineWidth = 1;
  const n = Math.round(((x1 - x0) * (y1 - y0) * wx.rain) / 9000);
  for (let i = 0; i < n; i++) {
    const ph = (T * 1.5 + hsh(i, 71)) % 1,
      k = Math.floor(T * 1.5 + hsh(i, 71)),
      r = 1 + 6 * ph;
    g.strokeStyle = 'rgba(186,210,238,' + (0.38 * (1 - ph)).toFixed(3) + ')';
    g.beginPath();
    g.ellipse(x0 + (x1 - x0) * hsh(i + k * 97, 72), y0 + (y1 - y0) * hsh(i + k * 97, 73), r, r * 0.6, 0, 0, TAU);
    g.stroke();
  }
  for (let k = 0; k < 2; k++) {
    const v = (k ? 760 : 520) * (0.8 + 0.4 * wx.rain),
      dy = (T * v) % D,
      dx = (((-T * v * lean) % D) + D) % D,
      im = skyRainTile(lean, k ? 22 : 13, k ? 0.42 : 0.28);
    g.globalAlpha = 0.2 + 0.45 * wx.rain;
    for (let x = x0 + dx - D; x < x1; x += D) for (let y = y0 + dy - D; y < y1; y += D) g.drawImage(im, x, y);
  }
  g.globalAlpha = 1;
  const f = skyBolt(wx);
  if (f > 0.01) {
    g.fillStyle = 'rgba(206,222,255,' + (0.3 * f).toFixed(3) + ')';
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
}
/** 人車之後、樓層列之前：雨 */
function tacSkyWeather(g, B, G, vf) {
  const wx = sirenWx();
  if (!wx) return;
  g.save();
  tacSkyClip(g, B, G, vf);
  tacSkyRain(g, wx, G.sw > 0 ? G.sx + G.sw + 4 : 0, 0, tW, tH);
  g.restore();
}
// ===== 道路事故（路面為橫向長條，沒有建物）=====
/** @param {{top: number, bot: number}} G */
function tacSkyRoadGround(g, G, W) {
  const nf = dayNF();
  if (nf < 0.02) return;
  g.save();
  g.fillStyle = 'rgba(3,7,18,' + (0.45 * nf).toFixed(3) + ')';
  g.fillRect(0, G.top - 18, W, G.bot - G.top + 36);
  g.globalCompositeOperation = 'lighter';
  for (let x = 90; x < W; x += 230) {
    tacSkyGlow(g, '255,190,110', x, G.top - 6, 84, 0.36 * nf);
    tacSkyGlow(g, '255,236,200', x, G.top - 6, 7, nf);
  }
  g.restore();
}
function tacSkyRoadTop(g, W, G) {
  const nf = dayNF(),
    wx = sirenWx();
  g.save();
  if (nf > 0.02) {
    g.globalCompositeOperation = 'lighter';
    for (const h of TAC.rdHits)
      if (h.t === 'veh' && h.id !== 'tma' && Math.sin(S.t * 9 + Number(h.id) * 1.7) > 0)
        tacSkyGlow(g, '255,46,40', h.x + h.w / 2, h.y + h.h / 2, h.w * 1.3, 0.45 * nf);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }
  if (wx) {
    g.beginPath();
    g.rect(0, G.top - 18, W, G.bot - G.top + 36);
    g.clip();
    tacSkyRain(g, wx, 0, G.top - 18, W, G.bot + 18);
  }
  g.restore();
}
// ===== 歷史性案件：總覽街區圖與站點視圖 =====
/** 總覽：道路、街廓畫好之後，站點與資訊卡之前（路網沿線一盞盞路燈） */
function tacSkyHistOv(g, inc, G, W, y0, y1) {
  const nf = dayNF(),
    wx = sirenWx();
  if (nf < 0.02 && !wx) return;
  g.save();
  g.beginPath();
  g.rect(0, y0, W, y1 - y0);
  g.clip();
  g.fillStyle = 'rgba(3,7,18,' + (0.42 * nf + 0.12 * (wx ? wx.rain : 0) * (1 - nf)).toFixed(3) + ')';
  g.fillRect(0, y0, W, y1 - y0);
  if (nf > 0.02 && !skyDark(inc.x, inc.y)) {
    g.globalCompositeOperation = 'lighter';
    const nx = Math.round(G.w / G.cw),
      ny = Math.round(G.h / G.ch),
      r = Math.min(G.cw, G.ch) * 0.75;
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        if (tacHistIsRoadBase(i, j)) {
          const x = G.x + (i + 0.5) * G.cw,
            y = G.y + (j + 0.5) * G.ch;
          tacSkyGlow(g, '255,190,110', x, y, r, 0.34 * nf);
          tacSkyGlow(g, '255,236,200', x, y - G.ch * 0.3, 4, nf);
        } else
          // 街廓裡亮著燈的窗
          for (let k = 0; k < 4; k++)
            if (hsh(i * 11 + j * 37 + k, 131) > 0.45)
              tacSkyGlow(
                g,
                '255,220,150',
                G.x + (i + 0.15 + 0.7 * hsh(i * 11 + j * 37 + k, 132)) * G.cw,
                G.y + (j + 0.15 + 0.7 * hsh(i * 11 + j * 37 + k, 133)) * G.ch,
                9,
                0.55 * nf,
              );
      }
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }
  if (wx) tacSkyRain(g, wx, 0, y0, W, y1);
  g.restore();
}
/** 站點視圖：場地（室內場地除外）與周圍街道變暗；露天場地四角架照明燈 @param {number[]} V 場地 x, y, w, h */
function tacSkyHistStn(g, inc, sp, V, W, y0, y1) {
  const nf = dayNF();
  if (nf < 0.02) return;
  g.save();
  g.beginPath();
  g.rect(0, y0, W, y1 - y0);
  if (sp.indoor) g.rect(V[0], V[1], V[2], V[3]);
  g.clip('evenodd');
  g.fillStyle = 'rgba(3,7,18,' + (0.5 * nf).toFixed(3) + ')';
  g.fillRect(0, y0, W, y1 - y0);
  g.globalCompositeOperation = 'lighter';
  if (!skyDark(inc.x, inc.y))
    for (let x = 70; x < W; x += 190) {
      tacSkyGlow(g, '255,190,110', x, V[1] + V[3] + 14, 74, 0.4 * nf);
      tacSkyGlow(g, '255,236,200', x, V[1] + V[3] + 14, 6, nf);
    }
  // 照明燈車自備發電機，停電也亮
  if (!sp.indoor)
    for (const c of [0, 1, 2, 3]) {
      const x = V[0] + (c % 2 ? V[2] - 10 : 10),
        y = V[1] + (c > 1 ? V[3] - 10 : 10),
        R = Math.max(V[2], V[3]) * 0.5;
      tacSkyGlow(g, '226,236,255', x, y, R, 0.4 * nf);
      tacSkyGlow(g, '255,255,255', x, y, 9, nf);
    }
  g.restore();
}
/** 站點視圖的雨：室內場地只下在外面 */
function tacSkyHistStnRain(g, sp, V, W, y0, y1) {
  const wx = sirenWx();
  if (!wx) return;
  g.save();
  g.beginPath();
  g.rect(0, y0, W, y1 - y0);
  if (sp.indoor) g.rect(V[0], V[1], V[2], V[3]);
  g.clip('evenodd');
  tacSkyRain(g, wx, 0, y0, W, y1);
  g.restore();
}
