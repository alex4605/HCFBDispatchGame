// 現場畫面：各階段作業特效、出入口管制、氣瓶站、救護與救助動畫
// 由 drawScene() 依序呼叫；參數皆為 drawScene 內算好的區域變數
'use strict';
function scPhaseFx(inc, g, c, X, Y, cx, cy) {
  // 階段專屬作業特效
  const pn = inc.rev && inc.ph >= 0 ? inc.phs[inc.ph] : '';
  if (/破壞|脫困|切除|開挖|支撐|開門/.test(pn)) {
    for (let i = 0; i < 6; i++) {
      const ph2 = (S.t * 2.2 + i * 0.17) % 1,
        a2 = i * 1.05 + S.t * 0.4;
      g.fillStyle = 'rgba(255,214,120,' + (0.85 * (1 - ph2)).toFixed(2) + ')';
      g.beginPath();
      g.arc(
        cx + Math.cos(a2) * (c * 0.3 + ph2 * c * 0.5),
        cy + Math.sin(a2) * (c * 0.3 + ph2 * c * 0.5) - ph2 * c * 0.15,
        c * 0.035,
        0,
        TAU,
      );
      g.fill();
    }
  }
  if (/排煙|通風|換氣/.test(pn)) {
    const wa = (inc.id * 0.83) % TAU;
    for (let i = 0; i < 7; i++) {
      const ph2 = (S.t * 0.85 + i * 0.14) % 1;
      g.fillStyle = 'rgba(200,206,214,' + (0.3 * (1 - ph2)).toFixed(2) + ')';
      g.beginPath();
      g.arc(
        cx + Math.cos(wa) * ph2 * c * 2.2 + Math.sin(i * 2) * c * 0.15,
        cy + Math.sin(wa) * ph2 * c * 2.2,
        c * (0.1 + ph2 * 0.35),
        0,
        TAU,
      );
      g.fill();
    }
  }
  if (/抽水|排水/.test(pn)) {
    for (let i = 0; i < 8; i++) {
      const ph2 = (S.t * 1.1 + i * 0.125) % 1;
      g.fillStyle = 'rgba(125,179,232,' + (0.55 * (1 - ph2)).toFixed(2) + ')';
      g.beginPath();
      g.arc(cx + (X(inc.ax) + c / 2 - cx) * ph2, cy + (Y(inc.ay) + c / 2 - cy) * ph2, c * 0.06, 0, TAU);
      g.fill();
    }
  }
  if (/檢傷|分區救護|後送分流/.test(pn)) {
    const cols = ['#e2564f', '#e9a13b', '#5dcaa5'];
    for (let i = 0; i < 9; i++) {
      const px = cx + ((i % 3) - 1) * c * 0.34 + c * 1.15,
        py = cy + (Math.floor(i / 3) - 1) * c * 0.32;
      g.fillStyle = cols[Math.floor(i / 3)];
      g.beginPath();
      g.moveTo(px, py - c * 0.1);
      g.lineTo(px + c * 0.09, py + c * 0.07);
      g.lineTo(px - c * 0.09, py + c * 0.07);
      g.closePath();
      g.fill();
    }
  }
  if (/除污|洗消/.test(pn)) {
    const dx = cx - c * 1.35,
      dy = cy + c * 0.2;
    g.fillStyle = 'rgba(175,169,236,.55)';
    scRR(g, dx - c * 0.3, dy - c * 0.3, c * 0.6, c * 0.6, c * 0.08);
    g.fill();
    for (let i = 0; i < 5; i++) {
      const ph2 = (S.t * 1.6 + i * 0.2) % 1;
      g.fillStyle = 'rgba(215,235,255,' + (0.5 * (1 - ph2)).toFixed(2) + ')';
      g.beginPath();
      g.arc(dx + Math.sin(i * 2) * c * 0.2, dy - ph2 * c * 0.4, c * 0.05, 0, TAU);
      g.fill();
    }
  }
  if (/搜索|探測/.test(pn) && c >= 14) {
    const sw = (S.t * 0.6) % 1;
    g.strokeStyle = 'rgba(207,176,245,.32)';
    g.lineWidth = Math.max(1, c * 0.05);
    g.beginPath();
    g.arc(cx, cy, c * (0.5 + sw * 1.4), 0, TAU);
    g.stroke();
  }
}
