'use strict';
const { page, ok } = require('./common');

/** @param {any} b 瀏覽器 */
module.exports = async (b) => {
  const { p, errs } = await page(b);
  const r = await p.evaluate(() => {
    const f = baseF(SPOT[0], 0);
    const un = SPOT.filter((s) => f.D[K(s.x[0], s.x[1])] === INF).map((s) => s.n);
    let bad = 0;
    const pairs = [
      ['岡原', '林港'],
      ['左屯', '旗峰'],
      ['旗洲', '美里'],
      ['燕坪', '小澳'],
    ];
    for (const [a, c] of pairs) {
      const A = SPOT.find((s) => s.n === a),
        B = SPOT.find((s) => s.n === c),
        fb = field(B.x[0], B.x[1], 0),
        pa = chase(fb, { x: A.x[0], y: A.x[1] });
      if (!pa) {
        bad++;
        continue;
      }
      const full = [[A.x[0], A.x[1]], ...pa];
      for (let i = 1; i < full.length - 1; i++) {
        const k = K(...full[i]),
          kp = K(...full[i - 1]),
          kn = K(...full[i + 1]);
        if (
          HWL[k] &&
          ((RD[kp] === 4 && RD[kn] && RD[kn] !== 4 && RD[kn] !== 7 && !HWL[kn]) ||
            (RD[kn] === 4 && RD[kp] && RD[kp] !== 4 && RD[kp] !== 7 && !HWL[kp]))
        )
          bad++;
      }
    }
    return { un, bad, routes: ROUTES.length };
  });
  // 救護車在國道（含高架層）上要能找到醫院
  const hw = await p.evaluate(() => {
    const bad = [];
    for (let x = 0; x < N; x++)
      for (let y = 0; y < N; y++) {
        const k = K(x, y);
        if (!HWL[k] && RD[k] !== 4) continue;
        const t = toHosp({ x, y, code: '91' });
        if (!t.h || !t.p) bad.push([x, y]);
      }
    return bad;
  });
  ok('國道上的救護車可到醫院', !hw.length, hw.slice(0, 5));
  // 醫院的接線點要在醫院旁、是道路，且從分隊開得到
  const hb = await p.evaluate(() =>
    HOSP.filter(
      (h) =>
        !RD[K(h.x[0], h.x[1])] ||
        !h.cells.some((q) => Math.abs(q[0] - h.x[0]) + Math.abs(q[1] - h.x[1]) <= 2) ||
        baseF(h, 0).D[K(SPOT[2].x[0], SPOT[2].x[1])] === INF,
    ).map((h) => h.n),
  );
  ok('醫院接線點正確且可達', !hb.length, hb);
  ok('所有分隊可達', !r.un.length, r.un);
  ok('國道不在交會格轉換層', !r.bad, r);
  ok('地圖無錯誤', !errs.length, errs.slice(0, 3));
  await p.close();
};
