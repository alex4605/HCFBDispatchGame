// 大地圖案件現場的俯視示意圖：依案類畫屋頂、事故車與現場物品，讓每種案件一眼就認得出來
// 每種案件畫什麼寫在 KIND 的 look 欄位（空白隔開，冒號後面是參數），畫法在 SC_ART：屋頂 scene-art-roofs.js、道路 scene-art-road.js、其他 scene-art-props.js
// 不會動的部分存成一張圖（scArtSheet），水波、火花等會動的在 SC_LIVE；火焰與濃煙在 scene-fire.js。只畫物品與環境，不畫人員；不用 rng()
'use strict';
/**
 * 畫筆：座標以公尺計，原點是災點；房屋類 +y 朝向門口的路，道路類 +x 沿著馬路
 * @typedef {{ g: any, m: number, a: number, id: number, inc: any, sev: number, prog: number, hot: boolean, road: boolean, veh: number,
 *   fire: { x: number, y: number, r: number, k: 'roof' | 'thin' | 'open' | 'ring', w?: number, h?: number, cx?: number, cy?: number, row?: boolean }[] }} ArtPen
 */
/** 一個代號的畫法；v 是冒號後面的參數 @type {Record<string, (P: ArtPen, v: string) => void>} */
const SC_ART = {};
/** 會動的部分，每一格重畫 @type {Record<string, (P: ArtPen, v: string) => void>} */
const SC_LIVE = {};
/** 示意圖涵蓋災點四周幾公尺：馬路上與水面上的現場比較長 @param {ArtPen} P */
const scArtR = (P) => (P.road || /^water/.test(KIND[P.inc.k].look || '') ? 34 : 17);

/** 這張圖用的雜湊：同一件案件每次都一樣 @param {ArtPen} P @param {number} i */
const saH = (P, i) => hsh(P.id + 11, i);
/** @param {ArtPen} P @param {string} col */
function saRect(P, x, y, w, h, col) {
  P.g.fillStyle = col;
  P.g.fillRect(x, y, w, h);
}
/** @param {ArtPen} P @param {string} col */
function saDisc(P, x, y, r, col, ry = r, rot = 0) {
  P.g.fillStyle = col;
  P.g.beginPath();
  P.g.ellipse(x, y, r, ry, rot, 0, TAU);
  P.g.fill();
}
/** 折線 @param {ArtPen} P @param {number[][]} pts @param {string} col @param {number} w 線寬（公尺） */
function saLine(P, pts, col, w) {
  const g = P.g;
  g.strokeStyle = col;
  g.lineWidth = Math.max(w, 0.8 / P.m);
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
  g.stroke();
}
/** 不規則的一團：焦痕、油漬、土石、草叢 @param {ArtPen} P @param {string} col @param {number} sd */
function saBlob(P, x, y, r, col, sd, ry = r) {
  const g = P.g,
    n = 11;
  g.fillStyle = col;
  g.beginPath();
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU,
      q = 0.74 + 0.4 * saH(P, sd + i);
    return [x + Math.cos(a) * r * q, y + Math.sin(a) * ry * q];
  });
  // 頂點之間用曲線接起來，邊緣才自然
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n],
      q = pts[(i + 1) % n];
    if (i) g.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    else g.moveTo((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  g.fill();
}
/** 量體：影子（一律往畫面右下）、本體 @param {ArtPen} P @param {string} col @param {number} hi 高度感（公尺） */
function saMass(P, x, y, w, h, col, hi = 0.8) {
  const s = Math.sin(-P.a),
    k = Math.cos(-P.a);
  saRect(P, x + hi * (k - s), y + hi * (s + k), w, h, 'rgba(0,0,0,.34)');
  saRect(P, x, y, w, h, col);
}
/** 平屋頂：女兒牆一圈，屋面略亮 @param {ArtPen} P @param {string} col */
function saFlat(P, x, y, w, h, col, hi = 1) {
  const g = P.g;
  saMass(P, x, y, w, h, col, hi);
  g.strokeStyle = 'rgba(255,255,255,.3)';
  g.lineWidth = 0.35;
  g.strokeRect(x + 0.18, y + 0.18, w - 0.36, h - 0.36);
  g.strokeStyle = 'rgba(0,0,0,.28)';
  g.strokeRect(x + 0.55, y + 0.55, w - 1.1, h - 1.1);
}
/** 斜屋頂：屋脊沿長邊，一面亮一面暗，n 條瓦楞 @param {ArtPen} P @param {string} col */
function saGable(P, x, y, w, h, col, n = 0, hi = 0.8) {
  const g = P.g,
    hz = w >= h;
  saMass(P, x, y, w, h, col, hi);
  if (hz) saRect(P, x, y, w, h / 2, 'rgba(255,255,255,.1)');
  else saRect(P, x, y, w / 2, h, 'rgba(255,255,255,.1)');
  if (n) {
    g.strokeStyle = 'rgba(0,0,0,.2)';
    g.lineWidth = Math.max(0.12, 0.6 / P.m);
    g.beginPath();
    for (let i = 1; i < n; i++) {
      const q = i / n;
      g.moveTo(hz ? x + w * q : x, hz ? y : y + h * q);
      g.lineTo(hz ? x + w * q : x + w, hz ? y + h : y + h * q);
    }
    g.stroke();
  }
  saLine(P, hz ? [[x, y + h / 2], [x + w, y + h / 2]] : [[x + w / 2, y], [x + w / 2, y + h]], 'rgba(255,255,255,.35)', 0.22); // prettier-ignore
}
/** 基地：鋪面蓋掉底下原本的房屋 @param {ArtPen} P */
function saLot(P, col = '#3a3935', r = 9.5) {
  saRect(P, -r, -r, r * 2, r * 2, col);
}
/** 樹 @param {ArtPen} P */
function saTree(P, x, y, r) {
  saDisc(P, x + r * 0.2, y + r * 0.25, r, 'rgba(0,0,0,.25)');
  saDisc(P, x, y, r, '#35603a');
  saDisc(P, x - r * 0.25, y - r * 0.28, r * 0.58, '#56874f');
}
/** 畫布換回像素座標：沿用以像素畫的車輛圖時使用 @param {ArtPen} P @param {number} a 角度 @param {(g: any, k: number) => void} fn k 是一公尺幾像素 */
function saPx(P, x, y, a, fn) {
  const g = P.g,
    k = P.m * P.veh;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.scale(1 / P.m, 1 / P.m);
  fn(g, k);
  g.restore();
}
/** 民車長寬（公尺） @type {Record<string, [number, number]>} */
const SA_CAR = {
  sedan: [4.5, 1.8],
  suv: [4.7, 1.9],
  van: [5, 1.9],
  truck: [8, 2.4],
  semi: [15, 2.5],
  bus: [11.5, 2.5],
};
/**
 * 民車；crash 給了就畫成事故車（cf 車頭、cr 車尾撞凹，roll 翻覆）
 * @param {ArtPen} P @param {string} k @param {string} col @param {{ burn?: boolean, cf?: number, cr?: number, roll?: boolean, haz?: boolean }} [o]
 */
function saCar(P, x, y, a, k, col, o = {}) {
  const [L, W] = SA_CAR[k];
  saPx(P, x, y, a, (g, q) => {
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.fillRect(-L * q * 0.48, -W * q * 0.38, L * q, W * q);
    if (o.cf || o.cr || o.roll)
      tacRdWreckCar(g, k === 'semi' ? 'truck' : k, L * q, W * q, col, { cf: o.cf || 0, cr: o.cr || 0, roll: !!o.roll }, !!o.burn, 0); // prettier-ignore
    else tacRdCivCar(g, k, L * q, W * q, col, { T: 0, h: 0, park: true, burn: o.burn });
  });
}
/** 倒地的機車 @param {ArtPen} P @param {{ burn?: boolean, id?: number }} [o] */
function saMotoDown(P, x, y, a, o = {}) {
  saPx(P, x, y, a, (g, q) => motoDown(g, MOTO_M.L * q * 1.35, { id: P.id, ...o }));
}
/** 停著的機車 @param {ArtPen} P @param {{ burn?: boolean, id?: number }} [o] */
function saMoto(P, x, y, a, o = {}) {
  saPx(P, x, y, a, (g, q) => motoArt(g, MOTO_M.L * q * 1.35, MOTO_M.W * q * 1.35, { id: P.id, tail: '', ...o }));
}
/** 三角錐 @param {ArtPen} P @param {number[][]} at */
function saCones(P, at) {
  for (const [x, y] of at) {
    saRect(P, x - 0.5, y - 0.5, 1, 1, '#b8481c');
    saDisc(P, x, y, 0.36, '#f4efe4');
    saDisc(P, x, y, 0.2, '#ef6a24');
  }
}
/** 碎片 @param {ArtPen} P @param {string[]} cols */
function saBits(P, x, y, r, n, cols, sd, sz = 0.35) {
  for (let i = 0; i < n; i++) {
    const a = saH(P, sd + i) * TAU,
      q = r * Math.sqrt(saH(P, sd + i + 40)),
      s = sz * (0.5 + saH(P, sd + i + 80));
    saRect(P, x + Math.cos(a) * q, y + Math.sin(a) * q, s * 1.5, s, cols[i % cols.length]);
  }
}
/** 封鎖線：黃黑相間 @param {ArtPen} P @param {number[][]} pts */
function saTape(P, pts) {
  const g = P.g;
  saLine(P, pts, '#f0c52c', 0.4);
  g.setLineDash([1, 1]);
  saLine(P, pts, '#1b1a16', 0.4);
  g.setLineDash([]);
}

/** 這件案件畫哪些東西 @param {any} inc @returns {[string, string][]} */
const scLook = (inc) =>
  String(KIND[inc.k].look || '')
    .split(' ')
    .filter(Boolean)
    .map((t) => /** @type {[string, string]} */ ([t.split(':')[0], t.split(':')[1] || '']));
/** 沿路案件的車道方向；其他案件是門口朝路的方向 @param {any} inc */
function scArtDir(inc) {
  if (!RD[K(inc.x, inc.y)]) {
    const dx = inc.ax - inc.x,
      dy = inc.ay - inc.y;
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? -Math.PI / 2 : Math.PI / 2) : dy < 0 ? Math.PI : 0;
  }
  const h = hwDir(inc.x, inc.y);
  if (h) return Math.atan2(h[1], h[0]);
  return RD[K(inc.x + 1, inc.y)] || RD[K(inc.x - 1, inc.y)] ? 0 : Math.PI / 2;
}
/** @param {any} g @param {any} inc @param {number} c @returns {ArtPen} */
function scArtPen(g, inc, c) {
  const road = !!RD[K(inc.x, inc.y)],
    prog = Math.min(1, inc.work / Math.max(1, inc.dur));
  return {
    g,
    // 大地圖照 20 公尺一格；現場面板的車比較大，道路現場跟著放大
    m: _scOnMap ? c / MAP_SIG_CELL_M : road ? c * 0.075 : c / 18,
    a: scArtDir(inc),
    id: inc.id,
    inc,
    sev: scBurns(inc) ? scFireSev(inc) : 0.8,
    prog,
    hot: scBurns(inc),
    road,
    veh: 1.25, // 車輛比實際略大，和地圖上的消防車並排時才看得清楚
    fire: [],
  };
}
/** 存好的示意圖 @type {Map<number, { key: string, cv: HTMLCanvasElement, m: number, fire: ArtPen['fire'] }>} */
const SC_SHEET = new Map();
/** 不會動的部分存成一張圖；夜裡一併壓暗。正在縮放時先沿用舊圖，停下來才重畫 @param {ArtPen} P @param {number} nf */
function scArtSheet(P, nf) {
  const inc = P.inc,
    key = [inc.k, P.m.toFixed(3), dpr, P.a.toFixed(3), Math.round(nf * 10), P.hot ? Math.round(P.prog * 8) : 0].join(),
    old = SC_SHEET.get(inc.id);
  if (old && (old.key === key || performance.now() - zoomT < 200)) return old;
  const cv = old ? old.cv : document.createElement('canvas'),
    px = Math.ceil(scArtR(P) * 2 * P.m * dpr);
  cv.width = cv.height = px;
  const g = cv2d(cv),
    Q = { ...P, g, fire: [] },
    sky = SKY_OUT;
  g.translate(px / 2, px / 2);
  g.rotate(P.a);
  g.scale(P.m * dpr, P.m * dpr);
  SKY_OUT = null; // 車燈光影由下面整張壓暗處理
  try {
    for (const [t, v] of scLook(inc)) {
      if (!SC_ART[t]) continue;
      g.save();
      SC_ART[t](Q, v);
      g.restore();
    }
    if (P.hot) scFireChar(Q);
  } finally {
    SKY_OUT = sky;
  }
  // 地圖底色偏暗：白天也壓一點，夜裡和四周一起變暗
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = 'rgba(10,14,26,' + (0.1 + 0.42 * nf).toFixed(3) + ')';
  g.fillRect(0, 0, px, px);
  const sh = { key, cv, m: P.m, fire: Q.fire };
  SC_SHEET.set(inc.id, sh);
  // 只留最近畫過的幾件
  for (const id of SC_SHEET.keys()) {
    if (SC_SHEET.size <= 8) break;
    if (id !== inc.id) SC_SHEET.delete(id);
  }
  return sh;
}
/** 畫案件現場的示意圖；還沒有人到場時不知道是什麼狀況，什麼都不畫 @returns {ArtPen} */
function scArt(g, inc, c, cx, cy, nf) {
  if (_scOnMap) g = ctx; // 這裡不寫字，不必經過限制字級的代理
  const P = scArtPen(g, inc, c);
  if (!inc.rev) return P;
  const sh = scArtSheet(P, nf),
    r = scArtR(P) * P.m;
  P.fire = sh.fire;
  g.drawImage(sh.cv, cx - r, cy - r, r * 2, r * 2);
  g.save();
  g.translate(cx, cy);
  g.rotate(P.a);
  g.scale(P.m, P.m);
  for (const [t, v] of scLook(inc)) {
    if (!SC_LIVE[t]) continue;
    g.save();
    SC_LIVE[t](P, v);
    g.restore();
  }
  g.restore();
  return P;
}
/** 災點標記：災情未明時是中央一個小問號；大地圖上已知的案件由名牌標示，只留地上一圈細線，不蓋住現場 */
function scPin(g, inc, d, c, cx, cy) {
  const p = (S.t * 0.6) % 1,
    known = inc.rev || ldgWait(inc),
    col = known ? d.col : C.unk;
  if (known) {
    g.save();
    g.strokeStyle = col;
    g.lineWidth = Math.max(1, c * 0.02);
    g.globalAlpha *= 0.55 * (1 - p);
    g.beginPath();
    g.arc(cx, cy, c * (0.55 + 0.4 * p), 0, TAU);
    g.stroke();
    g.restore();
    if (_scOnMap) return;
  }
  const r = Math.max(6, Math.min(13, c * 0.16)),
    y = known ? cy - c * 0.6 : cy;
  g.fillStyle = col;
  g.beginPath();
  g.arc(cx, y, r, 0, TAU);
  g.fill();
  g.fillStyle = '#111110';
  g.font = '600 ' + r * 1.15 + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(known ? d.ch : '？', cx, y);
}
