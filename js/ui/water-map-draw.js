// 水源部署圖的畫面：底圖直接用戰略地圖同一套畫法切出來，上面疊水帶、車、消防栓、護橋與濃煙
'use strict';
/** 視窗：格寬（像素）、左上角偏移；bake 是切好的整張底圖，hi 是放大後重畫的那一塊（at：視窗上次移動的時刻） */
const WMV = { c: 40, ox: 0, oy: 0, bake: null, bc: 0, key: '', hi: null, at: 0 };
/** 一格最小、最大幾像素 */
const WM_ZMIN = 12,
  WM_ZMAX = 320;
const wmX = (x) => (x + 0.5 - WMU.box[0]) * WMV.c + WMV.ox,
  wmY = (y) => (y + 0.5 - WMU.box[1]) * WMV.c + WMV.oy;
/** 畫面座標換成格座標 */
const wmCell = (px, py) => [(px - WMV.ox) / WMV.c + WMU.box[0] - 0.5, (py - WMV.oy) / WMV.c + WMU.box[1] - 0.5];

/** 整張底圖 */
function wmBake() {
  const [x0, y0, x1, y1] = WMU.box,
    c = Math.max(16, Math.min(72, Math.floor(2600 / Math.max(x1 - x0 + 1, y1 - y0 + 1))));
  WMV.bake = wmBakeBox(WMU.box, c);
  WMV.bc = c;
  WMV.hi = null;
}
/** 放大到底圖看起來糊的時候，停手後把看得到的那一塊用目前的倍率重畫 @param {number} w @param {number} h @param {number} d 螢幕像素比 */
function wmBakeHi(w, h, d) {
  const key = [WMV.c, WMV.ox, WMV.oy, w, h].join(),
    now = performance.now();
  if (key !== WMV.key) {
    WMV.key = key;
    WMV.at = now;
  }
  if (WMV.c * d < WMV.bc * 1.25) {
    WMV.hi = null;
    return;
  }
  const a = wmCell(0, 0),
    b = wmCell(w, h),
    [x0, y0, x1, y1] = WMU.box,
    box = [
      Math.max(x0, Math.round(a[0])),
      Math.max(y0, Math.round(a[1])),
      Math.min(x1, Math.round(b[0])),
      Math.min(y1, Math.round(b[1])),
    ],
    H = WMV.hi,
    ok = H && H.c >= WMV.c * d * 0.8 && box.every((v, i) => (i < 2 ? v >= H.box[i] : v <= H.box[i]));
  if (ok || now - WMV.at < 160 || box[2] < box[0] || box[3] < box[1]) return;
  const c = Math.ceil(WMV.c * d);
  WMV.hi = { cv: wmBakeBox(box, c), c, box };
}
/** 切出這一塊戰略地圖（地形、道路、房子） @param {number[]} box @param {number} c 一格幾像素 */
function wmBakeBox(box, c) {
  const [x0, y0, x1, y1] = box,
    w = x1 - x0 + 1,
    h = y1 - y0 + 1,
    cv = document.createElement('canvas'),
    b = cv.getContext('2d'),
    old = ctx;
  cv.width = w * c;
  cv.height = h * c;
  ctxSwap(b);
  try {
    b.translate(-x0 * c, -y0 * c);
    const R = /** @type {const} */ ([
      Math.max(0, x0 - 1),
      Math.min(N - 1, x1 + 1),
      Math.max(0, y0 - 1),
      Math.min(N - 1, y1 + 1),
    ]);
    drawTerrain(c, ...R);
    gridLines(c, ...R); // 道路在這一層
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) wmAlleyDraw(b, x, y, c);
  } finally {
    ctxSwap(old);
  }
  return cv;
}
/** 房子之間的防火巷：水帶拉得過去的窄縫 */
function wmAlleyDraw(b, x, y, c) {
  const k = K(x, y);
  if (wmpOpen(x, y) !== 2 || TR[k] !== 0 || wmpPark(x, y, k)) return;
  b.fillStyle = 'rgba(150,146,130,.55)';
  b.fillRect(x * c + c * 0.46, y * c, c * 0.08, c);
  b.fillRect(x * c, y * c + c * 0.46, c, c * 0.08);
}
/** 整張圖剛好放進畫面 @param {number} w @param {number} h */
function wmFit(w, h) {
  const [x0, y0, x1, y1] = WMU.box,
    nx = x1 - x0 + 1,
    ny = y1 - y0 + 1;
  WMV.c = Math.max(14, Math.min(90, Math.min(w / nx, h / ny)));
  WMV.ox = (w - nx * WMV.c) / 2;
  WMV.oy = (h - ny * WMV.c) / 2;
}

/** 一幀 @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {Incident} inc */
function wmDraw(g, w, h, inc) {
  const W = wmpOf(inc),
    c = WMV.c,
    [x0, y0] = WMU.box;
  g.fillStyle = '#0d1014';
  g.fillRect(0, 0, w, h);
  g.imageSmoothingEnabled = true;
  g.drawImage(WMV.bake, WMV.ox, WMV.oy, (WMV.bake.width / WMV.bc) * c, (WMV.bake.height / WMV.bc) * c);
  if (WMV.hi) {
    const { cv, box, c: hc } = WMV.hi;
    g.drawImage(cv, wmX(box[0] - 0.5), wmY(box[1] - 0.5), (cv.width / hc) * c, (cv.height / hc) * c);
  }
  for (const [x, y] of wmpSmoke(inc)) {
    g.fillStyle = 'rgba(90,86,82,.55)';
    g.beginPath();
    g.arc(wmX(x), wmY(y), c * 0.62, 0, TAU);
    g.fill();
  }
  wmFireDraw(g, inc, c);
  for (const h2 of S.hyd)
    if (h2[0] >= x0 && h2[1] >= y0 && h2[0] <= WMU.box[2] && h2[1] <= WMU.box[3]) wmHydDraw(g, inc, h2, c);
  wspCands(inc).forEach((s, i) => {
    if (s.kind === 'draft') wmTag(g, wmX(s.at[0]), wmY(s.at[1]), wspMark(i) + ' ' + s.nm + '吸水點', '#2b6ea8', 7);
  });
  for (const l of W.lines) wmLineDraw(g, inc, W, l, c);
  if (WMU.drag && WMU.drag.line) wmLineDraw(g, inc, W, WMU.drag.line, c);
  for (const r of W.ramps) wmRampDraw(g, r, c);
  for (const p of W.ports) wmTag(g, wmX(p[0]), wmY(p[1]), '抽水幫浦', '#2b6ea8', 7);
  wmCarsDraw(g, inc, W, c);
  wmGhost(g, inc, c);
  // 比例尺：一格 35 公尺，放大後改用較短的長度
  const n = [5, 2, 1].find((v) => c * v <= w * 0.4) || 1;
  g.fillStyle = 'rgba(10,12,14,.7)';
  g.fillRect(10, h - 30, c * n + 16, 22);
  g.fillStyle = '#ecebe3';
  g.fillRect(18, h - 14, c * n, 2);
  wmText(g, WS_CELL_M * n + ' m', 18 + (c * n) / 2, h - 21, 10, '#ecebe3');
}
function wmText(g, t, x, y, s, col) {
  g.font = '600 ' + s + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = col;
  g.fillText(t, x, y);
}
/** 圓點加小標籤 */
function wmTag(g, x, y, t, col, r) {
  g.fillStyle = col;
  g.strokeStyle = '#ecebe3';
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
  g.stroke();
  g.font = '600 11px ' + FONT;
  const w = g.measureText(t).width + 8;
  g.fillStyle = 'rgba(10,12,14,.78)';
  g.fillRect(x - w / 2, y + r + 3, w, 15);
  wmText(g, t, x, y + r + 11, 11, '#ecebe3');
}
function wmFireDraw(g, inc, c) {
  const x = wmX(inc.x),
    y = wmY(inc.y),
    r = Math.min(c, 80) * (0.5 + 0.05 * Math.sin(performance.now() / 180)),
    f = g.createRadialGradient(x, y, 1, x, y, r * 1.5);
  f.addColorStop(0, 'rgba(255,170,60,.95)');
  f.addColorStop(0.5, 'rgba(235,80,40,.6)');
  f.addColorStop(1, 'rgba(235,80,40,0)');
  g.fillStyle = f;
  g.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
  wmTag(g, x, y, '火場', '#c8332c', 8);
}
/** 消防栓；開過才知道有沒有水。可以改接的標上編號，和右側按鈕一致 */
function wmHydDraw(g, inc, h, c) {
  const s = wspOf(inc).src.find((v) => v.at && /^hyd/.test(v.kind) && v.at[0] === h[0] && v.at[1] === h[1]),
    f = s && s.chk ? { dry: '沒水', low: '壓力不足', blk: '被車擋住' }[s.flt || ''] : '',
    x = wmX(h[0]),
    y = wmY(h[1]),
    no = s ? wspMark(wspCands(inc).indexOf(s)) : '';
  if (f) wmTag(g, x, y, no + '消防栓・' + f, '#8a3b32', 7);
  else {
    g.fillStyle = '#3f8fd6';
    g.strokeStyle = '#ecebe3';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(x, y, Math.max(5, c * 0.13), 0, TAU);
    g.fill();
    g.stroke();
    if (no) wmTag(g, x, y, no, '#3f8fd6', Math.max(6, c * 0.13));
    else if (c > 26) wmText(g, '栓', x, y + 0.5, Math.max(8, c * 0.15), '#fff');
  }
}
/** 一條水帶：沒接通是米白色，有水的那段變藍；標長度與條數 */
function wmLineDraw(g, inc, W, l, c) {
  const p = wmpPts(l),
    src = W.lines.includes(l) ? wmpOwner(W, l) : [],
    at = wspOf(inc)
      .chains.map((c, i) => (src.includes(c.src) ? i : -1))
      .filter((i) => i >= 0),
    on = at.length > 0,
    k = at.some((i) => wmpLeft(inc, i) >= 0),
    wet = at.some((i) => wmpWet(inc, i)),
    w = l.hose === 'ldh' ? 5 : 3;
  const path = () => {
    g.beginPath();
    p.forEach((q, i) => (i ? g.lineTo(wmX(q[0]), wmY(q[1])) : g.moveTo(wmX(q[0]), wmY(q[1]))));
  };
  g.lineJoin = g.lineCap = 'round';
  g.lineWidth = w + 3;
  g.strokeStyle = 'rgba(0,0,0,.6)';
  path();
  g.stroke();
  g.lineWidth = w;
  g.strokeStyle = wet ? '#58b6ff' : k ? '#c9d3da' : '#e8dfc4';
  g.setLineDash(on ? [] : [7, 5]);
  path();
  g.stroke();
  g.setLineDash([]);
  const e = p.at(-1);
  if (!l.to) wmTag(g, wmX(e[0]), wmY(e[1]), '水帶頭', '#a8842a', 6);
  if (p.length < 2) return;
  const m = p[Math.max(1, p.length >> 2)]; // 靠水源那頭標，幾條線在火場前並排時才不會疊在一起
  g.font = '600 11px ' + FONT;
  const t = wmpLen(l) + ' m・' + wmpUse(l) + ' 條',
    tw = g.measureText(t).width + 8,
    lx = wmX(m[0]) + 8,
    ly = wmY(m[1]) - 16;
  g.fillStyle = 'rgba(10,12,14,.78)';
  g.fillRect(lx, ly, tw, 16);
  wmText(g, t, lx + tw / 2, ly + 8, 11, '#cfe6f8');
}
/** 護橋：黃黑斜紋，鋪了幾個車道畫幾塊 */
function wmRampDraw(g, r, c) {
  const n = r[2],
    s = c * 0.16;
  for (let i = 0; i < n; i++) {
    const x = wmX(r[0]) + (i - (n - 1) / 2) * s * 1.15,
      y = wmY(r[1]);
    g.fillStyle = '#e8c13a';
    g.fillRect(x - s / 2, y - s, s, s * 2);
    g.fillStyle = '#1b1b18';
    for (let j = 0; j < 3; j++) g.fillRect(x - s / 2, y - s + j * s * 0.7 + 2, s, s * 0.25);
  }
}
/** 現場的車、開過來的車；擺過的車旁邊有出水口可以拉水帶 */
function wmCarsDraw(g, inc, W, c) {
  const len = Math.max(20, c * 0.34);
  for (const u of S.units) {
    if (u.inc !== inc.id || (u.st !== 'work' && u.st !== 'go')) continue;
    const p = wmpAt(inc, u),
      x = wmX(p[0]),
      y = wmY(p[1]),
      pump = u.st === 'work' && WMP_HOSE[u.code];
    if (WMU.drag && WMU.drag.car === u.id) continue;
    g.save();
    g.translate(x, y);
    g.rotate(wmHeading(W, u, p));
    g.globalAlpha = pump || u.st === 'go' ? 1 : 0.55;
    tacVehOut(g, u, performance.now() / 1000, len, len / 2.4, 0);
    g.restore();
    if (pump || c > 34)
      wmText(g, u.cs + (u.wmpG ? '（被擋住）' : ''), x, y - len * 0.42, 10, u.wmpG ? '#ff9a7a' : '#f3efe2');
    if (!pump) continue;
    const o = wmOutlet(inc, u);
    g.fillStyle = '#58b6ff';
    g.strokeStyle = '#0c1a26';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(o[0], o[1], 5, 0, TAU);
    g.fill();
    g.stroke();
  }
}
/** 出水口在畫面上的位置（車子右下方） */
function wmOutlet(inc, u) {
  const p = wmpAt(inc, u);
  return [wmX(p[0]) + Math.max(12, WMV.c * 0.2), wmY(p[1]) + Math.max(9, WMV.c * 0.14)];
}
/** 車頭方向：擺過的車沿著路 */
function wmHeading(W, u, p) {
  if (!W.cars[u.id]) return u.hd || 0;
  const x = Math.round(p[0]),
    y = Math.round(p[1]);
  return wmpLanes(K(x - 1, y)) || wmpLanes(K(x + 1, y)) ? 0 : Math.PI / 2;
}
/** 手上正拿著的東西 */
function wmGhost(g, inc, c) {
  const D = WMU.drag;
  if (!D || !D.moved || D.line || D.pan) return;
  const [x, y] = [D.x, D.y];
  if (D.car) {
    const u = findUnit(D.car),
      len = Math.max(24, c * 0.4);
    g.save();
    g.globalAlpha = 0.75;
    g.translate(x, y);
    tacVehOut(g, u, 0, len, len / 2.4, 0);
    g.restore();
  } else wmTag(g, x, y, D.tool === 'ramp' ? '護橋' : '抽水幫浦', D.tool === 'ramp' ? '#a8842a' : '#2b6ea8', 8);
}
