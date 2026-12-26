// 滅火劑：這一案的泡沫策略用在哪些火、實際省多少水。省水與用水量在戰略、戰術與面板共用同一個算式，不使用亂數
'use strict';

/** 正在燒的是鋰電池、旁邊沒有油料：靠大量水降溫，不打泡沫 @param {any} B @param {any} [cl] 指定的空間；沒指定就看整場 */
function wagLi(B, cl) {
  if (cl) return !!cl.li && !(cl.fuel || cl.pool);
  const c = ((B && B.cells) || []).filter((/** @type {any} */ x) => x.h > 0.02);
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
/** n 條水線一起出水實際用掉多少水（遊戲流量單位），含分水器與 CAFS 省水 @param {any} inc @param {number} n */
const wagUse = (inc, n) => wyeLoad(inc, n) * LPS * wagSave(inc);
