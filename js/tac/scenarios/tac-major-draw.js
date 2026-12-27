// 軌道、崩塌、高空場景的畫面繪製：平面物件、窗台待援、列車（更新與任務見 tac-major-run.js）
'use strict';

// ===== 繪製 =====
function tacMajorDraw(g, G, B, n, x, r, k, dark) {
  const t = G.t;
  if (n.trk) {
    g.strokeStyle = '#8a857a';
    g.lineWidth = 2;
    for (const yy of [0.35, 0.65]) {
      g.beginPath();
      g.moveTo(r[0], r[1] + r[3] * yy);
      g.lineTo(r[0] + r[2], r[1] + r[3] * yy);
      g.stroke();
    }
    g.strokeStyle = 'rgba(138,133,122,.5)';
    g.lineWidth = 2;
    for (let xx = r[0] + 4; xx < r[0] + r[2]; xx += 9) {
      g.beginPath();
      g.moveTo(xx, r[1] + r[3] * 0.28);
      g.lineTo(xx, r[1] + r[3] * 0.72);
      g.stroke();
    }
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
  if (n.plat) {
    g.fillStyle = 'rgba(233,193,59,.7)';
    g.fillRect(r[0], r[1] + 2, r[2], 3);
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
    if (x.vic > 0) tacCarDraw(g, r[0] + r[2] * 0.3, r[1] + r[3] * 0.35, r[2] * 0.4, r[3] * 0.3, '#6a7a8a', false, dark);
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
  if (k === 'slope') {
    g.fillStyle = '#4a3a2a';
    g.fillRect(r[0], r[1], r[2], r[3]);
    for (let i = 0; i < 12; i++) {
      const a = ((n.c * 17 + i * 31) % 97) / 97,
        b = ((n.c * 7 + i * 13) % 89) / 89;
      g.fillStyle = i % 2 ? '#6a5a48' : '#5a4a38';
      g.beginPath();
      g.arc(r[0] + r[2] * a, r[1] + r[3] * b, t * 0.05 + (i % 3) * 2, 0, TAU);
      g.fill();
    }
    return true;
  }
  if (k === 'nose' || k === 'fuse' || k === 'tail') {
    g.fillStyle = dark ? '#1a1816' : '#d8dce2';
    const rr =
      k === 'nose'
        ? [r[0] + r[2] * 0.2, r[1] + r[3] * 0.2, r[2] * 0.8, r[3] * 0.6]
        : [r[0], r[1] + r[3] * 0.2, r[2], r[3] * 0.6];
    g.fillRect(rr[0], rr[1], rr[2], rr[3]);
    if (k !== 'tail') {
      g.fillStyle = 'rgba(60,90,130,.7)';
      for (let xx = rr[0] + 6; xx < rr[0] + rr[2] - 4; xx += 8) g.fillRect(xx, rr[1] + 3, 4, 4);
    }
    if (k === 'tail') {
      g.fillStyle = dark ? '#1a1816' : '#c8332c';
      g.fillRect(r[0] + r[2] * 0.5, r[1], r[2] * 0.3, r[3]);
    }
    return true;
  }
  if (k === 'wing') {
    g.fillStyle = dark ? '#1a1816' : '#b8bcc4';
    g.beginPath();
    g.moveTo(r[0], r[1] + r[3] * 0.8);
    g.lineTo(r[0] + r[2], r[1] + r[3] * 0.35);
    g.lineTo(r[0] + r[2], r[1] + r[3] * 0.6);
    g.lineTo(r[0], r[1] + r[3]);
    g.closePath();
    g.fill();
    return true;
  }
  if (k === 'crowd' || k === 'venue' || k === 'gate') {
    if (k === 'gate') {
      g.fillStyle = '#3a3833';
      g.fillRect(r[0], r[1], 3, r[3]);
      g.fillRect(r[0] + r[2] - 3, r[1], 3, r[3]);
    }
    const d = x.crowd || 0,
      nn = Math.round(6 + d * 40);
    for (let i = 0; i < nn; i++) {
      const a = ((n.c * 31 + i * 17) % 101) / 101,
        b = ((n.c * 13 + i * 29) % 97) / 97;
      g.fillStyle = ['#c8b48a', '#8aa0c8', '#c88a8a', '#9ac88a'][i % 4];
      g.beginPath();
      g.arc(r[0] + r[2] * (0.05 + 0.9 * a), r[1] + r[3] * (0.08 + 0.84 * b), 2.2, 0, TAU);
      g.fill();
    }
    if (d > 0.3) {
      g.fillStyle = d > 0.5 ? 'rgba(226,86,79,.9)' : 'rgba(233,161,59,.9)';
      g.font = '600 10px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText('人群 ' + Math.round(d * 100) + '%', r[0] + r[2] / 2, r[1] + 14);
    }
    return true;
  }
  if (k === 'stage') {
    g.fillStyle = dark ? '#1a1816' : '#3a2a4a';
    g.fillRect(r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8);
    g.fillStyle = 'rgba(233,193,59,.6)';
    for (let i = 0; i < 4; i++) g.fillRect(r[0] + r[2] * (0.15 + i * 0.2), r[1] + 6, 4, 4);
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
// 俯視火車：車頂（集電弓、冷氣機、車頂走道）、兩側色帶、車廂間連結通道；車頭在列車外側那端（斜削的車鼻與擋風玻璃）；
// 捷運沒有機車頭，第一節是同色系的駕駛車廂；出軌車廂歪斜
function tacTrainDraw(g, B, n, r, k, dark) {
  const VS = TAC.vs || 8,
    mates = B.L.N.filter((m) => m.vid && m.vid === n.vid && !!m.drl === !!n.drl).sort((a, b) => a.gx - b.gx),
    i = mates.indexOf(n),
    first = i === 0,
    last = i === mates.length - 1;
  const mrt = B.L.var === 'mrt',
    cab = k === 'loco' && (first || last),
    nL = cab && first,
    nR = cab && last && !first;
  const wid = Math.min(r[3] * 0.62, 3.2 * VS),
    x0 = r[0] + (first ? 4 : 1),
    len = r[2] - (first ? 4 : 1) - (last ? 4 : 1),
    y0 = r[1] + (r[3] - wid) / 2,
    nose = len * 0.16;
  g.save();
  if (n.drl) {
    g.translate(r[0] + r[2] / 2, r[1] + r[3] / 2);
    g.rotate(-0.22);
    g.translate(-(r[0] + r[2] / 2), -(r[1] + r[3] / 2));
  }
  const shape = () => {
    g.beginPath();
    g.moveTo(x0 + (nL ? nose : 0), y0);
    g.lineTo(x0 + len - (nR ? nose : 0), y0);
    if (nR) {
      g.lineTo(x0 + len, y0 + wid * 0.28);
      g.lineTo(x0 + len, y0 + wid * 0.72);
    }
    g.lineTo(x0 + len - (nR ? nose : 0), y0 + wid);
    g.lineTo(x0 + (nL ? nose : 0), y0 + wid);
    if (nL) {
      g.lineTo(x0, y0 + wid * 0.72);
      g.lineTo(x0, y0 + wid * 0.28);
    }
    g.closePath();
  };
  g.save();
  g.translate(2, 2);
  shape();
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fill();
  g.restore();
  shape();
  g.fillStyle = dark ? '#1e1c19' : k === 'loco' && !mrt ? '#c8732c' : mrt ? '#b8c0c8' : '#a8adb4';
  g.fill();
  if (dark) {
    g.restore();
    return;
  }
  // 兩側色帶（國鐵電聯車藍色、捷運綠色、機車頭白色）
  const sx = x0 + (nL ? nose : 0),
    sl = len - (nL || nR ? nose : 0),
    sw = Math.max(1.5, wid * 0.09);
  g.fillStyle = k === 'loco' && !mrt ? '#f0ece4' : mrt ? '#3a9a6a' : '#2f5fb0';
  g.fillRect(sx, y0, sl, sw);
  g.fillRect(sx, y0 + wid - sw, sl, sw);
  // 車頂中央走道與分段線
  g.strokeStyle = 'rgba(40,40,44,.35)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(x0 + 6, y0 + wid / 2);
  g.lineTo(x0 + len - 6, y0 + wid / 2);
  g.stroke();
  for (let s = 1; s < 4; s++) {
    g.beginPath();
    g.moveTo(x0 + (len * s) / 4, y0 + wid * 0.15);
    g.lineTo(x0 + (len * s) / 4, y0 + wid * 0.85);
    g.stroke();
  }
  // 冷氣機（車廂兩具；捷運駕駛車廂也有）
  if (k === 'rcar' || mrt) {
    g.fillStyle = '#d8dce2';
    for (const u of [0.3, 0.7]) g.fillRect(x0 + len * u - len * 0.08, y0 + wid * 0.28, len * 0.16, wid * 0.44);
  }
  // 擋風玻璃
  g.fillStyle = 'rgba(30,40,55,.85)';
  if (nL) g.fillRect(x0 + len * 0.08, y0 + wid * 0.22, len * 0.07, wid * 0.56);
  if (nR) g.fillRect(x0 + len * 0.85, y0 + wid * 0.22, len * 0.07, wid * 0.56);
  // 集電弓（國鐵機車頭與第二節；捷運走第三軌沒有）
  if (!mrt && (k === 'loco' || i === 1 || i === mates.length - 2)) {
    const px = x0 + len * (nL ? 0.6 : nR ? 0.4 : 0.5),
      py = y0 + wid / 2,
      pw = wid * 0.34;
    g.strokeStyle = B.pwOn ? '#e9c13b' : '#4a4a4a';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(px - pw, py);
    g.lineTo(px, py - pw * 0.8);
    g.lineTo(px + pw, py);
    g.lineTo(px, py + pw * 0.8);
    g.closePath();
    g.stroke();
    g.beginPath();
    g.moveTo(px - pw * 1.2, py);
    g.lineTo(px + pw * 1.2, py);
    g.stroke();
  }
  // 連結通道
  g.fillStyle = '#3a3a3e';
  if (!last) g.fillRect(x0 + len - 1, y0 + wid * 0.3, 3, wid * 0.4);
  if (!first) g.fillRect(x0 - 2, y0 + wid * 0.3, 3, wid * 0.4);
  g.restore();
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
