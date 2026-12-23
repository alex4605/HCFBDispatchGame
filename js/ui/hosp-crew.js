// 急診俯視圖的到院流程：檢傷區換床、傳送員送往急診內科或外科；危急個案不停檢傷，直接推進急救室過床
'use strict';

/** 檢傷第 i 格：救護推床停的位置，空床在右手邊 @param {any} Q @param {number} i */
const hospLane = (Q, i) => ({ x: Q.lanes[i % 2][0], y: Q.lanes[i % 2][1] + (i >> 1) * 2.7 });
const HOSP_SPARE_DX = 1.05;

/** 這台車載的病人是不是直接進急救室 @param {any} u @param {any} bed hospBedFor 的結果 */
const hospRush = (u, bed) => !!bed.crit && !!bed.rs && !hospCath(u) && !(u.hpt && !u.hpt.length);

/** 兩點之間 @param {any} a @param {any} b @param {number} q */
const hospMix = (a, b, q) => ({ x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, a: a.a });

/**
 * 組員、推床、醫院空床與院內人員的位置（公尺）
 * st 救護推床、man 兩名救護員（第二位是駕駛）、bed 醫院的床、pat 換床途中的病人、staff 院內人員；solo 為床已放下、兩人各做各的
 * @param {any} u @param {any} a HOSP_AT 的紀錄 @param {any} car hospvCar 的結果 @param {any} L @param {any} Q @param {{ k: string, p: number }} s @param {number} t
 */
function hospCrew(u, a, car, L, Q, s, t) {
  const b0 = Math.max(0, a.bay),
    bed = hospBedFor(u, b0, Q),
    rush = hospRush(u, bed),
    lane = hospLane(Q, Math.max(0, a.slot)),
    up = -Math.PI / 2,
    tail = [car.x - Math.cos(car.hd) * 4, car.y - Math.sin(car.hd) * 4],
    // 精神專科只有一個出入口：先直直走完門禁再轉彎
    ym = Q.psy ? L.walk : L.hall.y + 4.7,
    rx = bed.x - 0.74,
    ry = bed.y + bed.h / 2 + 0.1;
  /** @type {any} */
  const w = { st: null, man: [], mv: false, solo: false, bed: null, pat: null, staff: [], ecg: null };
  const C = {
    w, car, L, Q, bed, rush, lane, ym, up, t, p: s.p, id: u.id % 40,
    load: !(u.hpt && !u.hpt.length), // 隨車支援的車推的是空床
    ecg: !!u.hpt && u.hpt.some((/** @type {any} */ x) => x.ecg), // 心臟主訴：換床後先做心電圖
    tail,
    inn: [[tail[0], L.hall.y - 1.1], [L.door, L.hall.y - 1.1], [L.door, L.hall.y - 0.3], [L.door, ym]],
    // 換床的兩端：救護推床 → 醫院的床
    from: rush ? { x: rx, y: ry, a: up } : { x: lane.x, y: lane.y, a: up },
    to: rush ? { x: bed.x + bed.w / 2, y: ry, a: up } : { x: lane.x + HOSP_SPARE_DX, y: lane.y, a: up },
    park: { x: Q.lanes[0][0] + 1 + (b0 % 3) * 2.5, y: L.walk - 0.9 + (b0 > 2 ? 1.8 : 0), a: 0 },
    desk: [Q.st.x + 1 + (b0 % 5) * 1.1, Q.rows[0].ay + 0.25],
  }; // prettier-ignore
  if (HOSP_CREW[s.k]) HOSP_CREW[s.k](C);
  return w;
}

const hospWalk = (/** @type {number[][]} */ pts, /** @type {number} */ q) => hospAlong(pts, Math.min(1, q), 0.6);

/** 走在路徑上的人 @param {number[][]} pts @param {number} q */
function hospWalker(pts, q) {
  const v = hospWalk(pts, q);
  return { x: v.x, y: v.y, a: v.hd, mv: q < 1 ? 1 : 0 };
}

/** 兩人一前一後推床；危急個案頭朝前進，進急救室後與病床同向 @param {any} C @param {any} v @param {number} pat */
function hospPush(C, v, pat) {
  const cx = Math.cos(v.hd) * 1.5,
    cy = Math.sin(v.hd) * 1.5;
  C.w.st = { x: v.x, y: v.y, a: v.hd + (C.rush ? Math.PI : 0), pat };
  C.w.man.push({ x: v.x - cx, y: v.y - cy, a: v.hd }, { x: v.x + cx, y: v.y + cy, a: v.hd });
  C.w.mv = true;
}

/** 各階段的畫面 @type {Record<string, (C: any) => void>} */
const HOSP_CREW = {
  off(C) {
    const { L, lane, ym } = C,
      end = C.rush ? [[L.door + 1.5, L.walk]] : [[lane.x, ym], [lane.x, lane.y]]; // prettier-ignore
    hospPush(C, hospWalk([C.tail, ...C.inn, ...end], C.p), C.load ? 1 : 0);
    if (!C.rush && C.load) C.w.bed = { ...C.to, pat: 0 };
  },
  tri(C) {
    const { w, L, p, rush, from, to, id, up } = C;
    if (rush) hospTeam(w, C.bed, id);
    if (rush && p < 0.5) {
      hospPush(C, hospWalk([[L.door + 1.5, L.walk], [from.x, L.walk], [from.x, from.y]], p / 0.5), 1); // prettier-ignore
      return;
    }
    // 換床：數一二三，把病人從救護推床移到醫院的床
    const p0 = C.ecg ? 0.12 : 0.5,
      near = p >= p0 && C.load,
      over = C.load && p >= p0 + 0.12;
    w.solo = p >= p0;
    w.st = { ...from, pat: C.load && !over ? 1 : 0 };
    if (over) w.pat = hospMix(from, to, gateEase(Math.min(1, (p - p0 - 0.12) / 0.3)));
    if (!near) w.man.push({ x: from.x, y: from.y + 1.5, a: up }, { x: from.x, y: from.y - 1.5, a: -up });
    else {
      w.man.push({ x: from.x - 0.62, y: from.y - 0.45, a: 0, lift: 1 });
      w.man.push(
        rush ? { x: from.x, y: from.y - 1.5, a: -up, lift: 1 } : { x: from.x - 0.62, y: from.y + 0.75, a: 0, lift: 1 },
      );
    }
    if (rush || !C.load) return;
    w.bed = { ...to, pat: 0 };
    w.staff.push([to.x + 0.85, to.y - 0.4, Math.PI, 'nurse', id, { pose: near ? 'hands' : '', clip: near ? 0 : 1 }]);
    w.staff.push([to.x, to.y + 1.55, up, 'porter', id, { pose: 'hands' }]);
    if (C.ecg && p > p0 + 0.42) w.ecg = { ...to, p: (p - p0 - 0.42) / (0.58 - p0) };
  },
  // 隨車的組員把空推床拉到旁邊放好，再到床邊跟醫師交班；駕駛回車上移車。同時傳送員把病人送去床位
  doc(C) {
    const { w, L, p, park, from, bed, to, t } = C,
      at = hospWayBed(bed, L)[0],
      p0 = [[from.x, from.y], [from.x, C.rush ? L.walk : C.ym]]; // prettier-ignore
    w.solo = true;
    if (p < 0.3) {
      const v = hospWalk([...p0, [park.x + 1.5, park.y], [park.x, park.y]], p / 0.3);
      w.st = { x: v.x, y: v.y, a: v.hd, pat: 0 };
      w.man.push({ x: v.x - Math.cos(v.hd) * 1.5, y: v.y - Math.sin(v.hd) * 1.5, a: v.hd, mv: 1, push: 1 });
      if (!C.car.mv) w.man.push(hospWalker([...p0, ...C.inn.slice(1).reverse(), [C.car.x, L.laneIn + 1.3]], p / 0.3));
    } else {
      w.st = { ...park, pat: 0 };
      const v = hospWalker([[park.x, park.y + 0.8], ...hospWayIn(bed, L, park.x)], (p - 0.3) / 0.45);
      w.man.push(v.mv ? v : { x: at[0] - 0.7, y: at[1], a: 0 });
    }
    if (C.rush || !C.load) return;
    if (p >= HOSP_VIEW_BED) {
      hospPorterBack(C, 0);
      return;
    }
    const v = hospWalk([[to.x, to.y], ...hospWayIn(bed, L, to.x)], p / 0.68),
      g = { x: v.x, y: v.y, a: v.hd + Math.PI },
      q = Math.max(0, (p - 0.68) / (HOSP_VIEW_BED - 0.68));
    w.bed = { ...g, pat: q ? 0 : 1 };
    if (q) w.pat = hospMix(g, { x: bed.x + bed.w / 2, y: bed.y + bed.h / 2 }, q);
    w.staff.push([v.x - Math.cos(v.hd) * 1.5, v.y - Math.sin(v.hd) * 1.5, v.hd, 'porter', C.id, { pose: 'hands', step: q ? 0 : hospStep(t) }]); // prettier-ignore
  },
  sign(C) {
    const { w, L, p, desk, bed } = C,
      v = hospWalker([...hospWayBed(bed, L), [L.ex, desk[1]], desk], p / 0.45);
    w.solo = true;
    w.man.push(v.mv ? v : { x: desk[0], y: desk[1], a: Math.PI / 2, clip: 1, mv: 0 });
    w.st = { ...C.park, pat: 0 };
    if (!C.rush && C.load) hospPorterBack(C, p / 0.7);
  },
  // 走回檢傷旁拿推床，兩人一起推回車上
  end(C) {
    const { w, L, p, park, desk } = C;
    if (p < 0.45) {
      w.st = { ...park, pat: 0 };
      w.man.push(hospWalker([desk, [L.ex, desk[1]], [L.ex, L.walk], [park.x, L.walk]], p / 0.45));
    } else if (p < 0.95)
      hospPush(C, hospWalk([[park.x, park.y], [L.door + 1, L.walk], ...C.inn.slice().reverse(), C.tail], (p - 0.45) / 0.5), 0); // prettier-ignore
  },
};

/** 病人換到觀察床的時刻（交班階段的比例） */
const HOSP_VIEW_BED = 0.76;

/** 急救室裡等著接手的醫師與護理師 @param {any} w @param {any} bed @param {number} id */
function hospTeam(w, bed, id) {
  const x = bed.x + bed.w + 0.6;
  w.staff.push([x, bed.y + 0.4, Math.PI, 'scrub', id, { pose: 'hands' }]);
  w.staff.push([x, bed.y + 1.4, Math.PI, 'nurse', id + 1, { pose: 'hands' }]);
}

/** 傳送員把空床拉回檢傷區；人在前面，還沒出發時面向病床 @param {any} C @param {number} q */
function hospPorterBack(C, q) {
  if (q >= 1) return;
  const { to, L } = C,
    v = hospAlong([[to.x, to.y], ...hospWayIn(C.bed, L, to.x)].reverse(), q, 0.6),
    x = v.x + Math.cos(v.hd) * 1.5,
    y = v.y + Math.sin(v.hd) * 1.5;
  C.w.bed = { x: v.x, y: v.y, a: v.hd, pat: 0 };
  C.w.staff.push(q ? [x, y, v.hd, 'porter', C.id, { step: hospStep(C.t) }] : [x, y, v.hd + Math.PI, 'porter', C.id, { pose: 'hands' }]); // prettier-ignore
}

/** 車上這位病人的編號：到院後與床上是同一個人 @param {any} u */
const hospPtId = (u) => ((S.hospPt || []).find((x) => x.u === u.id) || { n: u.id }).n;

/** 畫出一組：救護推床、醫院的床、病人、組員與院內人員 @param {any} G @param {any} u @param {any} w */
function hospCrewDraw(G, u, w) {
  const crit = hospCrit(u),
    id = hospPtId(u);
  if (w.bed) hospCot(G, w.bed, crit, '#7fa8bd', id);
  if (w.st) hospCot(G, w.st, crit, undefined, id);
  if (w.pat) hospPatient(G, w.pat, crit, id, 1);
  if (w.ecg) hospEcgOn(G, w.ecg);
  for (const s of w.staff) G.staff(...s);
  w.man.forEach((/** @type {any} */ q, /** @type {number} */ i) => {
    const mv = q.mv !== undefined ? !!q.mv : w.mv && !w.solo;
    hospEmsMan(G, u, q, i, mv, !!q.push || !!q.lift || (!!w.st && !w.solo && !i));
  });
}

/** 檢傷區：地面標線、沒人用的空床與等著推床的傳送員 @param {any} G @param {any} L @param {any} Q @param {ReadonlyArray<{ u: any, a: any, s: any }>} crews @returns {number[] | null} 傳送員的位置 */
function hospTriage(G, L, Q, crews) {
  const y = L.hall.y,
    x0 = Q.lanes[0][0] - 0.75;
  G.R(x0, y + 0.3, Q.lanes[1][0] + HOSP_SPARE_DX + 0.75 - x0, 3.6, 'rgba(233,161,59,.16)');
  const used = new Set(),
    busy = crews.some((c) => ['tri', 'doc'].includes(c.s.k) && !(c.u.hpt && !c.u.hpt.length) && !hospCrit(c.u));
  for (const { u, a, s } of crews)
    if (['off', 'tri', 'doc'].includes(s.k) || (s.k === 'sign' && s.p < 0.7))
      if (!hospRush(u, hospBedFor(u, Math.max(0, a.bay), Q))) used.add(Math.max(0, a.slot) % 2);
  for (let i = 0; i < 2; i++) {
    const l = hospLane(Q, i);
    if (!used.has(i)) hospCot(G, { x: l.x + HOSP_SPARE_DX, y: l.y, a: -Math.PI / 2, pat: 0 }, false, '#7fa8bd');
  }
  if (busy) return null;
  const at = [Q.lanes[1][0] + HOSP_SPARE_DX + 0.95, y + 3.3];
  G.staff(at[0], at[1], Math.PI, 'porter', 2, {});
  return at;
}
