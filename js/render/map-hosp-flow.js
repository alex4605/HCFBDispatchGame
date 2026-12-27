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
  ['arr', '到', '到院', '#2563a8', 0.07],
  ['off', '送', '送病人進去', '#2563a8', 0.24],
  ['tri', '檢', '檢傷', '#b45309', 0.12],
  ['doc', '班', '醫師交班', '#6d4fc2', 0.17],
  ['sign', '簽', '等簽紀錄表', '#a16207', 0.11],
  ['end', '離', '準備離院', '#15803d', 0.29],
];
/** 危急個案不停檢傷 */
const HOSP_RUSH = /** @type {const} */ (['tri', '急', '推進急救室', '#b91c1c', 0.12]);
/** 心臟主訴在檢傷做心電圖 */
const HOSP_ECG = /** @type {const} */ (['tri', '心', '檢傷・做心電圖', '#b91c1c', 0.12]);
const HOSP_CLEAN = /** @type {const} */ (['clean', '清', '清消', '#0e7490', 1]);

/** 各步驟開始的秒數（T 為結束）；壅塞多等的時間全算在檢傷 @param {{ T: number, ex: number, down: number }} r */
function hospStarts(r) {
  const base = r.T - r.ex - r.down,
    o = /** @type {Record<string, number>} */ ({});
  let t = 0;
  for (const s of HOSP_STAGE) {
    o[s[0]] = t;
    t += base * s[4] + (s[0] === 'tri' ? r.ex : s[0] === 'doc' ? r.down : 0);
  }
  o.T = t;
  return o;
}

/** 到院後幾秒換好床、開始交班 @param {any} u @param {number} T */
function hospHandGo(u, T) {
  const r = HOSP_HAND.get(u);
  return hospStarts(r && r.T === T ? r : { T, ex: 0, down: 0 }).doc;
}

/** 目前走到哪一步；p 為這一步的進度、el 為到院後幾秒、t0 為各步驟開始的秒數 @param {any} u */
function hospStage(u) {
  // 讀檔後沒有紀錄：當作基本時間
  const r = HOSP_HAND.get(u) || { T: Math.max(HAND_BASE, u.wait || 0), ex: 0, down: 0 },
    t0 = hospStarts(r);
  if (u.st !== 'give') return { k: 'clean', p: 0, s: HOSP_CLEAN, el: t0.T, t0 };
  const el = Math.max(0, r.T - (u.wait || 0));
  let i = HOSP_STAGE.length - 1;
  while (i && el < t0[HOSP_STAGE[i][0]]) i--;
  const s = HOSP_STAGE[i],
    k = s[0],
    end = i + 1 < HOSP_STAGE.length ? t0[HOSP_STAGE[i + 1][0]] : t0.T;
  return {
    k,
    p: Math.min(1, (el - t0[k]) / (end - t0[k])),
    s: k !== 'tri' ? s : hospCath(u) ? HOSP_ECG : hospCrit(u) ? HOSP_RUSH : s,
    el,
    t0,
  };
}

/** 車停在暫停格等著離開或清消：警示燈關掉 @param {any} u */
const hospParked = (u) => u.st === 'clean' || (u.st === 'give' && ['sign', 'end'].includes(hospStage(u).k));

/** 這台車在哪一間醫院（院區旁 3 格內最近的），沒有則 -1 @param {any} u */
function hospIdxOf(u) {
  let bi = -1,
    bd = 1e9;
  HOSP.forEach((H, i) => {
    // 都用格子中心比：相鄰的兩家醫院（勝璇與民生）才不會認錯
    const d = Math.hypot(u.x + 0.5 - (H.p[0] + (H.w || 1) / 2), u.y + 0.5 - (H.p[1] + (H.h || 1) / 2));
    if (d < bd && d <= Math.max(H.w || 1, H.h || 1) + 2.8) {
      bd = d;
      bi = i;
    }
  });
  return bi;
}

/** 急診院區平面（公尺；原點在院區左上角，車輛由左側道路進出）：上方車道、下方急診大樓、右側救護車暫停區 @param {any} H */
function hospLay(H) {
  const W = (H.w || 1) * 20,
    D = (H.h || 1) * 20,
    side = W - 10.8;
  const slots = [],
    bays = [];
  for (let x = side - 5; x > 3 && slots.length < 5; x -= 7.4) slots.push(x);
  for (let y = 11.2; y < D - 1.5 && bays.length < 6; y += 3.2) bays.push(y);
  const hall = { x: 0.8, y: 8.8, w: side - 1.4, h: D - 9.4 };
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
  if (c < MAP_LOD_MID || (u.st !== 'hosp' && u.st !== 'tx') || !u.path || u.path.length > 1) return null;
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
/** 折線各段長度 @param {number[][]} pts */
const hospSegs = (pts) => pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
const hospLen = (/** @type {number[][]} */ pts) => hospSegs(pts).reduce((a, b) => a + b, 0);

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
  const seg = hospSegs(pts),
    len = seg.reduce((a, b) => a + b, 0);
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
  // 駕駛在檢傷時就回到車上了，交班時移車
  if (s.k === 'doc' && s.p < 0.95)
    return { ...hospAlong([slot, [slot[0] + 3, L.laneIn - 0.9], ...toBay], gateEase(s.p / 0.95)), mv: 1 };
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
