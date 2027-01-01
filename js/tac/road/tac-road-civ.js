// 道路配置畫面：事故車俯視圖（依事故分布構造決定姿態、撞擊變形、翻覆）、刹車痕與碎片，
// 以及民車車流（依道路模型的速限、時段車流、封閉車道、回堵程序化產生，不做逐車物理、不抽亂數）
// 接續檔：tac-road-wreck.js（事故車的姿態、撞擊變形、刹車痕與散落物）
'use strict';

/** 決定性雜湊 → [0,1) @param {number} a @param {number} b @param {number} c */
function tacRdHash(a, b, c) {
  let t =
    (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca77) ^ Math.imul((c | 0) + 3, 0xc2b2ae3d)) |
    0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** 民車車種：L 車長、W 車寬（m）、p 權重（fwy 國道、city 市區、mtn 山區） */
const TAC_RD_CIV = [
  { k: 'car', L: 4.6, W: 1.8, p: { fwy: 0.52, city: 0.5, mtn: 0.58 } },
  { k: 'suv', L: 4.8, W: 1.9, p: { fwy: 0.16, city: 0.12, mtn: 0.18 } },
  { k: 'van', L: 5.3, W: 1.9, p: { fwy: 0.08, city: 0.08, mtn: 0.08 } },
  { k: 'truck', L: 8, W: 2.3, p: { fwy: 0.1, city: 0.05, mtn: 0.1 } },
  { k: 'semi', L: 15, W: 2.5, p: { fwy: 0.09, city: 0, mtn: 0 } },
  { k: 'bus', L: 12, W: 2.5, p: { fwy: 0.05, city: 0.05, mtn: 0.06 } },
  { k: 'scoot', L: 1.9, W: 0.7, p: { fwy: 0, city: 0.2, mtn: 0 } },
];
const TAC_RD_CIVCOL = [
  '#c8ccd2',
  '#e8e8e4',
  '#2b2e33',
  '#8a919b',
  '#4b6a8a',
  '#7a3a3a',
  '#3d5a45',
  '#b8a070',
  '#5a4f78',
];

/** 市區靠中線的內側車道畫了「禁行機車」（tacRoadSurface） @param {TacRoad} rd @param {number} l */
const tacRdNoMoto = (rd, l) => rd.k === 'city' && ((rd.ln > 1 && l === rd.ln - 1) || (rd.opp > 1 && l === rd.ln));

/** 外觀用的固定種子：rd.sd 每秒都會往下抽，拿來決定顏色或角度會每秒變一次 @param {TacRoad} rd */
const tacRdLook = (rd) => (rd.lk === undefined ? (rd.lk = rd.sd || 1) : rd.lk);

/** 依車道與序號挑車種與顏色 @param {TacRoad} rd @param {number} l @param {number} i */
function tacRdCivPick(rd, l, i) {
  const k = rd.k === 'viaduct' ? 'fwy' : rd.k,
    pr = (v) => (v.k === 'scoot' && tacRdNoMoto(rd, l) ? 0 : v.p[k] || 0),
    h = tacRdHash(tacRdLook(rd), l * 7919 + 13, i);
  let r = h * TAC_RD_CIV.reduce((a, v) => a + pr(v), 0);
  let v = TAC_RD_CIV[0];
  for (const x of TAC_RD_CIV)
    if ((r -= pr(x)) < 0) {
      v = x;
      break;
    }
  const c = tacRdHash(tacRdLook(rd), l + 101, i * 3 + 1);
  return { v, col: TAC_RD_CIVCOL[Math.floor(c * TAC_RD_CIVCOL.length)], h };
}

/** 圓角矩形路徑 @param {CanvasRenderingContext2D} g */
function tacRdRR(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

/**
 * 民車俯視圖（車頭朝 +x）
 * @param {CanvasRenderingContext2D} g @param {string} k @param {number} len @param {number} wid @param {string} col
 * @param {{brake?:boolean, haz?:boolean, night?:boolean, park?:boolean, burn?:boolean, cab?:number, T:number, h:number}} o burn 燒毀、cab 聯結車與貨車的車頭長度
 */
function tacRdCivCar(g, k, len, wid, col, o) {
  const hl = len / 2,
    hw = wid / 2,
    glass = o.burn ? '#0d0b0a' : '#1e2a36';
  if (o.night && k !== 'scoot') {
    // 大燈光錐
    const gr = g.createLinearGradient(hl, 0, hl + len * 0.9, 0);
    gr.addColorStop(0, 'rgba(255,244,200,.28)');
    gr.addColorStop(1, 'rgba(255,244,200,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(hl, -hw * 0.8);
    g.lineTo(hl + len * 0.9, -hw * 1.5);
    g.lineTo(hl + len * 0.9, hw * 1.5);
    g.lineTo(hl, hw * 0.8);
    g.closePath();
    g.fill();
  }
  if (k === 'scoot') {
    // 編號由顏色與 h 湊出，同一台車每一幀都一樣
    const id = Math.floor(o.h * 99991) + col.charCodeAt(1) * 7 + col.charCodeAt(3);
    motoArt(g, len, wid, { id, col, ride: !o.park, brake: o.brake, night: o.night, burn: o.burn });
    return;
  }
  const dark = 'rgba(0,0,0,.35)',
    box = (/** @type {string} */ c) => (o.burn ? '#37322d' : c);
  if (o.burn) col = '#2a2521';
  if (k === 'semi') {
    // 曳引車＋貨櫃拖車
    const cab = o.cab || len * 0.2;
    g.fillStyle = box('#9aa1ab');
    g.fillRect(-hl, -hw, len - cab - 1, wid);
    g.strokeStyle = dark;
    g.lineWidth = 0.6;
    for (let i = 1; i < 6; i++) {
      const x = -hl + ((len - cab - 1) * i) / 6;
      g.beginPath();
      g.moveTo(x, -hw);
      g.lineTo(x, hw);
      g.stroke();
    }
    g.fillStyle = col;
    tacRdRR(g, hl - cab, -hw * 0.92, cab, wid * 0.92, 2);
    g.fill();
    g.fillStyle = glass;
    g.fillRect(hl - cab * 0.35, -hw * 0.8, cab * 0.18, wid * 0.8);
  } else if (k === 'truck') {
    const cab = o.cab || len * 0.27;
    g.fillStyle = box('#d8dade');
    g.fillRect(-hl, -hw, len - cab - 1, wid);
    g.strokeStyle = dark;
    g.lineWidth = 0.6;
    g.strokeRect(-hl, -hw, len - cab - 1, wid);
    g.fillStyle = col;
    tacRdRR(g, hl - cab, -hw * 0.9, cab, wid * 0.9, 2);
    g.fill();
    g.fillStyle = glass;
    g.fillRect(hl - cab * 0.4, -hw * 0.75, cab * 0.2, wid * 0.75);
  } else if (k === 'bus') {
    g.fillStyle = box('#e8e2d0');
    tacRdRR(g, -hl, -hw, len, wid, 2.5);
    g.fill();
    g.fillStyle = col;
    g.fillRect(-hl + 1, -hw, len - 2, wid * 0.14);
    g.fillRect(-hl + 1, hw - wid * 0.14, len - 2, wid * 0.14);
    g.fillStyle = box('#b8bcc2');
    g.fillRect(-len * 0.15, -hw * 0.45, len * 0.25, wid * 0.45); // 冷氣機
    g.fillStyle = glass;
    g.fillRect(hl - len * 0.06, -hw * 0.85, len * 0.045, wid * 0.85);
  } else {
    // 小客車、休旅、廂型車
    g.fillStyle = col;
    tacRdRR(g, -hl, -hw, len, wid, Math.min(hw, len * 0.14));
    g.fill();
    g.strokeStyle = dark;
    g.lineWidth = 0.6;
    g.stroke();
    const ws = k === 'van' ? 0.36 : 0.2,
      roofA = k === 'van' ? -0.42 : -0.25,
      roofB = k === 'van' ? 0.3 : k === 'suv' ? 0.22 : 0.14;
    g.fillStyle = glass;
    g.fillRect(len * (ws - 0.06), -hw * 0.78, len * 0.11, wid * 0.78); // 擋風玻璃
    g.fillRect(len * (roofA - 0.08), -hw * 0.72, len * 0.07, wid * 0.72); // 後窗
    g.fillStyle = 'rgba(255,255,255,.1)';
    g.fillRect(len * roofA, -hw * 0.7, len * (roofB - roofA), wid * 0.7); // 車頂
  }
  // 燒毀：車頂與引擎蓋燒到露出鐵鏽色
  if (o.burn) {
    g.fillStyle = 'rgba(128,74,42,.38)';
    g.fillRect(-len * 0.16, -hw * 0.55, len * 0.2, wid * 0.42);
    g.fillRect(len * 0.3, -hw * 0.3, len * 0.12, wid * 0.4);
  }
  // 尾燈：煞車時亮紅
  g.fillStyle = o.burn ? '#1a1614' : o.brake ? '#ff3b30' : '#7a1d18';
  g.fillRect(-hl - 0.3, -hw * 0.9, 1.6, hw * 0.4);
  g.fillRect(-hl - 0.3, hw * 0.5, 1.6, hw * 0.4);
  if (o.brake) {
    g.fillStyle = 'rgba(255,59,48,.22)';
    g.fillRect(-hl - 4, -hw, 4, wid);
  }
  if (o.night) {
    g.fillStyle = 'rgba(255,244,200,.95)';
    g.fillRect(hl - 1.4, -hw * 0.85, 1.6, hw * 0.35);
    g.fillRect(hl - 1.4, hw * 0.5, 1.6, hw * 0.35);
  }
  // 雙黃燈：回堵車尾
  if (o.haz && Math.floor(o.T * 2.5 + o.h * 2) % 2) {
    g.fillStyle = '#ffb020';
    for (const [x, y] of [
      [-hl, -hw],
      [-hl, hw],
      [hl, -hw],
      [hl, hw],
    ]) {
      g.beginPath();
      g.arc(x, y, Math.max(1.2, wid * 0.13), 0, Math.PI * 2);
      g.fill();
    }
  }
  skyCar(g, 'civ', len, wid, SKY_CIV_H[k] || 0);
}
