// 消防車從碼頭冷卻船殼：幫浦組或雲梯車對著船殼外面射水，減慢鋼板往上層導熱，水大多流回海裡；也能轉去冷卻旁邊的船
// 只動用屋外的車組，沒有人上船。冷卻只是爭取時間，火還是要有人進去打
'use strict';

/** heat 每條水線減慢多少導熱（最多 max）；quay 碼頭側艙間降溫；ln 每條水線有多少水流進船裡；自動編組要有 lines 條空水線、free 組閒著才撥人；gap 收回後多久才再派（秒） */
const SHIP_COOL = { heat: 0.3, max: 0.55, quay: 0.0022, ln: 0.08, lines: 2, free: 3, gap: 40 };

/** 正在冷卻船殼的車組；q.hull：h 起火船、數字是第幾艘鄰船 @param {any} B @returns {any[]} */
const tacShipCoolQ = (B) =>
  B.sq.filter((/** @type {any} */ q) => q.task === 'cover' && q.hull !== undefined && !q.down && !q.gone);
/** 這一組能不能從碼頭射水 @param {any} B @param {any} q */
const tacShipCoolOk = (B, q) =>
  (q.ty === 'pump' || q.ty === 'ladder') &&
  !q.down && !q.gone && !q.tmv && !q.tri && !q.carry && !q.prev && !q.lv && !q.wd &&
  q.f < 0 && q.tf < 0 && !(q.ext > 0) &&
  ['idle', 'hold', 'emsby', 'cover'].includes(q.task); // prettier-ignore
/** 派誰去：先用選取的小組，再找閒著的雲梯車、幫浦組 @param {any} B @returns {any} */
function tacShipCoolPick(B) {
  const L = B.sq.filter((/** @type {any} */ q) => tacShipCoolOk(B, q)),
    free = L.filter((/** @type {any} */ q) => q.task !== 'cover');
  return (
    L.find((/** @type {any} */ q) => q.u === TAC.sq) ||
    free.find((/** @type {any} */ q) => q.ty === 'ladder') ||
    free.sort((/** @type {any} */ a, /** @type {any} */ b) => b.fat - a.fat)[0] // 累的留在外面射水，體力好的上船
  );
}
/** 冷卻對象還在不在 @param {any} B @param {any} t */
function tacShipCoolLive(B, t) {
  const sh = B.ship;
  if (t === 'h') return !sh.sunk && tacShipLit(B) && tacShipDist(B) < 0.3;
  const n = tacShipNbs(sh)[t];
  return !!n && !n.gone && (n.burn > 0 || tacShipLit(B)) && !sh.sunk;
}
/** 開始冷卻 @param {any} inc @param {any} B @param {any} t h 起火船、數字是第幾艘鄰船 @param {any} [q] @param {number} [quiet] */
function tacShipCoolGo(inc, B, t, q = tacShipCoolPick(B), quiet) {
  if (!tacShipCoolLive(B, t) || !q) {
    if (!quiet) msg = q ? '現在不需要冷卻' : '沒有閒著的幫浦組或雲梯車可以從碼頭射水';
    return false;
  }
  q.prev = null;
  q.task = 'cover';
  q.cside = B.ship.quay;
  q.hull = t;
  q.tf = -1;
  q.tc = 0;
  q.lt = S.t;
  q.ws = null;
  if (!tacAIRun) {
    q.lv = q.pcI = 0;
    q.pc = 1;
    B.pcN = (B.pcN || 0) + 1;
    (B.pcU || (B.pcU = {}))[q.u] = 1;
  }
  const n = t === 'h' ? null : tacShipNbs(B.ship)[t];
  radio(
    inc,
    q.cs,
    '收到，從碼頭' +
      (q.ty === 'ladder' ? '用雲梯車水砲' : '拉水線') +
      '冷卻' +
      (n ? tacShipNbNm(B, n) : '船殼，不往艙口裡打') +
      '。',
  );
  return true;
}
/** 停止冷卻，車組待命 @param {any} B @param {any} t */
function tacShipCoolStop(B, t) {
  for (const q of tacShipCoolQ(B)) if (q.hull === t) tacShipCoolFree(q);
}
/** @param {any} q */
function tacShipCoolFree(q) {
  q.task = 'idle';
  q.hull = undefined;
  q.line = 0;
}
/** 每幀：各個對象分到多少水（sh.ck），碼頭側艙間慢慢降溫 @param {any} inc @param {any} B @param {number} dt */
function tacShipCoolStep(inc, B, dt) {
  const sh = B.ship,
    /** @type {Record<string, number>} */
    ck = (sh.ck = {});
  for (const q of tacShipCoolQ(B)) {
    if (!tacShipCoolLive(B, q.hull)) {
      tacShipCoolFree(q);
      continue;
    }
    if (!q.line || q.tmv || !waterOK(inc)) continue;
    const n = q.hull === 'h' ? null : tacShipNbs(sh)[q.hull];
    // 併靠的漁船在起火船後面，水要越過去，打到的比較少；雲梯車水砲高、水量大
    ck[q.hull] = (ck[q.hull] || 0) + q.pf * (q.ty === 'ladder' ? 1.3 : 1) * (n ? (n.k === 'raft' ? 0.5 : 0.9) : 1);
  }
  if (!ck.h) return;
  for (const n of B.L.N)
    if (n.edge.includes(sh.quay))
      for (let f = 0; f < B.F; f++) {
        const x = tacCel(B, f, n.c);
        if (x.h > 0.25) x.h -= dt * SHIP_COOL.quay * Math.min(2, ck.h);
      }
}
/** 鋼板導熱剩幾成 @param {any} B */
const tacShipCoolHeat = (B) => 1 - Math.min(SHIP_COOL.max, SHIP_COOL.heat * ((B.ship.ck && B.ship.ck.h) || 0));

/** 自動編組：水線和人手都有多的才撥一組去冷卻，發燙的鄰船優先；上船的人不夠輪替就收回來 @param {any} inc @param {any} B @param {any[]} free @param {Function} take */
function tacShipCoolAI(inc, B, free, take) {
  const sh = B.ship,
    on = tacShipCoolQ(B),
    idle = free.filter((q) => tacShipCoolOk(B, q) && q.task !== 'cover'),
    pumps = idle.filter((q) => q.ty === 'pump');
  if (!pumps.length && !sh.sk) {
    const q = on.find((x) => x.ty === 'pump' && !x.pc);
    if (q) {
      tacShipCoolFree(q);
      sh.coolT = S.t;
    }
    return;
  }
  if (on.length > 1 || S.t - (sh.coolT || -99) < SHIP_COOL.gap) return;
  if (tacCapAll(inc, B) - B.sq.filter((/** @type {any} */ q) => q.line).length < SHIP_COOL.lines) return;
  const q = idle.find((x) => x.ty === 'ladder') || (pumps.length >= (sh.sk ? 1 : SHIP_COOL.free) ? pumps[pumps.length - 1] : null), // prettier-ignore
    nb = tacShipNbSort(tacShipNbOn(B)).find((n) => (n.burn || n.h > 0.25) && !n.by && !on.some((x) => x.hull === n.i)),
    t = nb ? nb.i : !sh.sk && !on.some((x) => x.hull === 'h') && B.cells.some((/** @type {any} */ x) => x.h > 0.35) ? 'h' : null; // prettier-ignore
  if (q && t !== null && tacShipCoolGo(inc, B, t, q, 1)) take(q);
}
/** 側欄：起火船的冷卻按鈕 @param {any} B */
function tacShipCoolHTML(B) {
  if (!tacShipLit(B) || tacShipDist(B) >= 0.3) return '';
  const L = tacShipCoolQ(B).filter((q) => q.hull === 'h');
  return (
    '<div class="row"><span>碼頭冷卻船殼 <span class="sub">' +
    (L.length ? L.map((q) => q.cs).join('、') : '還沒有車組') +
    '</span></span><span class="tords" style="margin:0">' +
    tacShipCoolBtns(B, 'h', L.length) +
    '</span></div>'
  );
}
/** 派車冷卻、停止冷卻 @param {any} B @param {any} t @param {number} n 已經幾組 */
const tacShipCoolBtns = (B, t, n) =>
  tacShipSkBtn(
    'cool:' + t,
    n ? '再派一組' : '消防車冷卻',
    '選取的小組，或閒著的雲梯車、幫浦組，從碼頭對船殼外面射水。減慢導熱，水大多流回海裡',
    tacShipCoolPick(B) ? '' : '沒有閒著的幫浦組或雲梯車',
  ) + (n ? tacShipSkBtn('coolx:' + t, '停止冷卻', '車組回來待命') : '');
/** 側欄按鈕；不是這裡的就回傳 false @param {string} v @param {any} inc @param {any} B */
function tacShipCoolClick(v, inc, B) {
  const [k, s] = v.split(':'),
    t = s === 'h' ? s : +s;
  if (k === 'cool') tacShipCoolGo(inc, B, t);
  else if (k === 'coolx') tacShipCoolStop(B, t);
  else if (k === 'cgcool') tacShipCgTgt(inc, B, +s);
  else if (k === 'own') tacShipOwnCall(inc, B);
  else return false;
  return true;
}
/** 任務名稱：冷卻船殼或鄰船 @param {any} q */
const tacShipCoolNm = (q) => (q.hull === 'h' ? '冷卻船殼' : '冷卻鄰船');

/** 畫水柱：雲梯車從車頂、幫浦組從車尾的瞄子手打到船殼 @param {CanvasRenderingContext2D} g @param {any} G @param {any} B @param {any} q @param {number[]} a 出水點 @param {number} T */
function tacShipCoolJet(g, G, B, q, a, T) {
  const v = TAC_SDV[/** @type {'n' | 'e' | 's' | 'w'} */ (B.ship.quay)],
    n = q.hull === 'h' ? null : tacShipNbs(B.ship)[q.hull],
    sw = Math.sin(T * 0.5 + tacUidN(q.u)) * 40;
  let x, y;
  if (n) {
    const p = tacShipNbAt(G, B, n);
    x = p.x + (v[0] ? 0 : sw * 0.6);
    y = p.y + (v[0] ? sw * 0.6 : 0);
    // 前後船席的船很長，打靠近起火船的那一端
    if (n.k !== 'raft') [x, y] = [x - Math.cos(p.dir) * p.L * 0.38, y - Math.sin(p.dir) * p.L * 0.38];
  } else {
    x = Math.max(G.bx + 20, Math.min(G.bx + G.bw - 20, a[0] + (v[0] ? 0 : sw)));
    y = Math.max(G.by + 20, Math.min(G.by + G.bh - 20, a[1] + (v[0] ? sw : 0)));
    if (v[0]) x = v[0] < 0 ? G.bx + 4 : G.bx + G.bw - 4;
    else y = v[1] < 0 ? G.by + 4 : G.by + G.bh - 4;
  }
  tacSeaJet(g, a, [x, y], T, q.ty === 'ladder' ? 5 : 3.6);
}
