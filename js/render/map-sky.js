// 大地圖的天色、煙火與天氣：晝夜色調、城市燈火、停電熄燈、火場煙柱與火光、警示燈映照、雨絲與閃電、地震搖晃
// 只負責畫面：不用 rng()、不改遊戲狀態，隨機感一律由雜湊決定；最放大的現場模式另由 mapNight／sceneLayers 接手
'use strict';
const SKY_PX = 10; // 燈火底圖每格像素
const SKY_KEY = 'hcfb.flash';
const SKY_CALM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
/** 畫面震動與閃光；系統設定為減少動態時預設關閉 */
const SKYFX = {
  on: (() => {
    try {
      const v = localStorage.getItem(SKY_KEY);
      return v === null ? !SKY_CALM : v === '1';
    } catch {
      return !SKY_CALM;
    }
  })(),
};
Object.assign(globalThis, { SKYFX }); // const 不會掛上全域物件，設定面板（src/core/sfx.ts）從這裡讀
function skyFxToggle() {
  SKYFX.on = !SKYFX.on;
  try {
    localStorage.setItem(SKY_KEY, SKYFX.on ? '1' : '0');
  } catch {}
}

/** 一天的進度：0 為早上六點 */
const skyDay = () => (((S.t % DAY_LEN) + DAY_LEN) % DAY_LEN) / DAY_LEN;
/** 地景色調：黃昏偏橘、清晨偏冷；回傳 [r, g, b, 透明度] */
function skyTint() {
  const d = skyDay(),
    bump = (a, m, b) => (d <= a || d >= b ? 0 : d < m ? (d - a) / (m - a) : (b - d) / (b - m));
  const dusk = bump(0.4, 0.53, 0.66),
    dawn = d > 0.9 ? (d - 0.9) / 0.1 : d < 0.12 ? 1 - d / 0.12 : 0;
  return dusk > 0 ? [255, 112, 72, 0.085 * dusk] : [96, 146, 214, 0.13 * dawn];
}
/** 住家窗光比例：入夜最多，半夜只剩零星 */
function skyHome() {
  const d = skyDay();
  return d < 0.7 ? 1 : Math.max(0.3, 1 - (d - 0.7) * 5);
}
/** 停電：這一格的燈是否已經熄滅（每 8 格一區，陸續熄滅） */
function skyDark(x, y) {
  const cur = S.sday && S.sday.cur,
    a = cur && cur.k === 'outage' && cur.area;
  if (!a || x < a[0] || y < a[1] || x >= a[2] || y >= a[3]) return false;
  return skyBlockOff(cur, (x - a[0]) >> 3, (y - a[1]) >> 3);
}
const skyBlockOff = (cur, i, j) => S.t - cur.t0 > hsh(i * 31 + j, 41) * 5;

// ===== 圖塊 =====
/** @type {Record<string, HTMLCanvasElement>} */
const SKY_SPR = {};
/** 柔邊圓點 @param {string} rgb @param {number} a 中心透明度 */
function skySpr(rgb, a) {
  const k = rgb + a;
  if (SKY_SPR[k]) return SKY_SPR[k];
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv2d(cv),
    gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
  gr.addColorStop(0.45, 'rgba(' + rgb + ',' + a * 0.5 + ')');
  gr.addColorStop(1, 'rgba(' + rgb + ',0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return (SKY_SPR[k] = cv);
}
/** 以 (x, y) 為中心貼一個半徑 r 的圖塊 */
function skyPut(g, im, x, y, r) {
  g.drawImage(im, x - r, y - r, r * 2, r * 2);
}
/** 全市燈火：路燈、住家窗光、濕路面反光三張底圖 @type {{ road: any, home: any, wet: any } | null} */
let SKY_LIT = null;
/** 還沒畫完的燈火 @type {Generator<undefined, any> | null} */
let SKY_LIT_GEN = null;
function skyLitReset() {
  SKY_LIT = SKY_LIT_GEN = null;
}
/** 開局後每幀畫一點，入夜前就備好，第一次天黑才不會卡住；budget 毫秒用完就停 @param {number} budget */
function skyLitStep(budget) {
  const t0 = performance.now(),
    g = SKY_LIT_GEN || (SKY_LIT_GEN = skyLitDraw());
  while (!SKY_LIT) {
    const r = g.next();
    if (r.done) {
      SKY_LIT = r.value;
      SKY_LIT_GEN = null;
    } else if (performance.now() - t0 > budget) return;
  }
}
function* skyLitDraw() {
  const mk = () => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = N * SKY_PX;
    return cv;
  };
  const road = mk(),
    home = mk(),
    wet = mk(),
    gr = cv2d(road),
    gh = cv2d(home),
    gw = cv2d(wet),
    P = SKY_PX,
    lamp = skySpr('255,196,120', 0.5);
  const HC = ['255,206,130', '255,226,170', '214,228,255'];
  for (let x = 0; x < N; x++) {
    yield;
    for (let y = 0; y < N; y++) {
      const k = K(x, y),
        t = TR[k],
        px = x * P,
        py = y * P,
        city = inCity(x, y);
      if (inTunnel(k) || lmkAt(x, y) || onAirport(x, y)) continue; // 隧道裡的路燈照不到外面；地標與機場的燈另外畫
      if (RD[k]) {
        const big = RD[k] >= 4;
        // 高架橋底下的路燈照不到橋面；橋上的路燈在最後沿橋面畫
        if (hsh(k, 50) > (city ? 0.3 : 0.82) && !hwOn(x + 0.5, y + 0.5)) {
          const r = P * (big ? 1.15 : 0.85);
          skyPut(gr, lamp, px + P / 2, py + P / 2, r);
          gr.fillStyle = 'rgba(255,226,180,.75)';
          gr.fillRect(px + 1, py + 1, 1.2, 1.2);
        }
        for (let i = 0; i < 3; i++) {
          gw.fillStyle =
            'rgba(' + (i ? '190,214,240' : '255,210,150') + ',' + (0.12 + 0.2 * hsh(k, i + 90)).toFixed(2) + ')';
          gw.fillRect(px + P * hsh(k, i + 91), py + P * 0.35 * hsh(k, i + 94), 1, P * (0.25 + 0.4 * hsh(k, i + 97)));
        }
        continue;
      }
      // 住宅商業區窗光；港區與工業區是較稀疏的作業燈
      const n = t === 0 ? (city ? 5 : 2) : t === 3 || t === 7 ? 1 : 0;
      for (let i = 0; i < n; i++) {
        if (hsh(k, i + 60) < 0.42) continue;
        gh.fillStyle =
          'rgba(' + HC[t ? 2 : (hsh(k, i + 70) * 3) | 0] + ',' + (0.35 + 0.5 * hsh(k, i + 76)).toFixed(2) + ')';
        const w = 0.8 + 0.7 * hsh(k, i + 80),
          wx = px + 1 + (P - 3) * hsh(k, i + 64),
          wy = py + 1 + (P - 3) * hsh(k, i + 68);
        if (!hwOn((wx + w / 2) / P, (wy + w / 2) / P)) gh.fillRect(wx, wy, w, w);
      }
    }
  }
  yield;
  hwLamps(P, 0, N - 1, 0, N - 1, (/** @type {number} */ x, /** @type {number} */ y) => {
    skyPut(gr, lamp, x, y, P);
    gr.fillStyle = 'rgba(255,226,180,.75)';
    gr.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
  });
  siteLampsFar(gr, P);
  return { road, home, wet };
}

// ===== 地景（在標記與車輛底下）=====
/** 晝夜與燈火 @param {number} c @param {number} fa 現場模式淡入比例 @param {boolean} [lit] 底圖已經含夜色與燈火（map-lit.js） */
function mapSkyGround(c, x0, x1, y0, y1, fa, lit = false) {
  const nf = dayNF(),
    far = 1 - fa,
    wx = sirenWx(),
    X = x0 * c,
    Y = y0 * c,
    W = (x1 - x0 + 1) * c,
    H = (y1 - y0 + 1) * c;
  const tint = skyTint(),
    dim = nf * far,
    // 原本先染色再蓋夜色；底圖已含夜色時順序反過來，染色跟著變淡，看起來才一樣
    tk = lit ? 1 - 0.5 * dim : 1;
  if (tint[3] > 0.005) {
    ctx.fillStyle = 'rgba(' + tint[0] + ',' + tint[1] + ',' + tint[2] + ',' + (tint[3] * tk).toFixed(3) + ')';
    ctx.fillRect(X, Y, W, H);
  }
  if (wx) {
    ctx.fillStyle = 'rgba(20,30,44,' + (0.26 * wx.rain * tk).toFixed(3) + ')';
    ctx.fillRect(X, Y, W, H);
  }
  const dark = dim > 0.01 && !lit;
  if (dark) {
    ctx.fillStyle = 'rgba(5,9,26,' + (0.5 * dim).toFixed(3) + ')';
    ctx.fillRect(X, Y, W, H);
  }
  const wet = wx ? wx.rain * far * (0.35 + 0.65 * nf) : 0;
  if (!dark && wet <= 0.01) return;
  const L = SKY_LIT; // 開局頭幾秒還沒畫好時先不點燈
  if (!L) return;
  const P = SKY_PX,
    put = (im) => ctx.drawImage(im, x0 * P, y0 * P, (x1 - x0 + 1) * P, (y1 - y0 + 1) * P, X, Y, W, H);
  ctx.save();
  const cur = S.sday && S.sday.cur;
  if (cur && cur.k === 'outage' && cur.area) {
    const a = cur.area;
    ctx.beginPath();
    ctx.rect(X, Y, W, H);
    for (let i = 0; i * 8 < a[2] - a[0]; i++)
      for (let j = 0; j * 8 < a[3] - a[1]; j++)
        if (skyBlockOff(cur, i, j)) {
          const bx = a[0] + i * 8,
            by = a[1] + j * 8;
          ctx.rect(bx * c, by * c, Math.min(8, a[2] - bx) * c, Math.min(8, a[3] - by) * c);
        }
    ctx.clip('evenodd');
  }
  ctx.globalCompositeOperation = 'lighter';
  if (dark) {
    ctx.globalAlpha = 0.62 * dim;
    put(L.road);
    ctx.globalAlpha = 0.95 * dim * skyHome();
    put(L.home);
  }
  if (wet > 0.01) {
    ctx.globalAlpha = Math.min(1, wet);
    put(L.wet);
  }
  ctx.restore();
}

// ===== 靜止畫面快取：鏡頭沒動時，底圖加天色只要貼一張圖 =====
const skc = document.createElement('canvas');
const SKY_CACHE = { key: '', last: '', ok: false };
/** 已經為了忙碌延後幾格 */
let skyLate = 0;
function skyCacheKey(c, fa) {
  const cur = S.sday && S.sday.cur;
  const tq = cur ? Math.floor(S.t * 3) : Math.floor(S.t); // 天色變化慢，約每秒更新；特殊日較密
  return [c, fa, cam.x, cam.y, cw, ch, dpr, bgScale, !!SKY_LIT, tq, cur ? cur.k + cur.t0 : ''].join();
}
/** 貼上快取；回傳 false 表示要重畫 */
function mapSkyCached(c, fa) {
  const k = skyCacheKey(c, fa),
    C = SKY_CACHE;
  if (C.ok && C.key === k) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(skc, 0, 0);
    ctx.restore();
    return true;
  }
  return false;
}
/** 鏡頭連續兩幀停在同一處、底圖也已清楚才存，平移縮放途中不多花時間 */
function mapSkyStore(c, fa, sharp) {
  const C = SKY_CACHE,
    pos = [c, cam.x, cam.y].join();
  C.ok = sharp && C.last === pos;
  C.last = pos;
  if (!C.ok) return;
  // 整張複製很花時間：這一格已經很忙就晚幾格再存，底圖先照常重畫
  if (frameLeft(99) < 6 && ++skyLate < 8) {
    C.ok = false;
    return;
  }
  skyLate = 0;
  if (skc.width !== cv.width || skc.height !== cv.height) {
    skc.width = cv.width;
    skc.height = cv.height;
  }
  cv2d(skc).drawImage(ctx.canvas, 0, 0);
  C.key = skyCacheKey(c, fa);
}

// ===== 火場煙柱 =====
/** 收尾後還沒散完的煙 @type {Map<number, {x:number,y:number,s:number,w:number[],t:number}>} */
const SKY_PLUME = new Map();
/** 這件火警的風向（單位向量）：有戰術場景用場景的風，否則全市共用當天的風 */
function skyWind(inc) {
  const w = inc.tac && (inc.tac.wind || inc.tac.owind);
  if (w && Array.isArray(w.d)) {
    const l = Math.hypot(w.d[0], w.d[1]) || 1;
    return [w.d[0] / l, w.d[1] / l];
  }
  const a = hsh(S.day | 0, 7) * TAU;
  return [Math.cos(a), Math.sin(a)];
}
/** 煙的濃淡 0～1：初期濃黑，壓制後轉白變淡 */
const skyBurn = (inc) => Math.max(0, 1 - Math.min(1, inc.work / Math.max(1, inc.dur)));
/** 只畫已到場回報的火警（未到場前不透露大小）；現場模式由 scFireSmoke 畫 */
function mapSkyFires(c, x0, x1, y0, y1, fa) {
  for (const [id, p] of SKY_PLUME) if (S.t < p.t || S.t - p.t > 14) SKY_PLUME.delete(id);
  const seen = new Set();
  for (const inc of S.inc) {
    if (!inc.rev || inc.wf || !scBurns(inc) || !addrKnown(inc)) continue;
    const sev = KIND[inc.k].fire ? Math.min(1.8, 0.65 + (inc.pm.area || 40) / 320) : scFireSev(inc),
      burn = skyBurn(inc),
      w = skyWind(inc);
    seen.add(inc.id);
    SKY_PLUME.set(inc.id, { x: inc.x, y: inc.y, s: sev, w, t: S.t });
    skyPlume(c, x0, x1, y0, y1, inc.id, inc.x, inc.y, sev, burn, w, 1 - fa);
  }
  for (const [id, p] of SKY_PLUME)
    if (!seen.has(id))
      skyPlume(c, x0, x1, y0, y1, id, p.x, p.y, p.s, 0, p.w, (1 - fa) * Math.max(0, 1 - (S.t - p.t) / 12));
}
/** @param {number} burn 1 全面燃燒～0 殘火 @param {number} al 整體透明度 */
function skyPlume(c, x0, x1, y0, y1, id, x, y, sev, burn, w, al) {
  if (al <= 0.01 || x < x0 - 14 || x > x1 + 14 || y < y0 - 14 || y > y1 + 14) return;
  const cx = (x + 0.5) * c,
    cy = (y + 0.5) * c,
    nf = dayNF(),
    u = Math.max(13, Math.min(c, 34)),
    len = u * (2.4 + 5 * burn) * sev;
  ctx.save();
  // 火光：夜裡映亮周圍街廓
  if (burn > 0.05) {
    const fl = 0.8 + 0.12 * Math.sin(S.t * 9 + id) + 0.08 * Math.sin(S.t * 23 + id * 3),
      r = u * (1.3 + 1.5 * nf) * sev * (0.6 + 0.4 * burn);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = al * fl * (0.25 + 0.75 * nf) * (0.35 + 0.65 * burn);
    skyPut(ctx, skySpr('255,120,40', 0.7), cx, cy, r);
    ctx.globalCompositeOperation = 'source-over';
  }
  // 煙團：下風處越飄越大越淡；濃煙隨壓制轉為白色水氣。底圖很暗，濃煙用灰褐色才看得出來，根部另疊深色
  const n = 16 + Math.round(8 * sev),
    black = skySpr('86,75,66', 0.85),
    core = skySpr('54,42,36', 0.9),
    white = skySpr('208,212,218', 0.7);
  for (let i = 0; i < n; i++) {
    const ph = (S.t * 0.11 + i / n) % 1,
      sway = Math.sin(i * 2.4 + S.t * 0.5) * u * 0.6 * ph,
      px = cx + w[0] * len * ph - w[1] * sway,
      py = cy + w[1] * len * ph + w[0] * sway - u * 0.5 * ph,
      r = u * (0.5 + 1.9 * ph) * (0.6 + 0.4 * sev),
      a = al * Math.min(1, ph * 7) * Math.pow(1 - ph, 0.8) * (0.5 + 0.35 * burn);
    ctx.globalAlpha = a * burn;
    skyPut(ctx, ph < 0.35 ? core : black, px, py, r);
    ctx.globalAlpha = a * (1 - burn) * 0.6 + a * burn * 0.12;
    skyPut(ctx, white, px, py, r);
  }
  ctx.restore();
}
/** 夜間警示燈映在路面上（車輛本體底下） */
function mapSkyBeacon(u, cx, cy, c) {
  const nf = dayNF();
  if (nf < 0.1) return;
  const F = skyLamps(u, tacUidN(u.id)),
    r = Math.max(15, Math.min(c * 1.1, 46)) * (F.hi ? 1.15 : 1),
    // 只有爆閃燈的車側燈有藍光
    blue = F.hi && !F.ems && (F.t * 6.5) % 1 >= 0.5;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.6 * nf * skyLampK(F);
  skyPut(ctx, skySpr(blue ? '60,120,255' : '255,52,48', 0.75), cx, cy, r);
  ctx.restore();
}

// ===== 天氣（畫面座標，疊在最上層）=====
let skyT = 0,
  skyLast = 0;
/** 雨絲用自己的時鐘：快轉不會變快，暫停就停住 */
function skyClock() {
  const now = performance.now(),
    dt = Math.min(0.05, (now - skyLast) / 1000);
  skyLast = now;
  if (!paused && !SKY_CALM) skyT += dt;
  return skyT;
}
/** @type {Record<string, HTMLCanvasElement>} */
const SKY_RAIN = {};
/** 可無縫拼接的雨絲圖塊 @param {number} lean 每往下一格高度橫移幾格寬（整數才接得起來） */
function skyRainTile(lean, len, a) {
  const key = lean + ',' + len;
  if (SKY_RAIN[key]) return SKY_RAIN[key];
  const D = 240,
    cv = document.createElement('canvas');
  cv.width = cv.height = D;
  const g = cv2d(cv);
  g.strokeStyle = 'rgba(190,212,238,' + a + ')';
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 0; i < 46; i++) {
    const x = hsh(i, 11) * D,
      y = hsh(i, 12) * D,
      l = len * (0.6 + 0.8 * hsh(i, 13));
    for (const ox of [-D, 0, D])
      for (const oy of [-D, 0]) {
        g.moveTo(x + ox, y + oy);
        g.lineTo(x + ox - l * lean, y + oy + l);
      }
  }
  g.stroke();
  return (SKY_RAIN[key] = cv);
}
/** 閃電亮度：每 7 秒一個時段，由雜湊決定有沒有、在哪一刻 */
function skyBolt(wx) {
  if (!SKYFX.on || wx.rain < 0.6) return 0;
  const b = Math.floor(S.t / 7),
    t = S.t - b * 7 - 5 * hsh(b, 22);
  if (hsh(b, 21) > (wx.wind ? 0.45 : 0.3) || t < 0 || t > 0.6) return 0;
  return t < 0.12 ? 1 - t * 5 : t < 0.2 ? 0.1 : Math.max(0, 0.75 - (t - 0.2) * 1.9);
}
/** 雨絲（遠近兩層）與閃電 @param {number} T 雨的時鐘 @param {number} a 雨絲濃度 @param {number} fa 閃電亮度 */
function skyRainFall(g, wx, T, x0, y0, x1, y1, a, fa) {
  const D = 240,
    lean = wx.wind ? 1 : 0;
  g.globalAlpha = Math.min(1, a);
  for (let k = 0; k < 2; k++) {
    const v = (k ? 760 : 520) * (0.8 + 0.4 * wx.rain),
      dy = (T * v) % D,
      dx = (((-T * v * lean) % D) + D) % D,
      im = skyRainTile(lean, k ? 22 : 13, k ? 0.42 : 0.28);
    for (let x = x0 + dx - D; x < x1; x += D) for (let y = y0 + dy - D; y < y1; y += D) g.drawImage(im, x, y);
  }
  g.globalAlpha = 1;
  const f = skyBolt(wx);
  if (f <= 0.01) return;
  g.fillStyle = 'rgba(206,222,255,' + (fa * f).toFixed(3) + ')';
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
}
function mapSkyWeather() {
  const T = skyClock(),
    wx = sirenWx();
  if (wx) skyRainFall(ctx, wx, T, 0, 0, cw, ch, 0.35 + 0.6 * wx.rain, 0.24);
}
/** 地震開始時的搖晃：移動整張地圖畫布 */
let skyShook = false;
function mapSkyQuake() {
  const cur = S.sday && S.sday.cur,
    t = cur && cur.k === 'quake' && SKYFX.on ? S.t - cur.t0 : -1,
    len = cur && cur.lv ? 6 : 3;
  if (t >= 0 && t < len && !paused) {
    const a = (cur.lv ? 9 : 4) * Math.pow(1 - t / len, 1.4);
    cv.style.transform =
      'translate(' + (Math.sin(t * 47) * a).toFixed(1) + 'px,' + (Math.sin(t * 61 + 1) * a * 0.7).toFixed(1) + 'px)';
    skyShook = true;
  } else if (skyShook) {
    cv.style.transform = '';
    skyShook = false;
  }
}
