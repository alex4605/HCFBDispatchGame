// 軍事基地與兵工廠：先照原本的小尺寸佔位，其他地標都放好之後再原地放大
// （直接改 LMK_DEF 的尺寸會把後面的地標擠到別處，舊存檔的地圖就對不上）
// 海軍基地可以把臨海的水面一起圈進來當港池；水面格維持水域，不改成建地
'use strict';

/** r：最遠可以離原位置幾格；sz：由大到小試的尺寸；sea：至少要有幾格港池 */
const BASE_GROW = {
  navy: {
    r: 13,
    sz: [
      [5, 4],
      [4, 4],
      [5, 3],
      [4, 3],
    ],
    sea: 2,
  },
  afb: {
    r: 10,
    sz: [
      [8, 3],
      [7, 3],
      [6, 3],
    ],
    sea: 0,
  },
  army: { r: 9, sz: [[4, 3]], sea: 0 },
  arms: { r: 9, sz: [[3, 3]], sea: 0 },
};

/** 基地能不能蓋在這格：回傳 1 陸地、2 港池、0 不行 @param {Set<number>} own 自己原本佔的格 */
function baseCell(x, y, own, sea) {
  if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return 0;
  const k = K(x, y);
  if (own.has(k)) return 1;
  if (RD[k] || HWL[k] || HG[k] || inFacility(x, y)) return 0;
  if (sea && TR[k] === 1) return 2;
  return TR[k] === 0 || TR[k] === 5 || TR[k] === 6 || (sea && TR[k] === 3) ? 1 : 0;
}

/** 在原位置附近找放得下的最近一塊地；找不到回傳 null */
function baseFind(m, G, own) {
  const cx = m.x0 + m.w / 2,
    cy = m.y0 + m.h / 2;
  for (const [a, b] of G.sz) {
    let best = null,
      bd = G.r;
    for (const [w, h] of [
      [a, b],
      [b, a],
    ])
      for (let x0 = Math.floor(cx - G.r - w); x0 <= cx + G.r; x0++)
        for (let y0 = Math.floor(cy - G.r - h); y0 <= cy + G.r; y0++) {
          const d = Math.hypot(x0 + w / 2 - cx, y0 + h / 2 - cy);
          if (d >= bd) continue;
          const wet = [];
          let ok = true;
          for (let i = 0; i < w && ok; i++)
            for (let j = 0; j < h && ok; j++) {
              const c = baseCell(x0 + i, y0 + j, own, G.sea > 0);
              if (!c) ok = false;
              else if (c === 2) wet.push(K(x0 + i, y0 + j));
            }
          // 港池要夠停船，陸地至少佔四成，而且要有一般道路可以進出
          if (!ok || wet.length < G.sea || wet.length > w * h * 0.6) continue;
          let rd = false;
          for (let i = 0; i < w; i++) rd = rd || baseRoad(x0 + i, y0 - 1) || baseRoad(x0 + i, y0 + h);
          for (let j = 0; j < h; j++) rd = rd || baseRoad(x0 - 1, y0 + j) || baseRoad(x0 + w, y0 + j);
          if (!rd) continue;
          bd = d;
          best = { x0, y0, w, h, wet: new Set(wet) };
        }
    if (best) return best;
  }
  return null;
}
const baseRoad = (x, y) => {
  const r = cls(x, y);
  return r === 1 || r === 2 || r === 3;
};

/** 放完所有地標後呼叫：基地放大到營區應有的規模，找不到地就維持原尺寸 @param {Map<number, number>} was 佔位前的地形 */
function baseGrow(was) {
  for (const m of LMK) {
    const G = BASE_GROW[m.base];
    if (!G) continue;
    const own = new Set(m.cells.map((c) => K(c[0], c[1])));
    const B = baseFind(m, G, own);
    if (!B) continue;
    for (const k of own) {
      LMKC.delete(k);
      TR[k] = was.get(k) || 0; // 沒用到的原佔地還給農地
    }
    Object.assign(m, B, { cells: [], p: [B.x0 + (B.w - 1) / 2, B.y0 + (B.h - 1) / 2] });
    for (let i = 0; i < B.w; i++)
      for (let j = 0; j < B.h; j++) {
        const k = K(B.x0 + i, B.y0 + j);
        m.cells.push([B.x0 + i, B.y0 + j]);
        LMKC.set(k, { m, i, j });
        if (!B.wet.has(k)) TR[k] = 0;
      }
  }
}

/** 放大後的基地俯視圖：整座營區畫在園區座標（一格＝1），每格只露出自己的範圍；直向的基地把座標轉置 */
function baseDraw(m, i, j, px, py, c) {
  const g = ctx,
    up = m.h > m.w,
    W = up ? m.h : m.w,
    H = up ? m.w : m.h;
  g.save();
  g.beginPath();
  g.rect(px, py, c + 0.6, c + 0.6);
  g.clip();
  g.translate(px - i * c, py - j * c);
  if (up) g.transform(0, c, c, 0, 0, 0);
  else g.scale(c, c);
  const R = (x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  R(0, 0, W + 0.1, H + 0.1, m.base === 'arms' ? '#3e362a' : '#34402f');
  if (m.base === 'navy') baseNavy(g, R, W, H, m, up);
  else if (m.base === 'afb') baseAir(g, R, W, H);
  else if (m.base === 'army') baseArmy(g, R, W, H);
  else baseArms(g, R, W, H);
  // 營區圍牆與哨塔（港池那一側不圍）
  g.strokeStyle = '#c8c4b8';
  g.lineWidth = 0.03;
  g.setLineDash([0.06, 0.05]);
  g.strokeRect(0.03, 0.03, W - 0.06, H - 0.06);
  g.setLineDash([]);
  g.restore();
}

/** 營舍：一排斜屋頂 */
function baseBarracks(R, x, y, w, h, n) {
  for (let q = 0; q < n; q++) {
    const yy = y + q * h * 1.7;
    R(x + 0.03, yy + 0.03, w, h, 'rgba(0,0,0,.3)');
    R(x, yy, w, h, '#5f6a54');
    R(x, yy + h * 0.46, w, h * 0.08, '#7c8770');
  }
}

/** 戰機俯視，機頭朝 y 負向 */
function baseJet(g, x, y, s) {
  g.fillStyle = '#a8b0b8';
  g.beginPath();
  g.moveTo(x, y - s);
  g.lineTo(x + s * 0.16, y - s * 0.3);
  g.lineTo(x + s * 0.72, y + s * 0.36);
  g.lineTo(x + s * 0.2, y + s * 0.36);
  g.lineTo(x + s * 0.36, y + s * 0.78);
  g.lineTo(x - s * 0.36, y + s * 0.78);
  g.lineTo(x - s * 0.2, y + s * 0.36);
  g.lineTo(x - s * 0.72, y + s * 0.36);
  g.lineTo(x - s * 0.16, y - s * 0.3);
  g.fill();
  g.fillStyle = '#2c3a48';
  g.fillRect(x - s * 0.06, y - s * 0.62, s * 0.12, s * 0.26);
}

/** 空軍基地：上排跑道、中間滑行道與停機坪、下排機堡與塔台 */
function baseAir(g, R, W, H) {
  R(0, 0.1, W, 0.72, '#2f3236');
  R(0.1, 0.18, W - 0.2, 0.56, '#3e4246');
  for (let x = 0.75; x < W - 0.9; x += 0.42) R(x, 0.445, 0.24, 0.025, 'rgba(240,240,232,.75)');
  for (let q = 0; q < 5; q++) {
    R(0.18, 0.23 + q * 0.1, 0.32, 0.045, 'rgba(240,240,232,.75)');
    R(W - 0.5, 0.23 + q * 0.1, 0.32, 0.045, 'rgba(240,240,232,.75)');
  }
  // 滑行道與聯絡道
  R(0.1, 1.02, W - 0.2, 0.22, '#3a3d40');
  R(0.1, 1.125, W - 0.2, 0.015, '#d8b84a');
  for (const x of [0.5, W / 2 - 0.1, W - 0.7]) R(x, 0.7, 0.2, 0.4, '#3a3d40');
  // 停機坪與戰機
  R(0.5, 1.34, W - 1.8, 0.66, '#4a4d50');
  for (let x = 0.85; x < W - 1.5; x += 0.62) baseJet(g, x, 1.7, 0.22);
  // 機堡（拱頂）
  for (let x = 0.3; x < W - 2; x += 0.78) {
    R(x + 0.04, H - 0.78, 0.6, 0.56, 'rgba(0,0,0,.3)');
    R(x, H - 0.82, 0.6, 0.56, '#66705c');
    R(x + 0.27, H - 0.82, 0.06, 0.56, '#87917a');
    R(x + 0.08, H - 0.82, 0.44, 0.05, '#23272a');
  }
  // 塔台、油料槽、基地消防隊（自己的車庫）
  R(W - 1.1, 1.42, 0.3, 0.3, '#cbd5e1');
  R(W - 1.05, 1.47, 0.2, 0.2, '#38505f');
  for (let q = 0; q < 3; q++) {
    g.fillStyle = '#d6d3c7';
    g.beginPath();
    g.arc(W - 0.34, 1.45 + q * 0.3, 0.12, 0, TAU);
    g.fill();
  }
  R(W - 1.45, H - 0.72, 0.9, 0.44, '#6b5048');
  for (let q = 0; q < 3; q++) R(W - 1.38 + q * 0.28, H - 0.36, 0.2, 0.08, '#c8332c');
}

/** 陸軍官校：司令臺前的大操場、跑道、教學大樓與營舍 */
function baseArmy(g, R, W, H) {
  R(0.25, 0.25, W * 0.52, H * 0.5, '#4a5f3a');
  g.strokeStyle = '#a85a42';
  g.lineWidth = 0.1;
  g.beginPath();
  g.ellipse(0.25 + W * 0.26, 0.25 + H * 0.25, W * 0.22, H * 0.19, 0, 0, TAU);
  g.stroke();
  // 集合場上排好的方隊
  for (let a = 0; a < 3; a++)
    for (let b = 0; b < 5; b++) R(0.25 + W * 0.15 + b * 0.13, 0.25 + H * 0.18 + a * 0.13, 0.07, 0.07, '#7c8a5c');
  R(0.4, H - 1.02, W * 0.45, 0.26, '#8a6a58');
  R(0.4, H - 1.02, W * 0.45, 0.05, '#b08a74');
  R(0.4 + W * 0.2, H - 1.12, 0.2, 0.42, '#a67f69');
  baseBarracks(R, W - 1.5, 0.3, 1.1, 0.24, 4);
  // 車場：中型戰術輪車
  R(0.4, H - 0.6, W - 1.2, 0.4, '#45443c');
  for (let x = 0.5; x < W - 1.1; x += 0.28) {
    R(x, H - 0.55, 0.16, 0.3, '#5a6440');
    R(x, H - 0.55, 0.16, 0.08, '#2c3324');
  }
  R(W - 0.62, H - 0.62, 0.36, 0.4, '#8a8f98');
}

/** 兵工廠：土堤圍起來的彈藥庫、廠房與隔離空地 */
function baseArms(g, R, W, H) {
  for (let a = 0; a < 2; a++)
    for (let b = 0; b < 3; b++) {
      const x = 0.48 + b * 0.82,
        y = 0.5 + a * 0.78;
      g.fillStyle = '#6a5c42';
      g.beginPath();
      g.ellipse(x, y, 0.34, 0.29, 0, 0, TAU);
      g.fill();
      g.fillStyle = '#4c5a38';
      g.beginPath();
      g.ellipse(x, y, 0.26, 0.21, 0, 0, TAU);
      g.fill();
      R(x - 0.09, y + 0.13, 0.18, 0.1, '#9a968a');
    }
  R(0.25, H - 0.86, W - 1.1, 0.56, '#6a6258');
  for (let x = 0.32; x < W - 1; x += 0.24) R(x, H - 0.86, 0.12, 0.56, '#7d7468');
  R(W - 0.68, H - 0.8, 0.4, 0.5, '#5b5448');
  R(W - 0.62, H - 0.42, 0.28, 0.08, '#c8332c');
}

/** 海軍基地：水面格畫港池、碼頭與艦艇，陸地是營舍、廠房與物料場 */
function baseNavy(g, R, W, H, m, up) {
  // 港池：逐格判斷，地形不規則時岸線也對得上
  const wet = (a, b) => !!m.wet && m.wet.has(K(m.x0 + (up ? b : a), m.y0 + (up ? a : b)));
  for (let a = 0; a < W; a++)
    for (let b = 0; b < H; b++) {
      if (!wet(a, b)) {
        // 陸上逐格輪流放營舍、修船廠房、物料場與吊車
        const q = (a + b * 2) % 3;
        if (q === 0) baseBarracks(R, a + 0.14, b + 0.16, 0.7, 0.16, 3);
        else if (q === 1) {
          R(a + 0.15, b + 0.2, 0.74, 0.66, 'rgba(0,0,0,.3)');
          R(a + 0.11, b + 0.16, 0.74, 0.66, '#5a6470');
          for (let z = 0; z < 4; z++) R(a + 0.11 + z * 0.19, b + 0.16, 0.09, 0.66, '#6d7986');
        } else {
          R(a + 0.1, b + 0.12, 0.8, 0.76, '#4a4a45');
          for (let z = 0; z < 6; z++)
            R(
              a + 0.17 + (z % 3) * 0.23,
              b + 0.2 + (z > 2 ? 0.2 : 0),
              0.17,
              0.12,
              ['#8a4a3a', '#3f6b7a', '#a08a4a'][z % 3],
            );
          R(a + 0.18, b + 0.68, 0.62, 0.05, '#e9a13b');
          R(a + 0.4, b + 0.62, 0.14, 0.17, '#c07f22');
        }
        continue;
      }
      R(a, b, 1.01, 1.01, '#173a50');
      R(a + 0.2, b + 0.3, 0.3, 0.025, 'rgba(125,179,232,.25)');
      R(a + 0.55, b + 0.72, 0.25, 0.025, 'rgba(125,179,232,.2)');
      // 臨陸地的一側是混凝土碼頭
      for (const [dx, dy, x, y, w, h] of [
        [1, 0, 0.84, 0, 0.17, 1.01],
        [-1, 0, 0, 0, 0.17, 1.01],
        [0, 1, 0, 0.84, 1.01, 0.17],
        [0, -1, 0, 0, 1.01, 0.17],
      ])
        if (a + dx >= 0 && a + dx < W && b + dy >= 0 && b + dy < H && !wet(a + dx, b + dy))
          R(a + x, b + y, w, h, '#8d8a80');
      baseShip(g, a + 0.5, b + 0.5, (a + b) % 2 ? 0.3 : 0.4);
    }
}

/** 停在碼頭邊的軍艦：艦身、上層結構、直升機甲板 */
function baseShip(g, x, y, s) {
  g.fillStyle = '#93a0ab';
  g.beginPath();
  g.moveTo(x, y - s);
  g.quadraticCurveTo(x + s * 0.3, y - s * 0.5, x + s * 0.27, y + s * 0.9);
  g.lineTo(x - s * 0.27, y + s * 0.9);
  g.quadraticCurveTo(x - s * 0.3, y - s * 0.5, x, y - s);
  g.fill();
  g.fillStyle = '#6d7a86';
  g.fillRect(x - s * 0.15, y - s * 0.35, s * 0.3, s * 0.62);
  g.fillStyle = '#c9d2da';
  g.fillRect(x - s * 0.09, y - s * 0.22, s * 0.18, s * 0.14);
  g.strokeStyle = '#e5e7eb';
  g.lineWidth = s * 0.05;
  g.beginPath();
  g.arc(x, y + s * 0.6, s * 0.14, 0, TAU);
  g.stroke();
}
