// 歷史性案件的夜晚與雨天：總覽街區圖與站點視圖（燈光與雨的共用函式在 tac-sky.js）
'use strict';
/** 總覽：道路、街廓畫好之後，站點與資訊卡之前（路網沿線一盞盞路燈） */
function tacSkyHistOv(g, inc, G, W, y0, y1) {
  const nf = dayNF(),
    wx = sirenWx();
  if (nf < 0.02 && !wx) return;
  g.save();
  g.beginPath();
  g.rect(0, y0, W, y1 - y0);
  g.clip();
  tacSkyDim(g, 0.42, 0.12, 0, y0, W, y1 - y0);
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
          tacSkyLamp(g, x, y, r, 0.34);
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
  if (nf < 0.02 && !sirenWx()) return;
  g.save();
  g.beginPath();
  g.rect(0, y0, W, y1 - y0);
  if (sp.indoor) g.rect(V[0], V[1], V[2], V[3]);
  g.clip('evenodd');
  tacSkyDim(g, 0.5, 0.16, 0, y0, W, y1 - y0);
  g.globalCompositeOperation = 'lighter';
  if (!skyDark(inc.x, inc.y)) for (let x = 70; x < W; x += 190) tacSkyLamp(g, x, V[1] + V[3] + 14, 74, 0.4);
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
