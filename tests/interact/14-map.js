'use strict';
// 地圖底圖：縮放中只拉伸舊圖，停下來才分幀重烤，畫面不會凍住
const { check, createAppSandbox } = require('./harness');

const map103 = createAppSandbox({ seed: 4 }).run(`(() => {
  const o = {};
  const real = [drawTerrain, gridLines, performance.now];
  let cells = 0, max = 0, now = 1e6;
  drawTerrain = (c, x0, x1, y0, y1) => { cells += (x1 - x0 + 1) * (y1 - y0 + 1); now += 3; };
  gridLines = () => {};
  performance.now = () => now;
  try {
    const frame = (c) => { cells = 0; const r = mapBaseDraw(c, 0, 20, 0, 20); max = Math.max(max, cells); return r; };
    mapBgReset();
    zoomT = 0;
    o.first = frame(4) === true && bgScale === 4; // 第一張沒有舊圖可頂，直接烤完
    max = 0;
    // 縮放中：完全不重畫地形
    zoomT = now;
    o.zooming = [5, 6, 8].every((c) => frame(c) === false) && max === 0;
    // 停下：分好幾幀烤，每幀只畫一小部分，烤完才換上
    now += BG_HOLD + 1;
    let n = 0;
    while (!frame(8) && n < 200) n++;
    o.sliced = n > 5 && bgScale === 8 && max < (N * N) / 8;
    // 烤到一半又縮放：從新的比例重來
    zoomT = 0;
    frame(9);
    while (!frame(10) && n < 400) n++;
    o.restart = bgScale === 10;
  } finally {
    [drawTerrain, gridLines] = real;
    performance.now = real[2];
    mapBgReset();
  }
  o.n = max;
  return Object.assign(o, { ok: o.first && o.zooming && o.sliced && o.restart });
})()`);
check('103. 地圖縮放：途中只拉伸舊底圖，停下後分幀重烤，每幀只畫一小部分', map103.ok, map103);
