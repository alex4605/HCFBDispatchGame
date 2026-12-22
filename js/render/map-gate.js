// 戰略地圖：車輛出隊與回隊的銜接動畫（只供畫面，不改模擬狀態、不用亂數）
// 出隊：由車庫門口加速駛出，併入正在行駛的位置；回隊：開到門前轉正車頭，倒車入庫
'use strict';

const GATE_OUT_T = 1.5;
const GATE_IN_T = 2.2;
/** 車輛上一幀在哪裡：'home' 在隊（含整裝）、'road' 在路上、'' 其他（外縣市等） @type {Map<number, string>} */
const GATE_WAS = new Map();
/** 進行中的動畫；x、y、hd 為起點（格座標與車頭角） @type {Map<number, { dir: 'out' | 'in', t: number, d: number, x: number, y: number, hd: number }>} */
const GATE = new Map();
/** 分隊俯視圖上，各車最後畫在車庫門口的位置（格座標、車長），出隊動畫由此接手 @type {Map<number, { x: number, y: number, hd: number, L: number }>} */
const GATE_DOOR = new Map();
let gateT = -1;
let gateRate = 1;

const gateEase = (p) => (p <= 0 ? 0 : p >= 1 ? 1 : p * p * (3 - 2 * p));
const gateAng = (a, b, p) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * p;
/** 二次貝茲 */
const gateBez = (a, b, c, p) => (1 - p) * (1 - p) * a + 2 * (1 - p) * p * b + p * p * c;

/** 車輛是否停在自己分隊門口的格子 */
function gateAtHome(u, r) {
  const s = SPOT[u.si];
  return !!(s && s.x && s.p && Math.hypot(u.x - s.x[0], u.y - s.x[1]) < r);
}

/** 分隊面向道路的角度（車頭朝外） */
function gateFace(s) {
  return Math.atan2(s.x[1] - s.p[1], s.x[0] - s.p[0]);
}

/** 每幀先跑一次：比對在隊／在路上的變化，開始或結束動畫 */
function gateTick() {
  const dt = S.t - gateT;
  gateT = S.t;
  // 剛讀檔、換局或切回視窗：不補播
  const skip = dt < 0 || dt > 3;
  // 戰略快轉時動畫跟著拉長模擬時間，畫面上仍看得清楚
  if (dt > 0 && !skip) gateRate += (Math.max(1, Math.min(4, dt * 60)) - gateRate) * 0.1;
  if (skip) {
    GATE.clear();
    GATE_WAS.clear();
    GATE_DOOR.clear();
  }
  for (const u of S.units) {
    const now =
      u.st === 'idle' || u.st === 'oos' || mapInGarage(u) ? 'home' : u.st === 'away' && !mrOnRoad(u) ? '' : 'road';
    const was = GATE_WAS.get(u.id);
    if (now !== was) {
      GATE_WAS.set(u.id, now);
      GATE.delete(u.id);
      if (was === 'home' && now === 'road' && gateAtHome(u, 1.6)) {
        const s = SPOT[u.si],
          d = GATE_DOOR.get(u.id);
        GATE.set(u.id, {
          dir: 'out',
          t: S.t,
          d: GATE_OUT_T * gateRate,
          x: d ? d.x : s.p[0] + 0.5,
          y: d ? d.y : s.p[1] + 0.5,
          hd: gateFace(s),
        });
      } else if (was === 'road' && now === 'home' && gateAtHome(u, 0.1)) {
        const v = _MAP_VEH_VIS.get(u.id);
        if (v && Math.hypot(v.x - u.x, v.y - u.y) < 1.5)
          GATE.set(u.id, {
            dir: 'in',
            t: S.t,
            d: GATE_IN_T * gateRate,
            x: v.x + 0.5 + v.ox,
            y: v.y + 0.5 + v.oy,
            hd: v.hd,
          });
      }
    }
    const g = GATE.get(u.id);
    if (g && S.t - g.t >= g.d) {
      GATE.delete(u.id);
      GATE_DOOR.delete(u.id);
    }
  }
  if (GATE_WAS.size > S.units.length + 50) for (const id of GATE_WAS.keys()) if (!findUnit(id)) GATE_WAS.delete(id);
}

const gateIn = (u) => {
  const g = GATE.get(u.id);
  return g && g.dir === 'in' ? g : null;
};

/** 車在路上的長寬（像素）；低倍率是圖示，回傳 0 */
const gateRoadDim = (u, c) =>
  c >= SC_MAP ? tacVehDim(u.code, c / MAP_SIG_CELL_M, 0, u, true) : c >= MAP_LOD_MID ? mapVehSimpleDim(u, c) : [0, 0];

/** 出隊中：把繪製位置由門口平順併入行駛位置；k 為車長倍率（由門口的大小接到路上的大小） */
function gateOutVis(u, v, c) {
  const g = GATE.get(u.id);
  if (!g || g.dir !== 'out') return null;
  const p = (S.t - g.t) / g.d,
    e = gateEase(p),
    s = SPOT[u.si],
    f = gateFace(s);
  // 控制點在門前的路上：先直直駛出，再轉進車流
  const mx = (s.x[0] + 0.5) * c,
    my = (s.x[1] + 0.5) * c;
  const d = GATE_DOOR.get(u.id),
    L1 = d ? gateRoadDim(u, c)[0] : 0;
  const k = L1 > 0 ? 1 + ((d.L * c) / L1 - 1) * (1 - gateEase(p * 1.4)) : 0.55 + 0.45 * gateEase(p * 1.6);
  return {
    cx: gateBez(g.x * c, mx, v.cx, e),
    cy: gateBez(g.y * c, my, v.cy, e),
    hd: gateAng(f, v.hd, gateEase((p - 0.25) / 0.75)),
    k,
    a: d ? 1 : Math.min(1, p * 4),
  };
}

/** 回隊中（中低倍率的圖示）：由路上滑進分隊並淡出 */
function gateInVis(u, c) {
  const g = gateIn(u);
  if (!g) return null;
  const p = (S.t - g.t) / g.d,
    e = gateEase(p),
    s = SPOT[u.si];
  return {
    cx: (g.x + (s.p[0] + 0.5 - g.x) * e) * c,
    cy: (g.y + (s.p[1] + 0.5 - g.y) * e) * c,
    hd: gateAng(g.hd, gateFace(s), gateEase(p * 1.6)),
    k: 1 - 0.45 * e,
    a: Math.min(1, (1 - p) * 2.5),
  };
}

/**
 * 回隊中（分隊俯視圖，已轉到分隊座標系，+y 朝道路）：開到門前轉正，再倒車入庫。畫在屋頂之前，車尾會被屋頂蓋住
 * @param {any} u @param {any} s 分隊 @param {number} a 分隊座標系角度 @param {number} c @param {number} bx 車位中心 @param {number} by 停妥後的車身中心 @param {number} L @param {number} W
 */
function gateInDraw(u, s, a, c, bx, by, L, W) {
  const g = gateIn(u);
  if (!g) return;
  const p = (S.t - g.t) / g.d;
  const rx = (g.x - s.p[0] - 0.5) * c,
    ry = (g.y - s.p[1] - 0.5) * c,
    ca = Math.cos(-a),
    sa = Math.sin(-a);
  const x0 = rx * ca - ry * sa,
    y0 = rx * sa + ry * ca;
  const e = gateEase(p),
    k = gateEase((p - 0.35) / 0.65);
  const [L0, W0] = gateRoadDim(u, c),
    Lk = L0 + (L - L0) * k,
    Wk = W0 + (W - W0) * k;
  ctx.save();
  ctx.translate(gateBez(x0, bx, bx, e), gateBez(y0, c, by, e));
  ctx.rotate(gateAng(g.hd - a, Math.PI / 2, gateEase(p / 0.55)));
  tacVeh(ctx, u, S.t, Lk, Wk, 0);
  // 中倍率的路上是簡化車輛：進門前淡出，換成車庫裡的細節造型
  if (c < SC_MAP && k < 1) {
    ctx.globalAlpha *= 1 - k;
    mapVehSimple(ctx, u, S.t, Lk, Wk, false, false, false);
  }
  ctx.restore();
}

/** 車庫各車位要畫哪一台：固定照優先序；不在編排內但正在出入的車，借用空車位 */
function gateBays(list, n, moving, home) {
  const bay = list.slice(0, n);
  for (const u of list.slice(n)) {
    if (!moving(u)) continue;
    let k = bay.findIndex((x) => !home(x));
    if (k < 0) k = bay.findLastIndex((x) => !moving(x));
    if (k >= 0) bay[k] = u;
  }
  return bay;
}
