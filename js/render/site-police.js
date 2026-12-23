// 警察單位俯視圖：港都市政府警察局局本部、楠林的警察局訓練中心；警車、機車、員警都用戰術畫面的現成素材
'use strict';

/** 局本部：裙樓加塔樓、頂樓停機坪、前庭車位（巡邏車、國道警車、霹靂小組車）、機車棚 */
function polHqArt(s, W, H, m, g) {
  s.R(0, 0, W + 0.1, H + 0.1, '#3f4144');
  s.R(0.05, 0.05, W - 0.1, H - 0.1, '#4c4d4c');
  // 裙樓與塔樓
  siteBlock(s, 0.1, 0.1, 1.3, 0.98, '#6b7685', 101);
  s.B(0.44, 0.2, 0.6, 0.78, '#33507f');
  s.R(0.47, 0.23, 0.54, 0.72, '#3b5a8c');
  for (let i = 0; i < 6; i++) s.R(1.12, 0.2 + i * 0.12, 0.2, 0.07, 'rgba(150,200,235,.45)'); // 採光罩
  s.R(0.14, 0.7, 0.24, 0.32, '#4a5563');
  for (let i = 0; i < 3; i++) s.R(0.16, 0.73 + i * 0.09, 0.2, 0.06, '#1e3a5f'); // 太陽能板
  // 警徽
  const cx = 0.74,
    cy = 0.6;
  g.fillStyle = '#e8c65a';
  g.beginPath();
  g.moveTo(cx, cy - 0.24);
  g.quadraticCurveTo(cx + 0.11, cy - 0.16, cx + 0.21, cy - 0.17);
  g.quadraticCurveTo(cx + 0.22, cy + 0.12, cx, cy + 0.25);
  g.quadraticCurveTo(cx - 0.22, cy + 0.12, cx - 0.21, cy - 0.17);
  g.quadraticCurveTo(cx - 0.11, cy - 0.16, cx, cy - 0.24);
  g.fill();
  s.O(cx, cy, 0.135, 0.135, '#1e3a6e');
  siteText(g, cx, cy + 0.006, 0, '警', 0.17);
  // 通訊鐵塔
  s.L(
    [
      [1.22, 0.93],
      [1.34, 1.05],
    ],
    '#d6dbe2',
    0.016,
  );
  s.L(
    [
      [1.34, 0.93],
      [1.22, 1.05],
    ],
    '#d6dbe2',
    0.016,
  );
  s.O(1.28, 0.99, 0.02, 0.02, '#ef4444');
  // 大門雨庇、台階、旗桿
  s.B(0.52, 1.06, 0.44, 0.12, '#cbd5e1');
  s.R(0.52, 1.06, 0.44, 0.03, '#1d4ed8');
  for (let q = 0; q < 3; q++) s.R(0.56, 1.22 + q * 0.04, 0.36, 0.016, 'rgba(226,232,240,.45)');
  for (let q = -1; q < 2; q++) {
    s.R(0.74 + q * 0.14, 1.38, 0.012, 0.13, '#e5e7eb');
    s.R(0.752 + q * 0.14, 1.38, 0.08, 0.05, ['#1d4ed8', '#c8332c', '#5eead4'][q + 1]);
  }
  // 右側車道：霹靂小組車、維安裝甲車與國道警車
  s.R(1.5, 0.1, 0.42, H - 0.2, '#37393c');
  for (let i = 0; i < 6; i++) s.R(1.5, 0.1 + i * 0.2, 0.42, 0.008, 'rgba(235,232,215,.4)');
  artPol(g, 1.72, 0.2, Math.PI, 'swat', 2, 'police');
  artPol(g, 1.72, 0.4, Math.PI, 'swat', 3, 'cib');
  artPol(g, 1.72, 0.6, Math.PI, 'npasog', 4);
  artPol(g, 1.72, 0.8, Math.PI, 'patrol', 5, 'hwp');
  artPol(g, 1.72, 1.0, Math.PI, 'patrol', 6, 'suv');
  // 前庭：巡邏車位、機車棚、洽公民車
  siteLot(s, 0.12, 1.6, 0.72, 0.3, 5, '#37393c', (x, y, i) =>
    artPol(g, x, y, -Math.PI / 2, 'patrol', 10 + i, i % 2 ? 'suv' : 'sedan'),
  );
  siteLot(s, 0.98, 1.6, 0.44, 0.3, 3, '#37393c', (x, y, i) =>
    artCiv(g, x, y, -Math.PI / 2, i ? 'sedan' : 'suv', 20 + i),
  );
  s.R(0.1, 1.2, 0.34, 0.15, '#50545a');
  for (let i = 0; i < 7; i++) artMoto(g, 0.13 + i * 0.046, 1.275, -Math.PI / 2, i);
  s.R(1.04, 1.2, 0.36, 0.3, '#3d5a34');
  for (const [x, y] of [
    [1.12, 1.28],
    [1.27, 1.27],
    [1.35, 1.4],
    [1.18, 1.42],
  ])
    s.T(x, y, 0.05);
  siteFence(s, W, H, '');
  s.R(1.52, H - 0.06, 0.38, 0.07, '#4c4d4c');
  siteGate(s, g, 1.68, H - 0.13, Math.PI / 2);
  artMan(g, 0.5, 1.3, Math.PI / 2, 'patrol', {});
  artMan(g, 0.98, 1.3, Math.PI / 2, 'patrol', {});
  artMan(g, 1.56, 1.76, Math.PI / 2, 'patrol', {});
  artMan(g, 1.6, 1.24, Math.PI, 'swat', { gun: 'rifle' });
  artMan(g, 1.6, 1.34, Math.PI, 'swat', { gun: 'rifle' });
}

/** 警訓中心一格一格畫：18 主大樓與室內靶場、19 戰術模擬屋與駕訓場 */
function polTrainCell(cp, px, py, c) {
  const g = ctx;
  g.save();
  g.translate(px, py);
  g.beginPath();
  g.rect(0, 0, c + 0.6, c + 0.6);
  g.clip();
  g.scale(c, c);
  const s = sightPen(g);
  s.R(0, 0, 1.01, 1.01, '#3a3f45');
  if (cp === 18) {
    siteBlock(s, 0.05, 0.05, 0.9, 0.4, '#2f4d7c', 111);
    s.R(0.05, 0.05, 0.9, 0.05, '#5b7fb5');
    siteText(g, 0.5, 0.27, 0, '警', 0.2);
    // 靶場：防彈擋土牆、靶道與靶紙，射手趴在線後
    s.R(0.05, 0.52, 0.56, 0.43, '#6b6558');
    s.R(0.05, 0.52, 0.56, 0.06, '#8a6f45');
    for (let i = 0; i < 6; i++) {
      const x = 0.1 + i * 0.09;
      s.R(x - 0.045, 0.58, 0.005, 0.3, 'rgba(255,255,255,.35)');
      s.R(x - 0.014, 0.6, 0.028, 0.02, '#f1efe6');
      s.O(x, 0.61, 0.007, 0.007, '#c8332c');
      if (i % 5 !== 3) artMan(g, x, 0.85, -Math.PI / 2, i < 3 ? 'patrol' : 'swat', { gun: 'pistol' });
    }
    s.R(0.05, 0.79, 0.56, 0.01, '#d6b23a');
    siteLot(s, 0.66, 0.52, 0.3, 0.42, 2, '#2f3236', (x, y, i) =>
      artPol(g, x, y, -Math.PI / 2, i ? 'swat' : 'patrol', 31 + i, i ? 'police' : 'suv'),
    );
  } else {
    // 戰術模擬屋：沒有屋頂，看得到隔間
    s.R(0.06, 0.08, 0.5, 0.6, '#8d8777');
    s.R(0.05, 0.05, 0.5, 0.62, '#b3ac99');
    const wall = '#4d4a42';
    for (const [x, y, w, h] of [
      [0.05, 0.05, 0.5, 0.025],
      [0.05, 0.645, 0.2, 0.025],
      [0.33, 0.645, 0.22, 0.025],
      [0.05, 0.05, 0.022, 0.62],
      [0.53, 0.05, 0.022, 0.62],
      [0.05, 0.27, 0.16, 0.02],
      [0.29, 0.27, 0.26, 0.02],
      [0.29, 0.27, 0.02, 0.16],
      [0.29, 0.52, 0.02, 0.13],
      [0.05, 0.46, 0.1, 0.02],
      [0.22, 0.46, 0.08, 0.02],
    ])
      s.R(x, y, w, h, wall);
    s.R(0.1, 0.1, 0.09, 0.05, '#7a5a3a');
    s.R(0.42, 0.1, 0.07, 0.1, '#5a6a7a');
    s.R(0.42, 0.54, 0.08, 0.06, '#7a5a3a');
    for (const [x, y] of [
      [0.44, 0.33],
      [0.12, 0.38],
    ]) {
      s.R(x, y, 0.02, 0.05, '#f1efe6');
      s.R(x + 0.005, y + 0.01, 0.01, 0.02, '#c8332c');
    }
    // 駕訓道與三角錐
    s.R(0.6, 0.05, 0.36, 0.9, '#2f3236');
    for (let i = 0; i < 6; i++) s.O(0.78 + (i % 2 ? 0.05 : -0.05), 0.14 + i * 0.14, 0.014, 0.014, '#f07a2c');
    siteLot(s, 0.05, 0.73, 0.5, 0.24, 4, '#2f3236', (x, y, i) =>
      artPol(g, x, y, -Math.PI / 2, 'patrol', 41 + i, i % 2 ? 'suv' : 'sedan'),
    );
  }
  g.restore();
}
/** 警訓中心的動態：四人編組在模擬屋逐間搜索、學員練甩尾繞錐 */
function polTrainLive(c, T) {
  if (c < SC_MAP) return;
  const q = POL_TC && POL_TC.cells.find((p) => CROP[K(p[0], p[1])] === 19);
  if (!q) return;
  const ox = q[0] * c,
    oy = q[1] * c,
    P = [
      [0.29, 0.8],
      [0.29, 0.6],
      [0.18, 0.5],
      [0.18, 0.4],
      [0.24, 0.3],
      [0.24, 0.16],
      [0.4, 0.16],
      [0.24, 0.18],
      [0.24, 0.36],
      [0.18, 0.5],
      [0.29, 0.62],
      [0.29, 0.8],
    ];
  for (let i = 0; i < 4; i++) {
    const w = sitePath(P, T * 0.09 - i * 0.06, false);
    sitePutMan(ox + w[0] * c, oy + w[1] * c, w[2], c, 'swat', {
      step: Math.sin(T * 7 + i),
      gun: i ? 'rifle' : 'shield',
    });
  }
  const t = (T * 0.16) % 1,
    y = 0.92 - t * 0.86;
  ctx.save();
  ctx.translate(ox + (0.78 + 0.1 * Math.sin(y * 22.4)) * c, oy + y * c);
  ctx.rotate(-Math.PI / 2 + 0.5 * Math.cos(y * 22.4));
  tacRtfCar(ctx, 'patrol', c * 0.2, c * 0.09, Math.floor(T * 3), 0, 1, T, 'sedan');
  ctx.restore();
}
