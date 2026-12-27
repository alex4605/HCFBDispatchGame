// 海上的船艇怎麼行動：巡防艇沿外海側移動、瞄準哪一段、依默契自己判斷或聽指示；消防救生艇下水戒護；兩者都能靠過去接人
// 船舶火警與岸邊建築火警共用（tacSea）；射水效果在 tac-ship-cg.js，畫面在 tac-sea-draw.js。沿岸位置 u 為 -1～1（畫面左或上為 -1）
'use strict';

/** 默契門檻：hi 以上會自己注意船上有沒有人、火往哪一段燒；lo 以下到了就停在原地，要人指定 */
const SEA_TRUST = { hi: 55, lo: 40 };
const SEA_REACH = 4; // 水砲打得到建築幾層
const SEA_SPD = { cg: 0.35, rib: 0.25 }; // 每秒移動多少 u
const SEA_PICK = { cg: 16, rib: 26 }; // 靠過去之後接人要幾秒
/** @type {Record<string, number>} */
const SEA_SEC = { a: -0.62, m: 0, b: 0.62 };

/** 空間在沿岸方向的位置 @param {any} B @param {number} c */
function tacSeaU(B, c) {
  const n = B.L.N[c],
    s = tacSea(B).sea,
    hz = s === 'n' || s === 's';
  return hz ? (2 * (n.gx + n.gw / 2)) / B.L.GW - 1 : (2 * (n.gy + n.gh / 2)) / B.L.GH - 1;
}
/** 離巡防艇越近的那一段，水打得越準 @param {any} B @param {number} c */
const tacSeaNear = (B, c) => Math.max(0.4, 1.45 - 1.1 * Math.abs(tacSeaU(B, c) - (tacSea(B).cg.u || 0)));
/** 三段的名稱：船用船頭船艉，建築用方位 @param {any} B @returns {Record<string, string>} */
function tacSeaSecN(B) {
  const s = tacSea(B).sea,
    hz = s === 'n' || s === 's';
  if (!B.ship) return hz ? { a: '西段', m: '中段', b: '東段' } : { a: '北段', m: '中段', b: '南段' };
  const f = B.L.N.find((/** @type {any} */ n) => n.fore),
    fwd = f && tacSeaU(B, f.c) > 0;
  return fwd ? { a: '船艉', m: '中段', b: '船頭' } : { a: '船頭', m: '中段', b: '船艉' };
}
/** 靠海那一側最燒的空間 @param {any} B */
function tacSeaHot(B) {
  const s = tacSea(B).sea,
    top = B.ship ? B.F : Math.min(B.F, B.bf + SEA_REACH);
  let r = null,
    h = 0.08;
  for (const n of B.L.N) {
    if (n.ty !== 'room' || !n.edge.includes(s)) continue;
    let v = 0;
    for (let f = B.bf; f < top; f++) v += tacCel(B, f, n.c).h;
    if (v > h) {
      h = v;
      r = n;
    }
  }
  return r;
}
/** 正在拖隔壁船，或正在拖起火船（沉船戰術） @param {any} sh @param {string} by */
const tacSeaTowBy = (sh, by) =>
  tacShipNbs(sh).some((n) => !n.gone && n.by === by) || (!!sh.tug && !sh.sunk && !sh.tug.done && sh.tug.by === by);
/** 巡防艇正在拖船 @param {any} sh */
const tacSeaTow = (sh) => tacSeaTowBy(sh, 'cg');
/** 巡防艇該停在哪裡 @param {any} B */
function tacSeaGoal(B) {
  const sh = tacSea(B),
    c = sh.cg;
  if (tacSeaTow(sh)) return 0.4;
  if (sh.pk && sh.pk.by === 'cg') return Math.max(-0.85, Math.min(0.85, tacSeaU(B, sh.pk.x.c)));
  if (c.sec && c.sec !== 'auto') return SEA_SEC[c.sec];
  if (syncVal('cga') < SEA_TRUST.lo) return c.tu || 0; // 還不熟：不會自己跟著火跑
  if (c.m === 'hold') return 0;
  const h = tacSeaHot(B);
  return h ? Math.max(-0.7, Math.min(0.7, tacSeaU(B, h.c))) : 0;
}
/** 往目標移動，回傳還差多少 @param {number} u @param {number} to @param {number} d */
const tacSeaStepU = (u, to, d) => (Math.abs(to - u) <= d ? to : u + Math.sign(to - u) * d);
/** 每幀：巡防艇的位置；每 3 秒才重選一次目標，不會來回抖 @param {any} inc @param {any} B @param {number} dt */
function tacSeaMove(inc, B, dt) {
  const sh = tacSea(B),
    c = sh.cg;
  c.tuT = (c.tuT || 0) - dt;
  if (c.tuT <= 0 || (sh.pk && sh.pk.by === 'cg')) {
    c.tuT = 3;
    c.tu = tacSeaGoal(B);
  }
  const u0 = c.u || 0;
  c.u = tacSeaStepU(u0, c.tu || 0, (dt * SEA_SPD.cg) / syncMult('cga'));
  c.mv = c.u === u0 ? 0 : Math.sign(c.u - u0);
  // 接人時靠到旁邊，接完退開
  const close = sh.pk && sh.pk.by === 'cg' && Math.abs(c.u - c.tu) < 0.05 ? 1 : 0;
  c.nr = tacSeaStepU(c.nr || 0, close, dt * 0.35);
}
/** 指定打哪一段；auto 跟著火勢 @param {any} inc @param {any} B @param {string} k */
function tacSeaSecSet(inc, B, k) {
  const sh = tacSea(B),
    c = sh.cg;
  if (!c.here || sh.sunk || (k !== 'auto' && !(k in SEA_SEC))) return false;
  if (tacSeaTow(sh)) {
    msg = '巡防艇正在拖船，拖開之後才能換位置';
    return false;
  }
  c.sec = k;
  c.tuT = 0;
  radio(inc, '現場', k === 'auto' ? '請海巡跟著火勢移動。' : '請海巡移到' + tacSeaSecN(B)[k] + '。');
  return true;
}
/** 交給艇長判斷：之後射水方式與位置都由他決定，隨時可以再指定 @param {any} inc @param {any} B */
function tacSeaAuto(inc, B) {
  const sh = tacSea(B),
    c = sh.cg;
  if (!c.here || sh.sunk) return false;
  c.by = 'auto';
  c.sec = 'auto';
  c.ask = c.aiT = c.tuT = 0;
  c.win = 0;
  radio(inc, '現場', '射水方式交給艇長判斷。');
  radio(
    inc,
    '海巡',
    syncVal('cga') >= SEA_TRUST.hi
      ? '收到，' + (B.ship ? '船上' : '屋內') + '有你們的人我們就只冷卻，人都出來再打火。'
      : '收到，我們看到火就處理，要停水請直接喊。',
  );
  return true;
}
/** 靠海窗邊有人在等 @param {any} B */
const tacSeaWinWait = (B) =>
  (B.civs || []).some(
    (/** @type {any} */ v) => v.atWin && tacCivWait(v) && B.L.N[v.c].edge.includes(tacSea(B).sea) && v.f >= B.bf,
  );
/** 艇長自己的判斷：默契高的看到有人會先停、船歪了會先去抽水；普通的會問一聲；生疏的照打 @param {any} inc @param {any} B */
function tacSeaHeed(inc, B) {
  const sh = tacSea(B),
    c = sh.cg,
    v = syncVal('cga'),
    hi = v >= SEA_TRUST.hi;
  if (B.ship && hi && sh.wt > 0.35 && !sh.sk && !sh.pump.cg && !tacSeaTow(sh)) {
    radio(inc, '海巡', '船身開始歪了，我們先放抽水機過去。');
    tacShipPump(inc, B, 'cg');
  }
  if (c.win || c.m !== 'fire' || c.by !== 'ply' || v < SEA_TRUST.lo) return;
  const on = tacShipOn(B) > 0 && !c.ovr,
    wn = !c.hw && tacSeaWinWait(B),
    who = wn ? '靠海的窗邊有民眾' : (B.ship ? '船上' : '屋內') + '有你們的人';
  if (!on && !wn) return;
  if (hi) {
    if (wn) c.hw = 1;
    tacShipCgSet(inc, B, 'cool', 'ply');
    radio(inc, '海巡', '看到' + who + '，我們先停下來，只做冷卻。要繼續打火請再指示一次。');
  } else if (!c.say) {
    c.say = 1;
    radio(inc, '海巡', '好像' + who + '，還要繼續對火射水嗎？');
    tacEvt(inc, B, 'warn', '海巡詢問要不要停水');
  }
}

// ===== 消防救生艇：下水後在外海側戒護 =====
/** 已經下水、可以動的救生艇（在碼頭整裝時還不算） @param {any} B */
const tacSeaRib = (B) =>
  B.sq.find((/** @type {any} */ q) => q.ty === 'boat' && !q.down && !q.gone && q.f < 0 && !tacGearing(B, q));
const SEA_RIB_HOME = -1.02; // 平時停在外海側的角落，不擋巡防艇射水
/** 每幀：救生艇的位置 @param {any} inc @param {any} B @param {number} dt */
function tacRibStep(inc, B, dt) {
  const sh = tacSea(B),
    q = tacSeaRib(B);
  if (!q) return;
  if (!sh.rib) {
    sh.rib = { u: SEA_RIB_HOME, nr: 0 };
    radio(inc, q.cs, '救生艇下水，在外海側戒護，有人落水或退到海側我們去接。');
  }
  const r = sh.rib,
    pk = sh.pk && sh.pk.by === 'rib' ? sh.pk : null,
    to = pk ? tacSeaU(B, pk.x.c) : tacSeaTowBy(sh, 'boat') ? 0.4 : SEA_RIB_HOME;
  r.u = tacSeaStepU(r.u, to, dt * SEA_SPD.rib);
  r.nr = tacSeaStepU(r.nr, pk && Math.abs(r.u - to) < 0.05 ? 1 : 0, dt * 0.35);
}
/** 小組牌上的說法：救生艇待命時其實在外海側 @param {any} B @param {any} q */
function tacRibDoing(B, q) {
  const sh = tacSea(B);
  if (!sh || q.ty !== 'boat' || q.task !== 'idle' || q !== tacSeaRib(B)) return '';
  if (sh.pk && sh.pk.by === 'rib') return '靠過去接人';
  if (sh.tug && !sh.tug.done && sh.tug.by === 'boat') return '拖離起火船';
  return tacSeaTowBy(sh, 'boat') ? '拖開隔壁船' : '外海側戒護';
}

/** 退到露天甲板或靠海窗邊的人：巡防艇有空就去，正在對火射水或拖船時由救生艇去 @param {any} inc @param {any} B @param {number} dt */
function tacSeaPick(inc, B, dt) {
  const sh = tacSea(B),
    c = sh.cg;
  tacRibStep(inc, B, dt);
  if (!B.ship) return;
  const ok = (/** @type {any} */ x) =>
      x.vic > 0 &&
      x.f >= B.bf &&
      (x.k === 'deck' ||
        (B.L.N[x.c].edge.includes(sh.sea) &&
          (B.civs || []).some(
            (/** @type {any} */ v) => v.atWin && v.f === x.f && v.c === x.c && v.state !== 'rescued',
          ))),
    q = tacSeaRib(B),
    /** @type {Record<string, boolean>} */
    can = {
      cg: !!c.here && c.m !== 'fire' && !tacSeaTow(sh),
      rib: !!q && !tacSeaTowBy(sh, 'boat'),
    };
  const p = sh.pk;
  if (!p || !ok(p.x) || !can[p.by]) {
    sh.pk = null;
    const by = can.cg ? 'cg' : can.rib ? 'rib' : '',
      x = by && B.cells.find(ok);
    if (!x) return;
    sh.pk = { x, by, t: SEA_PICK[/** @type {'cg' | 'rib'} */ (by)] };
    radio(inc, by === 'cg' ? '海巡' : q.cs, '看到' + tacNm(B, x.f, x.c) + '有人，我們靠過去接。');
    return;
  }
  const b = p.by === 'cg' ? c : sh.rib;
  if (b.nr < 0.5) return; // 還沒靠過去
  p.t -= dt;
  if (p.t > 0) return;
  const x = p.x,
    n = x.vic,
    who = p.by === 'cg' ? '海巡' : '救生艇';
  for (const v of B.civs || []) if (v.f === x.f && v.c === x.c && v.state !== 'dead') v.state = 'rescued';
  x.vic = 0;
  sh.pk = null;
  c.got = (c.got || 0) + n;
  for (let i = 0; i < n; i++) tacPatient(inc, B, x.vh, who, 0, { walk: 1 });
  radio(inc, p.by === 'cg' ? '海巡' : q.cs, n + ' 名船員接到艇上了，送回碼頭交給救護。');
  tacEvt(inc, B, 'victim', who + '從外海側接走 ' + n + ' 名船員');
}
