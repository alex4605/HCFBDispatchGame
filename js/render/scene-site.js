// 現場畫面：建物窗光、災點建物與景物、火焰與濃煙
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
function scSite(inc, g, d, nf, c, X, Y, cx, cy) {
  // 災點建物與景物
  (function () {
    const bx = X(inc.x),
      by = Y(inc.y),
      k0 = K(inc.x, inc.y),
      t0 = TR[k0];
    if (inc.k === 'oilspill') scOilSheen(inc, g, c, cx, cy);
    if (quayShipOn(inc)) scShip(inc, g, c, cx, cy);
    else if (!RD[k0] && t0 !== 1 && !inc.ldg && !KIND_SET.shoreScene.has(inc.k) && !KIND_SET.farmCar.has(inc.k)) {
      const fire = scBurns(inc),
        burnt = fire ? Math.min(1, inc.work / inc.dur) : 0;
      g.fillStyle = fire ? (burnt > 0.75 ? '#191512' : '#2a221e') : '#24241f';
      g.fillRect(bx + c * 0.04, by + c * 0.04, c * 0.92, c * 0.92);
      if (burnt > 0.75) {
        g.fillStyle = 'rgba(10,8,7,' + ((burnt - 0.75) * 1.6).toFixed(2) + ')';
        g.fillRect(bx + c * 0.04, by + c * 0.04, c * 0.92, c * 0.92);
      }
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.fillRect(bx + c * 0.72, by + c * 0.04, c * 0.24, c * 0.92);
      g.strokeStyle = 'rgba(255,255,255,.12)';
      g.lineWidth = 1;
      g.strokeRect(bx + c * 0.04, by + c * 0.04, c * 0.92, c * 0.92);
      if (c >= 16) {
        const lit = fire ? Math.max(0.2, 1 - inc.work / inc.dur) : 0;
        for (let wx = 0; wx < 3; wx++)
          for (let wy = 0; wy < 3; wy++) {
            const fl = fire ? (Math.sin(S.t * 7 + wx * 2 + wy * 3) * 0.5 + 0.5) * lit : 0;
            g.fillStyle = fire
              ? 'rgba(255,' + ((140 + fl * 80) | 0) + ',60,' + (0.25 + fl * 0.6).toFixed(2) + ')'
              : 'rgba(220,214,170,' + (0.12 + nf * 0.35).toFixed(2) + ')';
            g.fillRect(bx + c * (0.16 + wx * 0.26), by + c * (0.16 + wy * 0.26), c * 0.16, c * 0.16);
          }
      }
    }
    const K2 = inc.k;
    if (KIND_SET.farmCar.has(K2)) scFarmCar(g, K2, c, cx, cy);
    if (K2 === 'raft') scRaft(g, inc, c, cx, cy);
    if (K2 === 'shoremoto') scShoreMoto(g, c, cx, cy, inc.id);
    if (KIND[K2] && KIND[K2].road) {
      const ra = RD[K(inc.x + 1, inc.y)] || RD[K(inc.x - 1, inc.y)] ? 0 : Math.PI / 2;
      g.strokeStyle = 'rgba(20,20,20,.55)';
      g.lineWidth = Math.max(1.5, c * 0.07);
      for (let i8 = -1; i8 <= 1; i8 += 2) {
        g.beginPath();
        g.moveTo(
          cx - Math.cos(ra) * c * 1.3 + Math.sin(ra) * i8 * c * 0.14,
          cy - Math.sin(ra) * c * 1.3 - Math.cos(ra) * i8 * c * 0.14,
        );
        g.lineTo(
          cx - Math.cos(ra) * c * 0.25 + Math.sin(ra) * i8 * c * 0.12,
          cy - Math.sin(ra) * c * 0.25 - Math.cos(ra) * i8 * c * 0.12,
        );
        g.stroke();
      }
      g.fillStyle = '#e9a13b';
      for (let i8 = 0; i8 < 4; i8++) {
        const px = cx - Math.cos(ra) * c * (1.5 + i8 * 0.45),
          py = cy - Math.sin(ra) * c * (1.5 + i8 * 0.45);
        const off = (i8 + 1) * c * 0.08;
        g.beginPath();
        g.moveTo(px + Math.sin(ra) * off, py - Math.cos(ra) * off - c * 0.1);
        g.lineTo(px + Math.sin(ra) * off + c * 0.08, py - Math.cos(ra) * off + c * 0.08);
        g.lineTo(px + Math.sin(ra) * off - c * 0.08, py - Math.cos(ra) * off + c * 0.08);
        g.closePath();
        g.fill();
      }
      if (inc.pol === POL_ST.here) {
        g.strokeStyle = 'rgba(233,161,59,.75)';
        g.lineWidth = Math.max(1.4, c * 0.06);
        g.setLineDash([c * 0.18, c * 0.12]);
        g.beginPath();
        g.moveTo(
          cx + Math.cos(ra) * c * 1.1 + Math.sin(ra) * c * 0.7,
          cy + Math.sin(ra) * c * 1.1 - Math.cos(ra) * c * 0.7,
        );
        g.lineTo(
          cx + Math.cos(ra) * c * 1.1 - Math.sin(ra) * c * 0.7,
          cy + Math.sin(ra) * c * 1.1 + Math.cos(ra) * c * 0.7,
        );
        g.stroke();
        g.setLineDash([]);
      }
    }
    if (K2 === 'moto') scMotoCrash(g, inc, c, cx, cy);
    if (
      K2 === 'rtc' ||
      K2 === 'hiway' ||
      K2 === 'polrtc' ||
      K2 === 'truckfire' ||
      K2 === 'garbtruck' ||
      K2 === 'busfire' ||
      K2 === 'carfire'
    ) {
      for (let i = 0; i < 2; i++) {
        const a = i ? 0.6 : -0.9;
        g.save();
        g.translate(cx + (i ? c * 0.3 : -c * 0.28), cy + (i ? c * 0.22 : -c * 0.18));
        g.rotate(a);
        // 起火或出事的那一輛依案類畫，另一輛是小客車
        const k = i ? 'car' : K2 === 'busfire' ? 'bus' : K2 === 'truckfire' || K2 === 'garbtruck' ? 'truck' : 'car',
          L = c * (k === 'car' ? 0.46 : 0.66);
        tacRdCivCar(g, k, L, k === 'car' ? L * 0.42 : L * 0.3, i ? '#8a919b' : '#7a3a3a', { T: 0, h: 0, park: true });
        g.restore();
      }
      g.fillStyle = 'rgba(180,180,180,.5)';
      for (let i = 0; i < 6; i++)
        g.fillRect(cx + Math.sin(i * 2.3) * c * 0.5, cy + Math.cos(i * 1.7) * c * 0.4, c * 0.05, c * 0.05);
    }
    if (K2 === 'collapse' || K2 === 'slide' || K2 === 'crane') {
      g.fillStyle = '#4a453f';
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9,
          rr = c * (0.2 + (i % 3) * 0.18);
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr - c * 0.06);
        g.lineTo(cx + Math.cos(a) * rr + c * 0.16, cy + Math.sin(a) * rr + c * 0.1);
        g.lineTo(cx + Math.cos(a) * rr - c * 0.14, cy + Math.sin(a) * rr + c * 0.12);
        g.closePath();
        g.fill();
      }
    }
    if (K2 === 'drown' || K2 === 'flood') {
      g.strokeStyle = 'rgba(125,179,232,.5)';
      g.lineWidth = Math.max(1, c * 0.05);
      for (let i = 0; i < 3; i++) {
        const rr = c * (0.3 + i * 0.28) + ((S.t * 0.4) % 0.3) * c;
        g.beginPath();
        g.arc(cx, cy, rr, 0, TAU);
        g.stroke();
      }
    }
    if (K2 === 'tree') {
      g.strokeStyle = '#5a4a33';
      g.lineWidth = Math.max(2, c * 0.12);
      g.beginPath();
      g.moveTo(cx - c * 0.5, cy + c * 0.2);
      g.lineTo(cx + c * 0.45, cy - c * 0.1);
      g.stroke();
      g.fillStyle = 'rgba(90,130,70,.7)';
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.arc(cx + c * (0.1 + i * 0.12), cy - c * (0.05 + (i % 2) * 0.12), c * 0.13, 0, TAU);
        g.fill();
      }
    }
    if (K2 === 'elec') {
      g.fillStyle = '#4b4740';
      scRR(g, cx - c * 0.16, cy - c * 0.2, c * 0.32, c * 0.4, c * 0.04);
      g.fill();
      if (((S.t * 8) | 0) % 2) {
        g.strokeStyle = '#bfe3ff';
        g.lineWidth = Math.max(1, c * 0.04);
        g.beginPath();
        g.moveTo(cx - c * 0.1, cy - c * 0.1);
        g.lineTo(cx + c * 0.05, cy);
        g.lineTo(cx - c * 0.03, cy + c * 0.06);
        g.lineTo(cx + c * 0.12, cy + c * 0.16);
        g.stroke();
      }
    }
    // 迫降、返航的飛機在大地圖上由 mapLandingDraw 畫
    if (c >= 12 && KIND_SET.airPlane.has(K2) && !(_scOnMap && inc.ldg)) scRampSite(g, inc, c, cx, cy);
    if (K2 === 'lift') {
      g.strokeStyle = 'rgba(200,200,200,.5)';
      g.lineWidth = Math.max(1, c * 0.05);
      g.strokeRect(cx - c * 0.18, cy - c * 0.3, c * 0.36, c * 0.6);
      g.fillStyle = 'rgba(143,184,208,.6)';
      g.fillRect(cx - c * 0.14, cy - c * 0.05 + Math.sin(S.t) * c * 0.04, c * 0.28, c * 0.22);
    }
  })();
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
/**
 * 機車車禍：倒在地上的機車、碎片與漏油；報案說兩台對撞就畫兩台、說自摔就只畫一台，其他是和小客車相撞
 * @param {CanvasRenderingContext2D} g @param {Incident} inc @param {number} c @param {number} cx @param {number} cy
 */
function scMotoCrash(g, inc, c, cx, cy) {
  if (c < 12) return;
  const m = scPpm(c) * (_scOnMap ? 2 : 1.6), // 比實際略大，縮小時才看得出是機車
    id = inc.id,
    say = String((inc.pm && inc.pm.sc) || ''),
    solo = /自摔|滑倒|自己/.test(say),
    two = /兩台|對撞/.test(say);
  g.save();
  // 沿著馬路畫；大地圖上往有路的那一頭挪，避開案件圖示又不會畫到路外
  const E = RD[K(inc.x + 1, inc.y)],
    hz = E || RD[K(inc.x - 1, inc.y)],
    fwd = hz ? E : RD[K(inc.x, inc.y + 1)];
  g.translate(cx, cy);
  g.rotate((hz ? 0 : Math.PI / 2) + (fwd ? 0 : Math.PI));
  if (_scOnMap) g.translate(c * 0.64, 0);
  // 漏油、碎片
  motoO(g, -0.5 * m, 0.55 * m, 0.55 * m, 0.24 * m, 'rgba(12,12,16,.45)');
  for (let i = 0; i < 9; i++) {
    g.fillStyle = ['#d8dde2', '#e8a53a', '#a8322a'][i % 3];
    g.fillRect((hsh(id, i) * 3.4 - 1.7) * m, (hsh(id, i + 20) * 2 - 1) * m, 0.11 * m, 0.07 * m);
  }
  g.save();
  g.translate(-0.7 * m, 0.1 * m);
  g.rotate(0.35 + hsh(id, 41) * 0.5);
  motoDown(g, MOTO_M.L * m, { id });
  g.restore();
  if (!solo) {
    g.translate((two ? 1.3 : 2.6) * m, -0.45 * m);
    g.rotate(Math.PI - 0.25 - hsh(id, 42) * 0.3);
    if (two) motoDown(g, MOTO_M.L * m, { id: id + 5 });
    else tacRdCivCar(g, 'sedan', 4.4 * m, 1.8 * m, '#8a919b', { T: 0, h: 0.3 });
  }
  g.restore();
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
  g.translate(cx, cy + (_scOnMap ? c * 0.62 : 0)); // 大地圖上避開案件圖示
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
function scFireSmoke(inc, g, d, c, cx, cy, sev, prog, wx, wy) {
  // 災點：火焰與濃煙
  if (scBurns(inc)) {
    const heat = Math.max(0.2, 1 - prog * 0.9);
    const dark = inc.pm.load === '極高' || inc.pm.load === '高' ? 1 : 0;
    g.fillStyle = 'rgba(30,16,10,' + (0.22 * sev * heat).toFixed(3) + ')';
    g.beginPath();
    g.arc(cx, cy, c * 1.15 * sev, 0, TAU);
    g.fill();
    for (let i = 0; i < 12; i++) {
      const ph = (S.t * 0.42 + i * 0.083) % 1;
      const sp = c * (2.6 * sev);
      const px = cx + wx * sp * ph + Math.sin(i * 1.9 + S.t * 0.7) * c * 0.25 * ph;
      const py = cy + wy * sp * ph - c * 0.5 * ph * sev;
      const rr2 = c * (0.2 + ph * 1.0) * sev;
      const al = (dark ? 0.34 : 0.26) * (1 - ph) * heat;
      g.fillStyle = (dark ? 'rgba(46,44,42,' : 'rgba(140,138,134,') + al.toFixed(3) + ')';
      g.beginPath();
      g.arc(px, py, rr2, 0, TAU);
      g.fill();
    }
    for (let i = 0; i < 6; i++) {
      const f = Math.sin(S.t * 8.5 + i * 1.7) * 0.5 + 0.5;
      const hgt = c * (0.16 + f * 0.3) * sev * heat;
      g.fillStyle = 'rgba(226,86,79,' + (0.55 * heat).toFixed(2) + ')';
      g.beginPath();
      g.moveTo(cx + (i - 2.5) * c * 0.15 * sev - c * 0.09 * sev, cy + c * 0.1 * sev);
      g.lineTo(cx + (i - 2.5) * c * 0.15 * sev, cy - hgt);
      g.lineTo(cx + (i - 2.5) * c * 0.15 * sev + c * 0.09 * sev, cy + c * 0.1 * sev);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(243,178,58,' + (0.75 * heat).toFixed(2) + ')';
      g.beginPath();
      g.arc(cx + (i - 2.5) * c * 0.15 * sev, cy - hgt * 0.35, c * 0.07 * sev * (0.6 + f * 0.5), 0, TAU);
      g.fill();
    }
    spark(g, cx, cy, c * sev, 'rgba(255,190,90,A)', 7, S.t * 1.4, c * 0.5);
  } else {
    const pl = 0.5 + 0.5 * Math.sin(S.t * 4.5);
    g.fillStyle = d.col;
    g.globalAlpha = 0.16 + 0.14 * pl;
    g.beginPath();
    g.arc(cx, cy, c * 0.9, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
  }
  g.fillStyle = d.col;
  g.beginPath();
  g.arc(cx, cy, Math.max(5, c * 0.32), 0, TAU);
  g.fill();
  g.fillStyle = '#111110';
  g.font = '600 ' + Math.max(8, c * 0.36) + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(inc.rev ? d.ch : '？', cx, cy);
}
/** 陷在田裡或泡在魚塭裡的車 @param {any} g @param {string} k @param {number} c @param {number} cx @param {number} cy */
function scFarmCar(g, k, c, cx, cy) {
  if (c < 12) return;
  const L = c * 0.5,
    W = L * 0.42;
  g.save();
  g.translate(cx, cy + (_scOnMap ? c * 0.3 : 0)); // 大地圖上避開案件圖示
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
