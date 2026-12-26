// 戰術現場繪圖：行進路線與指定空間（水帶在 tac-draw-hoses.js、雲梯在 tac-draw-aerial.js）
'use strict';

/** 各任務的路線顏色 */
const TAC_ROUTE_COL = {
  attack: '125,179,232',
  trans: '125,179,232',
  guard: '125,179,232',
  hydro: '125,179,232',
  hold: '125,179,232',
  search: '93,202,165',
  search2: '93,202,165',
  pitchlad: '93,202,165',
  aeriallad: '250,204,21',
  bsrch: '56,189,248',
  throw: '56,189,248',
  trv: '250,204,21',
  rtf: '96,165,250',
  roofres: '226,86,79',
  ritgo: '226,86,79',
  carry: '226,86,79',
  confine: '233,161,59',
  force: '233,161,59',
  dctrl: '233,161,59',
  carrygas: '233,161,59',
  ask: '240,220,140',
  overhaul: '240,120,60',
  vent: '175,169,236',
  npv: '175,169,236',
  vvent: '175,169,236',
  move: '236,234,227',
  deesc: '56,189,248',
  assess: '167,139,250',
  guide: '52,211,153',
  restrain: '249,115,22',
};
/** 預計路線、水帶、雲梯，由下往上畫 */
function tacDrawRoutesAndHoses(g, inc, B, G, TP, vf, t, T) {
  if (vf <= B.F) for (const q of B.sq) tacDrawPlan(g, B, G, q, vf, T);
  tacDrawHoses(g, inc, B, G, TP, vf, t, T);
  for (const q of B.sq) tacDrawAerial(g, inc, B, G, TP, q, vf, T);
}
/** 預計路線與指定空間：小組往目標走的路線（虛點線），目標空間外框閃動；選取中的小組最明顯 */
function tacDrawPlan(g, B, G, q, vf, T) {
  const cc = q.escort && q.carry ? '56,189,248' : TAC_ROUTE_COL[q.task];
  if (!cc || q.down) return;
  const sel = TAC.sq === q.u,
    al = sel ? 0.85 : 0.35;
  if (q.tf >= 0 && (q.f !== q.tf || q.c !== q.tc)) tacPlanRoute(g, B, G, q, vf, T, cc, sel, al);
  else if (q.escort && q.carry > 0 && q.f >= 0 && q.tf < 0 && !q.escWait) tacPlanEscort(g, B, G, q, vf, T, sel);
  // 指定空間
  const ex = q.task === 'trans' || q.task === 'sky' || q.task === 'pitchlad' || q.ty === 'ladder';
  const tf = ex ? q.lf : q.task === 'vvent' ? B.F - 1 : q.tf,
    tc = ex ? q.lc : q.task === 'vvent' ? q.vc : q.tc;
  if (tf === vf && tc !== undefined && tf >= 0 && q.task !== 'idle' && q.task !== 'rit' && q.task !== 'exit') {
    const r = G.r(tc),
      pu = 0.5 + 0.5 * Math.sin(T * 5 + tacUidN(q.u));
    g.strokeStyle = 'rgba(' + cc + ',' + (al * (0.5 + 0.5 * pu)).toFixed(2) + ')';
    g.lineWidth = sel ? 3 : 2;
    g.setLineDash([6, 4]);
    g.lineDashOffset = T * 20;
    g.strokeRect(r[0] + 4 + pu * 2, r[1] + 4 + pu * 2, r[2] - 8 - pu * 4, r[3] - 8 - pu * 4);
    g.setLineDash([]);
  }
  if ((q.task === 'force' || q.task === 'dctrl') && q.dside && vf === B.bf) {
    const d = tacDoor(G, q.dside),
      pu = 0.5 + 0.5 * Math.sin(T * 5);
    g.strokeStyle = 'rgba(' + cc + ',' + (al * (0.6 + 0.4 * pu)).toFixed(2) + ')';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(d[0], d[1], 10 + pu * 4, 0, TAU);
    g.stroke();
  }
  // 架梯遇一般鐵窗自動剪除火花效果
  if ((q.task === 'pitchlad' || q.task === 'aeriallad') && q.ladCut && q.cutSide && q.lf === vf && q.lc !== undefined) {
    const wp = tacWinPt(G, q.lc, q.cutSide);
    for (let k = 0; k < 5; k++) {
      const a2 = T * 18 + k * 1.3,
        d2 = 3 + ((T * 40 + k * 7) % 9);
      g.fillStyle = k % 2 ? '#fef08a' : '#f97316';
      g.beginPath();
      g.arc(wp[0] + Math.cos(a2) * d2, wp[1] + Math.sin(a2) * d2, 1.6, 0, TAU);
      g.fill();
    }
  }
}
/** 往目標走的路線 */
function tacPlanRoute(g, B, G, q, vf, T, cc, sel, al) {
  let pts = [];
  if (q.f >= 0) pts = [[q.f, q.c]].concat(tacPath(B, q.f, q.c, q.tf, q.tc, tacPathOpt(B, q)));
  else {
    const e = q.ent || tacBestEnt(B, q.side, q.tf, q.tc, false, q);
    if (e) pts = [[tacEF(B, e), e.c]].concat(tacPath(B, tacEF(B, e), e.c, q.tf, q.tc, tacPathOpt(B, q)));
  }
  const on = pts.filter((p) => p[0] === vf);
  if (on.length) {
    g.strokeStyle = 'rgba(' + cc + ',' + al + ')';
    g.lineWidth = sel ? 2 : 1.4;
    g.setLineDash([2, 5]);
    g.lineDashOffset = -T * 12;
    g.beginPath();
    if (q.f === vf) {
      const pp = tacSqPos(B, G, q, 0);
      if (pp) g.moveTo(pp[0], pp[1]);
    } else if (q.f < 0 && vf === tacEF(B, q.ent || {}) && q.ent) {
      const d = tacEDoor(G, q.ent);
      g.moveTo(d[0], d[1]);
    }
    const ln = tacDoorLine(B, G, on);
    if (q.f === vf && ln.length > 1) ln.shift(); // 從人的位置直接往門口走
    ln.forEach((c, k) => {
      if (k === 0 && q.f !== vf && !(q.f < 0 && q.ent && vf === tacEF(B, q.ent))) g.moveTo(c[0], c[1]);
      else g.lineTo(c[0], c[1]);
    });
    g.stroke();
    g.setLineDash([]);
  }
}
/** 徒步引導可行動民眾的避煙安全撤出路線 */
function tacPlanEscort(g, B, G, q, vf, T, sel) {
  const ep = tacEscortExitPath(B, q),
    on = ep.filter((p) => p[0] === vf);
  const lastIdx = ep.findIndex((p) => p[0] < 0),
    prevExit = lastIdx >= 0 ? (lastIdx > 0 ? ep[lastIdx - 1] : [q.f, q.c]) : null;
  const exitHere = !!(prevExit && prevExit[0] === vf);
  if (on.length || exitHere) {
    g.strokeStyle = 'rgba(' + (q.buddyMask ? '56,189,248' : '93,202,165') + ',' + (sel ? 0.9 : 0.48) + ')';
    g.lineWidth = sel ? 2.2 : 1.5;
    g.setLineDash([3, 5]);
    g.lineDashOffset = -T * 12;
    g.beginPath();
    let started = false;
    if (q.f === vf) {
      const pp = tacSqPos(B, G, q, 0);
      if (pp) {
        g.moveTo(pp[0], pp[1]);
        started = true;
      }
    }
    const ln = tacDoorLine(B, G, q.f === vf ? [[q.f, q.c]].concat(on) : on);
    if (q.f === vf && ln.length > 1) ln.shift();
    for (const c of ln) {
      if (!started) {
        g.moveTo(c[0], c[1]);
        started = true;
      } else g.lineTo(c[0], c[1]);
    }
    if (exitHere && started) {
      const lads = tacLadderOpenAt(B, vf, prevExit[1]);
      const ent =
        vf <= B.bf ? B.ents.find((e) => e.c === prevExit[1] && tacEF(B, e) === vf && !(e.shop && e.lock)) : null;
      const exPt = ent ? tacEDoor(G, ent) : lads.length ? tacWinPt(G, prevExit[1], lads[0].side) : null;
      if (exPt) g.lineTo(exPt[0], exPt[1]);
    }
    g.stroke();
    g.setLineDash([]);
  }
}
