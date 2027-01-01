// 拖曳救生艇：在高速公路上跟著拖車畫出來的位置走，不前後跳動；拖車上下高速公路也不瞬移
'use strict';
const { check, createAppSandbox } = require('./harness');

const r = createAppSandbox({ seed: 7 }).run(`(() => {
  const b = S.units.find((u) => u.code === '艇' && !u.ma && boatTowOf(u)), t = boatTowOf(b), s = SPOT[b.si];
  // 由分隊出發、走國道最多格的一條路線
  let best = null, bn = 0;
  for (const P of hwCurves())
    for (let i = 0; i < P.length; i += 9)
      for (const d of [3, 6]) {
        const x = Math.round(P[i].x) + d, y = Math.round(P[i].y);
        if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1 || !RD[K(x, y)]) continue;
        const p = chase(baseF({ x: [x, y], p: [x, y] }, 0), { x: s.x[0], y: s.x[1] });
        const n = p ? p.filter((q) => q[2]).length : 0;
        if (n > bn) { bn = n; best = p; }
      }
  const o = { cells: bn, frames: 0, back: 0, towBack: 0, over: 0, gap: 0, path: true };
  for (const c of [14, 32, 72]) {
    for (const u of [b, t]) Object.assign(u, { x: s.x[0], y: s.x[1], st: 'back', inc: null, turn: 0, parked: 0, jam: 0, path: best.map((q) => q.slice()) });
    b.towBy = b.towId = t.id;
    _MAP_VEH_VIS.clear();
    let pv = null;
    for (let i = 0; i < 20000 && t.path.length > 3; i++) {
      S.t += 1 / 60;
      stepUnit(t, 1 / 60);
      stepUnit(b, 1 / 60);
      const A = mapUnitVisual(t, c), B = mapUnitVisual(b, c), far = Math.hypot(A.cx - B.cx, A.cy - B.cy) / c;
      if (pv && hwPose(t)) {
        const fwd = (p, q) => ((p.cx - q.cx) * Math.cos(p.hd) + (p.cy - q.cy) * Math.sin(p.hd)) / c,
          len = (p, q) => Math.hypot(p.cx - q.cx, p.cy - q.cy) / c;
        o.frames++;
        if (fwd(B, pv.B) < -0.005) o.back++;
        if (fwd(A, pv.A) < -0.1) o.towBack++;
        o.over = Math.max(o.over, len(B, pv.B) - len(A, pv.A));
        o.gap = Math.max(o.gap, Math.abs(far - pv.far));
      }
      pv = { A, B, far };
    }
    o.path = o.path && b.path.length === t.path.length && b.path !== t.path;
  }
  return o;
})()`);
check(
  '503. 拖曳救生艇：高速公路上艇平順跟在拖車後面，不後退、不瞬移，剩餘路線與拖車一致',
  r.cells > 20 && r.frames > 2000 && !r.back && !r.towBack && r.over < 0.02 && r.gap < 0.05 && r.path,
  r,
);
