// 泡沫留在現場的痕跡：每個空間地面與牆面上的 CAFS 泡沫（fmA）、B 類泡沫毯（fmB），會被熱與清水消掉、也會慢慢析水塌掉
// 屬於模擬狀態（會存檔）：B 類泡沫毯還在的油池不會再被引燃；畫法在 js/tac/draw/tac-draw-foam.js。不使用亂數
'use strict';

/** 每秒累積、自然消退、受熱消退、被清水沖掉的速度 */
const FOAM_MARK = { up: 0.13, nb: 0.03, A: 0.0011, B: 0.002, heat: 0.05, wash: 0.02 };

/** 小組正在打的空間；人還沒到位或射不到時回傳 null @param {any} B @param {any} q */
function tacJetCell(B, q) {
  if (q.task === 'sky' || q.task === 'trans' || q.task === 'master')
    return q.tHold || q.lc === undefined ? null : tacCel(B, q.lf, q.lc) || null;
  if (q.f < 0) return null;
  if (q.task === 'attack' && (q.f !== q.tf || q.c !== q.tc)) return null;
  return q.task === 'attack' || q.task === 'guard' || q.task === 'confine' || q.task === 'overhaul'
    ? tacCel(B, q.f, q.c) || null
    : null;
}
/** 小組打這個空間時出的是哪一類泡沫；清水回傳空字串 @param {any} B @param {any} q @param {any} cl @returns {'A'|'B'|''} */
const tacFoamK = (B, q, cl) => (cl && tacFoamUse(B, q, cl) ? foamKindOf(q, wagLiquid(B, cl)) : '');

/**
 * 這組怎麼發泡（只影響畫法）：0 一般 CAFS、1 高倍率 CAFS 的乾泡沫、2 一般瞄子吸氣發泡（含機場消防車）
 * @param {any} q @returns {0|1|2}
 */
const tacFoamGen = (q) => {
  const u = foamUnit(q),
    b = (u.cfg && u.cfg.body) || {};
  return !u.cafs || u.code === '機' ? 2 : b.foam57 === 'cafs_hi' ? 1 : 0;
};

/** 每步更新泡沫痕跡 @param {any} B @param {number} dt @param {number} eff */
function tacFoamMarkStep(B, dt, eff) {
  const F = FOAM_MARK;
  if (eff > 0)
    for (const q of B.sq) {
      const op = wagOpen(q),
        x = op > 0 ? tacJetCell(B, q) : null,
        k = x ? tacFoamK(B, q, x) : '';
      if (!x || !k) continue;
      const f = k === 'A' ? 'fmA' : 'fmB',
        add = dt * F.up * Math.min(1, op);
      x[f] = Math.min(1, (x[f] || 0) + add);
      x.fmT = S.t;
      // 記下是哪種發泡，畫面照樣子畫；兩組打同一處時，等舊泡沫快消光才換樣子，免得來回跳
      if (x[f] < 0.1 || x[f + 'g'] === undefined) x[f + 'g'] = tacFoamGen(q);
      if (k === 'B') x.fmF3 = foamGrade(foamUnit(q).vstats || q.vcfg) === 'f3' ? 1 : 0;
      B.fmOn = 1;
      // B 類往四周流開，相連的油池也會蓋到一點
      if (k === 'B' && x.f < B.F)
        for (const o of tacNb(B, x.f, x.c)) {
          const y = tacCel(B, x.f, o);
          if (!tacShut(B, x.f, x.c, o)) y.fmB = Math.min(0.6, (y.fmB || 0) + (add * F.nb) / F.up);
        }
    }
  if (!B.fmOn) return;
  let left = 0;
  for (const x of B.rfCells ? B.cells.concat(B.rfCells) : B.cells) {
    if (!x.fmA && !x.fmB) continue;
    // 正在打清水的空間會把泡沫沖掉
    const w = x.wet && x.fmT !== S.t ? F.wash : 0;
    x.fmA = Math.max(0, (x.fmA || 0) - dt * (F.A + x.h * F.heat + w));
    x.fmB = Math.max(0, (x.fmB || 0) - dt * (F.B + x.h * F.heat + w));
    // 消光了就從頭累積，下次打又是一小片
    if (!x.fmA) x.fmAq = undefined;
    if (!x.fmB) x.fmBq = undefined;
    if (x.fmA || x.fmB) left = 1;
  }
  B.fmOn = left;
}
