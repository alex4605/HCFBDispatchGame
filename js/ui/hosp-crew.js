// 急診俯視圖的到院流程：檢傷區換床、傳送員送往急診內科或外傷；危急個案不停檢傷，直接推進急救室過床
// 只供右欄的急診俯視圖使用；大地圖用 hospCrew 的概略版本
'use strict';

/** 檢傷第 i 格：救護推床停的位置，空床在右手邊 @param {any} Q @param {number} i */
const hospLane = (Q, i) => ({ x: Q.lanes[i % 2][0], y: Q.lanes[i % 2][1] + (i >> 1) * 2.7 });
const HOSP_SPARE_DX = 1.05;

/** 這台車載的病人是不是直接進急救室 @param {any} u @param {any} bed hospBedFor 的結果 */
const hospRush = (u, bed) => !!bed.crit && !!bed.up && !(u.hpt && !u.hpt.length);

/** 兩點之間 @param {any} a @param {any} b @param {number} q */
const hospMix = (a, b, q) => ({ x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q, a: a.a });

/**
 * 組員、推床、醫院空床與院內人員的位置（公尺）
 * @param {any} u @param {any} a @param {any} car @param {any} L @param {any} Q @param {{ k: string, p: number }} s @param {number} t
 */
function hospCrewView(u, a, car, L, Q, s, t) {
  const bed = hospBedFor(u, Math.max(0, a.bay), Q),
    b0 = Math.max(0, a.bay),
    rush = hospRush(u, bed),
    load = !(u.hpt && !u.hpt.length),
    lane = hospLane(Q, Math.max(0, a.slot)),
    id = u.id % 40,
    park = { x: Q.sign.x - 1.8 - (b0 >> 2) * 2.3, y: L.walk + 1 - (b0 % 4) * 0.85, a: 0 };
  /** @type {any} */
  const w = { st: null, man: [], mv: false, solo: false, bed: null, pat: null, staff: [] };
  const walk = (/** @type {number[][]} */ pts, /** @type {number} */ q) => hospAlong(pts, Math.min(1, q), 0.6);
  const man = (/** @type {number[][]} */ pts, /** @type {number} */ q) => {
    const v = walk(pts, q);
    return { x: v.x, y: v.y, a: v.hd, mv: q < 1 ? 1 : 0 };
  };
  // 兩人一前一後推床；危急個案頭朝前進，進急救室後與病床同向
  const push = (/** @type {any} */ v, /** @type {number} */ pat) => {
    const cx = Math.cos(v.hd) * 1.5,
      cy = Math.sin(v.hd) * 1.5;
    w.st = { x: v.x, y: v.y, a: v.hd + (rush ? Math.PI : 0), pat };
    w.man.push({ x: v.x - cx, y: v.y - cy, a: v.hd }, { x: v.x + cx, y: v.y + cy, a: v.hd });
    w.mv = true;
  };
  const tail = [car.x - Math.cos(car.hd) * 4, car.y - Math.sin(car.hd) * 4],
    door = [L.door, L.hall.y - 0.3],
    ym = Q.psy ? L.walk : L.hall.y + 4.7,
    inn = [[tail[0], L.hall.y - 1.2], [L.door, L.hall.y - 1.2], door, [L.door, ym]], // prettier-ignore
    rx = bed.x - 0.74,
    ry = bed.y + bed.h / 2 + 0.1,
    up = -Math.PI / 2;
  // 換床的兩端：救護推床 → 醫院的床
  const from = rush ? { x: rx, y: ry, a: Math.PI / 2 } : { x: lane.x, y: lane.y, a: up },
    to = rush ? { x: bed.x + bed.w / 2, y: ry, a: Math.PI / 2 } : { x: lane.x + HOSP_SPARE_DX, y: lane.y, a: up };

  if (s.k === 'off') {
    push(walk([tail, ...inn, ...(rush ? [[L.door + 1.5, L.walk]] : [[lane.x, ym], [lane.x, lane.y]])], s.p), load ? 1 : 0); // prettier-ignore
    if (!rush && load) w.bed = { ...to, pat: 0 };
  } else if (s.k === 'tri') {
    if (rush && s.p < 0.5) {
      push(walk([[L.door + 1.5, L.walk], [rx, L.walk], [rx, ry]], s.p / 0.5), 1); // prettier-ignore
      hospTeam(w, bed, id);
      return w;
    }
    // 換床：數一二三，把病人從救護推床移到醫院的床
    const q = load ? gateEase(Math.max(0, Math.min(1, (s.p - 0.62) / 0.3))) : 0;
    w.st = { ...from, pat: load && s.p < 0.62 ? 1 : 0 };
    if (load && s.p >= 0.62) w.pat = hospMix(from, to, q);
    w.solo = s.p >= 0.5;
    const near = s.p >= 0.5 && load;
    w.man.push(
      near ? { x: from.x - 0.62, y: from.y - 0.45, a: 0, lift: 1 } : { x: from.x, y: from.y + 1.5, a: up },
      near ? { x: from.x - (rush ? 0 : 0.62), y: from.y + (rush ? 1.5 : 0.75), a: rush ? up : 0, lift: 1 } : { x: from.x, y: from.y - 1.5, a: -up }, // prettier-ignore
    );
    if (rush) hospTeam(w, bed, id);
    else if (load) {
      w.bed = { ...to, pat: 0 };
      w.staff.push([to.x + 0.85, to.y - 0.4, Math.PI, 'nurse', id, { pose: near ? 'hands' : '', clip: near ? 0 : 1 }]);
      w.staff.push([to.x, to.y + 1.55, up, 'porter', id, { pose: 'hands' }]);
    }
  } else if (s.k === 'doc') {
    // 隨車的組員把空推床拉到旁邊放好，再到床邊跟醫師交班；駕駛回車上移車
    const way = hospWayBed(bed, L, Q),
      at = way[0],
      p0 = rush ? [[rx, ry], [rx, L.walk]] : [[lane.x, lane.y], [lane.x, ym]]; // prettier-ignore
    if (s.p < 0.3) {
      const v = walk([...p0, [park.x + 1.5, park.y], [park.x, park.y]], s.p / 0.3);
      w.st = { x: v.x, y: v.y, a: v.hd, pat: 0 };
      w.man.push({ x: v.x - Math.cos(v.hd) * 1.5, y: v.y - Math.sin(v.hd) * 1.5, a: v.hd, mv: 1, push: 1 });
      if (!car.mv) w.man.push(man([...p0, ...inn.slice(1).reverse(), [car.x, L.laneIn + 1.6]], s.p / 0.3));
    } else {
      w.st = { ...park, pat: 0 };
      const v = man([[park.x, park.y + 0.8], [park.x, L.walk], ...way.slice().reverse()], (s.p - 0.3) / 0.4);
      w.man.push(v.mv ? v : { x: at[0] - 0.7, y: at[1], a: 0 });
    }
    w.solo = true;
    if (!rush && load) {
      if (s.p < HOSP_VIEW_BED) {
        // 傳送員推著病人過去，頭朝前進方向
        const v = walk([[to.x, to.y], [to.x, L.walk], ...way.slice().reverse()], s.p / 0.68); // prettier-ignore
        const g = { x: v.x, y: v.y, a: v.hd + Math.PI },
          q = Math.max(0, (s.p - 0.68) / (HOSP_VIEW_BED - 0.68));
        w.bed = { ...g, pat: q ? 0 : 1 };
        if (q) w.pat = hospMix(g, { x: bed.x + bed.w / 2, y: bed.y + bed.h / 2 }, q);
        w.staff.push([v.x - Math.cos(v.hd) * 1.5, v.y - Math.sin(v.hd) * 1.5, v.hd, 'porter', id, { pose: 'hands', step: q ? 0 : hospStep(t) }]); // prettier-ignore
      } else hospPorterBack(w, at, id, way, to, L, 0, t);
    }
  } else {
    const o = hospCrew(u, a, car, L, Q, s);
    Object.assign(w, o);
    if (s.k === 'sign' && !rush && load) hospPorterBack(w, null, id, hospWayBed(bed, L, Q), to, L, s.p / 0.7, t);
  }
  return w;
}

/** 病人換到觀察床的時刻（交班階段的比例） */
const HOSP_VIEW_BED = 0.76;

/** 急救室裡等著接手的醫師與護理師 @param {any} w @param {any} bed @param {number} id */
function hospTeam(w, bed, id) {
  const x = bed.x + bed.w + 0.6;
  w.staff.push([x, bed.y + 1.5, Math.PI, 'scrub', id, { pose: 'hands' }]);
  w.staff.push([x, bed.y + 2.5, Math.PI, 'nurse', id + 1, { pose: 'hands' }]);
}

/** 傳送員把空床推回檢傷區 @param {any} w @param {number[] | null} at @param {number} id @param {number[][]} way @param {any} to @param {any} L @param {number} q @param {number} t */
function hospPorterBack(w, at, id, way, to, L, q, t) {
  if (q >= 1) return;
  const v = hospAlong([...way, [to.x, L.walk], [to.x, to.y]], q, 0.6);
  w.bed = { x: v.x, y: v.y, a: v.hd, pat: 0 };
  // 空床用拉的，人在前面；還沒出發時面向病床
  const k = at ? 0 : 1;
  w.staff.push([v.x + Math.cos(v.hd) * 1.5, v.y + Math.sin(v.hd) * 1.5, v.hd + (at ? Math.PI : 0), 'porter', id, { pose: at ? 'hands' : '', step: k * hospStep(t) }]); // prettier-ignore
}

/** 畫出一組：救護推床、醫院的床、病人、組員與院內人員 @param {any} G @param {CanvasRenderingContext2D} g @param {any} u @param {any} w */
function hospCrewViewDraw(G, g, u, w) {
  const crit = hospCrit(u);
  if (w.bed) hospCot(G, g, w.bed, crit, '#7fa8bd');
  if (w.st) hospCot(G, g, w.st, crit);
  if (w.pat) hospPatient(G, g, w.pat, crit);
  for (const s of w.staff) G.staff(...s);
  w.man.forEach((/** @type {any} */ q, /** @type {number} */ i) => {
    const mv = q.mv !== undefined ? !!q.mv : w.mv && !w.solo;
    hospEmsMan(G, u, q, i, mv, !!q.push || !!q.lift || (!!w.st && !w.solo && !i));
  });
}

/** 檢傷區：地面標線、沒人用的空床與等著推床的傳送員 @param {any} G @param {CanvasRenderingContext2D} g @param {any} L @param {any} Q @param {ReadonlyArray<{ u: any, a: any, s: any }>} crews @returns {number[] | null} 傳送員的位置 */
function hospTriage(G, g, L, Q, crews) {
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
    if (!used.has(i)) hospCot(G, g, { x: l.x + HOSP_SPARE_DX, y: l.y, a: -Math.PI / 2, pat: 0 }, false, '#7fa8bd');
  }
  if (busy) return null;
  const at = [Q.lanes[1][0] + HOSP_SPARE_DX + 0.95, y + 3.3];
  G.staff(at[0], at[1], Math.PI, 'porter', 2, {});
  return at;
}
