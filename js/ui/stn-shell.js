// 分隊平面圖的底圖：地板材質、牆、門窗、走廊、樓梯、車庫地坪與不會動的傢俱，整張存成一張圖，狀態改變時才重畫
// 每個分隊的地板、沙發、寢具與車庫地坪顏色由分隊編號決定，不用亂數；各房間擺什麼在 stn-fit.js（一樓）、stn-fit-upper.js（二、三樓）、stn-fit-top.js（四樓）
// 會動的（螢幕、火、風扇、人）仍由 stn-rooms.js 等各房間的函式每格畫在上面
'use strict';

/** 平面圖上一公尺是幾個像素（與人的大小相配） */
const STN_M = 12;
/** 分隊專用的地板：車庫環氧地坪、健身房橡膠地墊、室內球場木地板 @type {Record<string, { c: string, p: string, l: string, m: number, c2?: string }>} */
const STN_FLOOR = {
  bayG: { c: '#3f4a46', p: 'epoxy', l: 'rgba(0,0,0,.14)', m: 3.6 },
  bayB: { c: '#3d4650', p: 'epoxy', l: 'rgba(0,0,0,.14)', m: 3.6 },
  bayR: { c: '#4a403d', p: 'epoxy', l: 'rgba(0,0,0,.14)', m: 3.6 },
  rubber: { c: '#30363d', p: 'check', l: 'rgba(0,0,0,.22)', m: 1, c2: 'rgba(255,255,255,.025)' },
  court: { c: '#7d5a37', p: 'wood', l: 'rgba(40,20,6,.3)', m: 0.34 },
  steel: { c: '#3e454b', p: 'check', l: 'rgba(0,0,0,.2)', m: 0.5, c2: 'rgba(255,255,255,.03)' },
};
/** 房間鋪什麼：依分隊編號挑一種 @type {Record<string, string[]>} */
const STN_FLOOR_OF = {
  bay: ['bayG', 'bayB', 'bayG', 'bayR', 'bayB'],
  hall: ['terra', 'terrag', 'greytile'],
  desk: ['cream', 'terra', 'greytile', 'ash'],
  dine: ['ash', 'cream', 'oak', 'terra'],
  kitch: ['kitch', 'kred', 'greytile'],
  office: ['carpet', 'vinyl', 'carpetb'],
  bath: ['bathb', 'bathp', 'greytile'],
  comp: ['conc'],
  store: ['epoxyg', 'conc', 'epoxy'],
  boss: ['oak', 'walnut', 'ash'],
  crew: ['ash', 'oak', 'vinyl', 'walnut'],
  wash: ['bathb', 'greytile', 'kitch'],
  gym: ['rubber'],
  brief: ['vinyl', 'carpetb', 'terra', 'carpet'],
};
/** 沙發、寢具、牆的顏色（每個分隊一套） */
const STN_SOFA = ['#4d5f7c', '#7b4f46', '#4f6a5e', '#8b6a4c', '#6d7480'];
const STN_BLANKET = ['#4f6f96', '#5f7f6a', '#7a6a8f', '#8a6a55', '#5a6c7c'];
const STN_WALL = ['#8b9298', '#938d83', '#85929a', '#8d9189'];

/** 這個分隊的地板 @param {string} k @param {number} si */
function stnFloorOf(k, si) {
  const a = STN_FLOOR_OF[k] || [k],
    id = a[Math.floor(hsh(si + 3, k.length * 7 + k.charCodeAt(0)) * a.length) % a.length];
  return STN_FLOOR[id] || FN_FLOOR[id] || FN_FLOOR.conc;
}

/** 擺傢俱的工具：位置用畫布座標的左上角與寬高，傢俱長相沿用戰術圖的 FN_ART */
class StnKit {
  /** @param {any} g @param {number} si */
  constructor(g, si) {
    this.g = g;
    this.si = si;
    this.n = 0;
    this.pub = 0; // 洽公入口的位置
    this.P = new FnPen(g, STN_M, 0, 2);
    const at = (/** @type {string[]} */ a, /** @type {number} */ k) => a[Math.floor(hsh(si + 5, k) * a.length)];
    this.sofa = at(STN_SOFA, 611);
    this.quilt = at(STN_BLANKET, 612);
    this.wood = at(['#8a6340', '#9c7549', '#6f4c30', '#a98a5e'], 613);
  }
  /** 一件傢俱；o.rot 0 背靠上牆、1 右、2 下、3 左；o.flat 不畫影子 @param {string} k @param {number} x @param {number} y @param {number} w @param {number} h @param {any} [o] */
  put(k, x, y, w, h, o = {}) {
    const g = this.g,
      rot = o.rot || 0;
    if (!o.flat) this.shade(x, y, w, h, o.rd);
    g.save();
    g.translate(x + w / 2, y + h / 2);
    if (rot) g.rotate((rot * Math.PI) / 2);
    this.seed(o.sd);
    FN_ART[k](this.P, rot % 2 ? h : w, rot % 2 ? w : h, o);
    g.restore();
  }
  /** 同一間房第幾件就固定是什麼顏色 @param {number} [sd] */
  seed(sd) {
    this.P.sd = Math.floor(hsh(this.si * 31 + (sd === undefined ? this.n++ : 400 + sd), 617) * 233280);
  }
  /** 物件的影子 @param {number} x @param {number} y @param {number} w @param {number} h @param {any} [rd] 圓的 */
  shade(x, y, w, h, rd) {
    const g = this.g;
    g.fillStyle = 'rgba(0,0,0,.28)';
    if (!rd) return g.fillRect(x + 0.9, y + 1.2, w, h);
    g.beginPath();
    g.ellipse(x + w / 2 + 0.9, y + h / 2 + 1.2, w / 2, h / 2, 0, 0, TAU);
    g.fill();
  }
  /** 有影子的方塊 @param {number} x @param {number} y @param {number} w @param {number} h @param {string} c @param {number} [r] 圓角（像素） */
  box(x, y, w, h, c, r = 0.6) {
    this.shade(x, y, w, h);
    this.P.box(x, y, w, h, c, r / STN_M);
  }
  /** 平貼的色塊 @param {number} x @param {number} y @param {number} w @param {number} h @param {string} c */
  flat(x, y, w, h, c) {
    this.g.fillStyle = c;
    this.g.fillRect(x, y, w, h);
  }
  /** @param {string} c @param {number} w @param {number[][]} pts */
  line(c, w, pts) {
    const g = this.g;
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
  }
  /** @param {number} x @param {number} y @param {number} q @param {string} c */
  dot(x, y, q, c) {
    const g = this.g;
    g.fillStyle = c;
    g.beginPath();
    g.arc(x, y, q, 0, TAU);
    g.fill();
  }
  /** 椅子；a 面向角度（與人相同） @param {number} x @param {number} y @param {number} a @param {string} [c] @param {number} [s] */
  chair(x, y, a, c = '#4b5563', s = 0.56) {
    this.shade(x - (s * STN_M) / 2, y - (s * STN_M) / 2, s * STN_M, s * STN_M);
    fnChair(this.P, x, y, a - Math.PI / 2, c, s);
  }
  /** 鋪一塊地板 @param {number} x @param {number} y @param {number} w @param {number} h @param {any} F */
  floor(x, y, w, h, F) {
    if (w <= 0 || h <= 0) return;
    this.flat(x, y, w, h, F.c);
    fnFloorPat(this.g, [x, y, w, h], F, STN_M, this.si * 7 + Math.round(x + y));
  }
}

/** 各房間不會動的傢俱，鍵為房間代號 @type {Record<string, (K: StnKit, R: any, o: any) => void>} */
const STN_STILL = {};

/** 壓在花紋上的小字：先描暗邊 @param {any} g @param {string} s @param {number} x @param {number} y @param {number} [w] 描邊粗細 */
function stnTxt(g, s, x, y, w = 1.7) {
  g.lineWidth = w;
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(8,10,13,.72)';
  g.strokeText(s, x, y);
  g.fillText(s, x, y);
}

/** 目前存好的底圖（同時只看一個分隊，留一張就好） @type {{ key: string, c: HTMLCanvasElement | null }} */
const STN_BASE = { key: '', c: null };
/**
 * 畫底圖：條件沒變就貼上次那張。主迴圈裡重畫底圖時回傳 true：這一格先到此為止，其餘下一格再畫
 * @param {any} g @param {any} L @param {number} si @param {any} o 影響擺設的狀態 @returns {boolean | undefined}
 */
function stnBase(g, L, si, o) {
  const d = g.getTransform ? g.getTransform().a : 1,
    key = JSON.stringify([si, L.W, L.H, d, L.slots, L.topKey, o]);
  if (STN_BASE.key !== key || !STN_BASE.c) {
    const c = STN_BASE.c || document.createElement('canvas');
    c.width = Math.ceil(L.W * d);
    c.height = Math.ceil(L.H * d);
    const cg = c.getContext('2d');
    if (!cg) return undefined;
    cg.setTransform(d, 0, 0, d, 0, 0);
    stnPaintBase(cg, L, si, o);
    STN_BASE.c = c;
    STN_BASE.key = key;
    if (FRAME.t0) return (FRAME.scene = true);
  }
  g.drawImage(STN_BASE.c, 0, 0, STN_BASE.c.width / d, STN_BASE.c.height / d);
  return undefined;
}

/** @param {any} g @param {any} L @param {number} si @param {any} o */
function stnPaintBase(g, L, si, o) {
  const K = new StnKit(g, si),
    W = L.W,
    sx = L.stair.x,
    xr = W - 6,
    wall = STN_WALL[Math.floor(hsh(si + 5, 615) * STN_WALL.length)];
  K.flat(0, 0, W, L.H, '#11151a');
  // 牆體：一整塊，再把各房間的地板挖進去
  const mass = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => {
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.fillRect(x + 1.5, y + 2, w, h);
    K.flat(x, y, w, h, '#0a0d10');
    K.flat(x + 0.7, y + 0.7, w - 1.4, h - 1.4, wall);
    K.flat(x + 0.7, y + 0.7, w - 1.4, 0.8, 'rgba(255,255,255,.28)');
  };
  const F = stnFloors(L);
  mass(sx - 2, L.stair.y, xr - sx + 5, L.H - 1 - L.stair.y);
  mass(3, L.gy - 2, W - 6, F[0].b + 3 - (L.gy - 2));
  for (const f of F.slice(1)) mass(3, f.t - 3, W - 6, f.b + 3 - (f.t - 3));
  stnPaintGarage(K, L, o.used);
  // 著裝區：膠墊
  K.floor(7, L.cy0 + 1, W - 14, L.ch0 - 2, STN_FLOOR.steel);
  // 走廊
  const hall = stnFloorOf('hall', si);
  for (const f of F) {
    K.floor(7, f.hy - 4, sx - 7, 8, hall);
    K.flat(7, f.hy - 4, sx - 7, 1, 'rgba(0,0,0,.28)');
  }
  stnPaintStair(K, L, F);
  // 房間
  K.pub = L.door.pub;
  for (const [k, R, fl, doors] of stnRoomList(L)) {
    K.n = k.charCodeAt(0) * 3;
    K.floor(R.x + 1.5, R.y + 1.5, R.w - 3, R.h - 3, stnFloorOf(fl, si));
    for (const dx of doors) stnPaintDoor(K, dx, R.y, k, stnFloorOf(fl, si));
    g.save();
    g.beginPath();
    g.rect(R.x + 1, R.y + 1, R.w - 2, R.h - 2);
    g.clip();
    STN_STILL[k](K, R, o);
    stnCeilLight(g, R);
    g.restore();
    stnWallRim(g, R);
  }
  // 樓梯口通著裝區
  stnPaintDoor(K, L.stairMid, L.yA, 'stair', hall);
  stnPaintWindows(K, L, o.sky);
}

/** 各樓層：t 走廊上緣、b 樓層下緣、hy 走廊中線 @param {any} L @returns {{ t: number, b: number, hy: number, n: string }[]} */
function stnFloors(L) {
  const a = [
    { t: L.yA, b: L.yB + L.hB, hy: L.h1Y, n: '1F' },
    { t: L.y2 - 9, b: L.y2 + L.hF, hy: L.h2Y, n: '2F' },
    { t: L.y3 - 9, b: L.y3 + L.hG, hy: L.h3Y, n: '3F' },
  ];
  if (L.top) a.push({ t: L.y4 - 9, b: L.H - 3, hy: L.h4Y, n: '4F' });
  return a;
}

/** 房間清單：[代號, 範圍, 地板, 門] @param {any} L @returns {[string, any, string, number[]][]} */
function stnRoomList(L) {
  const d = L.door;
  /** @type {[string, any, string, number[]][]} */
  const a = [
    ['desk', L.desk, 'desk', [d.desk, d.pub]],
    ['dine', L.dine, 'dine', [d.dine]],
    ...['office', 'bath', 'comp', 'store', 'boss', 'crew', 'wash', 'gym', 'brief'].map(
      (k) => /** @type {[string, any, string, number[]]} */ ([k, L[k], k, [d[k]]]),
    ),
  ];
  if (L.top) a.push([L.topKey, L.top, STN_TOP_FLOOR[L.topKey] || 'vinyl', [d.top]]);
  if (L.cache) a.push(['cache', L.cache, 'conc', [d.cache]]);
  return a;
}

/** 門：牆上開口與打開的門片；洽公入口是玻璃自動門，澡堂與樓梯口沒有門片 @param {StnKit} K @param {number} x 門中央 @param {number} y 牆的位置 @param {string} k @param {any} F */
function stnPaintDoor(K, x, y, k, F) {
  const top = k === 'desk' || k === 'dine' || k === 'stair' ? 4.5 : 1.5;
  K.flat(x - 5, y - top, 10, top + 2, F.c);
  K.flat(x - 5.8, y - top, 0.9, top + 1.6, '#3a3f45');
  K.flat(x + 4.9, y - top, 0.9, top + 1.6, '#3a3f45');
  if (k === 'stair') return;
  if (k === 'desk' && x < K.pub + 1) {
    K.flat(x - 5, y - 1.2, 3, 1.1, 'rgba(165,215,235,.85)');
    K.flat(x + 2, y - 1.2, 3, 1.1, 'rgba(165,215,235,.85)');
    K.flat(x - 6, y + 3, 12, 6, 'rgba(38,44,50,.75)'); // 踏墊
    return;
  }
  if (k === 'bath') {
    // 門簾
    for (let i = 0; i < 4; i++) K.flat(x - 4.8 + i * 2.5, y - 0.4, 2.1, 2.2, i % 2 ? '#3f6f96' : '#4c82ad');
    return;
  }
  const g = K.g;
  g.fillStyle = 'rgba(0,0,0,.2)';
  g.beginPath();
  g.moveTo(x + 5, y + 1);
  g.arc(x + 5, y + 1, 9, Math.PI / 2, Math.PI);
  g.fill();
  K.flat(x + 4, y + 1, 1.5, 9, '#a07a4c');
  K.flat(x + 4, y + 9, 1.5, 0.8, '#d8c296');
}

/** 天花板的燈光：中央亮、牆邊暗 @param {any} g @param {any} R */
function stnCeilLight(g, R) {
  const n = Math.max(1, Math.round(R.w / 85));
  for (let i = 0; i < n; i++) {
    const x = R.x + (R.w * (i + 0.5)) / n,
      y = R.y + R.h / 2,
      q = Math.max(R.w / n, R.h) * 0.62,
      gr = g.createRadialGradient(x, y, 2, x, y, q);
    gr.addColorStop(0, 'rgba(255,244,220,.1)');
    gr.addColorStop(1, 'rgba(255,244,220,0)');
    g.fillStyle = gr;
    g.fillRect(R.x, R.y, R.w, R.h);
  }
}
/** 牆在地板上的影子（光從左上方來） @param {any} g @param {any} R */
function stnWallRim(g, R) {
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(R.x + 1.5, R.y + 1.5, R.w - 3, 1.6);
  g.fillRect(R.x + 1.5, R.y + 3, 1.3, R.h - 4.5);
  g.strokeStyle = 'rgba(8,10,12,.85)';
  g.lineWidth = 0.7;
  g.strokeRect(R.x + 1.5, R.y + 1.5, R.w - 3, R.h - 3);
}

/** 外牆的窗：左側每間一扇、右側樓梯間每層一扇 @param {StnKit} K @param {any} L @param {string} sky day／dusk／night */
function stnPaintWindows(K, L, sky) {
  const c = sky === 'day' ? '#a9d4ee' : sky === 'dusk' ? '#f0a560' : '#2c4a6e',
    g = K.g;
  const win = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ h) => {
    K.flat(x, y - 0.8, 3.4, h + 1.6, '#e3e7ea');
    K.flat(x + 0.8, y, 1.8, h, c);
    K.flat(x, y + h / 2 - 0.4, 3.4, 0.8, '#e3e7ea');
  };
  for (const R of [L.desk, L.office, L.boss, L.gym, ...(L.top ? [L.top] : [])]) {
    const y = R.y + R.h * 0.4,
      h = Math.min(18, R.h * 0.36);
    win(3.3, y, h);
    if (sky === 'night') continue;
    // 照進來的光：兩片斜斜的亮塊
    g.fillStyle = sky === 'day' ? 'rgba(255,241,200,.15)' : 'rgba(255,170,90,.16)';
    for (const e of [0, 0.5]) {
      g.beginPath();
      g.moveTo(R.x + 2, y + h * e + 0.6);
      g.lineTo(R.x + 30, y + h * e + 9);
      g.lineTo(R.x + 30, y + h * (e + 0.5) + 8);
      g.lineTo(R.x + 2, y + h * (e + 0.5) - 0.6);
      g.fill();
    }
  }
  for (const f of stnFloors(L)) win(L.W - 6.6, f.hy - 5, 10);
}

/** 樓梯：樓層平台之間一段段踏階、兩側扶手；一樓那段左邊是救護背心櫃 @param {StnKit} K @param {any} L @param {any[]} F */
function stnPaintStair(K, L, F) {
  const R = L.stair,
    x0 = R.x + 1.5,
    w = R.w - 3,
    yB = R.y + R.h;
  K.floor(x0, R.y + 1.5, w, R.h - 3, stnFloorOf('hall', K.si));
  const seg = (/** @type {number} */ x, /** @type {number} */ a, /** @type {number} */ b) => {
    const ww = R.x + R.w - 3 - x,
      n = Math.max(2, Math.round((b - a) / 5)),
      s = (b - a) / n;
    K.flat(x - 1, a - 1, ww + 2, b - a + 2, 'rgba(0,0,0,.35)');
    for (let i = 0; i < n; i++) {
      // 愈往上的踏階愈亮
      const v = Math.round(92 + 46 * (1 - i / n));
      K.flat(x, a + i * s, ww, s - 0.7, 'rgb(' + v + ',' + (v + 2) + ',' + (v - 1) + ')');
      K.flat(x + 2, a + i * s + s - 1.5, ww - 4, 0.7, 'rgba(232,200,90,.3)');
    }
    for (const q of [x, x + ww]) {
      K.line('#20262b', 2.4, [[q, a - 1], [q, b + 1]]); // prettier-ignore
      K.line('#aeb6bb', 1.1, [[q, a - 1], [q, b + 1]]); // prettier-ignore
    }
  };
  seg(R.x + 16, R.y + 14, L.h1Y - 8);
  for (let i = 0; i < F.length; i++) {
    const b = i + 1 < F.length ? F[i + 1].hy - 8 : yB - 5;
    if (b - F[i].hy > 24) seg(R.x + 6, F[i].hy + 8, b);
    // 走廊接樓梯的開口
    K.flat(R.x - 2.2, F[i].hy - 3.6, 5, 7.2, stnFloorOf('hall', K.si).c);
  }
  // 救護背心櫃：背心與頭盔跟著救護裝備線升級變化
  const E = stnKitLook('ems');
  for (let y = R.y + 14; y + 9 <= L.h1Y - 8; y += 10) {
    K.box(R.x + 2.5, y, 10, 8.8, '#66727c', 0.6);
    K.flat(R.x + 3.5, y + 1, 8, 6.8, '#1d242a');
    K.flat(R.x + 4, y + 1.5, 4.6, 5.8, E.coat);
    K.flat(R.x + 4, y + 4, 4.6, 0.9, E.trim);
    K.dot(R.x + 10, y + 4.4, 1.6, E.helmet);
  }
}

/** 車庫地坪：車位線、排水溝、車輪擋、胎痕、柱子與後牆的器材 @param {StnKit} K @param {any} L @param {number} used 有車的車位數 */
function stnPaintGarage(K, L, used) {
  const W = L.W,
    n = Math.max(1, L.slots || 1),
    per = Math.ceil(n / L.lv),
    bw = (W - 16) / per,
    g = K.g,
    fl = stnFloorOf('bay', K.si);
  for (let r = 0; r < L.lv; r++) {
    const gy = L.gy + r * (STN_GH + STN_LANE);
    K.floor(7, gy + 1, W - 14, STN_GH - 2, fl);
    // 燈管的亮帶
    for (const f of [0.28, 0.72]) {
      const y = gy + STN_GH * f,
        gr = g.createLinearGradient(0, y - 20, 0, y + 20);
      gr.addColorStop(0, 'rgba(235,242,250,0)');
      gr.addColorStop(0.5, 'rgba(235,242,250,.09)');
      gr.addColorStop(1, 'rgba(235,242,250,0)');
      g.fillStyle = gr;
      g.fillRect(7, y - 20, W - 14, 40);
    }
    // 門口的截水溝
    K.flat(7, gy + 4, W - 14, 3, '#23282c');
    for (let x = 9; x < W - 9; x += 3) K.flat(x, gy + 4.5, 1.6, 2, '#6f787d');
    for (let i = 0; i < per; i++) {
      const x = 8 + i * bw,
        q = (r * per + i) * 13 + K.si;
      // 兩道輪胎痕與地上的油漬
      for (const e of [-1, 1]) {
        const tx = x + bw / 2 + e * Math.min(bw * 0.25, 9);
        g.fillStyle = 'rgba(10,10,10,.13)';
        g.fillRect(tx - 1.6, gy + 8, 3.2, STN_GH - 26);
      }
      if (hsh(q, 631) < 0.4) {
        g.fillStyle = 'rgba(12,10,8,.24)';
        g.beginPath();
        g.ellipse(x + bw * 0.5, gy + 62 + hsh(q, 632) * 20, 4 + hsh(q, 633) * 4, 3, 0.4, 0, TAU);
        g.fill();
      }
      // 車輪擋
      K.box(x + bw * 0.22, gy + STN_GH - 17.5, bw * 0.56, 2.4, '#d8b13a', 1);
      for (let j = 0; j < 4; j++) K.flat(x + bw * (0.25 + j * 0.14), gy + STN_GH - 17.3, bw * 0.06, 2, '#1d2023');
      if (i) {
        // 車位線與門邊的柱子（黃黑警示）
        K.flat(x - 0.7, gy + 9, 1.4, STN_GH - 24, 'rgba(234,196,70,.62)');
        K.box(x - 2.6, gy - 1, 5.2, 5.4, '#9aa1a6', 0.4);
        K.flat(x - 2.6, gy + 1, 5.2, 1.2, '#1d2023');
        K.flat(x - 2.6, gy + 3, 5.2, 1.2, '#e0b32e');
      }
    }
    stnPaintBayWall(K, L, gy, per, bw, r);
  }
  for (let i = used; i < n; i++) {
    const x = 8 + (i % per) * bw + bw / 2,
      gy = L.gy + Math.floor(i / per) * (STN_GH + STN_LANE);
    stnPaintFreeBay(K, x, gy + STN_GH / 2 - 2, bw, i, i - used);
  }
}
/** 車庫後牆一排東西：水帶捲盤、滅火器、充電座、工具車、洗車用具 @param {StnKit} K @param {any} L @param {number} gy @param {number} per @param {number} bw @param {number} r */
function stnPaintBayWall(K, L, gy, per, bw, r) {
  const y = gy + STN_GH - 9.5;
  for (let i = 0; i < per; i++) {
    const x = 8 + i * bw + 3,
      w = bw - 6,
      k = (i * 3 + r * 2 + K.si) % 5;
    if (k === 0) {
      // 洗車水管捲盤
      K.dot(x + 4.4, y + 4.6, 3.8, 'rgba(0,0,0,.3)');
      K.dot(x + 4, y + 4, 3.8, '#a83a30');
      K.dot(x + 4, y + 4, 2.2, '#2a2f33');
      K.dot(x + 4, y + 4, 0.9, '#c9ced1');
      K.box(x + 10, y + 2, 5, 5, '#3f7fa8', 1);
    } else if (k === 1) {
      K.put('toolbox', x + 1, y + 0.5, Math.min(13, w * 0.5), 7);
      for (let j = 0; j < 2; j++) K.dot(x + w - 4 - j * 5, y + 4.4, 2, '#c5352c');
    } else if (k === 2) {
      K.put('shelf', x + 1, y + 1, Math.min(w - 2, 26), 6.5, { cols: ['#c9473d', '#d8d3c4', '#4a5258', '#e0b32e'] });
    } else if (k === 3) {
      // 充電座：手電筒、無線電、攝影機
      K.box(x + 1, y + 2, Math.min(w - 2, 20), 5, '#3a4249', 0.6);
      for (let j = 0; j < 4; j++) {
        K.flat(x + 3 + j * 4.4, y + 3, 2.6, 2.6, '#14181b');
        K.flat(x + 3.8 + j * 4.4, y + 5.9, 1, 0.7, j % 3 ? '#4fd08a' : '#e0a63a');
      }
    } else {
      // 掃具與交通錐
      K.line('#a07a4c', 1, [[x + 2, y + 2], [x + 13, y + 3]]); // prettier-ignore
      K.flat(x + 12, y + 1.4, 3, 3.6, '#c9a04a');
      for (let j = 0; j < 2; j++) {
        K.box(x + w - 7 - j * 7, y + 2, 5, 5, '#c9571f', 0.6);
        K.dot(x + w - 4.5 - j * 7, y + 4.5, 1.5, '#f2f2ee');
        K.dot(x + w - 4.5 - j * 7, y + 4.5, 0.7, '#e2661f');
      }
    }
  }
}
/** 空車位上放什麼：依分隊輪流，一個分隊最多一張桌球桌，其餘是隊員機車、水帶捲、物資棧板或空著 @param {StnKit} K @param {number} cx @param {number} cy @param {number} bw @param {number} i 第幾個車位 @param {number} j 第幾個空位 */
function stnPaintFreeBay(K, cx, cy, bw, i, j) {
  const kind = ['moto', '', 'pong', '', 'hose', 'pallet', '', 'moto', '', 'hose'][(j + (K.si % 3)) % 10];
  K.n = 300 + i * 5;
  if (kind === 'pong' && bw > 34) {
    K.box(cx - 11, cy - 20, 22, 40, '#2f6b57', 0.5);
    K.g.strokeStyle = 'rgba(245,245,240,.8)';
    K.g.lineWidth = 0.7;
    K.g.strokeRect(cx - 10.2, cy - 19.2, 20.4, 38.4);
    K.line('rgba(245,245,240,.55)', 0.5, [[cx, cy - 19], [cx, cy + 19]]); // prettier-ignore
    K.line('#e8ecee', 1.1, [[cx - 13, cy], [cx + 13, cy]]); // prettier-ignore
    K.dot(cx - 5, cy - 14, 1.9, '#b83c34');
    K.dot(cx + 4, cy + 13, 1.9, '#2f5f9c');
  } else if (kind === 'pallet') {
    K.put('pallet', cx - 9, cy + 8, 18, 17, { v: 'wrap' });
    K.put('pallet', cx - 9, cy - 14, 18, 17, { v: 'box' });
  } else if (kind === 'moto') {
    for (let k = 0; k < 3; k++) {
      K.shade(cx - 13 + k * 10, cy + 6, 5, 19);
      motoAt(K.g, cx - 10.5 + k * 10, cy + 16, -Math.PI / 2, 20, { id: K.si * 7 + i + k });
    }
  } else if (kind === 'hose') {
    for (let k = 0; k < 6; k++) {
      const x = cx - 8 + (k % 3) * 8,
        y = cy + 12 + Math.floor(k / 3) * 9;
      K.dot(x + 0.8, y + 1, 3.6, 'rgba(0,0,0,.3)');
      K.dot(x, y, 3.6, k % 2 ? '#c9c4b4' : '#b3473a');
      K.dot(x, y, 2.3, k % 2 ? '#a9a493' : '#8c352b');
      K.dot(x, y, 1, '#2a2f33');
    }
  }
}
