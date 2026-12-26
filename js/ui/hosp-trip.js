// 傳送員把剛換床的病人由檢傷區推到床位，再把空床拉回來；路多長就走多久，不跟著救護車的交接進度
// 只讀 S.hospPt 的出發時刻（go），不寫狀態
'use strict';

/** 院內走路的速度（公尺／秒）；推病床的人走得快一點，但不用跑的 */
const HOSP_WALK = 2;
/** 過床花幾秒 */
const HOSP_TRIP_LIFT = 2.4;
/** 病人在檢傷哪一格換床（畫交接組員時記下） @type {WeakMap<object, number>} */
const HOSP_TRIP_LANE = new WeakMap();

/**
 * 這位病人推去床位的進度：e 已出發幾秒，t1 到床邊、t2 過完床、t3 空床拉回檢傷。直接推進急救室的沒有這一段，回傳 null
 * @param {any} p S.hospPt 的一筆 @param {any} b 目的床位 @param {any} Q
 */
function hospTripAt(p, b, Q) {
  if (p.go === undefined || p.rush || !b) return null;
  const i = HOSP_TRIP_LANE.get(p) || 0,
    to = hospLane(Q, i),
    x = to.x + HOSP_SPARE_DX,
    pts = [[x, to.y], ...hospWayIn(b, Q, x)],
    t1 = hospLen(pts) / HOSP_WALK,
    // 戰略快轉時動畫跟著拉長，但不超過病人待在這一站的時間
    k = Math.max(0.2, Math.min(gateRate, ((p.pl[0][1] - p.go) * 0.8) / (t1 + HOSP_TRIP_LIFT)));
  return { e: hospPace(p.key || p, p.go, k), t1, t2: t1 + HOSP_TRIP_LIFT, t3: t1 * 1.8 + HOSP_TRIP_LIFT, pts, i };
}

/**
 * 現在還在路上的病床：bed 醫院的床、pat 正在過床的病人、man 傳送員
 * @param {any} P hospvPlan @param {number} hi @param {ReadonlyArray<{ u: any, a: any, s: any }>} crews
 */
function hospTrips(P, hi, crews) {
  const { Q } = P,
    out = /** @type {{ i: number, p: any, bed: any, pat: any, man: number[], mv: number }[]} */ ([]);
  const add = (/** @type {any} */ p, /** @type {any} */ b) => {
    const v = hospTripAt(p, b, Q);
    if (!v || v.e < 0 || v.e >= v.t3) return;
    const back = v.e >= v.t2,
      w = hospAlong(v.pts, back ? 1 - (v.e - v.t2) / (v.t3 - v.t2) : Math.min(1, v.e / v.t1), 0.6),
      q = gateEase(Math.max(0, Math.min(1, (v.e - v.t1) / HOSP_TRIP_LIFT))),
      cx = Math.cos(w.hd) * 1.5,
      cy = Math.sin(w.hd) * 1.5,
      bed = { x: w.x, y: w.y, a: w.hd + Math.PI, pat: q ? 0 : 1 };
    // 人一直在床的同一頭：去的時候在後面推，回來時在前面拉
    out.push({
      i: v.i,
      p,
      bed,
      pat: q && !back ? hospMix(bed, { x: b.x + b.w / 2, y: b.y + b.h / 2 }, q) : null,
      man: [w.x - cx, w.y - cy, back ? w.hd + Math.PI : w.hd],
      mv: v.e < v.t1 || back ? 1 : 0,
    });
  };
  for (const p of S.hospPt || []) if (p.h === hi) add(p, hospBedAt(p, p.pl[0][0], Q));
  // 沒有紀錄的（演訓）：依交接進度推算
  for (const { u, a, s } of crews) {
    if (s.k === 'clean' || (u.hpt && !u.hpt.length) || (S.hospPt || []).some((p) => p.u === u.id)) continue;
    const go = S.t - s.el + s.t0.doc,
      v = { key: u, n: u.id, c: hospCrit(u) ? 1 : 0, go, pl: [['ed', go + 999]] };
    HOSP_TRIP_LANE.set(v, Math.max(0, a.slot));
    const b = hospBedFor(u, Math.max(0, a.bay), Q);
    if (!hospRush(u, b)) add(v, b.src);
  }
  return out;
}

/** 畫出推送中的病床 @param {any} G @param {ReturnType<typeof hospTrips>} L @param {number} t */
function hospTripDraw(G, L, t) {
  for (const v of L) {
    hospCot(G, v.bed, !!v.p.c, '#7fa8bd', v.p.n);
    if (v.pat) hospPatient(G, v.pat, !!v.p.c, v.p.n, 1);
    G.staff(v.man[0], v.man[1], v.man[2], 'porter', v.p.n % 40, { pose: 'hands', step: v.mv ? hospStep(t) : 0 });
  }
}
