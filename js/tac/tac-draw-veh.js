// 戰術指揮繪製：各車種等比例俯視圖與車側警示燈（戰術畫面與戰略地圖／改裝預覽共用）
'use strict';
// 俯視消防／救護車輛（以實際像素長寬繪製、中心為原點、車頭朝 +x，不再非等比縮放）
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
  const pv = code === '警' && typeof PV_T !== 'undefined' ? PV_T[pvOf(u)] : null;
  const vl =
    (pv && pv.len) || (u && u.vstats && u.vstats.ladLen) || (typeof TAC_VLEN !== 'undefined' && TAC_VLEN[code]) || 8;
  const vw = (pv && pv.wid) || (typeof TAC_VWID !== 'undefined' && TAC_VWID[code]) || 2.5;
  if (exact) return [vl * scale, vw * scale];
  return [vl * scale, Math.max(vw * scale * 1.12, minW || 0)];
}
// 車輛底盤世代（Lv.0 訓練中心舊車～Lv.3）
function tacVehLv(u) {
  const cfg = u && u.cfg && u.cfg.body ? u.cfg.body : null;
  return u && u.trainee
    ? 0
    : Math.max(1, Math.min(3, (u && u.vstats && u.vstats.chassisLv) || (cfg && cfg.chassis) || 1));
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
  const reflect = (y) => {
    if (lv === 0) {
      R(x0, y, bl, Math.max(1, W * 0.05), 'rgba(235,226,196,.48)');
    } else if (lv === 1) {
      R(x0, y, bl, Math.max(1, W * 0.06), '#f3d34a');
    } else if (lv === 2) {
      R(x0, y, bl, Math.max(1.1, W * 0.065), '#facc15');
      R(x0, y + (y < 0 ? W * 0.06 : -W * 0.04), bl, Math.max(0.8, W * 0.03), 'rgba(248,250,252,.78)');
    } else {
      R(x0, y, bl, Math.max(1.2, W * 0.075), '#bef264');
      R(x0, y + (y < 0 ? W * 0.07 : -W * 0.04), bl, Math.max(0.8, W * 0.035), '#f8fafc');
    }
  };
  const rollups = (n) => {
    g.strokeStyle = lv >= 2 ? 'rgba(15,23,42,.38)' : 'rgba(0,0,0,.28)';
    g.lineWidth = 0.8;
    for (let i = 1; i < n; i++) {
      const x = x0 + (bl * i) / n;
      g.beginPath();
      g.moveTo(x, -hw);
      g.lineTo(x, -hw + W * 0.1);
      g.moveTo(x, hw);
      g.lineTo(x, hw - W * 0.1);
      g.stroke();
    }
  };
  const ry0 = -hw + W * 0.1,
    rh = W * 0.8;
  const silver = () => {
    const gr = g.createLinearGradient(0, ry0, 0, ry0 + rh);
    gr.addColorStop(0, lv === 0 ? '#9a9a92' : lv >= 3 ? '#d2d8e0' : '#c3c8ce');
    gr.addColorStop(0.5, lv === 0 ? '#b5b5ad' : lv >= 3 ? '#eef2f6' : '#e1e4e8');
    gr.addColorStop(1, lv === 0 ? '#909088' : lv >= 3 ? '#bec6d0' : '#b4bac1');
    g.fillStyle = gr;
    g.fillRect(x0, ry0, bl, rh);
    g.strokeStyle = lv >= 3 ? 'rgba(30,41,59,.45)' : 'rgba(0,0,0,.35)';
    g.lineWidth = 0.7;
    g.strokeRect(x0, ry0, bl, rh);
    g.strokeStyle = 'rgba(90,96,104,.28)';
    g.lineWidth = 0.6;
    g.beginPath();
    const d = Math.max(2.5, W * 0.13);
    for (let x = x0 + d * 0.5, i = 0; x < x0 + bl; x += d, i++)
      for (let y = ry0 + d * 0.5 + (i % 2) * d * 0.5; y < ry0 + rh; y += d) {
        g.moveTo(x - d * 0.18, y - d * 0.12);
        g.lineTo(x + d * 0.18, y + d * 0.12);
      }
    g.stroke();
  };
  const suction = (xa, xb, y) => {
    const h = W * 0.115;
    g.fillStyle = '#16181b';
    scRR(g, xa, y - h / 2, xb - xa, h, h / 2);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.16)';
    g.lineWidth = 0.6;
    g.beginPath();
    for (let x = xa + 2; x < xb - 1; x += Math.max(1.6, W * 0.08)) {
      g.moveTo(x, y - h / 2 + 0.5);
      g.lineTo(x, y + h / 2 - 0.5);
    }
    g.stroke();
    R(xa - W * 0.04, y - h * 0.55, W * 0.07, h * 1.1, '#8a9099');
    R(xb - W * 0.03, y - h * 0.55, W * 0.07, h * 1.1, '#8a9099');
  };
  const monitor = (x, y) => {
    g.fillStyle = '#2b2e34';
    g.beginPath();
    g.arc(x, y, W * 0.13, 0, TAU);
    g.fill();
    g.strokeStyle = '#9aa3ad';
    g.lineWidth = 0.7;
    g.stroke();
    R(x, y - W * 0.035, W * 0.36, W * 0.07, '#d4d8dc');
    R(x + W * 0.32, y - W * 0.055, W * 0.07, W * 0.11, '#a7aeb7');
  };
  const ladder = (xa, xb, y, h) => {
    for (const [a, b, o] of [
      [xa, xb - (xb - xa) * 0.18, 0],
      [xa + (xb - xa) * 0.18, xb, h * 0.18],
    ]) {
      g.strokeStyle = lv === 0 ? '#8c8c86' : '#5d646d';
      g.lineWidth = Math.max(0.8, W * 0.04);
      g.beginPath();
      g.moveTo(a, y - h / 2 + o);
      g.lineTo(b, y - h / 2 + o);
      g.moveTo(a, y + h / 2 + o - h * 0.18);
      g.lineTo(b, y + h / 2 + o - h * 0.18);
      for (let x = a + 1.5; x < b; x += Math.max(2.2, W * 0.16)) {
        g.moveTo(x, y - h / 2 + o);
        g.lineTo(x, y + h / 2 + o - h * 0.18);
      }
      g.stroke();
    }
  };
  const box = (x, y, w, h) => {
    g.fillStyle = lv === 0 ? '#7a7a74' : lv >= 3 ? '#475569' : '#6b7280';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(0,0,0,.45)';
    g.lineWidth = 0.7;
    g.strokeRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,.2)';
    g.fillRect(x + w * 0.1, y + h * 0.15, w * 0.8, Math.max(0.6, h * 0.12));
  };
  const drawWinch = (isElec) => {
    R(hl - 0.5, -W * 0.2, W * 0.16, W * 0.4, isElec ? '#1e293b' : '#1f2328');
    g.strokeStyle = isElec ? '#38bdf8' : '#9aa3ad';
    g.lineWidth = 0.85;
    g.beginPath();
    for (let k = 1; k < 4; k++) {
      g.moveTo(hl + W * 0.04 * k, -W * 0.18);
      g.lineTo(hl + W * 0.04 * k, W * 0.18);
    }
    g.stroke();
    R(hl + W * 0.15, -W * 0.03, W * 0.08, W * 0.06, isElec ? '#facc15' : '#c9a227');
  };
  if (st === 'pump') {
    rollups(4);
    reflect(-hw + W * 0.03);
    reflect(hw - W * 0.09);
    silver();
    ladder(x0 + bl * 0.05, x0 + bl * 0.99, hw * 0.53, W * 0.28);
    suction(x0 + bl * 0.12, x0 + bl * 0.8, -hw * 0.66);
    suction(x0 + bl * 0.12, x0 + bl * 0.8, -hw * 0.34);
    box(x0 + bl * 0.06, -hw * 0.15, bl * 0.3, W * 0.18);
    monitor(x0 + bl * 0.62, -hw * 0.04);
    const fMode = (cfg && (cfg.foam || cfg.foam57)) || (u.cafs ? 'cafs' : c === '57' ? 'cafs' : 'none');
    if (fMode === 'cafs' || fMode === 'cafs_hi' || fMode === 'foam') {
      g.fillStyle = fMode === 'cafs_hi' ? '#34d399' : fMode === 'cafs' ? '#38bdf8' : '#facc15';
      g.font = '700 ' + Math.max(4.8, W * 0.17).toFixed(1) + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(fMode === 'cafs_hi' ? 'CAFS+' : fMode === 'cafs' ? 'CAFS' : '泡沫', x0 + bl * 0.21, -hw * 0.06);
    }
  } else if (st === 'aerial' || st === 'platform') {
    reflect(-hw + W * 0.03);
    reflect(hw - W * 0.09);
    silver();
    const tx = x0 + bl * 0.18;
    g.fillStyle = lv >= 3 ? '#334155' : '#4b5058';
    g.beginPath();
    g.arc(tx, 0, W * 0.33, 0, TAU);
    g.fill();
    const lw = W * 0.42;
    R(tx, -lw / 2, hl - tx - cabL * 0.25, lw, 'rgba(0,0,0,.3)');
    // 戰術現場架設中：腳架伸出、梯身離開梯床（升起的梯身在 tac-draw.js 依現場座標繪製）
    const le = typeof tacLadExt === 'function' ? tacLadExt(u) : -1,
      jk = le < 0 ? 0 : Math.min(1, 0.25 + le / 0.15),
      raised = le >= 0.15;
    const rungSp = Math.max(2.6, W * (cfg && (cfg.lad21 === '50' || cfg.lad31 === '70') ? 0.14 : 0.18));
    g.strokeStyle = lv === 0 ? '#b5b0a2' : lv >= 3 ? '#f8fafc' : '#e6e2d6';
    g.lineWidth = 1.2;
    g.beginPath();
    if (raised) {
      // 梯床淨空：只剩梯托支架
      g.strokeStyle = '#6b7280';
      for (const x of [tx + (hl - tx) * 0.45, hl - cabL * 0.3]) {
        g.moveTo(x, -lw / 2);
        g.lineTo(x, lw / 2);
      }
    } else {
      g.moveTo(tx, -lw / 2);
      g.lineTo(hl - cabL * 0.25, -lw / 2);
      g.moveTo(tx, lw / 2);
      g.lineTo(hl - cabL * 0.25, lw / 2);
      for (let x = tx + 3; x < hl - cabL * 0.25; x += rungSp) {
        g.moveTo(x, -lw / 2);
        g.lineTo(x, lw / 2);
      }
    }
    g.stroke();
    if (st === 'platform' && !raised) {
      g.fillStyle = lv >= 3 ? '#e2e8f0' : '#f3f4f6';
      g.fillRect(hl - cabL * 0.3, -lw * 0.75, W * 0.4, lw * 1.5);
      g.strokeStyle = '#475569';
      g.strokeRect(hl - cabL * 0.3, -lw * 0.75, W * 0.4, lw * 1.5);
    }
    if (cfg && cfg.ladnozzle === 'curtain') {
      g.fillStyle = '#38bdf8';
      g.beginPath();
      g.arc(hl - cabL * 0.25, -lw * 0.45, W * 0.07, 0, TAU);
      g.arc(hl - cabL * 0.25, lw * 0.45, W * 0.07, 0, TAU);
      g.fill();
    }
    const stabCol = lv >= 3 ? '#bef264' : '#f3d34a';
    for (const sx of [x0 + bl * 0.05, x0 + bl * 0.75])
      for (const sy of [-1, 1]) {
        if (jk > 0) {
          // 腳架伸出：橫梁往外推、千斤頂落地墊板（黃黑警示）
          const ex = W * 0.62 * jk;
          R(sx + W * 0.06, sy > 0 ? hw - 1 : -hw - ex + 1, W * 0.08, ex, '#9ca3af');
          const py = sy > 0 ? hw - 1 + ex - W * 0.06 : -hw - ex - W * 0.06 + 1;
          R(sx - W * 0.04, py, W * 0.28, W * 0.2, '#1f2937');
          R(sx - W * 0.02, py + W * 0.02, W * 0.24, W * 0.16, stabCol);
          g.fillStyle = '#111827';
          g.fillRect(sx + W * 0.06, py + W * 0.02, W * 0.05, W * 0.16);
        } else R(sx, sy > 0 ? hw - 1 : -hw - W * 0.12 + 1, W * 0.2, W * 0.12, stabCol);
      }
    const ladH = (u.vstats && u.vstats.ladH) || (cfg && +(cfg.lad21 || cfg.lad31)) || 0;
    if (ladH && W >= 18) {
      g.fillStyle = '#f8fafc';
      g.font = '700 ' + Math.max(4.6, W * 0.16).toFixed(1) + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(ladH + 'm', tx, 0);
    }
  } else if (st === 'tank') {
    rollups(3);
    reflect(-hw + W * 0.03);
    reflect(hw - W * 0.09);
    silver();
    suction(x0 + bl * 0.08, x0 + bl * 0.7, -hw * 0.66);
    suction(x0 + bl * 0.08, x0 + bl * 0.7, -hw * 0.34);
    for (const mx of [x0 + bl * 0.2, x0 + bl * 0.48]) {
      g.fillStyle = lv >= 3 ? '#334155' : '#4b5058';
      g.beginPath();
      g.arc(mx, hw * 0.42, W * 0.13, 0, TAU);
      g.fill();
      g.strokeStyle = '#9aa3ad';
      g.lineWidth = 0.7;
      g.stroke();
    }
    box(x0 + bl * 0.62, hw * 0.18, bl * 0.2, W * 0.26);
    if (cfg && cfg.subpump61 === 'elec') {
      R(x0 + bl * 0.65, hw * 0.24, bl * 0.12, W * 0.14, '#0ea5e9');
    }
    monitor(x0 + bl * 0.82, -hw * 0.1);
  } else if (st === 'rescue') {
    rollups(5);
    reflect(-hw + W * 0.03);
    reflect(hw - W * 0.09);
    const elecW = !!(cfg && cfg.winch === 'elec');
    if (c === '搜') {
      silver();
      R(x0, -hw * 0.14, bl, W * 0.14, lv === 0 ? '#b45309' : lv >= 3 ? '#fb923c' : '#f97316');
      box(x0 + bl * 0.08, -hw * 0.68, bl * 0.36, W * 0.34);
      box(x0 + bl * 0.52, -hw * 0.68, bl * 0.34, W * 0.34);
      // USAR 無人機停機坪標記
      if (u.cfg && u.cfg.items && u.cfg.items.some((it) => it.slot === 'drone' && it.tier !== 'none')) {
        g.strokeStyle = '#38bdf8';
        g.lineWidth = 0.8;
        g.strokeRect(x0 + bl * 0.1, hw * 0.22, bl * 0.24, W * 0.38);
        g.fillStyle = '#38bdf8';
        g.font = '700 ' + Math.max(4.5, W * 0.16).toFixed(1) + 'px ' + FONT;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('H', x0 + bl * 0.22, hw * 0.41);
      }
      drawWinch(elecW);
    } else {
      silver();
      g.fillStyle = '#111317';
      g.beginPath();
      g.arc(x0 + W * 0.16, -hw * 0.62, W * 0.13, 0, TAU);
      g.fill();
      R(x0 + W * 0.1, -hw * 0.68, W * 0.12, hw * 1.36, '#16181b');
      R(x0 + W * 0.12, hw * 0.62, W * 0.08, W * 0.08, '#f3d34a');
      drawWinch(elecW);
      for (let i = 0; i < 3; i++)
        box(x0 + W * 0.35 + i * (bl - W * 0.4) * 0.31, -hw * 0.62, (bl - W * 0.4) * 0.27, W * 0.34);
    }
    // 71 / 搜 空壓機艙（電動／數位空壓機加上散熱鰭片與數位指示燈）
    const cp = cfg && cfg.comp ? cfg.comp : 'mech';
    if (cp !== 'mech') {
      const cx2 = x0 + W * 0.38,
        cw2 = (bl - W * 0.4) * 0.38;
      R(cx2, hw * 0.14, cw2, W * 0.28, cp === 'digital' ? '#1e293b' : '#334155');
      g.strokeStyle = 'rgba(148,163,184,.5)';
      g.lineWidth = 0.6;
      g.strokeRect(cx2, hw * 0.14, cw2, W * 0.28);
      if (cp === 'digital') {
        R(cx2 + cw2 * 0.18, hw * 0.22, cw2 * 0.26, W * 0.1, '#38bdf8');
      }
    }
    g.fillStyle = '#e5e7eb';
    g.beginPath();
    g.arc(x0 + bl * 0.74, hw * 0.45, W * 0.12, 0, TAU);
    g.fill();
    g.strokeStyle = '#64748b';
    g.lineWidth = 1;
    g.stroke();
  } else if (st === 'fan') {
    rollups(3);
    reflect(-hw + W * 0.04);
    reflect(hw - W * 0.1);
    silver();
    const fMode = (cfg && cfg.fan75) || 'std';
    if (fMode === 'mistcannon') {
      // 水霧排煙砲：大型旋轉砲座＋錐形水霧砲筒＋藍色噴霧環
      const fx = x0 + bl * 0.42,
        fr = W * 0.34;
      g.fillStyle = '#1e293b';
      g.beginPath();
      g.arc(fx, 0, fr, 0, TAU);
      g.fill();
      g.strokeStyle = '#94a3b8';
      g.lineWidth = 1;
      g.stroke();
      g.fillStyle = '#334155';
      g.beginPath();
      g.moveTo(fx - fr * 0.4, -W * 0.24);
      g.lineTo(fx + bl * 0.42, -W * 0.16);
      g.lineTo(fx + bl * 0.42, W * 0.16);
      g.lineTo(fx - fr * 0.4, W * 0.24);
      g.closePath();
      g.fill();
      g.strokeStyle = '#38bdf8';
      g.lineWidth = 1.1;
      g.beginPath();
      g.moveTo(fx + bl * 0.42, -W * 0.17);
      g.lineTo(fx + bl * 0.42, W * 0.17);
      g.stroke();
      g.fillStyle = '#38bdf8';
      g.beginPath();
      g.arc(fx, 0, W * 0.1, 0, TAU);
      g.fill();
    } else if (fMode === 'hiflow') {
      // 高風量排煙機：前後雙大型渦輪風鼓
      for (const ox of [x0 + bl * 0.26, x0 + bl * 0.64]) {
        const fr = W * 0.3;
        g.fillStyle = '#1f2937';
        g.beginPath();
        g.arc(ox, 0, fr, 0, TAU);
        g.fill();
        g.strokeStyle = '#cbd5e1';
        g.lineWidth = 0.9;
        g.stroke();
        g.strokeStyle = '#e2e8f0';
        g.lineWidth = 1.2;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * TAU) / 6 + T * 9;
          g.moveTo(ox, 0);
          g.lineTo(ox + Math.cos(a) * fr * 0.84, Math.sin(a) * fr * 0.84);
        }
        g.stroke();
      }
    } else {
      // 標準車載排煙機：單圓風扇
      const fx = x0 + bl * 0.35,
        fr = W * 0.36;
      g.fillStyle = '#2a2d33';
      g.beginPath();
      g.arc(fx, 0, fr, 0, TAU);
      g.fill();
      g.strokeStyle = '#9aa3ad';
      g.lineWidth = 1;
      g.stroke();
      g.strokeStyle = '#c9d0d8';
      g.lineWidth = 1.4;
      g.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = (k * TAU) / 5 + T * 7;
        g.moveTo(fx, 0);
        g.lineTo(fx + Math.cos(a) * fr * 0.88, Math.sin(a) * fr * 0.88);
      }
      g.stroke();
    }
  } else if (st === 'cmd') {
    reflect(-hw + W * 0.03);
    reflect(hw - W * 0.1);
    R(x0 + bl * 0.08, -hw * 0.62, bl * 0.78, W * 0.62, lv >= 3 ? 'rgba(15,23,42,.36)' : 'rgba(0,0,0,.2)');
    if (c === '指') {
      rollups(3);
      silver();
      R(x0 + bl * 0.08, -hw * 0.58, bl * 0.78, W * 0.58, lv >= 3 ? 'rgba(30,41,59,.45)' : 'rgba(15,23,42,.28)');
    }
    g.strokeStyle = '#d4d8dc';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x0 + bl * 0.2, -hw * 0.4);
    g.lineTo(x0 + bl * 0.2, -hw * 0.4 - W * 0.3);
    g.moveTo(x0 + bl * 0.3, hw * 0.4);
    g.lineTo(x0 + bl * 0.3, hw * 0.4 + W * 0.25);
    g.stroke();
    if (satcom) {
      const sx = x0 + bl * 0.24;
      g.fillStyle = '#f8fafc';
      g.beginPath();
      g.arc(sx, 0, W * 0.22, 0, TAU);
      g.fill();
      g.strokeStyle = '#0ea5e9';
      g.lineWidth = 0.8;
      g.stroke();
      g.fillStyle = '#cbd5e1';
      g.beginPath();
      g.arc(sx, 0, W * 0.07, 0, TAU);
      g.fill();
    }
    g.fillStyle = lv >= 3 ? '#bef264' : '#f3d34a';
    g.font = '700 ' + Math.max(5.5, W * (c === '指' ? 0.24 : 0.3)).toFixed(1) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(c === '指' ? 'MCV' : '指揮', x0 + bl * (satcom ? 0.64 : 0.5), 0);
  } else if (st === 'hazmat') {
    rollups(4);
    reflect(-hw + W * 0.03);
    reflect(hw - W * 0.09);
    silver();
    R(x0, -hw * 0.1, bl, W * 0.1, lv === 0 ? '#b59c3c' : lv >= 3 ? '#bef264' : '#facc15');
    const dx = x0 + bl * 0.38,
      d = W * 0.28;
    g.fillStyle = lv === 0 ? '#c4aa45' : '#facc15';
    g.beginPath();
    g.moveTo(dx, -d);
    g.lineTo(dx + d, 0);
    g.lineTo(dx, d);
    g.lineTo(dx - d, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = '#111';
    g.lineWidth = 0.8;
    g.stroke();
    g.fillStyle = '#111';
    g.font = '700 ' + Math.max(5, W * 0.22).toFixed(1) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('!', dx, 0);
    if (cfg && cfg.decon_sys === 'heated_tent') {
      R(x0 + bl * 0.66, -hw * 0.52, bl * 0.24, W * 0.52, '#1e293b');
      g.strokeStyle = '#38bdf8';
      g.lineWidth = 0.7;
      g.strokeRect(x0 + bl * 0.66, -hw * 0.52, bl * 0.24, W * 0.52);
      R(x0 + bl * 0.72, -hw * 0.12, bl * 0.12, W * 0.12, '#f97316');
    }
  } else if (st === 'amb' || st === 'bus') {
    const ambStripe =
      c === '99'
        ? lv === 0
          ? '#4b7a67'
          : lv >= 3
            ? '#10b981'
            : '#2f8f6a'
        : lv === 0
          ? '#a64b42'
          : lv >= 3
            ? '#dc2626'
            : '#d8362f';
    const stL = amb ? cabX - x0 : bl + cabL * 0.6,
      stL2 = amb ? cabX - x0 : bl + cabL * 0.3;
    R(x0, -hw + W * 0.06, stL, W * 0.09, ambStripe);
    R(x0, hw - W * 0.15, stL, W * 0.09, ambStripe);
    if (lv >= 2) {
      R(x0, -hw + W * 0.16, stL2, W * 0.035, lv >= 3 ? '#bef264' : '#facc15');
      R(x0, hw - W * 0.195, stL2, W * 0.035, lv >= 3 ? '#bef264' : '#facc15');
    }
    if (st === 'bus') {
      // 95 大傷巴士：側窗列＋Lv.0~Lv.3 車頂空調／高頂整流外觀差異＋負壓隔離空調＋集中供氧匯流排
      g.fillStyle = lv === 0 ? 'rgba(51,65,85,.45)' : lv >= 3 ? 'rgba(15,23,42,.72)' : 'rgba(30,41,59,.55)';
      for (let x = x0 + 3; x < cabX - 4; x += W * 0.45) {
        g.fillRect(x, -hw + W * 0.18, W * 0.3, W * 0.08);
        g.fillRect(x, hw - W * 0.26, W * 0.3, W * 0.08);
      }
      const negAc = !!(cfg && cfg.bus_ac === 'neg_iso');
      const o2Man = !!(cfg && cfg.bus_o2 === 'manifold');
      if (negAc) {
        g.fillStyle = '#0f766e';
        scRR(g, x0 + bl * 0.08, -hw * 0.46, bl * 0.34, W * 0.46, W * 0.1);
        g.fill();
        g.strokeStyle = '#38bdf8';
        g.lineWidth = 0.85;
        g.stroke();
        R(x0 + bl * 0.12, -hw * 0.14, bl * 0.22, W * 0.14, '#38bdf8');
        R(x0 + bl * 0.36, -hw * 0.32, bl * 0.03, W * 0.32, '#e2e8f0');
      } else if (lv === 0) {
        R(x0 + bl * 0.08, -hw * 0.44, bl * 0.16, W * 0.44, '#a8a89f');
        R(x0 + bl * 0.28, -hw * 0.44, bl * 0.16, W * 0.44, '#a8a89f');
        g.strokeStyle = 'rgba(0,0,0,.35)';
        g.lineWidth = 0.65;
        g.strokeRect(x0 + bl * 0.08, -hw * 0.44, bl * 0.16, W * 0.44);
        g.strokeRect(x0 + bl * 0.28, -hw * 0.44, bl * 0.16, W * 0.44);
      } else if (lv >= 3) {
        g.fillStyle = '#e2e8f0';
        scRR(g, x0 + bl * 0.06, -hw * 0.48, bl * 0.36, W * 0.48, W * 0.14);
        g.fill();
        g.strokeStyle = '#475569';
        g.lineWidth = 0.75;
        g.stroke();
        R(x0 + bl * 0.12, -hw * 0.28, bl * 0.24, W * 0.07, '#94a3b8');
        R(x0 + bl * 0.12, hw * 0.21, bl * 0.24, W * 0.07, '#94a3b8');
      } else {
        g.fillStyle = lv >= 2 ? '#cbd5e1' : '#d4d8dc';
        scRR(g, x0 + bl * 0.08, -hw * 0.44, bl * 0.3, W * 0.44, W * 0.08);
        g.fill();
        g.strokeStyle = 'rgba(51,65,85,.4)';
        g.lineWidth = 0.6;
        g.stroke();
      }
      if (o2Man) {
        // 車載集中供氧匯流排（醫療綠管線與高壓槽組）
        R(x0 + bl * 0.46, -hw * 0.5, bl * 0.12, W * 0.5, '#065f46');
        g.strokeStyle = '#34d399';
        g.lineWidth = 0.75;
        g.strokeRect(x0 + bl * 0.46, -hw * 0.5, bl * 0.12, W * 0.5);
        R(x0 + bl * 0.48, -hw * 0.38, bl * 0.08, W * 0.08, '#a7f3d0');
        R(x0 + bl * 0.48, hw * 0.3, bl * 0.08, W * 0.08, '#a7f3d0');
      }
    } else if (c === '99') {
      // 99 特搜醫療車頂醫療帳篷模組（天幕 / 帳篷 / 速充式負壓帳）
      const mt = (cfg && cfg.medtent) || 'tent';
      if (mt === 'neg_tent') {
        g.fillStyle = '#0f766e';
        scRR(g, x0 + bl * 0.08, -hw * 0.46, bl * 0.36, W * 0.46, W * 0.1);
        g.fill();
        g.strokeStyle = '#38bdf8';
        g.lineWidth = 0.8;
        g.stroke();
        R(x0 + bl * 0.14, -hw * 0.14, bl * 0.12, W * 0.14, '#38bdf8');
      } else if (mt === 'tent') {
        R(x0 + bl * 0.1, -hw * 0.44, bl * 0.3, W * 0.44, '#15803d');
        g.strokeStyle = 'rgba(255,255,255,.45)';
        g.lineWidth = 0.65;
        g.strokeRect(x0 + bl * 0.1, -hw * 0.44, bl * 0.3, W * 0.44);
      } else {
        R(x0 + bl * 0.12, -hw * 0.38, bl * 0.22, W * 0.38, '#cbd5e1');
        g.strokeStyle = '#64748b';
        g.lineWidth = 0.6;
        g.strokeRect(x0 + bl * 0.12, -hw * 0.38, bl * 0.22, W * 0.38);
      }
    } else if (lv === 0) {
      R(x0 + bl * 0.12, -hw * 0.48, bl * 0.28, W * 0.48, '#b8b8b0');
      g.strokeStyle = 'rgba(0,0,0,.35)';
      g.lineWidth = 0.7;
      g.strokeRect(x0 + bl * 0.12, -hw * 0.48, bl * 0.28, W * 0.48);
    } else if (lv >= 3) {
      g.fillStyle = '#cbd5e1';
      scRR(g, x0 + bl * 0.08, -hw * 0.42, bl * 0.3, W * 0.42, W * 0.12);
      g.fill();
      g.strokeStyle = '#64748b';
      g.lineWidth = 0.65;
      g.stroke();
    } else R(x0 + bl * 0.1, -hw * 0.45, bl * 0.25, W * 0.45, '#d4d8dc');
    const sx = x0 + bl * (st === 'bus' ? 0.72 : 0.64),
      s = W * 0.2;
    g.fillStyle = c === '99' ? '#0f766e' : lv === 0 ? '#4b6b99' : '#2563eb';
    for (let k = 0; k < 3; k++) {
      g.save();
      g.translate(sx, 0);
      g.rotate((k * Math.PI) / 3);
      g.fillRect(-s, -s * 0.28, s * 2, s * 0.56);
      g.restore();
    }
    g.fillStyle = '#fff';
    g.fillRect(sx - s * 0.07, -s * 0.6, s * 0.14, s * 1.2);
    if (amb) tacAmbClosedDoors(g, L, W, lv, AG, typeof tacAmbDoorType === 'function' ? tacAmbDoorType(u) : 'barn');
    else R(-hl, -hw * 0.6, 1.4, W * 0.6, 'rgba(0,0,0,.35)');
    if (cfg && (cfg.stretcher === 'elec_lift' || cfg.bus_lift === 'hyd_lift')) {
      const lw2 = st === 'bus' ? W * 0.15 : W * 0.12,
        lh2 = st === 'bus' ? W * 0.68 : W * 0.54;
      R(-hl - lw2 * 0.85, -lh2 / 2, lw2, lh2, '#94a3b8');
      g.strokeStyle = '#334155';
      g.lineWidth = 0.65;
      g.strokeRect(-hl - lw2 * 0.85, -lh2 / 2, lw2, lh2);
      if (st === 'bus') R(-hl - lw2 * 0.7, -lh2 * 0.35, lw2 * 0.5, lh2 * 0.7, '#facc15');
    }
  } else if (st === 'arff') {
    reflect(-hw + W * 0.04);
    reflect(hw - W * 0.1);
    R(x0, -W * 0.06, bl, W * 0.12, red);
    if (cfg && cfg.arff_turret === 'hret') {
      // HRET 伸縮臂穿刺噴嘴（Snozzle）
      g.fillStyle = '#1e293b';
      g.beginPath();
      g.arc(x0 + bl * 0.22, 0, W * 0.22, 0, TAU);
      g.fill();
      R(x0 + bl * 0.22, -W * 0.08, bl * 0.68, W * 0.16, '#334155');
      R(x0 + bl * 0.32, -W * 0.04, bl * 0.58, W * 0.08, '#e2e8f0');
      g.fillStyle = '#38bdf8';
      g.beginPath();
      g.moveTo(hl - cabL * 0.15, -W * 0.07);
      g.lineTo(hl + W * 0.18, 0);
      g.lineTo(hl - cabL * 0.15, W * 0.07);
      g.closePath();
      g.fill();
    } else {
      g.fillStyle = '#3a3d44';
      g.beginPath();
      g.arc(x0 + bl * 0.75, 0, W * 0.18, 0, TAU);
      g.fill();
      R(x0 + bl * 0.75, -W * 0.05, W * 0.7, W * 0.1, '#e5e7eb');
    }
  } else if (st === 'util') {
    reflect(-hw + W * 0.03);
    reflect(hw - W * 0.09);
    R(x0 + bl * 0.08, -hw * 0.68, bl * 0.74, W * 0.68, lv >= 3 ? 'rgba(15,23,42,.28)' : 'rgba(0,0,0,.16)');
    g.strokeStyle = lv >= 3 ? 'rgba(226,232,240,.75)' : 'rgba(203,213,225,.55)';
    g.lineWidth = 0.8;
    g.strokeRect(x0 + bl * 0.16, -hw * 0.54, bl * 0.54, W * 0.54);
    R(x0, -hw * 0.66, bl * 0.09, W * 0.66, '#1b2733');
    g.fillStyle = '#f8fafc';
    g.font = '700 ' + Math.max(5.5, W * 0.26).toFixed(1) + 'px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('警備', x0 + bl * 0.43, 0);
  } else if (st === 'util4') {
    reflect(-hw + W * 0.04);
    reflect(hw - W * 0.1);
    const bedL = bl * 0.64;
    R(x0, -hw * 0.76, bedL, W * 0.76, '#22262c');
    g.strokeStyle = 'rgba(255,255,255,.15)';
    g.lineWidth = 0.7;
    g.strokeRect(x0, -hw * 0.76, bedL, W * 0.76);
    R(x0 + bedL - W * 0.12, -hw * 0.76, W * 0.1, W * 0.76, '#525864');
    box(x0 + bedL * 0.12, -hw * 0.62, bedL * 0.36, W * 0.56);
    R(x0 + bedL * 0.55, -hw * 0.55, bedL * 0.28, W * 0.22, '#e9a13b');
    R(x0 + bedL * 0.55, hw * 0.18, bedL * 0.28, W * 0.22, '#5dcaa5');
    drawWinch(!!(cfg && cfg.winch === 'elec'));
  }
  // Lv.2 / Lv.3 車體世代細節：前設備區發電機組散熱格柵＋Lv.3 智慧配電盤與車尾高能見度反光斜紋
  if (lv >= 2 && bl > W * 0.65) {
    const gx = cabX - Math.min(bl * 0.16, W * 0.36),
      gw = Math.min(bl * 0.13, W * 0.28);
    R(gx, -hw * 0.46, gw, W * 0.46, lv >= 3 ? '#1e293b' : '#374151');
    g.strokeStyle = 'rgba(203,213,225,.42)';
    g.lineWidth = 0.6;
    for (let y = -hw * 0.36; y <= hw * 0.36; y += Math.max(1.5, W * 0.12)) {
      g.beginPath();
      g.moveTo(gx + 1, y);
      g.lineTo(gx + gw - 1, y);
      g.stroke();
    }
    if (lv >= 3) {
      R(gx + gw * 0.22, -hw * 0.22, gw * 0.36, W * 0.1, '#34d399');
      R(gx + gw * 0.22, hw * 0.12, gw * 0.36, W * 0.1, '#38bdf8');
    }
  }
  if (lv >= 3) {
    const chW = Math.max(1.8, L * 0.028);
    for (let sy = -hw * 0.78, k = 0; sy < hw * 0.7; sy += W * 0.22, k++) {
      R(-hl + 0.6, sy, chW, Math.min(W * 0.2, hw * 0.78 - sy), k % 2 ? '#bef264' : '#dc2626');
    }
  }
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
    lOff = TAC_LIGHT_OFF_ST.has(u.st); // 在隊待命、報停、返隊、公務與補水途中：警示燈不亮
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
