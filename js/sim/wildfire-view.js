// 山林大火視圖與互動：大地圖火場疊加、戰術作戰圖繪製；右欄面板與點擊在 wildfire-panel.js
// 接續檔：wildfire-scene.js（作戰圖的各層）
'use strict';
// ===== 繪製：大地圖疊加 =====
function wfDrawMap(ctx, c) {
  for (const inc of S.inc) {
    const W = wfEnsure(inc.wf, inc);
    if (!W) continue;
    ctx.fillStyle = 'rgba(10,8,6,.55)';
    for (const k of W.B) {
      const x = (k / N) | 0,
        y = k % N;
      ctx.fillRect(x * c, y * c, c + 0.6, c + 0.6);
    }
    ctx.fillStyle = 'rgba(160,120,70,.55)';
    if (W.BK)
      for (const k of W.BK) {
        const x = (k / N) | 0,
          y = k % N;
        ctx.fillRect(x * c + c * 0.2, y * c + c * 0.2, c * 0.6, c * 0.6);
      }
    if (W.F)
      for (const [fk, f] of W.F.entries()) {
        const fx = Number.isFinite(f.x) ? f.x : (fk / N) | 0,
          fy = Number.isFinite(f.y) ? f.y : fk % N;
        ctx.fillStyle = 'rgba(255,' + ((140 - f.h * 90) | 0) + ',40,' + (0.35 + 0.5 * f.h).toFixed(2) + ')';
        ctx.fillRect(fx * c, fy * c, c + 0.6, c + 0.6);
      }
    // 派到各分區的資源：在分區火線重心標示水線車數、防火線組數、直升機
    if (c >= 8 && W.E && W.E.length)
      for (const k of WF_SECK) {
        const L = W.E.filter((e) => e.sec === k);
        if (!L.length) continue;
        let nw = 0,
          nb = 0;
        const as = W.as || {};
        for (const u of onScene(inc)) {
          const a = as[u.id];
          if (a && a.sec === k && u.st === 'work') {
            if (a.task === 'water') nw++;
            else nb++;
          }
        }
        if (W.crew && W.crew.st === 2 && W.crew.sec === k) nb += W.crew.n;
        const hl = !!(W.heli && W.heli.st === 2 && W.heli.sec === k);
        if (!nw && !nb && !hl) continue;
        const x = (L.reduce((a, e) => a + e.x, 0) / L.length + 0.5) * c,
          y = (L.reduce((a, e) => a + e.y, 0) / L.length + 0.5) * c;
        const lb = (nw ? '水' + nw : '') + (nb ? ' 線' + nb : '') + (hl ? ' 機' : '');
        ctx.font = '600 ' + Math.max(9, c * 0.32) + 'px ' + FONT;
        const tw = ctx.measureText(lb).width + 8;
        ctx.fillStyle = 'rgba(12,12,11,.85)';
        rr(x - tw / 2, y - c * 0.3, tw, c * 0.6, 3);
        ctx.fill();
        ctx.strokeStyle = WF_SCOL[k];
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#eceae3';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lb.trim(), x, y);
      }
  }
}
// ===== 繪製：現場畫面改為山火作戰圖 =====
function wfScene(inc, g) {
  const W = wfEnsure(inc.wf, inc);
  g.fillStyle = '#0b0b0a';
  g.fillRect(0, 0, scW, scH);
  if (!W) return;
  const F = wfFrame(inc, W),
    M = {
      ...F,
      T: S.t,
      X: (v) => F.ox + (v - F.x0) * F.c,
      Y: (v) => F.oy + (v - F.y0) * F.c,
      as: W.as || {},
      heli: W.heli || { st: 0, t: 0, n: 0, sec: 'head', cd: 0, fx: [] },
      crew: W.crew || { st: 0, t: 0, n: 0, sec: 'head' },
    };
  wfDrawTerrain(g, M);
  wfDrawScar(g, W, M);
  wfDrawFire(g, W, M);
  wfDrawEdges(g, W, M);
  wfDrawCrews(g, inc, W, M);
  wfDrawLabels(g, inc, W, M);
  wfDrawHeli(g, M);
  wfDrawMarks(g, inc, M);
  wfDrawTitle(g, W);
}
