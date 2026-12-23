// 地圖：戰術地圖固定尺寸與移動、道路末端、園區廠房、偉武營藝文中心、第 6 版存檔換算
'use strict';
const { check, createAppSandbox } = require('./harness');

const cam = createAppSandbox({ seed: 5 }).run(`(() => {
  const o = {};
  GUIDE.off = true; trainSkip(); trainStart(10);
  const inc = S.inc.find((i) => i.id === TRAIN.inc);
  for (let t = 0; t < 600 && !TAC.open; t++) { step(0.05); trainStep(); }
  innerWidth = 1366; innerHeight = 768; tW = 1000; tH = 600; // 測試殼沒有視窗尺寸
  const p = tacPlate(inc);
  p.t = -1e9; // 開場排版期已過
  const w = p.w, h = p.h, oh = tH;
  tH = oh * 0.6; // 看板拉高、畫面變矮
  const q = tacPlate(inc);
  o.fixed = q.w === w && q.h === h;
  tH = oh;
  tacCamFit(inc);
  tacZoomBy(2, tW / 2, tH / 2, 0, 0);
  const x0 = tacVz(inc).x, r0 = RNG_ST;
  o.pan = tacPan(120, 0) && tacVz(inc).x > x0;
  o.key = tacCamKey({ code: 'KeyW', key: 'w' }) && tacPanKeys.has('w') && !tacCamKey({ code: 'KeyW', key: 'w', ctrlKey: true });
  tacPanKeys.clear();
  o.home = tacCamKey({ code: 'Home', key: 'Home' }) && Math.abs(tacVz(inc).z - tacCamHome(inc).z) < 1e-6;
  o.rng = RNG_ST === r0;
  o.ok = Object.values(o).every(Boolean);
  return o;
})()`);
check('77. 戰術地圖尺寸固定（拉動看板不重算）；WASD、滾輪平移與 Home 看全圖', cam.ok, cam);

const world = [1, 7, 42].map((seed) =>
  createAppSandbox({ seed }).run(`(() => {
    const bad = [], r0 = RNG_ST;
    const a = LMK.find((m) => m.k === 'arts');
    if (!a || a.n !== '偉武營藝文中心') bad.push('藝文中心');
    const P = parkPlots();
    if (!P || !P.length) bad.push('園區沒有廠房');
    else if (new Set(P.map((q) => q.w + 'x' + q.h)).size < 3) bad.push('廠區大小單調');
    const hp = (n) => HOSP.find((q) => q.n.includes(n));
    for (const n of ['毅大', '旗峰']) if (!hp(n)) bad.push(n);
    if (RNG_ST !== r0) bad.push('動到亂數');
    return { bad, n: P && P.length };
  })()`),
);
check(
  '78. 偉武營藝文中心、園區廠房大小不一、毅大與旗峰醫院都在地圖上',
  world.every((r) => !r.bad.length),
  world,
);
