// 現場畫面：建物窗光、災點建物與景物（示意圖在 scene-art.js，火焰與濃煙在 scene-fire.js）
// 由 drawScene() 依序呼叫；參數皆為 drawScene 內算好的區域變數
'use strict';
function scWindowLights(g, nf, x0, x1, y0, y1, c, X, Y) {
  // 建物窗光隨晝夜變化，另外疊畫（量少）
  if (c > 16)
    for (let x = Math.max(0, x0); x <= Math.min(N - 1, x1); x++)
      for (let y = Math.max(0, y0); y <= Math.min(N - 1, y1); y++) {
        const k = K(x, y);
        if (RD[k] || TR[k] || SH[k] <= 0.5) continue;
        g.fillStyle = 'rgba(255,220,150,' + (0.1 + nf * 0.25).toFixed(2) + ')';
        g.fillRect(X(x) + c * 0.18, Y(y) + c * 0.2, c * 0.16, c * 0.16);
        g.fillRect(X(x) + c * 0.5, Y(y) + c * 0.45, c * 0.16, c * 0.16);
      }
}
/** 災點建物與景物：船、水邊、機坪、農田等特殊地點自己畫，其餘依案類的 look 畫示意圖 @returns {ArtPen} */
function scSite(inc, g, d, nf, c, X, Y, cx, cy) {
  const k = inc.k,
    water = TR[K(inc.x, inc.y)] === 1 && !RD[K(inc.x, inc.y)];
  if (!inc.rev) return scArtPen(g, inc, c);
  if (k === 'oilspill') scOilSheen(inc, g, c, cx, cy);
  if (quayShipOn(inc)) {
    scShip(inc, g, c, cx, cy);
    return scArtPen(g, inc, c);
  }
  const P = inc.ldg || (water && !/^water/.test(d.look || '')) ? scArtPen(g, inc, c) : scArt(g, inc, c, cx, cy, nf);
  if (KIND_SET.farmCar.has(k)) scFarmCar(g, k, c, cx, cy);
  if (k === 'raft') scRaft(g, inc, c, cx, cy);
  if (k === 'shoremoto') scShoreMoto(g, c, cx, cy, inc.id);
  // 迫降、返航的飛機在大地圖上由 mapLandingDraw 畫
  if (c >= 12 && KIND_SET.airPlane.has(k) && !(_scOnMap && inc.ldg)) scRampSite(g, inc, c, cx, cy);
  return P;
}
/** 出事的飛機，長度和旁邊的車同一個比例：起落架冒煙，或加油車旁一攤油 @param {CanvasRenderingContext2D} g @param {any} inc @param {number} c @param {number} cx @param {number} cy */
function scRampSite(g, inc, c, cx, cy) {
  const L = ldgLen(inc) * (_scOnMap ? c : scPpm(c) * MAP_SIG_CELL_M),
    k = 1 - Math.min(1, inc.dur ? inc.work / inc.dur : 0),
    dx = Math.sign(inc.ax - inc.x),
    dy = dx ? 0 : Math.sign(inc.ay - inc.y),
    off = _scOnMap ? 0 : Math.max(0, L * 0.46 - c * 0.72); // 現場面板比例較大：往外移，翼尖不壓到停在路上的車
  g.save();
  g.translate(cx - dx * off, cy - dy * off);
  if (dx) g.rotate(Math.PI / 2);
  if (inc.k === 'fuelspill') {
    g.fillStyle = 'rgba(28,30,40,.5)';
    g.beginPath();
    g.ellipse(L * 0.02, L * 0.24, L * 0.26, L * 0.1, 0.2, 0, TAU);
    g.fill();
  }
  g.save();
  if (inc.ldg && !ldgSoft(inc)) g.rotate(0.3);
  g.scale(L / 64, L / 64);
  ldgPlane(g, inc);
  g.restore();
  if (inc.k === 'fuelspill') {
    g.translate(L * 0.1, L * 0.3);
    airBowser(g, L * 0.25, false);
  }
  g.restore();
  if (inc.k !== 'hotbrake' || !k) return;
  const gx = cx - dx * (off - L * 0.07),
    gy = cy - dy * (off - L * 0.07);
  for (let i = 0; i < 8; i++) {
    const ph = (S.t * 0.25 + i / 8) % 1;
    g.fillStyle = 'rgba(200,198,190,' + (0.4 * k * (1 - ph)).toFixed(3) + ')';
    g.beginPath();
    g.arc(gx + L * 0.3 * ph, gy - L * 0.2 * ph, L * (0.03 + 0.08 * ph), 0, TAU);
    g.fill();
  }
}
/** 颱風天泛舟受困：橘色橡皮艇卡在消波塊中間，人接走後艇留在原地 @param {any} g @param {any} inc @param {number} c @param {number} cx @param {number} cy */
function scRaft(g, inc, c, cx, cy) {
  if (c < 12) return;
  const v = TAC_SDV[shipSeaSide(inc.x, inc.y)] || [0, 1],
    m = scPpm(c) * (_scOnMap ? 2.4 : 1.6),
    T = S.t,
    n = inc.rev && inc.ph >= 3 ? 0 : inc.pm.raftN || 2;
  g.save();
  g.translate(cx + v[0] * c * 0.62, cy + v[1] * c * 0.62);
  g.rotate(Math.atan2(v[1], v[0]) - Math.PI / 2); // 本地座標：+y 朝海
  // 打上來的浪花
  g.lineWidth = Math.max(1, 0.16 * m);
  for (let i = 0; i < 3; i++) {
    const p = (T * 0.35 + i / 3) % 1;
    g.strokeStyle = 'rgba(235,245,250,' + (0.7 * p * (1 - p) * 4).toFixed(2) + ')';
    g.beginPath();
    for (let x = -4; x <= 4; x += 0.5) g.lineTo(x * m, (3.6 - p * 2.4 + Math.sin(x * 1.7 + i * 2) * 0.22) * m);
    g.stroke();
  }
  // 消波塊：三隻腳的混凝土塊
  for (const [x, y, a] of [
    [-3.3, 0.2, 0.3],
    [-2.3, 1.7, 1.4],
    [3.2, 0.1, 0.9],
    [2.4, 1.6, 2.2],
    [-0.9, -1.5, 0.1],
    [1.3, -1.6, 1.1],
  ]) {
    for (const [dx, col, w] of /** @type {[number, string, number][]} */ ([
      [0.14, 'rgba(0,0,0,.35)', 0.68],
      [0, '#8d938f', 0.62],
      [-0.07, '#aab0aa', 0.3],
    ])) {
      g.strokeStyle = col;
      g.lineWidth = w * m;
      g.lineCap = 'round';
      g.beginPath();
      for (let k = 0; k < 3; k++) {
        const b = a + (k * TAU) / 3;
        g.moveTo((x + dx) * m, (y + dx) * m);
        g.lineTo((x + dx + Math.cos(b) * 0.72) * m, (y + dx + Math.sin(b) * 0.72) * m);
      }
      g.stroke();
    }
  }
  // 橡皮艇：卡著不動，只隨浪輕晃
  g.rotate(0.12 + Math.sin(T * 1.6) * 0.03);
  g.fillStyle = 'rgba(0,0,0,.3)';
  scRR(g, -1.75 * m, -0.68 * m, 3.7 * m, 1.7 * m, 0.8 * m);
  g.fill();
  g.fillStyle = '#ef7d2e';
  scRR(g, -1.85 * m, -0.85 * m, 3.7 * m, 1.7 * m, 0.8 * m);
  g.fill();
  g.fillStyle = '#39424a';
  scRR(g, -1.45 * m, -0.48 * m, 2.9 * m, 0.96 * m, 0.45 * m);
  g.fill();
  g.fillStyle = '#ffb06e';
  for (const x of [-0.55, 0.45]) g.fillRect(x * m, -0.5 * m, 0.16 * m, m);
  for (let i = 0; i < n; i++) {
    const x = (n === 3 ? -1.0 : -0.95) + i * (n === 3 ? 1 : 1.9);
    // 第一個人還在揮手，其他人拿著槳
    g.strokeStyle = i ? '#e8d27a' : '#e0b08c';
    g.lineWidth = (i ? 0.1 : 0.16) * m;
    g.beginPath();
    if (i) {
      g.moveTo((x - 0.3) * m, -0.9 * m);
      g.lineTo((x + 0.3) * m, 1.05 * m);
    } else {
      g.moveTo(x * m, -0.15 * m);
      g.lineTo((x - 0.25 + Math.sin(T * 6) * 0.25) * m, -0.95 * m);
    }
    g.stroke();
    g.fillStyle = ['#f2d13a', '#e8413a', '#3aa0e0'][i];
    scRR(g, (x - 0.24) * m, -0.34 * m, 0.48 * m, 0.68 * m, 0.18 * m);
    g.fill();
    g.fillStyle = ['#2a1c10', '#f4f5f7', '#1f2a36'][i];
    g.beginPath();
    g.arc(x * m, 0, 0.19 * m, 0, TAU);
    g.fill();
  }
  g.restore();
}
/** 水邊的機車與遺留物：安全帽、背包、鞋子，旁邊圍警示錐 @param {CanvasRenderingContext2D} g @param {number} c @param {number} cx @param {number} cy @param {number} id */
function scShoreMoto(g, c, cx, cy, id) {
  if (c < 12) return;
  const m = scPpm(c) * (_scOnMap ? 2.4 : 1.6); // 比實際略大，縮小時才看得出是機車
  g.save();
  g.translate(cx, cy);
  g.rotate(-0.5);
  motoArt(g, MOTO_M.L * m, MOTO_M.W * m, { id, lid: false, tail: '', steer: -0.5 });
  // 安全帽、背包、一雙鞋
  g.fillStyle = '#e8b23a';
  g.beginPath();
  g.arc(-0.35 * m, 0.72 * m, 0.17 * m, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(20,30,44,.8)';
  g.beginPath();
  g.arc(-0.29 * m, 0.72 * m, 0.1 * m, -1, 1);
  g.fill();
  g.fillStyle = '#5a6b4c';
  scRR(g, 0.1 * m, 0.56 * m, 0.38 * m, 0.32 * m, 0.09 * m);
  g.fill();
  g.fillStyle = '#d9d6cd';
  for (const s of [0, 1]) {
    scRR(g, 0.72 * m, (0.6 + s * 0.15) * m, 0.28 * m, 0.1 * m, 0.05 * m);
    g.fill();
  }
  g.fillStyle = '#ef7d2e';
  for (const [x, y] of [
    [-1.3, -0.7],
    [1.4, -0.7],
    [-1.3, 1.1],
    [1.4, 1.1],
  ]) {
    g.beginPath();
    g.arc(x * m, y * m, 0.13 * m, 0, TAU);
    g.fill();
  }
  g.restore();
}
/** 陷在田裡或泡在魚塭裡的車 @param {any} g @param {string} k @param {number} c @param {number} cx @param {number} cy */
function scFarmCar(g, k, c, cx, cy) {
  if (c < 12) return;
  const L = c * 0.5,
    W = L * 0.42;
  g.save();
  g.translate(cx, cy);
  g.rotate(0.45);
  g.fillStyle = k === 'pondcar' ? 'rgba(200,226,212,.28)' : 'rgba(58,44,28,.9)';
  g.beginPath();
  g.ellipse(0, 0, L * 0.64, W * 0.9, 0, 0, TAU);
  g.fill();
  tacRdCivCar(g, 'suv', L, W, '#c9ced3', { T: 0, h: 0, park: true });
  if (k === 'pondcar') {
    g.fillStyle = 'rgba(30,66,62,.7)';
    g.fillRect(L * 0.18, -W * 0.55, L * 0.34, W * 1.1);
  }
  g.restore();
}
