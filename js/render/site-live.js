// 園區裡會動的人車：基地哨兵走動、行進的班兵、巡邏軍用越野車；純畫面，用 S.t 換算位置，不用亂數、不改模擬狀態
'use strict';
/** 折線上 t（0～1 循環）的位置與方向 @param {number[][]} P @param {boolean} loop 是否首尾相接 */
function sitePath(P, t, loop) {
  const Q = loop ? P.concat([P[0]]) : P,
    L = [0];
  for (let i = 1; i < Q.length; i++) L.push(L[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1]));
  const d = (((t % 1) + 1) % 1) * L[L.length - 1];
  let i = 1;
  while (i < L.length - 1 && L[i] < d) i++;
  const f = (d - L[i - 1]) / (L[i] - L[i - 1] || 1),
    a = Q[i - 1],
    b = Q[i];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0])];
}
/** 在地圖像素座標畫一個人 */
function sitePutMan(x, y, a, c, tier, o) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  tacRtfOfficer(ctx, tier, c * 0.025, o);
  ctx.restore();
}
/** 繞操場跑的一圈 */
const trackRun = (x, y, rx, ry) =>
  Array.from({ length: 24 }, (_, i) => [
    x + Math.cos((i * TAU) / 24) * rx * 0.88,
    y + Math.sin((i * TAU) / 24) * ry * 0.88,
  ]);
/**
 * 各基地的動線（基地座標）：cars 來回的巡邏車；runs 行進或跑步的班兵，loop 為繞圈；flag 升旗時隊伍第一列的中間
 * @type {Record<string, (W: number, H: number, m: any) => { tier: string, cars: number[][][], runs: { p: number[][], loop?: boolean }[], flag?: number[] }>}
 */
const BASE_LIVE = {
  navy: (W, H, m) => {
    const e = m.fill;
    return {
      tier: 'marine',
      flag: [e + 2.78, 6.3],
      cars: [
        [
          [e + 0.7, 5.31],
          [W - 0.4, 5.31],
        ],
        [
          [e + 4.8, 5.6],
          [e + 4.8, H - 0.3],
        ],
      ],
      runs: [
        { p: trackRun(e + 9.75, 8.12, 2.02, 1.02), loop: true },
        {
          p: [
            [e + 0.33, 5.2],
            [e + 0.33, H - 1.6],
          ],
        },
      ],
    };
  },
  afb: (W, H) => ({
    tier: 'infantry',
    flag: [AFB_ACAD + 2.8, 5.5],
    cars: [
      [
        [0.5, 6.59],
        [13.9, 6.59],
      ],
      [
        [AFB.r0 + 0.3, AFB.ty + 0.5],
        [AFB.e - 0.3, AFB.ty + 0.5],
      ],
    ],
    runs: [
      { p: trackRun(AFB_ACAD + 2.55, 7.68, 2.2, 1.02), loop: true },
      {
        p: [
          [AFB_ACAD + 5.77, 4.8],
          [AFB_ACAD + 5.77, H - 0.4],
        ],
      },
    ],
  }),
  army: (W, H) => ({
    tier: 'infantry',
    flag: [2, 1.5],
    cars: [
      [
        [0.4, ARMY_ROAD.y],
        [W - 0.4, ARMY_ROAD.y],
      ],
      [
        [ARMY_ROAD.x, 0.3],
        [ARMY_ROAD.x, H - 0.3],
      ],
    ],
    runs: [{ p: trackRun(...ARMY_TRACK), loop: true }],
  }),
  arms: (W) => ({
    tier: 'infantry',
    cars: [
      [
        [0.2, 1.765],
        [W - 0.4, 1.765],
      ],
    ],
    runs: [
      {
        p: [
          [2.375, 0.2],
          [2.375, 1.6],
        ],
      },
    ],
  }),
};
/** 基地作息（一天中的第幾小時）：升旗、清晨與傍晚繞操場跑步、上課日間行進、夜間巡查 */
function baseHours() {
  const h = gameMinOfDay() / 60;
  return {
    flag: h >= 7.6 && h < 8.2,
    run: (h >= 5.5 && h < 7.5) || (h >= 16.5 && h < 18),
    march: (h >= 8.5 && h < 11.5) || (h >= 13.5 && h < 16),
    night: h >= 21 || h < 5.5,
  };
}
/** 現場倍率才看得到；夜裡由呼叫端先壓暗（畫在 mapNight 之前） */
function siteLive(c, x0, x1, y0, y1) {
  if (c < SC_MAP) return;
  const T = S.t,
    now = baseHours();
  for (const m of LMK) {
    if (!m.base || m.x0 > x1 || m.x0 + m.w <= x0 || m.y0 > y1 || m.y0 + m.h <= y0) continue;
    const t = siteTurn(m),
      B = BASE_LIVE[m.base](t & 1 ? m.h : m.w, t & 1 ? m.w : m.h, m);
    // 巡邏軍用越野車來回
    B.cars.forEach((P, n) => {
      if (n && !now.march) return; // 平常一輛，日間勤務才兩輛
      const ph = (T * 0.12) / Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) + n * 0.4,
        w = sitePath(Math.floor(ph) % 2 ? P.slice().reverse() : P, ph, false),
        p = sitePt(m, c, t, w[0], w[1]);
      ctx.save();
      ctx.translate(p[0], p[1]);
      ctx.rotate(w[2] + p[2]);
      ctx.translate(0, c * 0.045); // 靠右行駛
      tacRtfCar(ctx, B.tier, c * 0.23, c * 0.11, 0, 0, 3 + n, T, 'turret');
      ctx.restore();
    });
    // 升旗：早上短短一段時間，一個班列隊、帶隊官面向隊伍
    if (now.flag && B.flag)
      for (let i = 0; i < 11; i++) {
        const lead = i === 10,
          r = sitePt(
            m,
            c,
            t,
            B.flag[0] + (lead ? 0 : ((i % 5) - 2) * 0.1),
            B.flag[1] + (lead ? -0.2 : (i > 4 ? 1 : 0) * 0.1),
          );
        sitePutMan(r[0], r[1], (lead ? 1 : -1) * (Math.PI / 2) + r[2], c, B.tier, {});
      }
    // 班兵兩路縱隊：繞操場的在清晨與傍晚，走道路的在日間；夜裡剩兩人巡查
    for (const { p: P, loop } of B.runs) {
      const men = loop ? (now.run ? 4 : 0) : now.march ? 4 : now.night ? 2 : 0;
      if (!men) continue;
      const L = P.reduce((a, q, i) => (i ? a + Math.hypot(q[0] - P[i - 1][0], q[1] - P[i - 1][1]) : 0), 0);
      for (let i = 0; i < men; i++) {
        const q = sitePath(P, (T * (loop ? 0.09 : 0.06) - (i >> 1) * 0.075) / L, !!loop),
          s = (i % 2 ? 1 : -1) * 0.032,
          r = sitePt(m, c, t, q[0] - Math.sin(q[2]) * s, q[1] + Math.cos(q[2]) * s);
        sitePutMan(r[0], r[1], q[2] + r[2], c, B.tier, { step: Math.sin(T * 7 + (i >> 1)), gun: 'rifle' });
      }
    }
  }
}
