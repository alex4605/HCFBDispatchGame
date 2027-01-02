// 軌道、崩塌、高空場景的畫面繪製：平面物件、窗台待援、列車（更新與任務見 tac-major-run.js）
'use strict';

// ===== 繪製 =====
function tacMajorDraw(g, G, B, n, x, r, k, dark) {
  const t = G.t;
  if (n.trk) {
    if (B.pwOn) {
      g.strokeStyle = 'rgba(233,193,59,.55)';
      g.setLineDash([3, 5]);
      g.beginPath();
      g.moveTo(r[0], r[1] + r[3] * 0.15);
      g.lineTo(r[0] + r[2], r[1] + r[3] * 0.15);
      g.stroke();
      g.setLineDash([]);
    }
  }
  if (k === 'rcar' || k === 'loco') {
    tacTrainDraw(g, B, n, r, k, dark);
    return true;
  }
  if (k === 'sink') {
    g.fillStyle = '#0d0b09';
    g.beginPath();
    g.ellipse(r[0] + r[2] / 2, r[1] + r[3] / 2, r[2] * 0.45, r[3] * 0.42, 0, 0, TAU);
    g.fill();
    g.strokeStyle = '#5a4a3a';
    g.lineWidth = 2;
    g.stroke();
    if (x.vic > 0) {
      // 掉進坑洞的車：車頭朝下卡著，照實際大小畫
      const len = Math.min(r[2] * 0.5, 4.5 * (TAC.vs || 8));
      tacCivStill(g, r[0] + r[2] * 0.34, r[1] + r[3] * 0.36, 0.3, len, len * 0.4, { col: '#8a919b', burn: !!dark });
    }
    return true;
  }
  if (k === 'edge') {
    g.strokeStyle = 'rgba(160,130,90,.7)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(r[0] + r[2] * (0.1 + 0.2 * i), r[1] + 4);
      g.lineTo(r[0] + r[2] * (0.2 + 0.18 * i), r[1] + r[3] * 0.5);
      g.lineTo(r[0] + r[2] * (0.12 + 0.2 * i), r[1] + r[3] - 4);
      g.stroke();
    }
    return true;
  }
  if (k === 'crowd' || k === 'venue' || k === 'gate') {
    if (k === 'gate') {
      // 出口閘門：兩側的鐵柵欄與底座
      for (const u of [r[0] + 2, r[0] + r[2] - 2]) {
        raLine(g, [u + 1.5, r[1] + 1.5, u + 1.5, r[1] + r[3]], 'rgba(0,0,0,.4)', 3);
        raLine(g, [u, r[1], u, r[1] + r[3]], '#a9b0b5', 2.4);
        for (let y = r[1] + 2; y < r[1] + r[3]; y += r[3] / 5) raLine(g, [u - 4, y, u + 4, y], '#5b6268', 2);
      }
    }
    const d = x.crowd || 0;
    raCrowd(g, G, B, n, r, d);
    if (d > 0.3) {
      g.fillStyle = d > 0.5 ? 'rgba(226,86,79,.9)' : 'rgba(233,161,59,.9)';
      g.font = '600 10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      tacHaloTxt(g, '人群 ' + Math.round(d * 100) + '%', r[0] + r[2] / 2, r[1] + 14);
    }
    return true;
  }
  if (k === 'ebox') {
    g.fillStyle = dark ? '#1a1816' : '#6a6e74';
    g.fillRect(r[0] + r[2] * 0.3, r[1] + r[3] * 0.25, r[2] * 0.4, r[3] * 0.5);
    g.fillStyle = B.pwOn ? '#e9c13b' : '#5a5e64';
    g.font = '700 ' + Math.round(t * 0.2) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('⚡', r[0] + r[2] / 2, r[1] + r[3] / 2);
    return true;
  }
  return false;
}
// 繪製：懸在窗外（外牆吊籠、陽台欄杆外）的受困者
function tacMajorLedgeDraw(g, G, B, vf, T) {
  if (!B.ledgeSc || vf >= B.F) return;
  for (const n of B.L.N) {
    const x = tacCel(B, vf, n.c);
    if (!x.ledge || !n.wins || !n.wins.length) continue;
    const sd =
        n.wins.find((w) => B.sd[w] && B.sd[w].road && B.sd[w].big) ||
        n.wins.find((w) => B.sd[w] && B.sd[w].road) ||
        n.wins[0],
      w = tacWinPt(G, n.c, sd),
      dv = TAC_SDV[sd],
      px = w[0] + dv[0] * 14,
      py = w[1] + dv[1] * 14,
      sw = Math.sin(T * 3) * 2;
    tacCushUnder(g, B, w[0] + dv[0] * 26, w[1] + dv[1] * 26, dv[0] ? Math.PI / 2 : 0, T);
    if (!(x.vic > 0)) continue;
    if (x.ledge === 2) {
      g.strokeStyle = '#9a958a';
      g.lineWidth = 1.5;
      g.strokeRect(px - 9 + dv[1] * 4, py - 6 + dv[0] * 4, 18, 12);
    }
    tacVicDraw(g, px + sw * dv[1], py + sw * dv[0], tacPR(G.t), Math.atan2(-dv[1], -dv[0]), {
      pose: 'stand',
      wave: 1,
      ...(x.ledge === 2 ? { seed: n.c + 7, old: 0, teen: 0, wear: 'work' } : tacWho(B, tacVicKey(x, 0))),
      T,
    });
    g.fillStyle = '#ff8a6a';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(x.ledge === 2 ? '外牆受困' : '陽台外', px + dv[0] * 26, py + dv[1] * 18 + (dv[1] ? 0 : -12));
  }
}
registerTacScenario({
  id: 'major',
  priority: 40,
  lay: tacMajorLay,
  init: tacMajorInit,
  step: tacMajorStep,
  can: tacMajorCan,
  refuse: tacMajorRefuse,
  preOrder: (inc, B, q, k, f, c, quiet) => (k === 'rope' ? tacMajorRopeOrder(inc, B, q, f, c, quiet) : null),
  outTask: (inc, B, q, k, dt) => {
    if (k === 'cush') {
      tacMajorCush(inc, B, q, dt);
      return true;
    }
    return false;
  },
  task: (inc, B, q, k, cl, dt) => {
    if (k === 'rope' || k === 'extg' || k === 'clear') {
      tacMajorTask(inc, B, q, k, cl, dt);
      return true;
    }
    return false;
  },
  ai: tacMajorAI,
  civ: tacMajorCiv,
  done: tacMajorDone,
  structHTML: tacMajorHTML,
  draw: tacMajorDraw,
  overlay: tacMajorLedgeDraw,
});
