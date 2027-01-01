// 走路不飛、不來回跳：露天現場從車子那一側離場、屋外繞著現場走、醫院推床在快轉時只往前走
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = {};
  // 露天現場：從離自己車最近的一側出來；道路現場抬著人時往下游的傷患集結處
  let ex = 0, far = 0;
  for (const [id, s] of [['rtc', 2], ['hwy', 3]]) {
    titleOpen('quick'); quickStart(id, s);
    const inc = findInc(QT.inc), B = inc.tac, L = {}, C = {};
    B.played = 1; B.decN = 2;
    for (let n = 0; n < 3200 && !B.report; n++) {
      step(0.05);
      for (const q of B.sq) { if (L[q.u] >= 0 && q.f < 0) { ex++; if (q.side !== (C[q.u] && tacRsOn(B) ? tacRsDn(B) : q.tside)) far++; } L[q.u] = q.f; C[q.u] = q.carry; }
    }
    tacOutroEnd();
  }
  o.exit = [ex, far];
  // 屋外由東側到西側：不穿過現場，速度有上限，而且走得到
  const G = { bx: 100, by: 100, bw: 300, bh: 200, t: 60, nb: tacNbGaps({ out: 1, sd: { n: {}, e: {}, s: {}, w: {} } }, 8, false, 10) }, a = [425, 200], b = [75, 200];
  const P = tacPerim(G, a, b);
  o.round = P.length === 4 && P.every((p, i) => !i || !tacCrossBld(G, P[i - 1], p));
  TAC.vis = {}; TAC.vf = 0; TAC.spd = 0.3;
  const q = { u: 'x' };
  tacSquadGlide(G, q, a, 0.05);
  let max = 0, inside = 0, x = a[0], y = a[1], n = 0;
  for (; n < 600 && Math.hypot(x - b[0], y - b[1]) > 1; n++) {
    const v = tacSquadGlide(G, q, b, 0.05);
    max = Math.max(max, Math.hypot(v.x - x, v.y - y) / 0.05 / G.t); x = v.x; y = v.y;
    if (x > 106 && x < 394 && y > 106 && y < 294) inside++;
  }
  o.glide = [+max.toFixed(1), inside, n];
  // 走到一半的進度：方向不變接著走，方向改了重新起步
  const w = { u: 'y', f: -1, tf: -1, side: 'e', tside: 'e', ws: 'w', task: 'cover' };
  for (let i = 0; i < 40; i++) tacOutStep({}, { sd: {} }, w, 0.1);
  const half = w.wkS; w.ws = 'n'; tacOutStep({}, { sd: {} }, w, 0.1);
  o.turn = Math.abs(half - 4) < 0.01 && w.wkS < 0.2 && w.side === 'e';
  // 醫院推床：倍率每一格都在抖，推床只能往前；同一格問兩次不會多走
  const p = {}, t0 = S.t, r0 = gateRate;
  let e = -1, back = 0, twice = 0;
  for (let i = 0; i < 400; i++) {
    S.t += 0.05; gateRate = 1 + 3 * ((i * 7) % 10) / 10;
    const v = hospPace(p, t0, gateRate);
    if (v < e) back++;
    if (hospPace(p, t0, gateRate) !== v) twice++;
    e = v;
  }
  gateRate = r0;
  o.cot = [back, twice, +e.toFixed(1)];
  // 外來的救護車停好就不換格
  const b1 = hospGuestBay(0, 9001);
  HOSP_AT.set('t78', { hi: 0, slot: 0, bay: b1, sx: 0, sy: 0 });
  o.bay = hospGuestBay(0, 9001) === b1 && hospGuestBay(0, 9003) !== b1;
  HOSP_AT.delete('t78');
  return o;
})()`);
check(
  '228. 露天現場從車子那一側離場、屋外繞著走不穿越現場、改方向才重新起步',
  r.exit[0] > 8 && r.exit[1] <= 1 && r.round && r.glide[0] < 5 && r.glide[1] === 0 && r.glide[2] < 500 && r.turn,
  r,
);
check(
  '229. 醫院推床在快轉時只往前走、外來救護車停好不換格',
  r.cot[0] === 0 && r.cot[1] === 0 && r.cot[2] > 5 && r.bay,
  r,
);
