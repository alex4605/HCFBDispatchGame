// 戰術平面圖：煙流方向箭頭
'use strict';
// ===== 排煙時的煙流箭頭 =====
// 有排煙行動（破窗、負壓、正壓、垂直排煙、屋頂出入口）時：開口往外的灰色箭頭、門與開口間由濃往淡的煙流方向
function tacSmokeArrows(g, G, B, vf, T) {
  if (B.out || vf >= B.F) return;
  const W = B.W,
    N = B.cells.length,
    np = B.npvS || TAC_ESET,
    pp = B.ppvS || TAC_ESET,
    fp = B.fp && B.fp.hotEdges;
  const act = B.ppv || np.size || B.roof || (fp && fp.size) || B.cells.some((x) => x.v || x.vv);
  if (!act) return;
  const arrow = (x0, y0, x1, y1, w, col) => {
    const a = Math.atan2(y1 - y0, x1 - x0),
      L = Math.hypot(x1 - x0, y1 - y0);
    if (L < 4) return;
    g.strokeStyle = col;
    g.lineWidth = w;
    g.setLineDash([5, 4]);
    g.lineDashOffset = -T * 18;
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x1 - Math.cos(a - 0.5) * (5 + w), y1 - Math.sin(a - 0.5) * (5 + w));
    g.lineTo(x1 - Math.cos(a + 0.5) * (5 + w), y1 - Math.sin(a + 0.5) * (5 + w));
    g.closePath();
    g.fill();
  };
  const col = (s) => 'rgba(190,190,198,' + Math.min(0.9, 0.35 + s * 0.6).toFixed(2) + ')';
  g.save();
  for (const n of B.L.N) {
    const x = tacCel(B, vf, n.c),
      key = vf * W + n.c,
      c = G.ctr(n.c);
    // 破窗／負壓排風：往窗外
    if ((x.v || np.has(key)) && x.s > 0.06 && n.wins && n.wins.length && vf >= B.bf) {
      const sd = n.wins.find((w) => B.sd[w] && B.sd[w].road) || n.wins[0],
        w = tacWinPt(G, n.c, sd),
        dv = TAC_SDV[sd];
      arrow(
        c[0] + (w[0] - c[0]) * 0.35,
        c[1] + (w[1] - c[1]) * 0.35,
        w[0] + dv[0] * 18,
        w[1] + dv[1] * 18,
        np.has(key) ? 3.5 : 2.5,
        x.h > 0.4 ? 'rgba(255,138,76,.88)' : col(x.s),
      );
    }
    // 垂直排煙、頂樓樓梯間屋頂出入口：往上
    if ((x.vv || (n.ty === 'stair' && vf === B.F - 1 && B.roof)) && x.s > 0.04) {
      g.strokeStyle = col(x.s);
      g.lineWidth = 2;
      g.beginPath();
      g.arc(c[0], c[1], 11, 0, TAU);
      g.stroke();
      arrow(c[0], c[1] + 7, c[0], c[1] - 8, 2.5, col(x.s));
    }
    // 門與開口之間：由濃往淡（通風路徑拉火以橘紅色呈現，一般排煙以灰色呈現）
    for (const o of tacNb(B, vf, n.c)) {
      if (o < n.c || tacShut(B, vf, n.c, o)) continue;
      const y = tacCel(B, vf, o),
        d = x.s - y.s;
      const ia = key,
        ib = vf * W + o,
        fpAB = fp && fp.has(ia * N + ib),
        fpBA = fp && fp.has(ib * N + ia);
      const ppd = pp.has(key) && pp.has(ib);
      if (Math.abs(d) < 0.06 && !ppd && !fpAB && !fpBA) continue;
      const [a, b] = fpAB ? [n.c, o] : fpBA ? [o, n.c] : d >= 0 ? [n.c, o] : [o, n.c],
        m = tacDoorMid(G, a, b),
        ca = G.ctr(a),
        cb = G.ctr(b),
        la = Math.hypot(cb[0] - ca[0], cb[1] - ca[1]) || 1,
        ux = (cb[0] - ca[0]) / la,
        uy = (cb[1] - ca[1]) / la;
      const hotFP = fpAB || fpBA;
      arrow(
        m[0] - ux * 13,
        m[1] - uy * 13,
        m[0] + ux * 13,
        m[1] + uy * 13,
        hotFP ? 2.8 : 1.5 + Math.min(2, Math.abs(d) * 4),
        hotFP ? 'rgba(255,148,72,.88)' : col(Math.max(x.s, y.s)),
      );
    }
  }
  g.restore();
}
