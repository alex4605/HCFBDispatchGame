// 分組分區的位置（tac-stn-spots.js）：都在路上、不壓到車輛與彼此，交管在最外圈，聯訪區在封鎖線外
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const o = { road: true, apart: true, cars: true, ring: true, press: true, keep: true, rng: true, air: true }, seen = [];
  for (const k of ['mfire', 'hifire', 'fact', 'ship', 'gas', 'tactical', 'psych', 'crowd']) {
    let inc = null;
    // 抽到街道上的案件就換一件：道路現場的站點由 tac-road-spots.js 排
    for (let m = 0; m < 20 && (!inc || tacRsOn(inc.tac)); m++) {
      S.inc.length = 0;
      inc = null;
      for (let i = 0; i < 200 && !inc; i++) inc = spawn({ k });
      inc.rev = 1; sendLv(inc, 2); reindex();
      for (let n = 0; n < 4000 && onScene(inc).length < 7; n++) step(0.05);
      tacInit(inc);
    }
    const B = inc.tac;
    TAC.open = 1; TAC.id = inc.id; TAC.pl = { w: 1130, h: 720 };
    for (let n = 0; n < 100; n++) step(0.05);
    for (const d of TAC_STN) if (!/fwd|morgue|decon/.test(d.k) && !B.st[d.k]) B.st[d.k] = { u: null, side: B.arr, t: S.t, staff: 0 };
    const G = tacGeo(B), s0 = RNG_ST, P = tacStnPlan(inc, B, G), Q = tacQuayG(G), cars = B.rtf ? [] : tacParkPlan(inc, B, Q).cars,
      L = Object.entries(P.spots), on = (r, s) => { const f = Q.far[s]; return r[0] > f[0] - 6 && r[1] > f[1] - 16 && r[2] < f[0] + f[2] + 6 && r[3] < f[1] + f[3] + 16; };
    o.rng = o.rng && RNG_ST === s0;
    seen.push(k + ':' + L.length + '/' + P.ctl.length);
    for (const [n, p] of L) {
      if (!TAC_SIDES.some((s) => B.sd[s].road && on(p.r, s))) { o.road = false; seen.push('road ' + k + n); }
      if (L.some(([m, q]) => m !== n && tacSsHit(p.r, q.r))) { o.apart = false; seen.push('apart ' + k + n); }
      if (cars.some((c) => tacSsHit(p.r, [c.x - (c.vert ? c.wid : c.len) / 2, c.y - (c.vert ? c.len : c.wid) / 2, c.x + (c.vert ? c.wid : c.len) / 2, c.y + (c.vert ? c.len : c.wid) / 2]))) { o.cars = false; seen.push('cars ' + k + n); }
      const past = P.ctl.some((c) => { const hz = tacSsHz(c.s), v = hz ? p.x : p.y; return on(p.r, c.s) && (c.dir > 0 ? v < c.at : v > c.at); });
      if (n !== 'media' && past && !P.ctl.some((c) => on(p.r, c.s) && !past)) {
        const s = TAC_SIDES.filter((x) => B.sd[x].road && on(p.r, x));
        if (s.every((x) => P.ctl.some((c) => c.s === x && (c.dir > 0 ? (tacSsHz(x) ? p.x : p.y) < c.at : (tacSsHz(x) ? p.x : p.y) > c.at)))) { o.ring = false; seen.push('ring ' + k + n); }
      }
      if (n === 'media' && !past) { o.press = false; seen.push('press ' + k); }
    }
    if (L.length < 7) { o.road = false; seen.push('少了站點 ' + k); }
    // 有車離開、重新計算時，已經擺好的站點留在原位
    const icp = P.spots.icp;
    B.st.rehab = null;
    const P2 = tacStnPlan(inc, B, G);
    o.keep = o.keep && P2 !== P && P2.spots.icp === icp && !P2.spots.rehab;
    // 充填區跟著救助器材車
    const c71 = cars.find((c) => c.u.code === '71' && c.s === B.arr);
    if (c71 && !tacIsHistoric(inc, B) && B.st.air.u === c71.u.id && Math.hypot(P.spots.air.x - c71.x, P.spots.air.y - c71.y) > 260) { o.air = false; seen.push('air ' + k); }
  }
  o.seen = seen.join(' ');
  return o;
})()`);
check('482. 分組分區都在路邊，不壓到車輛與彼此；交管在最外圈，聯訪區在封鎖線外，充填區跟著救助器材車', Object.values(r).every((v) => v === true || typeof v === 'string'), r); // prettier-ignore
