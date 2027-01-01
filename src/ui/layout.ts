// 版面斷點：觸控版面 = 寬度 ≤ 820px、觸控螢幕高度 ≤ 500px（手機橫放），或寬度 ≤ 1024px 的觸控螢幕（平板橫放）
// CSS 的 @media 條件須與 PHONE_MQ 一致（tests/regress.js lint 會檢查）

export const PHONE_MQ =
  '(max-width:820px),(max-height:500px) and (pointer:coarse),(max-width:1024px) and (pointer:coarse)';

/** 查詢結果物件會自己跟著視窗更新，留著重用；每次都重新解析這串條件，一格要做好幾十次 */
let phoneMq: MediaQueryList | null = null;

/** 目前是否使用手機版面 */
export function isPhone(): boolean {
  if (typeof matchMedia === 'function') {
    if (!phoneMq) phoneMq = matchMedia(PHONE_MQ);
    return phoneMq.matches;
  }
  return typeof innerWidth === 'number' && innerWidth <= 820;
}
