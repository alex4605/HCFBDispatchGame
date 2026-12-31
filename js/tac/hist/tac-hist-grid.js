// 歷史性案件總覽的格線：馬路格只留路寬，其餘全部讓給場地與作業區，場地邊緣與路緣切齊
// 總覽的繪製、點擊與拖放都從這裡取座標；格位編號（gx、gy）與路網規則不變
'use strict';
/** 路面兩側路緣石寬度（像素） */
const TAC_HIST_CURB = 2.4;
/** 只放馬路的欄與列（外環 0、7 與內環 2、5） */
const TAC_HIST_ROAD_TRK = new Set([0, 2, 5, 7]);

/** 由總覽外框算出每一格的位置 @returns {HistGridGeo} */
function tacHistGeo(x, y, w, h) {
  const rd = Math.max(15, Math.min(w * 0.045, h * 0.068)),
    trk = rd + TAC_HIST_CURB * 2;
  const edges = (at, len, n) => {
    const roads = [...TAC_HIST_ROAD_TRK].filter((i) => i < n).length,
      wide = (len - trk * roads) / (n - roads),
      a = [at];
    for (let i = 0; i < n; i++) a.push(a[i] + (TAC_HIST_ROAD_TRK.has(i) ? trk : wide));
    return a;
  };
  return { x, y, w, h, rd, xs: edges(x, w, TAC_HIST_COLS), ys: edges(y, h, TAC_HIST_ROWS) };
}
/** 某一格（或連續 nw×nh 格）的矩形 @param {HistGridGeo} G */
function tacHistCell(G, gx, gy, nw = 1, nh = 1) {
  const x = G.xs[gx],
    y = G.ys[gy];
  return { x, y, w: G.xs[gx + nw] - x, h: G.ys[gy + nh] - y };
}
/** 某一格的中心 @param {HistGridGeo} G @returns {[number, number]} */
const tacHistCtr = (G, gx, gy) => [(G.xs[gx] + G.xs[gx + 1]) / 2, (G.ys[gy] + G.ys[gy + 1]) / 2];
/** 四個街角（兩欄兩列，中間沒有馬路）的左上格；不是街角時為 null @returns {[number, number] | null} */
function tacHistCorner(gx, gy) {
  const cx = gx <= 1 ? 0 : gx >= 6 ? 6 : -1,
    cy = gy <= 1 ? 0 : gy >= 6 ? 6 : -1;
  return cx < 0 || cy < 0 ? null : [cx, cy];
}
/** 周邊空間占的矩形：四邊貼齊路緣；街角的空間用滿整個街角 @param {HistGridGeo} G @param {{gx: number, gy: number}} sp */
function tacHistSpRect(G, sp) {
  const c = tacHistCorner(sp.gx, sp.gy),
    r = c ? tacHistCell(G, c[0], c[1], 2, 2) : tacHistCell(G, sp.gx, sp.gy);
  return { x: r.x + 1, y: r.y + 1, w: r.w - 2, h: r.h - 2 };
}
/** 畫布座標落在哪個周邊空間 */
function tacHistSpAt(inc, x, y) {
  const H = inc && inc.hist,
    G = H && H._gridGeo;
  if (!G || !G.xs || !H.map) return null;
  return (
    H.map.spaces.find((s) => {
      const r = tacHistSpRect(G, s);
      return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    }) || null
  );
}
// 將畫布座標轉為 8x8 交通空間沙盤格位
function tacHistGridAt(inc, x, y) {
  const G = inc && inc.hist && inc.hist._gridGeo;
  if (!G || !G.xs) return null;
  if (x < G.x || y < G.y || x > G.x + G.w || y > G.y + G.h) return null;
  const at = (e, v) => {
    let i = 0;
    while (i < e.length - 2 && v >= e[i + 1]) i++;
    return i;
  };
  return { gx: at(G.xs, x), gy: at(G.ys, y) };
}
/** 路徑上的位置：依實際長度等速前進（馬路格與場地旁的路段長短不同） @param {HistGridGeo} G */
function tacHistPathPoint(G, path, pVal) {
  if (!path || !path.length) return { x: G.x, y: G.y, ang: 0 };
  const pts = path.map((p) => tacHistCtr(G, p[0], p[1]));
  if (pts.length === 1) return { x: pts[0][0], y: pts[0][1], ang: 0 };
  const len = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let left = Math.max(0, Math.min(1, pVal)) * len.reduce((a, b) => a + b, 0),
    i = 0;
  while (i < len.length - 1 && left > len[i]) left -= len[i++];
  const [x0, y0] = pts[i],
    [x1, y1] = pts[i + 1],
    f = len[i] ? Math.min(1, left / len[i]) : 0;
  return { x: x0 + (x1 - x0) * f, y: y0 + (y1 - y0) * f, ang: Math.atan2(y1 - y0, x1 - x0) };
}
