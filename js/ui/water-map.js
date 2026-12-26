// 水源部署圖的操作：從消防栓、車或抽水幫浦拉出水帶，把車放到路上，鋪護橋，按「執行」照現場時間進行
'use strict';
/** 開著的案件、切圖範圍、正在拖的東西、目前用哪一種水帶、最近一句提示、水帶橫越車道的地方、進水方式的小牌 */
const WMU = {
  on: false,
  id: 0,
  box: [0, 0, 0, 0],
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
  const g = cv.getContext('2d');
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
  // 國道上沒有地方接水帶，工具都用不到
  const html = incNoHyd(inc)
    ? '<div class="wmrow"></div>'
    : '<div class="wmrow">' +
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
      '</span><span class="wmsp"></span>' +
      (say ? '<span class="sub wmgap">' + say + '</span>' : '') +
      (dry ? '<span class="sub wmgap">抽水幫浦還沒接水帶：從它往外拉到車或攻擊車</span>' : '') +
      (pre && pre.t ? '<span class="sub wmpre' + (pre.bad ? ' bad' : '') + '">' + pre.t + '</span>' : '') +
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
      '</div>';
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
  if ((wspDown(inc) || (inc.hooked && wspOf(inc).open > 0)) && !wspSupply(inc)) {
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
      tacRS(Math.max(...mv.map((u) => Math.ceil(u.wd.T - u.wd.t)))) +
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
  const end = W.lines.find((l) => !l.to && near(...wmLinePx(inc, l).at(-1), r));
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
  const inc = wmInc(),
    cv = $('wmCv'),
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
  WMU.sideT = 0; // 右側馬上跟著更新
  if (!D || !inc) return;
  const W = wmpOf(inc),
    p = wmCell(D.x, D.y);
  if (!D.moved) {
    if (D.pan) wmTapLine(inc, D);
    else if (D.ramp) {
      wmpPullRamp(inc, D.ramp);
      WMU.note = '護橋收回車上。';
    } else WMU.note = wmTapNote(inc, D);
    return;
  }
  if (D.line) {
    if (!D.old && D.line.cells.length + 0 > 0) W.lines = W.lines.filter((l) => !wmSameStart(l, D.line)).concat(D.line);
    // 從攻擊車再往外拉水帶：它改當中繼車，接到它的那條跟著改
    const f = D.line.from;
    if (f.t === 'car' && !W.cars[f.id]) W.cars[f.id] = wmpAt(inc, findUnit(f.id));
    if (f.t === 'car')
      for (const l of W.lines) if (l.to && l.to.t === 'fire' && l.to.id === f.id) l.to = { t: 'car', id: f.id };
    wmLand(inc, D.line, p);
  } else if (D.car) {
    const u = findUnit(D.car);
    const on = W.lines.filter((v) => wmLineDist(v, p) < 0.3);
    WMU.note = wmpPutCar(inc, u, p[0], p[1]);
    if (!WMU.note) {
      const why = on.filter((v) => W.lines.includes(v)).map((v) => wmpSplice(inc, u, v));
      if (why.includes('')) WMU.note = u.cs + ' 接進這條水帶當' + wmRole(W, u)[0] + '了，按「執行改動」才會真的接。';
      else WMU.note = why.find((v) => v) || '';
      if (WMU.note) return;
    }
    const hy = S.hyd.find((v) => wmpSameC(v, wmpCellOf(p)));
    if (!WMU.note && hy) WMU.note = wmHydWhy(inc, hy);
    if (!WMU.note && wmpHydHook(inc, u, /** @type {'65'|'ldh'} */ (WMU.hose)))
      WMU.note = u.cs + ' 接上消防栓了，再從車旁的藍點往火場拉水帶。';
    if (!WMU.note) {
      const m = wmpMovePlan(inc, u);
      if (m.T)
        WMU.note =
          u.cs +
          ' 移到這裡約 ' +
          tacRS(m.T) +
          (m.why.length ? '（' + m.why.join('、') + '）' : '') +
          '。按「執行改動」才會真的移。';
    }
  } else if (D.ramp) WMU.note = wmpMoveRamp(inc, D.ramp, p[0], p[1]) || '護橋移過去了。';
  else if (D.tool === 'ramp') WMU.note = wmpSnapRamp(inc, p[0], p[1]) || wmRampNote(inc, p);
  else if (D.tool === 'port') WMU.note = wmpPutPort(inc, p[0], p[1]) || '抽水幫浦放好了，從它拉水帶到車或火場。';
  else if (D.tool === 'hard') WMU.note = wmHardDrop(inc, p);
}
/** 點一下（沒有拖）：說這是什麼、可以怎麼用 @param {Incident} inc @param {any} D */
function wmTapNote(inc, D) {
  if (D.car) {
    const u = findUnit(D.car),
      r = wmRole(wmpOf(inc), u) || (wmAtk(inc)[0] === u ? ['攻擊車'] : ['待命']);
    return u.cs + '（' + r[0] + '）：按住車子拖曳可以換位置，從旁邊的藍點往外拉就是水帶。';
  }
  if (!D.from) return '';
  if (D.from.t === 'hyd') return wmHydName(D.at) + '消防栓：按住往外拉，就會拉出水帶。';
  return (D.from.t === 'port' ? '抽水幫浦' : '出水口') + '：按住往外拉，把水帶接到車或攻擊車。';
}
/** 剛放好的那處護橋還缺幾組 @param {Incident} inc @param {number[]} p */
function wmRampNote(inc, p) {
  const o = wmpNearCross(wmpCrossings(inc), p[0], p[1]);
  return !o || o.have >= o.need
    ? '護橋鋪滿了，車可以直接壓過去，供水不會斷。'
    : '護橋不夠：這條路有 ' + o.need + ' 個車道，只鋪了 ' + o.have + ' 組，車會慢下來再過。';
}
/** 點進水方式的小牌 @param {Incident} inc @param {WaterMapLine} l @returns {string} 提示 */
function wmInletTap(inc, l) {
  const why = wmpInletSet(inc, l);
  if (why) return why;
  if (l.hose !== 'hard') return '改用一般水帶，靠消防栓自己的壓力自然進水。按「執行改動」換接。';
  return wmHardHelps(inc, l)
    ? '改用硬管加壓抽水：水量較多，但同一條水管上的其他消防栓會變弱。按「執行改動」換接。'
    : '改用硬管加壓抽水。不過這條水帶太長，水量卡在水帶上，要多一台中繼車才會變多。按「執行改動」換接。';
}
/** 換成硬管水會不會變多：水量卡在消防栓才有用，卡在水帶太長就沒用 @param {Incident} inc @param {WaterMapLine} l */
function wmHardHelps(inc, l) {
  const s = wmHydSrc(inc, l.cells[0]),
    c = s && wspOf(inc).chains.find((v) => v.src === s.id),
    p = s && !c && wmpWalk(inc).all.find((v) => wmpSameC(v.at, l.cells[0])),
    cap = c ? wspCap(inc, s, c.n, c.hose) : p ? wspChainCap(p.seg, 1, 0, p.hose) : Infinity;
  return !s || s.q * wspInQ({ ...s, hard: 0 }) * wspShareOf(inc, s) < cap - 1;
}
/** 把硬管拖到消防栓或旁邊的車上 @param {Incident} inc @param {number[]} p @returns {string} 提示 */
function wmHardDrop(inc, p) {
  const W = wmpOf(inc),
    near = (q) => Math.hypot(q[0] - p[0], q[1] - p[1]),
    l = W.lines.filter(wmpInlet).find((v) => near(v.cells[0]) < 1 || near(wmAt(inc, findUnit(v.to.id))) < 0.7);
  if (l) return l.hose === 'hard' ? '這裡已經接硬管了' : wmInletTap(inc, l);
  const u = wmpUnits(inc).find((v) => W.cars[v.id] && WMP_HARD[v.code] && near(wmAt(inc, v)) < 1);
  if (u && wmpHydHook(inc, u, 'hard')) return u.cs + ' 接上硬管了，再從車旁的藍點往火場拉水帶。';
  return '硬管很短，先把有硬管的車停到消防栓旁邊';
}
/** 同一個出水口只接一條線，重拉就換新的 */
const wmSameStart = (a, b) =>
  a.from.t === b.from.t &&
  a.from.id === b.from.id &&
  a.cells[0][0] === b.cells[0][0] &&
  a.cells[0][1] === b.cells[0][1];
/** 放手：碰到車就接車，碰到火場就接攻擊線，其他就垂在那裡 @param {Incident} inc @param {WaterMapLine} l @param {number[]} p */
function wmLand(inc, l, p) {
  const to = wmTarget(inc, l, p);
  if (!to) return;
  if (to.t === 'car') {
    const W = wmpOf(inc);
    if (!W.cars[to.id]) W.cars[to.id] = wmpAt(inc, findUnit(to.id));
  }
  l.to = to;
  if (to.t === 'fire') WMU.note = wmLandNote(inc, l);
}
/** 接到火場之後的提示 @param {Incident} inc @param {WaterMapLine} l */
function wmLandNote(inc, l) {
  const u = wmAtkOf(inc, l),
    { lv, why } = wmAtkState(inc);
  return (
    '這條水帶接到' +
    (u ? '攻擊車 ' + u.cs : '火場') +
    '了。' +
    (lv ? '按「執行改動」才會真的鋪。' : '不過前面還斷著：' + why + '。')
  );
}
/** 在這裡放手會接到什麼 @param {Incident} inc @param {WaterMapLine} l @param {number[]} p @returns {WaterMapLine['to']} */
function wmTarget(inc, l, p) {
  const e = l.cells.at(-1),
    dist = (q) => Math.hypot(q[0] - p[0], q[1] - p[1]),
    u = wmpUnits(inc)
      .filter((v) => !(l.from.t === 'car' && l.from.id === v.id))
      .find(
        (v) => dist(wmAt(inc, v)) < 0.55 && Math.abs(wmpAt(inc, v)[0] - e[0]) + Math.abs(wmpAt(inc, v)[1] - e[1]) < 1.6,
      );
  const fire = Math.abs(e[0] - inc.x) + Math.abs(e[1] - inc.y) <= 1 || (e[0] === inc.ax && e[1] === inc.ay);
  // 沒有被擺到供水線上的車就是攻擊車，停得離火場遠一點也算：接上它就是接到火場
  if (u) return { t: wmAtk(inc).includes(u) ? 'fire' : 'car', id: u.id };
  return fire ? { t: 'fire' } : null;
}
/** 點一下水帶收起來；點到黃框就鋪一組護橋 */
function wmTapLine(inc, D) {
  const W = wmpOf(inc),
    R = $('wmCv').getBoundingClientRect(),
    q = wmCell(D.x0 - R.left, D.y0 - R.top),
    need = wmpNearCross(
      WMU.cross.filter((o) => o.cars.length && o.have < o.need),
      q[0],
      q[1],
      0.35,
    ),
    l = W.lines.find((v) => wmLineDist(v, q) < 0.2);
  if (need) WMU.note = wmpSnapRamp(inc, need.pts[0][0], need.pts[0][1]) || wmRampNote(inc, need.pts[0]);
  else if (l) {
    W.lines = W.lines.filter((o) => o !== l);
    wmpFree(W);
    WMU.note = '這段水帶收起來了，按「執行改動」才會真的拆。';
  }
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
  learn: wmgStart,
  zin: () => wmZoomMid(1.4),
  zout: () => wmZoomMid(1 / 1.4),
  fit: () => wmFit($('wmCv').clientWidth, $('wmCv').clientHeight),
  65: () => (WMU.hose = '65'),
  ldh: () => (WMU.hose = 'ldh'),
  clear: (inc) => {
    const W = wmpOf(inc);
    // 護橋還蓋在現場的水帶上，等執行改動才收
    Object.assign(W, { lines: [], ports: [], cars: {} });
  },
  undo: (inc) => {
    if (inc.wmp.on && inc.wmp.by === 'player') wmpUndo(inc.wmp);
    else wmpUnmirror(inc, true);
    WMU.note = '改動取消了，現場沒有變。';
  },
  auto: (inc) => {
    // 正在送水的線會整條拆掉重接：先說要斷水多久，再按一次才做
    WMU.note = wmAsk(inc, 'auto', '交回自動', wspOf(inc).src[0].kind);
    if (WMU.note) return;
    if (!wspOf(inc).auto) wspClick(inc, 'a');
    if (inc.wmp.by !== 'player') wmpUnmirror(inc, true);
    WMU.note = '恢復自動接水。';
  },
  run: (inc) => {
    WMU.note = wmpRun(inc) || '開始鋪設。';
    WMU.busy = true;
  },
};
$('wmap').addEventListener('click', (e) => {
  const b = evEl(e).closest('[data-wm]'),
    inc = wmInc();
  // 在圖上拖曳、放手時滑出框外，也會算點到外框：要一開始就按在外框才關
  if (e.target === $('wmap')) {
    if (WMU.out) wmClose();
  } else if (inc && wmSideClick(e, inc)) return;
  else if (b && inc) WM_BTN[/** @type {HTMLElement} */ (b).dataset.wm](inc);
});
$('wmap').addEventListener('pointerdown', (e) => {
  WMU.out = e.target === $('wmap');
  const b = /** @type {HTMLElement | null} */ (evEl(e).closest('[data-wmtool]'));
  if (!b || /** @type {HTMLButtonElement} */ (b).disabled) return;
  e.preventDefault();
  wmDrag({ tool: b.dataset.wmtool }, e);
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
