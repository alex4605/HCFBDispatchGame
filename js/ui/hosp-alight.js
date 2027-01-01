// 急診俯視圖的下車：駕駛由駕駛座下車繞到車尾、救護員跟著推床由後門出來、親友由副駕駛座下車到候診區等、戒護員警跟在推床後面
// 有戒護的個案，後面跟一台鳴笛的警車，到達後直接由右端轉進停車場。只讀狀態，不影響交接時間
'use strict';

/** 下車花多久：送病人進去這一段的不到五分之一，最多 1.1 秒 @param {Record<string, number>} t0 hospStarts 的結果 */
const hospAlightT = (t0) => Math.min(1.1, (t0.tri - t0.off) * 0.18);

/** 駕駛在畫面上方（-1）還是下方（1）：車頭朝右時駕駛座在上方，左右相反的醫院在下方 @param {any} Q */
const hospDrvSide = (Q) => (Q.st0.mir ? 1 : -1);

/** 駕駛下車後沿車身走到車尾，再跟著推床走到門口 @param {any} C @param {number} e 下車後幾秒 @param {number} avail */
function hospAlightDrv(C, e, avail) {
  const { car, L, tail } = C,
    y = car.y + hospDrvSide(C.Q) * 1.5;
  return hospGo([[car.x + 1.5, car.y + hospDrvSide(C.Q) * 1.15], [car.x + 1.4, y], [tail[0] + 1, y], [tail[0] - 0.6, y], [L.door + 1, L.hall.y - 1.2]], e, avail); // prettier-ignore
}

/**
 * 推床滑出後門：還在車裡的部分不畫（w.cut 是車尾的位置）。走出車外之後由 hospCrewIn 接手
 * @param {any} C @param {number} q 下車的進度 @param {number} a1 接下來要走的方向
 */
function hospAlightOut(C, q, a1) {
  const { w, tail, car } = C,
    k = gateEase(hosp01((q - 0.2) / 0.8)),
    r = hosp01((q - 0.7) / 0.3),
    a = Math.PI + (a1 - Math.PI) * r,
    x = car.x - 0.6 + (tail[0] - car.x + 0.6) * k;
  w.st = { x, y: tail[1], a: a + (C.rush ? Math.PI : 0), pat: C.load ? 1 : 0 };
  w.man[0] = { x: x - Math.cos(a) * 1.5, y: tail[1] - Math.sin(a) * 1.5, a, mv: q > 0.2 ? 1 : 0 };
  w.cut = car.x - 2.95;
}

/** 親友由哪裡下車 @type {WeakMap<object, number[]>} */
const HOSP_KIN_FROM = new WeakMap();

/** 親友在候診區等的位置 @param {any} L @param {any} p */
const hospKinSpot = (L, p) => [L.hall.x + 2.35 - (p.n % 2) * 1, L.hall.y + 5.35];

/** 陪同的親友現在在哪裡：由副駕駛座下車，走進大門到候診區等；病人還在急診就一直在 @param {any} P @param {number} hi @param {ReadonlyArray<{ u: any, a: any, s: any, p: any }>} crews */
function hospKinNow(P, hi, crews) {
  const { L, Q } = P,
    out = /** @type {any[]} */ ([]);
  for (const p of S.hospPt || []) {
    if (p.h !== hi || !p.kin || !hospPtCur(p)) continue;
    const c = crews.find((x) => x.u.id === p.u);
    if (c && c.s.k === 'arr') continue;
    if (c && c.s.k === 'off') HOSP_KIN_FROM.set(p, [c.p.x, c.p.y]);
    const at = HOSP_KIN_FROM.get(p),
      to = hospKinSpot(L, p),
      // 沒看到下車的（剛打開畫面）已經坐在候診區
      e = at && c ? c.s.el - c.s.t0.off - 0.5 : 99,
      side = -hospDrvSide(Q),
      f = at || [0, 0],
      v = hospGo([[f[0] + 1.5, f[1] + side * 1.15], [f[0] + 1.4, f[1] + side * 1.35], [f[0] - 3.6, f[1] + side * 1.35], [L.door - 0.7, L.hall.y - 1], [L.door - 0.7, L.hall.y + 5.35], to], e, 99); // prettier-ignore
    if (e < 0) continue;
    out.push({ ...v, p });
  }
  return out;
}

/** @param {any} G @param {any[]} L hospKinNow 的結果 */
function hospKinDraw(G, L) {
  for (const v of L)
    G.civ(v.x, v.y, v.mv ? v.a : -Math.PI / 2, v.p.n + 57, {
      fem: v.p.kin.fem,
      old: v.p.kin.old,
      teen: 0,
      walk: v.mv ? hospStep(S.t) : 0,
      arms: v.mv ? '' : 'hands',
    });
}

/** 員警 @param {any} G @param {{ x: number, y: number, a: number, mv: number }} v */
const hospCop = (G, v) =>
  G.fig(v.x, v.y, v.a, (/** @type {any} */ g, /** @type {number} */ r) =>
    tacRtfOfficer(g, 'patrol', r, { step: v.mv ? hospStep(S.t, 1) : 0, gun: null }),
  );

/** 員警在檢傷旁等換床時站的位置 @type {WeakMap<object, number[]>} */
const HOSP_COP_FROM = new WeakMap();

/** 沿路線走在推床後面 d 公尺 @param {number[][]} pts @param {number} q 推床走了幾成 @param {number} d @param {number} mv */
function hospBehind(pts, q, d, mv) {
  const len = hospLen(pts),
    v = hospAlong(pts, Math.max(0, q - d / len), 0.6);
  return { x: v.x, y: v.y, a: v.hd, mv };
}

/**
 * 戒護的員警現在在哪裡：跟著推床進門、在檢傷旁等換床、跟到床位，之後站在床邊
 * @param {any} P @param {number} hi @param {ReadonlyArray<{ u: any, a: any, s: any, p: any }>} crews @param {(loc: string) => number[][] | null} room
 */
function hospCopNow(P, hi, crews, room) {
  const { L, Q } = P,
    out = /** @type {any[]} */ ([]);
  for (const { p, loc, t0, i } of hospPts(hi)) {
    if (!p.cop) continue;
    const c = crews.find((x) => x.u.id === p.u),
      b = hospBedAt(p, loc, Q);
    if (c && c.s.k === 'arr') continue;
    if (c && (c.s.k === 'off' || c.s.k === 'tri') && S.t < p.go) {
      const w = hospCrew(c.u, c.a, c.p, L, Q, c.s),
        v = w.copAt;
      if (v) HOSP_COP_FROM.set(p, [v.x, v.y]);
      // 還在車裡的不畫
      if (v && !(w.cut !== undefined && v.x > w.cut)) out.push(v);
      continue;
    }
    if (i) {
      const q = hospMoveP({ p, i, t0 });
      if (q < 1) {
        const way = (/** @type {string} */ at) => room(at) || hospWayBed(hospBedAt(p, at, Q), L);
        out.push(hospBehind([...way(p.pl[i - 1][0]), ...way(loc).reverse()], gateEase(q), 3, 1));
        continue;
      }
    }
    if (!b) continue;
    const v = i ? null : hospTripAt(p, b, Q),
      // 床的左側；急救室的右側有醫護
      side = { x: b.x - 0.42, y: b.y + (b.up ? 0.9 : 1.5), a: 0, mv: 0 };
    if (v && v.e < v.t1) {
      // 由等換床的位置走到病床後面，再一起走
      const z = hospBehind(v.pts, hosp01(v.e / v.t1), 2.9, 1),
        f = HOSP_COP_FROM.get(p) || [z.x, z.y],
        k = gateEase(hosp01(v.e / Math.min(2, v.t1)));
      out.push({ ...z, x: f[0] + (z.x - f[0]) * k, y: f[1] + (z.y - f[1]) * k });
    } else if (v && v.e < v.t1 + 1.5) {
      const z = hospBehind(v.pts, 1, 2.9, 1),
        k = (v.e - v.t1) / 1.5;
      out.push({ x: z.x + (side.x - z.x) * k, y: z.y + (side.y - z.y) * k, a: z.a, mv: 1 });
    } else out.push(side);
  }
  return out;
}

const HOSPV_POL_Y = 7.15; // 警車走外側車道，從停著的救護車旁邊過去
const HOSPV_POL_T = [0.9, 5.6]; // 到院後第幾秒進畫面、走多久

/** 跟在後面的警車：進車道後不停，直接往右端的停車場開；不在畫面上是 null @param {any} s hospStage 的結果 */
function hospvPolCar(s) {
  const q = (s.el - HOSPV_POL_T[0]) / HOSPV_POL_T[1];
  if (q <= 0 || q >= 1) return null;
  return { ...hospAlong([[-4, 9.4], [1, 9.2], [5, HOSPV_POL_Y], [HOSPV_W + 4, HOSPV_POL_Y]], q, 1.8), mv: 1 }; // prettier-ignore
}

/** 右端的停車場指標與正在經過的警車 @param {any} G @param {ReadonlyArray<{ u: any, s: any }>} crews */
function hospvPolice(G, crews) {
  const { g, m } = G,
    on = crews.filter((c) => c.u.hpt && c.u.hpt.some((/** @type {any} */ p) => p.cop));
  G.T(G.st.mir ? '← P 停車場' : 'P 停車場 →', HOSPV_W - 2.7, 6.75, 0.85, 'rgba(147,197,253,.85)', 700);
  for (const { u, s } of on) {
    const p = hospvPolCar(s);
    if (!p) continue;
    g.save();
    g.translate(G.X(p.x), G.Y(p.y));
    g.rotate(G.st.mir ? Math.PI - p.hd : p.hd);
    mapPolCar(g, 4.7 * m, 1.85 * m, u.id, true);
    g.restore();
  }
}
