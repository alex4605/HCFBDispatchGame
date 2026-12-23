// 陸軍官校俯視圖：左邊是校門與校部、右邊緊鄰鳳岡山（戰鬥教練場通往山腳）
// 主要道路把校區分成四塊：左上閱兵場、右上宿舍與田徑場、左下教學區、右下車場與教練場
'use strict';

/** 田徑場的位置與大小（圖與跑步的班兵共用） */
const ARMY_TRACK = /** @type {[number, number, number, number]} */ ([5.5, 1.93, 1.24, 0.78]);
const ARMY_ROAD = { y: 3, x: 3.98 };

/** 校部大樓、閱兵場與學生方隊 */
function armyParade(s, g) {
  siteBlock(s, 0.4, 0.14, 3.2, 0.42, '#9a5b49', 91);
  siteBlock(s, 1.55, 0.1, 0.9, 0.56, '#b0705b', 92);
  siteText(g, 2, 0.4, 0, '陸軍官校', 0.19, 'rgba(255,244,226,.92)');
  s.R(0.25, 0.8, 3.5, 1.95, '#6d6656');
  s.L([[0.32, 0.87], [3.68, 0.87], [3.68, 2.68], [0.32, 2.68], [0.32, 0.87]], 'rgba(235,232,215,.4)', 0.014); // prettier-ignore
  s.B(1.2, 0.84, 1.6, 0.2, '#b5b0a2');
  s.R(1.2, 0.84, 1.6, 0.08, '#8a2f2a');
  milFlag(s, 3.3, 1.02);
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 4; i++)
      artSquad(g, 0.55 + i * 0.84, 1.4 + r * 0.72, 5, 6, r && i > 1 ? 'reserve' : 'infantry', -Math.PI / 2);
}
/** 學生宿舍、田徑場、體育館與游泳池 */
function armyDorms(s) {
  for (let i = 0; i < 4; i++) siteBlock(s, 4.28 + (i % 2) * 1.8, 0.14 + (i >> 1) * 0.46, 1.62, 0.28, '#a8764f', 93 + i);
  siteTrack(s, ...ARMY_TRACK);
  siteHall(s, 6.96, 1.12, 0.86, 0.72, '#7d8a78');
  s.R(6.96, 2.02, 0.86, 0.62, '#a9a698');
  s.R(7.02, 2.08, 0.74, 0.5, '#2f86a8');
  for (let i = 1; i < 5; i++) s.R(7.02, 2.08 + i * 0.1, 0.74, 0.009, 'rgba(255,255,255,.55)');
}
/** 教學大樓（回字形）、圖書館、餐廳、球場與停車場 */
function armySchool(s, g) {
  for (const [x, y, w, h] of [
    [0.3, 3.32, 1.8, 0.32],
    [0.3, 4.12, 1.8, 0.32],
    [0.3, 3.32, 0.32, 1.12],
    [1.78, 3.32, 0.32, 1.12],
  ])
    siteBlock(s, x, y, w, h, '#bfb49c', 97 + x * 3 + y);
  s.R(0.68, 3.7, 1.04, 0.36, '#4b7a3d');
  siteBlock(s, 2.36, 3.32, 1.34, 0.46, '#b9b2a2', 104);
  siteHall(s, 2.36, 3.98, 1.34, 0.5, '#75806a');
  for (let i = 0; i < 2; i++) siteCourt(s, 2.36 + i * 0.7, 4.72, 0.64, 0.38, i ? '#3f7a6a' : '#9a5b3f');
  for (let i = 0; i < 2; i++) siteBlock(s, 0.3, 4.7 + i * 0.44, 1.8, 0.26, '#a8764f', 106 + i);
  siteLot(s, 0.3, 5.52, 3.4, 0.38, 16, '#4a4c50', (x, y, i) => i % 5 !== 2 && artCiv(g, x, y, i % 2 ? Math.PI / 2 : -Math.PI / 2, i % 3 ? 'sedan' : 'suv', 60 + i)); // prettier-ignore
}
/** 戰車與軍卡車場、保養棚；最右邊的教練場一路接到山腳 */
function armyField(s, g) {
  siteLot(s, 4.28, 3.3, 2.1, 0.5, 8, '#4a4a42', (x, y, i) =>
    i < 5 ? artTank(g, x, y + 0.02, -Math.PI / 2, 61 + i, 0) : artApc(g, x, y, -Math.PI / 2, 61 + i, 0),
  );
  siteLot(s, 4.28, 3.96, 2.1, 0.46, 9, '#4a4a42', (x, y, i) =>
    i < 5
      ? artTruck(g, x, y, Math.PI / 2, i === 4 ? 'box' : i % 2 ? 'bench' : 'canvas', 71 + i)
      : artHmv(g, x, y, Math.PI / 2, 71 + i, i % 3 === 0 ? 'open' : i % 3 === 1 ? 'hardtop' : 'turret'),
  );
  siteHall(s, 4.28, 4.62, 1, 0.56, '#6b7568');
  siteHall(s, 5.4, 4.62, 0.98, 0.56, '#6b7568');
  siteHelipad(s, 4.66, 5.56, 0.27);
  siteBlock(s, 5.4, 5.38, 0.98, 0.42, '#8f8a7c', 109);
  s.R(6.6, 3.3, 1.36, 2.55, '#6b5a3f');
  milObstacles(s, 6.68, 3.42, 7, 0.22);
  // 突擊訓練塔與繩索
  s.B(6.72, 5.16, 0.36, 0.36, '#8a6a3c');
  s.L([[7.08, 5.34], [7.86, 5.34]], '#c9b98f', 0.02); // prettier-ignore
  for (let i = 0; i < 3; i++) artMan(g, 7.3 + i * 0.2, 5.62, Math.PI, 'infantry', { gun: 'rifle' });
}
function armyArt(s, W, H, m, g) {
  const p = sitePlan(s),
    { x, y } = ARMY_ROAD;
  s.R(0, 0, W + 0.1, H + 0.1, '#35452f');
  milRoad(p, 0.05, y - 0.1, W - 0.05, 0.2);
  milRoad(p, x - 0.09, 0.1, 0.18, H - 0.2);
  armyParade(p, g);
  armyDorms(p);
  armySchool(p, g);
  armyField(p, g);
  p.plant(0.1, 0.1, W - 0.2, H - 0.2, 0.3, 0.08);
  siteFence(s, W, H, '');
  // 正門在左邊；右邊留一個通往山腳的小門
  s.R(-0.02, y - 0.1, 0.1, 0.2, MIL_ROAD);
  s.R(W - 0.07, y - 0.1, 0.1, 0.2, MIL_ROAD);
  siteGate(s, g, 0.15, y, Math.PI);
  for (const q of [-0.2, 0.2]) artMan(g, 0.26, y + q, Math.PI, 'infantry', { gun: 'rifle' });
}

// ===== 鳳岡山 =====
/** 折線磨圓（切角兩次）@param {number[][]} L @param {boolean} [loop] @returns {number[][]} */
const hillSmooth = (L, loop) => {
  for (let k = 0; k < 2; k++) {
    /** @type {number[][]} */
    const o = loop ? [] : [L[0]];
    for (let i = 0; i < L.length - (loop ? 0 : 1); i++) {
      const a = L[i],
        b = L[(i + 1) % L.length];
      for (const t of [0.25, 0.75]) o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    if (!loop) o.push(L[L.length - 1]);
    L = o;
  }
  return L;
};
/** 等高線：山腳輪廓各點往最近的稜線收；越高的一圈越貼近稜線，支稜與凹谷會跟著留下來 */
const HILL_RINGS = (() => {
  const foot = hillSmooth(FG_FOOT, true),
    ridge = hillSmooth(FG_RIDGE);
  return [0, 0.2, 0.4, 0.58, 0.74, 0.88].map((t) =>
    foot.map(([x, y]) => {
      const r = ridge.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - y) < Math.hypot(a[0] - x, a[1] - y) ? b : a));
      return [x + (r[0] - x) * t, y + (r[1] - y) * t];
    }),
  );
})();
/** 步道：從官校側門之字形上到稜線，沿稜線往北到主峰、往南到南峰 */
const HILL_TRAILS = [
  [[0, 8], [0.5, 8.05], [0.8, 7.3], [1.2, 7.9], [1.45, 7.1], [2.0, 6.9]],
  FG_RIDGE.slice(1),
].map((L) => hillSmooth(L)); // prettier-ignore
/** 官校旁的鳳岡山：樹林底色由地形層畫好，這裡疊上坡面明暗、等高線、西側石灰岩壁、步道與山頂涼亭；遠景只留明暗 @param {number} c */
function hillPass(c) {
  const g = ctx,
    near = c >= MAP_LOD_MID,
    ring = (/** @type {number[][]} */ L) => {
      g.beginPath();
      for (const [x, y] of L) g.lineTo(x, y);
      g.closePath();
    };
  g.save();
  g.translate((OX + HOLD.fghill[0]) * c, (OY + HOLD.fghill[1]) * c);
  g.scale(c, c);
  // 一層一層往上變亮，每層的東南側壓一道影子
  HILL_RINGS.forEach((L, i) => {
    if (i) {
      g.save();
      g.translate(0.07, 0.09);
      ring(L);
      g.fillStyle = 'rgba(0,0,0,.2)';
      g.fill();
      g.restore();
    }
    ring(L);
    g.fillStyle = 'rgba(112,150,84,.14)';
    g.fill();
    if (!near) return;
    g.strokeStyle = 'rgba(206,216,160,.15)';
    g.lineWidth = 0.02;
    g.stroke();
  });
  if (near) {
    const s = sightPen(g);
    // 稜線西側露出的石灰岩壁
    for (const [x, y, h] of [
      [1.72, 3.1, 0.7],
      [1.62, 4.7, 0.5],
      [1.5, 5.9, 0.55],
      [2.0, 8.5, 0.6],
    ])
      for (let i = 0; i < 4; i++) {
        const q = hsh(i + h * 40, 51);
        s.O(x + (q - 0.5) * 0.12 + 0.03, y + (h * i) / 4 + 0.03, 0.08 + q * 0.04, 0.12, 'rgba(0,0,0,.3)');
        s.O(x + (q - 0.5) * 0.12, y + (h * i) / 4, 0.07 + q * 0.04, 0.11, q > 0.5 ? '#a9a48f' : '#8f8b78');
      }
    for (const L of HILL_TRAILS) {
      s.L(L, 'rgba(0,0,0,.35)', 0.1);
      s.L(L, '#8d7a56', 0.065);
    }
    // 北邊主峰有涼亭，南峰是一小塊展望台
    const [px, py] = FG_RIDGE[1],
      [qx, qy] = FG_RIDGE[FG_RIDGE.length - 1];
    s.O(px, py, 0.32, 0.28, '#7d7455');
    s.B(px - 0.12, py - 0.12, 0.24, 0.24, '#9a4a38');
    s.L([[px - 0.12, py - 0.12], [px + 0.12, py + 0.12]], 'rgba(255,255,255,.3)', 0.012); // prettier-ignore
    s.L([[px + 0.12, py - 0.12], [px - 0.12, py + 0.12]], 'rgba(255,255,255,.3)', 0.012); // prettier-ignore
    s.O(qx, qy, 0.22, 0.19, '#7d7455');
    s.R(qx - 0.09, qy - 0.06, 0.18, 0.12, '#a08a63');
  }
  g.restore();
}
