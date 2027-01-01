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
    const v = tacSquadGlide(G, q, tacLowApart(B, G, q, p0, k, fr), fdt);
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
      if (P && !moving && P.pat && P.pat.f === q.f && P.pat.c === q.c && P.pat.vgx !== undefined)
        a = Math.atan2(G.by + P.pat.vgy * G.t - p[1], G.bx + P.pat.vgx * G.t - p[0]);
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
    else if (q.ty === 'boat' && !tacGearing(B, q)) tacSquadBoat(X, Q);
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
