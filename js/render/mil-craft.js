// 軍用飛機、直升機與艦艇俯視圖；機頭、艦艏一律朝 +x，原點在中心，尺寸為繪製像素
'use strict';
/** 依中心線對稱的外形：給上半邊的點，自動補下半邊 @param {Array<[number, number]>} up */
function craftHull(g, up, k, col, edge) {
  g.beginPath();
  up.forEach((q, i) => (i ? g.lineTo(q[0] * k, -q[1] * k) : g.moveTo(q[0] * k, -q[1] * k)));
  for (let i = up.length - 1; i >= 0; i--) g.lineTo(up[i][0] * k, up[i][1] * k);
  g.closePath();
  g.fillStyle = col;
  g.fill();
  if (edge) {
    g.strokeStyle = edge;
    g.lineWidth = 0.6;
    g.stroke();
  }
}
/** 飛機影子：外形往右下偏移 */
function craftShadow(g, up, k, off) {
  const m = g.getTransform && g.getTransform(),
    a = m ? Math.atan2(m.b, m.a) : 0;
  g.save();
  g.translate(off * Math.cos(-a + 0.8), off * Math.sin(-a + 0.8));
  craftHull(g, up, k, 'rgba(0,0,0,.32)', '');
  g.restore();
}

const MIL_JET = /** @type {Array<[number, number]>} */ ([
  [0.5, 0],
  [0.4, 0.025],
  [0.2, 0.05],
  [0.1, 0.09],
  [-0.12, 0.3],
  [-0.2, 0.3],
  [-0.18, 0.07],
  [-0.3, 0.06],
  [-0.4, 0.17],
  [-0.46, 0.17],
  [-0.44, 0.04],
  [-0.5, 0.035],
]);
/** 戰機：機翼、水平尾翼、座艙罩、翼尖飛彈與國徽；col 為機身色（教練機、展示機各有塗裝） */
function milJet(g, len, col) {
  craftShadow(g, MIL_JET, len, len * 0.045);
  craftHull(g, MIL_JET, len, col || '#98a2ab', 'rgba(30,38,46,.6)');
  g.fillStyle = col ? 'rgba(20,50,100,.45)' : '#7e8993';
  g.fillRect(-len * 0.46, -len * 0.03, len * 0.5, len * 0.06);
  g.fillStyle = '#4b5560';
  g.fillRect(-len * 0.44, -len * 0.007, len * 0.24, len * 0.014); // 垂直尾翼
  g.fillStyle = '#23303c';
  g.beginPath();
  g.ellipse(len * 0.24, 0, len * 0.085, len * 0.027, 0, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(190,225,250,.5)';
  g.fillRect(len * 0.22, -len * 0.012, len * 0.07, len * 0.008);
  g.fillStyle = '#e8eaec';
  for (const s of [-1, 1]) {
    g.fillRect(-len * 0.22, s * len * 0.305 - len * 0.008, len * 0.17, len * 0.016);
    g.fillStyle = '#1d4ed8';
    g.beginPath();
    g.arc(-len * 0.1, s * len * 0.18, len * 0.024, 0, TAU);
    g.fill();
    g.fillStyle = '#e8eaec';
  }
  g.fillStyle = '#2b2f33';
  g.fillRect(-len * 0.51, -len * 0.03, len * 0.03, len * 0.06); // 噴嘴
}

const MIL_CARGO = /** @type {Array<[number, number]>} */ ([
  [0.5, 0],
  [0.46, 0.045],
  [0.38, 0.066],
  [0.16, 0.07],
  [0.14, 0.65],
  [0.03, 0.64],
  [0, 0.07],
  [-0.2, 0.06],
  [-0.36, 0.035],
  [-0.38, 0.22],
  [-0.47, 0.21],
  [-0.5, 0.012],
]);
/** 四發螺旋槳運輸機 */
function milCargo(g, len) {
  craftShadow(g, MIL_CARGO, len, len * 0.05);
  craftHull(g, MIL_CARGO, len, '#6f7a62', 'rgba(25,30,20,.6)');
  g.fillStyle = '#7f8a70';
  g.fillRect(-len * 0.34, -len * 0.02, len * 0.78, len * 0.04);
  g.fillStyle = '#23303c';
  g.fillRect(len * 0.42, -len * 0.036, len * 0.03, len * 0.072);
  for (const y of [-0.44, -0.22, 0.22, 0.44]) {
    g.fillStyle = '#59634d';
    g.fillRect(len * 0.02, y * len - len * 0.026, len * 0.2, len * 0.052);
    g.fillStyle = 'rgba(20,22,18,.75)';
    g.fillRect(len * 0.215, y * len - len * 0.09, len * 0.012, len * 0.18);
  }
}

/** 軍用直升機：四片旋翼；spin 為旋翼角度 */
function milHeli(g, len, spin, col) {
  const hull = /** @type {Array<[number, number]>} */ ([
    [0.36, 0],
    [0.33, 0.05],
    [0.2, 0.085],
    [-0.04, 0.08],
    [-0.12, 0.03],
    [-0.5, 0.012],
  ]);
  craftShadow(g, hull, len, len * 0.05);
  craftHull(g, hull, len, col || '#4d5a3a', 'rgba(15,20,10,.7)');
  g.fillStyle = '#1d2a34';
  g.fillRect(len * 0.25, -len * 0.05, len * 0.06, len * 0.1);
  g.fillStyle = '#38432a';
  g.fillRect(-len * 0.06, -len * 0.045, len * 0.18, len * 0.09);
  g.fillRect(-len * 0.49, -len * 0.09, len * 0.035, len * 0.18);
  g.strokeStyle = 'rgba(18,20,16,.8)';
  g.lineWidth = len * 0.02;
  for (let i = 0; i < 4; i++) {
    const a = spin + (i * TAU) / 4;
    g.beginPath();
    g.moveTo(len * 0.04, 0);
    g.lineTo(len * 0.04 + Math.cos(a) * len * 0.42, Math.sin(a) * len * 0.42);
    g.stroke();
  }
  g.fillStyle = '#20251a';
  g.beginPath();
  g.arc(len * 0.04, 0, len * 0.028, 0, TAU);
  g.fill();
}

/** 軍艦 @param {'frigate'|'missile'|'land'} kind 巡防艦、飛彈快艇、登陸艦（甲板可載車） */
function milShip(g, len, kind) {
  const w = kind === 'land' ? 0.105 : kind === 'missile' ? 0.12 : 0.078,
    hull = /** @type {Array<[number, number]>} */ ([
      [0.5, 0],
      [0.4, w * 0.55],
      [0.24, w * 0.95],
      [-0.1, w],
      [-0.46, w * 0.9],
      [-0.5, w * 0.8],
    ]);
  craftShadow(g, hull, len, len * 0.022);
  craftHull(g, hull, len, '#7f8b96', 'rgba(20,28,36,.7)');
  craftHull(
    g,
    hull.map((q) => [q[0] * 0.96, q[1] * 0.82]),
    len,
    kind === 'land' ? '#555b58' : '#8f9ba6',
    '',
  );
  const R = (x, y, a, b, col) => {
      g.fillStyle = col;
      g.fillRect(x * len, y * len, a * len, b * len);
    },
    O = (x, y, r, col) => {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x * len, y * len, r * len, 0, TAU);
      g.fill();
    };
  // 艦砲
  const gun = (x, r) => {
    O(x, 0, r, '#66727d');
    R(x, -r * 0.18, r * 2.6, r * 0.36, '#3d4650');
  };
  if (kind === 'land') {
    R(-0.46, -w * 0.72, 0.2, w * 1.44, '#a3adb6');
    R(-0.42, -w * 0.5, 0.1, w, '#66727d');
    O(-0.29, 0, 0.018, '#3d4650');
    for (let i = 0; i < 4; i++)
      for (const y of [-1, 1]) R(-0.2 + i * 0.12, y * w * 0.42 - 0.018, 0.085, 0.036, i % 2 ? '#4b5a2e' : '#59653a');
    R(0.32, -w * 0.4, 0.1, w * 0.8, '#3f4643');
    return;
  }
  gun(kind === 'missile' ? 0.26 : 0.31, 0.022);
  if (kind === 'missile') {
    R(0, -w * 0.6, 0.16, w * 1.2, '#b1bac2');
    R(0.11, -w * 0.45, 0.03, w * 0.9, '#22303c');
    for (const y of [-1, 1])
      for (let i = 0; i < 2; i++) R(-0.3 + i * 0.13, y * w * 0.45 - 0.017, 0.11, 0.034, '#5d6872');
    O(-0.42, 0, 0.02, '#4a545e');
    return;
  }
  // 巡防艦：艦橋、桅杆、煙囪、機庫與飛行甲板
  R(0.02, -w * 0.74, 0.18, w * 1.48, '#aab4bd');
  R(0.16, -w * 0.6, 0.026, w * 1.2, '#22303c');
  O(0.07, 0, 0.018, '#dfe4e8');
  R(0.056, -w * 0.9, 0.012, w * 1.8, '#56616c');
  R(-0.13, -w * 0.62, 0.13, w * 1.24, '#9aa5af');
  O(-0.08, 0, 0.026, '#3a434c');
  O(-0.08, 0, 0.014, '#191d21');
  for (const y of [-1, 1]) R(-0.02, y * w * 0.72 - 0.008, 0.07, 0.016, '#d8743a'); // 救生艇
  R(-0.28, -w * 0.68, 0.13, w * 1.36, '#a3adb6');
  R(-0.47, -w * 0.72, 0.18, w * 1.44, '#4f5a58');
  g.strokeStyle = 'rgba(240,240,232,.8)';
  g.lineWidth = len * 0.006;
  g.beginPath();
  g.arc(-0.38 * len, 0, w * 0.52 * len, 0, TAU);
  g.stroke();
}
