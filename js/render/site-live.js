// 園區裡會動的人車：基地哨兵走動、行進的班兵、巡邏悍馬車；純畫面，用 S.t 換算位置，不用亂數、不改模擬狀態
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
/** 各基地的動線（基地座標）：car 巡邏車、run 跑步或行進的班兵；座標依長寬換算 */
const BASE_LIVE = {
  navy: (W, H, m) => {
    const e = navyWet(m, navyTurn(m), 0.5, H / 2) ? 1 : 0;
    return {
      tier: 'marine',
      car: [
        [e + 0.4, H / 2],
        [W - 0.3, H / 2],
      ],
      run: [
        [e + 0.4, 0.2],
        [e + 0.4, H - 0.2],
      ],
    };
  },
  afb: (W) => ({
    tier: 'infantry',
    car: [
      [0.3, 1.1],
      [W - 0.4, 1.1],
    ],
    run: [
      [W - 1.8, 1.865],
      [W - 0.6, 1.865],
    ],
  }),
  army: (W, H) => ({
    tier: 'infantry',
    car: [
      [2.285, 0.2],
      [2.285, H - 0.2],
    ],
    run: Array.from({ length: 20 }, (_, i) => [
      1.13 + Math.cos((i * TAU) / 20) * 0.88,
      0.74 + Math.sin((i * TAU) / 20) * 0.53,
    ]),
    loop: true,
  }),
  arms: (W) => ({
    tier: 'infantry',
    car: [
      [0.2, 1.765],
      [W - 0.4, 1.765],
    ],
    run: [
      [2.375, 0.2],
      [2.375, 1.6],
    ],
  }),
};
/** 現場倍率才看得到；夜裡由呼叫端先壓暗（畫在 mapNight 之前） */
function siteLive(c, x0, x1, y0, y1) {
  if (c < 44) return;
  const T = S.t;
  for (const m of LMK) {
    if (!m.base || m.x0 > x1 || m.x0 + m.w <= x0 || m.y0 > y1 || m.y0 + m.h <= y0) continue;
    const t = siteTurn(m),
      W = t & 1 ? m.h : m.w,
      H = t & 1 ? m.w : m.h,
      B = BASE_LIVE[m.base](W, H, m),
      len = B.car.length > 1 ? Math.hypot(B.car[1][0] - B.car[0][0], B.car[1][1] - B.car[0][1]) : 1;
    // 巡邏悍馬車來回
    const ph = (T * 0.12) / len,
      back = Math.floor(ph) % 2,
      w = sitePath(back ? B.car.slice().reverse() : B.car, ph, false),
      p = sitePt(m, c, t, w[0], w[1]);
    ctx.save();
    ctx.translate(p[0], p[1]);
    ctx.rotate(w[2] + p[2]);
    ctx.translate(0, c * 0.045); // 靠右行駛
    tacRtfCar(ctx, B.tier, c * 0.23, c * 0.11, 0, 0, 3, T, 'turret');
    ctx.restore();
    // 班兵兩路縱隊
    for (let i = 0; i < 8; i++) {
      const q = sitePath(B.run, T * (B.loop ? 0.02 : 0.035) - (i >> 1) * (B.loop ? 0.018 : 0.045), !!B.loop),
        s = (i % 2 ? 1 : -1) * 0.032,
        r = sitePt(m, c, t, q[0] - Math.sin(q[2]) * s, q[1] + Math.cos(q[2]) * s);
      sitePutMan(r[0], r[1], q[2] + r[2], c, B.tier, { step: Math.sin(T * 7 + (i >> 1)), gun: 'rifle' });
    }
  }
}
