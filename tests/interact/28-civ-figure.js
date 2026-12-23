// 互動回歸測試 79：民眾、病人與受困者的外觀由編號決定；只有軍醫院會有沒穿裝備的軍人
'use strict';

const { check, createAppSandbox } = require('./harness');

const civ79 = createAppSandbox({ seed: 41 }).run(`(() => {
  const o = {}, ids = Array.from({ length: 200 }, (_, i) => i);
  const g = document.createElement('canvas').getContext('2d');
  // 軍醫院官兵與民眾都有；其他醫院沒有軍人
  const n = {};
  for (const H of HOSP) n[H.n] = ids.filter((i) => hospMilLook(hospStyle(H.n), i).mil).length;
  const mil = HOSP.filter((H) => /軍/.test(H.n)).map((H) => H.n);
  o.two = mil.length === 2;
  o.some = mil.every((k) => n[k] > 60 && n[k] < 140);
  o.none = HOSP.every((H) => mil.includes(H.n) || n[H.n] === 0);
  o.kid = !hospMilLook(hospStyle(mil[0]), 1, { kid: 1, mil: 1 }).mil;
  // 同一個編號每次都長一樣，不同編號看得出差別
  o.same = ids.every((i) => JSON.stringify(civLook(i)) === JSON.stringify(civLook(i)));
  o.many = new Set(ids.map((i) => { const k = civLook(i); return [k.hs, k.coat, k.cut, k.hair].join(); })).size > 120;
  // 畫圖不會推進模擬亂數，也不改病人名單
  const head = civHead, seen = { mil: 0, cap: 0 };
  civHead = (g2, r, k, cx, cap) => { if (k.mil) seen.mil++; head(g2, r, k, cx, cap); };
  const st = JSON.stringify(S.hospPt || []), r0 = RNG_ST;
  for (const pose of ['lie', 'bed', 'carry', 'doa', 'stand', 'crouch', 'sit']) for (const vh of [1, 0.6, 0.2]) for (let i = 0; i < 12; i++) tacVicDraw(g, 0, 0, 14, 0, { pose, vh, seed: i, wave: i % 2, T: i });
  o.tacCiv = seen.mil === 0;
  const E = hospLoad(HOSP.findIndex((H) => H.n === mil[0])), P = hospvPlan(E);
  E.edPct = 100;
  hospHall(hospvPen(g, 14, 1, P.st), P.L, E, P.Q, new Map(P.Q.beds.map((b) => [b, { c: 0 }])), 1);
  o.seat = seen.mil > 0;
  civHead = head;
  o.clean = JSON.stringify(S.hospPt || []) === st && RNG_ST === r0;
  o.talk = hospEdLines('milArmy', {}).length > 4 && hospEdLines('milNavy', {}).length > 4;
  o.ok = Object.values(o).every(Boolean);
  o.n = n;
  return o;
})()`);
check('79. 民眾外觀由編號決定；軍醫院約一半是沒穿裝備的官兵，其他醫院沒有', civ79.ok, civ79);
