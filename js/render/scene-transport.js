// 現場畫面：後送路線、醫院交接、救護待命區
// 由 drawScene() 依序呼叫；參數皆為 drawScene 內算好的區域變數
'use strict';
function scTxRoute(g, crew, c, X, Y) {
  // 後送路線
  (function () {
    const tx2 = crew.filter((u) => u.st === 'tx')[0];
    if (!tx2) return;
    let hb3 = null,
      hd4 = 1e9;
    for (const h of HOSP) {
      const dd = Math.abs(h.p[0] - tx2.x) + Math.abs(h.p[1] - tx2.y);
      if (dd < hd4) {
        hd4 = dd;
        hb3 = h;
      }
    }
    if (!hb3) return;
    g.strokeStyle = 'rgba(125,179,232,.5)';
    g.lineWidth = Math.max(1.4, c * 0.07);
    g.setLineDash([c * 0.3, c * 0.22]);
    g.lineDashOffset = -(S.t * 18) % (c * 0.52);
    g.beginPath();
    g.moveTo(X(tx2.x) + c / 2, Y(tx2.y) + c / 2);
    g.lineTo(X(hb3.p[0]) + c / 2, Y(hb3.p[1]) + c / 2);
    g.stroke();
    g.setLineDash([]);
  })();
}
function scHospital(g, crew, nf, x0, x1, y0, y1, c, X, Y) {
  // 醫院與交接動畫
  for (const h of HOSP) {
    if (h.p[0] + (h.w || 1) < x0 - 1 || h.p[0] > x1 + 1 || h.p[1] + (h.h || 1) < y0 - 1 || h.p[1] > y1 + 1) continue;
    const hw = h.w || 1,
      hh = h.h || 1;
    const hx4 = X(h.p[0]),
      hy4 = Y(h.p[1]);
    const hcx = hx4 + (c * hw) / 2,
      hcy = hy4 + (c * hh) / 2;
    g.fillStyle = '#1a3552';
    g.fillRect(hx4 + c * 0.05, hy4 + c * 0.05, c * hw - c * 0.1, c * hh - c * 0.1);
    g.fillStyle = 'rgba(220,230,245,' + (0.06 + nf * 0.18).toFixed(2) + ')';
    for (let a = 0; a < hw; a++)
      for (let b2 = 0; b2 < hh; b2++) {
        g.fillRect(hx4 + c * (a + 0.14), hy4 + c * (b2 + 0.14), c * 0.3, c * 0.14);
        g.fillRect(hx4 + c * (a + 0.56), hy4 + c * (b2 + 0.14), c * 0.3, c * 0.14);
      }
    g.fillStyle = 'rgba(140,160,190,.35)';
    g.fillRect(hx4 + c * 0.05, hy4 + c * 0.05, c * hw - c * 0.1, c * 0.08);
    g.fillStyle = '#e9edf2';
    g.fillRect(hcx - c * 0.08, hcy - c * 0.26, c * 0.16, c * 0.52);
    g.fillRect(hcx - c * 0.26, hcy - c * 0.08, c * 0.52, c * 0.16);
    g.fillStyle = 'rgba(125,179,232,' + (0.3 + nf * 0.25).toFixed(2) + ')';
    g.fillRect(hx4 + c * 0.12, hy4 + c * hh - c * 0.28, c * hw - c * 0.24, c * 0.2);
    g.fillStyle = 'rgba(236,234,227,.55)';
    for (let i7 = 0; i7 < Math.max(3, hw * 3); i7++)
      g.fillRect(hx4 + c * (0.2 + i7 * 0.24), hy4 + c * hh - c * 0.26, c * 0.04, c * 0.16);
    if (c >= 15) {
      g.fillStyle = '#e2564f';
      g.font = '600 ' + c * 0.18 + 'px ' + FONT;
      g.textAlign = 'center';
      g.fillText('急診', hcx, hy4 + c * hh - c * 0.34);
    }
    if (c >= 17) {
      g.fillStyle = '#9fc4e8';
      g.font = '600 ' + c * 0.2 + 'px ' + FONT;
      g.textAlign = 'center';
      g.fillText(h.n, hcx, hy4 - c * 0.1);
    }
    const atH = crew.filter(
      (u) => (u.st === 'give' || u.st === 'clean') && Math.abs(u.x - h.x[0]) < 2.4 && Math.abs(u.y - h.x[1]) < 2.4,
    );
    if (atH.length) {
      const u0 = atH[0],
        ux0 = X(u0.x) + c / 2,
        uy0 = Y(u0.y) + c / 2;
      if (c >= 17) {
        g.font = '600 ' + c * 0.2 + 'px ' + FONT;
        g.textAlign = 'center';
        g.fillStyle = u0.st === 'give' ? '#7db3e8' : '#9d9a92';
        if (u0.st === 'give') g.fillText('交接中', (ux0 + hcx) / 2, (uy0 + hcy) / 2 - c * 0.35);
        else g.fillText('整檢補給', ux0, uy0 - c * 0.45);
      }
    }
  }
}
function scEmsStaging(inc, g, ambV, cmdV, c, X, Y) {
  // 救護待命區
  (function () {
    if (!inc.rev) return;
    const amb = ambV[0];
    if (!amb) return;
    const safe = (function () {
      const dd = KIND[inc.k];
      if (dd.tac && inc.clr > 0) return false;
      if (dd.pol && inc.pol < POL_ST.here) return false;
      if (dd.fire) return inc.ph >= 3;
      return true;
    })();
    if (safe) return;
    const cpv = cmdV[0] || amb;
    const sx = X(cpv.x + (cpv.ox || 0)) + c / 2,
      sy = Y(cpv.y + (cpv.oy || 0)) + c / 2;
    g.strokeStyle = 'rgba(93,202,165,.5)';
    g.lineWidth = Math.max(1, c * 0.05);
    g.setLineDash([c * 0.18, c * 0.14]);
    g.strokeRect(sx - c * 0.8, sy - c * 0.5, c * 1.6, c * 1.0);
    g.setLineDash([]);
    if (c >= 40) {
      g.fillStyle = '#5dcaa5';
      g.font = '600 ' + c * 0.24 + 'px ' + FONT;
      g.textAlign = 'center';
      g.fillText('救護待命區', sx, sy - c * 0.6);
    }
  })();
}
function scTxPath(inc, g, ambV, c, X, Y, cx, cy) {
  // 後送動線
  if (inc.rev && inc.pm.trap >= 3) {
    const amb2 = ambV[0];
    if (amb2) {
      const tx2 = cx + c * 1.2,
        ty2 = cy - c * 0.9;
      g.strokeStyle = 'rgba(93,202,165,.45)';
      g.lineWidth = Math.max(1, c * 0.06);
      g.setLineDash([c * 0.2, c * 0.16]);
      g.lineDashOffset = -(S.t * 14) % (c * 0.36);
      g.beginPath();
      g.moveTo(tx2, ty2);
      g.lineTo(X(amb2.x + (amb2.ox || 0)) + c / 2, Y(amb2.y + (amb2.oy || 0)) + c / 2);
      g.stroke();
      g.setLineDash([]);
    }
  }
}
