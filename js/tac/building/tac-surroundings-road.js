// 建物四周的地塊（道路與標線在 tac-road-paint.js；建物設備、排煙、交通與疏散在 tac-building-systems.js）
'use strict';

// 四周沒有道路的那幾側在 tac-band-land.js
// 建物面向這條帶的那一邊（帶在北側時，建物在它的南邊）
const tacBandIn = (b, s) =>
  s === 'n'
    ? [b[0], b[1] + b[3], b[0] + b[2], b[1] + b[3]]
    : s === 's'
      ? [b[0], b[1], b[0] + b[2], b[1]]
      : s === 'w'
        ? [b[0] + b[2], b[1], b[0] + b[2], b[1] + b[3]]
        : [b[0], b[1], b[0], b[1] + b[3]];
/** 四側道路帶在建物範圍內的起訖座標（扣掉轉角） @param {Record<string, number[]>} bd */
function tacBandSeg(bd) {
  const h = [bd.w[0] + bd.w[2], bd.e[0]],
    v = [bd.n[1] + bd.n[3], bd.s[1]];
  return { n: h, s: h, w: v, e: v };
}
