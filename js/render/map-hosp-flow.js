// 到院交接的畫面流程：滑入急診車道 → 送病人進去 → 檢傷 → 移車讓出車道，同時跟醫師交班 → 等簽紀錄表 → 離院
// 純畫面：進度只由車輛剩餘的交接秒數換算，不改模擬狀態、不用亂數
'use strict';

/** 每台車這次交接的總秒數、壅塞多等的秒數與額外處置的秒數 @type {WeakMap<object, { T: number, ex: number, down: number }>} */
const HOSP_HAND = new WeakMap();
/** 院區裡的車：停在急診車道第幾格（slot）、移車後第幾格（bay），-1 為沒有位置 @type {Map<number, { hi: number, slot: number, bay: number, sx: number, sy: number, hd: number }>} */
const HOSP_AT = new Map();
/** 離院中的車 @type {Map<number, { hi: number, slot: number, bay: number, t: number, d: number }>} */
const HOSP_OUT = new Map();
const HOSP_OUT_T = 3;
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
    if (el < d || s[0] === 'end') return { k: s[0], p: Math.min(1, el / d), s };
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

/** 每幀先跑一次：到院的車分配格位，離院的車開始離場動畫 */
function hospTick() {
  const dt = S.t - hospT;
  hospT = S.t;
  if (dt < 0 || dt > 3) {
    HOSP_AT.clear();
    HOSP_OUT.clear();
  }
  for (const [id, a] of HOSP_AT) {
    const u = findUnit(id);
    if (u && (u.st === 'give' || u.st === 'clean')) continue;
    HOSP_AT.delete(id);
    if (u && MAP_MOVING_ST.has(u.st) && (a.slot >= 0 || a.bay >= 0))
      HOSP_OUT.set(id, { hi: a.hi, slot: a.slot, bay: a.bay, t: S.t, d: HOSP_OUT_T * gateRate });
  }
  for (const [id, o] of HOSP_OUT) if (S.t - o.t >= o.d || !findUnit(id)) HOSP_OUT.delete(id);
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
    const v = _MAP_VEH_VIS.get(u.id),
      p = HOSP[hi].p,
      near = v && Math.hypot(v.x - u.x, v.y - u.y) < 1.5;
    HOSP_AT.set(u.id, {
      hi,
      slot: u.st === 'clean' ? -1 : hospFree(L.slots.length, us),
      bay: hospFree(L.bays.length, ub),
      sx: ((near ? v.x + v.ox : u.x) + 0.5 - p[0]) * 20,
      sy: ((near ? v.y + v.oy : u.y) + 0.5 - p[1]) * 20,
      hd: near ? v.hd : 0,
    });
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
    return { ...hospAlong([[a.sx, a.sy], [-1.5, 5], ...end], 1 - (1 - s.p) ** 2), mv: 1 };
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

/** 離院：由暫停格倒車出來，沿外側車道開回路上，最後接到真正在行駛的位置 @param {any} o @param {ReturnType<typeof hospLay>} L @param {number} tx @param {number} ty @param {number} thd */
function hospCarOut(o, L, tx, ty, thd) {
  const p = Math.max(0, Math.min(1, (S.t - o.t) / o.d)),
    back = 0.3;
  let v;
  if (o.bay >= 0) {
    const by = L.bays[o.bay];
    if (p < back) {
      v = hospAlong([[L.bayX, by], [L.aisle, by], [L.aisle, by + 2.6]], gateEase(p / back)); // prettier-ignore
      return { x: v.x, y: v.y, hd: v.hd + Math.PI, mv: 1 };
    }
    v = hospAlong([[L.aisle, by + 2.6], [L.aisle, L.laneOut], [-3, L.laneOut], [tx, ty]], gateEase((p - back) / (1 - back)), 2.4); // prettier-ignore
  } else {
    const x = L.slots[o.slot];
    v = hospAlong([[x, L.laneIn], [L.aisle, L.laneIn], [L.aisle, L.laneOut], [-3, L.laneOut], [tx, ty]], gateEase(p), 2.4); // prettier-ignore
  }
  return { x: v.x, y: v.y, hd: gateAng(v.hd, thd, gateEase((p - 0.85) / 0.15)), mv: 1 };
}

/** 病人要送去哪：危急進急救室，其他到觀察床；回傳床邊位置 @param {any} u @param {number} n 暫停格編號 @param {any} R 房間（hospRooms） */
function hospBedFor(u, n, R) {
  const inc = u.inc != null ? findInc(u.inc) : null,
    crit = u.hcrit || (inc && inc.pm && (inc.pm.als || inc.pm.ohca));
  const L = crit && R.resus.length ? R.resus : R.beds;
  return { ...L[n % L.length], crit: !!crit };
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
    tri = [L.door - 0.4 - (q0 % 2) * 1.5, L.hall.y + 2.8 + (q0 >> 1) * 2.6],
    bed = hospBedFor(u, b0, R),
    bedAt = [bed.x + bed.w / 2, bed.y + (bed.up ? bed.h + 0.9 : -0.9)],
    desk = [R.sign.x + (b0 % 4) * 1.1, R.sign.y];
  const out = { st: /** @type {any} */ (null), man: /** @type {any[]} */ ([]) };
  const walk = (/** @type {number[][]} */ pts, /** @type {number} */ q) => hospAlong(pts, q, 0.6);
  const push = (/** @type {any} */ v, pat) => {
    out.st = { x: v.x, y: v.y, a: v.hd, pat };
    const cx = Math.cos(v.hd),
      cy = Math.sin(v.hd);
    out.man.push({ x: v.x - cx * 1.5, y: v.y - cy * 1.5, a: v.hd }, { x: v.x + cx * 1.5, y: v.y + cy * 1.5, a: v.hd });
  };
  const toBed = [tri, [tri[0], L.walk], [bedAt[0], L.walk], bedAt];
  if (s.k === 'off') push(walk([tail, [tail[0], L.hall.y - 1.2], [L.door, L.hall.y - 1.2], door, tri], s.p), 1);
  else if (s.k === 'tri') push({ x: tri[0], y: tri[1], hd: Math.PI / 2 }, 1);
  else if (s.k === 'doc') {
    const q = Math.min(1, s.p / 0.5);
    push(walk(toBed, q), q < 1 ? 1 : 0);
    // 駕駛離開去移車
    const d = walk([tri, door, [car.x, L.laneIn + 1.6]], s.p / 0.3);
    if (car.mv || s.p >= 0.3) out.man.length = 1;
    else out.man[1] = { x: d.x, y: d.y, a: d.hd };
    if (q >= 1) out.man[0] = { x: bedAt[0] - 0.7, y: bedAt[1], a: 0 };
  } else if (s.k === 'sign') {
    const d = walk([bedAt, [bedAt[0], L.walk], [desk[0], L.walk], desk], s.p / 0.35);
    out.man.push(s.p < 0.35 ? { x: d.x, y: d.y, a: d.hd } : { x: desk[0], y: desk[1], a: Math.PI / 2, clip: 1 });
    out.st = { x: R.sign.x - 1.8 - (b0 >> 2) * 2.3, y: L.walk + 1 - (b0 % 4) * 0.85, a: 0, pat: 0 };
  } else if (s.k === 'end') {
    const v = walk([desk, [L.door, L.walk], door, [L.side - 1, L.hall.y - 1.1], [L.aisle, L.hall.y - 1.1], tail], s.p);
    if (s.p < 0.92) push(v, 0);
  }
  return out;
}
