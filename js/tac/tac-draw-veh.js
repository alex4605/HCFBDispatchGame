// 戰術指揮繪製：各車種等比例俯視圖與車側警示燈（戰術畫面與戰略地圖／改裝預覽共用）
'use strict';
// 俯視消防／救護車輛（以實際像素長寬繪製、中心為原點、車頭朝 +x，等比例）
// mv：0~1 行駛中程度（駛入時頭燈亮、煞車燈隨停車變亮）
const TAC_VSTYLE = {
  11: 'pump',
  16: 'pump',
  57: 'pump',
  21: 'aerial',
  31: 'platform',
  61: 'tank',
  71: 'rescue',
  搜: 'rescue',
  75: 'fan',
  41: 'cmd',
  指: 'cmd',
  51: 'hazmat',
  91: 'amb',
  99: 'amb',
  95: 'bus',
  機: 'arff',
  履: 'robot',
  艇: 'boat',
  警: 'util',
  43: 'util4',
};
// 依真實車長寬比例換算俯視繪製尺寸，供戰略現場與地圖同步使用（支援 21/31 雲梯高度動態車長；exact=true 時嚴格等比例對齊道路標線）
function tacVehDim(code, scale, minW, u, exact) {
  const pv = code === '警' ? PV_T[pvOf(u)] : null;
  const vl = (pv && pv.len) || (u && u.vstats && u.vstats.ladLen) || TAC_VLEN[code] || 8;
  const vw = (pv && pv.wid) || TAC_VWID[code] || 2.5;
  if (exact) return [vl * scale, vw * scale];
  return [vl * scale, Math.max(vw * scale * 1.12, minW || 0)];
}
// 車輛底盤世代（Lv.0 訓練中心舊車與臨危受命的老車～Lv.3）
function tacVehLv(u) {
  const cfg = u && u.cfg && u.cfg.body ? u.cfg.body : null;
  return u && u.trainee
    ? 0
    : Math.max(0, Math.min(3, (u && u.vstats && u.vstats.chassisLv) ?? (cfg && cfg.chassis) ?? 1));
}
// 救護車（短車鼻廂型車）幾何：車鼻、前擋、駕駛室長度與右側滑門位置（車頭 +x、右側 +y）
function tacAmbGeo(L, lv) {
  const noseL = L * (lv === 0 ? 0.1 : lv === 1 ? 0.14 : 0.125),
    wsL = L * (lv === 0 ? 0.075 : 0.09),
    cabL = noseL + wsL + L * 0.12,
    cabX = L / 2 - cabL,
    sdL = L * 0.2; // 右側滑門寬（駕駛室正後方）
  return { noseL, wsL, cabL, cabX, sdX0: cabX - sdL - L * 0.01, sdL, nw: lv === 0 ? 0.72 : lv === 1 ? 0.6 : 0.64 };
}
// 救護車關閉中的尾門（車尾面：掀蓋式單片或對開式兩片）與右側滑門門縫
function tacAmbClosedDoors(g, L, W, lv, AG, kind) {
  const hl = L / 2,
    hw = W / 2,
    th = Math.max(1.4, W * 0.075);
  if (kind === 'lift') {
    // 掀蓋尾門：整片門板＋頂端鉸鏈線＋橫向大後窗＋兩側紅色反光條（無中央門縫）
    g.fillStyle = lv === 0 ? '#c9c5b9' : '#e8ecf1';
    g.fillRect(-hl, -hw * 0.9, th, hw * 1.8);
    g.fillStyle = '#1e293b';
    g.fillRect(-hl + th * 0.18, -hw * 0.62, th * 0.5, hw * 1.24);
    g.fillStyle = '#dc2626';
    g.fillRect(-hl, -hw * 0.9, th, hw * 0.2);
    g.fillRect(-hl, hw * 0.7, th, hw * 0.2);
    g.fillStyle = 'rgba(15,23,42,.55)';
    g.fillRect(-hl + th - 0.5, -hw * 0.9, 0.5, hw * 1.8);
  }
  // 尾門（對開式）：左右兩片門板＋中央門縫＋車窗＋紅色反光條
  for (const sy of kind === 'lift' ? [] : [-1, 1]) {
    const y0 = sy < 0 ? -hw * 0.9 : hw * 0.02;
    g.fillStyle = lv === 0 ? '#c9c5b9' : '#e8ecf1';
    g.fillRect(-hl, y0, th, hw * 0.88);
    g.fillStyle = '#1e293b';
    g.fillRect(-hl + th * 0.18, y0 + hw * 0.14, th * 0.5, hw * 0.44);
    g.fillStyle = '#dc2626';
    g.fillRect(-hl, sy < 0 ? y0 : y0 + hw * 0.7, th, hw * 0.16);
  }
  if (kind !== 'lift') {
    g.fillStyle = 'rgba(15,23,42,.6)';
    g.fillRect(-hl, -0.4, th, 0.8);
  }
  // 右側滑門：門縫、滑軌與把手
  g.strokeStyle = 'rgba(15,23,42,.55)';
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(AG.sdX0, hw - 0.3);
  g.lineTo(AG.sdX0, hw - W * 0.1);
  g.moveTo(AG.sdX0 + AG.sdL, hw - 0.3);
  g.lineTo(AG.sdX0 + AG.sdL, hw - W * 0.1);
  g.stroke();
  g.fillStyle = '#94a3b8';
  g.fillRect(AG.sdX0 - AG.sdL * 0.9, hw - Math.max(0.6, W * 0.025), AG.sdL * 0.9, Math.max(0.6, W * 0.025));
  g.fillStyle = '#334155';
  g.fillRect(AG.sdX0 + AG.sdL * 0.12, hw - W * 0.05, Math.max(1, AG.sdL * 0.1), W * 0.04);
}
// 不開警示燈的勤務狀態（與路況系統的不鳴笛車一致）
const TAC_LIGHT_OFF_ST = new Set(['idle', 'oos', 'back', 'dgo', 'duty', 'fill', 'filling']);
/** 這台車現在不開警示燈：不鳴笛的勤務，或在醫院停進暫停格之後 @param {any} u */
const tacLightOff = (u) => TAC_LIGHT_OFF_ST.has(u.st) || hospParked(u);
/** 現場室外的車：畫車，再依夜色與雨勢變暗、亮燈 */
function tacVehOut(g, u, T, L, W, mv) {
  tacVeh(g, u, T, L, W, mv);
  skyVeh(g, u, L, W, !tacLightOff(u));
}
function tacVeh(g, u, T, L, W, mv) {
  if (u.code === '警') {
    tacPvCar(g, u, T, L, W, mv);
    return;
  } // 警備車一律為民車外型（含改裝預覽、舊存檔車輛）
  const c = u.code,
    st = TAC_VSTYLE[c] || 'pump',
    hl = L / 2,
    hw = W / 2;
  const cfg = u.cfg && u.cfg.body ? u.cfg.body : null;
  const noLv = st === 'robot' || st === 'boat';
  const lv = noLv ? 1 : tacVehLv(u);
  const strobe = !!((u.vstats && u.vstats.strobe) || (cfg && cfg.light === 'strobe'));
  const rep = !!(
    (u.vstats && u.vstats.repeater) ||
    (cfg && (cfg.radio === 'repeater' || cfg.cmdradio === 'repeater' || cfg.cmdradio === 'dual_hi'))
  );
  const hiRep = !!(cfg && cfg.cmdradio === 'dual_hi');
  const satcom = !!((u.vstats && u.vstats.satcom) || (cfg && cfg.satcom === 'sat'));
  const auxGen = !!(
    (u.vstats && u.vstats.hasAuxGen) ||
    (u.cfg && u.cfg.items && u.cfg.items.some((it) => it.slot === 'auxgen' && it.tier !== 'none'))
  );
  const white = st === 'amb' || st === 'bus';
  // 底盤世代塗裝差異：Lv.0（訓練中心舊漆）→ Lv.1（傳統標準）→ Lv.2（電控現代雙色飾線）→ Lv.3（現代高頂流線旗艦）
  const red = lv === 0 ? '#964b41' : lv === 1 ? '#c8332c' : lv === 2 ? '#d12d26' : '#dc2626';
  const redD = lv === 0 ? '#763830' : lv === 1 ? '#9c2420' : lv === 2 ? '#991f1b' : '#8f1818';
  const arffCol = lv === 0 ? '#a89748' : lv === 1 ? '#d9c23a' : lv === 2 ? '#d4d936' : '#bef264';
  const body = white
    ? lv === 0
      ? '#d5d2c7'
      : lv === 1
        ? '#f2f2ec'
        : lv === 2
          ? '#f7f8fa'
          : '#ffffff'
    : st === 'arff'
      ? arffCol
      : red;
  // 救護車為短車鼻廂型車（Granvia／T5／T6 類）：車鼻引擎蓋＋斜前擋＋駕駛室車頂，後段為醫療艙
  const amb = st === 'amb',
    AG = tacAmbGeo(L, lv),
    noseL = amb ? AG.noseL : 0,
    wsL = amb ? AG.wsL : 0,
    vanXh = hl - noseL,
    vanXw = vanXh - wsL,
    vanNw = AG.nw;
  const cabL = amb ? AG.cabL : Math.min(L * (lv >= 3 ? 0.265 : lv === 0 ? 0.225 : 0.24), W * (lv >= 3 ? 1.24 : 1.15)),
    cabX = hl - cabL; // 駕駛艙長度（Lv.3 高頂流線略長）
  const cabR = lv === 0 ? W * 0.05 : lv === 1 ? W * 0.11 : lv === 2 ? W * 0.14 : W * 0.19;
  const R = (x, y, w, h, col) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  // 車頂警示燈位置：緊貼前擋風玻璃後方（各世代前擋深度不同），Lv.3 高頂導流脊改放在燈條後方不再互相重疊
  const wsK = lv === 0 ? 0.24 : lv === 1 ? 0.28 : lv === 2 ? 0.34 : 0.38,
    lbW = amb ? Math.max(2.4, L * 0.05) : Math.max(2.4, cabL * (strobe ? 0.13 : 0.16)),
    lbX = amb ? vanXw - lbW - L * 0.012 : hl - cabL * wsK - lbW - cabL * 0.05;
  // 救護車外型輪廓（車鼻收窄圓弧）
  const vanPath = () => {
    const rr = W * (lv === 0 ? 0.06 : 0.1);
    g.beginPath();
    g.moveTo(-hl + rr, -hw);
    g.lineTo(vanXh - noseL * 0.2, -hw);
    g.bezierCurveTo(vanXh + noseL * 0.5, -hw, hl, -hw * (vanNw + 0.3), hl, -hw * vanNw);
    g.lineTo(hl, hw * vanNw);
    g.bezierCurveTo(hl, hw * (vanNw + 0.3), vanXh + noseL * 0.5, hw, vanXh - noseL * 0.2, hw);
    g.lineTo(-hl + rr, hw);
    g.quadraticCurveTo(-hl, hw, -hl, hw - rr);
    g.lineTo(-hl, -hw + rr);
    g.quadraticCurveTo(-hl, -hw, -hl + rr, -hw);
    g.closePath();
  };
  // 陰影與輪胎（依車長 2～3 軸）
  g.fillStyle = 'rgba(0,0,0,.38)';
  scRR(g, -hl + 2, -hw + 2.5, L, W, cabR);
  g.fill();
  const ax = L > W * 4.2 ? [hl - cabL * 0.55, -hl + L * 0.28, -hl + L * 0.14] : [hl - cabL * 0.55, -hl + L * 0.2];
  g.fillStyle = '#0b0d10';
  for (const x of ax) {
    g.fillRect(x - W * 0.2, -hw - W * 0.06, W * 0.4, W * 0.14);
    g.fillRect(x - W * 0.2, hw - W * 0.08, W * 0.4, W * 0.14);
  }
  if (st === 'robot') {
    // 消防機器人：履帶＋水砲（不做 Lv.0~Lv.3 底盤差異，僅呈現選配模組細節）
    R(-hl, -hw, L, W * 0.26, '#1f2328');
    R(-hl, hw - W * 0.26, L, W * 0.26, '#1f2328');
    g.strokeStyle = '#4b5058';
    g.lineWidth = 1;
    for (let x = -hl + 2; x < hl; x += 3.5) {
      g.beginPath();
      g.moveTo(x, -hw);
      g.lineTo(x, -hw + W * 0.26);
      g.moveTo(x, hw);
      g.lineTo(x, hw - W * 0.26);
      g.stroke();
    }
    if (cfg && cfg.robofront === 'plow') {
      // 前掛液壓清障推鏟
      R(hl * 0.82, -hw * 0.92, L * 0.16, W * 0.92, '#d97706');
      R(hl * 0.92, -hw * 0.95, L * 0.08, W * 0.95, '#f59e0b');
    }
    R(-hl * 0.8, -hw * 0.5, L * 0.8, W * 0.5, '#c8332c');
    if (cfg && cfg.robofront === 'micro_mist') {
      // 前掛微型水霧排煙風扇
      g.fillStyle = '#0284c7';
      g.beginPath();
      g.arc(hl * 0.58, 0, W * 0.24, 0, TAU);
      g.fill();
      g.strokeStyle = '#bae6fd';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(hl * 0.58, 0, W * 0.16, 0, TAU);
      g.stroke();
    }
    g.fillStyle = '#3a3d44';
    g.beginPath();
    g.arc(0, 0, W * 0.22, 0, TAU);
    g.fill();
    R(0, -W * 0.05, hl * 0.95, W * 0.1, cfg && cfg.robonoz === 'cafs' ? '#38bdf8' : '#c9d0d8');
    if (cfg && cfg.robocomm === 'lidar_hop') {
      // 光達圓頂＋跳頻天線
      g.fillStyle = '#38bdf8';
      g.beginPath();
      g.arc(hl * 0.32, -hw * 0.32, W * 0.09, 0, TAU);
      g.fill();
      g.strokeStyle = '#e2e8f0';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(-hl * 0.6, hw * 0.34);
      g.lineTo(-hl * 0.92, hw * 0.52);
      g.stroke();
    }
    return;
  }
  if (st === 'boat') {
    // 救生艇＋拖車（不做 Lv.0~Lv.3 底盤差異）
    R(-hl, -W * 0.06, L * 0.2, W * 0.12, '#3a3d44');
    g.fillStyle = '#ea580c';
    g.beginPath();
    g.moveTo(-hl * 0.6, -hw);
    g.lineTo(hl * 0.5, -hw);
    g.quadraticCurveTo(hl, 0, hl * 0.5, hw);
    g.lineTo(-hl * 0.6, hw);
    g.closePath();
    g.fill();
    g.strokeStyle = '#7c2d12';
    g.lineWidth = W * 0.12;
    g.stroke();
    R(-hl * 0.3, -hw * 0.45, L * 0.35, W * 0.45, '#1e293b');
    R(-hl * 0.62, -W * 0.12, L * 0.06, W * 0.24, '#cbd5e1');
    return;
  }
  if (amb) {
    // 車身＋車鼻
    g.fillStyle = body;
    vanPath();
    g.fill();
    g.strokeStyle = lv >= 3 ? 'rgba(15,23,42,.55)' : 'rgba(0,0,0,.42)';
    g.lineWidth = lv >= 3 ? 0.95 : 0.8;
    g.stroke();
    g.save();
    vanPath();
    g.clip();
    // 引擎蓋陰影漸層（往前收斜）＋壓線
    const hg = g.createLinearGradient(vanXh, 0, hl, 0);
    hg.addColorStop(0, 'rgba(15,23,42,.03)');
    hg.addColorStop(1, 'rgba(15,23,42,.2)');
    g.fillStyle = hg;
    g.fillRect(vanXh, -hw, noseL + 1, W);
    g.strokeStyle = 'rgba(100,116,139,.4)';
    g.lineWidth = 0.6;
    g.beginPath();
    for (const sy of [-1, 1]) {
      g.moveTo(vanXh + noseL * 0.12, sy * hw * 0.42);
      g.lineTo(hl - noseL * 0.22, sy * hw * 0.3);
    }
    g.stroke();
    // Lv.3 引擎蓋上的 119（從車前方看是正的）
    const n119 = Math.min(noseL * 0.74, W * 0.34);
    if (lv >= 3 && n119 >= 3.5) {
      g.save();
      g.translate(vanXh + noseL * 0.4, 0);
      g.rotate(-Math.PI / 2);
      g.fillStyle = u.code === '99' ? '#0f766e' : '#dc2626';
      g.font = '900 ' + n119.toFixed(1) + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('119', 0, 0);
      g.restore();
    }
    // 水箱罩與車標
    const grW = Math.max(1, noseL * 0.09);
    R(hl - grW, -hw * vanNw * 0.6, grW, hw * vanNw * 1.2, lv === 0 ? '#3a3e44' : '#1f2937');
    if (lv >= 1) R(hl - grW * 1.6, -W * 0.04, grW * 0.7, W * 0.08, '#cbd5e1');
    // 頭燈（隨車鼻圓角）
    const hdC = lv >= 3 ? '#e0f2fe' : '#fff7d6';
    for (const sy of [-1, 1]) {
      g.fillStyle = hdC;
      g.beginPath();
      g.moveTo(hl - 0.4, sy * hw * vanNw * 0.66);
      g.lineTo(hl - 0.4, sy * hw * (vanNw + 0.04));
      g.lineTo(hl - noseL * 0.3, sy * hw * (vanNw + 0.26));
      g.lineTo(hl - noseL * 0.34, sy * hw * (vanNw + 0.12));
      g.closePath();
      g.fill();
    }
    g.restore();
    // 前擋風玻璃（往後收寬的梯形）
    g.fillStyle = lv === 0 ? '#24303c' : lv >= 3 ? '#0f1a28' : '#1b2733';
    g.beginPath();
    g.moveTo(vanXh, -hw * 0.8);
    g.lineTo(vanXh, hw * 0.8);
    g.lineTo(vanXw, hw * 0.9);
    g.lineTo(vanXw, -hw * 0.9);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(191,219,254,.3)';
    g.fillRect(vanXw + wsL * 0.3, -hw * 0.62, wsL * 0.22, W * 0.3);
    // 駕駛室車頂＋側窗
    const cabCol = lv === 0 ? '#c7c3b7' : lv === 1 ? '#e7e7e0' : lv === 2 ? '#eef2f6' : '#f8fafc';
    g.fillStyle = cabCol;
    scRR(g, cabX, -hw * 0.9, vanXw - cabX, hw * 1.8, W * 0.06);
    g.fill();
    R(cabX + (vanXw - cabX) * 0.15, -hw, (vanXw - cabX) * 0.7, W * 0.05, 'rgba(15,23,42,.45)');
    R(cabX + (vanXw - cabX) * 0.15, hw - W * 0.05, (vanXw - cabX) * 0.7, W * 0.05, 'rgba(15,23,42,.45)');
    // Lv.2～3 醫療艙高頂（FRP 加高車頂）
    if (lv >= 2) {
      g.fillStyle = lv >= 3 ? '#ffffff' : '#f8fafc';
      scRR(g, -hl + 1, -hw * 0.9, cabX + (vanXw - cabX) * 0.2 + hl - 1, hw * 1.8, W * (lv >= 3 ? 0.2 : 0.12));
      g.fill();
      g.strokeStyle = 'rgba(100,116,139,.5)';
      g.lineWidth = 0.7;
      g.stroke();
    }
    // 後照鏡
    for (const sy of [-1, 1]) R(vanXw + wsL * 0.05, sy < 0 ? -hw - W * 0.13 : hw, W * 0.13, W * 0.13, '#1f2937');
    if (lv === 0) {
      g.fillStyle = 'rgba(60,40,30,.22)';
      for (const [fx, fy, fw] of [
        [0.18, -0.7, 0.12],
        [0.5, 0.48, 0.16],
      ])
        g.fillRect(-hl + L * fx, hw * fy, L * fw, W * 0.08);
    }
  } else {
    // 車身主體
    g.fillStyle = body;
    scRR(g, -hl, -hw, L, W, cabR);
    g.fill();
    g.strokeStyle = lv >= 3 ? 'rgba(15,23,42,.55)' : 'rgba(0,0,0,.42)';
    g.lineWidth = lv >= 3 ? 0.95 : 0.8;
    g.stroke();
    // 駕駛艙（Lv.0 方正舊車頭 → Lv.1 標準 → Lv.2 雙色流線強化 → Lv.3 高頂流線＋立體導流脊＋大面積全景前擋）
    const cabCol = white
      ? lv === 0
        ? '#c7c3b7'
        : lv === 1
          ? '#e7e7e0'
          : lv === 2
            ? '#eef2f6'
            : '#f8fafc'
      : st === 'arff'
        ? lv === 0
          ? '#96863d'
          : lv >= 3
            ? '#a3e635'
            : '#c8b030'
        : redD;
    g.fillStyle = cabCol;
    scRR(g, cabX, -hw + 1, cabL - 1, W - 2, cabR * 0.85);
    g.fill();
    if (lv === 0) {
      g.fillStyle = '#24303c';
      g.fillRect(hl - cabL * 0.24, -hw * 0.74, cabL * 0.18, W * 0.74);
      R(cabX + cabL * 0.12, -hw * 0.68, cabL * 0.46, W * 0.68, 'rgba(0,0,0,.11)');
      R(hl - cabL * 0.4, -hw - W * 0.08, W * 0.12, W * 0.1, '#3a3e44');
      R(hl - cabL * 0.4, hw - W * 0.02, W * 0.12, W * 0.1, '#3a3e44');
      // 舊車漆面褪色與擦痕
      g.fillStyle = 'rgba(60,40,30,.22)';
      for (const [fx, fy, fw] of [
        [0.18, -0.7, 0.12],
        [0.5, 0.48, 0.16],
        [0.78, -0.2, 0.1],
      ])
        g.fillRect(-hl + L * fx, hw * fy, L * fw, W * 0.08);
    } else if (lv === 1) {
      g.fillStyle = '#1b2733';
      g.beginPath();
      g.moveTo(hl - cabL * 0.28, -hw * 0.82);
      g.lineTo(hl - 1.2, -hw * 0.7);
      g.lineTo(hl - 1.2, hw * 0.7);
      g.lineTo(hl - cabL * 0.28, hw * 0.82);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(180,210,235,.25)';
      g.fillRect(hl - cabL * 0.26, -hw * 0.6, cabL * 0.08, W * 0.3);
      R(hl - cabL * 0.4, -hw - W * 0.1, W * 0.14, W * 0.12, '#2a2f36');
      R(hl - cabL * 0.4, hw - W * 0.02, W * 0.14, W * 0.12, '#2a2f36');
    } else if (lv === 2) {
      g.fillStyle = '#162230';
      g.beginPath();
      g.moveTo(hl - cabL * 0.34, -hw * 0.85);
      g.lineTo(hl - 1, -hw * 0.7);
      g.lineTo(hl - 1, hw * 0.7);
      g.lineTo(hl - cabL * 0.34, hw * 0.85);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(186,230,253,.3)';
      g.fillRect(hl - cabL * 0.3, -hw * 0.64, cabL * 0.09, W * 0.36);
      R(cabX + cabL * 0.06, -hw * 0.62, cabL * 0.44, W * 0.08, white ? 'rgba(30,64,175,.28)' : 'rgba(255,255,255,.2)');
      R(cabX + cabL * 0.06, hw * 0.54, cabL * 0.44, W * 0.08, white ? 'rgba(30,64,175,.28)' : 'rgba(255,255,255,.2)');
      if (!white) R(lbX - cabL * 0.12, -hw + 1.2, Math.max(1, cabL * 0.06), W - 2.4, 'rgba(255,255,255,.5)'); // 電控世代車頂白色識別橫帶
      R(hl - cabL * 0.42, -hw - W * 0.12, W * 0.16, W * 0.13, '#1f2937');
      R(hl - cabL * 0.42, hw - W * 0.01, W * 0.16, W * 0.13, '#1f2937');
    } else {
      g.fillStyle = white ? '#e2e8f0' : st === 'arff' ? '#84cc16' : '#b91c1c';
      const podW = Math.max(cabL * 0.2, lbX - cabL * 0.05 - (cabX + cabL * 0.06));
      scRR(g, cabX + cabL * 0.06, -hw * 0.76, podW, W * 0.76, cabR * 0.65);
      g.fill();
      g.strokeStyle = white ? 'rgba(100,116,139,.45)' : 'rgba(254,202,202,.42)';
      g.lineWidth = 0.8;
      g.stroke();
      R(cabX + cabL * 0.12, -hw * 0.46, podW - cabL * 0.12, W * 0.06, 'rgba(255,255,255,.35)');
      R(cabX + cabL * 0.12, hw * 0.4, podW - cabL * 0.12, W * 0.06, 'rgba(255,255,255,.35)');
      // 高頂四角 LED 照明燈
      for (const fy of [-hw * 0.62, hw * 0.62 - W * 0.1])
        R(cabX + cabL * 0.1, fy, Math.max(1, W * 0.08), Math.max(1, W * 0.1), '#f8fafc');
      g.fillStyle = '#0f1a28';
      g.beginPath();
      g.moveTo(hl - cabL * 0.38, -hw * 0.88);
      g.quadraticCurveTo(hl - 0.6, -hw * 0.74, hl - 0.8, -hw * 0.58);
      g.lineTo(hl - 0.8, hw * 0.58);
      g.quadraticCurveTo(hl - 0.6, hw * 0.74, hl - cabL * 0.38, hw * 0.88);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(191,219,254,.36)';
      g.fillRect(hl - cabL * 0.33, -hw * 0.68, cabL * 0.09, W * 0.42);
      g.fillStyle = 'rgba(255,255,255,.2)';
      g.fillRect(hl - cabL * 0.2, -hw * 0.6, cabL * 0.04, W * 0.26);
      R(hl - cabL * 0.44, -hw - W * 0.14, W * 0.18, W * 0.14, '#111827');
      R(hl - cabL * 0.44, hw, W * 0.18, W * 0.14, '#111827');
      R(hl - cabL * 0.4, -hw - W * 0.13, W * 0.1, W * 0.04, '#94a3b8');
      R(hl - cabL * 0.4, hw + W * 0.09, W * 0.1, W * 0.04, '#94a3b8');
    }
  }
  // 車身（後段設備區）
  const x0 = -hl + 1.5,
    bl = cabX - x0 - 1.5;
  // 車身後段設備區與各車種專屬外觀（tac-draw-veh-body.js）
  tacVehBody(g, u, T, L, W, {
    AG,
    R,
    amb,
    bl,
    c,
    cabL,
    cabX,
    cfg,
    hl,
    hw,
    lv,
    red,
    satcom,
    st,
    x0,
    look: tacVehLook(u),
  });
  // 外掛小型發電機（獨立於底盤等級）
  if (auxGen && bl > W * 0.5) {
    R(x0 + bl * 0.03, hw * 0.52, Math.max(3, bl * 0.12), W * 0.22, '#d97706');
    g.strokeStyle = '#111827';
    g.lineWidth = 0.6;
    g.strokeRect(x0 + bl * 0.03, hw * 0.52, Math.max(3, bl * 0.12), W * 0.22);
  }
  // 數位無線電中繼台天線（獨立於底盤等級；雙頻高功率顯示雙天線）
  if (rep) {
    const rx = cabX + cabL * 0.1,
      ry = -hw * 0.46;
    g.fillStyle = '#e2e8f0';
    g.beginPath();
    g.arc(rx, ry, Math.max(1.4, W * 0.09), 0, TAU);
    g.fill();
    g.strokeStyle = '#0ea5e9';
    g.lineWidth = 0.8;
    g.stroke();
    g.strokeStyle = '#f8fafc';
    g.lineWidth = 0.9;
    g.beginPath();
    g.moveTo(rx, ry);
    g.lineTo(rx - W * 0.18, ry - W * 0.26);
    g.stroke();
    if (hiRep) {
      const ry2 = hw * 0.46;
      g.fillStyle = '#e2e8f0';
      g.beginPath();
      g.arc(rx, ry2, Math.max(1.4, W * 0.09), 0, TAU);
      g.fill();
      g.strokeStyle = '#38bdf8';
      g.lineWidth = 0.8;
      g.stroke();
      g.strokeStyle = '#f8fafc';
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(rx, ry2);
      g.lineTo(rx - W * 0.18, ry2 + W * 0.26);
      g.stroke();
    }
  }
  // 車頂警示燈（傳統燈具一律紅色主視覺；改裝「高亮度矩陣爆閃燈」後才加入藍色與白色）
  const bx = lbX,
    bw = lbW,
    bc = bx + bw / 2,
    lOff = tacLightOff(u); // 在隊待命、報停、返隊、公務、補水途中與在醫院清消：警示燈不亮
  const emsL = amb || st === 'bus',
    LT = tacLightClock(); // 警示燈以現實時間閃爍，不受戰術慢放倍率影響
  if (!strobe && lv === 0) {
    // Lv.0 舊式雙紅色旋轉燈罩（左右兩顆，光束輪流掃過）
    const rr = Math.max(1.4, Math.min(W * 0.13, cabL * 0.12));
    for (const sy of [-1, 1]) {
      const cy = sy * hw * 0.48,
        a0 = LT * 7 + u.id + (sy > 0 ? Math.PI : 0);
      if (!lOff) {
        const gr = g.createRadialGradient(bc, cy, 0, bc, cy, W * 0.75);
        gr.addColorStop(0, 'rgba(255,48,40,.3)');
        gr.addColorStop(1, 'rgba(255,48,40,0)');
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(bc, cy);
        g.arc(bc, cy, W * 0.75, a0 - 0.45, a0 + 0.45);
        g.closePath();
        g.fill();
      }
      g.fillStyle = '#3b1111';
      g.beginPath();
      g.arc(bc, cy, rr + 0.5, 0, TAU);
      g.fill();
      g.fillStyle = lOff ? '#7a1c1c' : '#e11d1d';
      g.beginPath();
      g.arc(bc, cy, rr, 0, TAU);
      g.fill();
      if (!lOff) g.fillStyle = 'rgba(255,220,210,.85)';
      else g.fillStyle = 'rgba(0,0,0,0)';
      g.beginPath();
      g.arc(bc + Math.cos(a0) * rr * 0.45, cy + Math.sin(a0) * rr * 0.45, rr * 0.38, 0, TAU);
      g.fill();
    }
  } else {
    // Lv.1～3 分段燈條與 LED 爆閃燈：依車種（消防／救護）套用各自的閃爍序列
    const lp = tacLightPat(emsL, lv, strobe, LT + u.id * 0.37, vehFlashMode(u));
    tacLightBar(g, bx, bw, hw, W, lp, lOff, strobe, lv);
    // 救護車車前（水箱罩）LED 燈：左右同步
    if (amb) {
      const fOn = !lOff && lp.front,
        fx = hl - Math.max(1.6, noseL * 0.2),
        fh = Math.max(1, W * 0.09);
      for (const sy of [-1, 1]) {
        const fy = sy * hw * vanNw * 0.42;
        g.fillStyle = fOn ? (strobe ? '#ffffff' : '#ff2d26') : '#5b1414';
        g.fillRect(fx, fy - fh / 2, Math.max(1, noseL * 0.1), fh);
        if (fOn) {
          const gl = g.createRadialGradient(hl, fy, 0, hl, fy, W * 0.7);
          gl.addColorStop(0, strobe ? 'rgba(255,255,255,.4)' : 'rgba(255,45,38,.34)');
          gl.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gl;
          g.beginPath();
          g.arc(hl, fy, W * 0.7, 0, TAU);
          g.fill();
        }
      }
    }
  }
  // 車側警示燈（傳統：紅色；爆閃：紅藍交替＋白色光芯）
  // 救護車：左右同步閃、爆閃為紅白；消防車爆閃：紅藍夾雜白光插閃
  if (!lOff)
    tacSideLights(
      g,
      [amb ? cabX + (vanXw - cabX) * 0.3 : hl - cabL * 0.18, x0 + bl * 0.5, -hl + W * 0.14],
      hw,
      W,
      LT * (strobe ? 6.5 : 3.2) + u.id * 0.37,
      strobe ? (emsL ? '#ffffff' : '#2f6bff') : null,
      strobe,
      { sync: emsL, white: strobe && !emsL },
    );
  // 頭燈（駛入中）與煞車燈（減速時）
  if (mv > 0) {
    const hg = g.createRadialGradient(hl, 0, 0, hl, 0, W * 1.6);
    hg.addColorStop(0, 'rgba(255,250,220,' + (0.35 * mv).toFixed(2) + ')');
    hg.addColorStop(1, 'rgba(255,250,220,0)');
    g.fillStyle = hg;
    g.beginPath();
    g.moveTo(hl, -hw * 0.7);
    g.lineTo(hl + W * 1.6, -hw * 1.4);
    g.lineTo(hl + W * 1.6, hw * 1.4);
    g.lineTo(hl, hw * 0.7);
    g.closePath();
    g.fill();
  }
  if (!amb) {
    const hdCol = lv >= 3 ? '#e0f2fe' : '#fff7d6';
    R(hl - 1.2, -hw * 0.85, 1.2, W * 0.18, hdCol);
    R(hl - 1.2, hw * 0.67, 1.2, W * 0.18, hdCol);
  }
  const br = mv > 0 ? '#ff2d20' : '#7f1d1d';
  R(-hl, -hw * 0.85, 1.4, W * 0.18, br);
  R(-hl, hw * 0.67, 1.4, W * 0.18, br);
  if (mv > 0) {
    g.fillStyle = 'rgba(255,45,32,' + (0.3 * mv).toFixed(2) + ')';
    g.beginPath();
    g.arc(-hl, -hw * 0.75, W * 0.35, 0, TAU);
    g.arc(-hl, hw * 0.75, W * 0.35, 0, TAU);
    g.fill();
  }
}
