// 水源部署圖的操作：放開手指後的落點、硬管與護橋的提示、縮放與按鈕
'use strict';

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
    if (f.t === 'car' && f.id !== undefined && !W.cars[f.id]) {
      const fu = findUnit(f.id);
      if (!fu) return; // 拖曳途中車子已經離開轄區
      W.cars[f.id] = wmpAt(inc, fu);
    }
    if (f.t === 'car')
      for (const l of W.lines) if (l.to && l.to.t === 'fire' && l.to.id === f.id) l.to = { t: 'car', id: f.id };
    wmLand(inc, D.line, p);
  } else if (D.car) {
    const u = findUnit(D.car);
    if (!u) return; // 拖曳途中車子已經離開轄區
    const on = W.lines.filter((v) => wmLineDist(v, p) < 0.3);
    WMU.note = wmpPutCar(inc, u, p[0], p[1]);
    if (!WMU.note) {
      const why = on.filter((v) => W.lines.includes(v)).map((v) => wmpSplice(inc, u, v));
      if (why.includes(''))
        WMU.note = u.cs + ' 接進這條水帶當' + (wmRole(W, u) || ['供水車'])[0] + '了，按「執行改動」才會真的接。';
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
    const u = findUnit(D.car);
    if (!u) return '這台車已經離開了';
    const r = wmRole(wmpOf(inc), u) || (wmAtk(inc)[0] === u ? ['攻擊車'] : ['待命']);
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
    l = W.lines.filter(wmpInlet).find((v) => {
      const u = findUnit(v.to.id);
      return near(v.cells[0]) < 1 || (!!u && near(wmAt(inc, u)) < 0.7);
    });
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
    const u = findUnit(to.id);
    if (u && !W.cars[u.id]) W.cars[u.id] = wmpAt(inc, u);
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
  const e = l.cells[l.cells.length - 1],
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
  else if (b && inc) WM_BTN[/** @type {HTMLElement} */ (b).dataset.wm || ''](inc);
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
  const inc = b && findInc(+(b.dataset.wmap || 0));
  if (inc) wmOpen(inc);
});
/** 打開水源部署圖的按鈕 @param {Incident} inc */
const wmBtnHTML = (inc) =>
  inc.train
    ? ''
    : '<button data-wmap="' + inc.id + '" title="在這一帶的地圖上自己拉水帶、停中繼車">打開水源部署圖…</button>';
