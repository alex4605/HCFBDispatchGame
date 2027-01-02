// 戰術指揮繪製：各車種等比例俯視圖與車側警示燈（戰術畫面與戰略地圖／改裝預覽共用）
// 接續檔：tac-veh-special.js（機器人、救生艇）、tac-veh-cab.js（車身與駕駛室）、tac-veh-lights.js（警示燈）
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
/** 本身沒有警示燈的單位：救生艇由拖車拖著走，燈在拖車上；消防機器人卸下車作業後也沒有 @param {any} u */
const unitNoLamp = (u) => u.code === '艇' || (u.code === '履' && u.st === 'work');
/** 這台車現在不開警示燈：沒有燈的單位、不鳴笛的勤務，或在醫院停進暫停格之後 @param {any} u */
const tacLightOff = (u) => unitNoLamp(u) || TAC_LIGHT_OFF_ST.has(u.st) || hospParked(u) || hjDark(u);
/** 現場室外的車：畫車，再依夜色與雨勢變暗、亮燈 */
function tacVehOut(g, u, T, L, W, mv) {
  tacVeh(g, u, T, L, W, mv);
  skyVeh(g, u, L, W, !tacLightOff(u));
}
/** 每份配備的編號：換配備時 vehApplyToUnit 會換成新的物件，拿編號比對就好，不必每格把整份配備轉成文字 @type {WeakMap<object, number>} */
const TAC_VEH_KIT = new WeakMap();
let tacVehKitN = 0;
/** @param {any} o */
function tacVehKitId(o) {
  if (!o) return 0;
  let n = TAC_VEH_KIT.get(o);
  if (!n) TAC_VEH_KIT.set(o, (n = ++tacVehKitN));
  return n;
}
/** 車身外觀會用到的資料，變了就要重畫 @param {any} u @param {number} L @param {number} W */
const tacVehKey = (u, L, W) =>
  [L, W, u.code, u.id, u.si, u.cs, u.trainee, u.cafs, tacVehKitId(u.vstats), tacVehKitId(u.cfg), tacBoatOut(u)].join(
    '|',
  );
/** 車輛不會動的部分：陰影、輪胎、駕駛室、車身與車頂器材 @param {any} g @param {any} u @param {number} T @param {number} L @param {number} W @param {any} V @param {any} o */
function tacVehBase(g, u, T, L, W, V, o) {
  const { R, amb, bl, cabL, cabR, hl, hw, st, x0 } = V,
    { auxGen, rep, hiRep } = o;
  // 陰影與輪胎（依車長 2～3 軸）
  g.fillStyle = 'rgba(0,0,0,.38)';
  scRR(g, -hl + 2, -hw + 2.5, L, W, cabR);
  g.fill();
  const ax = V.cmd
    ? [hl - L * 0.18, -hl + L * 0.2]
    : L > W * 4.2
      ? [hl - cabL * 0.55, -hl + L * 0.28, -hl + L * 0.14]
      : [hl - cabL * 0.55, -hl + L * 0.2];
  g.fillStyle = '#0b0d10';
  for (const x of ax) {
    g.fillRect(x - W * 0.2, -hw - W * 0.06, W * 0.4, W * 0.14);
    g.fillRect(x - W * 0.2, hw - W * 0.08, W * 0.4, W * 0.14);
  }
  if (st === 'robot') {
    tacVehRobot(g, V);
    return;
  }
  if (st === 'boat') {
    tacVehBoat(g, V, tacBoatOut(u));
    return;
  }
  if (V.cmd)
    tacVehCmd(g, V); // 指揮車：廂型車或休旅車（tac-veh-cmd.js）
  else {
    if (amb) tacVehAmbCab(g, u, V);
    else tacVehCab(g, V);
    // 車身後段設備區與各車種專屬外觀（tac-draw-veh-body.js）
    tacVehBody(g, u, T, L, W, V);
  }
  // 外掛小型發電機（獨立於底盤等級）；指揮車固定在車頂，不能超出車頂邊
  if (auxGen && bl > W * 0.5) {
    const ay = hw * (V.cmd ? 0.2 : 0.52);
    R(x0 + bl * 0.03, ay, Math.max(3, bl * 0.12), W * 0.22, '#d97706');
    g.strokeStyle = '#111827';
    g.lineWidth = 0.6;
    g.strokeRect(x0 + bl * 0.03, ay, Math.max(3, bl * 0.12), W * 0.22);
  }
  if (rep) tacVehRepeater(g, V, hiRep);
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
  // 指揮車（41）也有車鼻，幾何另算
  const amb = st === 'amb',
    cmd = c === '41',
    van = amb || cmd,
    CG = tacCmdGeo(u, L),
    AG = cmd ? CG : tacAmbGeo(L, lv),
    noseL = van ? AG.noseL : 0,
    wsL = van ? AG.wsL : 0,
    vanXh = hl - noseL,
    vanXw = vanXh - wsL,
    vanNw = AG.nw;
  const cabL = van ? AG.cabL : Math.min(L * (lv >= 3 ? 0.265 : lv === 0 ? 0.225 : 0.24), W * (lv >= 3 ? 1.24 : 1.15)),
    cabX = hl - cabL; // 駕駛艙長度（Lv.3 高頂流線略長）
  const cabR = lv === 0 ? W * 0.05 : lv === 1 ? W * 0.11 : lv === 2 ? W * 0.14 : W * 0.19;
  let pen = g; // 畫不會動的車身時換成圖塊
  const R = (x, y, w, h, col) => {
    pen.fillStyle = col;
    pen.fillRect(x, y, w, h);
  };
  // 車頂警示燈位置：緊貼前擋風玻璃後方（各世代前擋深度不同），Lv.3 高頂導流脊改放在燈條後方不再互相重疊
  const wsK = lv === 0 ? 0.24 : lv === 1 ? 0.28 : lv === 2 ? 0.34 : 0.38,
    lbW = van ? Math.max(2.4, L * 0.05) : Math.max(2.4, cabL * (strobe ? 0.13 : 0.16)),
    lbX = van ? vanXw - lbW - L * 0.012 : hl - cabL * wsK - lbW - cabL * 0.05;
  // 各部分共用的尺寸與顏色
  const x0 = cmd ? -hl + CG.tail : -hl + 1.5,
    bl = cabX - x0 - 1.5,
    V = {
      AG,
      L,
      R,
      W,
      amb,
      bl,
      body,
      c,
      cabL,
      cabR,
      cabX,
      cfg,
      cmd,
      hl,
      hw,
      lbW,
      lbX,
      lv,
      noseL,
      red,
      redD,
      satcom,
      st,
      strobe,
      vanNw,
      vanXh,
      vanXw,
      white,
      wsL,
      x0,
      look: tacVehLook(u),
    };
  // 不會動的部分存成圖塊：車停著、鏡頭也停著時只貼一張圖。排煙車的風扇會轉，照常畫
  const base = (/** @type {any} */ q) => {
    pen = q;
    tacVehBase(q, u, T, L, W, V, { auxGen, rep, hiRep });
    pen = g;
  };
  if (c === '75') {
    g.save();
    base(g);
    g.restore();
  } else {
    const m = Math.max(W, L * 0.1);
    tacSprite(g, 've' + u.id, tacVehKey(u, L, W), [-hl - m, -hw - m, hl + m, hw + m], base);
  }
  if (noLv) return;
  tacVehLights(g, u, V);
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
  if (!van) {
    const hdCol = lv >= 3 ? '#e0f2fe' : '#fff7d6';
    R(hl - 1.2, -hw * 0.85, 1.2, W * 0.18, hdCol);
    R(hl - 1.2, hw * 0.67, 1.2, W * 0.18, hdCol);
  }
  const br = mv > 0 ? '#ff2d20' : '#7f1d1d';
  // 指揮車的車尾是圓角，尾燈短一點、往內收
  const bh = W * (cmd ? 0.12 : 0.18);
  R(-hl, -hw * (cmd ? 0.84 : 0.85), 1.4, bh, br);
  R(-hl, hw * (cmd ? 0.6 : 0.67), 1.4, bh, br);
  if (mv > 0) {
    g.fillStyle = 'rgba(255,45,32,' + (0.3 * mv).toFixed(2) + ')';
    g.beginPath();
    g.arc(-hl, -hw * 0.75, W * 0.35, 0, TAU);
    g.arc(-hl, hw * 0.75, W * 0.35, 0, TAU);
    g.fill();
  }
}
