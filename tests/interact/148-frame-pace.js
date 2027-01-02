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
  // 讀檔、點按與不明原因：遊戲運算佔不到一半，等瀏覽器回報後才歸類
  inspNote('讀取存檔', 1100, 1500);
  inspFrame(430, 6, '地圖', { sim: 1, draw: 4, ui: 1 }, 1510);
  inspNote('點按後的處理', 1600, 1650);
  inspFrame(60, 6, '局本部', { sim: 1, draw: 4, ui: 1 }, 1660);
  inspFrame(90, 6, '地圖', { sim: 1, draw: 4, ui: 1 }, 1800);
  const F = INSP.fr;
  o.early = Object.keys(F.etc).length === 0;
  inspFrame(16, 5, '地圖', { sim: 1, draw: 3, ui: 1 }, 4000);
  o.fr = [F.n, F.slow, F.own, F.by, F.etc];
  o.top = F.top.map((r) => [r.ms, r.why]);
  o.html = hqInspDiagHTML().includes('讀取存檔');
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
  '卡頓統計：遊戲運算、讀檔、點按與其他原因分開記',
  o.early &&
    JSON.stringify(o.fr) ===
      JSON.stringify([6, 4, 1, { 地圖: 1 }, { 讀取存檔: 1, 點按後的處理: 1, 瀏覽器或電腦忙碌: 1 }]) &&
    JSON.stringify(o.top[0]) === '[430,"讀取存檔"]' &&
    o.top.some((r) => r[0] === 80 && r[1] === '模擬') &&
    o.html &&
    o.clear,
  o,
);
check('沿用查過的分區、海面與車價，和重算相同', o.zone && o.sea && o.val, o);
check('點按後量寬高晚兩格做，不逼瀏覽器多排一次版', o.wait && o.done, o);
