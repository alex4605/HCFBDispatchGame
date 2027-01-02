// 每格的時間分配：記下這一格各段花了多久，讓可以分次做的工作（烤底圖、面板更新）避開已經很忙的那一格
'use strict';
/** 這一格：開始時間、主迴圈跑到哪、各段花了多久（模擬、地圖、面板）、面板更新順延了幾格、下一格要做的：調整地圖大小、量排版、畫詳情欄的圖 */
const FRAME = { t0: 0, at: 0, ms: { sim: 0, draw: 0, ui: 0 }, late: 0, wait: 0, size: false, fit: false, scene: false };
/** 面板換了內容，要等瀏覽器排好版再量寬高：在主迴圈裡更新的下一格就好，點按時更新的還要多等一格 */
const frameWait = () => void (FRAME.wait = FRAME.t0 ? 1 : 2);
/** 可以分次做的工作（烤底圖）這一格還能用幾毫秒：前面的工作已經花掉很多時間時就少做 @param {number} ms */
const frameLeft = (ms) => (FRAME.t0 ? Math.min(ms, 11 - (performance.now() - FRAME.t0)) : ms);
/** 記下剛做完的一段花了多久 @param {'sim' | 'draw' | 'ui'} k */
function frameMark(k) {
  const now = performance.now();
  FRAME.ms[k] = now - FRAME.at;
  FRAME.at = now;
}
