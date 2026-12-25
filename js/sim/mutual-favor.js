// 跨縣市人情（Favor）：支援外縣市一次 +1；向鄰縣開口一次用掉 1 點，沒有人情時改扣評鑑
// 不分縣市、不記欠了哪一種車幾台。同一件案子向同一個縣市只算一次，之後要幾台都不再扣
'use strict';
const MA_CTY = { tn: '府城市', pt: '南屏縣' };
/** 沒有人情時，整組支援的基本評鑑成本；只借一台固定 2 */
const MA_COST = { tn: 5, pt: 4 },
  MA_COST_ONE = 2;

/** 手上的人情。舊存檔的逐台帳：對方欠我們的換成人情，我們欠的一筆勾銷 @returns {number} */
function maFavor() {
  if (S.maLed) {
    S.maCredit = (S.maCredit || 0) + Object.values(S.maLed).reduce((a, L) => a + (L.cr || 0), 0);
    delete S.maLed;
  }
  return S.maCredit || 0;
}
/** @param {number} n */
function maFavorAdd(n) {
  S.maCredit = Math.max(0, maFavor() + n);
}

/**
 * 沒有人情時要扣多少評鑑：交界的縣市較少，自家車都出去了較少，自家待命的車還很多就開口較多
 * @param {Incident} inc @param {string} cty @param {boolean} one 只借一台
 */
function maCtyCost(inc, cty, one) {
  let c = one ? MA_COST_ONE : MA_COST[cty];
  if (!one) {
    if (cty === 'tn' ? inc.y < OY + 20 : inc.x > OX + CITY - 16) c -= 2;
    const own = S.units.filter((u) => !u.ma && !u.trainee && !u.gone),
      idle = own.length ? own.filter((u) => u.st === 'idle').length / own.length : 1;
    if (idle < 0.35) c -= 3;
    else if (idle > 0.6 && onScene(inc).filter((u) => !u.ma && !u.trainee).length < 5) c += 6;
  }
  return Math.max(0, c);
}
/**
 * 這次向鄰縣開口的代價：favor 用掉幾點人情、rep 扣多少評鑑
 * @param {Incident} inc @param {string} cty @param {boolean} one 只借一台 @returns {{ favor: number, rep: number }}
 */
function maAskCost(inc, cty, one) {
  const paid = inc.maAsk && inc.maAsk[cty];
  if (paid === 'f') return { favor: 0, rep: 0 };
  if (paid === undefined && maFavor() > 0) return { favor: 1, rep: 0 };
  return { favor: 0, rep: Math.max(0, maCtyCost(inc, cty, one) - (Number(paid) || 0)) };
}
/** 開口：扣掉代價，記下這件案子已經向這個縣市開過口 @param {Incident} inc @param {string} cty @param {boolean} one */
function maAskPay(inc, cty, one) {
  const c = maAskCost(inc, cty, one);
  inc.maAsk = inc.maAsk || {};
  if (c.favor) maFavorAdd(-1);
  if (c.rep) repLose(c.rep, '請求外縣市支援', inc);
  if (inc.maAsk[cty] !== 'f') inc.maAsk[cty] = c.favor ? 'f' : (Number(inc.maAsk[cty]) || 0) + c.rep;
}
/** 代價的說法 @param {{ favor: number, rep: number }} c */
const maCostTxt = (c) => (c.favor ? '用 1 點人情' : c.rep ? '評鑑 -' + c.rep : '不用再扣');
/** 手上人情的說法 */
const maFavorTxt = () => (maFavor() ? maFavor() + ' 點（開口一次用 1 點，不扣評鑑）' : '沒有（開口會扣評鑑）');
