// 道路配置畫面：事故車俯視圖（依事故分布構造決定姿態、撞擊變形、翻覆）、刹車痕與碎片，
// 以及民車車流（依道路模型的速限、時段車流、封閉車道、回堵程序化產生，不做逐車物理、不抽亂數）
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

/** 依車道與序號挑車種與顏色 @param {TacRoad} rd @param {number} l @param {number} i */
function tacRdCivPick(rd, l, i) {
  const k = rd.k === 'viaduct' ? 'fwy' : rd.k,
    h = tacRdHash(rd.sd, l * 7919 + 13, i);
  let r = h * TAC_RD_CIV.reduce((a, v) => a + (v.p[k] || 0), 0);
  let v = TAC_RD_CIV[0];
  for (const x of TAC_RD_CIV)
    if ((r -= x.p[k] || 0) < 0) {
      v = x;
      break;
    }
  const c = tacRdHash(rd.sd, l + 101, i * 3 + 1);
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
 * @param {{brake?:boolean, haz?:boolean, night?:boolean, T:number, h:number}} o
 */
function tacRdCivCar(g, k, len, wid, col, o) {
  const hl = len / 2,
    hw = wid / 2;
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
    g.fillStyle = col;
    tacRdRR(g, -hl, -hw * 0.55, len, hw * 1.1, hw * 0.5);
    g.fill();
    g.fillStyle = '#1b1d21';
    g.fillRect(hl - len * 0.12, -hw, len * 0.06, hw * 2); // 把手
    g.fillStyle = ['#e8e8e4', '#d04030', '#2b2e33', '#e0c040'][Math.floor(o.h * 4)]; // 安全帽
    g.beginPath();
    g.arc(-len * 0.02, 0, hw * 0.62, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = o.brake ? '#ff3b30' : '#8a1d18';
    g.fillRect(-hl - 0.5, -hw * 0.25, 1.5, hw * 0.5);
    if (o.night) {
      g.fillStyle = 'rgba(255,244,200,.9)';
      g.fillRect(hl - 1, -hw * 0.2, 1.5, hw * 0.4);
    }
    return;
  }
  const dark = 'rgba(0,0,0,.35)';
  if (k === 'semi') {
    // 曳引車＋貨櫃拖車
    const cab = len * 0.2;
    g.fillStyle = '#9aa1ab';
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
    g.fillStyle = '#1e2a36';
    g.fillRect(hl - cab * 0.35, -hw * 0.8, cab * 0.18, wid * 0.8);
  } else if (k === 'truck') {
    const cab = len * 0.27;
    g.fillStyle = '#d8dade';
    g.fillRect(-hl, -hw, len - cab - 1, wid);
    g.strokeStyle = dark;
    g.lineWidth = 0.6;
    g.strokeRect(-hl, -hw, len - cab - 1, wid);
    g.fillStyle = col;
    tacRdRR(g, hl - cab, -hw * 0.9, cab, wid * 0.9, 2);
    g.fill();
    g.fillStyle = '#1e2a36';
    g.fillRect(hl - cab * 0.4, -hw * 0.75, cab * 0.2, wid * 0.75);
  } else if (k === 'bus') {
    g.fillStyle = '#e8e2d0';
    tacRdRR(g, -hl, -hw, len, wid, 2.5);
    g.fill();
    g.fillStyle = col;
    g.fillRect(-hl + 1, -hw, len - 2, wid * 0.14);
    g.fillRect(-hl + 1, hw - wid * 0.14, len - 2, wid * 0.14);
    g.fillStyle = '#b8bcc2';
    g.fillRect(-len * 0.15, -hw * 0.45, len * 0.25, wid * 0.45); // 冷氣機
    g.fillStyle = '#1e2a36';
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
    g.fillStyle = '#1e2a36';
    g.fillRect(len * (ws - 0.06), -hw * 0.78, len * 0.11, wid * 0.78); // 擋風玻璃
    g.fillRect(len * (roofA - 0.08), -hw * 0.72, len * 0.07, wid * 0.72); // 後窗
    g.fillStyle = 'rgba(255,255,255,.1)';
    g.fillRect(len * roofA, -hw * 0.7, len * (roofB - roofA), wid * 0.7); // 車頂
  }
  // 尾燈：煞車時亮紅
  g.fillStyle = o.brake ? '#ff3b30' : '#7a1d18';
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

/** 事故分布構造名稱（場景生成時寫在 B.L.crash） */
const TAC_CRASH_N = { scatter: '散落多處', chain: '連環追撞', cluster: '多車纏撞', two: '前後兩處（二次事故）' };

/**
 * 事故車姿態：角度、車頭／車尾變形、撞護欄、翻覆、聯結車折疊。只用道路種子雜湊，不抽亂數
 * @param {TacticalState} B @param {{c:number,l:number}} w @param {Array<{c:number,l:number,x:number,h:number}>} all
 */
function tacRdWreckPose(B, w, all) {
  const rd = B.traf.rd,
    n = B.L.N[w.c],
    cr = B.L.crash || 'scatter',
    h1 = tacRdHash(rd.sd, w.c, 1),
    h2 = tacRdHash(rd.sd, w.c, 2),
    h3 = tacRdHash(rd.sd, w.c, 3),
    me = all.find((o) => o.c === w.c),
    // 同一輛聯結車（車頭＋貨櫃）共用基準角度
    key = n.vid !== undefined && n.vid !== 0 ? Math.round(n.vid * 1e6) : w.c,
    hv = tacRdHash(rd.sd, key, 4),
    p = { a: 0, cf: 0, cr: 0, roll: false, rail: 0, jack: 0 };
  const same = all.filter((o) => o !== me && o.l === w.l && !(n.vid && B.L.N[o.c].vid === n.vid));
  // 前後 2.5 m 內有車：前面有車 → 車頭撞凹，後面有車 → 車尾被撞
  const dn = same.some((o) => o.x < me.x && me.x - me.h - (o.x + o.h) < 2.5),
    up = same.some((o) => o.x > me.x && o.x - o.h - (me.x + me.h) < 2.5);
  if (cr === 'chain' || cr === 'two') {
    p.a = (hv - 0.5) * 0.14;
    p.cf = dn ? 0.55 + 0.35 * h2 : h2 < 0.3 ? 0.3 : 0;
    p.cr = up ? 0.45 + 0.35 * h3 : 0;
  } else if (cr === 'cluster') {
    p.a = (hv - 0.5) * 0.95;
    p.cf = h2 < 0.65 ? 0.45 + 0.5 * h3 : 0.15;
    p.cr = h3 < 0.35 ? 0.4 : 0;
  } else {
    p.a = (hv - 0.5) * 0.5;
    p.cf = 0.4 + 0.5 * h2;
    // 最外側車道（靠路肩或護欄）的車有一半是撞護欄
    const edge = w.l <= 0 || w.l === rd.ln - 1;
    if (edge && h1 < 0.5) {
      p.rail = w.l <= 0 ? -1 : 1;
      p.a = 0.3 * p.rail;
      p.cf = 0.85;
    }
  }
  if (n.kind === 'cab' && (cr === 'cluster' || cr === 'scatter') && h1 < 0.55) p.jack = (h2 < 0.5 ? -1 : 1) * 0.55;
  if (n.kind === 'cargo') p.cf = 0;
  if (n.kind === 'cab') p.cr = 0;
  p.roll = B.cells.some((x) => x && x.c === w.c && x.vhz && x.vhz.roll);
  return p;
}

/**
 * 事故車俯視圖（車頭朝 +x）
 * @param {CanvasRenderingContext2D} g @param {string} kind @param {number} len @param {number} wid
 * @param {string} col @param {{cf:number,cr:number,roll:boolean}} p @param {boolean} burn @param {number} T
 */
function tacRdWreckCar(g, kind, len, wid, col, p, burn, T) {
  const hl = len / 2,
    hw = wid / 2,
    f = hl - p.cf * len * 0.16, // 車頭壓縮後的位置
    r = -hl + p.cr * len * 0.12;
  const body = burn ? '#2c2522' : p.roll ? '#2b2d31' : col;
  // 車身輪廓：變形端畫成鋸齒
  g.beginPath();
  g.moveTo(r, -hw);
  g.lineTo(f, -hw);
  if (p.cf > 0.2) {
    const n = 4;
    for (let i = 1; i <= n; i++) g.lineTo(f + (i % 2 ? wid * 0.1 : -wid * 0.06) * p.cf, -hw + (wid * i) / n);
  } else g.lineTo(f, hw);
  g.lineTo(r, hw);
  if (p.cr > 0.2) {
    const n = 4;
    for (let i = 1; i <= n; i++) g.lineTo(r + (i % 2 ? -wid * 0.1 : wid * 0.06) * p.cr, hw - (wid * i) / n);
  }
  g.closePath();
  g.fillStyle = body;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.5)';
  g.lineWidth = 0.7;
  g.stroke();
  if (p.roll) {
    // 翻覆：看到底盤、車軸與朝上的輪胎
    g.fillStyle = '#3a3633';
    g.fillRect(r + len * 0.08, -hw * 0.35, f - r - len * 0.16, wid * 0.08);
    g.fillRect(r + len * 0.08, hw * 0.27, f - r - len * 0.16, wid * 0.08);
    g.fillStyle = '#121214';
    const ax = kind === 'bus' || kind === 'cargo' ? [0.15, 0.3, 0.82] : [0.18, 0.8];
    for (const a of ax) {
      const x = r + (f - r) * a;
      g.fillRect(x - len * 0.05, -hw - 1, len * 0.1, wid * 0.22);
      g.fillRect(x - len * 0.05, hw - wid * 0.22 + 1, len * 0.1, wid * 0.22);
      g.fillStyle = '#555';
      g.fillRect(x - 0.5, -hw * 0.8, 1, wid * 0.8);
      g.fillStyle = '#121214';
    }
    return;
  }
  if (kind === 'cargo') {
    g.strokeStyle = 'rgba(0,0,0,.3)';
    for (let i = 1; i < 5; i++) {
      const x = r + ((f - r) * i) / 5;
      g.beginPath();
      g.moveTo(x, -hw);
      g.lineTo(x, hw);
      g.stroke();
    }
  } else if (kind === 'bus') {
    g.fillStyle = 'rgba(30,42,54,.9)';
    g.fillRect(f - len * 0.07, -hw * 0.8, len * 0.04, wid * 0.8);
    g.fillStyle = '#b8bcc2';
    g.fillRect(-len * 0.12, -hw * 0.4, len * 0.22, wid * 0.4);
  } else if (kind === 'scoot') {
    g.fillStyle = '#1b1d21';
    g.fillRect(f - len * 0.15, -hw * 1.4, len * 0.08, wid * 1.4);
  } else {
    // 小客車：擋風玻璃碎裂
    const x = kind === 'cab' ? f - len * 0.28 : f - len * 0.3;
    g.fillStyle = burn ? '#151210' : '#1e2a36';
    g.fillRect(x, -hw * 0.78, len * 0.1, wid * 0.78);
    if (!burn && p.cf > 0.3) {
      g.strokeStyle = 'rgba(220,235,245,.75)';
      g.lineWidth = 0.6;
      const cx = x + len * 0.05;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        g.beginPath();
        g.moveTo(cx, 0);
        g.lineTo(cx + Math.cos(a) * len * 0.06, Math.sin(a) * hw * 0.7);
        g.stroke();
      }
    }
    if (kind !== 'cab') {
      g.fillStyle = burn ? '#151210' : '#1e2a36';
      g.fillRect(r + len * 0.12, -hw * 0.7, len * 0.07, wid * 0.7);
    }
  }
  if (burn) {
    // 火燒：焦黑加上閃動的火光邊
    g.strokeStyle = Math.floor(T * 6) % 2 ? 'rgba(255,140,40,.9)' : 'rgba(255,90,30,.7)';
    g.lineWidth = 2;
    g.strokeRect(r, -hw, f - r, wid);
  }
}

/**
 * 事故現場：刹車痕、撞護欄刮痕、碎片、漏油，再畫事故車
 * @param {CanvasRenderingContext2D} g @param {*} G @param {TacticalState} B @param {number} T
 */
function tacRdWreckLayer(g, G, B, T) {
  const rd = B.traf.rd,
    s = G.v.s;
  // 刹車痕、碎片留在撞停的位置；事故車畫在現在的位置（移往路肩、拖離中）
  const ws = tacRdWv(B),
    all = ws.map((w) => Object.assign({ c: w.c, l: w.l }, tacRdWreckBase(B, w))),
    fs = G.sg > 0 ? -1 : 1, // 車頭方向（螢幕 x）
    base = G.sg > 0 ? Math.PI : 0;
  const poses = ws.map((w) => tacRdWreckPose(B, w, all));
  // 刹車痕：從車尾往上游拖出兩道
  g.lineCap = 'round';
  ws.forEach((w, k) => {
    const n = B.L.N[w.c],
      o = all[k],
      p = poses[k];
    if (n.kind === 'cargo') return;
    const Ls = 10 + 25 * tacRdHash(rd.sd, w.c, 5),
      y0 = G.ly(w.l),
      x0 = G.sx(o.x + o.h),
      x1 = G.sx(o.x + o.h + Ls),
      dr = Math.sin(p.a) * fs * G.lw * 0.6, // 尾端甩向
      sp = G.lw * 0.18;
    g.strokeStyle = 'rgba(8,8,10,.5)';
    g.lineWidth = Math.max(1, G.lw * 0.07);
    for (const d of [-sp, sp]) {
      g.beginPath();
      g.moveTo(x1, y0 + d);
      g.quadraticCurveTo((x0 + x1) / 2, y0 + d, x0, y0 + d - dr);
      g.stroke();
    }
    if (p.rail) {
      // 護欄刮痕
      const ye = p.rail < 0 ? G.top + 1 : G.ly(rd.ln - 1) + G.lw / 2 - 1;
      g.strokeStyle = 'rgba(200,200,200,.45)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(G.sx(o.x - o.h * 0.3), ye);
      g.lineTo(G.sx(o.x + o.h + 8 + Ls * 0.4), ye);
      g.stroke();
    }
  });
  // 碎片：玻璃、保險桿碎片、尾燈
  ws.forEach((w, k) => {
    const o = all[k],
      p = poses[k];
    if (!(p.cf > 0.25 || p.cr > 0.25)) return;
    // 移走並清掃後就沒有碎片了
    if (tacRdWxOf(B, w.c).st > 1 && !(rd.sw && rd.sw[w.l] > 0)) return;
    const xf = G.sx(o.x - o.h * (p.cf > 0.25 ? 1 : -1)),
      y = G.ly(w.l);
    for (let i = 0; i < 9; i++) {
      const a = tacRdHash(rd.sd, w.c * 31 + i, 6) * Math.PI * 2,
        d = tacRdHash(rd.sd, w.c * 31 + i, 7) * Math.max(6, o.h * s * 0.8),
        c = i % 3;
      g.fillStyle = c === 0 ? 'rgba(200,225,240,.75)' : c === 1 ? 'rgba(90,90,96,.9)' : 'rgba(200,50,40,.8)';
      g.fillRect(xf + Math.cos(a) * d, y + Math.sin(a) * d * 0.5, 1.6, 1.6);
    }
  });
  // 漏油：第一台事故車下方的油漬
  if (tacRdFuelOn(B) && all[0]) {
    const o = all[0];
    g.fillStyle = 'rgba(40,30,50,.55)';
    g.beginPath();
    g.ellipse(
      G.sx(o.x - o.h * 0.3),
      G.ly(o.l) + G.lw * 0.15,
      Math.max(8, o.h * s * 1.1),
      G.lw * 0.42,
      0.2,
      0,
      Math.PI * 2,
    );
    g.fill();
  }
  // 事故車
  ws.forEach((w, k) => {
    const v = tacRdWxOf(B, w.c);
    if (v.st === 3) return;
    const n = B.L.N[w.c],
      q = tacRrXY(G, B, v, all[k].x),
      p = poses[k],
      i = w.c,
      burn = B.cells.some((x) => x && x.c === i && x.h > 0.05),
      len = Math.max(8, n.gw * TAC_RD_M * s),
      wid = G.lw * (n.kind === 'scoot' ? 0.3 : n.kind === 'car' ? 0.5 : 0.62),
      col =
        n.kind === 'bus'
          ? '#c9a640'
          : n.kind === 'cargo'
            ? '#8a919b'
            : n.kind === 'tankr'
              ? '#b8bec6'
              : TAC_RD_CIVCOL[Math.floor(tacRdHash(rd.sd, i, 8) * TAC_RD_CIVCOL.length)];
    g.save();
    g.translate(q.x, q.y);
    g.rotate(base + p.a + p.jack);
    tacRdWreckCar(g, n.kind, len, wid, col, p, burn, T);
    g.restore();
    // 事故車外框（紅色虛線）讓玩家看得出哪些是事故車
    g.save();
    g.translate(q.x, q.y);
    g.rotate(base + p.a + p.jack);
    g.strokeStyle = 'rgba(226,86,79,.55)';
    g.setLineDash([3, 3]);
    g.lineWidth = 1;
    g.strokeRect(-len / 2 - 2, -wid / 2 - 2, len + 4, wid + 4);
    g.setLineDash([]);
    g.restore();
    if (s >= 2.5 && n.kind !== 'cargo') {
      g.fillStyle = 'rgba(236,234,227,.7)';
      g.font = '9px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText(tacRdWxN(B, v) + (p.roll ? '・翻覆' : ''), q.x, q.y - wid / 2 - 3);
    }
  });
}

/**
 * 民車車流：依速度分段把「時間等距」的車換算成位置，慢的路段車距自然變短；
 * 回堵時排隊（停走波）、車尾打雙黃燈；封閉車道在收窄前併入隔壁車道；對向車道經過現場會減速看熱鬧
 * @param {CanvasRenderingContext2D} g @param {*} G @param {Incident} inc @param {TacticalState} B
 * @param {{warnX:number}} R @param {number} T @param {number} W @param {number} mL @param {number} mR
 * @returns {{drawn: Record<number, number[][]>, obs: Record<number, number[][]>}} 畫出的民車與障礙物區段（測試用）
 */
function tacRdCivLayer(g, G, inc, B, R, T, W, mL, mR) {
  const rd = B.traf.rd,
    s = G.v.s,
    v0 = TAC_RD_VLIM[rd.k] / 3.6,
    flow = tacRdFlow(),
    night = tacRdNight(),
    warnX = R.warnX,
    gap = 45 / flow,
    hw = gap / v0,
    allC = tacRdAllClosed(rd);
  // 各車道的障礙物（事故車、我方車、警車、防撞車、拖吊車）
  const obs = /** @type {Record<number, number[][]>} */ ({});
  const add = (l, a, b) => (obs[l] || (obs[l] = [])).push([a, b]);
  for (const o of tacRdObst(B)) add(o.ln, o.x - o.h, o.x + o.h);
  for (const u of tacRdUnits(inc)) {
    const p = tacRdAt(rd, u.id);
    if (p) add(p.ln, p.x - tacRdLen(u) / 2, p.x + tacRdLen(u) / 2);
  }
  if (inc.pol === POL_ST.here) {
    const pp = tacRdPolPos(inc, B, warnX);
    add(pp.ln, pp.x - pp.h, pp.x + pp.h);
  }
  const hitO = (l, a, b) => (obs[l] || []).some(([c, d]) => a < d + 1.5 && b > c - 1.5);
  const obMax = (l) => Math.max(-1e9, ...(obs[l] || []).map((o) => o[1]));
  /** @type {Record<number, number[][]>} */
  const drawn = {};
  const free = (l, a, b) => !(drawn[l] || []).some(([c, d]) => a < d + 1 && b > c - 1);
  const put = (l, a, b) => (drawn[l] || (drawn[l] = [])).push([a, b]);
  const len = (v) => Math.max(v.L * s, v.L * 2.2),
    widOf = (v) => G.lw * (v.k === 'scoot' ? 0.24 : Math.min(0.62, (v.W / 2.5) * 0.62));
  /**
   * @param {number} l @param {number} m @param {number} y @param {number} dir 1 往下游 −1 往上游
   * @param {number} i @param {{brake?:boolean, haz?:boolean, park?:boolean}} st
   */
  const car = (l, m, y, dir, i, st) => {
    const c = tacRdCivPick(rd, l, i),
      L = len(c.v),
      x = G.sx(m);
    if (x < -L || x > W + L) return;
    const hm = L / s / 2;
    if (hitO(l, m - hm, m + hm) || !free(l, m - hm, m + hm)) return;
    put(l, m - hm, m + hm);
    const yy = c.v.k === 'scoot' ? y + (c.h - 0.5) * G.lw * 0.45 : y;
    g.save();
    g.translate(x, yy);
    g.rotate((G.sg > 0 ? Math.PI : 0) + (dir < 0 ? Math.PI : 0));
    tacRdCivCar(g, c.v.k, L, widOf(c.v), c.col, { brake: st.brake, haz: st.haz, night: night && !st.park, T, h: c.h });
    g.restore();
  };
  /**
   * 車流：segs 依行進順序 [起點 m, 終點 m, 速度 m/s]；回傳每台車的 [m, 序號, 速度]
   * @param {number[][]} segs @param {number} hwS @param {number} off
   */
  const stream = (segs, hwS, off) => {
    const tau = segs.map(([a, b, v]) => Math.abs(b - a) / Math.max(0.3, v)),
      tot = tau.reduce((x, y) => x + y, 0),
      n = Math.ceil(tot / hwS),
      out = [];
    for (let i = 0; i < n; i++) {
      let t = (((T + off + i * hwS) % tot) + tot) % tot,
        k = 0;
      while (k < segs.length - 1 && t > tau[k]) t -= tau[k++];
      const [a, b, v] = segs[k],
        m = a + (b - a) * Math.min(1, t / tau[k]);
      // 序號跟著車走：繞一圈後換一台
      out.push([m, i + Math.floor((T + off + i * hwS) / tot) * n, v]);
    }
    return out;
  };
  const top = mR + 80,
    bot = mL - 80,
    wz = -rd.Z - 25;
  // 路邊停車格：靜態停放的民車
  if (rd.shd && rd.shdN === '路邊停車格') {
    for (let m = Math.ceil(bot / 6.5) * 6.5, j = 0; m < top; m += 6.5, j++) {
      const k = Math.round(m / 6.5);
      if (tacRdHash(rd.sd, -1, k) < 0.45) continue;
      const c = tacRdCivPick(rd, -1, k);
      if (c.v.L > 5.5) continue;
      car(-1, m, G.ly(-1), 1, k, { park: true });
    }
  }
  // 本向車道
  const openL = [];
  for (let l = 0; l < rd.ln; l++) if (!tacRdClosed(rd, l)) openL.push(l);
  for (let l = 0; l < rd.ln; l++) {
    const closed = tacRdClosed(rd, l),
      y = G.ly(l),
      mg = Math.max(warnX, obMax(l)) + 4, // 封閉車道的併入點
      tgt = openL.length ? openL.reduce((a, b) => (Math.abs(b - l) < Math.abs(a - l) ? b : a)) : -1,
      v1 = v0 * (rd.cl.length ? 0.8 : 1);
    if (rd.qL > 15) {
      // 回堵：從瓶頸往上游排隊，停走波讓車陣微微前後移動
      const hq = Math.max(closed ? mg : warnX + 12, obMax(l) + 3),
        qE = hq + rd.qL;
      let m = hq,
        j = 0;
      const ids = [];
      while (m < Math.min(qE, top) && j < 400) {
        const c = tacRdCivPick(rd, l, 50000 + j),
          L = c.v.L;
        ids.push([m + L / 2, j]);
        m += L + 2.2;
        j++;
      }
      ids.forEach(([mm, jj], q) => {
        const wv = 1.2 * Math.max(0, Math.sin(T * 0.7 - jj * 0.45));
        car(l, mm - wv, y, 1, 50000 + jj, { brake: wv < 0.6, haz: q >= ids.length - 2 });
      });
      // 回堵車尾後方來車：減速接上車尾
      for (const [mm, i] of stream(
        [
          [top, qE + 70, v1],
          [qE + 70, qE + 4, v1 * 0.45],
        ],
        hw,
        l * 1.7,
      ))
        car(l, mm, y, 1, i, { brake: mm < qE + 70 });
      // 通過瓶頸的車：慢速通過作業區後加速離開
      if (!closed && !allC)
        for (const [mm, i] of stream(
          [
            [hq, wz, v1 * 0.3],
            [wz, bot, v1 * 0.75],
          ],
          Math.max(hw, 20 / (v1 * 0.3)),
          l * 2.3,
        ))
          car(l, mm, y, 1, 90000 + i, { brake: mm > wz });
      continue;
    }
    if (!closed) {
      for (const [mm, i] of stream(
        [
          [top, warnX + 60, v1],
          [warnX + 60, wz, v1 * 0.5],
          [wz, bot, v1 * 0.85],
        ],
        hw,
        l * 1.7,
      ))
        car(l, mm, y, 1, i, { brake: mm < warnX + 60 && mm > wz });
    } else if (tgt >= 0) {
      // 封閉車道：車距拉大（多數早已變換車道），收窄前斜向併入隔壁開放車道
      for (const [mm, i] of stream(
        [
          [top, mg + 50, v1],
          [mg + 50, mg, v1 * 0.5],
        ],
        hw * 2,
        l * 1.1,
      )) {
        const f = Math.max(0, Math.min(1, (mg + 35 - mm) / 35));
        if (f >= 1) continue;
        if (f > 0.5) {
          const c = tacRdCivPick(rd, l, 70000 + i),
            hm = len(c.v) / s / 2;
          if (!free(tgt, mm - hm, mm + hm)) continue;
        }
        car(f > 0.5 ? tgt : l, mm, y + (G.ly(tgt) - y) * f, 1, 70000 + i, { brake: mm < mg + 50 });
      }
    }
  }
  // 路肩暫時供車輛通行：警方引導下慢速通過
  if (rd.shT)
    for (const [mm, i] of stream([[top, bot, v0 * 0.3]], Math.max(hw, 20 / (v0 * 0.3)), 0.6))
      car(-1, mm, G.ly(-1), 1, 120000 + i, { brake: mm > wz && mm < warnX });
  // 對向車道：經過現場減速；借用對向車道時，作業區那一段不畫對向車
  for (let l = rd.ln; l < rd.ln + rd.opp; l++) {
    const y = G.ly(l);
    for (const [mm, i] of stream(
      [
        [bot, -rd.Z - 40, v0],
        [-rd.Z - 40, rd.Z + 40, v0 * 0.55],
        [rd.Z + 40, top, v0],
      ],
      hw * 1.15,
      l * 2.9,
    )) {
      if (rd.tpl === 'contra' && l === rd.ln && mm > -rd.Z - 40 && mm < warnX + 40) continue;
      car(l, mm, y, -1, i, { brake: mm > -rd.Z - 40 && mm < -rd.Z + 10 });
    }
  }
  return { drawn, obs };
}
