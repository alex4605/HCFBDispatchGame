// Doctor Car：各醫院自己的塗裝、警燈與警笛、停車格，以及接到出勤請求後醫師與護理師跑去上車
// 純畫面：進度由派出後的秒數決定（hospDocRun），不寫狀態、不用亂數
'use strict';

/** Doctor Car 出動的時間點（派出後幾秒）：起跑、上車、車子開出去 */
const HOSP_DC_RUN = [6, 13, 14.2];

/** Doctor Car 的車位：待命時停著，出動時亮警燈、人上車後倒車離開 @param {any} G @param {any} L @param {number} hi @param {number} t */
function hospDocCarBay(G, L, hi, t) {
  const dc = hospDocCar(hi),
    x = L.bays[HOSPV_DC_BAY];
  if (!dc) return;
  G.R(x - 1.5, 0.25, 3, 0.14, '#be185d');
  G.R(x - 1.5, 6, 3, 0.14, '#be185d');
  G.T('Doctor Car', x, 6.6, 0.6, '#f472b6');
  if (dc === 2) return;
  const el = hospDocRun(hi),
    q = (el - HOSP_DC_RUN[2]) / (EMS_DC_BASE - HOSP_DC_RUN[2]),
    v = q > 0 ? hospvCarOut({ bay: HOSPV_DC_BAY, slot: 0, t: q * HOSPV_OUT_T }, L) : { x, y: HOSPV_BAY_Y, hd: -Math.PI / 2 }; // prettier-ignore
  G.at(v.x, v.y, v.hd, 1, () => hospDocCarTop(G.g, HOSP[hi].n, el >= 0, t));
}

/**
 * 各醫院 Doctor Car 自己的塗裝、警燈與警笛：車身、主色、副色、側邊圖樣（check 雙排方格、wave 斜紋、band 上下雙線）、
 * 警燈（led 全寬燈條左右交替雙閃、dome 兩顆旋轉燈加車尾琥珀燈、run 由中間往兩側跑再全亮，水箱罩白色爆閃）、警笛型式
 * @type {Record<string, { body: string, a: string, b: string, pat: 'check' | 'wave' | 'band', lamp: 'led' | 'dome' | 'run', siren: keyof typeof SIREN_TYPE }>}
 */
const HOSP_DC_LIVERY = {
  港醫附設醫院: { body: '#f8fafc', a: '#1d4ed8', b: '#38bdf8', pat: 'wave', lamp: 'led', siren: 'dcHilo' },
  港都榮總: { body: '#f7faf5', a: '#15803d', b: '#facc15', pat: 'check', lamp: 'dome', siren: 'dcWail' },
  港都長青: { body: '#fbf7ff', a: '#6d28d9', b: '#f472b6', pat: 'band', lamp: 'run', siren: 'dcWarble' },
  毅大醫院: { body: '#fffaf3', a: '#c2410c', b: '#0f766e', pat: 'wave', lamp: 'dome', siren: 'dcHilo' },
};
const HOSP_DC_PLAIN = /** @type {const} */ ({ body: '#f5f5f4', a: '#be185d', b: '#f9a8d4', pat: 'band', lamp: 'led', siren: 'dcHilo' }); // prettier-ignore

/** 警燈顏色：滅、亮、光暈 */
const HOSP_DC_LAMP = { r: ['#7f1d1d', '#ff4d4d', '239,68,68'], w: ['#94a3b8', '#ffffff', '226,232,240'], y: ['#92400e', '#fbbf24', '251,191,36'] }; // prettier-ignore

/** 這一刻各盞警燈的位置與明暗；ang 為旋轉燈照射的方向 @param {'led' | 'dome' | 'run'} kind @param {number} t @returns {Array<{ x: number, y: number, w: number, h: number, c: 'r' | 'w' | 'y', on: boolean, ang?: number }>} */
function hospDcLamps(kind, t) {
  const out = /** @type {ReturnType<typeof hospDcLamps>} */ ([]);
  if (kind === 'dome') {
    // 傳統旋轉燈：兩顆反向轉，車尾一顆琥珀燈慢轉
    for (const d of [-1, 1]) out.push({ x: 0.9, y: d * 0.5 - 0.2, w: 0.4, h: 0.4, c: 'r', on: true, ang: d * t * 7 });
    out.push({ x: -2.7, y: -0.17, w: 0.34, h: 0.34, c: 'y', on: true, ang: t * 4 });
    return out;
  }
  const p = (t * (kind === 'led' ? 1.25 : 1.1)) % 1;
  if (kind === 'led') {
    // 左右交替，每邊連閃兩下
    const side = p < 0.5 ? -1 : 1,
      q = p % 0.5,
      lit = q < 0.12 || (q > 0.2 && q < 0.32);
    for (let i = 0; i < 6; i++) out.push({ x: 0.95, y: -0.84 + i * 0.28, w: 0.26, h: 0.26, c: i === 2 || i === 3 ? 'w' : 'r', on: lit && (i < 3 ? -1 : 1) === side }); // prettier-ignore
    for (const d of [-1, 1]) out.push({ x: -2.83, y: d * 0.74 - 0.2, w: 0.16, h: 0.4, c: 'r', on: lit && d !== side });
    return out;
  }
  // 由中間往兩側跑，跑完全亮一下
  const n = Math.floor(p * 6);
  for (const d of [-1, 1]) {
    for (let i = 0; i < 4; i++) out.push({ x: 1.02 - i * 0.07, y: d * (0.13 + i * 0.22) - 0.1, w: 0.2, h: 0.2, c: 'r', on: n === i || n === 4 }); // prettier-ignore
    out.push({ x: 2.74, y: d * 0.2 - 0.1, w: 0.1, h: 0.2, c: 'w', on: n === (d < 0 ? 1 : 3) });
    out.push({ x: -2.83, y: d * 0.74 - 0.2, w: 0.16, h: 0.4, c: 'r', on: n === 4 || n === (d < 0 ? 0 : 2) });
  }
  return out;
}

/** 畫警燈：關著時是深色燈殼，亮的時候帶光暈；旋轉燈多一道掃過的光 @param {CanvasRenderingContext2D} g @param {'led' | 'dome' | 'run'} kind @param {boolean} on @param {number} t */
function hospDcLampDraw(g, kind, on, t) {
  for (const q of hospDcLamps(kind, on ? t : 0)) {
    const [off, lit, rgb] = HOSP_DC_LAMP[q.c],
      cx = q.x + q.w / 2,
      cy = q.y + q.h / 2,
      hot = on && q.on;
    if (hot) {
      const r = q.ang === undefined ? 0.75 : 1.9,
        gr = g.createRadialGradient(cx, cy, 0, cx, cy, r),
        a = q.ang === undefined ? 0 : q.ang;
      gr.addColorStop(0, 'rgba(' + rgb + ',.6)');
      gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(cx, cy);
      if (q.ang === undefined) g.arc(cx, cy, r, 0, TAU);
      else g.arc(cx, cy, r, a - 0.45, a + 0.45);
      g.fill();
    }
    g.fillStyle = hot ? lit : off;
    if (q.ang === undefined) scRR(g, q.x, q.y, q.w, q.h, 0.04);
    else {
      g.beginPath();
      g.arc(cx, cy, q.w / 2, 0, TAU);
    }
    g.fill();
  }
}

/** Doctor Car 的警笛：[key, 型式, 音量, 種子, 左右]。離開醫院時由近而遠，快到現場時由遠而近 @param {any} inc 戰術畫面開著的案件；沒開戰術畫面時為 null */
function hospDcSirens(inc) {
  const out = /** @type {Array<[string, keyof typeof SIREN_TYPE, number, number, number]>} */ ([]),
    busy = (S.emsDc && S.emsDc.busy) || {},
    c = cell(),
    cx = (cam.x + cw / 2) / c,
    cy = (cam.y + ch / 2) / c;
  // 地圖放大到看得見車子時，依離鏡頭中心的距離
  const near = (/** @type {number} */ x, /** @type {number} */ y) =>
    c >= SC_MAP ? Math.max(0, 1 - Math.hypot(x - cx, y - cy) / SIREN_MAP_R) ** 1.7 : 0;
  for (const k in busy) {
    const hi = Number(k),
      x = findInc(busy[k]);
    if (!x || x.dc !== DOC_ST.going || (inc && x !== inc)) continue;
    const el = emsDcElapsed(x, hi),
      h = HOSP[hi],
      go = el < HOSP_DC_RUN[1] ? 0 : Math.max(0, Math.min(1, (EMS_DC_BASE + 9 - el) / 9)) ** 1.6,
      come = Math.max(0, 1 - (x.dcT || 0) / SIREN_POL_T) ** 2;
    const v = inc ? come : Math.max(go * (selHosp === hi ? 1 : near(h.p[0], h.p[1])), come * near(x.x, x.y));
    if (v > 0.01) out.push(['dc' + x.id, (HOSP_DC_LIVERY[h.n] || HOSP_DC_PLAIN).siren, v, 3, 0]);
  }
  return out;
}

/** Doctor Car 俯視：救護車車型，塗裝是醫院自己的（公尺，車頭 +x）；右欄、戰略地圖與案件現場共用 @param {CanvasRenderingContext2D} g @param {string} name 醫院 @param {boolean} on 警燈 @param {number} t */
function hospDocCarTop(g, name, on, t) {
  const v = HOSP_DC_LIVERY[name] || HOSP_DC_PLAIN;
  const R = (
    /** @type {number} */ x,
    /** @type {number} */ y,
    /** @type {number} */ w,
    /** @type {number} */ h,
    /** @type {string} */ col,
    r = 0,
  ) => {
    g.fillStyle = col;
    scRR(g, x, y, w, h, r);
    g.fill();
  };
  R(-2.85, -1, 5.75, 2.2, 'rgba(0,0,0,.35)', 0.3);
  for (const x of [-2.1, 1.35]) for (const y of [-1.1, 0.9]) R(x, y, 0.75, 0.2, '#111827');
  // 後照鏡、車頭與醫療艙
  for (const y of [-1.3, 1.08]) R(1.25, y, 0.2, 0.22, '#334155', 0.06);
  R(1.2, -0.92, 1.65, 1.84, v.body, 0.42);
  R(-2.85, -1.05, 4.35, 2.1, v.body, 0.16);
  // 引擎蓋的主色斜面與擋風玻璃
  R(2.1, -0.62, 0.5, 1.24, v.a, 0.2);
  R(1.42, -0.82, 0.56, 1.64, '#1e293b', 0.14);
  R(1.5, -0.7, 0.14, 1.4, 'rgba(186,230,253,.45)');
  // 車側塗裝
  for (const d of [-1, 1]) {
    const y0 = d < 0 ? -1.03 : 0.65;
    if (v.pat === 'check')
      for (let i = 0; i < 10; i++) for (let k = 0; k < 2; k++) R(-2.75 + i * 0.41, y0 + k * 0.19, 0.41, 0.19, (i + k) % 2 ? v.b : v.a); // prettier-ignore
    else if (v.pat === 'band') {
      R(-2.75, d < 0 ? y0 : y0 + 0.14, 4.1, 0.24, v.a);
      R(-2.75, d < 0 ? y0 + 0.28 : y0, 4.1, 0.1, v.b);
    } else {
      R(-2.75, d < 0 ? y0 : y0 + 0.2, 4.1, 0.18, v.a);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = i % 2 ? v.b : v.a;
        g.beginPath();
        g.moveTo(-2.7 + i * 0.8, d * 0.86);
        g.lineTo(-2.2 + i * 0.8, d * 0.86);
        g.lineTo(-2.45 + i * 0.8, d * 0.5);
        g.lineTo(-2.75 + i * 0.8, d * 0.5);
        g.fill();
      }
    }
  }
  // 車頂：空調、天窗與醫院色的十字
  R(-2.55, -0.36, 0.62, 0.72, '#cbd5e1', 0.08);
  for (let i = 0; i < 3; i++) R(-2.48 + i * 0.19, -0.28, 0.07, 0.56, '#94a3b8');
  g.fillStyle = v.a;
  g.beginPath();
  g.arc(-0.85, 0, 0.56, 0, TAU);
  g.fill();
  R(-1.23, -0.13, 0.76, 0.26, '#ffffff');
  R(-0.98, -0.38, 0.26, 0.76, '#ffffff');
  // 車燈與各院自己的警燈
  for (const y of [-0.8, 0.46]) R(2.66, y, 0.16, 0.34, '#fef9c3', 0.05);
  hospDcLampDraw(g, v.lamp, on, t);
}

/** 跑去開 Doctor Car 的醫師與護理師現在的位置；不在跑的時候回傳空陣列 @param {any} P @param {number} hi */
function hospDocRunAt(P, hi) {
  const el = hospDocRun(hi),
    [a, b] = HOSP_DC_RUN;
  if (el < a || el >= b) return [];
  const { L, Q } = P,
    f = Q.office,
    x = f.x + f.w - hospDocRoomW(f.w),
    car = L.bays[HOSPV_DC_BAY];
  return hospDocSeats(x, f.y).map((s, i) => {
    const pts = [s, [s[0], f.y + 2.1], [x + 0.55, f.y + 2.1], [x + 0.55, L.walk], [L.door + i * 0.9 - 0.45, L.walk], [L.door + i * 0.9 - 0.45, L.laneOut], [car + (i ? 1.45 : -1.45), L.laneOut], [car + (i ? 1.45 : -1.45), HOSPV_BAY_Y]]; // prettier-ignore
    return { ...hospAlong(pts, (el - a) / (b - a), 0.5), i };
  });
}

/** 畫出跑去上車的兩位，醫師背急救包 @param {any} G @param {ReturnType<typeof hospDocRunAt>} docs @param {number} hi @param {number} t @param {HospSay} say */
function hospDocRunDraw(G, docs, hi, t, say) {
  for (const v of docs) {
    G.staff(v.x, v.y, v.hd, v.i ? 'nurse' : 'scrub', hi * 5 + 11 + v.i * 2, { dc: 1, step: hospStep(t * 1.6, v.i * 2) }); // prettier-ignore
    if (!v.i) G.R(v.x - Math.cos(v.hd) * 0.4 - 0.25, v.y - Math.sin(v.hd) * 0.4 - 0.25, 0.5, 0.5, '#dc2626');
    say([v.x, v.y], 'dcRun');
  }
}
