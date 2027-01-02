// 颱風天泛舟受困（raft）：一局只出現一次，在遇到的第一場颱風中段進線（複合災害、手動演練的颱風也算）
// 橡皮艇卡在消波塊中間：不會漂走、沒有人受傷、不會逾時；不算進災害結算，颱風過了還能慢慢處理
// S.sday.raft：1 已進線、2 已平安接上岸。案件不寫進存檔，讀檔時還沒處理完就清掉，下一場颱風再出現
'use strict';

const RAFT_AT = 0.35; // 颱風進行到這個比例時進線
const RAFT_RETRY = 5; // 當下沒有合適的岸邊，隔幾秒再找

/** 適合的岸邊：旁邊就是海，不是商港、漁港或機場 @param {number} x @param {number} y */
const raftSpot = (x, y) =>
  !!shipSeaSide(x, y) && ter(x, y) !== 3 && !shipAtFishPort(x, y) && zoneOf(x, y) !== 'airport';

/** 颱風期間每幀 @param {any} cur 進行中的災害 @param {number} p 進行到幾成 */
function raftStep(cur, p) {
  const s = sdayS();
  if (cur.k !== 'typhoon' || s.raft || p < RAFT_AT || S.t < (cur.raftT || 0)) return;
  cur.raftT = S.t + RAFT_RETRY;
  // spawn 找不到指定位置時會改用全市的災點，先確認有岸邊可用
  const bk = spawnBlocked();
  if (!SPAWNC.some((c) => !bk[K(c[0], c[1])] && raftSpot(c[0], c[1]))) return;
  const inc = spawn({ k: 'raft', where: raftSpot });
  if (!inc) return;
  s.raft = 1;
  inc.pm.raftN = 2 + Math.floor(rng() * 2);
  if (cur.prep.boat) inc.dur = Math.max(4, Math.round(inc.dur * 0.7));
}
/** 首車到場 @param {Incident} inc @param {Unit} u @returns {boolean} 已回報，不走一般到場無線電 */
function raftReveal(inc, u) {
  if (inc.k !== 'raft') return false;
  radio(
    inc,
    u.cs,
    '到達現場，橡皮艇卡在消波塊中間，漂不走。艇上 ' +
      (inc.pm.raftN || 2) +
      ' 人都有穿救生衣，沒有人受傷，還在跟我們揮手。先拋繩固定，再用救生艇接人。',
  );
  if (!inc.train) callPol(inc);
  return true;
}
/** 結案 @param {Incident} inc */
function raftClose(inc) {
  if (inc.k !== 'raft') return;
  radio(
    inc,
    '現場',
    (inc.pm.raftN || 2) +
      ' 人都平安上岸，沒有受傷，不用送醫。問他們為什麼今天出來，回答是「颱風天就是要泛舟啊，不然要幹嘛」。後續交給警方依規定處理。',
  );
  sdayS().raft = 2;
}
/** 讀檔：沒處理完的案件不在存檔裡，留到下一場颱風 @param {any} s */
function raftAfterLoad(s) {
  if (s.raft === 1) s.raft = 0;
}
