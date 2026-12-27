// 路底的俯視圖：依前方是什麼收尾（市區迴車道、海堤、碼頭、河岸、山邊、田邊、工業區、設施大門）
// 分兩次畫：roadEndPads 在路面之前鋪底，roadEndTops 在標線之後放護欄、車止與雜物。只負責畫面，隨機用 hsh()
'use strict';
/** @typedef {{ x: number, y: number, k: number, u: number, v: number, w: number, col: string, t: string }} RoadEnd */
let ROAD_ENDS = /** @type {{ src: any, m: Map<number, string> }} */ ({ src: null, m: new Map() });
/** 前方大片是水（海或港灣），而不是一條河 */
function endAtSea(x, y, u, v) {
  let n = 0;
  for (let i = -2; i <= 2; i++)
    for (let j = 2; j <= 6; j++) {
      const a = x + u * j - v * i,
        b = y + v * j + u * i;
      if (a < 0 || b < 0 || a >= N || b >= N || TR[K(a, b)] === 1) n++;
    }
  return n >= 20;
}
/** 路底的種類；空字串表示不用收尾 @param {number} u @param {number} v 路底朝外的方向 */
function endKind(x, y, k, u, v) {
  const a = x + u,
    b = y + v;
  if (a < 0 || b < 0 || a >= N || b >= N) return 'off';
  const q = K(a, b),
    L = lmkAt(a, b);
  if (isHW(q)) return 'wall';
  if (surf(q)) return '';
  if (L || inFacility(a, b) || TR[q] === 4) return L && L.m.k === 'lake' ? 'river' : 'gate';
  if (TR[q] === 1) return endAtSea(x, y, u, v) ? 'sea' : 'river';
  if (TR[q] === 3) return 'quay';
  if (TR[q] === 7) return 'ind';
  if (TR[q] === 5) return 'farm';
  if (TR[q] === 2 || TR[q] === 6) return 'hill';
  if (!mapUrban(x, y)) return 'farm';
  return ['loop', 'wall', 'lane'][Math.floor(hsh(k, 61) * 3)];
}
/** 這一格若是路底就回傳收尾資料 @param {number[]} ds @returns {RoadEnd | null} */
function roadEndOf(x, y, k, ds) {
  if (ds.length !== 1 || RD[k] === 7 || RG[k] === RGK.TWY) return null; // 國道終點由 hwTails 收尾；滑行道盡頭是跑道頭，不是路底
  if (ROAD_ENDS.src !== ROUTES) ROAD_ENDS = { src: ROUTES, m: new Map() };
  const u = -DIR[ds[0]][0],
    v = -DIR[ds[0]][1];
  if (RG[k] === RGK.AIRS && onAirport(x + u, y + v)) return null; // 場內道路接到塔台、油庫：不是大門
  let t = ROAD_ENDS.m.get(k);
  if (t === undefined) ROAD_ENDS.m.set(k, (t = endKind(x, y, k, u, v)));
  const s = sty(k);
  return t ? { x, y, k, u, v, w: s.w, col: s.col, t } : null;
}
/** 以路底格中心為原點、+x 朝外、1 單位＝一格的座標畫 @param {(h: (i: number) => number) => void} fn */
function inEnd(e, c, fn) {
  ctx.save();
  ctx.translate(e.x * c + c / 2, e.y * c + c / 2);
  ctx.rotate(Math.atan2(e.v, e.u));
  ctx.scale(c, c);
  fn((i) => hsh(e.k, i));
  ctx.restore();
}
const endR = (x, y, w, h, col) => {
  ctx.fillStyle = col;
  ctx.fillRect(x, y, w, h);
};
const endO = (x, y, r, col) => {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
};
const endL = (p, col, w) => {
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.beginPath();
  p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
  ctx.stroke();
};
/** 一棵樹：影子、樹冠、亮面 */
function endTree(x, y, r, col) {
  endO(x + r * 0.25, y + r * 0.3, r, 'rgba(0,0,0,.28)');
  endO(x, y, r, col);
  endO(x - r * 0.25, y - r * 0.28, r * 0.5, 'rgba(255,255,255,.1)');
}
/** 不規則的一塊地（邊緣有高低，不是正圓） */
function endPatch(x, y, rx, ry, col, h) {
  ctx.fillStyle = col;
  ctx.beginPath();
  for (let i = 0; i <= 12; i++) {
    const a = (i * TAU) / 12,
      r = 0.84 + 0.24 * h(80 + (i % 12));
    ctx.lineTo(x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r);
  }
  ctx.fill();
}
/** 鋪底：畫在路面之前 @type {Record<string, (e: RoadEnd, h: (i: number) => number, near: boolean) => void>} */
const END_PAD = {
  // 接到地圖外：路面直接延伸出去
  off: (e) => endR(0, -e.w / 2, 0.52, e.w, e.col),
  // 市區：加寬的迴車道，外圈緣石與人行道
  loop: (e, h) => {
    const r = Math.max(0.34, Math.min(0.42, e.w * 0.68));
    endO(0.05, 0, r + 0.055, '#6d6a62');
    endO(0.05, 0, r + 0.02, '#8e8a80');
    endO(0.05, 0, r, e.col);
    if (r > 0.38 && h(3) < 0.6) {
      endO(0.07, 0, 0.12, '#8e8a80');
      endO(0.07, 0, 0.1, '#3e5537');
    }
  },
  // 市區：頂到別人家圍牆的死巷
  wall: (e) => {
    endR(0, -e.w / 2 - 0.05, 0.36, e.w + 0.1, '#8e8a80');
    endR(0, -e.w / 2, 0.33, e.w, e.col);
  },
  // 市區：車道收窄，接成行人走的小巷
  lane: (e) => {
    endR(0.1, -0.1, 0.42, 0.2, '#6d6a62');
    ctx.fillStyle = e.col;
    ctx.beginPath();
    ctx.moveTo(-0.02, -e.w / 2);
    ctx.lineTo(0.18, -e.w / 2);
    ctx.quadraticCurveTo(0.3, -0.1, 0.34, -0.1);
    ctx.lineTo(0.34, 0.1);
    ctx.quadraticCurveTo(0.3, e.w / 2, 0.18, e.w / 2);
    ctx.lineTo(-0.02, e.w / 2);
    ctx.fill();
  },
  // 海邊：混凝土堤頂平台
  sea: (e) => {
    endR(-0.1, -0.44, 0.56, 0.88, '#77736a');
    endR(-0.06, -0.4, 0.46, 0.8, '#57544c');
    endR(0, -e.w / 2, 0.3, e.w, e.col);
  },
  // 河岸、湖邊：河堤上的小廣場
  river: (e, h) => {
    endPatch(0.08, 0, 0.38, 0.44, '#3c4a30', h);
    endR(-0.02, -0.3, 0.36, 0.6, '#6f6a5c');
    endR(0, -e.w / 2, 0.28, e.w, e.col);
  },
  // 碼頭：水泥鋪面接到岸壁
  quay: (e) => {
    endR(-0.05, -0.46, 0.57, 0.92, '#5a5f66');
    endR(0, -e.w / 2, 0.4, e.w, e.col);
  },
  // 工業區：水泥卸貨空地
  ind: (e) => {
    endR(-0.08, -0.42, 0.52, 0.84, '#56554f');
    endR(0, -e.w / 2, 0.3, e.w, e.col);
  },
  // 山邊：碎石迴車空地
  hill: (e, h) => {
    endPatch(0.06, 0, 0.42, 0.42, '#4b4334', h);
    endPatch(0.05, 0, 0.35, 0.35, '#625845', h);
  },
  // 田邊：泥土會車空地，往外接農路
  farm: (e, h) => {
    const w = Math.max(0.16, e.w * 0.5);
    endR(0.1, -w / 2, 0.42, w, '#4d4431');
    endPatch(0.02, 0, 0.3, Math.max(0.24, e.w * 0.62), '#544a36', h);
  },
  // 設施大門：路面一路接到圍牆
  gate: (e) => endR(0, -e.w / 2, 0.52, e.w, e.col),
};
/** 鋼板護欄：支柱與反光片 @param {number[][]} p */
function endRail(p, col) {
  endL(
    p.map((q) => [q[0] + 0.012, q[1] + 0.018]),
    'rgba(0,0,0,.35)',
    0.03,
  );
  endL(p, col, 0.026);
  for (const q of p) endO(q[0], q[1], 0.017, '#5d6166');
}
/** 紅白反光車止板 */
function endBoard(x, hw) {
  endR(x + 0.012, -hw + 0.015, 0.045, hw * 2, 'rgba(0,0,0,.35)');
  const n = Math.max(4, Math.round(hw * 16));
  for (let i = 0; i < n; i++) endR(x, -hw + (i * 2 * hw) / n, 0.045, (2 * hw) / n, i % 2 ? '#e8e4da' : '#c23a30');
}
const END_LEAF = ['#2f4d2c', '#38582f', '#294527'];
/** 路面上的東西：畫在標線之後 @type {Record<string, (e: RoadEnd, h: (i: number) => number, near: boolean) => void>} */
const END_TOP = {
  loop: (e, h, near) => {
    if (h(3) >= 0.6) endBoard(0.36, 0.13);
    if (!near) return;
    // 靠邊停的車、路樹與人孔蓋
    if (h(5) < 0.7) {
      endR(0.02, -0.37, 0.22, 0.1, 'rgba(0,0,0,.3)');
      endR(0.01, -0.385, 0.22, 0.1, ['#8b939c', '#a33a34', '#d9d6cc', '#2f4a6a'][Math.floor(h(6) * 4)]);
      endR(0.075, -0.375, 0.08, 0.08, '#1d2329');
    }
    endTree(0.44, 0.42, 0.075, END_LEAF[Math.floor(h(7) * 3)]);
    endTree(0.45, -0.43, 0.065, END_LEAF[Math.floor(h(8) * 3)]);
    endO(-0.1, 0.08, 0.026, '#2b2a27');
  },
  wall: (e, h, near) => {
    // 圍牆、反光板；牆邊停機車或放盆栽
    endR(0.35, -0.48, 0.07, 0.96, 'rgba(0,0,0,.35)');
    endR(0.34, -0.48, 0.055, 0.96, '#9a9488');
    endR(0.34, -0.48, 0.018, 0.96, '#b9b3a6');
    endBoard(0.29, Math.min(0.15, e.w * 0.3));
    if (!near) return;
    for (let i = 0; i < 3; i++) {
      if (h(10 + i) < 0.35) continue;
      const y = e.w / 2 - 0.06 - i * 0.065;
      endR(0.13, y, 0.13, 0.03, ['#3a5a8a', '#a33a34', '#d8d4c8'][i]);
      endR(0.17, y + 0.004, 0.05, 0.022, '#1c1c1c');
    }
    for (let i = 0; i < 2; i++) endTree(0.3, -e.w / 2 + 0.03 + i * 0.085, 0.032, END_LEAF[i]);
  },
  lane: (e, h, near) => {
    // 三支車阻，後面是只能走人的小巷
    for (const y of [-0.066, 0, 0.066]) endO(0.335, y, 0.017, '#e0a53a');
    if (!near) return;
    for (let i = 0; i < 4; i++) endL([[0.37 + i * 0.04, -0.1], [0.37 + i * 0.04, 0.1]], 'rgba(0,0,0,.18)', 0.008); // prettier-ignore
    endTree(0.36, e.w / 2 + 0.02, 0.075, END_LEAF[Math.floor(h(7) * 3)]);
    endR(0.3, -e.w / 2 - 0.02, 0.12, 0.05, '#7a5a3a');
  },
  sea: (e, h, near) => {
    // 堤頂胸牆、消波塊、欄杆與車止
    endR(0.4, -0.46, 0.06, 0.92, '#a29d90');
    endR(0.4, -0.46, 0.018, 0.92, '#c3beb0');
    endBoard(0.28, Math.min(0.17, e.w * 0.32));
    for (let i = 0; i < 9; i++) {
      const x = 0.5 + h(20 + i) * 0.09,
        y = -0.42 + i * 0.105,
        a = h(30 + i) * TAU;
      for (let q = 0; q < 3; q++)
        endL([[x, y], [x + Math.cos(a + (q * TAU) / 3) * 0.055, y + Math.sin(a + (q * TAU) / 3) * 0.055]], q ? '#8d897e' : '#a5a195', 0.032); // prettier-ignore
    }
    if (!near) return;
    endR(0.3, -0.36, 0.05, 0.14, '#7a5a3a'); // 看海的長椅
    endO(0.34, 0.33, 0.028, '#c23a30'); // 救生圈
    endO(0.34, 0.33, 0.013, '#77736a');
    for (let i = 0; i < 6; i++) endO(-0.04 + h(40 + i) * 0.3, -0.38 + h(50 + i) * 0.76, 0.02, 'rgba(190,170,120,.35)'); // 吹上來的沙
  },
  river: (e, h, near) => {
    endRail([[0.36, -0.42], [0.36, -0.21], [0.36, 0], [0.36, 0.21], [0.36, 0.42]], '#b9bcb6'); // prettier-ignore
    if (!near) return;
    endTree(0.2, -0.4, 0.085, '#3a5a2f');
    endTree(0.22, 0.41, 0.075, '#31502b');
    endR(0.24, 0.17, 0.045, 0.12, '#7a5a3a');
  },
  quay: (e, h, near) => {
    // 岸壁黃黑車擋、繫船柱、輪胎碰墊
    for (let i = 0; i < 12; i++) endR(0.43, -0.45 + i * 0.075, 0.04, 0.075, i % 2 ? '#26282b' : '#e0b03a');
    for (const y of [-0.34, 0.34]) {
      endO(0.36, y, 0.034, '#26282b');
      endO(0.355, y - 0.006, 0.018, '#5a5f66');
    }
    if (!near) return;
    for (let i = 0; i < 5; i++) endO(0.495, -0.36 + i * 0.18, 0.025, '#17181a');
    endR(0.05, 0.3, 0.1, 0.1, '#7a5f3c');
    endR(0.16, 0.32, 0.08, 0.08, '#6a5234');
    endL([[0.36, -0.34], [0.28, -0.26], [0.33, -0.2], [0.26, -0.18]], '#b8a070', 0.012); // prettier-ignore
  },
  ind: (e, h, near) => {
    // 紐澤西護欄圍住，旁邊堆棧板
    for (let i = 0; i < 5; i++) {
      endR(0.362, -0.375 + i * 0.155, 0.05, 0.135, 'rgba(0,0,0,.35)');
      endR(0.35, -0.385 + i * 0.155, 0.05, 0.135, i % 2 ? '#c9803a' : '#b9b5aa');
    }
    if (!near) return;
    for (let i = 0; i < 3; i++)
      endR(0.08 + i * 0.012, 0.27 - i * 0.012, 0.13, 0.11, ['#5a4630', '#7a6040', '#8d7250'][i]);
    for (let i = 0; i < 3; i++) endO(0.05 + i * 0.07, -0.34, 0.03, ['#2f5a8a', '#8a3a2f', '#2f5a8a'][i]);
    endO(0.1, 0.02, 0.06, 'rgba(0,0,0,.16)');
  },
  hill: (e, h, near) => {
    // 彎過路底的鋼板護欄，外側是樹與落石
    const p = [];
    for (let i = 0; i <= 6; i++) {
      const a = -1.15 + (i * 2.3) / 6;
      p.push([0.04 + Math.cos(a) * 0.38, Math.sin(a) * 0.4]);
    }
    endRail(p, '#a9adb0');
    for (let i = 0; i < 5; i++)
      endTree(0.43 + h(20 + i) * 0.06, -0.42 + i * 0.21, 0.07 + h(30 + i) * 0.035, END_LEAF[Math.floor(h(40 + i) * 3)]);
    if (!near) return;
    for (let i = 0; i < 9; i++)
      endO(-0.05 + h(50 + i) * 0.32, -0.3 + h(60 + i) * 0.6, 0.008 + h(70 + i) * 0.012, i % 2 ? '#857a64' : '#3c3528');
  },
  farm: (e, h, near) => {
    // 柏油邊緣剝落，接上兩道輪痕的泥土農路
    for (let i = 0; i < 6; i++)
      endPatch(0.16 + h(20 + i) * 0.08, -e.w / 2 + ((i + 0.5) * e.w) / 6, 0.05, 0.04, i % 2 ? '#544a36' : '#4d4431', h);
    const w = Math.max(0.16, e.w * 0.5);
    for (const d of [-1, 1]) endR(0.2, d * w * 0.3 - 0.016, 0.32, 0.032, '#3a3325');
    endR(0.24, -0.018, 0.28, 0.036, '#46502f');
    if (!near) return;
    for (let i = 0; i < 10; i++) {
      const x = 0.1 + h(30 + i) * 0.36,
        y = (i % 2 ? 1 : -1) * (w / 2 + 0.05 + h(40 + i) * 0.16);
      endL([[x, y], [x + 0.02, y - 0.035]], '#5d6e38', 0.014); // prettier-ignore
      endL([[x, y], [x - 0.018, y - 0.03]], '#4c5c2f', 0.014); // prettier-ignore
    }
    endR(0.02, e.w / 2 + 0.06, 0.09, 0.07, '#6d6a62'); // 灌溉溝的水門
    endR(0.04, e.w / 2 + 0.075, 0.05, 0.04, '#27414a');
  },
  gate: (e, h, near) => {
    // 門柱、伸縮門與警衛亭
    const hw = e.w / 2;
    endR(0.4, -hw, 0.03, e.w * 0.55, '#c9ccc8');
    if (near) for (let i = 0; i < 6; i++) endR(0.4, -hw + (i * e.w * 0.55) / 6, 0.03, 0.012, '#6b6f70');
    for (const d of [-1, 1]) {
      endR(0.37, d * (hw + 0.04) - 0.04, 0.09, 0.08, 'rgba(0,0,0,.3)');
      endR(0.36, d * (hw + 0.04) - 0.045, 0.09, 0.08, '#a8a294');
    }
    endR(0.2, hw + 0.02, 0.13, 0.11, 'rgba(0,0,0,.3)');
    endR(0.19, hw + 0.01, 0.13, 0.11, '#7d8d94');
    if (near) endL([[0.3, hw], [0.3, -hw * 0.2]], '#d8463a', 0.018); // prettier-ignore
  },
};
/** 路面之前：鋪底 @param {RoadEnd[]} L */
function roadEndPads(L, c) {
  if (c < 9) return;
  for (const e of L) inEnd(e, c, (h) => END_PAD[e.t](e, h, c >= MAP_LOD_MID));
}
/** 標線之後：護欄、車止；遠景不畫 @param {RoadEnd[]} L */
function roadEndTops(L, c) {
  if (mapLod(c) < 1) return;
  for (const e of L) if (END_TOP[e.t]) inEnd(e, c, (h) => END_TOP[e.t](e, h, c >= 40));
}
