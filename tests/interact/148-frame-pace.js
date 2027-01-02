// 卡頓統計會寫出原因；查過的分區、海面與車價沿用時，答案和重算相同
'use strict';
const { check, createAppSandbox } = require('./harness');

const o = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  INSP.fr = inspFr();
  INSP.wait.length = INSP.ev.length = 0;
  inspFrame(16, 5, '地圖', { sim: 1, draw: 3, ui: 1 }, 1000);
  // 遊戲自己算太久：記在畫面與最花時間的那一段
  inspFrame(80, 70, '地圖', { sim: 50, draw: 15, ui: 5 }, 1080);
  // 排版、點按與不明原因：遊戲運算佔不到一半，等瀏覽器回報後才歸類
  inspNote('瀏覽器排版或整理記憶體', 1100, 1500);
  inspFrame(430, 6, '地圖', { sim: 1, draw: 4, ui: 1 }, 1510);
  inspNote('點按後的處理', 1600, 1650);
  inspFrame(60, 6, '局本部', { sim: 1, draw: 4, ui: 1 }, 1660);
  inspFrame(90, 6, '地圖', { sim: 1, draw: 4, ui: 1 }, 1800);
  const F = INSP.fr;
  o.early = Object.keys(F.etc).length === 0;
  inspFrame(16, 5, '地圖', { sim: 1, draw: 3, ui: 1 }, 4000);
  o.fr = [F.n, F.slow, F.own, F.by, F.etc];
  o.top = F.top.map((r) => [r.ms, r.why]);
  o.part = F.part;
  o.html = hqInspDiagHTML().includes('地圖 1（模擬 1）');
  inspClear();
  o.clear = INSP.fr.slow === 0 && INSP.fr.top.length === 0;

  // 沿用的答案和重算相同
  o.zone = SPAWNC.every((c) => zoneOf(c[0], c[1]) === zoneCalc(c[0], c[1]));
  o.sea = SPAWNC.every(
    (c) =>
      seaCell(c[0], c[1] + 1) ===
      (c[1] + 1 < N && TR[K(c[0], c[1] + 1)] === 1 && !RD[K(c[0], c[1] + 1)] && waterName(c[0], c[1] + 1) === '海岸'),
  );
  const u = S.units.find((x) => vehSupports(x.code) && x.cfg),
    v = vehTotalValue(u);
  o.val = v === CODE[u.code].c + vehExtraValue(u.code, vehEval(u.code, u.cfg)) && v === vehTotalValue(u);

  // 車輛只走一遍的編制統計、沿用的配件規格鍵
  let need = 0;
  for (let si = 0; si < S.nst; si++) need += hrPortSi(si) ? 0 : hrEstGet(si).def;
  o.need = need > 0 && hrSeatNeed() === need;
  o.key = S.units.every((x) => !x.cfg || fleetPartsKey(x) === fleetKeyOf(x.code, x.cfg));

  // 大地圖只畫畫面附近的車
  const go = S.units.find((x) => x.code === '11'),
    vis = mapUnitVisual,
    tag = mapUnitTag,
    seen = [];
  Object.assign(go, { st: 'go', turn: 0 });
  mapUnitVisual = (x, c) => ({ ...vis(x, c), cx: o.at[0], cy: o.at[1], hd: 0 });
  mapUnitTag = (x) => void seen.push(x.id);
  const c = MAP_LOD_MID + 2;
  for (const at of [[100, 100], [cw + 3000, 100], [100, -3000]]) {
    o.at = [cam.x + at[0], cam.y + at[1]];
    mapUnitsDraw(c, c, 0, false, new Set(), new Set());
    seen.push('|');
  }
  mapUnitVisual = vis;
  mapUnitTag = tag;
  o.seen = seen.join() === [go.id, '|', '|', '|'].join();

  // 量寬高：主迴圈裡更新的下一格就做，點按時更新的多等一格
  FRAME.t0 = 0;
  ui();
  frameFit();
  o.wait = FRAME.fit;
  frameFit();
  o.done = !FRAME.fit;
  return o;
})()`);

check(
  '卡頓統計：遊戲運算（寫出是哪一段）、排版、點按與其他原因分開記',
  o.early &&
    JSON.stringify(o.fr) ===
      JSON.stringify([6, 4, 1, { 地圖: 1 }, { 瀏覽器排版或整理記憶體: 1, 點按後的處理: 1, 瀏覽器或電腦忙碌: 1 }]) &&
    JSON.stringify(o.top[0]) === '[430,"瀏覽器排版或整理記憶體"]' &&
    o.top.some((r) => r[0] === 80 && r[1] === '模擬') &&
    o.html &&
    o.clear,
  o,
);
check('編制與配件規格沿用一次算好的結果，和逐台重算相同', o.need && o.key, o);
check('大地圖：畫面外的車不畫', o.seen, o);
check('沿用查過的分區、海面與車價，和重算相同', o.zone && o.sea && o.val, o);
check('點按後量寬高晚兩格做，不逼瀏覽器多排一次版', o.wait && o.done, o);
