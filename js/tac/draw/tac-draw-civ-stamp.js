// 民眾小圖：同一個人、同一個姿勢先畫成小圖，之後直接貼上，畫面上有上百人也不會變慢
// 只用在會走來走去或站著等的民眾；受困者、傷患與救災人員仍然逐筆畫。只影響畫面
'use strict';

const CIV_SPR_H = 2.1; // 小圖半邊長（以 r 為單位），放得下手腳與影子
const CIV_SPR_MAX = 600; // 最多存幾張，超過就丟掉最久沒用的
/** 已畫好的小圖；畫不出來的存 null @type {Map<string, any>} */
const CIV_SPR = new Map();
/** 一步分成四格 */
const CIV_STEP = [0.9, 0.2, -0.9, -0.2];
/** 走到第幾格 @param {number} ph 走了幾步（可以有小數） */
const civStep = (ph) => ((Math.floor(ph * 4) % 4) + 4) % 4;

/** 依畫面實際大小挑一張清楚的小圖；環境不支援就回傳 null @param {string} id 同一張圖的代號 @param {number} px 螢幕上的 r（像素） @param {() => any} o tacCivFig 的參數，要畫時才算 */
function civSprite(id, px, o) {
  const R = px <= 5 ? 7 : px <= 12 ? 14 : 28,
    key = id + '/' + R;
  let im = CIV_SPR.get(key);
  if (im !== undefined) {
    CIV_SPR.delete(key);
    CIV_SPR.set(key, im);
    return im;
  }
  const cv = document.createElement('canvas');
  cv.width = cv.height = Math.ceil(R * CIV_SPR_H * 2);
  const q = cv.getContext('2d');
  im = null;
  if (q) {
    // 頭燈與夜色跟著主畫面的座標算，畫小圖時先關掉
    const m = SKY_CREW.m,
      out = SKY_OUT;
    SKY_CREW.m = null;
    SKY_OUT = null;
    q.translate(R * CIV_SPR_H, R * CIV_SPR_H);
    const p = o();
    if (p.fig)
      p.fig(q, R); // 不是民眾：呼叫端自己畫
    else tacCivFig(q, R, { ...p, T: 0 });
    SKY_CREW.m = m;
    SKY_OUT = out;
    im = cv;
  }
  CIV_SPR.set(key, im);
  if (CIV_SPR.size > CIV_SPR_MAX) CIV_SPR.delete(/** @type {string} */ (CIV_SPR.keys().next().value));
  return im;
}
/** 在 (x, y) 貼一位民眾，a 為面向 @param {CanvasRenderingContext2D} g @param {string} id @param {number} x @param {number} y @param {number} a @param {number} r @param {() => any} o */
function civStamp(g, id, x, y, a, r, o) {
  const m = g.getTransform && g.getTransform(),
    im = civSprite(id, r * (m ? Math.hypot(m.a, m.b) || 1 : 1), o);
  if (!im) return;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.drawImage(im, -r * CIV_SPR_H, -r * CIV_SPR_H, r * CIV_SPR_H * 2, r * CIV_SPR_H * 2);
  g.restore();
}
