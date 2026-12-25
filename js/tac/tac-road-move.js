// 道路上的車真的要開過去：我方車輛、防撞緩衝車與拖吊車的移車時間與難度
// rd.pos 是要停的位置（目標），rd.at 是車子現在停的位置，rd.mv 是正在開的那一段。
// 還在路上的車不算屏障、不算預警，也接不上油壓管與水線。不抽亂數。
'use strict';

/** 準備、每換一個車道、斜停、每一個擋路的車、收管線（秒）；一秒約等於現場 10 秒 */
const TAC_RM = { prep: 2, lane: 1.5, ang: 1.5, own: 2.5, wreck: 3, hose: 4 };
/** 每秒開幾公尺：往下游順行、往上游要倒車 */
const TAC_RM_V = { fwd: 40, back: 16 };
/** 自動配置的小幅挪動（m）不算移車 */
const TAC_RM_SLOP = 3;

/** 車子要停的位置 @param {TacRoad} rd @param {string|number} id @returns {TacRoadPos|undefined} */
const tacRdGoal = (rd, id) => (id === 'tma' ? rd.tmaP : rd.pos[id]);
/** 車子現在的位置；mv 為 1 表示還在開 @param {TacRoad} rd @param {string|number} id @returns {(TacRoadPos & {mv:number})|null} */
function tacRdAt(rd, id) {
  const g = tacRdGoal(rd, id);
  if (!g) return null;
  const a = rd.at && rd.at[id],
    m = rd.mv && rd.mv[id];
  if (m) {
    const k = Math.max(0, Math.min(1, 1 - m.t / m.T)),
      // 前段收拾準備，後段才開動
      u = Math.max(0, (k - 0.25) / 0.75);
    return { x: m.x + (g.x - m.x) * u, ln: u > 0.6 ? g.ln : m.ln, a: m.a, mv: 1 };
  }
  return a ? { x: a.x, ln: a.ln, a: a.a, mv: 0 } : { x: g.x, ln: g.ln, a: g.a, mv: 0 };
}

/**
 * 移車要多久、為什麼（不改狀態，拖曳時也用來預估）
 * @param {Incident} inc @param {TacticalState} B @param {string|number} id
 * @param {{x:number,ln:number,a:number}} from @param {{x:number,ln:number,a:number}} to
 * @returns {{T:number, why:string[]}}
 */
function tacRdMoveT(inc, B, id, from, to) {
  const rd = B.traf.rd,
    u = id === 'tma' ? null : findUnit(+id),
    dx = to.x - from.x,
    big = id === 'tma' || (u && TAC_RD_BIG.includes(u.code)),
    pol = inc.pol === POL_ST.here,
    why = /** @type {string[]} */ ([]);
  if (Math.abs(dx) < 1 && to.ln === from.ln) return { T: 2, why: to.a === from.a ? [] : ['原地調整角度'] };
  let t = TAC_RM.prep + Math.abs(dx) / (dx > 0 ? TAC_RM_V.back : TAC_RM_V.fwd);
  if (dx > 10) why.push('往上游要倒車');
  t += Math.abs(to.ln - from.ln) * TAC_RM.lane;
  if (Math.abs(to.a || 0) >= 10) t += TAC_RM.ang;
  if (big) {
    t *= 1.35;
    why.push('大型車要人員引導');
  }
  // 路上擋著的車：我方車輛要先讓開，事故車要繞過去
  const lo = Math.min(from.x, to.x),
    hi = Math.max(from.x, to.x),
    l0 = Math.min(from.ln, to.ln),
    l1 = Math.max(from.ln, to.ln),
    on = (/** @type {number} */ x, /** @type {number} */ l) => x > lo + 1 && x < hi - 1 && l >= l0 && l <= l1;
  let own = 0,
    wr = 0;
  for (const v of tacRdUnits(inc)) {
    if (String(v.id) === String(id)) continue;
    const p = tacRdAt(rd, v.id);
    if (p && !p.mv && on(p.x, p.ln)) own++;
  }
  for (const w of tacRdWv(B)) {
    if (tacRdWxOf(B, w.c).st > 2) continue;
    const m = tacRdWreckM(B, w);
    if (on(m.x, m.ln)) wr++;
  }
  if (own) {
    t += Math.min(3, own) * TAC_RM.own;
    why.push(own + ' 輛我方車輛要先讓');
  }
  if (wr) {
    t += Math.min(2, wr) * TAC_RM.wreck;
    why.push('要繞過事故車');
    // 整條路封死又沒有路肩：只能從碎片與人員之間慢慢擠過去
    if (tacRdAllClosed(rd) && !rd.shd) t += pol ? 2 : 4;
  }
  // 倒到作業區上游：要先擋下後方來車
  if (to.x > rd.Z && dx > 10 && (rd.qL || 0) > 15) {
    t += pol ? 1.5 : 4;
    why.push(pol ? '警方幫忙擋後方來車' : '後方車陣還沒有人擋');
  }
  const q = u && B.sq.find((s) => s.u === u.id && !s.down);
  if (q && tacRdHooked(B, q)) {
    t += TAC_RM.hose;
    why.push('要先收管線');
  }
  return { T: Math.max(2, Math.round(t)), why };
}
/** 車上正拉著戒護水線或油壓管 @param {TacticalState} B @param {any} q */
const tacRdHooked = (B, q) =>
  !!q.cvlOn || (q.task === 'extr' && q.f >= 0 && (q.ty === 'resc' || !!q.usar) && tacRdToolOf(B, q, true) === 'hyd');

/** 每秒：目標換了就開始移，時間到就停好；dt 為 0 時只起步 @param {Incident} inc @param {TacticalState} B @param {number} dt */
function tacRdMoveStep(inc, B, dt) {
  const rd = B.traf.rd,
    at = rd.at || (rd.at = {}),
    mv = rd.mv || (rd.mv = {}),
    ids = Object.keys(rd.pos);
  if (rd.tma === 2 && rd.tmaP) ids.push('tma');
  for (const k of Object.keys(at))
    if (!ids.includes(k)) {
      delete at[k];
      delete mv[k];
    }
  for (const id of ids) {
    const g = /** @type {TacRoadPos} */ (tacRdGoal(rd, id)),
      m = mv[id];
    // 剛到現場：直接開到指定的位置
    if (!at[id]) {
      at[id] = { x: g.x, ln: g.ln, a: g.a };
      continue;
    }
    const same = m ? m.tl === g.ln && Math.abs(m.tx - g.x) <= TAC_RM_SLOP && m.ta === g.a : false;
    if (!m) {
      const a = at[id];
      if (a.ln === g.ln && a.a === g.a && Math.abs(a.x - g.x) <= TAC_RM_SLOP) {
        a.x = g.x;
        continue;
      }
    }
    if (!same) {
      const p = /** @type {TacRoadPos} */ (tacRdAt(rd, id)),
        c = tacRdMoveT(inc, B, id, m ? { x: p.x, ln: p.ln, a: p.a } : at[id], g);
      // 開到一半改位置：已經準備好了，從現在的地方接著開
      const T = m ? Math.max(2, c.T - TAC_RM.prep) : c.T;
      mv[id] = {
        x: m ? p.x : at[id].x,
        ln: m ? p.ln : at[id].ln,
        a: m ? p.a : at[id].a,
        tx: g.x,
        tl: g.ln,
        ta: g.a,
        t: T,
        T,
        why: c.why.join('、'),
      };
      const q = B.sq.find((s) => String(s.u) === id);
      if (q && q.cvlOn) {
        q.cvlOn = 0;
        q.wk = 0;
      }
    }
    const n = mv[id];
    n.t -= dt;
    if (n.t <= 0) {
      at[id] = { x: g.x, ln: g.ln, a: g.a };
      delete mv[id];
    }
  }
}
/** 有沒有我方車輛還停在這個車道，或正要從這裡開走 @param {Incident} inc @param {TacRoad} rd @param {number} l */
const tacRdLaneBusy = (inc, rd, l) =>
  tacRdUnits(inc).some((u) => {
    const a = tacRdAt(rd, u.id);
    return !!a && a.ln === l;
  });

// ===== 拖吊車 =====
/** 拖吊車待命的地方：下游、我方車輛後面 @param {Incident} inc @param {TacticalState} B */
function tacRdTowWait(inc, B) {
  const rd = B.traf.rd,
    ln = rd.shd && !rd.shT ? -1 : (rd.cl.find((l) => l >= 0) ?? 0);
  let x = -rd.Z - 24;
  const occ = tacRdUnits(inc)
    .map((u) => ({ p: tacRdAt(rd, u.id), h: tacRdLen(u) / 2 }))
    .filter((o) => o.p && o.p.ln === ln)
    .map((o) => [/** @type {any} */ (o.p).x - o.h, /** @type {any} */ (o.p).x + o.h])
    .concat(
      tacRdObst(B)
        .filter((o) => o.ln === ln)
        .map((o) => [o.x - o.h, o.x + o.h]),
    );
  for (let n = 0; n < 20; n++) {
    const o = occ.find(([a, b]) => x - 6 < b + TAC_RD_GAP && x + 6 > a - TAC_RD_GAP);
    if (!o) break;
    x = o[0] - TAC_RD_GAP - 6.5;
  }
  return { x, ln };
}
/** 事故車本身的難度（秒）：評分基準也用這個，與停車好壞無關 @param {TacticalState} B @param {TacRdWreck} w @param {'shd'|'tow'} how */
function tacRrOwnT(B, w, how) {
  const base = TAC_RR_T[w.hv ? 'big' : 'car'][how],
    v = w.cs.map((c) => (tacCel(B, 0, c) || {}).vhz).filter(Boolean),
    why = /** @type {string[]} */ ([]);
  let t = base * 0.75;
  if (v.some((x) => x.roll)) {
    t += base * 0.4;
    why.push('翻覆要先扶正');
  }
  if (v.some((x) => x.ev || x.bat)) {
    t += 4;
    why.push('電動車要整台上平台');
  }
  if (how === 'shd' && w.l > 0) {
    t += w.l * 2;
    why.push('要橫越 ' + w.l + ' 個車道');
  }
  return { t, why };
}
/**
 * 移走這台要多久：拖吊車開過去（ap）加上固定、拖走；why 說明慢在哪裡
 * @param {Incident} inc @param {TacticalState} B @param {TacRdWreck} w @param {'shd'|'tow'} how
 */
function tacRrCost(inc, B, w, how) {
  const rd = B.traf.rd,
    o = tacRrOwnT(B, w, how),
    why = o.why.slice(),
    from = tacRdTowWait(inc, B),
    base = TAC_RR_T[w.hv ? 'big' : 'car'][how];
  let ap = base * 0.2 + Math.abs(w.a - from.x) / TAC_RM_V.back / 2;
  // 同一車道下游停著車：拖吊車倒不進來，要一台一台讓
  const inWay = (/** @type {number} */ x, /** @type {number} */ l) => l === w.l && x < w.a && x > w.a - 60,
    own = tacRdUnits(inc).filter((u) => {
      const p = tacRdAt(rd, u.id);
      return !!p && !p.mv && inWay(p.x, p.ln);
    }),
    wr = tacRdWx(B).filter((v) => v !== w && v.st < 2 && inWay(v.x, v.l));
  if (own.length) {
    ap += Math.min(3, own.length) * 4;
    why.push(own.map((u) => u.cs).join('、') + ' 擋在前面');
  }
  if (wr.length) {
    ap += Math.min(2, wr.length) * 4;
    why.push('前面還有 ' + wr.length + ' 台事故車');
  }
  if (rd.k === 'mtn') {
    ap += 3;
    why.push('山路窄');
  }
  ap = Math.max(1, Math.round(ap));
  return { T: ap + Math.max(1, Math.round(o.t)), ap, why };
}
/** 拖吊車在回堵的車陣裡前進的速度（1 為不受影響） @param {Incident} inc @param {TacRoad} rd */
function tacRdTowPace(inc, rd) {
  if (!(rd.qL > 100)) return 1;
  // 有路肩可以沿路肩進來；警方到場後會引導，或從下游逆向進入
  if (inc.pol === POL_ST.here) return 0.9;
  return rd.shd && !rd.shT ? 0.8 : 0.65;
}
