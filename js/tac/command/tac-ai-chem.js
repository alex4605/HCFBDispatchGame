// 戰術 AI：化災與氣體——除污站、辨識、止漏、吸附油料、五用氣體偵測
'use strict';

/** 油料或管線瓦斯外洩：關閉遮斷閥、封堵油箱止漏 @param {any} A */
function tacAiLeakShut(A) {
  const { inc, B, free, take } = A;
  const lk = B.leak;
  if (lk && lk.on && !lk.np && !B.sq.some((y) => y.task === 'plug') && tacCel(B, lk.f, lk.c).h <= 0.4) {
    const r =
      free.find(
        (q) => (q.ty === 'pump' || q.ty === 'resc' || q.ty === 'hazmat' || q.ty === 'vent') && !tacIn(q) && !q.line,
      ) ||
      (B.out && B.sq.find((q) => q.task === 'rit' && !tacIn(q) && !q.down && (q.ty === 'resc' || q.ty === 'pump')));
    if (r && tacOrder(inc, r, 'plug', lk.f, lk.c, 1)) {
      take(r);
      radio(
        inc,
        r.cs,
        '前往' +
          tacNm(B, lk.f, lk.c) +
          (B.T && B.T.sc === 'lift'
            ? '切斷電梯電源。'
            : B.chem.veh
              ? '封堵油箱破口止漏。'
              : B.chem.fuel
                ? '關閉緊急遮斷閥止漏。'
                : '關斷氣源。'),
      );
    }
  }
}

/** 車輛漏油：止漏後（或同時）撒木屑、吸油棉吸附地面油料 @param {any} A */
function tacAiAbsorb(A) {
  const { inc, B, free, take } = A;
  const lk = B.leak;
  if (B.chem.veh && !B.sq.some((y) => y.task === 'neut')) {
    const x = B.cells.find(
      (y) => (y.pool || y.fuel) && y.fu > 0 && y.h < 0.05 && !y.cover && !(lk && lk.on && lk.f === y.f && lk.c === y.c),
    );
    const r =
      x && free.find((q) => (q.ty === 'pump' || q.ty === 'resc') && !q.line && tacCan(B, q, 'neut', x.f, x.c) === '');
    if (r && tacOrder(inc, r, 'neut', x.f, x.c, 1)) {
      take(r);
      radio(inc, r.cs, '前往' + tacNm(B, x.f, x.c) + '撒木屑吸附油料。');
    }
  }
}

/** 已經知道有消防衣擋不住的污染區：化工廠、辨識完成，或已有人走進去過 @param {any} inc @param {any} B */
const tacHzKnown = (inc, B) => !!(B.chem && !B.chem.fuel && (B.chemK || inc.lgRn || B.k === 'chemfire'));
/**
 * 已經知道有污染區（化工廠、辨識完成，或已有人穿消防衣走進去過）時，這一組照現在的穿著能不能去：路線與目的地都不經過消防衣擋不住的地方
 * @param {any} inc @param {any} B @param {any} q @param {any} x 目的地
 */
function tacGearOK(inc, B, q, x) {
  if (!tacHzKnown(inc, B) || q.ty === 'robot' || (q.ppe || 'F') !== 'F') return true;
  return (x.hz || 0) < 2 && !tacRoute(B, q, x.f, x.c).some((r) => (tacCel(B, r[0], r[1]).hz || 0) >= 2);
}

/** 化學品：化災應變隊或化災組換上足夠的防護後辨識、止漏 @param {any} A */
function tacAiHazmat(A) {
  const { inc, B, free, take } = A;
  const lk = B.leak,
    rk = { F: 0, C: 1, B: 2, A: 3 };
  if (!lk || (B.chemK && !lk.on)) return;
  const need = B.chemK ? ['', 'C', 'B', 'A'][B.chem.lv] : 'A',
    lc = tacCel(B, lk.f, lk.c),
    P = tacCP(B.chem);
  const hzOK = (q) =>
    (q.epa || q.ty === 'hazmat') && q.fat < 0.85 && (tacIn(q) ? rk[q.ppe || 'F'] >= rk[need] : !q.cont);
  const who = free.find((q) => q.epa && hzOK(q)) || free.find((q) => q.ty === 'hazmat' && hzOK(q));
  if (who) {
    if (rk[who.ppe || 'F'] < rk[need]) {
      if (!tacIn(who) && tacPPE(inc, B, who, need, 1)) take(who);
    } else if (!B.chemK) {
      // 化物辨識：若洩漏點正在起火，改於暖區／相鄰無明火且檢出濃度（cz>.03）處偵檢，避免 A 級衣衝進明火
      const edge = lc.h > 0.2 ? B.cells.filter((x) => x.cz > 0.03 && x.h <= 0.2).sort((a, b) => b.cz - a.cz)[0] : lc;
      if (edge && tacOrder(inc, who, 'ident', edge.f, edge.c, 1)) take(who);
    } else if (lk.on && !(P.wr && P.ph === 's') && lc.h <= 0.24 && tacOrder(inc, who, 'plug', lk.f, lk.c, 1)) take(who);
  }
}

/** 化災：開設除污站、通知環保單位，再依外洩種類處理 @param {any} A */
function tacAiChem(A) {
  const { inc, B, free, take } = A;
  if (
    !B.chem.fuel &&
    !B.st.decon &&
    (B.sq.some((q) => q.cont) || B.pts.some((p) => p.cont) || B.cells.some((x) => x.hz >= 2))
  )
    tacStnOpen(inc, B, 'decon', 1);
  tacCbAI(inc, B, free, take);
  if (!B.chem.fuel && !inc.epa && EPA_K(inc.k)) epaCall(inc, 1);
  if (B.chem.fuel || B.chem.util) {
    tacAiLeakShut(A);
    tacAiAbsorb(A);
  } else tacAiHazmat(A);
}

/** 悶燒、鋰電池、瓦斯外洩、住警器等案件：先派一組到起火點量測 @param {any} A */
function tacAiGas(A) {
  const { inc, B, free, take } = A;
  if (
    !B.aiGas &&
    (B.T.away || B.T.li || B.T.smk || B.T.elder || B.gasL || B.k === 'chemfire' || (B.sc && B.chem && B.chem.util))
  ) {
    const r =
      free.find((q) => (q.ty === 'resc' || q.ty === 'vent') && !tacIn(q)) ||
      free.find((q) => q.ty === 'pump' && !tacIn(q) && !q.line);
    if (r && tacOrder(inc, r, 'gas', B.of, B.oc, 1)) {
      B.aiGas = 1;
      take(r);
      radio(inc, r.cs, '攜五用氣體偵測器前往' + tacNm(B, B.of, B.oc) + '量測。');
    }
  }
}
