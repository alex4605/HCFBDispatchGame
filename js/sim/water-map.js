// 遠水圖的模型：水帶、車、護橋與抽水幫浦放在戰略地圖的哪一格，放好之後對供水與後到的車有什麼影響。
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
  const at = wspSrc(inc).at,
    wt = nearWater(inc.x, inc.y, 12);
  if (at) pts.push(...(wspIsHyd(inc) ? wmpRoute(inc, at) : [at]));
  if (wt) pts.push([wt.x, wt.y]);
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1]),
    lim = (v) => Math.max(0, Math.min(N - 1, v));
  return [lim(Math.min(...xs) - 3), lim(Math.min(...ys) - 3), lim(Math.max(...xs) + 3), lim(Math.max(...ys) + 3)];
}
/** 本案的遠水圖資料 @param {Incident} inc @returns {WaterMap} */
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
const wmpUse = (l) => wspHoses(wmpLen(l)) * wspHN(l.hose);

/** 手上還有什麼：[現有, 已用] @param {Incident} inc */
function wmpStock(inc) {
  const W = wmpOf(inc),
    us = wmpUnits(inc),
    sum = (f) => us.reduce((a, u) => a + (f(u) || 0), 0),
    used = (h) => W.lines.filter((l) => l.hose === h).reduce((a, l) => a + wmpUse(l), 0);
  return {
    65: [sum((u) => WMP_HOSE[u.code]), used('65')],
    ldh: [sum((u) => (u.vstats && u.vstats.ldh ? WMP_LDH : 0)), used('ldh')],
    ramp: [sum((u) => WMP_RAMP[u.code]), W.ramps.reduce((a, r) => a + r[2], 0)],
    port: [us.filter(wmpHasPort).length, W.ports.length],
  };
}
/** 還能拉幾公尺 @param {Incident} inc @param {'65'|'ldh'} hose */
function wmpReach(inc, hose) {
  const [a, b] = wmpStock(inc)[hose];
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
  wmpFollow(W, u.id);
  return '';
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
/** 車停在消防栓旁就直接接上，不必再拉一條看不到的短水帶。有接上回傳 true @param {Incident} inc @param {Unit} u @param {'65'|'ldh'} hose */
function wmpHydHook(inc, u, hose) {
  const W = wmpOf(inc),
    c = /** @type {[number, number]} */ (wmpCellOf(W.cars[u.id])),
    at = (p) => p[0] === c[0] && p[1] === c[1];
  if (!S.hyd.some(at) || !wmpReach(inc, hose)) return false;
  if (W.lines.some((l) => (l.from.t === 'hyd' && at(l.cells[0])) || (l.to && l.to.t === 'car' && l.to.id === u.id)))
    return false;
  W.lines.push({ from: { t: 'hyd' }, to: { t: 'car', id: u.id }, cells: [c], off: [[0.32, 0.32]], hose });
  return true;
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
  if (!W.lines.some((l) => l.cells.some((c) => c[0] === cx && c[1] === cy))) return '這裡沒有水帶';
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

/** 從水源一路接到火場的供水鏈；接不到回傳 null @param {Incident} inc */
const wmpChain = (inc) => wmpWalk(inc).c;
/**
 * 從每個水源往火場走：接得通回傳供水鏈 c；接不通時 gap 說明斷在哪裡
 * @param {Incident} inc
 * @returns {{ c: { ids: number[], seg: number, hose: '65'|'ldh', kind: string, at: [number, number], nm: string, q: number, port: boolean } | null, gap: string }}
 */
function wmpWalk(inc) {
  const W = wmpOf(inc);
  let gap = '還沒接水源：把車停到消防栓旁，或從消防栓拉水帶',
    far = -1;
  for (const s of wmpStarts(inc, W)) {
    const ids = [],
      seen = new Set();
    let l = s.line,
      seg = s.line && s.line.from.t === 'hyd' ? wmpLen(l) * 2.2 : 0, // 消防栓自己的壓力只送得了一小段
      car = s.car,
      hose = s.hose;
    while (l || car) {
      if (l) {
        if (l.from.t !== 'hyd') seg = Math.max(seg, wmpLen(l));
        if (!l.to) break;
        if (l.to.t === 'fire') return { c: { ...s.src, ids, seg: Math.max(10, seg), hose }, gap: '' };
        car = l.to.id;
      }
      if (seen.has(car)) break;
      seen.add(car);
      ids.push(car);
      l = W.lines.find((v) => v.from.t === 'car' && v.from.id === car);
      // 車就停在消防栓旁：水帶種類看它往下拉的那一條
      if (l && ids.length === 1 && s.line && s.line.cells.length === 1) hose = l.hose;
      car = 0;
    }
    if (ids.length <= far) continue;
    far = ids.length;
    const u = !l && findUnit(ids.at(-1));
    gap = l && !l.to ? '有一條水帶還沒接到車或火場' : u ? u.cs + ' 還沒往下接到火場' : '水帶繞回同一台車了';
  }
  return { c: null, gap };
}
/** 每個可能的起點：接在消防栓或抽水幫浦上的水帶、停在岸邊用硬管吸水的車 @param {Incident} inc @param {WaterMap} W */
function wmpStarts(inc, W) {
  const o = [];
  for (const l of W.lines) {
    if (l.from.t === 'car') continue;
    const at = /** @type {[number, number]} */ ([l.cells[0][0], l.cells[0][1]]),
      c = RD[K(at[0], at[1])],
      port = l.from.t === 'port';
    o.push({
      line: l,
      car: 0,
      hose: l.hose,
      src: port
        ? { kind: 'draft', at, nm: wmpShore(at[0], at[1]), q: WMP_PORT_Q, port }
        : {
            kind: c === 3 ? 'hyd3' : c === 2 ? 'hyd2' : 'hyd1',
            at,
            nm: '消防栓',
            q: c === 3 ? 600 : c === 2 ? 480 : 340,
            port,
          },
    });
  }
  for (const u of wmpUnits(inc)) {
    if (!WMP_HARD[u.code] || !W.cars[u.id]) continue;
    const at = /** @type {[number, number]} */ (wmpCellOf(W.cars[u.id])),
      nm = wmpShore(at[0], at[1]),
      l = W.lines.find((v) => v.from.t === 'car' && v.from.id === u.id);
    if (nm && l)
      o.push({ line: null, car: u.id, hose: l.hose, src: { kind: 'draft', at, nm, q: DRAFT_IN, port: false } });
  }
  return o;
}

/** 照圖執行：車開過去、水帶鋪開、重新接水 @param {Incident} inc */
function wmpRun(inc) {
  const W = wmpOf(inc),
    { c, gap } = wmpWalk(inc);
  if (!c) return gap;
  const w = wspOf(inc),
    ch = w.chains[0];
  wspAlts(inc);
  let s = w.src.find((v) => v.at && v.at[0] === c.at[0] && v.at[1] === c.at[1] && v.kind === c.kind);
  if (!s) {
    s = /** @type {WaterSource} */ ({
      id: w.src.length,
      kind: c.kind,
      at: c.at,
      d: 0,
      m: 0,
      q: c.q,
      nm: c.nm,
      main: null,
      elev: 0,
    });
    if (c.kind !== 'draft')
      s.main = c.kind + ':' + ((c.at[0] / WS_MAIN_GRID) | 0) + ',' + ((c.at[1] / WS_MAIN_GRID) | 0);
    w.src.push(s);
  }
  s.m = W.lines.reduce((a, l) => a + wmpLen(l), 0);
  if (c.kind === 'draft') s.q = c.q;
  w.chains.length = 1;
  w.sel = ch.src = s.id;
  ch.n = Math.max(1, c.ids.length);
  ch.relayN = ch.n - 1;
  Object.assign(ch, { ids: c.ids, seg: c.seg, hose: c.hose });
  Object.assign(w, { auto: false, burst: 0, clog: 0, open: 0, swN: (w.swN || 0) + 1 });
  inc.hooked = 0;
  inc.hook = 0;
  const far = c.ids.map((id) => {
    const u = findUnit(id),
      p = W.cars[id];
    return u && p ? (Math.abs(p[0] - u.x) + Math.abs(p[1] - u.y)) / CODE[u.code].s : 0;
  });
  const hoses = W.lines.reduce((a, l) => a + wspHoses(wmpLen(l)), 0);
  Object.assign(W, {
    on: 1,
    by: 'player',
    n: W.n + 1,
    t0: S.t,
    T: HOOKT * 0.6 + Math.max(0, ...far) + hoses * 0.25 + (c.kind === 'draft' ? HOOKT : 0),
    smk: 0,
  });
  wmpLive(W);
  if (inc.tac) tacHydPlace(inc, inc.tac);
  for (const u of onScene(inc)) if (u.foot && !wmpShut(inc, u)) u.foot = 0;
  radio(inc, '水源組', '照指揮官的配置拉線：' + wspSrcName(s) + '到火場 ' + s.m + ' m，' + ch.n + ' 台車加壓。');
  return '';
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
  const W = wmpOf(inc),
    off = wmpAutoOff(path);
  Object.assign(W, { on: 1, by: 'auto', cars: {}, lines: [], ramps: [], ports: [], n: W.n + 1, t0: S.t, T: HOOKT });
  const idx = us.map((_, i) => Math.min(L - 1, Math.round((i * L) / us.length)));
  us.forEach((u, i) => {
    const p = path[idx[i]],
      o = off[idx[i]];
    W.cars[u.id] = [p[0] - o[0] * 0.55, p[1] - o[1] * 0.55];
    const from = idx[i],
      to = i + 1 < us.length ? idx[i + 1] : L;
    W.lines.push({
      from: { t: 'car', id: u.id },
      to: i + 1 < us.length ? { t: 'car', id: us[i + 1].id } : { t: 'fire' },
      cells: path.slice(from, to + 1),
      off: off.slice(from, to + 1),
      hose: ch.hose === 'ldh' ? 'ldh' : '65',
    });
  });
  W.lines.unshift({ from: { t: 'hyd' }, to: { t: 'car', id: us[0].id }, cells: [path[0]], off: [off[0]], hose: '65' });
  wmpLive(W);
}
/** 記下現場真正的樣子：之後在圖上改東西，要按執行才算數（護橋鋪了就有用） @param {WaterMap} W */
function wmpLive(W) {
  W.live = JSON.parse(JSON.stringify({ cars: W.cars, lines: W.lines, port: W.ports.length }));
}
/** 圖上改過、還沒執行 @param {WaterMap} W */
const wmpEdited = (W) =>
  !!(W.on && W.live) && JSON.stringify([W.live.cars, W.live.lines]) !== JSON.stringify([W.cars, W.lines]);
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
  const ch = wspOf(inc).chains[0];
  delete ch.ids;
  delete ch.seg;
  if (inc.wmp) Object.assign(inc.wmp, { on: 0, live: null, cars: {}, lines: [], ramps: [], ports: [] });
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
  if (w.open > 0) w.open = Math.max(0, w.open - dt);
  if (!W || !W.on || W.by !== 'player') return;
  const sm = wmpSmoke(inc),
    hot = sm.length
      ? (w.chains[0].ids || []).find((id) => {
          const p = W.live.cars[id] && wmpCellOf(W.live.cars[id]);
          return p && sm.some((c) => c[0] === p[0] && c[1] === p[1]);
        })
      : 0;
  W.smk = hot ? (W.smk || 0) + dt : 0;
  if (!hot || W.smk < WMP_SMOKE_T) return;
  const u = findUnit(hot);
  radio(inc, u ? u.cs : '水源組', '煙太大，車待不住，先退出來！供水斷了。');
  tacPaceCue(inc, 'wmpSmoke', '供水車被煙逼退');
  wmpOff(inc);
  w.auto = true;
  inc.hooked = 0;
  inc.hook = 0;
}

/**
 * 這台車從 a 格開到 b 格，會不會被這一案的水帶或中繼車擋住
 * @param {Incident} inc @param {number} uid @param {number[]} a @param {number[]} b
 * @returns {{ t: 'full'|'part'|'hose'|'car', k: string } | null}
 */
function wmpHit(inc, uid, a, b) {
  const W = inc.wmp,
    lanes = wmpLanes(K(b[0], b[1])),
    n = Object.entries(W.live.cars).filter(
      ([id, p]) => +id !== uid && Math.round(p[0]) === b[0] && Math.round(p[1]) === b[1],
    ).length;
  if (n && n >= lanes) return { t: 'car', k: 'c' + b };
  for (const l of W.live.lines) {
    const p = wmpPts(l);
    for (let i = 1; i < p.length; i++) {
      if (!wmpCross(p[i - 1], p[i], a, b)) continue;
      const r = W.ramps.find((o) => (o[0] === b[0] && o[1] === b[1]) || (o[0] === a[0] && o[1] === a[1]));
      // 一組護橋護一個車道：夠不夠看的是鋪護橋那一格的車道數
      const rl = r ? wmpLanes(K(r[0], r[1])) : lanes;
      return { t: !r || l.hose === 'ldh' ? 'hose' : r[2] >= rl ? 'full' : 'part', k: 'h' + b };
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
    const W = inc.wmp;
    if (!W || !W.on || !inc.hooked || W.live.cars[u.id]) continue;
    const h = wmpHit(inc, u.id, a, b),
      key = h && inc.id + ':' + W.n + h.k;
    if (!h || (u.wmpK || []).includes(key)) continue;
    u.wmpK = [...(u.wmpK || []).slice(-6), key];
    u.wmpG = { w: WMP_WAIT[h.t], t: h.t, inc: inc.id };
    if (h.t === 'hose') radio(inc, u.cs, '水帶橫在路上過不去，請讓一下。');
    if (h.t === 'car') radio(inc, u.cs, '路被中繼車擋住，進不去。');
    return true;
  }
  return false;
}
/** 等完了：徒步進去，或讓開之後通過（讓路時斷一下水） @param {Unit} u @param {{ t: string, inc: number }} g */
function wmpPass(u, g) {
  const inc = findInc(g.inc);
  if (!inc || g.t === 'full' || g.t === 'part') return false;
  if (g.t === 'car' && u.st === 'go' && u.inc === inc.id && Math.abs(u.x - inc.x) + Math.abs(u.y - inc.y) <= WMP_FOOT) {
    unpark(u);
    u.path = [];
    u.foot = 1;
    u.parked = 1;
    radio(inc, u.cs, '車停在外面，人員帶器材走進去。');
    arrive(u);
    return true;
  }
  wspOf(inc).open = WMP_OPEN;
  return false;
}

/** 髒水通過的車：返隊後要放水沖洗，車況多掉一點 @param {Incident} inc */
function wmpDirty(inc) {
  const ch = wspOf(inc).chains[0],
    W = inc.wmp,
    port = !!(W && W.on && W.live.port && W.by === 'player');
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
