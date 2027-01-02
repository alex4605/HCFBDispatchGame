// 夜晚與雨天的車輛：車身跟著變暗、車頂濺起雨花；雨中的車頭燈照出光柱（丁達爾效應）
// 警示燈依實際燈具：Lv.0 舊車是旋轉鹵素燈，光束繞圈掃；Lv.1 以上是 LED，跟著燈條序列一閃一閃照亮四周，車側燈把光暈打在兩旁地面
// 大地圖與戰術現場共用；只負責畫面，不用 rng()、不改遊戲狀態
'use strict';
const SKY_LED = {
  '#ff2d26': '255,46,40',
  '#ff2424': '255,46,40',
  '#ff3b30': '255,46,40',
  '#ffffff': '226,236,255',
  '#2f6bff': '60,120,255',
};
/**
 * 這一刻警示燈的亮法，與車上畫的燈條同一個時鐘、同一套序列
 * an 為旋轉燈的角度（只有 Lv.0 有）；l、r 為左右兩側亮的比例（0–1），w 為白光；hi 為爆閃燈
 * @param {any} u 車輛；查不到（外縣市支援等）時當一般 LED 車
 * @param {number} n 車輛編號
 * bar 為燈條各段亮滅（每側由內往外），front 為救護車車前燈，bx 為燈條離車中心多遠（佔車長）
 * @returns {{ an: number | null, l: number, r: number, w: number, hi: boolean, ems: boolean, t: number, bar: any, front: boolean, bx: number }}
 */
function skyLamps(u, n) {
  const t = tacLightClock() + n * 0.37,
    st = u ? TAC_VSTYLE[u.code] || 'pump' : 'pump',
    ems = st === 'amb' || st === 'bus',
    lv = u && st !== 'robot' && st !== 'boat' ? tacVehLv(u) : 1,
    hi = !!(u && ((u.vstats && u.vstats.strobe) || (u.cfg && u.cfg.body && u.cfg.body.light === 'strobe')));
  const o = { an: null, l: 0.5, r: 0.5, w: 0, hi, ems, t, bar: /** @type {any} */ (null), front: false, bx: 0.3 };
  if (u && u.code === '41') o.bx = 0.463 - tacCmdGeo(u, 1).noseL - tacCmdGeo(u, 1).wsL;
  // 系統設定減少動態效果：不閃，維持半亮
  if (SKY_CALM) return o;
  if (u && u.code === '警') {
    o.l = (t * 2.6) % 1 < 0.5 ? 1 : 0;
    o.r = 1 - o.l;
    return o;
  }
  if (lv === 0 && !hi) return { ...o, an: tacLightClock() * 7 + n };
  const p = tacLightPat(ems, lv, hi, t, vehFlashMode(u)),
    sum = (a) => a.filter(Boolean).length / p.n;
  o.l = sum(p.L);
  o.r = sum(p.R);
  o.w = p.col.some((c, k) => c === '#ffffff' && (p.L[k] || p.R[k])) ? 1 : 0;
  o.bar = p;
  o.front = st === 'amb' && !!p.front;
  return o;
}
/** 整車看起來多亮：熄滅的瞬間仍留一點餘暉，不會整片黑掉 @param {ReturnType<typeof skyLamps>} F */
const skyLampK = (F) =>
  F.an !== null ? 0.55 + 0.25 * Math.cos(F.an) : 0.22 + 0.78 * Math.max(F.l, F.r, F.front ? 0.6 : 0);
/** 車頭燈光錐（朝 +x），兩盞燈各一道 @type {HTMLCanvasElement | null} */
let SKY_BEAM = null;
function skyBeam() {
  if (SKY_BEAM) return SKY_BEAM;
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 96;
  const g = cv2d(cv),
    gr = g.createRadialGradient(0, 48, 2, 0, 48, 126);
  gr.addColorStop(0, 'rgba(255,240,205,.6)');
  gr.addColorStop(0.4, 'rgba(255,236,196,.24)');
  gr.addColorStop(1, 'rgba(255,236,196,0)');
  g.fillStyle = gr;
  for (const y of [36, 60]) {
    g.beginPath();
    g.moveTo(0, y - 5);
    g.lineTo(128, y - 34);
    g.lineTo(128, y + 34);
    g.lineTo(0, y + 5);
    g.fill();
  }
  return (SKY_BEAM = cv);
}
/** 警示燈在雨中掃出的紅色光束（朝 +x），邊緣柔化 @type {HTMLCanvasElement | null} */
let SKY_SHAFT = null;
function skyShaft() {
  if (SKY_SHAFT) return SKY_SHAFT;
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 96;
  const g = cv2d(cv),
    gr = g.createRadialGradient(0, 48, 1, 0, 48, 126);
  gr.addColorStop(0, 'rgba(255,90,76,.2)');
  gr.addColorStop(0.35, 'rgba(255,58,48,.1)');
  gr.addColorStop(1, 'rgba(255,46,40,0)');
  g.fillStyle = gr;
  // 由寬到窄疊五層：中央亮、兩側漸淡
  for (const h of [34, 27, 20, 13, 7]) {
    g.beginPath();
    g.moveTo(0, 48);
    g.lineTo(128, 48 - h);
    g.lineTo(128, 48 + h);
    g.fill();
  }
  return (SKY_SHAFT = cv);
}
/**
 * 疊在剛畫好的車上；座標原點在車中心、車頭朝 +x。白天晴朗時什麼都不畫
 * @param {CanvasRenderingContext2D} g @param {any} u @param {number} L 車長 @param {number} W 車寬
 * @param {boolean} lights 車燈與警示燈有沒有開
 */
function skyVeh(g, u, L, W, lights) {
  const nf = dayNF(),
    wx = sirenWx(),
    rain = wx ? wx.rain : 0;
  if (nf < 0.02 && !wx) return;
  const a0 = g.globalAlpha,
    id = tacUidN(u.id);
  g.save();
  // 車身：跟周圍地面一樣暗；車夠矮才會被別車的車頭燈照亮車頂
  skyDimCar(g, L, W);
  skyRoofLit(g, u.id, L, W, skyVehH(u));
  // 車頂的水光與濺起的雨花
  if (rain && W > 7) {
    g.globalAlpha = a0 * 0.34 * rain;
    g.fillStyle = '#c4d6ec';
    g.fillRect(-L * 0.44, -W * 0.36, L * 0.86, Math.max(0.6, W * 0.05));
    const v = skyT * 5;
    for (let i = 0; i < 5; i++) {
      const k = i + id * 7 + Math.floor(v + hsh(i, 141)) * 11,
        z = W * 0.05 * (0.6 + ((v + hsh(i, 141)) % 1));
      g.globalAlpha = a0 * 0.6 * rain * (1 - ((v + hsh(i, 141)) % 1));
      g.fillRect(L * (hsh(k, 142) - 0.5) * 0.9 - z, W * (hsh(k, 143) - 0.5) * 0.8 - z, z * 2, z * 2);
    }
  }
  if (lights) skyVehBeams(g, u, id, L, W, a0, nf, rain);
  g.restore();
}
/** 燈具本身發亮；下雨時空氣中的雨滴把光束照出來（車頭燈光柱在 sky-beam.js；停在現場的車隊頭尾相接，光柱淡一點） */
function skyVehBeams(g, u, id, L, W, a0, nf, rain) {
  const k = Math.max(nf, 0.45 * rain),
    F = skyLamps(u, id),
    red = skySpr('255,46,40', 0.7);
  g.globalCompositeOperation = 'lighter';
  skyVehGlow(g, F, L, W, a0 * k * (0.62 + 0.38 * rain), 1 + 0.45 * rain);
  g.globalAlpha = a0 * k * 0.8;
  const h = W * 0.2,
    lamp = skySpr('255,240,205', 0.7);
  for (const y of [-0.34, 0.34]) skyPut(g, lamp, L / 2, W * y, h);
  skyBeamAdd(g, u.id, L, W, u.code === '警' ? 0 : 1, /^(go|dgo|tx|back)$/.test(u.st) ? 0.5 : 0.24);
  if (!rain) return;
  const q = rain * (0.3 + 0.7 * nf);
  if (F.an === null) return;
  // 旋轉鹵素燈：左右兩顆，光束錯開半圈，在雨幕裡掃
  const D = Math.min(150, L * 1.25);
  for (const sy of [-1, 1]) {
    g.save();
    g.translate(L * F.bx, sy * W * 0.24);
    g.rotate(F.an + (sy > 0 ? Math.PI : 0));
    g.globalAlpha = a0 * 0.9 * q;
    g.drawImage(skyShaft(), 0, -D * 0.36, D, D * 0.72);
    g.restore();
    g.globalAlpha = a0 * k * 0.8;
    skyPut(g, red, L * F.bx, sy * W * 0.24, W * 0.42);
  }
}
/**
 * LED 警示燈向四面八方照：燈條左右側各自亮暗，車側燈的光暈落在車身兩旁地面（旋轉燈具沒有燈條光，只有車側燈）
 * @param {ReturnType<typeof skyLamps>} F @param {number} a 濃度 @param {number} s 光暈大小倍率，雨霧會把光散得更開
 */
function skyVehGlow(g, F, L, W, a, s) {
  const red = skySpr('255,46,40', 0.7),
    wht = skySpr('226,236,255', 0.7),
    R = W * (F.hi ? 2.3 : 1.8) * s;
  if (F.an === null) {
    const n = F.bar ? F.bar.n : 1,
      // 燈條第 k 段（由內往外）離車身中線多遠，與 tacLightBar 畫的位置相同
      at = (k) => W * (0.03 + (0.35 * (k + 0.5)) / n);
    for (const [v, sy, on] of [
      [F.l, -1, F.bar ? F.bar.L : [1]],
      [F.r, 1, F.bar ? F.bar.R : [1]],
    ]) {
      if (!v) continue;
      // 光暈跟著亮起的那幾段走：由外往內跳、單向追逐、方向導引都看得出來
      let c = 0,
        m = 0;
      for (let k = 0; k < n; k++) {
        if (!on[k]) continue;
        c += at(k);
        m++;
        g.globalAlpha = Math.min(1, a * 0.9);
        skyPut(g, F.bar && F.bar.col[k] === '#ffffff' ? wht : red, L * F.bx, sy * at(k), W * 0.3);
      }
      g.globalAlpha = Math.min(1, a * (0.3 + 0.36 * v));
      skyPut(g, red, L * F.bx, sy * (W * 0.12 + (c / m) * 1.25), R);
    }
    if (F.w) {
      g.globalAlpha = a * 0.4;
      skyPut(g, wht, L * F.bx, 0, R * 0.75);
    }
    // 救護車車前燈：照亮車頭前方地面；Lv.3 與車頂燈條輪流亮
    if (F.front) {
      g.globalAlpha = Math.min(1, a * 0.6);
      skyPut(g, F.hi ? wht : red, L / 2 + W * 0.3, 0, W * 1.1 * s);
      g.globalAlpha = Math.min(1, a);
      for (const y of [-0.13, 0.13]) skyPut(g, F.hi ? wht : red, L / 2, W * y, W * 0.26);
    }
  }
  if (W < 8) return;
  const c0 = tacLightClock(),
    ph = c0 * (F.hi ? 6.5 : 3.2) + (F.t - c0);
  for (let i = 0; i < 3; i++)
    for (const sy of [-1, 1]) {
      const c = SKY_CALM
        ? '#ff3b30'
        : tacSideCol(tacSidePh(ph, i, sy, F.ems), F.hi ? (F.ems ? '#ffffff' : '#2f6bff') : null, F.hi, F.hi && !F.ems);
      if (!c) continue;
      g.globalAlpha = a * (F.hi ? 0.62 : 0.46);
      // 光從車側往外打，中心落在車身外緣
      skyPut(g, skySpr(SKY_LED[c] || '255,46,40', 0.7), L * [0.34, 0, -0.42][i], sy * W * 0.72, W * 0.85 * s);
    }
}
