// 園區俯視圖與夜間燈光：每座基地、學校、警察單位、機場在白天／夜間都畫得出來；燈不會落在湖面、港池與過港隧道；只負責畫面，不動模擬狀態
'use strict';
const { check, createAppSandbox } = require('./harness');

const seeds = [1, 3, 11, 42].map((seed) =>
  createAppSandbox({ seed }).run(`(() => {
    const bad = [], hour = (h) => { S.t = Math.floor(S.t / DAY_LEN) * DAY_LEN + (((h - 6 + 24) % 24) / 24) * DAY_LEN; };
    paused = true;
    // 園區、機場、警訓中心在白天與夜裡、中倍率與現場倍率都畫得出來
    const spots = LMK.filter(siteArtOf).map((m) => [m.n, m.x0 + m.w / 2, m.y0 + m.h / 2]);
    spots.push(['機場', (AP.x0 + AP.x1) / 2, (AP.y0 + AP.y1) / 2], ['警訓', POL_TC.p[0], POL_TC.p[1]]);
    const t0 = S.t;
    for (const h of [11, 23]) {
      hour(h);
      const u0 = JSON.stringify(S.units), r0 = RNG_ST;
      for (const [n, x, y] of spots)
        for (const c of [24, 90]) {
          zoom = c / base;
          cam.x = x * c - cw / 2;
          cam.y = y * c - ch / 2;
          try { draw(); } catch (e) { bad.push(n + '@' + h + ':' + e.message); }
        }
      if (JSON.stringify(S.units) !== u0 || RNG_ST !== r0) bad.push('畫面動到模擬狀態');
    }
    if (PARKED) bad.push('停車旗標沒有還原');
    S.t = t0;
    // 地標的燈：都在自己的範圍邊上，不在湖面中央、不在海軍港池
    for (const { m, p } of siteLamps())
      for (const [x, y] of p) {
        if (x < m.x0 - 0.2 || y < m.y0 - 0.2 || x > m.x0 + m.w + 0.2 || y > m.y0 + m.h + 0.2) bad.push(m.n + '燈在外面');
        if (m.k === 'lake' && Math.hypot((x - m.x0) / m.w - 0.5, (y - m.y0) / m.h - 0.5) < 0.4) bad.push(m.n + '燈在湖面');
        if (m.base === 'navy' && m.wet.has(K(Math.floor(x), Math.floor(y))) && !navyWet(m, siteTurn(m), 0.5, 0.5)) bad.push('燈在港池');
      }
    // 直向基地是旋轉不是鏡射；海軍基地轉到海在左邊
    const nv = LMK.find((m) => m.base === 'navy');
    if (nv && !navyWet(nv, siteTurn(nv), 0.5, (siteTurn(nv) & 1 ? nv.w : nv.h) / 2)) bad.push('海軍基地沒有面海');
    return { ok: !bad.length, bad: [...new Set(bad)].slice(0, 8), n: spots.length };
  })()`),
);
check(
  '137. 園區俯視圖：基地、學校、警察單位、機場在白天與夜間都畫得出來，不影響模擬；燈不會亮在湖面上',
  seeds.every((r) => r.ok),
  seeds,
);

const air = createAppSandbox({ seed: 3 }).run(`(() => {
  const P = airportPapi(), ry = AL.runways[0], [r0, r1] = AL.rx, L = airportLamps();
  const w = P.filter((p) => p[0] < (r0 + r1) / 2), e = P.filter((p) => p[0] > (r0 + r1) / 2);
  const dist = (p) => (p[1] < ry ? ry - p[1] : p[1] - ry - 1);
  const col = (rgb, f) => L.filter((q) => q[3] === rgb && f(q)).length;
  return {
    // 09 進場朝東，PAPI 在左側＝北邊；27 進場朝西，在左側＝南邊；各四個燈箱，不在滑行道或跑道上
    side: w.length === 4 && e.length === 4 && w.every((p) => p[1] < ry) && e.every((p) => p[1] > ry + 1),
    clear: P.every((p) => dist(p) > 0.05 && !RD[K(AP.x0 + Math.floor(p[0]), AP.y0 + Math.floor(p[1]))]),
    // 靠外兩盞白、靠跑道兩盞紅（在正常下滑道上）
    order: [w, e].every((a) => a.slice().sort((p, q) => dist(q) - dist(p)).every((p, i) => p[2] === i)),
    edge: col(RW_WHITE, (q) => Math.abs(q[1] - ry - 0.03) < 0.01) > 30,
    ends: col(RW_GREEN, (q) => q[0] < r0) >= 8 && col(RW_GREEN, (q) => q[0] > r1 + 1) >= 8,
    taxi: col(RW_BLUE, () => true) > 60,
    inside: L.every((q) => q[0] > 0 && q[1] > 0 && q[0] < AP.x1 - AP.x0 + 1 && q[1] < AP.y1 - AP.y0 + 1),
  };
})()`);
check(
  '138. 機場夜間燈光：跑道邊燈、綠色入口燈、藍色滑行道燈，兩端各有四盞 PAPI（外白內紅、在進場方向左側）',
  Object.values(air).every(Boolean),
  air,
);
