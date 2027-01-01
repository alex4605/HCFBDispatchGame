// 急診俯視圖的事件演出：119 通報時護理站接電話、心肌梗塞確診後醫局打給心導管室、心臟科醫師趕到、特搜醫療組來接人、出勤請求電話
// 純畫面：什麼時候發生由車輛與病人資料決定，不寫狀態、不用亂數
'use strict';

const HOSP_CALL_SAY = 2.8; // 電話中每一句的秒數
/** 每通電話開始的時刻；以「這一趟的病人清單」或「這位病人」為鍵，同一件事只打一次 @type {WeakMap<object, number>} */
const HOSP_CALL = new WeakMap();

/** 一通電話講到哪一句；講完回傳 null @param {object} key @param {number} t @param {string[]} lines @param {WeakMap<object, number>} [book] */
function hospCallNow(key, t, lines, book = HOSP_CALL) {
  let t0 = book.get(key);
  if (t0 === undefined || t < t0) book.set(key, (t0 = t));
  const i = Math.floor((t - t0) / HOSP_CALL_SAY),
    e = (t - t0) % HOSP_CALL_SAY;
  return i < lines.length ? { i, s: lines[i], a: Math.min(1, e / 0.2, (HOSP_CALL_SAY - e) / 0.3) } : null;
}

/** 出勤請求的電話，以案件為鍵；同一案可能各請一次 Doctor Car 與特搜醫療組，分開記 */
const HOSP_CALL_DC = new WeakMap(),
  HOSP_CALL_MED = new WeakMap();

/** 消防局來電請求出勤：Doctor Car 出動，或特搜醫療組要來接人 @param {number} hi @param {number} t @param {any} E */
function hospReqCall(hi, t, E) {
  if (hospDocRun(hi) >= 0) {
    const inc = S.emsDc && findInc(S.emsDc.busy[hi]);
    if (!inc) return null;
    const why = inc.pm && inc.pm.ohca ? '到院前心跳停止' : (KIND[inc.k] || {}).trap ? '有人受困' : '現場有危急傷病患';
    const c = hospCallNow(inc, t, [E.name + '急診您好。', '消防局請求 Doctor Car 出勤，' + why + '。', '好，馬上出發！', 'Doctor Car 出勤！背包帶著！'], HOSP_CALL_DC); // prettier-ignore
    if (c) return c;
  }
  const u = S.units.find((x) => x.docH === hi && x.st === 'go'),
    inc = u && findInc(u.inc);
  return inc
    ? hospCallNow(inc, t, [E.name + '急診您好。', '特搜醫療組要出勤，醫師、護理師各一位。', '好，換好救助服在門口等！', '特搜要出勤，醫療組包帶著！'], HOSP_CALL_MED) // prettier-ignore
    : null;
}

/** 有危急或高級救護的車正在送來：護理站接到 119 通報 @param {number} hi @param {number} t @param {any} E */
function hospAlsCall(hi, t, E) {
  for (const u of hospvUnits(hi).way) {
    if (!u.hpt || !u.hpt.length || !(hospCrit(u) || u.mode === 'ALS')) continue;
    const nm = hospPtName(hospMainPt(u));
    const c = hospCallNow(u.hpt, t, [E.name + '急診您好。', '好。……好。', '等等 119 會送' + nm + '過來。', u.hpt.some((/** @type {any} */ x) => x.c) ? '好，急救室我先準備。' : '好，我留一床。']); // prettier-ignore
    if (c) return c;
  }
  return null;
}

/** 心電圖確定是心肌梗塞：醫局的醫師打給心導管室；沒有心導管室的醫院聯絡轉院 @param {number} hi @param {number} t @param {any} E */
function hospCathCall(hi, t, E) {
  for (const p of S.hospPt || []) {
    if (p.h !== hi || p.d !== 'cath' || !p.c) continue;
    const dt = S.t - p.t;
    if (dt < 0.42 * (p.T || 10) || dt > 25) continue;
    const c = hospCallNow(
      p,
      t,
      E.cathCap
        ? ['心導管室嗎？您好，我這邊是急診。', '一位心肌梗塞，心電圖 ST 上升。', '好，麻煩準備，等一下推過去。']
        : ['您好，我這邊是' + E.name + '急診。', '一位心肌梗塞，我們沒有心導管室。', '好，穩定後馬上轉過去。'],
    );
    if (c) return c;
  }
  return null;
}

/** 電話演出：畫出拿話筒的人，回傳要說的話 @param {any} G @param {any} P @param {number} hi @param {number} t @param {any} E @param {number[][]} duty 醫局裡的人 */
function hospCalls(G, P, hi, t, E, duty) {
  const out = /** @type {any[]} */ ([]),
    { Q } = P,
    a = hospReqCall(hi, t, E) || hospAlsCall(hi, t, E),
    b = duty[0] && hospCathCall(hi, t, E);
  if (a) {
    // 前三句是接電話的護理師，最後一句是旁邊的同事
    const x = Q.st.x + 2.2 + (a.i > 2 ? 1.7 : 0);
    if (a.i < 3) G.staff(Q.st.x + 2.2, Q.st.y + 1.3, -Math.PI / 2, 'nurse', 4, { tel: 1 });
    out.push({ x: G.X(x), y: G.Y(Q.st.y + 1.3), s: a.s, a: a.a });
  }
  if (b) {
    G.staff(duty[0][0], duty[0][1], -Math.PI / 2, 'doc', hi * 5 + 2, { tel: 1 });
    out.push({ x: G.X(duty[0][0]), y: G.Y(duty[0][1]), s: b.s, a: b.a });
  }
  return out;
}

/** 心臟科醫師：一位從院外直接跑進心導管室著裝，一位先到急救室看病人再跟過去 @param {any} G @param {any} P @param {number} hi @param {number} t @param {HospSay} say */
function hospCathTeam(G, P, hi, t, say) {
  const { L, Q } = P,
    room = P.rooms.find((/** @type {any} */ r) => r.n === '心導管室');
  if (!room) return;
  for (const p of S.hospPt || []) {
    if (p.h !== hi || p.d !== 'cath' || p.pl.length < 2 || p.pl[1][0] !== 'cath') continue;
    const go = p.pl[0][1], // 病人離開急救室的時刻
      dt = S.t - go;
    if (dt < -14 || dt > hospMoveT(p, 1)) continue;
    const bed = hospBedAt(p, 'resus', Q),
      out = [[-2, HOSPV_TOP - 1], [L.door, HOSPV_TOP - 1], [L.door, L.walk]], // prettier-ignore
      way = hospvWay(P)('cath') || [],
      inn = [[L.ex, L.walk], ...way.slice().reverse()],
      side = [bed.x + bed.w + 0.6, bed.y + 0.6],
      door = [bed.x + 0.8, bed.y - 1];
    const run = (
      /** @type {number[][]} */ pts,
      /** @type {number} */ q,
      /** @type {number} */ id,
      /** @type {string} */ role,
    ) => {
      const v = hospAlong(pts, Math.min(1, q), 0.6);
      G.staff(v.x, v.y, q < 1 ? v.hd : Math.PI, role, id, { step: q < 1 ? hospStep(t * 1.6, id) : 0, pose: q < 1 ? '' : 'hands' }); // prettier-ignore
      return [v.x, v.y];
    };
    // 甲：進心導管室後換上手術衣
    const qa = (dt + 14) / 13;
    run([...out, ...inn, [room.x + room.w * 0.62, room.y + 3.6]], qa, 1, qa < 1 ? 'doc' : 'or');
    // 乙：先看病人
    if (dt < 0.4) {
      const at = run([...out, [door[0], L.walk], door, side], (dt + 13) / 8, 2, 'doc');
      if (dt > -5) say(at, 'cardio');
    } else run([side, door, [door[0], L.walk], ...inn], (dt - 0.4) / (hospMoveT(p, 1) - 0.4), 2, 'doc');
  }
}

/** 正要來接人或正在接人的特搜醫療組 @param {number} hi */
const hospMedUnit = (hi) => S.units.find((u) => u.docH === hi && u.st === 'go' && !(u.turn > 0));

/** 特搜醫療組的車：開進最裡面的空暫停格，人上車後倒車離開 @param {any} u @param {any} L @param {number} hi */
function hospMedCar(u, L, hi) {
  if (!(u.docT > 0)) return null;
  const used = new Set();
  for (const a of HOSP_AT.values()) if (a.hi === hi) used.add(a.bay);
  let bay = HOSPV_DC_BAY - 1;
  while (bay > 0 && used.has(bay)) bay--;
  const p = 1 - (u.docT || 0) / MED_LOAD_T,
    x = L.bays[bay];
  if (p > 0.75) return { ...hospvCarOut({ bay, slot: 0, t: ((p - 0.75) / 0.25) * HOSPV_OUT_T }, L), bay };
  const pts = [[-5, L.laneOut], [x, L.laneOut], [x, HOSPV_BAY_Y]]; // prettier-ignore
  return p < 0.25
    ? { ...hospAlong(pts, 1 - (1 - p / 0.25) ** 2, 1.8), mv: 1, bay }
    : { x, y: HOSPV_BAY_Y, hd: -Math.PI / 2, mv: 0, bay };
}

/** 跟車的醫師與護理師：在醫局換上救助服、背醫療組包，車快到時走到門口，車停妥就上車 @param {any} G @param {any} P @param {number} hi @param {number} t @param {HospSay} say */
function hospMedPair(G, P, hi, t, say) {
  const u = hospMedUnit(hi);
  if (!u) return;
  const { L, Q } = P,
    f = Q.office,
    H = HOSP[hi],
    far = Math.hypot(u.x - H.x[0], u.y - H.x[1]),
    dx = f.x + 0.85,
    ay = Q.rows[0].ay,
    car = hospMedCar(u, L, hi);
  let pts = [[f.x + 2.4, f.y + 3.7], [dx, f.y + 4.2], [dx, ay], [L.ex, ay], [L.ex, L.walk], [L.door, L.walk], [L.door, L.hall.y - 1]], // prettier-ignore
    q = 1 - Math.max(0, far - 1) / 10;
  if (car) {
    if ((u.docT || 0) < MED_LOAD_T * 0.3) return;
    pts = [[L.door, L.hall.y - 1], [L.door, L.laneOut], [L.bays[car.bay], L.laneOut], [L.bays[car.bay], 6.4]]; // prettier-ignore
    q = (1 - (u.docT || 0) / MED_LOAD_T - 0.25) / 0.42;
  }
  for (let i = 0; i < 2; i++) {
    const k = Math.max(0, Math.min(1, q - i * 0.05)),
      v = hospAlong(pts, k, 0.5),
      mv = k > 0 && k < 1,
      x = v.x + (mv ? 0 : i * 1.1);
    // 還早就先看到便服；車快到時已經換好
    const o = { step: mv ? hospStep(t, i * 2) : 0, pose: mv ? '' : 'hands' };
    if (far > 16) G.staff(x, v.y, Math.PI / 2, i ? 'nurse' : 'doc', hi * 5 + 11 + i * 2, o);
    else hospRescMan(G, x, v.y, mv ? v.hd : Math.PI / 2, o);
    if (!i && far <= 16) hospBagOn(G, v, x);
    say([x, v.y], 'usarDoc');
  }
}

/** 背在身上的醫療組包 @param {any} G @param {{ y: number, hd: number }} v @param {number} x */
const hospBagOn = (G, v, x) =>
  G.R(x - Math.cos(v.hd) * 0.4 - 0.25, v.y - Math.sin(v.hd) * 0.4 - 0.25, 0.5, 0.5, '#0f766e');
