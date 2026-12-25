// 水源部署圖的操作：從消防栓、車或抽水幫浦拉出水帶，把車放到路上，鋪護橋，按「執行」照現場時間進行
'use strict';
/** 開著的案件、切圖範圍、正在拖的東西、目前用哪一種水帶、最近一句提示 */
const WMU = {
  on: false,
  id: 0,
  box: [0, 0, 0, 0],
  drag: null,
  hose: '65',
  note: '',
  html: '',
  raf: 0,
  spd: 0.3,
  side: '',
  sideT: 0,
  tech: false,
  press: false,
};
const wmInc = () => findInc(WMU.id);

/** @param {Incident} inc */
function wmOpen(inc) {
  if (!inc || inc.train || !KIND[inc.k].w) return;
  if (inc.tac) tacOWind(inc.tac); // 屋外風向：下風處的濃煙
  wmpMirror(inc);
  Object.assign(WMU, { on: true, id: inc.id, box: wmpBox(inc), drag: null, note: '', html: '' });
  Object.assign(WMU, { side: '', sideT: 0, press: false });
  $('wmap').classList.add('open');
  $('wmap').innerHTML =
    '<div class="wmbox"><div class="wmhd"><b>水源部署圖</b><span class="sub" id="wmSt"></span><span class="tspd"><b class="hold">時間 1:2　規劃中</b></span><button data-wm="close">關閉</button></div>' +
    '<div class="wmbody"><div class="wmcv"><canvas id="wmCv"></canvas><div class="wmzoom"><button data-wm="zin" title="放大（滾輪）">＋</button><button data-wm="zout" title="縮小（滾輪）">－</button><button data-wm="fit" title="看全圖">⤢</button></div></div><div id="wmSide"></div></div><div id="wmNote" class="sub"></div><div id="wmTray"></div></div>';
  wmBake();
  wmTray(inc);
  wmSidePanel(inc);
  const cv = $('wmCv');
  wmFit(cv.clientWidth, cv.clientHeight);
  cv.addEventListener('pointerdown', wmDown);
  cv.addEventListener('wheel', wmWheel, { passive: false });
  attachPinch(cv, {
    start: () => {
      window.removeEventListener('pointermove', wmMove);
      WMU.drag = null;
    },
    move: (f, cx, cy, dx, dy) => {
      const R = cv.getBoundingClientRect();
      WMV.ox += dx;
      WMV.oy += dy;
      wmZoom(f, cx - R.left, cy - R.top);
    },
  });
  wmFrame();
}
function wmClose() {
  const inc = wmInc();
  if (inc) wmpUnmirror(inc);
  WMU.on = false;
  WMU.drag = null;
  WMV.bake = WMV.hi = null;
  cancelAnimationFrame(WMU.raf);
  $('wmap').classList.remove('open');
  $('wmap').innerHTML = '';
}
/** 每幀：畫圖；下方的器材盤有變才重寫 */
function wmFrame() {
  const inc = wmInc();
  if (!WMU.on) return;
  if (!inc) {
    wmClose();
    return;
  }
  const cv = /** @type {HTMLCanvasElement} */ ($('wmCv')),
    d = Math.min(2, window.devicePixelRatio || 1),
    w = cv.clientWidth,
    h = cv.clientHeight;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) {
    cv.width = Math.round(w * d);
    cv.height = Math.round(h * d);
  }
  const g = cv.getContext('2d');
  g.setTransform(d, 0, 0, d, 0, 0);
  if (!WMU.drag) wmpMirror(inc);
  wmBakeHi(w, h, d);
  wmDraw(g, w, h, inc);
  wmTray(inc);
  wmSidePanel(inc);
  WMU.raf = requestAnimationFrame(wmFrame);
}

/** 下方：車、護橋、抽水幫浦、水帶種類與按鈕 @param {Incident} inc */
function wmTray(inc) {
  const st = wmpStock(inc),
    W = wmpOf(inc),
    left = (a) => a[0] - a[1],
    { gap, loose } = wmpWalk(inc),
    asIs = !gap && W.by !== 'player' && !wmpEdited(W),
    why = asIs ? '這是自動接好的供水線，改動後才需要執行' : gap,
    say = why || (loose && '另外' + loose.replace(/^有/, '還有'));
  const html =
    '<div class="wmrow">' +
    wmpUnits(inc)
      .map(
        (u) =>
          '<button class="wmcar" data-wmcar="' +
          u.id +
          '">' +
          u.cs +
          '<span class="sub">水帶 ' +
          WMP_HOSE[u.code] +
          (WMP_HARD[u.code] ? '・硬管' : '') +
          (wmpHasPort(u) ? '・抽水幫浦' : '') +
          '</span></button>',
      )
      .join('') +
    '</div><div class="wmrow"><button class="wmtool" data-wmtool="ramp"' +
    (left(st.ramp) > 0 ? '' : ' disabled') +
    '>護橋 剩 ' +
    left(st.ramp) +
    '</button><button class="wmtool" data-wmtool="port"' +
    (left(st.port) > 0 ? '' : ' disabled') +
    '>抽水幫浦 剩 ' +
    left(st.port) +
    '</button><button data-wm="65"' +
    (WMU.hose === '65' ? ' class="on"' : '') +
    '>65 mm 剩 ' +
    left(st[65]) +
    ' 條</button>' +
    (st.ldh[0]
      ? '<button data-wm="ldh"' +
        (WMU.hose === 'ldh' ? ' class="on"' : '') +
        '>大口徑 剩 ' +
        left(st.ldh) +
        ' 條</button>'
      : '') +
    '<span class="wmsp"></span>' +
    (say ? '<span class="sub wmgap">' + say + '</span>' : '') +
    '<button data-wm="clear">全部收起</button>' +
    (wspOf(inc).auto && !wmpEdited(W) ? '' : '<button data-wm="auto">交回水源組長</button>') +
    '<button data-wm="run" class="on"' +
    (why ? ' disabled title="' + why + '"' : '') +
    '>執行</button></div>';
  if (html !== WMU.html) $('wmTray').innerHTML = WMU.html = html;
  $('wmSt').textContent = wmState(inc, W);
  $('wmNote').textContent =
    WMU.note ||
    '從消防栓或車旁的藍點往外拉水帶，可以同時接好幾個水源；車、護橋、抽水幫浦直接拖到圖上。點一下水帶可以收起。滾輪或 ＋－ 縮放，拖曳空白處移動。';
}
/** 水現在到哪裡 @param {Incident} inc @param {WaterMap} W */
function wmState(inc, W) {
  if (wspDown(inc) && !wspSupply(inc)) return '斷水中';
  if (inc.hooked) {
    const ch = wspOf(inc).chains,
      n = ch.filter((_, i) => wmpWet(inc, i)).length;
    return (
      '送水中 ' +
      wspLpm(wspSupply(inc)) +
      ' L/min' +
      (ch.length > 1 ? '・' + n + ' / ' + ch.length + ' 個水源出水' : '') +
      (wmpEdited(W) ? '　圖上的改動還沒執行' : '')
    );
  }
  if (inc.hook > 0) return (W.by === 'player' ? '鋪設中' : '佔水中') + '，還要 ' + tacRS(inc.hook);
  return '火場還沒有外來的水';
}

/** 點到什麼：車、出水口、水帶頭、消防栓、抽水幫浦、水帶 @param {Incident} inc @param {number} px @param {number} py @returns {any} */
function wmPick(inc, px, py) {
  const W = wmpOf(inc),
    near = (x, y, r) => Math.hypot(px - x, py - y) <= r,
    r = Math.max(13, WMV.c * 0.22);
  const end = W.lines.find((l) => !l.to && near(wmX(wmpPts(l).at(-1)[0]), wmY(wmpPts(l).at(-1)[1]), r));
  if (end) return { line: end, old: true };
  const us = wmpUnits(inc),
    out = us.find((u) => near(...wmOutlet(inc, u), 11));
  if (out) return { from: { t: 'car', id: out.id }, at: wmpAt(inc, out) };
  const car = us.find((u) => near(wmX(wmpAt(inc, u)[0]), wmY(wmpAt(inc, u)[1]), r));
  if (car) return { car: car.id };
  const port = W.ports.find((p) => near(wmX(p[0]), wmY(p[1]), r));
  if (port) return { from: { t: 'port' }, at: port };
  const hyd = S.hyd.find((h) => near(wmX(h[0]), wmY(h[1]), r));
  if (hyd) return { from: { t: 'hyd' }, at: hyd };
  return null;
}
/** 拉水帶時每一格靠哪一邊：照手指在路的哪一側 */
const wmSide = (v, c) => (v >= c ? 0.32 : -0.32);

function wmDown(e) {
  const inc = wmInc(),
    cv = $('wmCv'),
    R = cv.getBoundingClientRect(),
    px = e.clientX - R.left,
    py = e.clientY - R.top,
    h = wmPick(inc, px, py) || { pan: true };
  e.preventDefault();
  wmDrag(h, e);
  const D = WMU.drag;
  if (h.from) {
    const c = wmpCellOf(h.at),
      p = wmCell(px, py);
    D.line = { from: h.from, to: null, cells: [c], off: [[wmSide(p[0], c[0]), wmSide(p[1], c[1])]], hose: WMU.hose };
  }
}
/** 開始拖：手指離開畫布也要跟得到 */
function wmDrag(h, e) {
  WMU.drag = { ...h, x0: e.clientX, y0: e.clientY, x: 0, y: 0, moved: false, ox: WMV.ox, oy: WMV.oy };
  WMU.note = '';
  window.addEventListener('pointermove', wmMove);
  window.addEventListener('pointerup', wmUp, { once: true });
  window.addEventListener('pointercancel', wmUp, { once: true });
}
function wmMove(e) {
  const D = WMU.drag,
    inc = wmInc();
  if (!D || !inc) return;
  const R = $('wmCv').getBoundingClientRect();
  D.x = e.clientX - R.left;
  D.y = e.clientY - R.top;
  if (Math.hypot(e.clientX - D.x0, e.clientY - D.y0) > 5) D.moved = true;
  if (D.pan) {
    WMV.ox = D.ox + e.clientX - D.x0;
    WMV.oy = D.oy + e.clientY - D.y0;
  } else if (D.line && D.moved) wmPull(inc, D.line, wmCell(D.x, D.y), D.old);
}
/** 水帶跟著手走：只能經過拉得過去的地方，往回走就收回來，水帶不夠就停在半路 @param {Incident} inc @param {WaterMapLine} l @param {number[]} p */
function wmPull(inc, l, p, old) {
  const c = wmpCellOf(p),
    path = wmStep(l.cells.at(-1), c);
  WMU.note = path ? '' : '這裡拉不過去';
  const left = wmpReach(inc, l.hose) + (old ? wmpLen(l) : 0);
  for (const n of path || []) {
    const i = l.cells.findIndex((v) => v[0] === n[0] && v[1] === n[1]);
    if (i >= 0) {
      l.cells.length = l.off.length = i + 1;
      continue;
    }
    if (l.cells.length * WS_CELL_M > left) {
      WMU.note = '水帶不夠長了';
      break;
    }
    l.cells.push(n);
    l.off.push([wmSide(p[0], n[0]), wmSide(p[1], n[1])]);
  }
  const e = l.cells.at(-1);
  if (e[0] === c[0] && e[1] === c[1]) l.off[l.off.length - 1] = [wmSide(p[0], c[0]), wmSide(p[1], c[1])];
}
/** 手指跳太快時補上中間的格子（最多繞 10 格） */
function wmStep(a, b) {
  const Q = [[a]],
    seen = new Set([a.join()]);
  while (Q.length) {
    const p = Q.shift(),
      e = p.at(-1);
    if (e[0] === b[0] && e[1] === b[1]) return p.slice(1);
    if (p.length > 10) continue;
    for (const [dx, dy] of DIR) {
      const n = [e[0] + dx, e[1] + dy];
      if (seen.has(n.join()) || !wmpOpen(n[0], n[1])) continue;
      seen.add(n.join());
      Q.push([...p, n]);
    }
  }
  return null;
}
function wmUp() {
  window.removeEventListener('pointermove', wmMove);
  const D = WMU.drag,
    inc = wmInc();
  WMU.drag = null;
  if (!D || !inc) return;
  const W = wmpOf(inc),
    p = wmCell(D.x, D.y);
  if (!D.moved) {
    if (D.pan) wmTapLine(inc, D);
    return;
  }
  if (D.line) {
    if (!D.old && D.line.cells.length + 0 > 0) W.lines = W.lines.filter((l) => !wmSameStart(l, D.line)).concat(D.line);
    wmLand(inc, D.line, p);
  } else if (D.car) {
    const u = findUnit(D.car);
    WMU.note = wmpPutCar(inc, u, p[0], p[1]);
    if (!WMU.note && wmpHydHook(inc, u, /** @type {'65'|'ldh'} */ (WMU.hose)))
      WMU.note = u.cs + ' 接上消防栓了，再從車旁的藍點往火場拉水帶。';
  } else if (D.tool) WMU.note = D.tool === 'ramp' ? wmpPutRamp(inc, p[0], p[1]) : wmpPutPort(inc, p[0], p[1]);
}
/** 同一個出水口只接一條線，重拉就換新的 */
const wmSameStart = (a, b) =>
  a.from.t === b.from.t &&
  a.from.id === b.from.id &&
  a.cells[0][0] === b.cells[0][0] &&
  a.cells[0][1] === b.cells[0][1];
/** 放手：碰到車就接車，碰到火場就接攻擊線，其他就垂在那裡 @param {Incident} inc @param {WaterMapLine} l @param {number[]} p */
function wmLand(inc, l, p) {
  const e = l.cells.at(-1),
    dist = (q) => Math.hypot(q[0] - p[0], q[1] - p[1]),
    u = wmpUnits(inc)
      .filter((v) => !(l.from.t === 'car' && l.from.id === v.id))
      .find(
        (v) =>
          dist(wmpAt(inc, v)) < 0.55 && Math.abs(wmpAt(inc, v)[0] - e[0]) + Math.abs(wmpAt(inc, v)[1] - e[1]) < 1.6,
      );
  if (u) {
    const W = wmpOf(inc);
    if (!W.cars[u.id]) W.cars[u.id] = wmpAt(inc, u);
    l.to = { t: 'car', id: u.id };
  } else if (Math.abs(e[0] - inc.x) + Math.abs(e[1] - inc.y) <= 1 || (e[0] === inc.ax && e[1] === inc.ay))
    l.to = { t: 'fire' };
}
/** 點一下水帶、護橋、抽水幫浦：收起來 */
function wmTapLine(inc, D) {
  const W = wmpOf(inc),
    R = $('wmCv').getBoundingClientRect(),
    q = wmCell(D.x0 - R.left, D.y0 - R.top),
    c = wmpCellOf(q),
    at = (o) => o[0] === c[0] && o[1] === c[1],
    r = W.ramps.find(at),
    l = W.lines.find((v) => wmpPts(v).some((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.35));
  if (r) W.ramps = W.ramps.filter((o) => o !== r);
  else if (l) W.lines = W.lines.filter((o) => o !== l);
}
function wmWheel(e) {
  e.preventDefault();
  const R = $('wmCv').getBoundingClientRect();
  wmZoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - R.left, e.clientY - R.top);
}
/** 縮放：畫面上這一點不動 @param {number} f @param {number} px @param {number} py */
function wmZoom(f, px, py) {
  const k = Math.max(WM_ZMIN / WMV.c, Math.min(WM_ZMAX / WMV.c, f));
  WMV.ox = px - (px - WMV.ox) * k;
  WMV.oy = py - (py - WMV.oy) * k;
  WMV.c *= k;
}
/** 按鈕縮放：以畫面中央為準 @param {number} f */
const wmZoomMid = (f) => wmZoom(f, $('wmCv').clientWidth / 2, $('wmCv').clientHeight / 2);
const WM_BTN = {
  close: wmClose,
  zin: () => wmZoomMid(1.4),
  zout: () => wmZoomMid(1 / 1.4),
  fit: () => wmFit($('wmCv').clientWidth, $('wmCv').clientHeight),
  65: () => (WMU.hose = '65'),
  ldh: () => (WMU.hose = 'ldh'),
  clear: (inc) => {
    const W = wmpOf(inc);
    Object.assign(W, { lines: [], ramps: [], ports: [], cars: {} });
  },
  auto: (inc) => {
    if (!wspOf(inc).auto) wspClick(inc, 'a');
    if (inc.wmp.by !== 'player') wmpUnmirror(inc, true);
    WMU.note = '水源組長接手，照原來的水源重新接。';
  },
  run: (inc) => (WMU.note = wmpRun(inc) || '開始鋪設。'),
};
$('wmap').addEventListener('click', (e) => {
  const b = evEl(e).closest('[data-wm]'),
    inc = wmInc();
  if (e.target === $('wmap')) wmClose();
  else if (inc && wmSideClick(e, inc)) return;
  else if (b && inc) WM_BTN[/** @type {HTMLElement} */ (b).dataset.wm](inc);
});
$('wmap').addEventListener('pointerdown', (e) => {
  const b = /** @type {HTMLElement | null} */ (evEl(e).closest('[data-wmcar],[data-wmtool]'));
  if (!b || /** @type {HTMLButtonElement} */ (b).disabled) return;
  e.preventDefault();
  wmDrag(b.dataset.wmcar ? { car: +b.dataset.wmcar } : { tool: b.dataset.wmtool }, e);
});
document.addEventListener('click', (e) => {
  const b = /** @type {HTMLElement | null} */ (evEl(e).closest('[data-wmap]'));
  if (b) wmOpen(findInc(+b.dataset.wmap));
});
/** 打開水源部署圖的按鈕 @param {Incident} inc */
const wmBtnHTML = (inc) =>
  inc.train
    ? ''
    : '<button data-wmap="' + inc.id + '" title="在這一帶的地圖上自己拉水帶、停中繼車">打開水源部署圖…</button>';
