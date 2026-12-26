// 補消防栓：郊區過渡帶與鄉間的幹道不再整段沒有消防栓；山區（隧道洞口除外）、田間小路、農地工廠旁維持沒有；舊存檔讀進來也有
'use strict';
const { check, createAppSandbox } = require('./harness.js');

const run = (seed) =>
  createAppSandbox({ seed }).run(`(() => {
  const o = {}, all = JSON.stringify(S.hyd);
  const hs = new Set(S.hyd.map((h) => K(h[0], h[1])));
  o['同一格不會有兩支'] = hs.size === S.hyd.length;
  // 從所有消防栓沿路往外算
  const D = new Uint8Array(N * N).fill(255);
  for (const h of S.hyd) hydSpread(D, h);
  let farm = 0, far = 0;
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
    const g = hydGap(x, y), k = K(x, y);
    if (g && D[k] >= g) far++;
    if (g && TR[k] === 5 && hs.has(k)) farm++;
  }
  o['該補的路段沿路都夠近'] = far === 0;
  o['農地旁的幹道有消防栓'] = farm > 50;
  o['山區與田間小路沒有補'] = !S.hyd.some(([x, y]) => TR[K(x, y)] === 2 && (!MTN_TC || !MTN_TC.x || MTN_TC.x[0] !== x || MTN_TC.x[1] !== y)
      && !TUNNELS.some((T) => T.mouths.some((m) => m.a[0] === x && m.a[1] === y)))
    && !S.hyd.some(([x, y]) => TR[K(x, y)] === 5 && RD[K(x, y)] === 1);
  o['農地工廠旁沒有'] = !S.hyd.some(([x, y]) => hydGap(x, y) === 0 && TR[K(x, y)] === 5 && !inFacility(x, y)
    && LMK.some((m) => m.hid && Math.abs(m.p[0] - x) + Math.abs(m.p[1] - y) <= 5));
  hydrantFill();
  o['再補一次不會多'] = JSON.stringify(S.hyd) === all;
  // 舊版存檔：地圖種子相同，消防栓就相同
  const v = saveSnapshot();
  v.v = 6;
  reset(S.seed + 1);
  o['換地圖會不同'] = JSON.stringify(S.hyd) !== all;
  o['舊存檔讀進來也有'] = saveApply(v) === '' && JSON.stringify(S.hyd) === all;
  return o;
})()`);

for (const seed of [1, 6])
  for (const [k, v] of Object.entries(run(seed))) check('補消防栓（地圖 ' + seed + '）：' + k, v);
