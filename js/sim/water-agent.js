// 滅火劑：這一案的泡沫策略用在哪些火、實際省多少水。省水與用水量在戰略、戰術與面板共用同一個算式，不使用亂數
'use strict';

/** 正在燒的是鋰電池、旁邊沒有油料：靠大量水降溫，不打泡沫 @param {any} B @param {any} [cl] 指定的空間；沒指定就看整場 */
function wagLi(B, cl) {
  if (cl) return !!cl.li && !(cl.fuel || cl.pool);
  const c = ((B && B.cells) || []).filter((/** @type {any} */ x) => x.h > 0.02 || (x.li && x.emb));
  return c.some((/** @type {any} */ x) => x.li) && !c.some((/** @type {any} */ x) => x.fuel || x.pool);
}
/** 燒的是油料或易燃液體，泡沫的原液與倍率才有加成 @param {any} B @param {any} cl */
function wagLiquid(B, cl) {
  if (cl.fuel || cl.pool) return true;
  if (cl.li || B.k === 'evfire') return false;
  return KIND_SET.foam.has(B.k || '') || !!(B.chem && B.chem.fl && (cl.cz || 0) > 0.05);
}
/** 這一案現在會不會出泡沫（禁用、鋰電池火都改用清水） @param {any} inc */
function wagFoamOn(inc) {
  const B = inc.tac;
  if (!B) return true;
  const p = tacRoe(B).foamPolicy;
  return p !== 'off' && (p === 'always' || !wagLi(B));
}
/** CAFS 省水：現場幫浦車的平均用水倍率；改打清水時不省 @param {any} inc */
function wagSave(inc) {
  const wp = onScene(inc).filter((/** @type {any} */ u) => u.st === 'work' && CODE[u.code].cap && u.code !== '61');
  if (!wp.length || !wagFoamOn(inc) || lgOut('fa')) return 1;
  return (
    wp.reduce(
      (/** @type {number} */ a, /** @type {any} */ u) => a + (u.vstats ? u.vstats.waterSave || 1 : u.cafs ? 0.65 : 1),
      0,
    ) / wp.length
  );
}
/**
 * 瞄子打開的比例：守線、推進中、殘火處理時瞄子大多關著，只有真的在射水才照全流量算（沒列的作業都是 1）
 * @type {Record<string, number>}
 */
const WAG_OPEN = { hold: 0.1, overhaul: 0.5, confine: 0.7, guard: 0.6, dcool: 0.4 };
/** 這一組現在的瞄子開度 @param {any} q @param {any} [B] 有給就看正在處理的是不是鋰電池或深層悶燒 */
function wagOpen(q, B) {
  // 還在整裝、拉線的不算出水
  if (!q.line || !(q.pf > 0) || q.burst > 0 || q.down || !tacReady(q)) return 0;
  if (q.task === 'trans' && q.tHold) return 0.05;
  // 還在往火點推進：只有偶爾對上方熱煙短射；還沒走進煙裡時瞄子是關著的
  if (q.task === 'attack' && (q.f !== q.tf || q.c !== q.tc)) {
    const x = B && (q.f < 0 ? { s: 0, h: 0 } : tacCel(B, q.f, q.c));
    return x && x.s < 0.2 && x.h < 0.05 ? 0 : 0.25;
  }
  // 鋰電池降溫、堆置物深層悶燒要一直灌水
  if (B && q.task === 'overhaul' && q.f >= 0) {
    const x = tacCel(B, q.f, q.c);
    if (x.li || x.deep) return 1;
  }
  return (WAG_OPEN[q.task] || 1) * (TAC_WET_HEAVY[q.task] ? 2 : 1);
}
/** 接在出水口上的水線裡，實際開著的比例 @param {any} B @param {number} n 佔用的線數（含放在地上的） */
const wagDuty = (B, n) =>
  n > 0 ? Math.min(1, B.sq.reduce((/** @type {number} */ a, /** @type {any} */ q) => a + wagOpen(q, B), 0) / n) : 0;
/** 沒開現場圖的火警：整段處置時間平均下來，瞄子打開的比例（推進、守線、殘火處理時大多關著） */
const WAG_STRAT = 0.25;
/** n 條水線全開時的用水（遊戲流量單位），含分水器與 CAFS 省水 @param {any} inc @param {number} n */
const wagFull = (inc, n) => wyeLoad(inc, n) * LPS * wagSave(inc);
/** n 條水線一起出水實際用掉多少水：全開的用水 × 瞄子開度 @param {any} inc @param {number} n */
const wagUse = (inc, n) => wagFull(inc, n) * (!inc.tac ? WAG_STRAT : inc.duty !== undefined ? inc.duty : 1);
