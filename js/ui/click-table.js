// 按鈕對照表：每個 data-xxx 屬性對應表裡一個同名的處理函式；新增按鈕只要在表裡加一項，不用另外登記
// 主畫面的表在 main-events.js、main-events-click.js，戰術畫面的表在 tac-click.js、tac-hist-click.js
'use strict';

/** 處理函式回傳這個值：畫面已經自己處理好，不用再重畫 */
const CLICK_OWN = 1;
/** 處理函式回傳這個值：只重畫內容有變的區塊（戰術畫面） */
const CLICK_SOFT = 2;
/** 值可以是空字串的按鈕（空值也有意義） */
const CLICK_BLANK = new Set(['emstrain', 'pubspk', 'trbrief']);

/**
 * 依按鈕的 data-* 屬性找到對應的處理函式並執行；同一顆按鈕有兩個屬性時，表裡排前面的優先
 * @param {Record<string, (v: any, x: any, y: any) => any>} T
 * @param {any} D 按鈕的 dataset
 * @param {any} x 傳給處理函式的對象：按鈕元素，或目前的案件
 * @param {(r: any) => void} redraw
 * @param {any} [y] 傳給處理函式的第二個對象，省略時為 D
 * @returns {boolean} 是否有對應的按鈕
 */
function clickRun(T, D, x, redraw, y = D) {
  const k = Object.keys(T).find((n) => D[n] || (D[n] !== undefined && CLICK_BLANK.has(n)));
  if (!k) return false;
  const r = T[k](D[k], x, y);
  if (r !== CLICK_OWN) redraw(r);
  return true;
}

/** 涵蓋這些表所有按鈕的選擇器 @param {...Record<string, any>} Ts */
const clickSel = (...Ts) =>
  Ts.flatMap((T) => Object.keys(T))
    .map((k) => '[data-' + k + ']')
    .join(',');
