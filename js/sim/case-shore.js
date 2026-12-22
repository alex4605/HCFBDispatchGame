// 救溺第一時間未尋獲：戰略（AI）用固定機率、戰術畫面看溺者是否被沖出下游，結案後轉「岸際搜索」
// 岸際搜索沒派、逾時或提早結束：扣評鑑，並有中等機率引來議員關切
'use strict';

const SHORE_MISS_P = 0.3; // AI 處理救溺時，第一時間未尋獲的固定機率
const SHORE_K = /^(drown|swift|mob|kayak)$/;
const SHORE_POL_P = 0.55; // 岸際搜索沒做完時，議員關切的機率
const SHORE_QUIT_REP = 6;
/** 戰術畫面：溺者漂到下游邊界無處再漂，視為被沖走 */
function caseXSwept(inc, B, x) {
  inc.pm.swept = (inc.pm.swept || 0) + x.vic;
  B.vtot = Math.max(0, B.vtot - x.vic);
  x.vic = 0;
  x.drift = 0;
  radio(inc, '觀察員', '落水者已被水流沖出視線範圍，現場無法再目視，結束後轉為岸際搜索！');
}

function cxShorePol(inc, why) {
  if (rng() >= SHORE_POL_P) return;
  polAdd(-3);
  pubAdd(-0.6, why);
  const t = '議員關切：「溺者都還沒找到，消防局就收隊了？」';
  uiToast('議員關切', t + '（議會關係 -3）', 'err', 6000);
  msg = t + '（議會關係 -3）';
}

/** 玩家提早結束岸際搜索 */
function shoreQuit(inc) {
  if (!inc || inc.k !== 'shore') return false;
  S.rep -= SHORE_QUIT_REP;
  statsRecord(inc, 0, -SHORE_QUIT_REP);
  release(inc, 0);
  S.inc.splice(S.inc.indexOf(inc), 1);
  msg = '已提早結束岸際搜索：' + inc.addr + '（評鑑 -' + SHORE_QUIT_REP + '）';
  cxShorePol(inc, '岸際搜索提早撤收');
  return true;
}
