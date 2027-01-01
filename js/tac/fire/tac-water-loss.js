// 水損與泡沫覆蓋的程度：跟炭化一樣是 0～1 的程度，打得越久越大（累積在 x.wq、x.fmAq、x.fmBq，單位是「一條線全開的秒數」）
// 只影響畫面與說明文字，不影響火勢；畫法在 js/tac/draw/tac-draw-water-loss.js。不使用亂數
'use strict';

/** 累積量換成程度：照試玩量到的射水量定：小房間一條線很快打完約三成、延燒的房間約六成、久燒的車輛與廢棄物接近全滿 */
const TAC_WL_T = 14,
  TAC_FL_T = 9;
/** 水損程度 0～1 @param {any} x */
const tacWaterLv = (x) => (x.wq > 0 ? 1 - Math.exp(-x.wq / TAC_WL_T) : 0);
/** 泡沫擴散程度 0～1；沒有累積紀錄的（舊存檔、化災覆蓋）用泡沫量代替 @param {number | undefined} v @param {number} a */
const tacFoamLv = (v, a = 0) => (v === undefined ? Math.min(1, a * 1.1) : 1 - Math.exp(-v / TAC_FL_T));
/** 程度的說法，跟炭化一樣分輕、中、重 @param {number} k */
const tacLossN = (k) => (k >= 0.65 ? '重度' : k >= 0.35 ? '中度' : '輕度');

/** 這個空間被灌了多少水：積滿後從開著的門漫到隔壁、沿樓梯往下流，再多就滲到樓下 @param {any} B @param {any} x @param {number} n */
function tacWaterAdd(B, x, n) {
  if (!(n > 0)) return;
  const v = n / tacSpan(B);
  x.wq = (x.wq || 0) + v;
  const k = tacWaterLv(x);
  if (B.out || x.f >= B.F || k < 0.4) return;
  for (const o of tacNb(B, x.f, x.c)) {
    if (tacShut(B, x.f, x.c, o)) continue;
    const y = tacCel(B, x.f, o);
    if ((y.wq || 0) < x.wq * 0.6) y.wq = (y.wq || 0) + v * 0.3;
    if (y.ty === 'stair')
      for (let f = x.f - 1; f >= B.bf; f--) tacCel(B, f, o).wq = (tacCel(B, f, o).wq || 0) + v * 0.12;
  }
  if (k > 0.55 && x.f > 0 && x.ty !== 'stair') {
    const d = tacCel(B, x.f - 1, x.c);
    d.wq = (d.wq || 0) + v * 0.3;
    d.wlk = 1; // 樓上滲下來的，畫成滴水的痕跡
  }
}
/** 每步：射水中的小組把水或泡沫加到正在打的空間 @param {any} inc @param {any} B @param {number} dt @param {number} eff */
function tacWaterLossStep(inc, B, dt, eff) {
  if (!(eff > 0)) return;
  for (const q of B.sq) {
    const op = wagOpen(q, B),
      x = op > 0 ? (q.task === 'hydro' && q.f >= 0 ? tacCel(B, q.f, q.c) : tacJetCell(B, q)) : null;
    if (!x) continue;
    const k = tacFoamK(B, q, x);
    if (k) {
      const f = k === 'A' ? 'fmAq' : 'fmBq';
      x[f] = (x[f] || 0) + (dt * op) / tacSpan(B);
      // CAFS 的水只有清水線的一小部分，一般瞄子打的泡沫還是帶很多水
      tacWaterAdd(B, x, dt * op * (tacFoamGen(q) === 2 ? 0.6 : 0.25));
      if (tacFoamLv(x[f], 1) > 0.6) tacFoamSpill(B, x, k, dt * op);
    } else {
      // 水霧的水珠細，打在熱的地方大多變成蒸汽，流到地上的比水柱少
      const fog = tacNzOf(inc, B, q) === 'fog';
      tacWaterAdd(B, x, dt * op * (1 - Math.min(0.5, x.h * (fog ? 0.8 : 0.35))) * (fog ? 0.75 : 1));
    }
  }
}
/** 泡沫堆滿後從開著的門往外擠 @param {any} B @param {any} x @param {string} k @param {number} n */
function tacFoamSpill(B, x, k, n) {
  if (B.out || x.f >= B.F) return;
  const f = k === 'A' ? 'fmA' : 'fmB';
  for (const o of tacNb(B, x.f, x.c)) {
    if (tacShut(B, x.f, x.c, o)) continue;
    const y = tacCel(B, x.f, o);
    if ((y[f] || 0) < 0.5) y[f] = (y[f] || 0) + n * 0.02;
    if ((y[f + 'q'] || 0) < x[f + 'q'] * 0.4) y[f + 'q'] = (y[f + 'q'] || 0) + (n * 0.2) / tacSpan(B);
    if (y[f + 'g'] === undefined) y[f + 'g'] = x[f + 'g'];
  }
}
/** 空間說明：水損與泡沫程度 @param {any} x @returns {[string, string][]} */
function tacLossRows(x) {
  const w = tacWaterLv(x),
    a = Math.max(x.fmA || 0, x.fmB || 0),
    f = a < 0.03 ? 0 : Math.max(x.fmA >= 0.03 ? tacFoamLv(x.fmAq, a) : 0, x.fmB >= 0.03 ? tacFoamLv(x.fmBq, a) : 0);
  /** @type {[string, string][]} */
  const L = [];
  if (w >= 0.08)
    L.push([
      '水損　' + tacLossN(w) + ' ' + Math.round(w * 100) + '%' +
        (x.wlk ? '（樓上滲水）' : w >= 0.65 ? '（積水，往外漫、滲到樓下）' : w >= 0.4 ? '（積水，漫到隔壁）' : ''),
      w >= 0.65 ? '#7fb6ea' : '#9db4c8',
    ]); // prettier-ignore
  if (f >= 0.05) L.push(['泡沫覆蓋　' + tacLossN(f) + ' ' + Math.round(f * 100) + '%', '#d9dfe2']);
  return L;
}
/** 結案報告：幾室有水損 @param {any} B */
function tacLossSum(B) {
  let n = 0,
    hv = 0,
    lk = 0;
  for (const x of B.cells) {
    const k = x.ty === 'room' ? tacWaterLv(x) : 0;
    if (k < 0.15) continue;
    n++;
    if (k >= 0.65) hv++;
    if (x.wlk) lk++;
  }
  return !n
    ? ''
    : n +
        (B.out ? ' 區' : ' 室') +
        '水損' +
        (hv ? '，其中 ' + hv + ' 處重度' : '') +
        (lk ? '，樓下 ' + lk + ' 室滲水' : '');
}
