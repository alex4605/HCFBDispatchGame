// 水源部署圖的模型：水帶、車、護橋與抽水幫浦放在戰略地圖的哪一格，放好之後對供水與後到的車有什麼影響。
// 一格約 35 公尺。畫面在 js/ui/water-map.js；水源組長自動接水時也產生同一份資料
'use strict';
/** 每台車帶的 65 mm 水帶條數（每條 20 公尺，一條供水線要雙線）、水帶護橋組數（一組護住一個車道） */
const WMP_HOSE = { 11: 26, 16: 14, 57: 20, 61: 30 },
  WMP_RAMP = { 11: 1, 16: 1, 61: 2 };
/** 升級大口徑供水帶的水庫車帶幾條（單線） */
const WMP_LDH = 16;
/** 帶硬管、能從岸邊直接吸水的車；抽水幫浦可以搬到離車幾格內的岸邊 */
const WMP_HARD = { 11: 1, 61: 1 },
  WMP_CARRY = 3;
/** 抽水幫浦的水量（比硬管直接吸少） */
const WMP_PORT_Q = 270;
/** 被擋下來要多久（模擬秒）：護橋鋪滿、只鋪一部分、要拆水帶、要等車挪開 */
const WMP_WAIT = { full: 1.5, part: 5, hose: 8, car: 12 };
/** 拆水帶或挪中繼車讓路時斷水幾秒 */
const WMP_OPEN = 4;
/** 被中繼車擋在外面時，離火場幾格內就帶器材徒步進去 */
const WMP_FOOT = 10;
/** 車在濃煙裡撐多久就得退 */
const WMP_SMOKE_T = 12;

/** 幾公尺內的候選水源一定切進圖裡；更遠的要改接了才看得到 */
const WMP_VIEW = 600;

/** 這一格幾線道；不能走車為 0 @param {number} k */
const wmpLanes = (k) => ({ 1: 1, 2: 2, 3: 4, 5: 1, 6: 2 })[RD[k]] || 0;
/** 水帶過得去嗎：1 道路、2 農地空地或房子之間的防火巷、0 過不去。同一個地方永遠一樣 @param {number} x @param {number} y */
function wmpOpen(x, y) {
  if (x < 0 || y < 0 || x >= N || y >= N) return 0;
  const k = K(x, y);
  if (wmpLanes(k)) return 1;
  if (HG[k] || held(x, y)) return 0;
  if (TR[k] === 5) return 2;
  return TR[k] === 0 && (wmpPark(x, y, k) || wmpAlley(k)) ? 2 : 0;
}
const wmpPark = (x, y, k) => inCity(x, y) && !isSub(x, y) && hsh(k, 61) < 0.035;
const wmpAlley = (k) => hsh(k, 77) < 0.12;
/** 這一格的水面名稱；不是水面為空字串 */
function wmpWater(x, y) {
  if (x < 0 || y < 0 || x >= N || y >= N) return '';
  const k = K(x, y),
    lm = lmkAt(x, y);
  return TR[k] === 6 ? '魚塭' : TR[k] === 1 ? waterName(x, y) : lm && lm.m.k === 'lake' ? lm.m.n : '';
}
/** 從消防栓沿道路到火場的格子 @param {Incident} inc @param {number[]} at */
function wmpRoute(inc, at) {
  const f = getF(inc, 0),
    o = [[at[0], at[1]]];
  let k = K(at[0], at[1]);
  if (f.D[k] === INF) return [];
  while (f.P[k] >= 0) {
    k = f.P[k];
    const c = cellOf(k);
    o.push([(c / N) | 0, c % N]);
  }
  return o;
}
/** 圖上的消防栓：離火場最近的幾支 @param {Incident} inc */
function wmpHyds(inc) {
  const f = getF(inc, 0);
  return S.hyd
    .map((h) => ({ h, d: f.D[K(h[0], h[1])] }))
    .filter((o) => o.d < 60)
    .sort((a, b) => a.d - b.d)
    .slice(0, 4)
    .map((o) => o.h);
}
/** 切圖範圍：火場、最近的水源與中間的路都在裡面 @param {Incident} inc @returns {[number, number, number, number]} */
function wmpBox(inc) {
  const pts = [
    [inc.x, inc.y],
    [inc.ax, inc.ay],
  ];
  const hs = wmpHyds(inc);
  if (hs[0]) pts.push(...wmpRoute(inc, hs[0]));
  if (hs[1]) pts.push(hs[1]);
  for (const c of wspOf(inc).chains.slice(1)) {
    const s = wspOf(inc).src[c.src];
    if (s && s.at) pts.push(...(/^hyd/.test(s.kind) ? wmpRoute(inc, s.at) : [s.at]));
  }
  for (const s of wspAlts(inc)) if (s.at && s.m <= WMP_VIEW) pts.push(s.at);
  const at = wspSrc(inc).at,
    wt = nearWater(inc.x, inc.y, 12);
  if (at) pts.push(...(wspIsHyd(inc) ? wmpRoute(inc, at) : [at]));
  if (wt) pts.push([wt.x, wt.y]);
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]),
    lim = (v) => Math.max(0, Math.min(N - 1, v));
  return [lim(Math.min(...xs) - 3), lim(Math.min(...ys) - 3), lim(Math.max(...xs) + 3), lim(Math.max(...ys) + 3)];
}
/** 本案的水源部署圖資料 @param {Incident} inc @returns {WaterMap} */
function wmpOf(inc) {
  return inc.wmp || (inc.wmp = { on: 0, by: '', cars: {}, lines: [], ramps: [], ports: [], n: 0, t0: 0, T: 0 });
}
/** 現場能用來接水的車 @param {Incident} inc */
const wmpUnits = (inc) => onScene(inc).filter((u) => u.st === 'work' && WMP_HOSE[u.code]);
/** 車現在在圖上的哪裡：擺過的照擺的，其他照實際停車位置 @param {Incident} inc @param {Unit} u @returns {number[]} */
function wmpAt(inc, u) {
  const c = inc.wmp && inc.wmp.cars[u.id];
  return c ? [c[0], c[1]] : [u.x + (u.ox || 0), u.y + (u.oy || 0)];
}
/** 車上有沒有抽水幫浦 @param {Unit} u */
function wmpHasPort(u) {
  const b = (u.cfg && u.cfg.body) || {};
  return u.code === '61' || (!!b.subpump && b.subpump !== 'none');
}
const wmpCellOf = (p) => [Math.round(p[0]), Math.round(p[1])];
/** 一條線多長（公尺）、要幾條水帶 @param {WaterMapLine} l */
const wmpLen = (l) => Math.max(10, (l.cells.length - 1) * WS_CELL_M);
const wmpUse = (l) => (l.hose === 'hard' ? 1 : wspHoses(wmpLen(l)) * wspHN(l.hose));

/** 手上還有什麼：[現有, 已用] @param {Incident} inc */
function wmpStock(inc) {
  const W = wmpOf(inc),
    us = wmpUnits(inc),
    sum = (f) => us.reduce((a, u) => a + (f(u) || 0), 0),
    used = (h) => W.lines.filter((l) => l.hose === h).reduce((a, l) => a + wmpUse(l), 0);
  return {
    65: [sum((u) => WMP_HOSE[u.code]), used('65')],
    ldh: [sum((u) => (u.vstats && u.vstats.ldh ? WMP_LDH : 0)), used('ldh')],
    hard: [sum((u) => WMP_HARD[u.code]), used('hard')],
    ramp: [sum((u) => WMP_RAMP[u.code]), W.ramps.reduce((a, r) => a + r[2], 0)],
    port: [us.filter(wmpHasPort).length, W.ports.length],
  };
}
/** 還能拉幾公尺；硬管只搆得到隔壁一格 @param {Incident} inc @param {WaterMapLine['hose']} hose */
function wmpReach(inc, hose) {
  const [a, b] = wmpStock(inc)[hose];
  if (hose === 'hard') return a > b ? WS_CELL_M : 0;
  return Math.max(0, Math.floor((a - b) / wspHN(hose))) * WS_HOSE_M;
}

/** 把車放到這一格；不行時回傳原因 @param {Incident} inc @param {Unit} u @param {number} x @param {number} y */
function wmpPutCar(inc, u, x, y) {
  const [cx, cy] = wmpCellOf([x, y]),
    k = K(cx, cy),
    m = modeOf(u.code);
  if (!wmpLanes(k)) return '這裡不是路';
  if (!canEnter(kcls(k, m), m)) return u.cs + ' 太大，這條路進不去';
  const W = wmpOf(inc),
    n = Object.keys(W.cars).filter((id) => +id !== u.id && wmpCellOf(W.cars[id]).join() === cx + ',' + cy).length;
  if (n >= Math.max(1, wmpLanes(k))) return '這裡已經停滿了';
  // 靠路邊停：道路走向的垂直方向偏一點
  const ew = wmpLanes(K(cx - 1, cy)) || wmpLanes(K(cx + 1, cy)),
    off = wmpLanes(k) > 1 ? 0.17 : 0;
  const side = (v, c) => c + (v >= c ? off : -off);
  W.cars[u.id] = ew
    ? [cx + Math.max(-0.3, Math.min(0.3, x - cx)), side(y, cy)]
    : [side(x, cx), cy + Math.max(-0.3, Math.min(0.3, y - cy))];
  if (!wmpSlide(W, u.id, cx, cy)) wmpFollow(W, u.id);
  return '';
}
/** 中繼車沿著自己前後的水帶移動：水帶照原路重新分段，不必重拉 @param {WaterMap} W @param {number} id @param {number} cx @param {number} cy @returns {boolean} */
function wmpSlide(W, id, cx, cy) {
  const a = W.lines.filter((l) => l.to && l.to.t === 'car' && l.to.id === id),
    b = W.lines.filter((l) => l.from.t === 'car' && l.from.id === id);
  if (a.length !== 1 || b.length !== 1 || a[0].hose !== b[0].hose || a[0].hose === 'hard') return false;
  const [p, q] = [a[0], b[0]],
    cells = p.cells.concat(q.cells.slice(1)),
    off = p.off.concat(q.off.slice(1)),
    i = cells.findIndex((c) => c[0] === cx && c[1] === cy);
  if (i < (p.from.t === 'hyd' ? 0 : 1) || i > cells.length - 2) return false;
  Object.assign(p, { cells: cells.slice(0, i + 1), off: off.slice(0, i + 1) });
  Object.assign(q, { cells: cells.slice(i), off: off.slice(i) });
  return true;
}
/** 車移走後，接在它身上的水帶就脫開 @param {WaterMap} W @param {number} id */
function wmpFollow(W, id) {
  const c = wmpCellOf(W.cars[id]),
    at = (p) => p[0] === c[0] && p[1] === c[1];
  W.lines = W.lines.filter((l) => !(l.from.t === 'car' && l.from.id === id && !at(l.cells[0])));
  for (const l of W.lines) if (l.to && l.to.t === 'car' && l.to.id === id && !at(l.cells.at(-1))) l.to = null;
  // 直接接在消防栓旁的短水帶跟著收走，不要留一小截佔用水帶
  W.lines = W.lines.filter((l) => l.to || l.from.t !== 'hyd' || l.cells.length > 1);
}
/** 水帶收掉之後，沒有移動過、身上也沒有水帶的車不算擺在圖上：它還是火場的攻擊車 @param {WaterMap} W */
function wmpFree(W) {
  for (const k of Object.keys(W.cars)) {
    const u = findUnit(+k),
      on = W.lines.some((l) => [l.from, l.to].some((e) => e && e.t === 'car' && e.id === +k));
    // 開去接過水的車，看的是原本的車位
    if (u && !on && wmpCellOf(W.cars[k]).join() === wmpCellOf(u.wx0 || [u.x, u.y]).join()) delete W.cars[k];
  }
}
/** 車停在消防栓旁就直接接上，不必再拉一條看不到的短水帶。有接上回傳 true @param {Incident} inc @param {Unit} u @param {WaterMapLine['hose']} want */
function wmpHydHook(inc, u, want) {
  const W = wmpOf(inc),
    hose = want === 'hard' && !WMP_HARD[u.code] ? '65' : want,
    c = /** @type {[number, number]} */ (wmpCellOf(W.cars[u.id])),
    at = (p) => p[0] === c[0] && p[1] === c[1];
  if (!S.hyd.some(at) || !wmpReach(inc, hose)) return false;
  // 已經知道不能用的栓不接
  if (wspOf(inc).src.some((v) => v.at && at(v.at) && v.chk && wspNoUse(v))) return false;
  if (W.lines.some((l) => (l.from.t === 'hyd' && at(l.cells[0])) || (l.to && l.to.t === 'car' && l.to.id === u.id)))
    return false;
  W.lines.push({ from: { t: 'hyd' }, to: { t: 'car', id: u.id }, cells: [c], off: [[0.32, 0.32]], hose });
  return true;
}
/**
 * 車放到水帶上：把這條水帶從這裡切成兩段，車接在中間加壓（放在消防栓那一頭就是佔水車）
 * @param {Incident} inc @param {Unit} u @param {WaterMapLine} l
 * @returns {string | null} 空字串是接上了；接不上的原因；null 是這裡不能接（不用說明）
 */
function wmpSplice(inc, u, l) {
  const W = wmpOf(inc),
    c = wmpCellOf(W.cars[u.id]),
    i = l.cells.findIndex((p) => p[0] === c[0] && p[1] === c[1]),
    mine = (/** @type {WaterMapLine} */ v) =>
      (v.from.t === 'car' && v.from.id === u.id) || (v.to && v.to.t === 'car' && v.to.id === u.id);
  if (!l.to || l.hose === 'hard' || i < (l.from.t === 'hyd' ? 0 : 1) || i > l.cells.length - 2) return null;
  if (W.lines.some(mine)) return null;
  // 至少留一台車在火場接水帶
  if (!wmpUnits(inc).some((v) => v.code !== '61' && v !== u && !W.cars[v.id]))
    return '火場要留一台車接水帶，' + u.cs + ' 不能再當中繼。';
  const to = l.to.t === 'fire' && l.to.id === u.id ? { t: /** @type {const} */ ('fire') } : l.to;
  W.lines.splice(
    W.lines.indexOf(l),
    1,
    { ...l, to: { t: 'car', id: u.id }, cells: l.cells.slice(0, i + 1), off: l.off.slice(0, i + 1) },
    { ...l, from: { t: 'car', id: u.id }, to, cells: l.cells.slice(i), off: l.off.slice(i) },
  );
  return '';
}
/** 把抽水幫浦放到岸邊；要有帶幫浦的車停在附近 @param {Incident} inc @param {number} x @param {number} y */
function wmpPutPort(inc, x, y) {
  const W = wmpOf(inc),
    [cx, cy] = wmpCellOf([x, y]),
    st = wmpStock(inc).port;
  if (st[1] >= st[0]) return '抽水幫浦用完了';
  if (!wmpOpen(cx, cy)) return '這裡放不下';
  if (!wmpShore(cx, cy)) return '旁邊沒有水';
  const u = wmpUnits(inc).find((v) => {
    const p = wmpAt(inc, v);
    return (
      wmpHasPort(v) && !W.ports.some((o) => o[2] === v.id) && Math.abs(p[0] - cx) + Math.abs(p[1] - cy) <= WMP_CARRY
    );
  });
  if (!u) return '帶抽水幫浦的車要先停到附近';
  W.ports.push([cx, cy, u.id]);
  return '';
}
/** 這一格旁邊的水面 @returns {string} */
function wmpShore(x, y) {
  for (const [a, b] of DIR) {
    const n = wmpWater(x + a, y + b);
    if (n) return n;
  }
  return '';
}
/** 鋪一組護橋在水帶橫越的路上 @param {Incident} inc @param {number} x @param {number} y */
function wmpPutRamp(inc, x, y) {
  const W = wmpOf(inc),
    [cx, cy] = wmpCellOf([x, y]),
    st = wmpStock(inc).ramp,
    r = W.ramps.find((o) => o[0] === cx && o[1] === cy);
  if (st[1] >= st[0]) return '護橋用完了';
  if (!wmpLanes(K(cx, cy))) return '這裡不是路';
  if (!wmpLinesNow(inc).some((l) => l.cells.some((c) => c[0] === cx && c[1] === cy))) return '這裡沒有水帶';
  if (r && r[2] >= wmpLanes(K(cx, cy))) return '這條路已經鋪滿了';
  if (r) r[2]++;
  else W.ramps.push([cx, cy, 1]);
  return '';
}

/** 水帶貼路邊的實際走線（格座標） @param {WaterMapLine} l @returns {number[][]} */
const wmpPts = (l) => l.cells.map((c, i) => [c[0] + l.off[i][0], c[1] + l.off[i][1]]);
/** 兩線段相交 */
function wmpCross(a, b, c, d) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  // 水帶轉彎處的折點剛好落在車子要走的那條線上也算擋路（<= 0），否則車會從轉角「穿過」水帶
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) <= 0;
}

/** 水源組長或現場指揮自動接遠水時，車停在哪、水帶怎麼走。只求接通，不替後面的車留路 @param {Incident} inc */
function wmpAuto(inc) {
  const w = wspOf(inc),
    ch = w.chains[0],
    s = wspSrc(inc);
  if (ch.ids || !ch.relayN || !s.at || !wspIsHyd(inc)) return;
  const path = wmpRoute(inc, s.at),
    us = wspRoles(
      inc,
      wmpUnits(inc).filter((u) => u.code !== '61'),
    ).sup,
    L = path.length - 1;
  if (L < 2 || us.length < 2) return;
  const W = wmpOf(inc);
  Object.assign(W, { on: 1, by: 'auto', ramps: [], ports: [], n: W.n + 1, t0: S.t, T: HOOKT, mir: null, own: null });
  Object.assign(W, wmpLay(path, us, ch.hose, 0));
  wmpLive(W);
}
/** 幾台車平均分一段路：各停在第幾格 @param {number} L 總共幾格 @param {number} n */
const wmpSplit = (L, n) => Array.from({ length: n }, (_, i) => Math.max(0, Math.min(L - 1, Math.round((i * L) / n))));
/**
 * 沿路排一條供水線：車平均分段，水帶靠同一側
 * @param {number[][]} path 水源到火場 @param {Unit[]} us @param {string} hose @param {number} i 第幾條（錯開路邊，不要疊在一起）
 * @returns {{ cars: Record<string, number[]>, lines: WaterMapLine[] }}
 */
function wmpLay(path, us, hose, i) {
  const L = path.length - 1,
    raw = wmpAutoOff(path),
    cb = mapHydCurb(path[0][0], path[0][1]),
    // 水帶走消防栓那一側的路邊，不必一出栓就橫越馬路；第二條以後往內錯開
    dot = cb ? raw[0][0] * cb.nx + raw[0][1] * cb.ny : 0,
    side = [1, 0.72, 0.5, 0.3][i % 4] * (dot ? Math.sign(dot) : i % 2 ? -1 : 1),
    off = raw.map((o) => o.map((v) => v * side)),
    idx = wmpSplit(L, us.length),
    /** @type {Record<string, number[]>} */
    cars = {},
    /** @type {WaterMapLine[]} */
    lines = [
      { from: { t: 'hyd' }, to: { t: 'car', id: us[0].id }, cells: [path[0]], off: [off[0]], hose: '65' },
      ...us.map((u, n) => {
        const last = n + 1 >= us.length,
          to = last ? L : idx[n + 1];
        return /** @type {WaterMapLine} */ ({
          from: { t: 'car', id: u.id },
          to: last ? { t: 'fire' } : { t: 'car', id: us[n + 1].id },
          cells: path.slice(idx[n], to + 1),
          off: off.slice(idx[n], to + 1),
          hose: hose === 'ldh' ? 'ldh' : '65',
        });
      }),
    ];
  us.forEach((u, n) => {
    const p = path[idx[n]],
      o = off[idx[n]];
    // 佔水車停在栓的那一側，中繼車停在水帶對面
    const f = n ? -0.55 : 0.4;
    cars[u.id] = [p[0] + o[0] * f, p[1] + o[1] * f];
  });
  return { cars, lines };
}
/** 記下現場真正的樣子：之後在圖上改東西，要按執行才算數（護橋鋪了就有用） @param {WaterMap} W */
function wmpLive(W) {
  W.live = JSON.parse(JSON.stringify({ cars: W.cars, lines: W.lines, port: W.ports.length, ports: W.ports }));
}
/** 只取消圖上的改動：回到現場現在的樣子，水不會斷。現場水帶上的護橋留著 @param {WaterMap} W */
function wmpUndo(W) {
  const { cars, lines, ports } = JSON.parse(JSON.stringify(W.live));
  Object.assign(W, { cars, lines, ports: ports || W.ports });
  wmpRampKeep(W, lines);
}
/** 圖上改過、還沒執行：自動接的線跟上次照抄的比，指揮官的配置跟現場的比 @param {WaterMap} W */
function wmpEdited(W) {
  const now = JSON.stringify([W.cars, W.lines]);
  if (W.mir) return now !== W.mir;
  return W.on && W.live ? JSON.stringify([W.live.cars, W.live.lines]) !== now : now !== '[{},[]]';
}
/** 沿路靠同一側走 @param {number[][]} path */
function wmpAutoOff(path) {
  return path.map((p, i) => {
    const a = path[Math.max(0, i - 1)],
      b = path[Math.min(path.length - 1, i + 1)],
      dx = Math.sign(b[0] - a[0]),
      dy = Math.sign(b[1] - a[1]);
    return [-dy * 0.32, dx * 0.32];
  });
}
/** 收掉圖上的配置（改接、交回自動、收隊） @param {Incident} inc */
function wmpOff(inc) {
  const w = wspOf(inc),
    ch = w.chains[0];
  delete ch.ids;
  delete ch.seg;
  delete ch.port;
  w.chains = w.chains.filter((c) => !c.ids);
  for (const s of w.src) s.hard = 0;
  if (inc.wmp)
    Object.assign(inc.wmp, {
      on: 0,
      by: '',
      live: null,
      cars: {},
      lines: [],
      ramps: [],
      ports: [],
      mir: null,
      own: null,
    });
}
/** 接水要多久（模擬秒） @param {Incident} inc @param {string} kind */
const wmpHookT = (inc, kind) =>
  inc.wmp && inc.wmp.on && inc.wmp.by === 'player' ? inc.wmp.T : kind === 'draft' ? HOOKT * 2.5 : HOOKT;

/** 下風處的濃煙：靠近火場的這幾格不能停車 @param {Incident} inc @returns {number[][]} */
function wmpSmoke(inc) {
  const B = inc.tac,
    wd = B && (B.wind || B.owind);
  if (!wd || !B.cells || tacNoFire(B) || B.cells.filter((x) => x.h > 0.4).length < 2) return [];
  const [dx, dy] = wd.d.map(Math.sign),
    o = [];
  for (let i = 1; i <= 3; i++)
    for (let j = i > 1 ? -1 : 0; j <= (i > 1 ? 1 : 0); j++)
      o.push([inc.x + dx * i + (dx ? 0 : j), inc.y + dy * i + (dx ? j : 0)]);
  return o;
}
/** 每步：讓路斷水倒數、濃煙裡的中繼車撐不住 @param {Incident} inc @param {number} dt */
function wmpStep(inc, dt) {
  const w = wspOf(inc),
    W = inc.wmp;
  if (w.open && w.open > 0) w.open = Math.max(0, w.open - dt);
  for (const c of w.chains) if (c.open && c.open > 0) c.open = Math.max(0, c.open - dt);
  if (W) wmpGone(inc, W);
  wmpDrive(inc, dt);
  if (!W || !W.on || W.by !== 'player' || W.wait) return;
  // 排在供水線上的車離開現場（借調、撤離）：那條線就斷了
  const gone = w.chains
    .flatMap((c) => c.ids || [])
    .find((id) => {
      const u = findUnit(id);
      return !u || u.inc !== inc.id;
    });
  if (gone !== undefined) {
    const u = findUnit(gone);
    wmpLose(inc, gone, u ? u.cs : '供水車', '離開現場，');
    return;
  }
  const sm = wmpSmoke(inc),
    at = W.live ? W.live.cars : {},
    hot = sm.length
      ? w.chains
          .flatMap((c) => c.ids || [])
          .find((id) => {
            const p = at[id] && wmpCellOf(at[id]);
            return p && sm.some((c) => c[0] === p[0] && c[1] === p[1]);
          })
      : 0;
  W.smk = hot ? (W.smk || 0) + dt : 0;
  if (!hot || W.smk < WMP_SMOKE_T) return;
  const u = findUnit(hot);
  wmpLose(inc, hot, u ? u.cs : '水源組', '煙太大，車待不住，先退出來！');
  tacPaceCue(inc, 'wmpSmoke');
}
/** 指揮官排的供水線少了一台車：收掉那條線；沒有別條可用就交回自動重新接水 @param {Incident} inc @param {number} id @param {string} cs @param {string} say */
function wmpLose(inc, id, cs, say) {
  const rest = wmpDrop(inc, id);
  radio(inc, cs, say + (rest ? '這條供水線斷了，其他水源繼續送水。' : '供水斷了，水源組重新接水。'));
  if (rest) return;
  const w = wspOf(inc);
  wspAutoBack(inc, w);
  w.auto = true;
}
/** 擺在圖上、不在供水線上的車離開現場：連同它的水帶一起收掉（自動照抄的圖會自己重畫） @param {Incident} inc @param {WaterMap} W */
function wmpGone(inc, W) {
  const use = wspOf(inc).chains.flatMap((c) => c.ids || []);
  for (const k of Object.keys({ ...W.cars, ...(W.live ? W.live.cars : {}) })) {
    const u = findUnit(+k);
    if ((u && u.inc === inc.id) || use.includes(+k)) continue;
    if ((W.on && W.by === 'player') || wmpEdited(W)) wmpStrip(W, +k);
  }
}
/** 這台車在不在供水線上：第幾條鏈，不在是 -1 @param {Incident} inc @param {Unit} u */
function wmpChainAt(inc, u) {
  if (!incWet(inc) || u.st !== 'work' || !WMP_HOSE[u.code]) return -1;
  return wspRoles(
    inc,
    wmpUnits(inc).filter((v) => v.code !== '61'),
  ).sups.findIndex((l) => l.includes(u));
}
/** 自動接的供水線上的車被借走：接替的車要重新接水 @param {Incident} inc @param {number} i 第幾條鏈 @param {number} [quiet] 不用回報 */
function wmpTaken(inc, i, quiet) {
  const c = wspOf(inc).chains[i];
  if (i < 0 || c.ids) return;
  const was = i ? c.on : inc.hooked;
  if (i) Object.assign(c, { on: 0, hk: HOOKT });
  else if (inc.hooked) Object.assign(inc, { hooked: 0, hook: 0 });
  if (was && !quiet) radio(inc, '水源組', '供水車離開，這條供水線斷了，換其他車重新接水。');
}

/**
 * 這台車從 a 格開到 b 格，會不會被這一案的水帶或中繼車擋住
 * @param {Incident} inc @param {number} uid @param {number[]} a @param {number[]} b
 * @returns {{ t: 'full'|'part'|'hose'|'car', k: string, s: number[], r?: number[] } | null} s：受影響的是哪幾個水源；r：壓過哪一處護橋
 */
function wmpHit(inc, uid, a, b) {
  const L = wmpLiveOf(inc),
    W = inc.wmp; // 自動接的水帶第一次查的時候才建圖，所以要在後面讀
  if (!L || !W) return null;
  const lanes = wmpLanes(K(b[0], b[1])),
    at = Object.entries(L.cars)
      .filter(([id, p]) => +id !== uid && Math.round(p[0]) === b[0] && Math.round(p[1]) === b[1])
      .map(([id]) => +id);
  if (at.length && at.length >= lanes) {
    const s = wspOf(inc).chains.filter((c) => (c.ids || []).some((id) => at.includes(id)));
    return { t: 'car', k: 'c' + b, s: s.map((c) => c.src) };
  }
  for (const l of L.lines) {
    const p = wmpPts(l);
    for (let i = 1; i < p.length; i++) {
      if (!wmpCross(p[i - 1], p[i], a, b)) continue;
      const r = W.ramps.find((o) => (o[0] === b[0] && o[1] === b[1]) || (o[0] === a[0] && o[1] === a[1]));
      // 一組護橋護一個車道：夠不夠看的是鋪護橋那一格的車道數
      const rl = r ? wmpLanes(K(r[0], r[1])) : lanes;
      return {
        t: !r || l.hose !== '65' ? 'hose' : r[2] >= rl ? 'full' : 'part',
        k: 'h' + b,
        s: wmpOwner(L.own ? L : W, l),
        r,
      };
    }
  }
  return null;
}
/** 這台車到火場的路上有沒有被中繼車堵死 @param {Incident} inc @param {Unit} u */
function wmpShut(inc, u) {
  const p = pathTo(u, inc) || [];
  return p.some((c) => {
    const h = wmpHit(inc, u.id, c, c);
    return !!h && h.t === 'car';
  });
}
/** 車要開進下一格之前：被擋就停下來。回傳 true 表示這一步不能走 @param {Unit} u @param {any[]} t @param {number} dt */
function wmpGate(u, t, dt) {
  const g = u.wmpG;
  if (g) {
    g.w -= dt;
    if (g.w > 0) return true;
    u.wmpG = null;
    return wmpPass(u, g);
  }
  if (t[2]) return false;
  const a = [Math.round(u.x), Math.round(u.y)],
    b = [t[0], t[1]];
  if (a[0] === b[0] && a[1] === b[1]) return false;
  for (const inc of S.inc) {
    const L = inc.hooked ? wmpLiveOf(inc) : null;
    if (!L || L.cars[u.id] || (L.ids && L.ids.includes(u.id))) continue;
    const h = wmpHit(inc, u.id, a, b);
    if (!h || !inc.wmp) continue;
    const key = inc.id + ':' + inc.wmp.n + h.k;
    if ((u.wmpK || []).includes(key)) continue;
    u.wmpK = [...(u.wmpK || []).slice(-6), key];
    u.wmpG = { w: WMP_WAIT[h.t], t: h.t, inc: inc.id, s: h.s, r: h.r && [h.r[0], h.r[1]] };
    // 同一件案子一分鐘內只報一次，不必每台車都說
    if (h.t === 'hose' && !((inc.wmp.hoseSay || 0) > S.t)) {
      inc.wmp.hoseSay = S.t + 60;
      radio(inc, u.cs, '水帶橫在路上過不去，沒有護橋，要拆開水帶讓我過，供水會中斷幾秒。');
    }
    // 後面接連到的車都會卡在同一處，一分鐘內只報一次
    if (h.t === 'car' && !((inc.wmp.carSay || 0) > S.t)) {
      inc.wmp.carSay = S.t + 60;
      radio(inc, u.cs, '路被中繼車擋住，進不去，後面的車先停在外面走路進來。');
    }
    return true;
  }
  return false;
}
/** 等完了：徒步進去，或讓開之後通過（讓路時斷一下水） @param {Unit} u @param {{ t: string, inc: number, s?: number[], r?: number[] }} g */
function wmpPass(u, g) {
  const inc = findInc(g.inc);
  if (!inc) return false;
  if (g.t === 'full' || g.t === 'part') {
    wmpRampPass(inc, u, g.r);
    return false;
  }
  if (g.t === 'car' && u.st === 'go' && u.inc === inc.id && Math.abs(u.x - inc.x) + Math.abs(u.y - inc.y) <= WMP_FOOT) {
    unpark(u);
    u.path = [];
    u.foot = 1;
    u.parked = 1;
    radio(inc, u.cs, '車停在外面，人員帶器材走進去。');
    arrive(u);
    return true;
  }
  wmpCut(inc, g.s || []);
  return false;
}

/** 髒水通過的車：返隊後要放水沖洗，車況多掉一點 @param {Incident} inc @param {WaterChain} ch */
function wmpDirty(inc, ch) {
  const port = !!ch.port;
  for (const id of [ch.hook, ...ch.relay, ch.atk[0], ...(ch.ids || [])]) {
    const u = id != null ? findUnit(id) : null;
    if (u && u.code !== '艇') u.dirty = port ? 1 : 2;
  }
}
/** 沖洗水箱與幫浦要多久（模擬秒）、幫浦直接吸泥水與只有水箱裝到髒水的車況損失 */
const WMP_FLUSH = 45,
  WMP_DIRT = [0, 0.4, 1.5];
/** 返隊：放掉髒水、沖洗；這段時間不能出勤 @param {Unit} u */
function wmpFlush(u) {
  const d = u.dirty;
  if (!d) return false;
  u.dirty = 0;
  if (!fleetCounted(u)) return false;
  u.cond = Math.max(0, Math.round((fleetCond(u) - WMP_DIRT[d]) * 10) / 10);
  u.st = 'oos';
  u.oosT = WMP_FLUSH;
  u.oosReason = '放水沖洗水箱與幫浦';
  return true;
}
