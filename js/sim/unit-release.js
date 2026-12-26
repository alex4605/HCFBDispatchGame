// 玩家讓車輛提前離場（或途中說不用來了）之後：自動派遣、AI 與現場請求都不再把這種車補回來
// 記在 inc.rel：{ 車輛 id: 車種 }。玩家自己再叫同一種車、或按自動派遣，才重新開放；
// 唯一例外是還有傷患等送醫、現場與途中卻一輛救護車都沒有
'use strict';

const REL_AMB = ['91', '95'];
/** 記下玩家讓這台車離開 @param {any} inc @param {any} u */
function relAdd(inc, u) {
  (inc.rel || (inc.rel = {}))[u.id] = u.code;
}
/** 玩家又要這種車：重新開放；不給車種就全部開放 @param {any} inc @param {string[]} [codes] */
function relClear(inc, codes) {
  if (!inc.rel) return;
  if (codes) for (const id in inc.rel) if (codes.includes(inc.rel[id])) delete inc.rel[id];
  if (!codes || !Object.keys(inc.rel).length) delete inc.rel;
}
/** 這台車改成留下來 @param {any} inc @param {any} u */
function relDel(inc, u) {
  if (inc.rel) delete inc.rel[u.id];
}
/** 需求裡的這一項，有幾台是玩家讓它走的 @param {any} inc @param {any} g */
function relN(inc, g) {
  let n = 0;
  for (const id in inc.rel || {}) {
    const c = inc.rel[id];
    if (g.c.includes(c) || (c === '95' && g.c.includes('91'))) n++;
  }
  return n;
}
/** 有傷患等送醫，現場與途中卻沒有救護車 @param {any} inc */
function relAmbNeed(inc) {
  const Bs = inc.tacS && inc.tacS.length ? inc.tacS : inc.tac ? [inc.tac] : [],
    med = inc.hist && inc.hist.med ? inc.hist.med.queue.length : 0;
  if (!med && !Bs.some((/** @type {any} */ B) => B.pts.length)) return false;
  return !S.units.some((u) => u.inc === inc.id && isAmb(u) && (u.st === 'go' || u.st === 'work'));
}
/** 救護車都讓走了卻還有人要送：說明原因後重新開放補派 @param {any} inc @returns {boolean} */
function relAmbBack(inc) {
  if (!inc.rel || !Object.values(inc.rel).some((c) => REL_AMB.includes(/** @type {string} */ (c))) || !relAmbNeed(inc))
    return false;
  relClear(inc, REL_AMB);
  radio(inc, CC_CALLSIGN, '現場還有傷患等送醫，但沒有救護車了，補派救護車。');
  return true;
}
/** 自動補派這種車前先問：玩家讓同型車走過就不補 @param {any} inc @param {string[]} codes */
function relBlock(inc, codes) {
  if (!inc.rel || !Object.values(inc.rel).some((c) => codes.includes(/** @type {string} */ (c)))) return false;
  return !(codes.some((c) => REL_AMB.includes(c)) && relAmbBack(inc));
}
/** 現場自動請求增派、由 AI 或派遣員代答時：同型車是玩家讓走的，就維持原樣，不加派也不拖慢進度 @param {any} inc @returns {boolean} 已處理 */
function relReq(inc) {
  const r = inc.req;
  if (!r || r.t === 'call' || r.t === 'note' || !relBlock(inc, ALT[r.c] || [r.c])) return false;
  inc.req = null;
  inc.reqT = 0;
  radio(inc, CC_CALLSIGN, r.cs + '，指揮官已讓同型車離場，先以現場人力處理，需要時請指揮官再叫。');
  return true;
}
