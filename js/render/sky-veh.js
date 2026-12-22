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
 * @returns {{ an: number | null, l: number, r: number, w: number, hi: boolean, ems: boolean, t: number }}
 */
function skyLamps(u, n) {
  const t = tacLightClock() + n * 0.37,
    st = u ? TAC_VSTYLE[u.code] || 'pump' : 'pump',
    ems = st === 'amb' || st === 'bus',
    lv = u && st !== 'robot' && st !== 'boat' ? tacVehLv(u) : 1,
    hi = !!(u && ((u.vstats && u.vstats.strobe) || (u.cfg && u.cfg.body && u.cfg.body.light === 'strobe')));
  const o = { an: null, l: 0.5, r: 0.5, w: 0, hi, ems, t };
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
  return o;
}
/** 整車看起來多亮：熄滅的瞬間仍留一點餘暉，不會整片黑掉 @param {ReturnType<typeof skyLamps>} F */
const skyLampK = (F) => (F.an !== null ? 0.55 + 0.25 * Math.cos(F.an) : 0.22 + 0.78 * Math.max(F.l, F.r));
/** 車頭燈光錐（朝 +x），兩盞燈各一道 @type {HTMLCanvasElement | null} */
let SKY_BEAM = null;
function skyBeam() {
  if (SKY_BEAM) return SKY_BEAM;
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 96;
  const g = cv.getContext('2d'),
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
  const g = cv.getContext('2d'),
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
  // 車身：跟周圍地面一樣暗
  g.globalAlpha = a0 * (0.5 * nf + rain * (0.26 - 0.14 * nf));
  g.fillStyle = '#060b18';
  scRR(g, -L / 2, -W / 2, L, W, W * 0.2);
  g.fill();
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
  if (lights) skyVehBeams(g, u, id, L, W, a0, nf, rain, /^(go|dgo|tx|back)$/.test(u.st) ? 0.5 : 0.24);
  g.restore();
}
/** 燈具本身發亮；下雨時空氣中的雨滴把光束照出來（hd 頭燈光柱濃度：停在現場的車隊頭尾相接，光柱淡一點） */
function skyVehBeams(g, u, id, L, W, a0, nf, rain, hd) {
  const k = Math.max(nf, 0.45 * rain),
    F = skyLamps(u, id),
    red = skySpr('255,46,40', 0.7);
  g.globalCompositeOperation = 'lighter';
  skyVehGlow(g, F, L, W, a0 * k * (0.62 + 0.38 * rain), 1 + 0.45 * rain);
  g.globalAlpha = a0 * k * 0.8;
  const h = W * 0.2,
    lamp = skySpr('255,240,205', 0.7);
  for (const y of [-0.34, 0.34]) skyPut(g, lamp, L / 2, W * y, h);
  if (!rain) return;
  // 車頭燈光柱與光柱裡被照亮的雨滴
  const R = Math.min(190, L * 1.9),
    q = rain * (0.3 + 0.7 * nf);
  g.globalAlpha = a0 * hd * q;
  g.drawImage(skyBeam(), L / 2, -W * 1.5, R, W * 3);
  g.fillStyle = '#fff2d2';
  for (let i = 0; i < 16; i++) {
    const v = skyT * 3 + hsh(i, 144),
      n = i + id * 5 + Math.floor(v) * 19,
      d = 0.06 + 0.8 * hsh(n, 145);
    g.globalAlpha = a0 * q * (1 - d) * Math.sin(Math.PI * (v % 1));
    g.fillRect(L / 2 + R * d, W * (0.3 + 1.1 * d) * (hsh(n, 146) - 0.5) * 2, 1.4, 1.4);
  }
  if (F.an === null) return;
  // 旋轉鹵素燈：左右兩顆，光束錯開半圈，在雨幕裡掃
  const D = Math.min(150, L * 1.25);
  for (const sy of [-1, 1]) {
    g.save();
    g.translate(L * 0.3, sy * W * 0.24);
    g.rotate(F.an + (sy > 0 ? Math.PI : 0));
    g.globalAlpha = a0 * 0.9 * q;
    g.drawImage(skyShaft(), 0, -D * 0.36, D, D * 0.72);
    g.restore();
    g.globalAlpha = a0 * k * 0.8;
    skyPut(g, red, L * 0.3, sy * W * 0.24, W * 0.42);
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
    for (const [v, sy] of [
      [F.l, -1],
      [F.r, 1],
    ]) {
      if (!v) continue;
      g.globalAlpha = Math.min(1, a * 0.62 * v);
      skyPut(g, red, L * 0.3, sy * W * 0.45, R);
      g.globalAlpha = Math.min(1, a * v);
      skyPut(g, red, L * 0.3, sy * W * 0.24, W * 0.42);
    }
    if (F.w) {
      g.globalAlpha = a * 0.4;
      skyPut(g, wht, L * 0.3, 0, R * 0.75);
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
