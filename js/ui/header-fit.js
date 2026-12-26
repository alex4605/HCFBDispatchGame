// 桌面頂欄固定一排：量剩餘寬度，不夠就逐級收納（各級收什麼見 css/layout-responsive.css 的 header.fit1～fit8）
// 不用固定斷點：數字長短、待辦數、災害標籤與字型都會改變所需寬度
const HDR_FIT_MAX = 8;
/** 目前收到第幾級 */
let hdrFitLv = 0;
/** 上次量測時的寬度與內容；沒變就不重量 */
let hdrFitSig = '',
  hdrFitW = 0;

/** @param {Element} h 頂欄 @param {number} lv 收納級數 */
function hdrFitSet(h, lv) {
  for (let i = 1; i <= HDR_FIT_MAX; i++) h.classList.toggle('fit' + i, i <= lv);
}

/** 頂欄寬度或內容改變時重新決定收納級數；手機版面有自己的排法，不處理 */
function headerFit() {
  const h = /** @type {HTMLElement | null} */ (document.querySelector('header'));
  const sp = /** @type {HTMLElement | null} */ (h && h.querySelector('.sp'));
  if (!h || !sp || !h.offsetWidth) return; // 標題畫面開著時頂欄是隱藏的
  if (isPhone()) {
    if (hdrFitLv) hdrFitSet(h, (hdrFitLv = 0));
    hdrFitSig = '';
    return;
  }
  const w = h.offsetWidth;
  const sig = [
    w,
    (h.textContent || '').replace(/\d/g, '0'),
    $('hHold').hidden,
    $('btnSday').hidden,
    $('btnSpd').className,
    $('app').dataset.density,
  ].join('|');
  if (sig === hdrFitSig) return;
  hdrFitSig = sig;
  // 寬度沒變時要多出一段空間才放回來，避免數字長短變動時按鈕反覆進出 ☰
  const back = w === hdrFitW ? 40 : 8;
  let lv = 0;
  for (; lv <= HDR_FIT_MAX; lv++) {
    hdrFitSet(h, lv);
    if (sp.offsetWidth >= (lv < hdrFitLv ? back : 8)) break;
  }
  hdrFitLv = Math.min(lv, HDR_FIT_MAX);
  hdrFitW = w;
}

window.addEventListener('resize', headerFit);
// 字型晚到會改變字寬，載入後重量一次
if (document.fonts && document.fonts.ready)
  document.fonts.ready.then(() => {
    hdrFitSig = '';
    headerFit();
  });
