// 園區夜間燈光：每種地標自己的燈（湖畔步道燈、基地圍牆燈、體育館與操場照明…），以及機場的跑道燈、進場燈、滑行道燈與 PAPI
// 燈的位置算一次就固定；遠景由 map-sky.js 印在燈火底圖上，現場模式由 mapNight 逐盞畫，機場燈每一幀畫
'use strict';
/** 一盞燈：x、y 為地圖座標（格），r 光暈半徑（格），rgb 顏色 @typedef {[number, number, number, string]} SiteLamp */
const LAMP_WARM = '255,206,130',
  LAMP_COOL = '222,234,255';

/** 沿矩形邊界每隔 step 一盞 @param {any} m @param {number} d 往內縮 */
function lampRing(m, d, step, rgb, r) {
  /** @type {SiteLamp[]} */
  const o = [],
    a = m.x0 + d,
    b = m.y0 + d,
    w = m.w - d * 2,
    h = m.h - d * 2,
    nx = Math.max(1, Math.round(w / step)),
    ny = Math.max(1, Math.round(h / step));
  for (let i = 0; i <= nx; i++) for (const y of [b, b + h]) o.push([a + (w * i) / nx, y, r, rgb]);
  for (let i = 1; i < ny; i++) for (const x of [a, a + w]) o.push([x, b + (h * i) / ny, r, rgb]);
  return o;
}
/** 這個地標有哪些燈 @param {any} m @returns {SiteLamp[]} */
function siteLampsOf(m) {
  if (m.hid) return [];
  if (m.k === 'beach' || m.k === 'dam') return lampRing(m, 0.2, 2.4, LAMP_WARM, 0.5);
  if (m.k === 'lake') {
    // 環湖步道燈，湖面不會有燈
    const odd = m.h > m.w,
      p = lakeRim(odd ? m.h : m.w, odd ? m.w : m.h, 0.09, 0.02),
      n = Math.max(6, Math.round((m.w + m.h) * 1.3));
    return Array.from({ length: n }, (_, i) => {
      const q = p[Math.floor((i * p.length) / n)];
      return /** @type {SiteLamp} */ ([m.x0 + (odd ? q[1] : q[0]), m.y0 + (odd ? q[0] : q[1]), 0.45, LAMP_WARM]);
    });
  }
  if (m.base) {
    const t = siteTurn(m),
      W = t & 1 ? m.h : m.w,
      H = t & 1 ? m.w : m.h,
      o = lampRing(m, 0.12, 0.9, LAMP_COOL, 0.42).filter((q) => !m.wet || q[0] > m.x0 + m.fill), // 港池沒有圍牆
      add = (x, y, r, c) => {
        const p = sitePt(m, 1, t, x, y);
        o.push([p[0], p[1], r, c]);
      };
    if (m.base === 'afb') {
      // 跑道燈另外畫（airfields）；這裡是停機坪、機堡、營區與官校校園的燈
      for (let x = 1.4; x < 13; x += 1.9) add(x, 5.1, 1.1, LAMP_COOL);
      for (let x = AFB_ACAD + 0.8; x < AFB_ACAD + 5.4; x += 1.5) add(x, 4.6, 0.8, LAMP_COOL);
      for (let x = 0.9; x < 14; x += 1.3) add(x, 6.44, 0.5, LAMP_WARM);
      for (let y = 4.9; y < H - 0.3; y += 0.7) for (const x of [5.56, 5.98]) add(AFB_ACAD + x, y, 0.42, LAMP_WARM);
      for (let x = 6.6; x < 11.4; x += 0.9) add(AFB_ACAD + x, 6.0, 0.5, LAMP_WARM);
      for (const y of [6.7, 8.66]) for (const x of [0.5, 4.6]) add(AFB_ACAD + x, y, 1.1, LAMP_COOL);
    } else if (m.base === 'navy') {
      const e = m.fill;
      for (const [x, y] of [
        [1.2, 2.35],
        [2.5, 5.5],
        [1.2, 8.6],
      ])
        for (let q = x; q < e; q += 0.95) add(q, y, 0.55, LAMP_WARM);
      for (let y = 0.5; y < H - 0.3; y += 0.8) add(e + 0.33, y, 0.6, LAMP_COOL);
      for (let x = e + 1.2; x < W - 0.3; x += 1.1) add(x, 5.16, 0.5, LAMP_WARM);
      add(0.27, 4.16, 0.4, RW_GREEN);
      add(0.27, 6.94, 0.4, RW_RED);
      // 海軍醫院：急診車道、停車場與樓頂停機坪
      for (const y of [0.5, 1.5]) add(W - 3.92, y, 0.4, LAMP_COOL);
      for (const y of [2.7, 3.6, 4.5]) for (const x of [4.4, 3.4]) add(W - x, y, 0.45, LAMP_WARM);
      for (let i = 0; i < 8; i++)
        add(W - NAVY_PAD[0] + Math.cos(i * 0.785) * 0.4, NAVY_PAD[1] + Math.sin(i * 0.785) * 0.4, 0.12, RW_GREEN);
      // 陸戰隊操場與車場
      for (const x of [1.1, 4.4]) for (const y of [5.8, 8.8]) add(e + x, y, 1, LAMP_COOL);
      for (const x of [7.7, 11.7]) for (const y of [7.1, 9.2]) add(e + x, y, 1.1, LAMP_COOL);
    } else if (m.base === 'army') {
      for (const x of [0.4, 3.6]) for (const y of [0.95, 2.6]) add(x, y, 0.9, LAMP_COOL);
      for (let x = 0.6; x < W - 0.3; x += 0.9) add(x, ARMY_ROAD.y, 0.45, LAMP_WARM);
      for (const x of [4.35, 6.75]) add(x, 2.6, 0.9, LAMP_COOL);
      for (const x of [4.5, 5.4, 6.3]) add(x, 3.88, 0.6, LAMP_COOL);
    } else add(W / 2, H / 2, 0.8, LAMP_WARM);
    return o;
  }
  if (m.k === 'amuse') {
    const C = ['255,120,150', '255,214,120', '130,220,255', '190,150,255'],
      o = lampRing(m, 0.3, 1.1, LAMP_WARM, 0.45);
    for (let i = 0; i < 26; i++)
      o.push([m.x0 + 0.4 + hsh(i, 5) * (m.w - 0.8), m.y0 + 0.4 + hsh(i, 6) * (m.h - 0.8), 0.32, C[i % 4]]);
    return o;
  }
  if (m.k === 'stad' || m.k === 'dome') {
    /** @type {SiteLamp[]} */
    const o = [];
    for (const x of [0.12, 0.88])
      for (const y of [0.12, 0.88]) o.push([m.x0 + m.w * x, m.y0 + m.h * y, 1.1, '236,244,255']);
    return o.concat(lampRing(m, 0.1, 1.3, LAMP_WARM, 0.4));
  }
  if (m.k === 'arts') {
    // 屋頂孔洞透出的暖光、公園步道燈
    /** @type {SiteLamp[]} */
    const o = [];
    for (const [x, y] of ARTS_HOLES) o.push([m.x0 + x, m.y0 + y, 0.8, LAMP_WARM]);
    for (let i = 0; i < 9; i++) o.push([m.x0 + 0.5 + i * 0.62, m.y0 + 2.25 + 0.3 * Math.sin(i * 1.1), 0.4, LAMP_WARM]);
    return o.concat(lampRing(m, 0.1, 1.2, LAMP_WARM, 0.4));
  }
  return lampRing(m, 0.1, m.k === 'edu' ? 0.95 : 0.8, LAMP_WARM, 0.42);
}
/** 全部地標的燈；換地圖時 LMK 會是新的陣列，就重算 @type {{ of: any, L: Array<{ m: any, p: SiteLamp[] }> }} */
let SITE_LAMPS = { of: null, L: [] };
const siteLamps = () =>
  (SITE_LAMPS.of === LMK
    ? SITE_LAMPS
    : (SITE_LAMPS = { of: LMK, L: [...LMK.map((m) => ({ m, p: siteLampsOf(m) })), ...parkLamps()] })
  ).L;

/** 把地標的燈印在遠景燈火底圖上 @param {CanvasRenderingContext2D} g @param {number} P 每格像素 */
function siteLampsFar(g, P) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const L of siteLamps())
    for (const [x, y, r, rgb] of L.p) {
      skyPut(g, skySpr(rgb, 0.5), x * P, y * P, Math.max(2, r * P * 1.5));
      g.fillStyle = 'rgba(' + rgb + ',.85)';
      g.fillRect(x * P - 0.6, y * P - 0.6, 1.2, 1.2);
    }
  g.restore();
}
/** 現場模式：畫面內地標的燈 */
function siteLampsNear(c, x0, x1, y0, y1, nf) {
  const g = ctx;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const { m, p } of siteLamps()) {
    if (m.x0 > x1 || m.x0 + m.w <= x0 || m.y0 > y1 || m.y0 + m.h <= y0 || skyDark(m.x0, m.y0)) continue;
    for (const [x, y, r, rgb] of p)
      lampDot(g, x * c, y * c, r * c * 0.85, rgb, nf * 0.62, Math.max(1.2, Math.min(3, c * 0.014)));
  }
  g.restore();
}
/** 一盞燈：光暈與燈芯 */
function lampDot(g, x, y, r, rgb, a, d) {
  g.globalAlpha = a;
  skyPut(g, skySpr(rgb, 0.55), x, y, r);
  g.fillStyle = 'rgb(' + rgb + ')';
  if (d < 1.6) g.fillRect(x - d, y - d, d * 2, d * 2);
  else {
    g.beginPath();
    g.arc(x, y, d, 0, TAU);
    g.fill();
  }
}

// ===== 機場燈光 =====
const RW_WHITE = '255,248,226',
  RW_RED = '255,60,48',
  RW_GREEN = '60,255,140',
  RW_BLUE = '70,130,255',
  RW_AMBER = '255,190,70';
/**
 * 飛行場：東西向跑道 09／27。r0～e 跑道起訖、ry 跑道、ty 平行滑行道（都是一格寬的左上角）、links 聯絡道的左緣、tower 塔台
 * @typedef {{ r0: number, e: number, ry: number, ty: number, links: number[], tower: number[] }} Airfield
 */
/** 民用機場 @type {Airfield} */
const AIR_CIV = {
  r0: AL.rx[0],
  e: AL.rx[1] + 1,
  ry: AL.runways[0],
  ty: AL.twys[0],
  links: AL.links,
  tower: [AL.tower[0] + 0.5, AL.tower[1] + 0.64],
};
/** PAPI 的位置：每個跑道頭在降落方向的左側，四個燈箱一排；第三個值由外到內為 0～3 @param {Airfield} F */
function airfieldPapi(F) {
  const o = [];
  for (let i = 0; i < 4; i++) {
    o.push([F.r0 + 3.7, F.ry - 0.14 - (3 - i) * 0.17, i]); // 09 進場朝東，左側是北邊
    o.push([F.e - 3.7, F.ry + 1.14 + (3 - i) * 0.17, i]); // 27 進場朝西，左側是南邊
  }
  return o;
}
/** PAPI 燈箱：混凝土座上的小燈箱，鏡頭朝進場方向 @param {any} s sightPen @param {Airfield} F */
function airfieldPapiArt(s, F) {
  for (const [x, y] of airfieldPapi(F)) {
    const w = x < (F.r0 + F.e) / 2 ? -1 : 1;
    s.R(x - 0.065, y - 0.05, 0.13, 0.1, '#7d807d');
    s.R(x - 0.035, y - 0.034, 0.07, 0.068, '#d8742c');
    s.R(x + (w < 0 ? -0.035 : 0.021), y - 0.026, 0.014, 0.052, '#f4efe0');
  }
}
/** 跑道、進場與滑行道燈 @param {Airfield} F @returns {SiteLamp[]} */
function airfieldLamps(F) {
  /** @type {SiteLamp[]} */
  const o = [],
    { r0, e, ry } = F,
    mid = ry + 0.5;
  // 跑道邊燈（最後一段轉黃）、中心線燈、著陸區燈
  for (let x = r0 + 0.5; x < e; x += 0.5)
    for (const y of [ry + 0.03, ry + 0.97]) o.push([x, y, 0.16, x < r0 + 4 || x > e - 4 ? RW_AMBER : RW_WHITE]);
  for (let x = r0 + 1.6; x < e - 1.5; x += 0.4) o.push([x, mid, 0.09, x < r0 + 3 || x > e - 3 ? RW_RED : RW_WHITE]);
  for (let i = 0; i < 9; i++)
    for (const y of [mid - 0.2, mid + 0.2]) {
      o.push([r0 + 1.7 + i * 0.4, y, 0.08, RW_WHITE]);
      o.push([e - 1.7 - i * 0.4, y, 0.08, RW_WHITE]);
    }
  // 跑道頭：外側綠色入口燈、內側紅色末端燈
  for (let i = 0; i < 11; i++) {
    const y = ry + 0.02 + i * 0.096;
    o.push([r0 - 0.06, y, 0.14, RW_GREEN], [e + 0.06, y, 0.14, RW_GREEN]);
    if (i % 2) o.push([r0 + 0.05, y, 0.1, RW_RED], [e - 0.05, y, 0.1, RW_RED]);
  }
  // 進場燈排：一排五盞的橫桿
  for (const s of [-1, 1])
    for (let i = 1; i <= 4; i++) {
      const x = (s < 0 ? r0 : e) + s * i * 0.4;
      for (let q = -2; q <= 2; q++) o.push([x, mid + q * (i === 3 ? 0.16 : 0.07), 0.1, RW_WHITE]);
    }
  // 滑行道：藍色邊燈、綠色中心線燈；聯絡道在跑道前有紅色停止燈
  const G = twyGeo(F);
  for (const [x, y] of twyEdgePts(G, F === AIR_CIV ? airTaxiOpen() : [])) o.push([x, y, 0.11, RW_BLUE]);
  for (let x = G.x0 + 0.5; x < G.x1 - 0.4; x += 0.4) o.push([x, G.yc, 0.06, RW_GREEN]);
  for (const l of G.links) {
    for (const x of l.cx) for (let y = G.yc + G.sg * 0.35; (G.hold - y) * G.sg > 0.12; y += G.sg * 0.2) o.push([x, y, 0.06, RW_GREEN]); // prettier-ignore
    const n = Math.round((l.b - l.a) / 0.13);
    for (let i = 0; i <= n; i++)
      o.push([l.a + 0.04 + (i * (l.b - l.a - 0.08)) / n, G.hold + G.sg * 0.11, 0.08, RW_RED]);
  }
  return o;
}
/** 民用機場的燈：飛行場加上航廈區 */
function airportLamps() {
  const o = airfieldLamps(AIR_CIV);
  // 停機坪高桿燈、航廈與停車場、油庫、圍界
  for (let x = 6.45; x < 20.4; x += 2.3) o.push([x, 5, 1.3, LAMP_COOL]);
  for (let x = 4.6; x < 21; x += 2.7) o.push([x, 1.5, 0.55, LAMP_WARM]);
  for (const x of [23, 25.7, 28.4, 31.6, 34.4]) o.push([x, 4.7, 1.15, LAMP_COOL]);
  for (let x = 4.4; x < 18; x += 1.3) o.push([x, 0.5, 0.6, LAMP_WARM]);
  for (let x = 6.7; x < 19.4; x += 0.62) o.push([x, 2.3, 0.32, LAMP_WARM]);
  for (let x = 7; x < 19; x += 0.42) o.push([x, 3.52, 0.2, '190,226,255']);
  for (const x of [35.2, 36.6, 37.9]) o.push([x, 2.15, 0.6, LAMP_WARM]);
  for (let i = 0; i < 8; i++)
    o.push([21.5 + Math.cos(i * 0.785) * 0.17, 2.64 + Math.sin(i * 0.785) * 0.17, 0.16, '150,226,255']);
  return o;
}
/** 全部的飛行場：左上角、尺寸、燈與 PAPI；換地圖就重算 @type {{ of: any, L: any[] }} */
let AIRFIELDS = { of: null, L: [] };
function airfields() {
  if (AIRFIELDS.of === LMK) return AIRFIELDS.L;
  const o = [];
  if (AP) o.push({ x: AP.x0, y: AP.y0, w: AP.x1 - AP.x0 + 1, h: AP.y1 - AP.y0 + 1, F: AIR_CIV, lamps: airportLamps() });
  const b = LMK.find((m) => m.base === 'afb');
  if (b) o.push({ x: b.x0, y: b.y0, w: b.w, h: b.h, F: AFB, lamps: airfieldLamps(AFB) });
  AIRFIELDS = { of: LMK, L: o.map((f) => Object.assign(f, { papi: airfieldPapi(f.F) })) };
  return AIRFIELDS.L;
}
/** 民用機場與空軍基地的飛行場燈光（每一幀） */
function airportLights(c, x0, x1, y0, y1) {
  const nf = dayNF();
  if (nf < 0.05 || c < 2.5) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of airfields())
    if (f.x <= x1 && f.x + f.w > x0 && f.y <= y1 && f.y + f.h > y0 && !skyDark(f.x, f.y)) airfieldLights(c, f, nf);
  ctx.restore();
}
/** 一座飛行場：跑道與滑行道燈、PAPI 兩白兩紅、進場順序閃光、塔台旋轉燈標 */
function airfieldLights(c, f, nf) {
  const g = ctx,
    X = f.x * c,
    Y = f.y * c,
    d = Math.max(0.55, c * 0.012),
    { r0, e, ry, tower } = f.F,
    af = nf * Math.min(1, Math.max(0.28, (c - 2) / 9)); // 全市畫面上的機場不搶眼
  for (const [x, y, r, rgb] of f.lamps) {
    const px = X + x * c,
      py = Y + y * c;
    if (px < cam.x - c || px > cam.x + cw + c || py < cam.y - c || py > cam.y + ch + c) continue;
    if (c < 12 && r < (c < 7 ? 0.15 : 0.1)) continue; // 遠看時細密的燈會糊成一條
    lampDot(g, px, py, Math.max(c < 5 ? 1 : 1.6, r * c), rgb, (r > 0.5 ? 0.6 : 1) * af, d);
  }
  // PAPI：正常下滑道是靠外兩盞白、靠跑道兩盞紅
  for (const [x, y, i] of f.papi)
    lampDot(
      g,
      X + x * c,
      Y + y * c,
      Math.max(2.4, c * 0.24),
      i < 2 ? '255,255,246' : RW_RED,
      nf,
      Math.max(0.9, c * 0.022),
    );
  // 進場順序閃光：由外往跑道頭跑
  const p = (S.t * 2) % 1;
  for (const s of [-1, 1])
    for (let i = 1; i <= 4; i++) {
      const a = Math.max(0, 1 - Math.abs(p * 6 - (5 - i)) * 1.4);
      if (a > 0)
        lampDot(
          g,
          X + ((s < 0 ? r0 : e) + s * i * 0.4) * c,
          Y + (ry + 0.5) * c,
          Math.max(3, c * 0.34),
          '240,246,255',
          nf * a,
          d * 1.6,
        );
    }
  // 塔台燈標：白、綠交替
  const b = Math.sin(S.t * 1.6),
    tw = Math.pow(Math.abs(b), 8);
  lampDot(
    g,
    X + tower[0] * c,
    Y + tower[1] * c,
    Math.max(4, c * 1.2),
    b > 0 ? '255,255,255' : RW_GREEN,
    af * tw * 0.8,
    d,
  );
}
