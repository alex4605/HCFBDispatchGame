// 水源部署圖的畫面：底圖直接用戰略地圖同一套畫法切出來，上面疊水帶、車、消防栓、護橋與濃煙
'use strict';
/** 視窗：格寬（像素）、左上角偏移；bake 是切好的整張底圖，hi 是放大後重畫的那一塊（at：視窗上次移動的時刻） */
/** @type {{ c: number, ox: number, oy: number, bake: HTMLCanvasElement | null, bc: number, key: string, hi: { cv: HTMLCanvasElement, c: number, box: number[] } | null, at: number }} */
const WMV = { c: 40, ox: 0, oy: 0, bake: null, bc: 0, key: '', hi: null, at: 0 };
/** 一格最小、最大幾像素 */
const WM_ZMIN = 6,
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
    b = cv2d(cv),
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
/** 把這個範圍放進畫面中央，省略時是整張圖 @param {number} w @param {number} h @param {number[]} [box] */
function wmFit(w, h, box = WMU.box) {
  const [x0, y0, x1, y1] = box,
    nx = x1 - x0 + 1,
    ny = y1 - y0 + 1;
  WMV.c = Math.max(WM_ZMIN, Math.min(130, Math.min(w / nx, h / ny)));
  WMV.ox = (w - nx * WMV.c) / 2 - (x0 - WMU.box[0]) * WMV.c;
  WMV.oy = (h - ny * WMV.c) / 2 - (y0 - WMU.box[1]) * WMV.c;
}
/** 剛打開時看哪裡：火場、供水線與現場的車；還沒有供水線就看整張圖 @param {Incident} inc */
function wmFocus(inc) {
  const W = wmpOf(inc);
  if (!W.lines.length && !incNoHyd(inc)) return WMU.box;
  const p = [
    [inc.x, inc.y],
    ...W.lines.flatMap((l) => l.cells),
    ...wmpUnits(inc)
      .map((u) => wmAt(inc, u))
      .filter((q) => Math.abs(q[0] - inc.x) + Math.abs(q[1] - inc.y) < 6),
  ];
  const lim = (v, a, b) => Math.max(a, Math.min(b, v)),
    [x0, y0, x1, y1] = WMU.box,
    xs = p.map((q) => q[0]),
    ys = p.map((q) => q[1]);
  return [
    lim(Math.min(...xs) - 1.2, x0, x1),
    lim(Math.min(...ys) - 1.2, y0, y1),
    lim(Math.max(...xs) + 1.2, x0, x1),
    lim(Math.max(...ys) + 1.2, y0, y1),
  ];
}

/** 一幀 @param {CanvasRenderingContext2D} g @param {number} w @param {number} h @param {Incident} inc */
function wmDraw(g, w, h, inc) {
  const W = wmpOf(inc),
    c = WMV.c,
    [x0, y0] = WMU.box;
  // 車身先佔位，字不蓋在車上
  WMU.boxes = wmpUnits(inc).map((u) => {
    const p = wmAt(inc, u),
      r = Math.max(20, c * 0.34) * 0.28;
    return { x: wmX(p[0]) - r * 1.6, y: wmY(p[1]) - r, w: r * 3.2, h: r * 2 };
  });
  g.fillStyle = '#0d1014';
  g.fillRect(0, 0, w, h);
  g.imageSmoothingEnabled = true;
  if (WMV.bake) g.drawImage(WMV.bake, WMV.ox, WMV.oy, (WMV.bake.width / WMV.bc) * c, (WMV.bake.height / WMV.bc) * c);
  if (WMV.hi) {
    const { cv, box, c: hc } = WMV.hi;
    g.drawImage(cv, wmX(box[0] - 0.5), wmY(box[1] - 0.5), (cv.width / hc) * c, (cv.height / hc) * c);
  }
  const smoke = wmpSmoke(inc);
  for (const [x, y] of smoke) {
    g.fillStyle = 'rgba(90,86,82,.55)';
    g.beginPath();
    g.arc(wmX(x), wmY(y), c * 0.62, 0, TAU);
    g.fill();
  }
  wmFireDraw(g, inc, c);
  if (smoke.length) wmLabel(g, '濃煙區：供水車停不住', wmX(smoke[2][0]), wmY(smoke[2][1]), '#d8d2c6');
  for (const h2 of S.hyd)
    if (h2[0] >= x0 && h2[1] >= y0 && h2[0] <= WMU.box[2] && h2[1] <= WMU.box[3]) wmHydDraw(g, inc, h2, c);
  wspCands(inc).forEach((s, i) => {
    if (s.kind === 'draft' && s.at)
      wmTag(g, wmX(s.at[0]), wmY(s.at[1]), wspMark(i) + ' ' + s.nm + '吸水點', '#2b6ea8', 7);
  });
  for (const l of W.lines) wmLineDraw(g, inc, W, l);
  if (WMU.drag && WMU.drag.line) wmLineDraw(g, inc, W, WMU.drag.line);
  WMU.cross = wmCrossAt(wmpCrossings(inc));
  wmAtkLines(g, inc);
  for (const p of W.ports) wmPortDraw(g, p, c);
  wmCarsDraw(g, inc, W, c);
  wmRampsDraw(g, inc, W, c);
  wmInletsDraw(g, inc, W);
  wmAimDraw(g, inc);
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
  wmLabel(g, t, x, y + r + 11, '#ecebe3');
}
function wmFireDraw(g, inc, c) {
  const [hx, hy] = incOff(inc),
    x = wmX(inc.x + hx),
    y = wmY(inc.y + hy),
    r = Math.min(c, 80) * (0.5 + 0.05 * Math.sin(performance.now() / 180)),
    f = g.createRadialGradient(x, y, 1, x, y, r * 1.5);
  f.addColorStop(0, 'rgba(255,170,60,.95)');
  f.addColorStop(0.5, 'rgba(235,80,40,.6)');
  f.addColorStop(1, 'rgba(235,80,40,0)');
  g.fillStyle = f;
  g.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
  wmTag(g, x, y, '火場', '#c8332c', 8);
}
/** 現場的車、開過來的車；擺過的車旁邊有出水口可以拉水帶 */
function wmCarsDraw(g, inc, W, c) {
  const len = Math.max(20, c * 0.34);
  for (const u of S.units) {
    if (u.inc !== inc.id || (u.st !== 'work' && u.st !== 'go')) continue;
    const p = wmAt(inc, u),
      x = wmX(p[0]),
      y = wmY(p[1]),
      pump = u.st === 'work' && WMP_HOSE[u.code];
    if (WMU.drag && WMU.drag.car === u.id) continue;
    if (p[0] < WMU.box[0] - 0.5 || p[1] < WMU.box[1] - 0.5 || p[0] > WMU.box[2] + 0.5 || p[1] > WMU.box[3] + 0.5)
      continue;
    const role = pump ? wmRole(W, u) : null,
      atk = pump && !role ? wmAtkTag(inc, u) : null;
    const mv = u.wd && u.wd.own ? u.wd : null,
      plan = !mv && pump ? wmpMovePlan(inc, u) : { T: 0 };
    if (mv) wmMoveDraw(g, mv, x, y, len);
    if (!mv && role && role[0] === '中繼加壓') wmBoost(g, inc, W, u, x, y, len);
    g.save();
    g.translate(x, y);
    g.rotate(wmHeading(inc, W, u));
    g.globalAlpha = pump || u.st === 'go' ? 1 : 0.55;
    tacVehOut(g, u, performance.now() / 1000, len, len / 2.4, 0);
    g.restore();
    const stop = u.wmpG ? '（被水帶擋住，等 ' + Math.ceil(u.wmpG.w) + ' 秒）' : '';
    if (mv) wmLabel(g, u.cs + ' 移車中 ' + tacRS(Math.ceil(mv.T - mv.t)), x, y - len * 0.62, '#08131d', '#7dd3fc');
    else if (role)
      wmLabel(g, role[0] + ' ' + u.cs, x, y - len * (role[0] === '中繼加壓' ? 1.05 : 0.62), '#fff', role[1]);
    else if (atk && !stop) wmLabel(g, atk[0], x, y - len * 0.62, '#fff', atk[1]);
    else if (c > 34 || stop)
      wmLabel(g, u.cs + stop, x, y - len * 0.5, stop ? '#ff9a7a' : '#f3efe2', 'rgba(10,12,14,.45)');
    if (plan.T) wmLabel(g, '移車約 ' + tacRS(Math.ceil(plan.T)), x, y + len * 0.72, '#7dd3fc');
    if (!pump) continue;
    // 車上有硬管的，車旁帶一個小圖示
    if (WMP_HARD[u.code] && c > 24) wmIcon(g, 'hard', x - len * 0.62, y + len * 0.1, 12);
    const o = wmOutlet(inc, u);
    g.fillStyle = '#58b6ff';
    g.strokeStyle = '#0c1a26';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(o[0], o[1], WMU.touch ? 8 : 5, 0, TAU);
    g.fill();
    g.stroke();
  }
}
/** 移車中：虛線沿路接到要停的位置 */
function wmMoveDraw(g, mv, x, y, len) {
  const p = mv.path,
    tx = wmX(mv.to[0]),
    ty = wmY(mv.to[1]);
  // 走過的格子不畫：從離車最近的那一格往後
  let k = 0,
    best = 1e9;
  p.forEach((q, i) => {
    const d = Math.hypot(wmX(q[0]) - x, wmY(q[1]) - y);
    if (d < best) {
      best = d;
      k = i;
    }
  });
  g.save();
  g.strokeStyle = 'rgba(125,211,252,.9)';
  g.lineWidth = 2;
  g.setLineDash([6, 5]);
  g.beginPath();
  g.moveTo(x, y);
  for (const q of p.slice(k + 1)) g.lineTo(wmX(q[0]), wmY(q[1]));
  g.stroke();
  g.strokeRect(tx - len / 2, ty - len / 4.8, len, len / 2.4);
  g.restore();
}
/** 出水口在畫面上的位置（車子右下方） */
function wmOutlet(inc, u) {
  const p = wmAt(inc, u);
  const k = WMU.touch ? 1.5 : 1;
  return [wmX(p[0]) + Math.max(12 * k, WMV.c * 0.2), wmY(p[1]) + Math.max(9 * k, WMV.c * 0.14)];
}
/** 車頭方向：擺過的車沿著路，轉角上順著曲線 */
function wmHeading(inc, W, u) {
  const p = wmpAt(inc, u),
    go = u.st === 'go' ? turnPose(u) : null;
  if (u.wd && u.wd.own) return u.hd || 0;
  if (!W.cars[u.id]) return go ? go.hd : u.hd || 0;
  const [x, y] = wmpCellOf(p),
    { a } = wmBend(p[0], p[1]);
  if (a !== null) return a;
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
  } else wmIcon(g, D.ramp ? 'ramp' : D.tool, x, y, 34);
}
