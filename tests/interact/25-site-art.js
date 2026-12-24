// 園區俯視圖與夜間燈光：每座基地、學校、警察單位、機場在白天／夜間都畫得出來；燈不會落在湖面、港池與過港隧道；只負責畫面，不動模擬狀態
'use strict';
const { check, createAppSandbox } = require('./harness');

const seeds = [1, 3, 11, 42].map((seed) =>
  createAppSandbox({ seed }).run(`(() => {
    const bad = [], hour = (h) => { S.t = Math.floor(S.t / DAY_LEN) * DAY_LEN + (((h - 6 + 24) % 24) / 24) * DAY_LEN; };
    paused = true;
    // 港池裡只有突堤與防波堤上有燈
    const HARBOUR = (x, y) => x < 0.5 || [2.35, 5.5, 8.6].some((q) => Math.abs(y - q) < 0.2);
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
        if (m.base === 'navy' && m.wet.has(K(Math.floor(x), Math.floor(y))) && !HARBOUR(x - m.x0, y - m.y0)) bad.push('燈在港池');
      }
    // 海軍基地的港池在左邊整排，外面就是海
    const nv = LMK.find((m) => m.base === 'navy');
    if (siteTurn(nv) !== 0 || nv.wet.size !== nv.fill * nv.h || ![0, 5, 10].every((j) => nv.wet.has(K(nv.x0, nv.y0 + j)) && TR[K(nv.x0 - 1, nv.y0 + j)] === 1)) bad.push('海軍基地沒有面海');
    return { ok: !bad.length, bad: [...new Set(bad)].slice(0, 8), n: spots.length };
  })()`),
);
check(
  '137. 園區俯視圖：基地、學校、警察單位、機場在白天與夜間都畫得出來，不影響模擬；燈不會亮在湖面上',
  seeds.every((r) => r.ok),
  seeds,
);

const air = createAppSandbox({ seed: 3 }).run(`(() => {
  const out = {};
  for (const [name, i] of [['civil', 0], ['afb', 1]]) {
    const f = airfields()[i], { r0, e, ry, ty } = f.F, P = f.papi, L = f.lamps;
    const w = P.filter((p) => p[0] < (r0 + e) / 2), t = P.filter((p) => p[0] > (r0 + e) / 2);
    const dist = (p) => (p[1] < ry ? ry - p[1] : p[1] - ry - 1);
    const col = (rgb, q) => L.filter((l) => l[3] === rgb && q(l)).length;
    out[name] = {
      // 09 進場朝東，PAPI 在左側＝北邊；27 進場朝西，在左側＝南邊；各四個燈箱，不在滑行道或跑道上
      side: w.length === 4 && t.length === 4 && w.every((p) => p[1] < ry) && t.every((p) => p[1] > ry + 1),
      clear: P.every((p) => dist(p) > 0.05 && !(p[1] > ty + 0.15 && p[1] < ty + 0.85) && (i || !RD[K(f.x + Math.floor(p[0]), f.y + Math.floor(p[1]))])),
      // 靠外兩盞白、靠跑道兩盞紅（在正常下滑道上）
      order: [w, t].every((a) => a.slice().sort((p, q) => dist(q) - dist(p)).every((p, k) => p[2] === k)),
      edge: col(RW_WHITE, (q) => Math.abs(q[1] - ry - 0.03) < 0.01) > (e - r0 - 9) * 1.9,
      ends: col(RW_GREEN, (q) => q[0] < r0) >= 8 && col(RW_GREEN, (q) => q[0] > e) >= 8,
      taxi: col(RW_BLUE, () => true) > 60,
      inside: L.concat(P).every((q) => q[0] > 0 && q[1] > 0 && q[0] < f.w && q[1] < f.h),
    };
  }
  return out;
})()`);
check(
  '138. 機場與空軍基地夜間燈光：跑道邊燈、綠色入口燈、藍色滑行道燈，兩端各有四盞 PAPI（外白內紅、在進場方向左側）',
  [air.civil, air.afb].every((a) => Object.values(a).every(Boolean)),
  air,
);

const lod = createAppSandbox({ seed: 3 }).run(`(() => {
  const real = ctx, log = [];
  const fake = new Proxy({ lineWidth: 1, measureText: () => ({ width: 9 }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) }, { get: (o, k) => (k in o ? o[k] : (...a) => { log.push([k, ...a]); }), set: (o, k, v) => ((o[k] = v), true) });
  const rec = (c, fn) => { log.length = 0; ctxSwap(fake); try { lodArt(c, fn); } finally { ctxSwap(real); } return log.filter((l) => /^(fill|stroke|fillRect|fillText)$/.test(l[0])).length; };
  const c = 30, m = c / 20;
  const big = () => ctx.fillRect(0, 0, 10 * m, 8 * m), small = () => ctx.fillRect(0, 0, 0.5 * m, 0.5 * m);
  // 縮放過的座標也要照實際公尺判斷
  const scaled = () => { ctx.save(); ctx.scale(c, c); ctx.fillRect(0, 0, 0.5, 0.4); ctx.fillRect(0, 0, 0.02, 0.02); ctx.beginPath(); ctx.arc(0, 0, 0.2, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, 0.02, 0, 7); ctx.fill(); ctx.restore(); };
  const pen = rec(c, big) === 1 && rec(c, small) === 0 && rec(c, scaled) === 2 && rec(c, () => ctx.fillText('x', 0, 0)) === 0 && rec(80, small) === 1 && rec(80, scaled) === 4;
  const raw = rec(c, () => lodRaw(small)) === 1;
  // 同一座基地：近景的筆數遠多於中景
  const site0 = sitePass, parks = parkPass, only = () => {};
  parkPass = only; // 園區廠房另外算
  const at = (q) => { log.length = 0; ctxSwap(fake); try { sitePass(q, 0, N - 1, 0, N - 1); } finally { ctxSwap(real); } return log.filter((l) => /^(fill|fillRect)$/.test(l[0])).length; };
  const n = [at(4), at(10), at(30), at(80)];
  sitePass = (...a) => (mapLod(a[0]) ? lodArt(a[0], () => parks(...a)) : parks(...a));
  const P = parkPlots().length, pn = [at(4), at(10), at(30), at(80)]; // 最遠時廠房一座一塊顏色，拉近一點有輪廓
  sitePass = site0; parkPass = parks;
  // 大設施的遠景：分區都在園區範圍內；軍港有海水藍與軍營綠，機場與空軍基地有跑道灰
  const has = (k, W, H, cols) => { const Z = SITE_FAR[k](W, H); return Z.every((z) => z[0] >= 0 && z[1] >= 0 && z[2] > 0 && z[3] > 0 && z[0] + z[2] <= W + 0.01 && z[1] + z[3] <= H + 0.01) && cols.every((q) => Z.some((z) => z[4] === q)); };
  const nv = LMK.find((q) => q.base === 'navy'), af = LMK.find((q) => q.base === 'afb'), ar = LMK.find((q) => q.base === 'army');
  const far = [has('navy', nv.w, nv.h, ['sea', 'camp', 'quay']), has('afb', af.w, af.h, ['runway', 'camp', 'grass']), has('airport', AP.x1 - AP.x0 + 1, AP.y1 - AP.y0 + 1, ['runway', 'apron', 'grass']), has('army', ar.w, ar.h, ['camp', 'dirt', 'grass'])];
  return { ok: pen && raw && n[0] < 60 && n[1] > n[0] && n[2] > n[1] * 2 && n[3] > n[2] * 2 && pn[0] === P && pn[1] > P * 2 && pn[2] > pn[1] * 1.5 && pn[3] > pn[2] * 1.5 && far.every(Boolean), pen, raw, n, P, pn, far };
})()`);
check('140. 遠近景：建物與車輛同一組門檻，最遠只有色塊、遠景有建物輪廓、中景略過小東西、近景才有全部細節', lod.ok, lod);
