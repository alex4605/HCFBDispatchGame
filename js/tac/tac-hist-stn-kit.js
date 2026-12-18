// @ts-check
// 歷史性案件站點 2D 視圖基元：場地尺度常數、模組／停機坪／集結區與人物病床繪製
'use strict';
// 各類周邊空間真實尺寸（寬 × 深，公尺；南側為臨路大門），站點俯視圖依此換算比例尺
const TAC_HIST_VENUE_M = {
  school: [120, 76], // 200 m 跑道操場
  parking: [66, 42], // 平面停車場（雙排車格＋車道）
  plaza: [54, 34],
  clinic: [26, 17], // 診所一樓＋騎樓
  shop: [22, 14], // 店面＋騎樓
  hall: [36, 23], // 活動中心一樓大廳
  park: [60, 38],
  underpass: [64, 30],
  substation: [44, 28],
  stationhall: [64, 40],
  mrtplaza: [48, 30],
  stadium: [96, 60],
  containeryard: [120, 72],
  pier: [96, 52],
  terminal: [80, 50],
  overpass: [84, 34],
};

// 正式設站素材（tac-draw-actors.js tacStnHist：帳篷、站務車、氣瓶架、背板、隱私圍幕與人員）放大至真實尺寸：
// 素材 1 單位約 0.14 m，84 × 54 單位模組放大成 wm 公尺寬
// 制式模組寬度不超過可用場地（扣除 2 m 邊距、深度依 84:54 長寬比；變電所／碼頭／貨櫃場扣除禁入或堆置帶）
function tacHistFitW(wm, V) {
  const M = TAC_HIST_PPM;
  const wM = V.aw / M - 2,
    hM = V.ah / M - 2 - (V.resM || 0);
  return Math.max(6, Math.min(wm, wM, (hM * 84) / 54));
}
// 站點視圖大門位置（南側出入口）：設施由此拉出 1.5 m 寬人車動線
/** @type {{ x: number, y: number } | null} */
let TAC_HIST_GATE = null;
let TAC_HIST_OUTDOOR = false;
// 露天站點支援設備（真實尺寸）：拖車式照明燈塔 3×1.5 m、發電機 2.5×1.2 m（含電纜）、流動廁所 1.2×1.2 m ×2
function tacHistDrawSupportKit(g, x0, y0, T, seed) {
  const M = (m) => m * TAC_HIST_PPM;
  g.save();
  // 發電機
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(x0 - M(2.5) + 1.5, y0 + 1.5, M(2.5), M(1.2));
  g.fillStyle = '#ca8a04';
  g.fillRect(x0 - M(2.5), y0, M(2.5), M(1.2));
  g.fillStyle = '#1f2937';
  g.fillRect(x0 - M(2.2), y0 + M(0.3), M(0.8), M(0.6));
  // 電纜
  g.strokeStyle = 'rgba(15,23,42,.8)';
  g.lineWidth = Math.max(1, M(0.06));
  g.beginPath();
  g.moveTo(x0, y0 + M(0.6));
  g.quadraticCurveTo(x0 + M(0.6), y0 + M(1.6), x0 + M(1.2), y0 + M(0.9));
  g.stroke();
  // 照明燈塔（拖車＋四燈頭，夜間光暈）
  const ly = y0 + M(2.2);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(x0 - M(3) + 1.5, ly + 1.5, M(3), M(1.5));
  g.fillStyle = '#64748b';
  g.fillRect(x0 - M(3), ly, M(3), M(1.5));
  g.fillStyle = '#fde68a';
  for (let k = 0; k < 4; k++) g.fillRect(x0 - M(2.6) + k * M(0.6), ly + M(0.5), M(0.45), M(0.5));
  g.fillStyle = 'rgba(253,230,138,' + (0.06 + 0.02 * Math.sin((T || 0) * 2 + seed)).toFixed(3) + ')';
  g.beginPath();
  g.arc(x0 - M(1.5), ly + M(0.75), M(9), 0, TAU);
  g.fill();
  // 流動廁所 ×2
  for (let k = 0; k < 2; k++) {
    const tx = x0 - M(2.6) + k * M(1.4),
      ty = ly + M(2.4);
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.fillRect(tx + 1.2, ty + 1.2, M(1.2), M(1.2));
    g.fillStyle = '#1d4ed8';
    g.fillRect(tx, ty, M(1.2), M(1.2));
    g.fillStyle = '#93c5fd';
    g.fillRect(tx + M(0.2), ty + M(0.2), M(0.8), M(0.3));
  }
  g.restore();
}
function tacHistDrawModule(g, k, cx, cy, wm, T, B) {
  if (typeof tacStnHist !== 'function') return;
  if (TAC_HIST_OUTDOOR && wm >= 14 && k !== 'morgue')
    tacHistDrawSupportKit(
      g,
      cx - (wm * TAC_HIST_PPM) / 2 - TAC_HIST_PPM * 1.2,
      cy - (wm * TAC_HIST_PPM * 27) / 84,
      T,
      wm,
    );
  const s = (wm * TAC_HIST_PPM) / 84;
  const G = TAC_HIST_GATE;
  const by = cy + (wm * TAC_HIST_PPM * 27) / 84;
  if (G && G.y > by + 4) {
    g.save();
    g.strokeStyle = 'rgba(226,232,240,.13)';
    g.lineWidth = Math.max(4, TAC_HIST_PPM * 1.5);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(G.x, G.y);
    g.lineTo(G.x, by + (G.y - by) * 0.5);
    g.lineTo(cx, by + (G.y - by) * 0.5);
    g.lineTo(cx, by);
    g.stroke();
    g.strokeStyle = 'rgba(250,204,21,.35)';
    g.lineWidth = 1;
    g.setLineDash([4, 4]);
    g.stroke();
    g.restore();
  }
  // 歷史性案件實景素材（公尺繪製）優先，無對應者沿用制式站點素材
  if (typeof tacHistDrawStnReal === 'function' && tacHistDrawStnReal(g, k, cx, cy, wm, T, B)) return;
  g.save();
  g.translate(cx, cy);
  g.scale(s, s);
  tacStnHist(g, k, T, B || { st: {}, sq: [], pts: [], cells: [] });
  g.restore();
}
// 站務資訊面板（固定字級，疊在畫面右上角；實體設施另以真實比例畫在場地內）
function tacHistPanelRect(W, hdrH, botY, pw, ph) {
  const w = Math.min(pw, W - 24),
    h = Math.min(ph, botY - hdrH - 16);
  return { x: W - w - 12, y: hdrH + 10, w, h };
}
function tacHistDrawPanelBg(g, P, title, col) {
  g.save();
  g.fillStyle = 'rgba(10,16,26,.9)';
  scRR(g, P.x, P.y, P.w, P.h, 10);
  g.fill();
  g.strokeStyle = col || 'rgba(56,189,248,.5)';
  g.lineWidth = 1.2;
  g.stroke();
  g.fillStyle = '#7dd3fc';
  g.font = '700 10.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(title, P.x + 12, P.y + 13);
  g.restore();
  return { x: P.x, y: P.y + 20, w: P.w, h: P.h - 20 };
}
// 實體設施中心：場地中央偏大門，若與資訊面板重疊則往左移
function tacHistModPos(V, P, wpx, hpx) {
  // 設施靠近大門（南側）設立：前方保留 6 m 車輛進出／後送迴轉空間，避免深入場內
  const M = TAC_HIST_PPM;
  let cx = V.ax + V.aw / 2;
  const top = V.ay + (V.resM || 0) * M + hpx / 2 + M * 0.5;
  const cy = Math.min(V.ay + V.ah - hpx / 2 - M * 0.5, Math.max(top, V.ay + V.ah - hpx / 2 - M * 6));
  if (P && P.x < cx + wpx / 2 + 8 && P.y + P.h > cy - hpx / 2)
    cx = Math.max(V.ax + wpx / 2 + 6, Math.min(cx, P.x - wpx / 2 - 10));
  return [cx, cy];
}

// ===== 同空間共駐：依各站實際所需面寬（公尺）沿場地長邊切分作業分區 =====
// 降落場需 45 m 見方安全區（UH-60 等級），集結區至少兩排車＋迴車道，其餘依制式模組大小
const TAC_HIST_STN_NEED_M = {
  lz: 46,
  stage: 36,
  treat: 40,
  treat2: 40,
  icp: 32,
  rehab: 28,
  air: 26,
  media: 30,
  morgue: 22,
  family: 18,
};
const TAC_HIST_CO_ORDER = ['stage', 'air', 'icp', 'treat', 'treat2', 'rehab', 'family', 'media', 'morgue', 'lz'];
function tacHistCoSlots(sp, V, ppm) {
  if (!sp || !sp.stations || sp.stations.length < 2) return null;
  const ks = sp.stations.slice().sort((a, b) => TAC_HIST_CO_ORDER.indexOf(a) - TAC_HIST_CO_ORDER.indexOf(b));
  const gapM = 4; // 分區間 4 m 緩衝（三角錐＋警戒帶，兼作人車動線）
  const totM = V.aw / ppm - gapM * (ks.length - 1);
  // 降落場優先保留 46 m（至多佔總面寬 60%），其餘站點依需求比例分配剩餘面寬
  const lzM = ks.includes('lz') ? Math.min(46, totM * 0.6) : 0;
  const restM = totM - lzM;
  const need = ks.reduce((a, k) => a + (k === 'lz' ? 0 : TAC_HIST_STN_NEED_M[k] || 28), 0);
  const out = {};
  let x = V.ax;
  ks.forEach((k) => {
    const wm = k === 'lz' ? lzM : (restM * (TAC_HIST_STN_NEED_M[k] || 28)) / Math.max(1, need);
    out[k] = { ax: x, ay: V.ay, aw: wm * ppm, ah: V.ah, wm, hm: V.ah / ppm, k, resM: V.resM || 0 };
    x += (wm + gapM) * ppm;
  });
  out._order = ks;
  return out;
}

// 分區之間的三角錐＋警戒帶
function tacHistDrawCoDividers(g, slots, ppm) {
  const ks = slots._order;
  g.save();
  for (let i = 0; i < ks.length - 1; i++) {
    const a = slots[ks[i]];
    const x = a.ax + a.aw + 2 * ppm;
    g.strokeStyle = 'rgba(250,204,21,.55)';
    g.lineWidth = Math.max(1, ppm * 0.12);
    g.setLineDash([ppm * 1.2, ppm * 0.8]);
    g.beginPath();
    g.moveTo(x, a.ay + ppm * 1.5);
    g.lineTo(x, a.ay + a.ah - ppm * 1.5);
    g.stroke();
    g.setLineDash([]);
    for (let y = a.ay + ppm * 1.5; y <= a.ay + a.ah - ppm * 1.4; y += ppm * 5) {
      g.fillStyle = '#f97316';
      g.beginPath();
      g.arc(x, y, Math.max(1.8, ppm * 0.3), 0, TAU);
      g.fill();
    }
  }
  g.restore();
}

// 停機坪標線（安全區 45 m、FATO 30 m、TLOF 20 m、接地圈半徑 5 m、H 高 3 m）
function tacHistDrawHelipad(g, cx, cy, ppm, polOk) {
  const Mm = (m) => m * ppm;
  const fato = Mm(30),
    tlof = Mm(20),
    safeA = Mm(45),
    rad = Mm(5);
  g.save();
  g.strokeStyle = 'rgba(250,204,21,.3)';
  g.lineWidth = 1;
  g.setLineDash([Mm(1.5), Mm(1.5)]);
  g.strokeRect(cx - safeA / 2, cy - safeA / 2, safeA, safeA);
  g.strokeStyle = 'rgba(250,204,21,.6)';
  g.lineWidth = Math.max(1.5, Mm(0.3));
  g.setLineDash([Mm(3), Mm(2)]);
  g.strokeRect(cx - fato / 2, cy - fato / 2, fato, fato);
  g.setLineDash([]);
  g.fillStyle = 'rgba(100,116,139,.45)';
  g.fillRect(cx - tlof / 2, cy - tlof / 2, tlof, tlof);
  g.strokeStyle = polOk ? '#f8fafc' : '#fca5a5';
  g.lineWidth = Math.max(1.5, Mm(0.3));
  g.strokeRect(cx - tlof / 2, cy - tlof / 2, tlof, tlof);
  g.fillStyle = 'rgba(250,204,21,.8)';
  g.font = '600 9px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'top';
  g.fillText('FATO 30 m', cx - fato / 2 + 3, cy - fato / 2 + 3);
  g.fillStyle = 'rgba(250,204,21,.55)';
  g.fillText('安全區 45 m', cx - safeA / 2 + 3, cy - safeA / 2 + 3);
  g.strokeStyle = polOk ? '#facc15' : '#ef4444';
  g.lineWidth = Math.max(2, Mm(0.5));
  g.beginPath();
  g.arc(cx, cy, rad, 0, TAU);
  g.stroke();
  g.fillStyle = polOk ? '#f8fafc' : '#f87171';
  const hh = Mm(3),
    hw = Mm(1.8),
    st = Math.max(2, Mm(0.4));
  g.fillRect(cx - hw / 2, cy - hh / 2, st, hh);
  g.fillRect(cx + hw / 2 - st, cy - hh / 2, st, hh);
  g.fillRect(cx - hw / 2, cy - st / 2, hw, st);
  g.restore();
}

// 待命集結區・草地／操場自由停放（不鋪柏油、不劃線）：車頭朝大門、車間保留 2.5 m 開門空間、列間 5 m 行車道
// R：可用區（像素），gate：大門座標；回傳顯示車數
function tacHistDrawStagingLoose(g, R, units, T, ppm, gate, hits) {
  const Mm = (m) => m * ppm;
  const pitchX = Mm(5.2);
  const cols = Math.max(1, Math.floor((R.aw - Mm(4)) / pitchX));
  const rowLenM = units.reduce((m, u) => {
    const d = typeof tacVehDim === 'function' ? tacVehDim(u.code, 1, 0, u) : [8, 2.5];
    return Math.max(m, d[0]);
  }, 7);
  const pitchY = Mm(rowLenM + 5);
  const rows = Math.max(1, Math.floor((R.ah - Mm(2)) / pitchY));
  const n = Math.min(units.length, cols * rows);
  // 由靠大門一側開始停放（第一排最接近出口，隨時可出勤），左右以大門為中心
  const usedC = Math.min(cols, Math.max(1, units.length));
  let x0 = R.ax + (R.aw - cols * pitchX) / 2 + pitchX / 2;
  if (gate)
    x0 = Math.max(
      R.ax + pitchX / 2,
      Math.min(R.ax + R.aw - usedC * pitchX + pitchX / 2, gate.x - ((usedC - 1) * pitchX) / 2),
    );
  const y0 = R.ay + R.ah - Mm(1.5) - pitchY + Mm(5);
  g.save();
  // 車輪壓過草地的胎痕（由大門駛入）
  if (n && gate) {
    g.strokeStyle = 'rgba(15,23,42,.22)';
    g.lineWidth = Math.max(2, Mm(0.35));
    for (const off of [-0.9, 0.9]) {
      g.beginPath();
      g.moveTo(gate.x + Mm(off), gate.y);
      const ex = x0 + ((usedC - 1) * pitchX) / 2 + Mm(off),
        ey = y0 + Mm(rowLenM + 1.5);
      g.bezierCurveTo(gate.x + Mm(off), gate.y - Mm(3), ex, ey + Mm(3), ex, ey);
      g.stroke();
    }
  }
  for (let i = 0; i < n; i++) {
    const u = units[i];
    const r = Math.floor(i / cols),
      c = i % cols;
    const hsh = ((u.id || i) * 2654435761) >>> 0;
    const jx = (((hsh & 255) / 255) * 2 - 1) * Mm(0.5);
    const jy = ((((hsh >> 8) & 255) / 255) * 2 - 1) * Mm(0.8);
    const ja = ((((hsh >> 16) & 255) / 255) * 2 - 1) * 0.07;
    const d = typeof tacVehDim === 'function' ? tacVehDim(u.code, ppm, 0, u) : [Mm(8), Mm(2.5)];
    const vx = x0 + c * pitchX + jx;
    const vy = y0 - r * pitchY + d[0] / 2 + jy;
    if (typeof tacVeh === 'function') {
      g.save();
      g.translate(vx, vy);
      g.rotate(Math.PI / 2 + ja);
      tacVeh(g, u, T, d[0], d[1], 0);
      g.restore();
    }
    g.fillStyle = 'rgba(2,6,23,.78)';
    g.font = '700 9.5px ' + FONT;
    const tw = Math.max(d[1] + 6, g.measureText(u.cs).width + 6);
    g.fillRect(vx - tw / 2, vy - d[0] / 2 - 13, tw, 12);
    g.fillStyle = '#fde68a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(u.cs, vx, vy - d[0] / 2 - 7);
    if (hits)
      TAC.hits.push({ t: 'hstn_stg', uid: u.id, x: vx - pitchX / 2, y: vy - d[0] / 2 - 13, w: pitchX, h: d[0] + 13 });
  }
  // 集結範圍四角三角錐＋集結管制官（橘背心）
  if (n) {
    const usedR = Math.ceil(n / cols);
    const bx0 = x0 - pitchX / 2,
      bx1 = x0 + (Math.min(cols, n) - 0.5) * pitchX,
      by0 = y0 - (usedR - 1) * pitchY - Mm(0.5),
      by1 = y0 + Mm(rowLenM + 0.5);
    for (const [cx, cy] of [
      [bx0, by0],
      [bx1, by0],
      [bx0, by1],
      [bx1, by1],
    ]) {
      g.fillStyle = '#f97316';
      g.beginPath();
      g.arc(cx, cy, Math.max(2, Mm(0.35)), 0, TAU);
      g.fill();
      g.fillStyle = '#f8fafc';
      g.beginPath();
      g.arc(cx, cy, Math.max(0.8, Mm(0.12)), 0, TAU);
      g.fill();
    }
    tacHistDrawPerson2D(g, bx1 + Mm(1.6), by1 - Mm(1), '#1e293b', '#f8fafc', Math.PI, '#f97316', false);
  }
  g.restore();
  return n;
}

// 待命集結區・停車場（既有白線車格 2.5 m × 5.5 m，大型車跨兩格停放）
function tacHistDrawStagingLined(g, R, units, T, ppm, hits) {
  const Mm = (m) => m * ppm;
  const stW = Mm(2.5),
    stD = Mm(5.5),
    aisle = Mm(6);
  const cols = Math.max(2, Math.floor((R.aw - Mm(2)) / stW));
  const pairH = stD * 2 + aisle;
  const bands = Math.max(1, Math.floor((R.ah - Mm(2) + aisle) / (pairH + aisle)));
  const gx0 = R.ax + (R.aw - cols * stW) / 2;
  const gy0 = R.ay + Mm(1);
  g.save();
  // 既有停車格白線（停車場原有劃線）
  g.strokeStyle = 'rgba(241,245,249,.55)';
  g.lineWidth = Math.max(1, Mm(0.12));
  for (let b = 0; b < bands; b++) {
    for (let r = 0; r < 2; r++) {
      const y = gy0 + b * (pairH + aisle) + (r ? stD + aisle : 0);
      g.beginPath();
      for (let c = 0; c <= cols; c++) {
        g.moveTo(gx0 + c * stW, y);
        g.lineTo(gx0 + c * stW, y + stD);
      }
      const backY = r ? y + stD : y;
      g.moveTo(gx0, backY);
      g.lineTo(gx0 + cols * stW, backY);
      g.stroke();
    }
  }
  // 大型車跨格：依車寬換算佔用格數
  const slots = [];
  for (let b = 0; b < bands; b++) for (let r = 0; r < 2; r++) slots.push({ b, r, c: 0 });
  let n = 0;
  for (const u of units) {
    const d = typeof tacVehDim === 'function' ? tacVehDim(u.code, ppm, 0, u) : [Mm(8), Mm(2.5)];
    const span = d[0] > stD * 1.15 ? 2 : 1; // 長車（>6.3 m）頭尾越線，以兩格寬停放留足開門空間
    const row = slots.find((sl) => sl.c + span <= cols);
    if (!row) break;
    const x = gx0 + (row.c + span / 2) * stW;
    const yTop = gy0 + row.b * (pairH + aisle) + (row.r ? stD + aisle : 0);
    const vy = row.r ? yTop + stD - d[0] / 2 + Mm(0.3) : yTop + d[0] / 2 - Mm(0.3);
    if (typeof tacVeh === 'function') {
      g.save();
      g.translate(x, vy);
      g.rotate(row.r ? -Math.PI / 2 : Math.PI / 2);
      tacVeh(g, u, T, d[0], d[1], 0);
      g.restore();
    }
    g.fillStyle = 'rgba(2,6,23,.78)';
    g.fillRect(x - span * stW * 0.5 + 1, row.r ? yTop + stD - 13 : yTop + 1, span * stW - 2, 12);
    g.fillStyle = '#fde68a';
    g.font = '700 9px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(u.cs, x, row.r ? yTop + stD - 7 : yTop + 7, span * stW + 8);
    if (hits)
      TAC.hits.push({
        t: 'hstn_stg',
        uid: u.id,
        x: x - (span * stW) / 2,
        y: Math.min(vy - d[0] / 2, yTop),
        w: span * stW,
        h: Math.max(d[0], stD),
      });
    row.c += span;
    n++;
  }
  g.restore();
  return n;
}

// 志工報到站：制式集結站模組（真實比例）＋排隊報到的待命志工
function tacHistDrawVolCheckin(g, R, V, T, B, ppm) {
  const Mm = (m) => m * ppm;
  const wm = Math.min(12, (R.aw / ppm) * 0.32);
  const wpx = Mm(wm),
    hpx = (wpx * 54) / 84;
  const mx = R.ax + R.aw - wpx / 2 - Mm(1.5),
    my = R.ay + R.ah - hpx / 2 - Mm(1.5);
  tacHistDrawModule(g, 'stage', mx, my, wm, T, B);
  // 待命志工於帳篷左側排隊（間距 0.9 m）、已派遣者以小計顯示
  const nQ = Math.min(18, V.pool || 0);
  const step = Math.max(8, Mm(0.9));
  for (let i = 0; i < nQ; i++) {
    const row = Math.floor(i / 9);
    const px = mx - wpx / 2 - Mm(1.2) - (i % 9) * step;
    const py = my + Mm(1.2) - row * Math.max(10, Mm(1.1)) + Math.sin(T * 2 + i) * 0.6;
    tacHistDrawVol2D(g, px, py, i % 3 === 0 ? 'haul' : i % 3 === 1 ? 'med' : 'pool', 0);
  }
  return { x: mx - wpx / 2, y: my - hpx / 2, w: wpx, h: hpx };
}

// 共駐其他站點的簡化實景（真實比例，淡化）
function tacHistDrawCoGhost(g, k, R, inc, T, B, ppm, sp) {
  const HS = inc.hist;
  const Mm = (m) => m * ppm;
  const cx = R.ax + R.aw / 2,
    cy = R.ay + R.ah / 2;
  g.save();
  g.globalAlpha = 0.82;
  if (k === 'lz') {
    tacHistDrawHelipad(g, cx, cy, ppm, (sp.police || 0) >= tacHistSpacePolNeed(sp));
    const heli = HS.lz && HS.lz.heli;
    if (heli && heli.st === 'landed') tacHistDrawHeli(g, cx, cy, Math.atan2(40, -60), ppm, T, 0.7, 0);
  } else if (k === 'stage') {
    const units = tacHistStageUnits(inc);
    const R2 = { ax: R.ax, ay: R.ay, aw: R.aw, ah: R.ah - Mm(10) };
    if (sp.ty === 'parking') tacHistDrawStagingLined(g, R2, units, T, ppm, true);
    else tacHistDrawStagingLoose(g, R2, units, T, ppm, null, true);
  } else {
    const modK = k === 'treat2' ? 'treat' : k === 'family' ? 'rehab' : k;
    const wm = tacHistFitW(TAC_HIST_STN_NEED_M[k] * 0.8 || 20, R);
    const [mx, my] = tacHistModPos(R, null, wm * ppm, (wm * ppm * 54) / 84);
    tacHistDrawModule(g, modK, mx, my, wm, T, B);
  }
  g.globalAlpha = 1;
  const m = tacHistStnMeta(k);
  const lbl = (m ? m.ic + ' ' + m.n : k) + '（點擊切換）';
  g.font = '700 10px ' + FONT;
  const tw = g.measureText(lbl).width + 12;
  g.fillStyle = 'rgba(15,23,42,.86)';
  scRR(g, cx - tw / 2, R.ay + Mm(1), tw, 18, 4);
  g.fill();
  g.fillStyle = '#e2e8f0';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(lbl, cx, R.ay + Mm(1) + 9);
  g.restore();
  TAC.hits.push({ t: 'hstn_co', k, x: cx - tw / 2, y: R.ay + Mm(1), w: tw, h: 18 });
}

// 繪製 2D 俯視人員小圓點（含地面落影、雙肩反光條與頭盔帽簷高光）
// 俯視人物（肩寬約 0.5 m；依目前比例尺縮放，但保留可辨識的最小尺寸）
// vest：反光背心底色（志工／義消），cap：true 為鴨舌帽（志工）而非頭盔
function tacHistDrawPerson2D(g, x, y, coatCol, helmetCol, ang, vest, cap) {
  const k = Math.max(0.6, Math.min(1, (TAC_HIST_PPM * 0.62) / 14));
  g.save();
  g.translate(x, y);
  g.rotate(ang || 0);
  g.scale(k, k);
  // 地面微落影
  g.fillStyle = 'rgba(0,0,0,.38)';
  g.beginPath();
  g.ellipse(1.2, 1.5, 6.8, 4.6, 0, 0, TAU);
  g.fill();
  // 雙臂
  g.fillStyle = coatCol;
  g.beginPath();
  g.ellipse(0, -5.6, 2.2, 1.7, 0, 0, TAU);
  g.ellipse(0, 5.6, 2.2, 1.7, 0, 0, TAU);
  g.fill();
  // 肩背制服
  scRR(g, -4.5, -6, 9, 12, 4);
  g.fill();
  if (vest) {
    // 反光背心（前後片＋兩道銀色反光條）
    g.fillStyle = vest;
    scRR(g, -4, -5.2, 8, 10.4, 3);
    g.fill();
    g.fillStyle = 'rgba(241,245,249,.9)';
    g.fillRect(-2.6, -5.2, 1.1, 10.4);
    g.fillRect(1.5, -5.2, 1.1, 10.4);
  } else {
    // 細微肩部反光飾條
    g.fillStyle = 'rgba(255,255,255,.26)';
    g.fillRect(-1.2, -5.2, 2.4, 2.2);
    g.fillRect(-1.2, 3, 2.4, 2.2);
  }
  // 頭盔／鴨舌帽
  g.fillStyle = helmetCol;
  g.beginPath();
  g.arc(0, 0, 3.6, 0, TAU);
  g.fill();
  if (cap) {
    // 帽簷朝前（+x）
    g.beginPath();
    g.ellipse(3.6, 0, 1.8, 2.6, 0, -Math.PI / 2, Math.PI / 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(15,23,42,.45)';
  g.lineWidth = 0.7;
  g.beginPath();
  g.arc(0, 0, 3.6, 0, TAU);
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,.35)';
  g.beginPath();
  g.arc(-1.1, -1.1, 1.3, 0, TAU);
  g.fill();
  g.restore();
}

// 志工俯視：義消（深藍制服＋螢光黃綠背心＋黃盔）、鳳凰志工（淺藍制服＋背心＋白帽）、照護／家屬接待志工（背心＋鴨舌帽）
const TAC_HIST_VOL_LOOK = {
  haul: ['#1e3a8a', '#facc15', '#bef264', false],
  med: ['#7dd3fc', '#f8fafc', '#bef264', true],
  rehab: ['#065f46', '#f8fafc', '#a3e635', true],
  family: ['#9d174d', '#fbcfe8', '#fda4af', true],
  pool: ['#334155', '#fde68a', '#bef264', true],
};
function tacHistDrawVol2D(g, x, y, role, ang) {
  const L = TAC_HIST_VOL_LOOK[role] || TAC_HIST_VOL_LOOK.pool;
  tacHistDrawPerson2D(g, x, y, L[0], L[1], ang, L[2], L[3]);
}

// 繪製 2D 俯視擔架／病床與躺臥患者＋旁側照護者（醫療站純視覺俯視圖，含擔架把手、點滴架與陰影細節）
function tacHistDrawBed2D(g, x, y, w, h, p, sevCol, isClinic, isSel, T) {
  g.save();
  // 床底落影
  g.fillStyle = 'rgba(0,0,0,.38)';
  scRR(g, x + 1.5, y + 2, w, h, 4);
  g.fill();
  // 擔架兩端鋁合金握把
  g.fillStyle = '#94a3b8';
  g.fillRect(x - 2.5, y + 3, 2.5, 2.2);
  g.fillRect(x - 2.5, y + h - 5.2, 2.5, 2.2);
  g.fillRect(x + w, y + 3, 2.5, 2.2);
  g.fillRect(x + w, y + h - 5.2, 2.5, 2.2);

  // 病床／擔架底座
  g.fillStyle = isClinic ? '#e2e8f0' : '#334155';
  scRR(g, x, y, w, h, 4);
  g.fill();
  g.strokeStyle = isSel ? '#38bdf8' : p ? sevCol : 'rgba(148,163,184,.35)';
  g.lineWidth = isSel ? 2.2 : p ? 1.5 : 1;
  g.stroke();

  // 枕頭
  g.fillStyle = isClinic ? '#cbd5e1' : '#475569';
  scRR(g, x + 3, y + 4, 7, h - 8, 2);
  g.fill();

  if (p) {
    // 躺臥傷患俯視人形（含保暖毛毯折線）
    g.fillStyle = sevCol;
    scRR(g, x + 13, y + 5, Math.max(12, w - 20), h - 10, 4);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.22)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(x + 17, y + 5.5);
    g.lineTo(x + 17, y + h - 5.5);
    g.stroke();
    g.fillStyle = '#fde68a';
    g.beginPath();
    g.arc(x + 9, y + h / 2, 4.2, 0, TAU);
    g.fill();

    // 若已穩傷或已配對併車，加上點滴架與輸液袋標記
    if (p.stabilized || p.treatProg > 0.6) {
      g.strokeStyle = '#94a3b8';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x + w - 4, y + 4);
      g.lineTo(x + w - 8, y + 8);
      g.stroke();
      g.fillStyle = '#38bdf8';
      g.beginPath();
      g.arc(x + w - 4, y + 4, 2.6, 0, TAU);
      g.fill();
    }
    if (p.pairId) {
      g.fillStyle = '#fbbf24';
      g.font = '700 8px ' + FONT;
      g.textAlign = 'right';
      g.textBaseline = 'bottom';
      g.fillText('P' + p.pairId, x + w - 2, y + h - 1);
    }

    // 生命值細微弧線條
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fillRect(x + 3, y + h - 3.5, w - 6, 2.5);
    g.fillStyle = p.hp < 0.35 ? '#ef4444' : p.hp < 0.65 ? '#f59e0b' : '#34d399';
    g.fillRect(x + 3, y + h - 3.5, Math.max(2, (w - 6) * Math.max(0, Math.min(1, p.hp))), 2.5);

    // 旁側照護者俯視動作（隨時間微動）
    const lean = Math.sin(T * 2.6 + p.id) * 1.8;
    tacHistDrawPerson2D(g, x + w * 0.55 + lean, y - 7, '#0f766e', p.sev === 'red' ? '#fecaca' : '#a7f3d0', Math.PI / 2);
  }
  g.restore();
}
