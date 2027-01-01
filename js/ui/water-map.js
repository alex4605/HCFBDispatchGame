// 水源部署圖的操作：從消防栓、車或抽水幫浦拉出水帶，把車放到路上，鋪護橋，按「執行」照現場時間進行
// 接續檔：water-map-drop.js（放開手指後的落點、硬管與護橋的提示、縮放與按鈕）
'use strict';
/** 開著的案件、切圖範圍、正在拖的東西、目前用哪一種水帶、最近一句提示、水帶橫越車道的地方、進水方式的小牌 */
const WMU = {
  on: false,
  id: 0,
  box: [0, 0, 0, 0],
  /** 正在拖的東西 @type {any} */
  drag: null,
  hose: '65',
  note: '',
  html: '',
  raf: 0,
  /** @type {WaterCross[]} */
  cross: [],
  /** @type {{ x: number, y: number, w: number, h: number, l: WaterMapLine }[]} */
  chips: [],
  /** 這一幀寫了字的地方 @type {{ x: number, y: number, w: number, h: number }[]} */
  boxes: [],
  side: '',
  sideT: 0,
  tech: false,
  more: false,
  press: false,
  shore: false,
  /** 這一下按在外框上 */
  out: false,
  /** 會斷水的按鈕要再按一次確定：哪一個、到什麼時候為止 */
  sure: { k: '', t: 0 },
  /** 用手指操作 */
  touch: false,
  /** 剛按下執行、還在等水到 */
  busy: false,
  /** 執行前的說明，圖上有變才重算 */
  prev: { key: '', t: 0, v: { t: '', bad: false } },
  w: 0,
};
const wmInc = () => findInc(WMU.id);

/** @param {Incident} inc */
function wmOpen(inc) {
  if (!inc || inc.train || !incWet(inc)) return;
  if (inc.tac) tacOWind(inc.tac); // 屋外風向：下風處的濃煙
  wmpMirror(inc);
  Object.assign(WMU, { on: true, id: inc.id, box: wmpBox(inc), drag: null, note: '', html: '' });
  Object.assign(WMU, { side: '', sideT: 0, press: false, w: 0, cross: [], chips: [] });
  Object.assign(WMU, { busy: false, sure: { k: '', t: 0 }, touch: matchMedia('(pointer: coarse)').matches });
  WMU.prev.key = '';
  $('wmap').classList.add('open');
  $('wmap').innerHTML =
    '<div class="wmbox"><div class="wmhd"><b>水源部署圖</b><span class="sub" id="wmSt"></span><span class="tspd"><b class="hold">時間 1:2　規劃中</b></span><button data-wm="learn">教學</button><button data-wm="close">關閉</button></div><div id="wmGuide" hidden></div>' +
    '<div class="wmbody"><div class="wmcv"><canvas id="wmCv"></canvas><div class="wmzoom"><button data-wm="zin" title="放大（滾輪）">＋</button><button data-wm="zout" title="縮小（滾輪）">－</button><button data-wm="fit" title="看全圖">⤢</button></div></div><div id="wmSide"></div></div><div id="wmNote" class="sub"></div><div id="wmTray"></div></div>';
  // 第一次打開先問要不要教學；測試模式（?pause=1）不問
  Object.assign(WMG, { on: false, html: '', ask: !wmgSeen() && RNG_QS.get('pause') !== '1' });
  WMU.shore = !incNoHyd(inc) && wmHasShore();
  wmBake();
  wmTray(inc);
  wmSidePanel(inc);
  const cv = $('wmCv');
  wmFit(cv.clientWidth, cv.clientHeight, wmFocus(inc));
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
  wmgClose();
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
    // 轉向或改視窗大小：重新對準火場與供水線
    if (WMU.w && WMU.w !== w) wmFit(w, h, wmFocus(inc));
    WMU.w = w;
    cv.width = Math.round(w * d);
    cv.height = Math.round(h * d);
  }
  const g = cv2d(cv);
  g.setTransform(d, 0, 0, d, 0, 0);
  if (!WMU.drag) wmpMirror(inc);
  wmBakeHi(w, h, d);
  wmDraw(g, w, h, inc);
  wmgDraw(g, inc);
  wmgStep(inc);
  if (!WMU.on) return;
  wmTray(inc);
  wmSidePanel(inc);
  WMU.raf = requestAnimationFrame(wmFrame);
}

/** 器材盤的一格：圖示、名稱、剩幾個、一句用途 */
const wmToolHTML = (k, nm, n, tip) =>
  '<button class="wmtool" data-wmtool="' +
  k +
  '"' +
  (n > 0 ? '' : ' disabled') +
  '>' +
  wmIcoSVG(k, 30) +
  '<span><b>' +
  nm +
  ' ×' +
  n +
  '</b><span class="sub">' +
  tip +
  '</span></span></button>';
/** 圖上看得到水面才需要抽水幫浦 */
function wmHasShore() {
  const [x0, y0, x1, y1] = WMU.box;
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) if (wmpWater(x, y)) return true;
  return false;
}
/** 下方：拖到圖上的器材與按鈕；現在用不到的不顯示 @param {Incident} inc */
function wmTray(inc) {
  const st = wmpStock(inc),
    W = wmpOf(inc),
    left = (a) => Math.max(0, a[0] - a[1]),
    { gap, loose } = wmpWalk(inc),
    edited = wmpEdited(W),
    mine = W.on && W.by === 'player',
    why = gap,
    dry = W.ports.some((p) => !W.lines.some((l) => l.from.t === 'port' && wmpSameC(l.cells[0], p))),
    pre = edited && !why ? wmPrev(inc) : null,
    say = edited ? why || (loose && '另外' + loose.replace(/^有/, '還有')) : '',
    n65 = left(st[65]);
  // 說明自己一行、按鈕自成一組不折行，「執行改動」才不會被擠到下一排
  // 國道上沒有地方接水帶，工具都用不到
  const html = incNoHyd(inc)
    ? '<div class="wmrow"></div>'
    : '<div class="wmsay">' +
      (say ? '<span class="sub wmgap">' + say + '</span>' : '') +
      (dry ? '<span class="sub wmgap">抽水幫浦還沒接水帶：從它往外拉到車或攻擊車</span>' : '') +
      (pre && pre.t ? '<span class="sub wmpre' + (pre.bad ? ' bad' : '') + '">' + pre.t + '</span>' : '') +
      '</div><div class="wmrow"><div class="wmtools">' +
      (st.hard[0] ? wmToolHTML('hard', '硬管', left(st.hard), '拖到消防栓旁的車，加壓抽水') : '') +
      (st.ramp[0] ? wmToolHTML('ramp', '護橋', left(st.ramp), '蓋在水帶上，車可以壓過') : '') +
      (WMU.shore && st.port[0] ? wmToolHTML('port', '抽水幫浦', left(st.port), '放到水邊，從河湖取水') : '') +
      '<span class="wmhose">' +
      wmIcoSVG('hose', 30) +
      (st.ldh[0]
        ? '<button data-wm="65"' +
          (WMU.hose === '65' ? ' class="on"' : '') +
          '>一般水帶 剩 ' +
          n65 +
          ' 條</button><button data-wm="ldh"' +
          (WMU.hose === 'ldh' ? ' class="on"' : '') +
          '>大口徑 剩 ' +
          left(st.ldh) +
          ' 條</button>'
        : '<span><b>一般水帶</b><span class="sub">剩 ' + n65 + ' 條</span></span>') +
      '</span></div><div class="wmact">' +
      (W.lines.length ? '<button data-wm="clear">全部收起</button>' : '') +
      (wspOf(inc).auto && !edited
        ? ''
        : (edited ? '<button data-wm="undo">取消改動</button>' : '') +
          (mine || !edited
            ? '<button data-wm="auto">' + (wmSure('auto') ? '確定交回自動' : '交回自動') + '</button>'
            : '')) +
      (edited
        ? '<button data-wm="run" class="on wmrun"' + (why ? ' disabled title="' + why + '"' : '') + '>執行改動</button>'
        : '') +
      '</div></div>';
  // 手指還按在按鈕上就先不重寫，不然這一下會按空
  if (html !== WMU.html && !WMU.press) $('wmTray').innerHTML = WMU.html = html;
  $('wmSt').textContent = wmState(inc, W);
  // 水到了就不要再寫「開始鋪設」
  if (WMU.busy && wmAtkState(inc).lv !== 2) {
    WMU.busy = false;
    WMU.note = '';
  }
  // 改來改去又回到原樣，就不要再叫人按執行
  if (!edited && /「執行改動」/.test(WMU.note)) WMU.note = '';
  $('wmNote').textContent =
    WMU.note ||
    (W.lines.length && gap
      ? '還沒接到攻擊車：把紅點拖到下一台車或攻擊車上，或從車旁的藍點往火場拉。'
      : edited
        ? '圖上改過了，現場還是照原來的樣子。按「執行改動」才會真的換。'
        : W.lines.length
          ? '水帶已經接好。要改：從消防栓或車旁的藍點往外拉水帶，車和護橋都可以直接抓著移動，點一下水帶收起。'
          : wmAtkState(inc).t
            ? incNoHyd(inc)
              ? '國道上沒有消防栓，平面道路的水帶也不能沿匝道拉上來。水庫車會自己下交流道補水再回來。'
              : '這裡靠車輛載水，不用自己接。想接遠處的消防栓，也可以從它拉水帶過來。'
            : '從消防栓拉水帶到車，再從車旁的藍點拉到攻擊車。');
}
/** 這個按鈕剛按過一次，正在等確定 @param {string} k */
const wmSure = (k) => WMU.sure.k === k && performance.now() < WMU.sure.t;
/**
 * 會拆掉指揮官的線重接的按鈕：第一次按只說明後果，6 秒內再按一次才做
 * @param {Incident} inc @param {string} k 哪一個按鈕 @param {string} what 會做什麼 @param {string} kind 要改接的水源 @returns {string} 還要確定時的說明；空字串表示可以做
 */
function wmAsk(inc, k, what, kind) {
  const W = wmpOf(inc),
    wet = inc.hooked && W.on && W.by === 'player',
    lost = k !== 'auto' && wmpEdited(W);
  if ((!wet && !lost) || wmSure(k)) {
    WMU.sure = { k: '', t: 0 };
    return '';
  }
  WMU.sure = { k, t: performance.now() + 6000 };
  return (
    what +
    (wet ? '會把現在的水帶拆掉重接，斷水約 ' + tacRS(kind === 'draft' ? HOOKT * 2.5 : HOOKT) : '') +
    (lost ? (wet ? '，' : '會讓') + '圖上還沒執行的改動' + (wet ? '也會' : '') + '不見' : '') +
    '。確定的話再按一次。'
  );
}
/** 執行前的說明：圖上或供水狀態有變，或過了一秒才重算 @param {Incident} inc */
function wmPrev(inc) {
  const W = wmpOf(inc),
    P = WMU.prev,
    key = JSON.stringify([inc.id, W.lines, W.cars, W.ports, inc.hooked]),
    now = performance.now();
  if (key !== P.key || now - P.t > 1000) WMU.prev = { key, t: now, v: wmpPreviewSay(inc) };
  return WMU.prev.v;
}
/** 水現在到哪裡 @param {Incident} inc @param {WaterMap} W */
function wmState(inc, W) {
  if ((wspDown(inc) || (inc.hooked && (wspOf(inc).open || 0) > 0)) && !wspSupply(inc)) {
    const q = inflowOf(inc);
    if (!q && !wspDown(inc)) return '拆開水帶讓車通過，暫時斷水';
    return q > 0 ? '主線斷水，水庫車補水 ' + wspLpm(q) + ' L/min' : '斷水中';
  }
  if (inc.hooked) {
    const ch = wspOf(inc).chains,
      n = ch.filter((_, i) => wmpWet(inc, i)).length;
    if (!inflowOf(inc)) return wspSrc(inc).kind === 'fill' ? '等水庫車送水，先用車上的水' : '暫時沒有水送到火場';
    return (
      '送水中 ' +
      wspLpm(inflowOf(inc)) +
      ' L/min' +
      (ch.length > 1 ? '・' + n + ' / ' + ch.length + ' 個水源出水' : '') +
      (wmpEdited(W) ? '　圖上的改動還沒執行' : '')
    );
  }
  const mv = wmpMoving(inc);
  if (inc.hook > 0 && mv.length)
    return (
      mv.map((u) => u.cs).join('、') +
      ' 移車中 ' +
      tacRS(Math.max(...mv.map((u) => (u.wd ? Math.ceil(u.wd.T - u.wd.t) : 0)))) +
      '，再 ' +
      tacRS(inc.hook) +
      '內接好水'
    );
  if (inc.hook > 0) return (W.by === 'player' ? '鋪設中' : '佔水中') + '，還要 ' + tacRS(inc.hook);
  return '火場還沒有外來的水';
}

/** 點到什麼：車、出水口、水帶頭、消防栓、抽水幫浦、水帶 @param {Incident} inc @param {number} px @param {number} py @returns {any} */
function wmPick(inc, px, py) {
  const W = wmpOf(inc),
    near = (x, y, r) => Math.hypot(px - x, py - y) <= r,
    r = Math.max(13, WMV.c * 0.22);
  const end = W.lines.find((l) => {
    const e = !l.to && wmLinePx(inc, l).at(-1);
    return !!e && near(e[0], e[1], r);
  });
  if (end) return { line: end, old: true };
  const us = wmpUnits(inc),
    dist = (q) => Math.hypot(px - q[0], py - q[1]),
    out = us.slice().sort((a, b) => dist(wmOutlet(inc, a)) - dist(wmOutlet(inc, b)))[0],
    od = out ? dist(wmOutlet(inc, out)) : Infinity;
  // 手指比滑鼠粗：藍點附近、離藍點比離車身近就算拉水帶
  if (
    od <= 11 ||
    (WMU.touch && od <= 24 && us.every((u) => od < dist(wmAt(inc, u).map((v, i) => (i ? wmY(v) : wmX(v))))))
  )
    return { from: { t: 'car', id: out.id }, at: wmpAt(inc, out) };
  const rp = WMU.cross.find((o) => o.have && o.pts.some((v) => near(wmX(v[0]), wmY(v[1]), r)));
  if (rp) return { ramp: W.ramps.find((v) => wmpSameC(v, rp.at)) };
  const port = W.ports.find((p) => near(wmPortAt(p)[0], wmPortAt(p)[1], r));
  if (port) return { from: { t: 'port' }, at: port };
  const car = us.find((u) => near(wmX(wmAt(inc, u)[0]), wmY(wmAt(inc, u)[1]), r));
  if (car) return { car: car.id };
  const hyd = S.hyd.find((h) => near(wmHydGeo(h).x, wmHydGeo(h).y, r + 3));
  if (hyd) return { from: { t: 'hyd' }, at: hyd };
  return null;
}
/** 拉水帶時每一格靠哪一邊：照手指在路的哪一側 */
const wmSide = (v, c) => (v >= c ? 0.32 : -0.32);

function wmDown(e) {
  const inc = wmInc();
  if (!inc) return; // 案件剛結束、圖還沒收掉
  const cv = $('wmCv'),
    R = cv.getBoundingClientRect(),
    px = e.clientX - R.left,
    py = e.clientY - R.top,
    h = wmPick(inc, px, py) || { pan: true };
  e.preventDefault();
  // 小牌和出水點疊在一起時，先給出水點
  const over = h.line || h.ramp || (h.from && h.from.t === 'car'),
    chip = !over && WMU.chips.find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h),
    bad = h.from && h.from.t === 'hyd' ? wmHydWhy(inc, h.at) : '';
  if (chip || bad) {
    WMU.note = chip ? wmInletTap(inc, chip.l) : bad;
    return;
  }
  wmDrag(h, e);
  const D = WMU.drag;
  if (h.from && D) {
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
  // 重拉同一個出水口時，原來那條會換掉，它的水帶可以拿來用
  const was = old ? l : wmpOf(inc).lines.find((v) => v.hose === l.hose && wmSameStart(v, l)),
    left = wmpReach(inc, l.hose) + (was ? wspHoses(wmpLen(was)) * WS_HOSE_M : 0);
  for (const n of path || []) {
    const i = l.cells.findIndex((v) => v[0] === n[0] && v[1] === n[1]);
    if (i >= 0) {
      l.cells.length = l.off.length = i + 1;
      continue;
    }
    if (l.cells.length * WS_CELL_M > left) {
      WMU.note = '手上的水帶不夠長了：把另一台車停在中間接力，或改接近一點的消防栓';
      break;
    }
    l.cells.push(n);
    l.off.push([wmSide(p[0], n[0]), wmSide(p[1], n[1])]);
  }
  const e = l.cells[l.cells.length - 1];
  if (e[0] === c[0] && e[1] === c[1]) l.off[l.off.length - 1] = [wmSide(p[0], c[0]), wmSide(p[1], c[1])];
}
/** 手指跳太快時補上中間的格子（最多繞 10 格） */
function wmStep(a, b) {
  const Q = [[a]],
    seen = new Set([a.join()]);
  for (let p = Q.shift(); p; p = Q.shift()) {
    const e = p[p.length - 1];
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
