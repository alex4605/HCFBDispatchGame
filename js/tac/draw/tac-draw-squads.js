// 戰術現場繪圖：各小組的位置與圖層先後、氣量燈
'use strict';

/** 這個位置在哪個房間 @param {number[]} p @returns {number[] | null} x, y, w, h, 房間編號 */
function tacRoomAt(B, G, p) {
  for (const n of B.L.N) {
    const r = G.r(n.c);
    if (p[0] >= r[0] && p[1] >= r[1] && p[0] <= r[0] + r[2] && p[1] <= r[1] + r[3]) return [...r, n.c];
  }
  return null;
}
/** 氣量燈的顏色：過半綠、過四分之一黃、以下紅 @param {number} air 0–1 */
const tacAirCol = (air) => (air >= 0.5 ? '74,222,128' : air >= 0.25 ? '251,191,36' : '248,72,66');
/** 最高級背架（數位氣量顯示＋遙測 SCBA）背上的氣量燈：同伴從後面一眼看出剩多少氣；低於四分之一快閃 */
function tacAirLed(g, x, y, a, r, air, T) {
  const low = air < 0.25;
  if (low && (T * 3) % 1 > 0.55) return;
  const lx = x - Math.cos(a) * r * 0.86,
    ly = y - Math.sin(a) * r * 0.86,
    c = tacAirCol(air);
  for (const [k, al] of [
    [low ? 0.75 : 0.55, 0.3],
    [0.25, 1],
  ]) {
    g.fillStyle = 'rgba(' + c + ',' + al + ')';
    g.beginPath();
    g.arc(lx, ly, r * k, 0, TAU);
    g.fill();
  }
}
/** 在屋外站著等的任務 */
const TAC_OUT_WAIT = new Set(['idle', 'hold', 'rit']);
/**
 * 屋外待命的小組沿著牆面排開，不疊在一起，也不壓到備妥的擔架
 * @param {any} G @param {any} B @param {any} q @param {number[]} p @param {number} fr @param {number[][]} put 已經有人的地方，會加進這一組
 * @returns {number[]}
 */
function tacOutApart(G, B, q, p, fr, put) {
  if (q.f >= 0 || G.rs || B.rtf || !TAC_OUT_WAIT.has(q.task) || q.mt > 0 || q.wkS > 0 || q.refill || tacGearing(B, q))
    return p;
  const hz = (TAC_SDV[q.side] || [0, 1])[1] !== 0,
    i = hz ? 0 : 1,
    a = hz ? G.bx : G.by,
    b = a + (hz ? G.bw : G.bh),
    free = (/** @type {number} */ l) =>
      !put.some((o) => Math.abs(o[i] - l) < o[2] * fr && Math.abs(o[1 - i] - p[1 - i]) < fr * 6);
  let l = p[i];
  for (let n = 1; n < 24 && !free(l); n++) {
    const c = p[i] + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * fr * 2.9;
    if (c > a - fr * 4 && c < b + fr * 4 && free(c)) l = c;
  }
  const out = hz ? [l, p[1]] : [p[0], l];
  put.push([out[0], out[1], 6.8]);
  return out;
}
/**
 * 走到停著的車上時，往靠近的那一側讓開，人不會站在車頂
 * @param {any} G @param {any} B @param {any} q @param {number[]} p @param {number} fr @param {number} [m] 離車身幾個 r @returns {number[]}
 */
function tacOffVeh(G, B, q, p, fr, m = 1.7) {
  if (!TAC.tv || (q.f >= 0 && !G.rs && !B.out) || q.tmv > 0 || tacGearing(B, q)) return p;
  for (const id in TAC.tv) {
    const F = tacVehFrame(TAC.tv[id]),
      dx = p[0] - F.x,
      dy = p[1] - F.y,
      u = dx * F.ax + dy * F.ay,
      w = dx * F.sx + dy * F.sy,
      half = F.wid / 2 + fr * m;
    if (Math.abs(u) > F.len / 2 + fr * 0.8 || Math.abs(w) >= half) continue;
    // 幾乎在正中央的走作業的那一側
    return F.at(u, (Math.abs(w) > F.wid * 0.15 ? Math.sign(w) : F.bs) * half);
  }
  return p;
}
/** 小組：位置、選取圈與各圖層的先後；X 為這一幀共用的東西，Q 為這一組（人員見 tac-draw-squad-crew.js、名牌與水柱見 tac-draw-squad-marks.js） */
function tacDrawSquads(g, inc, B, G, TP, vf, t, T) {
  skyCrewChest(g, 't' + inc.id + '|' + vf);
  // 小組
  const fr = tacPR(t),
    slot = {};
  TAC.sqp = {};
  const LBL = (TAC.lblPre || []).slice(); // LBL：這一幀已畫的名牌框（避免屋外小組名牌疊在一起；含車名與畫面外標示）
  // RTF／精神急症高危現場：防彈裝備取在場車輛最高等級（與 tac-rtf.js 減傷計算一致）
  const hiRisk = !!(B.rtf || B.psych);
  let rtfArm = 0;
  if (hiRisk) {
    for (const q of B.sq) if (q.vcfg && q.vcfg.rtfArmor > rtfArm) rtfArm = q.vcfg.rtfArmor;
    for (const u of onScene(inc))
      if (u.st === 'work' && u.vstats && u.vstats.rtfArmor > rtfArm) rtfArm = u.vstats.rtfArmor;
  }
  const armKind = rtfArm >= 0.7 ? 'plate' : rtfArm > 0 ? 'iiia' : '';
  const gsD = hqGearStats();
  const X = { g, inc, B, G, TP, vf, t, T, fr, LBL, hiRisk, armKind, gsD, fdt: 0 };
  const now = performance.now(),
    fdt = Math.min(0.1, (now - (TAC.vt || now)) / 1000);
  TAC.vt = now;
  TAC.vis = TAC.vis || {};
  X.fdt = fdt;
  // 屋外已經有人站的地方 [x, y, 要讓開幾個 r]；門口備妥擔架的先佔位
  /** @type {number[][]} */
  const put = G.rs
    ? []
    : B.sq
        .filter((/** @type {any} */ q) => q.task === 'emsby' && q.f < 0 && q.ws && !q.wkS)
        .map((/** @type {any} */ q) => [...tacEmsReadyAt(G, B, q), 7.5]);
  // 可以問話的人旁邊也空出來
  if (!G.rs)
    for (const p of tacAskList(inc, B)) {
      const a = p.f < 0 && !p.asm ? tacAskSpot(G, B, p, vf) : null;
      if (a) put.push([a[0], a[1], 4.6]);
    }
  for (const q of B.sq) {
    if (q.ty === 'ladder') {
      // 雲梯組整裝時同樣下車放支撐腳、背氣瓶；整裝完回到車上操作
      const lp = tacGearing(B, q) && tacGearCtr(q, fr);
      if (lp) {
        const Q = {
          q,
          p: lp,
          a: -Math.PI / 2,
          n: Math.min(4, q.n),
          sel: false,
          moving: false,
          qun: tacUidN(q.u),
          tgt: null,
        };
        tacSquadCrew(X, Q);
        tacSquadTag(X, Q);
      }
      continue;
    }
    if (q.mate && !B.psych) tacEmsMateDraw(X, q);
    const key = q.f < 0 ? 'out' + q.side : q.f + ',' + q.c,
      k = (slot[key] = (slot[key] || 0) + 1);
    const p0 = tacSqPos(B, G, q, k - 1);
    if (!p0) {
      delete TAC.vis[q.u];
      continue;
    }
    // 船舶與岸邊火警：艇在外海側下水，不從碼頭滑過去
    if (q.ty === 'boat' && q.f < 0 && tacBoatWet(B, q) && !(TAC.vis[q.u] || {}).afl) delete TAC.vis[q.u];
    const v = tacSquadGlide(
      G,
      q,
      tacOffVeh(G, B, q, tacOutApart(G, B, q, tacLowApart(B, G, q, p0, k, fr), fr, put), fr),
      fdt,
    );
    if (q.ty === 'boat') tacBoatStep(B, G, q, v);
    const p = [v.x, v.y];
    const n = Math.min(4, q.n),
      sel = TAC.sq === q.u || TAC.ms.indexOf(q.u) >= 0,
      moving = q.mt > 0 || q.wkS > 0 || v.sp > 6;
    TAC.sqp[q.u] = p;
    const tgt = q.f === q.tf && q.c === q.tc && q.f >= 0 ? G.ctr(q.c) : null;
    let a = moving ? v.a : q.f >= 0 ? v.a : -Math.PI / 2;
    const qun = tacUidN(q.u);
    /** @type {number[] | null} */
    let aim = null;
    // 精神急症：救護組在患者身旁作業時面向患者
    {
      const P = B.psych;
      if (P && !moving && P.pat && P.pat.f === q.f && P.pat.c === q.c && P.pat.vgx !== undefined) {
        const o = tacGxy(G, P.pat.vgx, P.pat.vgy);
        a = Math.atan2(o[1] - p[1], o[0] - p[0]);
      }
    }
    if ((q.task === 'attack' || q.task === 'confine' || q.task === 'guard' || q.task === 'hydro') && q.line && tgt) {
      const am = tacJetAim(tacCel(B, q.f, q.c), G.r(q.c), T, qun);
      a = am ? Math.atan2(am[1] - p[1], am[0] - p[0]) : -Math.PI / 2 + Math.sin(T * 0.7 + qun) * 0.9;
      aim = am;
    }
    if (tacCoverOn(B, q) && q.f < 0 && !moving && !X.G.rs && tacCoverAt(B, G, q)) {
      aim = tacCoverAim(G, q, p, T);
      a = Math.atan2(aim[1] - p[1], aim[0] - p[0]);
    }
    if (sel) {
      g.strokeStyle = '#e9a13b';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(p[0], p[1], fr * 3.2, 0, TAU);
      g.stroke();
    }
    if (q.down) {
      const pul = 0.5 + 0.5 * Math.sin(T * 8);
      g.fillStyle = 'rgba(226,86,79,' + (0.3 + 0.35 * pul).toFixed(2) + ')';
      g.beginPath();
      g.arc(p[0], p[1], fr * 4, 0, TAU);
      g.fill();
    }
    const Q = { q, p, a, n, sel, moving, qun, tgt, aim, v, low: tacLowOf(B, G, v, p, q.f) };
    if (q.task === 'emsby' && q.f < 0 && !q.down) tacEmsReadyDraw(X, Q);
    if (q.ty === 'robot') tacSquadRobot(X, Q);
    else if (q.ty === 'boat' && v.afl) tacSquadBoat(X, Q);
    else tacSquadCrew(X, Q);
    tacSquadJetOut(X, Q);
    // 統一作業進度條／阻塞警示（取代零星進度條，涵蓋所有非移動作業）
    if (q.mk && tacIn(q) && !q.down) {
      g.strokeStyle = 'rgba(125,211,232,.75)';
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(p[0], p[1], fr * 1.9, 0, TAU);
      g.stroke();
    }
    tacSquadJetIn(X, Q);
    tacSquadEscort(X, Q);
    tacSquadTag(X, Q);
    TAC.hits.unshift({ t: 'sq', id: q.u, x: p[0] - fr * 3.5, y: p[1] - fr * 4, w: fr * 7, h: fr * 7 });
  }
  tacDuoDraw(X);
  tacSquadsSay(X);
  tacSquadsVeh(X);
}
