// @ts-check
// 歷史性案件空間沙盤：俯視都市街廓、屋頂建築、聯外幹道、空勤直升機與幾何輔助繪製
'use strict';
// 純確定性雜湊（0..1，不依賴隨機數以確保零閃爍與回歸一致）
function _thHash(a, b, c) {
  let n = ((a | 0) * 374761393 + (b | 0) * 668265263 + (c | 0) * 1442695041) | 0;
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

// 真實比例尺：每公尺像素數（總覽圖依道路寬、站點俯視圖依場地實際尺寸設定；車輛、車格、建物地塊一律以公尺換算）
let TAC_HIST_PPM = 4;
const _thM = (m) => m * TAC_HIST_PPM;
// 取得街道動態車輛對應的單位（找不到時以呼號／車種建立繪圖用替身）
// ===== 空勤直升機俯視圖（以 UH-60M 為準：全長 19.8 m、機身寬 2.4 m、主旋翼半徑 8.2 m、尾旋翼直徑 3.4 m）=====
// 以公尺為單位繪製，ppm 為像素／公尺；機頭朝 +x。spin：0 停機（旋翼靜止）～1 全速（旋翼盤）
function tacHistDrawHeli(g, x, y, ang, ppm, T, spin, alt) {
  const sp = spin === undefined ? 1 : spin;
  const h = alt || 0; // 離地高度（0~1）：影子偏移與縮小
  g.save();
  // 地面影子（高度越高越偏移、越淡）
  g.save();
  g.translate(x + h * ppm * 6, y + h * ppm * 9);
  g.rotate(ang);
  g.scale(ppm, ppm);
  g.fillStyle = 'rgba(0,0,0,' + (0.32 - h * 0.18).toFixed(3) + ')';
  g.beginPath();
  g.ellipse(1.2, 0, 5.4, 1.4, 0, 0, TAU);
  g.fill();
  g.fillRect(-12.5, -0.35, 9, 0.7);
  if (sp > 0.2) {
    g.fillStyle = 'rgba(0,0,0,' + (0.1 - h * 0.05).toFixed(3) + ')';
    g.beginPath();
    g.arc(0.3, 0, 8.2, 0, TAU);
    g.fill();
  }
  g.restore();

  g.translate(x, y);
  g.rotate(ang);
  const sc = 1 + h * 0.12;
  g.scale(ppm * sc, ppm * sc);
  // 尾桁（漸細）
  g.fillStyle = '#e2e8f0';
  g.beginPath();
  g.moveTo(-3.2, -0.6);
  g.lineTo(-12.6, -0.25);
  g.lineTo(-12.6, 0.25);
  g.lineTo(-3.2, 0.6);
  g.closePath();
  g.fill();
  // 尾桁紅色警示帶
  g.fillStyle = '#dc2626';
  g.fillRect(-11.2, -0.29, 1.1, 0.58);
  // 水平安定面
  g.fillStyle = '#cbd5e1';
  g.beginPath();
  g.moveTo(-11.4, -2.2);
  g.lineTo(-12.4, -2.2);
  g.lineTo(-12.6, 2.2);
  g.lineTo(-11.6, 2.2);
  g.closePath();
  g.fill();
  // 垂直尾翼＋尾旋翼（俯視為右側一條葉盤）
  g.fillStyle = '#94a3b8';
  g.fillRect(-13.4, -0.18, 1.4, 0.36);
  g.fillStyle = sp > 0.2 ? 'rgba(226,232,240,.45)' : '#475569';
  g.fillRect(-14.4, 0.32, 3.4, sp > 0.2 ? 0.22 : 0.12);
  // 機身（圓潤機鼻、方形客艙）
  g.fillStyle = '#f8fafc';
  g.beginPath();
  g.moveTo(-3.6, -1.15);
  g.lineTo(4.4, -1.2);
  g.quadraticCurveTo(6.6, -1.05, 6.8, 0);
  g.quadraticCurveTo(6.6, 1.05, 4.4, 1.2);
  g.lineTo(-3.6, 1.15);
  g.quadraticCurveTo(-4.1, 0, -3.6, -1.15);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(15,23,42,.45)';
  g.lineWidth = 0.08;
  g.stroke();
  // 機身側邊紅／藍塗裝條
  g.fillStyle = '#dc2626';
  g.fillRect(-3.4, -1.18, 7.6, 0.32);
  g.fillRect(-3.4, 0.86, 7.6, 0.32);
  g.fillStyle = '#1d4ed8';
  g.fillRect(-3.4, -0.86, 7.4, 0.12);
  g.fillRect(-3.4, 0.74, 7.4, 0.12);
  // 駕駛艙擋風玻璃
  g.fillStyle = '#0c4a6e';
  g.beginPath();
  g.moveTo(4.6, -0.95);
  g.quadraticCurveTo(6.3, -0.8, 6.45, 0);
  g.quadraticCurveTo(6.3, 0.8, 4.6, 0.95);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(186,230,253,.55)';
  g.fillRect(5.0, -0.6, 0.5, 0.35);
  // 雙引擎艙與排氣
  g.fillStyle = '#cbd5e1';
  scRR(g, -1.8, -0.85, 3.6, 0.55, 0.25);
  g.fill();
  scRR(g, -1.8, 0.3, 3.6, 0.55, 0.25);
  g.fill();
  g.fillStyle = '#334155';
  g.fillRect(-2.2, -0.8, 0.4, 0.45);
  g.fillRect(-2.2, 0.35, 0.4, 0.45);
  // 外掛吊掛救生吊車（右前）
  g.fillStyle = '#64748b';
  g.fillRect(2.6, 1.15, 0.9, 0.35);
  // 主旋翼
  g.translate(0.3, 0);
  if (sp > 0.2) {
    g.fillStyle = 'rgba(226,232,240,' + (0.1 + sp * 0.08).toFixed(3) + ')';
    g.beginPath();
    g.arc(0, 0, 8.2, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(241,245,249,.35)';
    g.lineWidth = 0.12;
    g.stroke();
  }
  g.rotate((T || 0) * 22 * sp);
  g.strokeStyle = sp > 0.2 ? 'rgba(241,245,249,.55)' : '#334155';
  g.lineWidth = 0.53;
  g.lineCap = 'round';
  g.beginPath();
  for (let bi = 0; bi < 4; bi++) {
    const ba = (bi * Math.PI) / 2 + (sp > 0.2 ? 0 : 0.3);
    g.moveTo(Math.cos(ba) * 0.5, Math.sin(ba) * 0.5);
    g.lineTo(Math.cos(ba) * 8.2, Math.sin(ba) * 8.2);
  }
  g.stroke();
  g.fillStyle = '#1e293b';
  g.beginPath();
  g.arc(0, 0, 0.55, 0, TAU);
  g.fill();
  g.restore();
}

function _thVehUnit(actor, code) {
  const u =
    typeof S !== 'undefined' && S.units
      ? S.units.find((x) => (actor.uid !== undefined && x.id === actor.uid) || (actor.cs && x.cs === actor.cs))
      : null;
  return u || { id: actor.uid || 0, code: actor.code || code, cs: actor.cs || '' };
}

// 將畫布座標轉為 8x8 交通空間沙盤格位
function tacHistGridAt(inc, x, y) {
  const G = inc && inc.hist && inc.hist._gridGeo;
  if (!G) return null;
  if (x < G.x || y < G.y || x > G.x + G.w || y > G.y + G.h) return null;
  const maxC = (typeof TAC_HIST_COLS === 'number' ? TAC_HIST_COLS : 8) - 1;
  const maxR = (typeof TAC_HIST_ROWS === 'number' ? TAC_HIST_ROWS : 8) - 1;
  const gx = Math.max(0, Math.min(maxC, Math.floor((x - G.x) / G.cw)));
  const gy = Math.max(0, Math.min(maxR, Math.floor((y - G.y) / G.ch)));
  return { gx, gy };
}

// 計算路徑點（支援在窄馬路上依方向微偏車道）
function tacHistPathPoint(G, path, pVal) {
  if (!path || !path.length) return { x: G.x, y: G.y, ang: 0 };
  if (path.length === 1) {
    return { x: G.x + (path[0][0] + 0.5) * G.cw, y: G.y + (path[0][1] + 0.5) * G.ch, ang: 0 };
  }
  const segF = Math.min(path.length - 1.0001, Math.max(0, pVal * (path.length - 1)));
  const idx = Math.floor(segF);
  const frac = segF - idx;
  const p0 = path[idx],
    p1 = path[idx + 1];
  const x0 = G.x + (p0[0] + 0.5) * G.cw;
  const y0 = G.y + (p0[1] + 0.5) * G.ch;
  const x1 = G.x + (p1[0] + 0.5) * G.cw;
  const y1 = G.y + (p1[1] + 0.5) * G.ch;
  return {
    x: x0 + (x1 - x0) * frac,
    y: y0 + (y1 - y0) * frac,
    ang: Math.atan2(y1 - y0, x1 - x0),
  };
}

// 繪製俯視多層次行道樹（含地面落影、樹冠層次與亮點）
function tacHistDrawTree2D(g, x, y, r, seed) {
  const rad = Math.max(2.5, r);
  g.save();
  // 地面投影
  g.fillStyle = 'rgba(2,6,14,.34)';
  g.beginPath();
  g.arc(x + 1.8, y + 2.1, rad * 1.02, 0, TAU);
  g.fill();
  // 深色底層樹冠
  g.fillStyle = _thHash(seed, 1, 7) > 0.5 ? '#1b4332' : '#1e462f';
  g.beginPath();
  g.arc(x, y, rad, 0, TAU);
  g.fill();
  // 次層叢生葉團
  g.fillStyle = _thHash(seed, 2, 11) > 0.5 ? '#2d6a4f' : '#2f7349';
  for (let i = 0; i < 3; i++) {
    const a = _thHash(seed, i, 19) * TAU;
    g.beginPath();
    g.arc(x + Math.cos(a) * rad * 0.34, y + Math.sin(a) * rad * 0.34, rad * 0.55, 0, TAU);
    g.fill();
  }
  // 左上受光亮面
  g.fillStyle = 'rgba(134,239,172,.32)';
  g.beginPath();
  g.arc(x - rad * 0.28, y - rad * 0.28, rad * 0.42, 0, TAU);
  g.fill();
  g.restore();
}

// 繪製路邊停放民用自小客車或機車（極細俯視剪影）
function tacHistDrawParkedCar(g, x, y, ang, seed, isScooter) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  if (isScooter) {
    const scols = ['#64748b', '#991b1b', '#1d4ed8', '#cbd5e1', '#334155', '#0f766e'];
    // 機車：長 1.9 m × 寬 0.7 m
    const sl = _thM(1.9),
      sw = _thM(0.7);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(-sl / 2 + sw * 0.2, -sw / 2 + sw * 0.25, sl, sw);
    g.fillStyle = scols[Math.floor(_thHash(seed, 3, 5) * scols.length)];
    scRR(g, -sl / 2, -sw / 2, sl, sw, sw * 0.45);
    g.fill();
    g.fillStyle = '#0f172a';
    g.fillRect(-sl * 0.2, -sw * 0.36, sl * 0.4, sw * 0.72); // 坐墊
    g.fillStyle = '#cbd5e1';
    g.fillRect(sl * 0.36, -sw * 0.5, sl * 0.06, sw); // 把手
    g.restore();
    return;
  }
  const cols = ['#475569', '#64748b', '#334155', '#7f1d1d', '#1e3a5f', '#78716c', '#94a3b8', '#e5e7eb'];
  const col = cols[Math.floor(_thHash(seed, 4, 9) * cols.length)];
  // 自小客車：長 4.6 m × 寬 1.8 m
  const len = _thM(4.6),
    wid = _thM(1.8),
    rr = wid * 0.28;
  g.fillStyle = 'rgba(0,0,0,.36)';
  scRR(g, -len / 2 + wid * 0.15, -wid / 2 + wid * 0.2, len, wid, rr);
  g.fill();
  g.fillStyle = col;
  scRR(g, -len / 2, -wid / 2, len, wid, rr);
  g.fill();
  // 前擋、後擋與車頂
  g.fillStyle = '#0f172a';
  g.fillRect(len * 0.12, -wid / 2 + wid * 0.12, len * 0.17, wid * 0.76);
  g.fillRect(-len * 0.36, -wid / 2 + wid * 0.14, len * 0.11, wid * 0.72);
  g.fillStyle = 'rgba(255,255,255,.16)';
  g.fillRect(-len * 0.24, -wid / 2 + wid * 0.16, len * 0.36, wid * 0.68);
  // 後視鏡
  g.fillStyle = col;
  g.fillRect(len * 0.1, -wid / 2 - wid * 0.1, len * 0.04, wid * 0.1);
  g.fillRect(len * 0.1, wid / 2, len * 0.04, wid * 0.1);
  g.restore();
}

// 繪製單棟俯視台灣常見民宅／公寓／透天屋頂（含落影、女兒牆、鐵皮加蓋、水塔、樓梯間、冷氣室外機）
// 俯視民房屋頂（以公尺繪製，TAC_HIST_PPM 換算）：
// kind：house 透天（3～5 樓）／apt 公寓（4～7 樓）／tower 大樓（9～15 樓）；face：臨街面（n/s/e/w）
// 依樓高投射東南向陰影；頂樓加蓋鐵皮（藍／綠／鏽紅／銀）、樓梯間、不鏽鋼水塔（Ø1.2 m）、冷氣室外機、
// 太陽能板、曬衣架、頂樓盆栽；大樓另有電梯機房、FRP 方形水箱與冷卻水塔；臨街面直立招牌與遮雨棚
function tacHistDrawRoofBuilding(g, bx, by, bw, bh, seed, opts) {
  const ppm = TAC_HIST_PPM;
  if (bw < 4 || bh < 4) return;
  const o = opts || {};
  const M = (m) => m * ppm;
  const H = (k) => _thHash(seed, k, 7);
  const wm = bw / ppm,
    hm = bh / ppm;
  const face = o.face || o.awningSide || 's';
  const fw = face === 'n' || face === 's' ? wm : hm; // 面寬
  const kind = o.kind || (fw <= 7.5 ? 'house' : fw > 20 ? 'tower' : 'apt');
  const floors =
    kind === 'house' ? 3 + Math.floor(H(1) * 3) : kind === 'apt' ? 4 + Math.floor(H(1) * 4) : 9 + Math.floor(H(1) * 7);
  const fine = ppm >= 2.5; // 比例尺過小時省略細部
  g.save();

  // 1) 依樓高的陰影（太陽在西北，影子朝東南；約樓高 × 0.16）
  const sh = M(floors * 3.2 * 0.16);
  g.fillStyle = 'rgba(2,6,14,.42)';
  g.beginPath();
  g.moveTo(bx + bw, by);
  g.lineTo(bx + bw + sh, by + sh);
  g.lineTo(bx + bw + sh, by + bh + sh);
  g.lineTo(bx + sh, by + bh + sh);
  g.lineTo(bx, by + bh);
  g.lineTo(bx + bw, by + bh);
  g.closePath();
  g.fill();

  // 2) 屋頂樓板與女兒牆（0.25 m）
  const roofPal =
    kind === 'tower'
      ? ['#3a414c', '#343b45', '#414650']
      : ['#3b4048', '#46423d', '#2f463b', '#44322f', '#3a3f45', '#4a4744'];
  const roofCol = roofPal[Math.floor(H(2) * roofPal.length)];
  g.fillStyle = '#525a66';
  g.fillRect(bx, by, bw, bh);
  const rim = Math.max(0.8, M(0.25));
  g.fillStyle = roofCol;
  g.fillRect(bx + rim, by + rim, bw - rim * 2, bh - rim * 2);
  // 屋頂防水層接縫
  if (fine && bw > M(6)) {
    g.strokeStyle = 'rgba(255,255,255,.035)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = bx + M(3); x < bx + bw - 1; x += M(3)) {
      g.moveTo(x, by + rim);
      g.lineTo(x, by + bh - rim);
    }
    g.stroke();
  }

  // 本地座標：u 沿面寬、v 由臨街面往後（0＝臨街）
  const lw = fw,
    ld = face === 'n' || face === 's' ? hm : wm;
  const P = (u, v) => {
    if (face === 's') return [bx + M(u), by + bh - M(v)];
    if (face === 'n') return [bx + M(u), by + M(v)];
    if (face === 'e') return [bx + bw - M(v), by + M(u)];
    return [bx + M(v), by + M(u)];
  };
  const R = (u, v, du, dv, col, shade) => {
    const [x0, y0] = P(u, v),
      [x1, y1] = P(u + du, v + dv);
    const x = Math.min(x0, x1),
      y = Math.min(y0, y1),
      w = Math.abs(x1 - x0),
      h = Math.abs(y1 - y0);
    if (shade) {
      g.fillStyle = 'rgba(0,0,0,.32)';
      g.fillRect(x + shade, y + shade, w, h);
    }
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
    return [x, y, w, h];
  };
  const tank = (u, v, r) => {
    const [x, y] = P(u, v);
    const rr = Math.max(1.4, M(r));
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.beginPath();
    g.arc(x + rr * 0.5, y + rr * 0.6, rr, 0, TAU);
    g.fill();
    g.fillStyle = '#9aa8b8';
    g.beginPath();
    g.arc(x, y, rr, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(241,245,249,.7)';
    g.lineWidth = Math.max(0.6, rr * 0.22);
    g.beginPath();
    g.arc(x, y, rr * 0.7, Math.PI * 1.05, Math.PI * 1.7);
    g.stroke();
  };

  // 3) 頂樓加蓋鐵皮屋（雙斜浪板，屋脊垂直臨街面）
  const hasAdd = H(3) < (kind === 'house' ? 0.62 : kind === 'apt' ? 0.42 : 0.08);
  let addD = 0;
  if (hasAdd) {
    const sheetPal = ['#2f4f6f', '#2e5a46', '#7a3b2e', '#8a9099', '#355c7d'];
    const col = sheetPal[Math.floor(H(4) * sheetPal.length)];
    const u0 = kind === 'house' ? 0.25 : lw * (0.1 + H(5) * 0.2),
      du = kind === 'house' ? lw - 0.5 : lw * (0.45 + H(6) * 0.3);
    addD = ld * (kind === 'house' ? 0.55 + H(7) * 0.3 : 0.4 + H(7) * 0.2);
    const v0 = ld - addD - 0.25;
    const [x, y, w, h] = R(u0, v0, du, addD, col, Math.max(1, M(0.6)));
    // 浪板壓紋（每 0.8 m）與屋脊、半邊明暗
    const ridgeAlongV = true;
    const horizScreen = face === 'n' || face === 's' ? !ridgeAlongV : ridgeAlongV;
    g.fillStyle = 'rgba(0,0,0,.16)';
    if (horizScreen) g.fillRect(x, y + h / 2, w, h / 2);
    else g.fillRect(x + w / 2, y, w / 2, h);
    if (fine) {
      g.strokeStyle = 'rgba(255,255,255,.12)';
      g.lineWidth = Math.max(0.5, M(0.06));
      g.beginPath();
      if (horizScreen)
        for (let xx = x + M(0.8); xx < x + w; xx += M(0.8)) {
          g.moveTo(xx, y);
          g.lineTo(xx, y + h);
        }
      else
        for (let yy = y + M(0.8); yy < y + h; yy += M(0.8)) {
          g.moveTo(x, yy);
          g.lineTo(x + w, yy);
        }
      g.stroke();
      g.strokeStyle = 'rgba(226,232,240,.3)';
      g.lineWidth = Math.max(0.7, M(0.12));
      g.beginPath();
      if (horizScreen) {
        g.moveTo(x, y + h / 2);
        g.lineTo(x + w, y + h / 2);
      } else {
        g.moveTo(x + w / 2, y);
        g.lineTo(x + w / 2, y + h);
      }
      g.stroke();
    }
  }

  // 4) 樓梯間／電梯機房
  if (kind === 'tower') {
    R(lw * 0.35, ld * 0.35, Math.min(8, lw * 0.3), Math.min(6, ld * 0.3), '#4b5563', Math.max(1, M(1)));
    R(lw * 0.35 + 0.4, ld * 0.35 + 0.4, Math.min(8, lw * 0.3) - 0.8, Math.min(6, ld * 0.3) - 0.8, '#374151');
    // FRP 方形水箱＋圓形冷卻水塔
    R(lw * 0.08, ld * 0.62, 3, 2, '#5b7fa3', Math.max(1, M(0.5)));
    if (fine) {
      const [cx, cy] = P(lw * 0.8, ld * 0.7);
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.beginPath();
      g.arc(cx + M(0.4), cy + M(0.4), M(1.6), 0, TAU);
      g.fill();
      g.fillStyle = '#6b7280';
      g.beginPath();
      g.arc(cx, cy, M(1.6), 0, TAU);
      g.fill();
      g.fillStyle = '#1f2937';
      g.beginPath();
      g.arc(cx, cy, M(1.1), 0, TAU);
      g.fill();
      g.strokeStyle = '#9ca3af';
      g.lineWidth = Math.max(0.6, M(0.15));
      g.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + seed;
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * M(1), cy + Math.sin(a) * M(1));
      }
      g.stroke();
    }
  } else {
    const nSt = kind === 'apt' && lw > 15 ? 2 : 1;
    for (let k = 0; k < nSt; k++) {
      const su = nSt === 1 ? (kind === 'house' ? lw - 2.7 : lw * 0.4) : lw * (k ? 0.68 : 0.18);
      const sv = Math.max(0.4, ld - addD - (kind === 'house' ? 3.4 : 4.5));
      if (kind === 'house' && hasAdd && addD > ld * 0.7) break;
      R(su, sv, kind === 'house' ? 2.4 : 3, kind === 'house' ? 3 : 3.8, '#4b5563', Math.max(1, M(0.5)));
      R(su + 0.25, sv + 0.25, (kind === 'house' ? 2.4 : 3) - 0.5, (kind === 'house' ? 3 : 3.8) - 0.5, '#3f4752');
      // 水塔擺在樓梯間頂
      tank(su + (kind === 'house' ? 1.2 : 0.9), sv + 1.2, 0.6);
      if (kind === 'apt') tank(su + 2.2, sv + 2.6, 0.6);
    }
    if (kind === 'apt' && H(8) < 0.5) tank(lw * 0.85, ld * 0.25, 0.6);
  }

  if (fine) {
    // 5) 冷氣室外機（0.85 × 0.3 m）沿臨街女兒牆
    const nAc = kind === 'house' ? (H(9) < 0.6 ? 1 : 2) : kind === 'apt' ? 3 + Math.floor(H(9) * 3) : 4;
    for (let k = 0; k < nAc; k++) {
      const u = 0.6 + k * Math.max(1.2, (lw - 1.4) / nAc);
      if (u > lw - 1) break;
      R(u, 0.45, kind === 'tower' ? 1.8 : 0.85, kind === 'tower' ? 1 : 0.4, '#8b97a6', Math.max(0.6, M(0.12)));
    }
    // 6) 太陽能板、曬衣架或頂樓盆栽（未加蓋的空地）
    if (!hasAdd && kind !== 'tower') {
      const r = H(10);
      if (r < 0.3 && lw > 6) {
        for (let i = 0; i < Math.floor((lw - 2) / 1.1); i++)
          for (let j = 0; j < 2; j++) {
            const [x, y, w, h] = R(1 + i * 1.1, ld * 0.35 + j * 1.8, 1, 1.7, '#172554');
            g.strokeStyle = 'rgba(96,165,250,.35)';
            g.lineWidth = 0.5;
            g.strokeRect(x, y, w, h);
          }
      } else if (r < 0.65) {
        g.strokeStyle = 'rgba(203,213,225,.4)';
        g.lineWidth = Math.max(0.5, M(0.05));
        for (const uu of [lw * 0.3, lw * 0.3 + 1.2]) {
          const [x0, y0] = P(uu, ld * 0.3),
            [x1, y1] = P(uu, ld * 0.3 + 3);
          g.beginPath();
          g.moveTo(x0, y0);
          g.lineTo(x1, y1);
          g.stroke();
        }
      } else {
        for (let k = 0; k < 6; k++) {
          const [x, y] = P(0.6 + H(20 + k) * (lw - 1.2), 1 + H(30 + k) * (ld * 0.5));
          g.fillStyle = k % 2 ? '#166534' : '#15803d';
          g.beginPath();
          g.arc(x, y, Math.max(1, M(0.35)), 0, TAU);
          g.fill();
        }
      }
    }
    // 7) 臨街直立招牌（凸出 1.2 m）
    if (o.shops !== false && kind !== 'tower' && H(11) < 0.7) {
      const sgPal = ['#dc2626', '#f59e0b', '#2563eb', '#16a34a', '#f8fafc', '#9333ea'];
      const n = kind === 'house' ? 1 : 2;
      for (let k = 0; k < n; k++) {
        const u = kind === 'house' ? lw * 0.5 : lw * (0.3 + k * 0.4);
        const [x0, y0] = P(u - 0.15, 0),
          [x1, y1] = P(u + 0.15, -1.2);
        g.fillStyle = sgPal[Math.floor(H(12 + k) * sgPal.length)];
        g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.max(1, Math.abs(x1 - x0)), Math.max(1, Math.abs(y1 - y0)));
      }
    }
  }

  // 8) 臨街遮雨棚（商業／角地建築，深 1 m）
  if (o.awningSide) {
    const awColors = ['#b45309', '#0f766e', '#9a3412', '#1d4ed8', '#a16207'];
    const ac = awColors[Math.floor(H(13) * awColors.length)];
    const [x, y, w, h] = R(0.3, -1, lw - 0.6, 1, ac);
    g.fillStyle = 'rgba(255,255,255,.28)';
    if (w > h) for (let xx = x + M(0.4); xx < x + w; xx += M(1.2)) g.fillRect(xx, y, M(0.5), h);
    else for (let yy = y + M(0.4); yy < y + h; yy += M(1.2)) g.fillRect(x, yy, w, M(0.5));
  }
  g.restore();
}

// 繪製完整台灣都市無關建築街廓（多棟民宅公寓＋窄巷道＋停放汽機車＋騎樓遮雨棚＋行道樹）
function tacHistDrawUrbanBlock(g, rx, ry, w, h, seed, opts) {
  if (w < 14 || h < 14) return;
  const o = opts || {};
  g.save();
  g.beginPath();
  g.rect(rx, ry, w, h);
  g.clip();

  // 人行道與地坪鋪面
  g.fillStyle = o.outer ? '#151c26' : '#1a2330';
  g.fillRect(rx, ry, w, h);

  // 鋪面磚縫網格
  g.strokeStyle = 'rgba(148,163,184,.06)';
  g.lineWidth = 0.8;
  g.beginPath();
  for (let x = rx + 12; x < rx + w; x += 12) {
    g.moveTo(x, ry);
    g.lineTo(x, ry + h);
  }
  for (let y = ry + 12; y < ry + h; y += 12) {
    g.moveTo(rx, y);
    g.lineTo(rx + w, y);
  }
  g.stroke();

  // 街廓路緣石外框
  g.strokeStyle = 'rgba(148,163,184,.16)';
  g.lineWidth = 1;
  g.strokeRect(rx + 0.5, ry + 0.5, w - 1, h - 1);

  // 街廓外圈人行道 2 m（招牌與遮雨棚凸出於此）
  const pad = Math.min(Math.min(w, h) * 0.15, Math.max(2.5, TAC_HIST_PPM * 2));
  const ix = rx + pad;
  const iy = ry + pad;
  const iw = w - pad * 2;
  const ih = h - pad * 2;

  // 依真實地塊尺寸切分建物（TAC_HIST_PPM 公尺換算）：沿長邊排列臨街地塊，
  // 透天厝面寬 4.5～6.5 m、公寓 12～20 m、店面大樓 20～28 m，進深 12～18 m；
  // 夠深的街廓背對背兩排，中間留 2 m 防火巷（停放機車）；再更深則中央留出平面停車場（車格 2.5 × 5.5 m）
  const ppm = TAC_HIST_PPM;
  const along = iw >= ih; // true：地塊沿 x 排列、進深沿 y
  const Lp = along ? iw : ih,
    Dp = along ? ih : iw;
  const Dm = Dp / ppm;
  const alleyM = 2,
    maxDepM = 18;
  const rows = Dm >= 20 ? 2 : 1;
  const depM = rows === 2 ? Math.min(maxDepM, (Dm - alleyM) / 2) : Math.min(maxDepM, Dm);
  const depP = depM * ppm;
  const rowOff = rows === 2 ? [0, Dp - depP] : [Dm > maxDepM + 4 ? (Dp - depP) / 2 : 0];
  const maxRow = (typeof TAC_HIST_ROWS === 'number' ? TAC_HIST_ROWS : 8) - 1;
  const faceOf = (ri) =>
    along
      ? rows === 2
        ? ri === 0
          ? 'n'
          : 's'
        : o.gy === maxRow
          ? 'n'
          : 's'
      : rows === 2
        ? ri === 0
          ? 'w'
          : 'e'
        : o.gx === 0
          ? 'e'
          : 'w';
  rowOff.forEach((off, ri) => {
    let pos = 0,
      li = 0;
    while (pos < Lp - 2) {
      const hh = _thHash(seed, 31 + ri, li);
      let fm =
        hh < 0.55
          ? 4.5 + _thHash(seed, 7, li) * 2
          : hh < 0.85
            ? 12 + _thHash(seed, 9, li) * 8
            : 20 + _thHash(seed, 11, li) * 8;
      let fp = fm * ppm;
      const rest = Lp - pos - fp;
      if (rest < 4 * ppm) fp = Lp - pos; // 末段不足一間透天面寬時併入
      const gap = fp > 10 * ppm ? Math.max(1, ppm * 0.4) : Math.max(0.6, ppm * 0.15);
      const dep = depP * (hh < 0.55 ? 1 : 0.86 + _thHash(seed, 13, li) * 0.14);
      const dOff = ri === 1 || (rows === 1 && faceOf(0) === (along ? 'n' : 'w')) ? off + depP - dep : off;
      const bx = along ? ix + pos : ix + dOff,
        by = along ? iy + dOff : iy + pos,
        bw = along ? fp - gap : dep,
        bh = along ? dep : fp - gap;
      tacHistDrawRoofBuilding(g, bx, by, bw, bh, seed * 11 + ri * 97 + li, {
        outer: o.outer,
        face: faceOf(ri),
        kind: hh < 0.55 ? 'house' : hh < 0.85 ? 'apt' : 'tower',
        awningSide: o.shops ? faceOf(ri) : null,
      });
      pos += fp;
      li++;
    }
  });
  // 背對背兩排之間：2 m 防火巷，或更寬時為街廓內平面停車場
  if (rows === 2) {
    const g0 = depP,
      g1 = Dp - depP,
      gm = (g1 - g0) / ppm;
    if (gm > 0.5) {
      g.fillStyle = '#121820';
      if (along) g.fillRect(rx + 1, iy + g0, w - 2, g1 - g0);
      else g.fillRect(ix + g0, ry + 1, g1 - g0, h - 2);
      if (gm >= 5.5) {
        // 平面停車場：車格 2.5 m × 5.5 m，白色車格線，約六成停有車輛
        const sw = 2.5 * ppm,
          sl = 5.5 * ppm,
          n = Math.floor((Lp - 2) / sw),
          s0 = (Lp - n * sw) / 2;
        g.strokeStyle = 'rgba(226,232,240,.5)';
        g.lineWidth = Math.max(0.5, ppm * 0.12);
        for (let k = 0; k < n; k++) {
          const p0 = s0 + k * sw;
          const sx = along ? ix + p0 : ix + g0,
            sy = along ? iy + g0 : iy + p0;
          if (along) g.strokeRect(sx, sy, sw, sl);
          else g.strokeRect(sx, sy, sl, sw);
          if (_thHash(seed, 17, k) < 0.6)
            tacHistDrawParkedCar(
              g,
              along ? sx + sw / 2 : sx + sl / 2,
              along ? sy + sl / 2 : sy + sw / 2,
              along ? Math.PI / 2 : 0,
              seed + 50 + k,
              false,
            );
        }
      } else {
        // 防火巷內停放機車（每 3～5 m 一台）
        let pos = 2 * ppm,
          k = 0;
        while (pos < Lp - 2 * ppm) {
          if (_thHash(seed, 19, k) < 0.55)
            tacHistDrawParkedCar(
              g,
              along ? ix + pos : ix + (g0 + g1) / 2,
              along ? iy + (g0 + g1) / 2 : iy + pos,
              along ? Math.PI / 2 : 0,
              seed + k * 13,
              true,
            );
          pos += (3 + _thHash(seed, 23, k) * 2) * ppm;
          k++;
        }
      }
    }
  }

  // 街廓轉角行道樹（1～2 棵）
  if (w > 26 && h > 26) {
    const tx = o.gx === 0 ? rx + w - 7 : rx + 7;
    const ty = o.gy === 0 ? ry + h - 7 : ry + 7;
    tacHistDrawTree2D(g, tx, ty, Math.min(6.2, Math.min(w, h) * 0.11), seed + 77);
    if (w > 70 && h > 50) {
      tacHistDrawTree2D(g, rx + w - tx + rx, ty, 5.2, seed + 91);
    }
  }

  // 邊界無關街廓柔和降對比遮罩（保持中央戰術區與可設空間為視覺主軸）
  if (o.outer) {
    g.fillStyle = 'rgba(9,14,22,.28)';
    g.fillRect(rx, ry, w, h);
  } else if (o.shops) {
    // 角地民宅商家極淡標示
    const shopNames = ['民宅・五金行', '公寓・藥局', '透天・超商', '社區・早餐店'];
    g.fillStyle = 'rgba(203,213,225,.38)';
    g.font = '600 8px ' + FONT;
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    tacTxtFit(g, shopNames[(o.gx + o.gy) % shopNames.length], rx + 4, ry + h - 2.5, w - 16);
  }
  g.restore();
}

// 繪製一條延伸至畫布邊界的聯外幹道（雙黃線＋白虛線＋方向箭頭＋路燈光暈＋外圍交通管制點）
function tacHistDrawArterialRoad(g, x, y, w, h, horiz, dirSign, label, T, seed) {
  if (w < 4 || h < 4) return;
  g.save();
  // 混凝土路緣石＋柏油車道
  g.fillStyle = '#364152';
  g.fillRect(x, y, w, h);
  const curb = 2.2;
  const rx = horiz ? x : x + curb;
  const ry = horiz ? y + curb : y;
  const rw = horiz ? w : Math.max(2, w - curb * 2);
  const rh = horiz ? Math.max(2, h - curb * 2) : h;
  g.fillStyle = '#151c25';
  g.fillRect(rx, ry, rw, rh);

  // 柏油輪胎磨耗微光帶
  g.fillStyle = 'rgba(255,255,255,.022)';
  if (horiz) {
    g.fillRect(rx, ry + rh * 0.22, rw, rh * 0.14);
    g.fillRect(rx, ry + rh * 0.64, rw, rh * 0.14);
  } else {
    g.fillRect(rx + rw * 0.22, ry, rw * 0.14, rh);
    g.fillRect(rx + rw * 0.64, ry, rw * 0.14, rh);
  }

  // 雙黃中線
  g.strokeStyle = 'rgba(234,179,8,.46)';
  g.lineWidth = 1;
  g.beginPath();
  if (horiz) {
    const cy = ry + rh / 2;
    g.moveTo(rx, cy - 1.2);
    g.lineTo(rx + rw, cy - 1.2);
    g.moveTo(rx, cy + 1.2);
    g.lineTo(rx + rw, cy + 1.2);
  } else {
    const cx = rx + rw / 2;
    g.moveTo(cx - 1.2, ry);
    g.lineTo(cx - 1.2, ry + rh);
    g.moveTo(cx + 1.2, ry);
    g.lineTo(cx + 1.2, ry + rh);
  }
  g.stroke();

  // 車道邊白實線
  g.strokeStyle = 'rgba(226,232,240,.2)';
  g.lineWidth = 0.8;
  g.beginPath();
  if (horiz) {
    g.moveTo(rx, ry + 2);
    g.lineTo(rx + rw, ry + 2);
    g.moveTo(rx, ry + rh - 2);
    g.lineTo(rx + rw, ry + rh - 2);
  } else {
    g.moveTo(rx + 2, ry);
    g.lineTo(rx + 2, ry + rh);
    g.moveTo(rx + rw - 2, ry);
    g.lineTo(rx + rw - 2, ry + rh);
  }
  g.stroke();

  // 路面白色方向指示箭頭
  const drawLaneArrow = (ax, ay, ang) => {
    g.save();
    g.translate(ax, ay);
    g.rotate(ang);
    g.fillStyle = 'rgba(226,232,240,.24)';
    g.beginPath();
    g.moveTo(5, 0);
    g.lineTo(-1, -2.6);
    g.lineTo(-1, -1);
    g.lineTo(-5, -1);
    g.lineTo(-5, 1);
    g.lineTo(-1, 1);
    g.lineTo(-1, 2.6);
    g.closePath();
    g.fill();
    g.restore();
  };
  if (horiz && rw > 22) {
    const mx = rx + rw * 0.5;
    drawLaneArrow(mx, ry + rh * 0.27, Math.PI);
    drawLaneArrow(mx, ry + rh * 0.73, 0);
  } else if (!horiz && rh > 22) {
    const my = ry + rh * 0.5;
    drawLaneArrow(rx + rw * 0.27, my, Math.PI / 2);
    drawLaneArrow(rx + rw * 0.73, my, -Math.PI / 2);
  }

  // 路邊暖色路燈光暈
  const lampSpan = 48;
  if (horiz) {
    for (let lx = rx + 18; lx < rx + rw - 10; lx += lampSpan) {
      g.fillStyle = 'rgba(251,191,36,.07)';
      g.beginPath();
      g.arc(lx, ry + 2, 13, 0, TAU);
      g.fill();
      g.fillStyle = '#fbbf24';
      g.beginPath();
      g.arc(lx, ry - 0.5, 1.2, 0, TAU);
      g.fill();
    }
  } else {
    for (let ly = ry + 18; ly < ry + rh - 10; ly += lampSpan) {
      g.fillStyle = 'rgba(251,191,36,.07)';
      g.beginPath();
      g.arc(rx + 2, ly, 13, 0, TAU);
      g.fill();
      g.fillStyle = '#fbbf24';
      g.beginPath();
      g.arc(rx - 0.5, ly, 1.2, 0, TAU);
      g.fill();
    }
  }

  // 外圍交通改道緩行民車（位於遠離戰術核心之外側車道，營造都會封鎖線真實感）
  const span = horiz ? rw : rh;
  if (span > 34) {
    const phase = ((T * 0.08 + _thHash(seed, 7, 11)) % 1) * 0.55 + 0.15;
    const pos = dirSign < 0 ? 1 - phase : phase;
    if (horiz) {
      tacHistDrawParkedCar(
        g,
        rx + rw * pos,
        ry + rh * (dirSign < 0 ? 0.27 : 0.73),
        dirSign < 0 ? Math.PI : 0,
        seed + 5,
        false,
      );
    } else {
      tacHistDrawParkedCar(
        g,
        rx + rw * (dirSign < 0 ? 0.73 : 0.27),
        ry + rh * pos,
        dirSign < 0 ? -Math.PI / 2 : Math.PI / 2,
        seed + 5,
        false,
      );
    }
  }

  // 聯外道路指示小牌（僅在空間足夠時繪製）
  if (label && ((horiz && rw > 42) || (!horiz && rh > 22))) {
    const cx = rx + rw / 2;
    const cy = ry + rh / 2;
    g.fillStyle = 'rgba(6,78,59,.84)';
    const bw = Math.min(horiz ? rw - 8 : 66, 68);
    scRR(g, cx - bw / 2, cy - 7, bw, 14, 3);
    g.fill();
    g.strokeStyle = 'rgba(52,211,153,.55)';
    g.lineWidth = 0.8;
    g.stroke();
    g.fillStyle = '#a7f3d0';
    g.font = '700 8px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    tacTxtFit(g, label, cx, cy, bw - 6);
  }
  g.restore();
}

// 繪製 8x8 沙盤外部的城市背景（無關民宅建築群＋延伸至畫布邊界的 8 條聯外幹道）
function tacHistDrawOuterUrban(g, inc, HS, W, H, G, hdrH, botY, T) {
  const { x: mapX, y: mapY, w: mapW, h: mapH, cw, ch } = G;
  const nCols = typeof TAC_HIST_COLS === 'number' ? TAC_HIST_COLS : 8;
  const nRows = typeof TAC_HIST_ROWS === 'number' ? TAC_HIST_ROWS : 8;
  const rw = Math.max(15, Math.min(cw * 0.5, ch * 0.56));
  const rh = Math.max(15, Math.min(ch * 0.52, cw * 0.54));
  const M = HS.map;
  const hospByKey = {};
  if (M && M.hospExits) {
    for (const he of M.hospExits) hospByKey[he.gx + ',' + he.gy] = he;
  }

  g.save();
  g.beginPath();
  g.rect(0, hdrH, W, Math.max(1, botY - hdrH));
  g.clip();

  // 1) 四周外圍無關民宅建築群（依 8x8 街廓對齊切塊）
  const leftW = Math.max(0, mapX);
  const rightX = mapX + mapW;
  const rightW = Math.max(0, W - rightX);
  const topH = Math.max(0, mapY - hdrH);
  const botStartY = mapY + mapH;
  const botH = Math.max(0, botY - botStartY);

  if (leftW >= 12) {
    const cols = Math.max(1, Math.ceil(leftW / Math.max(58, cw)));
    const bw = leftW / cols;
    for (let gy = 0; gy < nRows; gy++) {
      for (let c = 0; c < cols; c++) {
        tacHistDrawUrbanBlock(g, c * bw, mapY + gy * ch, bw, ch, 100 + gy * 17 + c * 31, { outer: true });
      }
    }
  }
  if (rightW >= 12) {
    const cols = Math.max(1, Math.ceil(rightW / Math.max(58, cw)));
    const bw = rightW / cols;
    for (let gy = 0; gy < nRows; gy++) {
      for (let c = 0; c < cols; c++) {
        tacHistDrawUrbanBlock(g, rightX + c * bw, mapY + gy * ch, bw, ch, 200 + gy * 19 + c * 37, { outer: true });
      }
    }
  }
  if (topH >= 10) {
    for (let gx = 0; gx < nCols; gx++) {
      tacHistDrawUrbanBlock(g, mapX + gx * cw, hdrH, cw, topH, 300 + gx * 23, { outer: true });
    }
  }
  if (botH >= 10) {
    for (let gx = 0; gx < nCols; gx++) {
      tacHistDrawUrbanBlock(g, mapX + gx * cw, botStartY, cw, botH, 400 + gx * 29, { outer: true });
    }
  }

  // 2) 無縫延伸 8x8 四側主幹道（gx/gy ∈ {2,5}）至畫布四邊成為「聯外幹道」
  for (const gy of [2, 5]) {
    const cy = mapY + (gy + 0.5) * ch;
    if (leftW > 2) {
      const he = hospByKey['0,' + gy];
      const lbl = he ? '← 往醫院' : '⇄ 西聯外';
      tacHistDrawArterialRoad(g, 0, cy - rh / 2 - 2.2, leftW + 2, rh + 4.4, true, -1, lbl, T, 510 + gy);
    }
    if (rightW > 2) {
      const he = hospByKey[nCols - 1 + ',' + gy];
      const lbl = he ? '往醫院 →' : '⇄ 東聯外';
      tacHistDrawArterialRoad(g, rightX - 2, cy - rh / 2 - 2.2, rightW + 2, rh + 4.4, true, 1, lbl, T, 520 + gy);
    }
  }
  for (const gx of [2, 5]) {
    const cx = mapX + (gx + 0.5) * cw;
    if (topH > 2) {
      tacHistDrawArterialRoad(g, cx - rw / 2 - 2.2, hdrH, rw + 4.4, topH + 2, false, -1, '', T, 530 + gx);
    }
    if (botH > 2) {
      tacHistDrawArterialRoad(g, cx - rw / 2 - 2.2, botStartY - 2, rw + 4.4, botH + 2, false, 1, '', T, 540 + gx);
    }
  }

  if (leftW > 88) {
    const rxOuter = leftW * 0.42;
    tacHistDrawArterialRoad(g, rxOuter - 9, hdrH, 18, botY - hdrH, false, 1, '', T, 561);
  }
  if (rightW > 88) {
    const rxOuter = rightX + rightW * 0.58;
    tacHistDrawArterialRoad(g, rxOuter - 9, hdrH, 18, botY - hdrH, false, -1, '', T, 562);
  }

  g.restore();
}

// 繪製一條手拉救護道路折線（貼合窄馬路車道、含流動箭頭）
function tacHistDrawRouteLine(g, G, pts, col, glow, offsetPx, T) {
  if (!pts || pts.length < 2) return;
  const cx = (p) => G.x + (p[0] + 0.5) * G.cw + offsetPx;
  const cy = (p) => G.y + (p[1] + 0.5) * G.ch + offsetPx;
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = glow;
  g.lineWidth = 7;
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(cx(p), cy(p)) : g.moveTo(cx(p), cy(p))));
  g.stroke();

  g.strokeStyle = col;
  g.lineWidth = 3;
  g.setLineDash([8, 6]);
  g.lineDashOffset = -(T * 26) % 14;
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(cx(p), cy(p)) : g.moveTo(cx(p), cy(p))));
  g.stroke();
  g.setLineDash([]);

  for (let i = 0; i < pts.length - 1; i++) {
    const x0 = cx(pts[i]),
      y0 = cy(pts[i]),
      x1 = cx(pts[i + 1]),
      y1 = cy(pts[i + 1]);
    const mx = (x0 + x1) / 2,
      my = (y0 + y1) / 2;
    const ang = Math.atan2(y1 - y0, x1 - x0);
    g.save();
    g.translate(mx, my);
    g.rotate(ang);
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(5.5, 0);
    g.lineTo(-3.5, -4);
    g.lineTo(-1.8, 0);
    g.lineTo(-3.5, 4);
    g.closePath();
    g.fill();
    g.restore();
  }
  g.restore();
}

// 繪製四隅真實民宅與街邊店家街廓（委派高細節都市街廓渲染器）
function tacHistDrawCornerShops(g, rx, ry, cw, ch, gx, gy) {
  tacHistDrawUrbanBlock(g, rx, ry, cw, ch, gx * 19 + gy * 31 + 7, { shops: true, gx, gy });
}
