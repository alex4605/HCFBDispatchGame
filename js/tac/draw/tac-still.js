// 不動的圖層與圖塊：鏡頭停著、內容也沒變時，先存成圖，之後每一格只貼圖；鏡頭在動或內容在變就照常逐筆畫
// 存的是同一個位置、同一個比例的像素，貼上去和直接畫看起來一樣。只影響速度，不影響畫面與模擬
'use strict';

/** 整張圖層 @type {Record<string, { cv: HTMLCanvasElement | null, key: string, last: string, B: any }>} */
const TAC_STILL = {};
/** 圖塊；n 最後一次用到是第幾格 @type {Map<string, { cv: HTMLCanvasElement | null, key: string, last: string, n: number }>} */
const TAC_SPR = new Map();
const TAC_SPR_KEEP = 240; // 幾格沒用到就丟掉
/** 圖塊屬於哪一場、畫到第幾格 @type {{ B: any, n: number }} */
const TAC_SPR_AT = { B: null, n: 0 };
/** 字型陸續下載，每到一批就重存一次，圖上的字才會跟著換 */
let tacFontN = 0;
if (document.fonts && document.fonts.addEventListener)
  document.fonts.addEventListener('loadingdone', () => void tacFontN++);

/** 存圖用的畫布要放在頁面上（隱藏），字距與字體平滑才會和主畫面一樣 @type {HTMLElement | null} */
let tacStillBox = null;
function tacStillCv() {
  if (!tacStillBox) {
    tacStillBox = document.createElement('div');
    tacStillBox.hidden = true;
    document.body.appendChild(tacStillBox);
  }
  return tacStillBox.appendChild(document.createElement('canvas'));
}
/** 整張畫布大小的一層 @param {any} g @param {string} id @param {string} sub 內容的識別 @param {(q: any) => void} draw */
function tacStill(g, id, sub, draw) {
  const cv = g.canvas,
    m = cv ? g.getTransform() : null;
  if (!m) return draw(g);
  const C = TAC_STILL[id] || (TAC_STILL[id] = { cv: null, key: '', last: '', B: null }),
    inc = findInc(TAC.id),
    v = TAC.vr || { x: 0, y: 0, w: 0, h: 0 },
    key = [TAC.id, cv.width, cv.height, m.a, m.b, m.c, m.d, m.e, m.f, v.x, v.y, v.w, v.h, tacFontN, sub].join('|');
  // 換了一場（快速戰術每場的案件編號可能相同）就不能沿用
  if (C.B !== (inc && inc.tac)) {
    C.B = inc && inc.tac;
    C.key = C.last = '';
  }
  if (C.key !== key) {
    const still = C.last === key; // 連續兩幀停在同一處才存
    C.last = key;
    if (!still) return draw(g);
    if (!C.cv) C.cv = tacStillCv();
    C.cv.width = cv.width;
    C.cv.height = cv.height;
    const q = C.cv.getContext('2d');
    q.setTransform(m.a, m.b, m.c, m.d, m.e, m.f);
    draw(q);
    C.key = key;
  }
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(C.cv, 0, 0);
  g.restore();
}

/**
 * 一小塊：一輛車的車身、一個房間的地板。畫的東西不能超出 box，也不能有會隨時間動的部分
 * @param {any} g @param {string} id 哪一塊 @param {string} sub 內容的識別 @param {number[]} box 範圍 x0, y0, x1, y1（目前座標）
 * @param {(q: any) => void} draw
 */
function tacSprite(g, id, sub, box, draw) {
  // 半透明時整塊一起淡掉和逐筆淡掉不一樣，照常畫；只存戰術畫布，其他小畫布不存
  const m = g === tctx && g.globalAlpha === 1 && g.getTransform ? g.getTransform() : null;
  if (!m) {
    g.save();
    draw(g);
    g.restore();
    return;
  }
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1e9,
    y1 = -1e9;
  for (const x of [box[0], box[2]])
    for (const y of [box[1], box[3]]) {
      const u = m.a * x + m.c * y + m.e,
        w = m.b * x + m.d * y + m.f;
      x0 = Math.min(x0, u);
      x1 = Math.max(x1, u);
      y0 = Math.min(y0, w);
      y1 = Math.max(y1, w);
    }
  x0 = Math.floor(x0) - 1;
  y0 = Math.floor(y0) - 1;
  x1 = Math.ceil(x1) + 1;
  y1 = Math.ceil(y1) + 1;
  // 整塊在畫面外
  if (x1 <= 0 || y1 <= 0 || x0 >= g.canvas.width || y0 >= g.canvas.height) return;
  let C = TAC_SPR.get(id);
  if (!C) TAC_SPR.set(id, (C = { cv: null, key: '', last: '', n: 0 }));
  C.n = TAC_SPR_AT.n;
  const key = [m.a, m.b, m.c, m.d, m.e, m.f, tacFontN, sub].join('|');
  if (C.key !== key) {
    const still = C.last === key;
    C.last = key;
    // 放得很大時不存，免得佔太多記憶體
    if (!still || (x1 - x0) * (y1 - y0) > g.canvas.width * g.canvas.height) {
      g.save();
      draw(g);
      g.restore();
      return;
    }
    if (!C.cv) C.cv = tacStillCv();
    C.cv.width = x1 - x0;
    C.cv.height = y1 - y0;
    const q = C.cv.getContext('2d');
    q.setTransform(m.a, m.b, m.c, m.d, m.e - x0, m.f - y0);
    draw(q);
    C.key = key;
  }
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(C.cv, x0, y0);
  g.restore();
}
/** @param {string} id */
function tacSpriteDrop(id) {
  const C = TAC_SPR.get(id);
  if (C && C.cv) C.cv.remove();
  TAC_SPR.delete(id);
}
/** 每一格開始時呼叫：換了一場就全部丟掉，太久沒用到的也丟掉 @param {any} B */
function tacSpriteFrame(B) {
  const A = TAC_SPR_AT;
  if (A.B !== B) {
    A.B = B;
    for (const k of TAC_SPR.keys()) tacSpriteDrop(k);
  }
  if (++A.n % 60) return;
  for (const [k, c] of TAC_SPR) if (A.n - c.n > TAC_SPR_KEEP) tacSpriteDrop(k);
}
