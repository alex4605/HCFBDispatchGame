// 矚目火警的全市效應：大家都看到新聞，全市因人為疏失起火的火警變少，之後逐日淡忘
// - 上新聞的火警（fiNewsRank）結案：全市「有人為起火原因」的火警（KIND 有寫 fi 的案類）減少，幅度看 FI_NEWS
// - 這類火警查明原因並辦理宣導：對應案類全市減少，幅度同宣導本身；火場周邊照原本的宣導不淡忘
// 同一案類只取最高的一項，不疊加；新的新聞比較強才會取代舊的
'use strict';
/** 新聞剛出來時全市火警減少的比例 */
const FI_NEWS = { dead: 0.3, big: 0.25, spot: 0.15 };
const FI_NEWS_KEEP = 0.8; // 每過一日剩下的比例
const FI_NEWS_MIN = 0.03; // 低於此幅度視為淡忘
const FI_NEWS_CAP = 0.6; // 全市減少的上限
/** @typedef {{ n: string, day: number, p: number, a?: string }} FiNews */

/** 新聞熱度（剛出來時為 e.p，逐日淡忘） @param {FiNews} e */
const fiNewsP = (e) => e.p * Math.pow(FI_NEWS_KEEP, Math.max(0, S.day - e.day));
/** 目前全市發生率減少的比例 @param {FiNews} e */
const fiNewsCut = (e) => Math.min(FI_NEWS_CAP, fiNewsP(e) * (e.a ? FI_ACT[e.a].cut || 0 : 1));
/** 目前全市受困者自行避難的機率（只有逃生類宣導） @param {FiNews} e */
const fiNewsEsc = (e) => (e.a ? Math.min(FI_NEWS_CAP, fiNewsP(e) * (FI_ACT[e.a].esc || 0)) : 0);
/** 還有幾日才淡忘 @param {FiNews} e */
function fiNewsLeft(e) {
  const v = Math.max(fiNewsCut(e), fiNewsEsc(e));
  return v < FI_NEWS_MIN ? 0 : Math.floor(Math.log(FI_NEWS_MIN / v) / Math.log(FI_NEWS_KEEP)) + 1;
}
/** 這則新聞影響案類 k 嗎 @param {FiNews} e @param {string} k */
const fiNewsHas = (e, k) => (e.a ? FI_ACT[e.a].k.includes(k) : KIND[k].cls === '火警' && !!KIND[k].fi);
/** 還沒被淡忘的新聞 @returns {FiNews[]} */
const fiNewsOn = () => ((S.fi && S.fi.news) || []).filter((e) => fiNewsLeft(e) > 0);

/** 加一則新聞；同類的舊新聞還比較強就不取代 @param {string} n @param {number} p @param {string} [a] 宣導活動 @returns {FiNews | null} */
function fiNewsAdd(n, p, a) {
  const F = fiEnsure(),
    L = fiNewsOn(),
    old = L.find((e) => (e.a || '') === (a || ''));
  F.news = L;
  if (old && fiNewsP(old) >= p) return null;
  /** @type {FiNews} */
  const e = { n, day: S.day, p };
  if (a) e.a = a;
  F.news = L.filter((x) => x !== old).concat(e);
  return e;
}
/** 這場火警夠不夠上新聞：有人罹難或殉職、重大火災、大型場所或地標；回傳全市減少的比例，不夠為 0 @param {any} inc */
function fiNewsRank(inc) {
  const Kd = KIND[inc.k],
    B = inc.tac;
  if (!Kd || Kd.hoax || Kd.cls !== '火警') return 0;
  if (B && (B.lost > 0 || B.lodd > 0)) return FI_NEWS.dead;
  if ((Kd.lv || 0) >= 3) return FI_NEWS.big;
  return (Kd.lv || 0) >= 2 || venueOf(inc) ? FI_NEWS.spot : 0;
}
/** 火警結案，新聞播出 @param {any} inc @param {number} p fiNewsRank 的比例 */
function fiNewsClose(inc, p) {
  const n = inc.nm || KIND[inc.k].n,
    e = fiNewsAdd(n, p * hazMedFx());
  if (!e) return;
  fiLog(n + '：新聞大幅報導，全市人為疏失火警減少 ' + fiPct(fiNewsCut(e)) + '，約 ' + fiNewsLeft(e) + ' 日後淡忘');
  msg += '；新聞報導讓全市火警減少 ' + fiPct(fiNewsCut(e)) + '，逐日淡忘';
}
const fiPct = (/** @type {number} */ v) => Math.round(v * 100) + '%';
/** 效果說明 @param {FiNews} e */
function fiNewsFx(e) {
  const c = fiNewsCut(e),
    s = fiNewsEsc(e);
  return [c ? '發生率 -' + fiPct(c) : '', s ? '受困者 ' + fiPct(s) + ' 會自行避難' : ''].filter(Boolean).join('、');
}
/** 全市對案類 k 的發生率減少比例 @param {string} k */
const fiCityCut = (k) => Math.max(0, ...fiNewsOn().map((e) => (fiNewsHas(e, k) ? fiNewsCut(e) : 0)));
/** 全市對案類 k 的自行避難機率 @param {string} k */
const fiCityEsc = (k) => Math.max(0, ...fiNewsOn().map((e) => (fiNewsHas(e, k) ? fiNewsEsc(e) : 0)));
