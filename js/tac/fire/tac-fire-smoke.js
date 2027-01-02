// 火煙模擬（續）：煙與熱煙氣流動、樓梯間煙囪效應、排煙設備、殘火復燃與受困者受害
'use strict';

/** 兩格之間的熱煙氣流動（mg > 0 由 a 流向 b）；流出的一側仍在燒，最低留到火勢的九成 */
function tacGasFlow(a, b, mg) {
  if (mg > 0) {
    b.gh = Math.min(1, (b.gh || 0) + mg);
    a.gh = Math.max(a.h * 0.9, (a.gh || 0) - mg * 0.35);
  } else if (mg < 0) {
    a.gh = Math.min(1, (a.gh || 0) - mg);
    b.gh = Math.max(b.h * 0.9, (b.gh || 0) + mg * 0.35);
  }
}
/** 同層經門與開口交換煙和熱煙氣 @param {FireCtx} X @param {number} stk 煙囪效應強度 */
function tacSmokeFlow(X, stk) {
  const { B, dt, F, N, fp } = X;
  // 煙與高溫熱煙氣（gh）流動：同層經門／開放口交換（含通風路徑加速），樓梯間與挑空區往上竄（煙囪效應同步帶熱）
  const midF = B.bf + (F - B.bf) / 2;
  const PP = tacPairs(B);
  for (let p = 0; p < PP.n; p++) {
    const ia = PP.pi[p],
      ib = PP.pj[p],
      a = B.cells[ia],
      b = B.cells[ib];
    if (a.s === b.s && (a.gh || 0) === (b.gh || 0)) continue; // 兩側煙與熱煙氣相同：交換量為 0，略過門窗狀態查詢
    const f = PP.pf[p],
      na = PP.pa[p],
      cc = PP.pb[p];
    const opA = tacOpn(B, na, cc, f),
      sh = !opA && tacShut(B, f, na, cc),
      lc = !opA && !sh && tacLeakC(B, f, na, cc);
    let k = opA ? 0.42 : sh ? 0.035 : lc ? 0.14 : 0.25;
    if (stk && f >= midF) {
      const sa = PP.pst[p] & 1,
        sb = PP.pst[p] & 2;
      if ((sa && a.s > b.s) || (sb && b.s > a.s)) k *= 1 + stk * 0.85;
    }
    if (B.out && B.wind) k *= a.s > b.s ? tacWF(B, na, cc) : tacWF(B, cc, na);
    // 通風路徑（Flow Path）加速熱煙流往排氣口方向
    const fpAB = fp.hotEdges.has(ia * N + ib),
      fpBA = fp.hotEdges.has(ib * N + ia);
    const kS = k * (fpAB && a.s >= b.s ? 1.9 : fpBA && b.s >= a.s ? 1.9 : 1);
    const m = (a.s - b.s) * dt * kS;
    a.s -= m;
    b.s += m;
    // 熱煙氣（gh）對流交換：開門／開放空間與通風路徑下熱氣迅速湧出；防火門關上可大幅阻隔
    const kG =
      (opA ? 0.38 : sh ? 0.015 : lc ? 0.11 : 0.22) *
      (fpAB && (a.gh || 0) >= (b.gh || 0) ? 1.85 : fpBA && (b.gh || 0) >= (a.gh || 0) ? 1.85 : 1);
    const mg = ((a.gh || 0) - (b.gh || 0)) * dt * kG;
    tacGasFlow(a, b, mg);
  }
}
/** 樓梯間與挑空區垂直煙柱與熱柱 @param {FireCtx} X @param {number} stk */
function tacSmokeRise(X, stk) {
  const { B, dt, W, F } = X;
  // 樓梯間與挑空區垂直煙柱與熱柱（煙囪效應）
  for (const n of B.L.N)
    if (n.ty === 'stair' || n.atr)
      for (let f = 0; f < F - 1; f++) {
        const a = B.cells[f * W + n.c],
          b = B.cells[(f + 1) * W + n.c];
        const ms = a.s * dt * (n.atr ? 0.32 : 0.2) * (n.atr ? 1 : 0.6 + stk) * (1 - b.s);
        a.s -= ms;
        b.s += ms;
        if ((a.gh || 0) > 0.08) {
          const mg = (a.gh || 0) * dt * (n.atr ? 0.42 : 0.18 + stk * 0.24) * (1 - (b.gh || 0));
          b.gh = Math.min(1, (b.gh || 0) + mg);
          a.gh = Math.max(a.h * 0.9, (a.gh || 0) - mg * 0.3);
        }
      }
}
/** 通風路徑拉火提醒 @param {FireCtx} X */
function tacFirePathWarn(X) {
  const { inc, B, N, fp } = X;
  // 通風路徑拉火提醒（一次）：當未壓制的猛烈火勢沿通風路徑往相鄰空間拉動熱煙
  if (!B.fpWarn && !B.out && fp.hotEdges.size >= 2) {
    for (const e of fp.hotEdges) {
      const sa = (e / N) | 0,
        sb = e % N,
        ca = B.cells[sa],
        cb = B.cells[sb];
      if (ca.h > 0.45 && !ca.wet && cb.h < 0.2 && (cb.gh || 0) > 0.32) {
        B.fpWarn = 1;
        radio(
          inc,
          '安全官',
          '通風路徑成形！' +
            tacNm(B, ca.f, ca.c) +
            '的高溫火煙正被拉往' +
            tacNm(B, cb.f, cb.c) +
            '方向，請關門控煙或盡快壓制火點！',
        );
        tacEvt(inc, B, 'warn', '通風路徑拉火：' + tacNm(B, ca.f, ca.c) + '→' + tacNm(B, cb.f, cb.c));
        break;
      }
    }
  }
}
/** 現場排煙設備的加成：正壓、負壓倍率與噴霧冷卻，以及機器人排煙的位置 @param {FireCtx} X */
function tacVentFans(X) {
  const { B, W } = X;
  let ppvM = 1,
    ppvCool = 0,
    npvM = 1,
    npvCool = 0;
  const rvSet = new Set();
  for (const q of B.sq) {
    if (q.down || !q.vcfg) continue;
    if (q.task === 'ppv') {
      const pm = (q.vcfg.ventMult || 1) + (q.vcfg.portFanQuiet ? 0.12 : 0);
      if (pm > ppvM) ppvM = pm;
      if (q.vcfg.ventCool) ppvCool = 1;
    }
    if (q.task === 'npv' && tacIn(q)) {
      if ((q.vcfg.ventMult || 1) > npvM) npvM = q.vcfg.ventMult;
      if (q.vcfg.ventCool) npvCool = 1;
    }
    if (q.ty === 'robot' && q.vcfg.roboVent && tacIn(q)) rvSet.add(q.f * W + q.c);
  }
  return { ppvM, ppvCool, npvM, npvCool, rvSet };
}
/** 一個空間的排煙速率；帶冷卻的排煙同時降溫 @param {FireCtx} X @param {any} x @param {number} idx @param {any} fan */
function tacSmokeOut(X, x, idx, fan) {
  const { B, dt, W, F, npv, pset } = X,
    { ppvM, ppvCool, npvM, npvCool, rvSet } = fan;
  let out = tacOpenAir(B, x) ? tacOutSmokeOut(B) : 0.004; // 露天的煙順風飄散
  const onP = pset.has(idx);
  if (x.v) out += 0.1 + (onP ? 0.18 * ppvM : 0);
  else if (tacDmAt(B, x)) out += 0.06; // 沒關的大門：煙從門的上半部流出去
  if (onP) out += 0.08 * ppvM;
  if (onP && ppvCool) {
    if (x.h > 0.04) x.h = Math.max(0.02, x.h - dt * 0.018);
    x.gh = Math.max(0, (x.gh || 0) - dt * 0.045);
  }
  if (rvSet.has(idx)) {
    out += 0.28;
    if (x.h > 0.04) x.h = Math.max(0.02, x.h - dt * 0.015);
    x.gh = Math.max(0, (x.gh || 0) - dt * 0.045);
  }
  if (x.ty === 'stair' && x.f === F - 1 && B.roof) out += 0.25;
  if (x.vv) out += 0.3;
  if (npv.has(idx)) {
    out += 0.35 * npvM;
    if (npvCool) {
      if (x.h > 0.04) x.h = Math.max(0.02, x.h - dt * 0.022);
      x.gh = Math.max(0, (x.gh || 0) - dt * 0.055);
    }
  } else if (npv.size && tacNb(B, x.f, x.c).some((o) => npv.has(x.f * W + o) && !tacShut(B, x.f, x.c, o)))
    out += 0.1 * npvM;
  return out;
}
/** 殘火：燒過、撲滅後還有可燃物的房間留有餘燼，沒人在場時偶爾復燃 @param {FireCtx} X @param {any} x */
function tacEmberStep(X, x) {
  const { inc, B, dt } = X;
  // 又燒起來了：原本的餘燼不算了，撲滅後重新計時
  if (x.emb && x.h >= 0.05) x.emb = 0;
  // 餘燼：燒過、撲滅後還有可燃物，沒做殘火處理就留著；沒人在場時偶爾復燃
  if (x.bd && x.h < 0.02 && x.fu > 0.1 && !x.ovh && !x.emb) {
    x.emb = 1;
    x.embT = x.li ? 420 : x.deep ? 300 : x.gr ? 30 : 150;
  }
  if (x.emb && (x.embT -= dt) <= 0) {
    x.emb = 0;
    x.ovh = 1;
  }
  if (
    x.emb &&
    x.h < 0.02 &&
    !B.sq.some((q) => q.f === x.f && q.c === x.c) &&
    rng() < dt * (x.li ? 0.012 : x.deep ? 0.005 : 0.0015) * (x.cfs ? 0.5 : 1) // CAFS 打熄的較不易復燃
  ) {
    x.h = x.li ? 0.3 : 0.15;
    x.emb = 0;
    x.dw = 0;
    radio(
      inc,
      '安全官',
      tacNm(B, x.f, x.c) + (x.li ? '鋰電池熱失控復燃！需持續大量灌水冷卻。' : '殘火復燃！請派員殘火處理。'),
    );
    B.rkN = (B.rkN || 0) + 1;
    tacEvt(inc, B, 'warn', tacNm(B, x.f, x.c) + '殘火復燃');
  }
}
/** 受困者受煙熱毒氣傷害 @param {FireCtx} X @param {any} x */
function tacVicHarm(X, x) {
  const { inc, B, dt } = X;
  x.vh = Math.min(
    1,
    x.vh - dt * (tacToxV(B, x) + Math.max(0, Math.max(x.h, (x.gh || 0) * 0.7) - 0.35) * 0.03 + tacTrauma(B, x)),
  );
  if (x.vh <= 0) {
    B.lost += x.vic;
    repLose(3 * x.vic, '受困者罹難', inc);
    radio(inc, '受理', tacNm(B, x.f, x.c) + '受困者 ' + x.vic + ' 名罹難（評鑑 -' + 3 * x.vic + '）。');
    x.vic = 0;
  }
}
