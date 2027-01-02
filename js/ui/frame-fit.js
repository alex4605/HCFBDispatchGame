// 面板更新後要量寬高的收尾：地圖大小、頂欄收納、分頁捲動、詳情欄導覽鈕。排在瀏覽器排好版之後，不必為了量尺寸再排一次
'use strict';
let hqTabSeen = '';
/** 手機局處分頁為橫向捲動列：切換後把目前局處捲進畫面 */
function hqTabShow() {
  if (sel !== HQ_ID || hqTab === hqTabSeen) return;
  hqTabSeen = hqTab;
  const on = /** @type {HTMLElement | null} */ (document.querySelector('#detail .hqtab.on'));
  const bar = on && on.parentElement;
  if (on && bar && bar.scrollWidth > bar.clientWidth)
    bar.scrollLeft = Math.max(0, on.offsetLeft - bar.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2);
}
/** 上一格更新面板後的收尾：這時瀏覽器已經排好版，量寬高不必再排一次 */
function frameFit() {
  if (FRAME.wait && --FRAME.wait) return;
  if (FRAME.size) {
    // 地圖換大小要重畫一大塊，其餘再晚一格
    FRAME.size = false;
    FRAME.wait = 1;
    return size(true);
  }
  if (FRAME.fit) {
    FRAME.fit = false;
    headerFit();
    hqTabShow();
    detNavTick();
    // 剛換頁：整間辦公室的圖再晚一格畫
    if (FRAME.scene) FRAME.wait = 1;
  }
}
