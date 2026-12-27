// 大地圖車輛名條：放大到現場畫面淡入的倍率時每輛車只有一個名條，名條不蓋住車身
'use strict';
const { check, createAppSandbox } = require('./harness');

const tag = createAppSandbox({ seed: 5 }).run(`(() => {
  GUIDE.off = true; trainSkip(); trainStart(10);
  const inc = S.inc.find((i) => i.id === TRAIN.inc);
  inc.rev = true; paused = true; TSTG.on = false;
  const us = S.units.filter((u) => CODE[u.code].s && !isBoat(u.code) && u.st === 'idle').slice(0, 3);
  us.forEach((u, i) => {
    Object.assign(u, { inc: inc.id, st: 'work', path: [], at: S.t - 20, x: inc.x + (i - 1) * 2, y: inc.y + 2, ox: 0, oy: 0, hd: (i * Math.PI) / 4 });
  });
  S.ix.m.set(inc.id, us);
  const bad = [], real = ctx.fillText;
  for (const c of [30, 45, 50, 55.9, 56, 58, 120]) {
    zoom = c / base; _MAP_VEH_VIS.clear();
    cam.x = (inc.x + 0.5) * c - cw / 2; cam.y = (inc.y + 1.5) * c - ch / 2;
    const seen = [];
    ctx.fillText = function (s, x, y) { seen.push([String(s), y]); return real.apply(this, arguments); };
    try { draw(); } finally { ctx.fillText = real; }
    for (const u of us) {
      const hit = seen.filter((q) => q[0].split(' ')[0] === u.cs);
      if (hit.length !== 1) { bad.push(c + ' ' + u.cs + ' 畫了 ' + hit.length + ' 次'); continue; }
      const [L, W] = mapLod(c) === 2 ? tacVehDim(u.code, c / MAP_SIG_CELL_M, 0, u, true) : mapVehSimpleDim(u, c);
      const low = mapUnitPos(u, c)[1] + (Math.abs(Math.sin(u.hd)) * L + Math.abs(Math.cos(u.hd)) * W) / 2;
      if (hit[0][1] - 6 < low) bad.push(c + ' ' + u.cs + ' 蓋住車身');
    }
  }
  return { ok: us.length === 3 && !bad.length, bad };
})()`);
check('354. 大地圖車輛名條：各倍率每車只畫一次，直向、斜向停的車也不會被名條蓋住', tag.ok, tag);
