// 到院交接的畫面流程：滑入急診車道 → 送病人進去 → 檢傷 → 移車讓出車道，同時跟醫師交班 → 等簽紀錄表 → 離院
// 純畫面：進度只由車輛剩餘的交接秒數換算，不改模擬狀態、不用亂數
'use strict';

/** 每台車這次交接的總秒數、壅塞多等的秒數與額外處置的秒數 @type {WeakMap<object, { T: number, ex: number, down: number }>} */
const HOSP_HAND = new WeakMap();
/** 院區裡的車：停在急診車道第幾格（slot）、移車後第幾格（bay），-1 為沒有位置 @type {Map<number, { hi: number, slot: number, bay: number, sx: number, sy: number }>} */
const HOSP_AT = new Map();
/** 離院中的車：t 為已播秒數、s 為開出暫停格後走了幾公尺、trail 為車子實際在路上走過的點（院區公尺座標） @type {Map<number, { hi: number, slot: number, bay: number, t: number, s: number, trail: number[][] }>} */
const HOSP_OUT = new Map();
const HOSP_BACK_T = 0.9; // 倒車出格的秒數
/** 快到院、正由馬路彎進急診車道的車；x、y、hd 為開始彎的位置，r 為當時離終點幾格，at 為最後畫在哪 @type {Map<number, { hi: number, r: number, x: number, y: number, hd: number, at: number[] }>} */
const HOSP_IN = new Map();
let hospT = -1;

/** 交接開始時記下時間組成（由 emsHandoverWait 呼叫） @param {any} u @param {number} T @param {number} ex @param {number} down */
function hospHandStart(u, T, ex, down) {
  HOSP_HAND.set(u, { T, ex: Math.max(0, Math.min(ex, T - down - 4)), down });
}

/** 各階段：代號、圖示用字、說明、顏色、占基本時間的比例 @type {ReadonlyArray<readonly [string, string, string, string, number]>} */
const HOSP_STAGE = [
  ['arr', '到', '到院', '#2563a8', 0.14],
  ['off', '送', '送病人進去', '#2563a8', 0.14],
  ['tri', '檢', '檢傷', '#b45309', 0.16],
  ['doc', '班', '醫師交班', '#6d4fc2', 0.28],
  ['sign', '簽', '等簽紀錄表', '#a16207', 0.16],
  ['end', '離', '準備離院', '#15803d', 0.12],
];
/** 危急個案不停檢傷 */
const HOSP_RUSH = /** @type {const} */ (['tri', '急', '推進急救室', '#b91c1c', 0.16]);
const HOSP_CLEAN = /** @type {const} */ (['clean', '清', '清消', '#0e7490', 1]);

/** 目前走到哪一步；p 為這一步的進度。壅塞多等的時間全算在檢傷 @param {any} u */
function hospStage(u) {
  if (u.st !== 'give') return { k: 'clean', p: 0, s: HOSP_CLEAN };
  // 讀檔後沒有紀錄：當作基本時間
  const r = HOSP_HAND.get(u) || { T: Math.max(9, u.wait || 0), ex: 0, down: 0 };
  const base = r.T - r.ex - r.down;
  let el = Math.max(0, r.T - (u.wait || 0));
  for (const s of HOSP_STAGE) {
    const d = base * s[4] + (s[0] === 'tri' ? r.ex : s[0] === 'doc' ? r.down : 0);
    if (el < d || s[0] === 'end')
      return { k: s[0], p: Math.min(1, el / d), s: s[0] === 'tri' && hospCrit(u) ? HOSP_RUSH : s };
    el -= d;
  }
  return { k: 'end', p: 1, s: HOSP_STAGE[5] };
}

/** 這台車在哪一間醫院（院區旁 3 格內最近的），沒有則 -1 @param {any} u */
function hospIdxOf(u) {
  let bi = -1,
    bd = 1e9;
  HOSP.forEach((H, i) => {
    const d = Math.hypot(u.x - (H.p[0] + (H.w || 1) / 2), u.y - (H.p[1] + (H.h || 1) / 2));
    if (d < bd && d <= Math.max(H.w || 1, H.h || 1) + 2.8) {
      bd = d;
      bi = i;
    }
  });
  return bi;
}

/** 急診院區平面（公尺；原點在院區左上角，車輛由左側道路進出）：上方車道、下方急診大廳、右側救護車暫停區 @param {any} H */
function hospLay(H) {
  const W = (H.w || 1) * 20,
    D = (H.h || 1) * 20,
    side = W - 10.8;
  const slots = [],
    bays = [];
  for (let x = side - 5; x > 3 && slots.length < 5; x -= 7.4) slots.push(x);
  for (let y = 11.2; y < D - 1.5 && bays.length < 6; y += 3.2) bays.push(y);
  const hall = { x: 0.8, y: 8.8, w: side - 1.4, h: D > 25 ? 13.4 : D - 9.4 };
  return {
    W,
    D,
    side,
    slots,
    bays,
    hall,
    aisle: side + 1.9,
    bayX: W - 4,
    door: hall.x + hall.w * 0.45,
    laneIn: 6.3,
    laneOut: 2.5,
    walk: hall.y + 5.6, // 大廳裡的走道
  };
}

const hospFree = (n, used) => {
  for (let i = 0; i < n; i++) if (!used.has(i)) return i;
  return -1;
};

/** 車道格位已經空出來（移車完成或進入清消） */
function hospMoved(u, a) {
  if (a.bay < 0) return false;
  const s = hospStage(u);
  return a.slot < 0 || s.k === 'clean' || s.k === 'sign' || s.k === 'end' || (s.k === 'doc' && s.p > 0.75);
}

const HOSP_GATE_Y = 5; // 急診車道入口中線（院區公尺座標）

/** 送醫的車是否已經開到這間醫院門前的最後一段路 @param {any} u @param {number} hi */
function hospNear(u, hi) {
  if ((u.st !== 'hosp' && u.st !== 'tx') || !u.path || u.path.length > 1) return false;
  const e = HOSP[hi].x;
  return (
    (!u.path.length || (u.path[0][0] === e[0] && u.path[0][1] === e[1])) && Math.hypot(u.x - e[0], u.y - e[1]) <= 0.7
  );
}

/** 到院前最後一段：由所在車道直接彎進急診車道，不會先開過頭 @param {any} u @param {any} v mapUnitVisual 的結果 @param {number} c */
function hospInVis(u, v, c) {
  if (c < MAP_LOD_ALIGN || (u.st !== 'hosp' && u.st !== 'tx') || !u.path || u.path.length > 1) return null;
  let g = HOSP_IN.get(u.id);
  const hi = g ? g.hi : HOSP.findIndex((_, i) => hospNear(u, i));
  if (hi < 0) return null;
  const H = HOSP[hi],
    m = c / 20,
    r = Math.hypot(u.x - H.x[0], u.y - H.x[1]);
  if (!g) {
    const x = v.cx / m - H.p[0] * 20,
      y = v.cy / m - H.p[1] * 20;
    g = { hi, r: Math.max(0.05, r), x, y, hd: v.hd, at: [x, y] };
    HOSP_IN.set(u.id, g);
  }
  const p = Math.max(0, Math.min(1, 1 - r / g.r)),
    k = Math.hypot(1 - g.x, HOSP_GATE_Y - g.y) * 0.45,
    X = [g.x, g.x + Math.cos(g.hd) * k, 1 - k, 1],
    Y = [g.y, g.y + Math.sin(g.hd) * k, HOSP_GATE_Y, HOSP_GATE_Y],
    q = 1 - p;
  const bz = (/** @type {number[]} */ A) => q ** 3 * A[0] + 3 * q * q * p * A[1] + 3 * q * p * p * A[2] + p ** 3 * A[3],
    dz = (/** @type {number[]} */ A) => q * q * (A[1] - A[0]) + 2 * q * p * (A[2] - A[1]) + p * p * (A[3] - A[2]);
  g.at = [bz(X), bz(Y)];
  return { cx: (H.p[0] * 20 + g.at[0]) * m, cy: (H.p[1] * 20 + g.at[1]) * m, hd: Math.atan2(dz(Y), dz(X)), k: 1, a: 1 };
}

/** 離院要走的路線：外側車道開到路口、轉上馬路，再接實際走過的路 @param {any} o @param {ReturnType<typeof hospLay>} L */
function hospOutPath(o, L) {
  const pts =
    o.bay >= 0
      ? [[L.aisle, L.bays[o.bay] + 2.6], [L.aisle, L.laneOut]]
      : [[L.slots[o.slot], L.laneIn], [L.aisle, L.laneIn], [L.aisle, L.laneOut]]; // prettier-ignore
  if (o.trail.length) pts.push([o.trail[0][0], L.laneOut], ...o.trail);
  else pts.push([-1, L.laneOut]);
  return pts;
}
const hospLen = (/** @type {number[][]} */ pts) => {
  let n = 0;
  for (let i = 1; i < pts.length; i++) n += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return n;
};

/** 離院動畫走一步；追上實際位置就結束（回傳 true） @param {any} u @param {any} o @param {number} dt */
function hospOutStep(u, o, dt) {
  o.t += dt;
  const H = HOSP[o.hi],
    v = mapUnitVisual(u, MAP_SIG_CELL_M * 3),
    x = v.cx / 3 - H.p[0] * 20,
    y = v.cy / 3 - H.p[1] * 20,
    l = o.trail[o.trail.length - 1];
  // 醫院門前那一格不記：車道出口比那裡更近路口
  if (l ? Math.hypot(x - l[0], y - l[1]) > 0.8 : y < 0 || y > 14 || x > 1) o.trail.push([x, y]);
  const t = o.t - (o.bay >= 0 ? HOSP_BACK_T : 0);
  if (t <= 0) return false;
  const gap = hospLen(hospOutPath(o, hospLay(H))) - o.s;
  o.s += Math.max(0, gap) * (1 - Math.exp(-dt * gateEase(t / 0.8) * (0.9 + t * t * 0.6)));
  return (o.trail.length > 0 && gap < 1.5) || o.t > 12;
}

/** 每幀先跑一次：到院的車分配格位，離院的車開始離場動畫 */
function hospTick() {
  const dt = S.t - hospT;
  hospT = S.t;
  if (dt < 0 || dt > 3) {
    HOSP_AT.clear();
    HOSP_OUT.clear();
    HOSP_IN.clear();
  }
  for (const [id, a] of HOSP_AT) {
    const u = findUnit(id);
    if (u && (u.st === 'give' || u.st === 'clean')) continue;
    HOSP_AT.delete(id);
    if (u && MAP_MOVING_ST.has(u.st) && (a.slot >= 0 || a.bay >= 0))
      HOSP_OUT.set(id, { hi: a.hi, slot: a.slot, bay: a.bay, t: 0, s: 0, trail: [] });
  }
  for (const [id, o] of HOSP_OUT) {
    const u = findUnit(id);
    if (!u || !MAP_MOVING_ST.has(u.st) || hospOutStep(u, o, dt / gateRate)) HOSP_OUT.delete(id);
  }
  for (const [id, g] of HOSP_IN) {
    const u = findUnit(id);
    if (!u || (u.st !== 'give' && u.st !== 'clean' && !hospNear(u, g.hi))) HOSP_IN.delete(id);
  }
  for (const u of S.units) {
    if ((u.st !== 'give' && u.st !== 'clean') || HOSP_AT.has(u.id)) continue;
    const hi = hospIdxOf(u);
    if (hi < 0) continue;
    const L = hospLay(HOSP[hi]),
      us = new Set(),
      ub = new Set();
    for (const [id, a] of HOSP_AT) {
      if (a.hi !== hi) continue;
      ub.add(a.bay);
      if (!hospMoved(findUnit(id), a)) us.add(a.slot);
    }
    // 接著彎進來的位置繼續開；沒看到彎進來的（例如剛讀檔）就由入口開始
    const g = HOSP_IN.get(u.id);
    HOSP_AT.set(u.id, {
      hi,
      slot: u.st === 'clean' ? -1 : hospFree(L.slots.length, us),
      bay: hospFree(L.bays.length, ub),
      sx: g ? Math.min(1, g.at[0]) : 1,
      sy: g ? g.at[1] : HOSP_GATE_Y,
    });
    HOSP_IN.delete(u.id);
  }
}

/** 沿折線走到比例 q 的位置；前後各取一小段平均，轉角自然變圓。rev 為倒車 @param {number[][]} pts @param {number} q @param {number} [r] */
function hospAlong(pts, q, r = 1.8) {
  const seg = [];
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(d);
    len += d;
  }
  const at = (s) => {
    s = Math.max(0, Math.min(len, s));
    for (let i = 0; i < seg.length; i++) {
      if (s <= seg[i] || i === seg.length - 1) {
        const k = seg[i] ? Math.min(1, s / seg[i]) : 0;
        return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
      }
      s -= seg[i];
    }
    return pts[0];
  };
  const s = Math.max(0, Math.min(1, q)) * len,
    m = Math.min(r, s, len - s),
    a = at(s - m),
    b = at(s + m),
    c = at(s),
    a2 = at(Math.max(0, s - r)),
    b2 = at(Math.min(len, s + r));
  return {
    x: (a[0] + b[0] + 2 * c[0]) / 4,
    y: (a[1] + b[1] + 2 * c[1]) / 4,
    hd: Math.atan2(b2[1] - a2[1], b2[0] - a2[0]),
  };
}

/** 車子現在的位置與車頭角（公尺，院區座標） @param {any} u @param {any} a HOSP_AT 的紀錄 @param {ReturnType<typeof hospLay>} L @param {{ k: string, p: number }} s */
function hospCar(u, a, L, s) {
  const slot = a.slot >= 0 ? [L.slots[a.slot], L.laneIn] : null,
    bay = a.bay >= 0 ? [L.bayX, L.bays[a.bay]] : null;
  if (!slot && !bay) return null;
  const toBay = bay
    ? [
        [L.aisle, L.laneIn],
        [L.aisle, bay[1]],
        [bay[0], bay[1]],
      ]
    : [];
  const rest = (/** @type {number[]} */ q) => ({ x: q[0], y: q[1], hd: 0, mv: 0 });
  if (s.k === 'arr') {
    // 先走車道中間，超過後面停著的車再靠進雨遮
    const end = slot ? [[slot[0] - 7, 4.6], slot] : toBay;
    return { ...hospAlong([[a.sx, a.sy], [2, HOSP_GATE_Y], ...end], 1 - (1 - s.p) ** 2), mv: 1 };
  }
  if (!slot || !bay) return rest(/** @type {number[]} */ (slot || bay));
  if (s.k === 'off' || s.k === 'tri') return rest(slot);
  if (s.k === 'doc' && s.p < 0.9) {
    // 前三成：駕駛由檢傷站走回車上
    const q = (s.p - 0.3) / 0.6;
    if (q <= 0) return rest(slot);
    return { ...hospAlong([slot, [slot[0] + 3, L.laneIn - 0.9], ...toBay], gateEase(q)), mv: 1 };
  }
  return rest(bay);
}

/** 離院：由暫停格倒車出來，沿外側車道轉上馬路，再跟上實際行駛的位置 @param {any} o @param {ReturnType<typeof hospLay>} L */
function hospCarOut(o, L) {
  if (o.bay >= 0 && o.t < HOSP_BACK_T) {
    const by = L.bays[o.bay],
      v = hospAlong([[L.bayX, by], [L.aisle, by], [L.aisle, by + 2.6]], gateEase(o.t / HOSP_BACK_T)); // prettier-ignore
    return { x: v.x, y: v.y, hd: v.hd + Math.PI, mv: 1 };
  }
  const pts = hospOutPath(o, L);
  return { ...hospAlong(pts, o.s / hospLen(pts), 3.2), mv: 1 };
}

/** 病人要送去哪：依到院時排定的床；沒有紀錄（演訓、舊存檔）時危急進急救室、其他到觀察床 @param {any} u @param {number} n 暫停格編號 @param {any} R 房間（hospRooms） */
function hospBedFor(u, n, R) {
  const p = (S.hospPt || []).find((x) => x.u === u.id),
    crit = p ? !!p.c : !!u.hcrit,
    resus = p ? p.pl[0][0] === 'resus' : crit;
  const src = resus && R.resus.length ? R.resus[(p ? p.b : n) % R.resus.length] : hospEdBed(p || { e: n }, R);
  return { ...src, crit, src };
}

/**
 * 組員與推床的位置（公尺）：st 推床（pat 為有病人）、man 兩名救護員（第二位是駕駛）
 * @param {any} u @param {any} a HOSP_AT 的紀錄 @param {any} car hospCar 的結果 @param {ReturnType<typeof hospLay>} L @param {any} R @param {{ k: string, p: number }} s
 */
function hospCrew(u, a, car, L, R, s) {
  // 同時有好幾組人時錯開位置：檢傷排隊、不同床、櫃檯前並排
  const q0 = Math.max(0, a.slot),
    b0 = Math.max(0, a.bay);
  const tail = [car.x - Math.cos(car.hd) * 4, car.y - Math.sin(car.hd) * 4],
    door = [L.door, L.hall.y - 0.3],
    // 精神專科只有一個出入口：先直直走完門禁再轉彎
    inn = [L.door, L.hall.y + (R.psy ? HOSP_GATE_H + 0.4 : 0.3)],
    load = !u.hpt || u.hpt.length > 0, // 隨車支援的車推的是空床
    bed = hospBedFor(u, b0, R),
    way = hospWayBed(bed, L, R),
    bedAt = way[0],
    // 危急個案不停檢傷，直接到急救室
    rush = load && !!bed.crit && !!bed.up,
    tri = rush ? bedAt : [R.tri.x - (q0 % 2) * 1.5, R.tri.y + (q0 >> 1) * 2.6],
    desk = [R.sign.x + (b0 % 4) * 1.1, R.sign.y];
  // mv：正在走動；solo：床已經放下，兩人各做各的
  const mv = s.k === 'off' || s.k === 'end' || (s.k === 'doc' && s.p < 0.5) || (s.k === 'sign' && s.p < 0.35);
  const out = {
    st: /** @type {any} */ (null),
    man: /** @type {any[]} */ ([]),
    mv,
    solo: (s.k === 'doc' && s.p >= 0.5) || s.k === 'sign',
  };
  const walk = (/** @type {number[][]} */ pts, /** @type {number} */ q) => hospAlong(pts, q, 0.6);
  const push = (/** @type {any} */ v, pat) => {
    out.st = { x: v.x, y: v.y, a: v.hd, pat };
    const cx = Math.cos(v.hd),
      cy = Math.sin(v.hd);
    out.man.push({ x: v.x - cx * 1.5, y: v.y - cy * 1.5, a: v.hd }, { x: v.x + cx * 1.5, y: v.y + cy * 1.5, a: v.hd });
  };
  const toBed = [tri, [tri[0], L.walk], ...way.slice().reverse()];
  if (s.k === 'off')
    push(
      walk(
        [
          tail,
          [tail[0], L.hall.y - 1.2],
          [L.door, L.hall.y - 1.2],
          door,
          inn,
          ...(rush
            ? [
                [inn[0], L.walk],
                [bedAt[0], L.walk],
              ]
            : []),
          tri,
        ],
        s.p,
      ),
      load,
    );
  else if (s.k === 'tri') push({ x: tri[0], y: tri[1], hd: rush ? -Math.PI / 2 : Math.PI / 2 }, load);
  else if (s.k === 'doc') {
    const q = Math.min(1, s.p / 0.5);
    push(rush ? { x: tri[0], y: tri[1], hd: -Math.PI / 2 } : walk(toBed, q), load && q < 1 ? 1 : 0);
    // 駕駛離開去移車
    const d = walk([tri, inn, door, [car.x, L.laneIn + 1.6]], s.p / 0.3);
    if (car.mv || s.p >= 0.3) out.man.length = 1;
    else out.man[1] = { x: d.x, y: d.y, a: d.hd };
    if (q >= 1) out.man[0] = { x: bedAt[0] - 0.7, y: bedAt[1], a: 0 };
  } else if (s.k === 'sign') {
    const d = walk([...way, [desk[0], L.walk], desk], s.p / 0.35);
    out.man.push(s.p < 0.35 ? { x: d.x, y: d.y, a: d.hd } : { x: desk[0], y: desk[1], a: Math.PI / 2, clip: 1 });
    out.st = { x: R.sign.x - 1.8 - (b0 >> 2) * 2.3, y: L.walk + 1 - (b0 % 4) * 0.85, a: 0, pat: 0 };
  } else if (s.k === 'end') {
    const v = walk(
      [desk, [L.door, L.walk], inn, door, [L.side - 1, L.hall.y - 1.1], [L.aisle, L.hall.y - 1.1], tail],
      s.p,
    );
    if (s.p < 0.92) push(v, 0);
  }
  return out;
}
