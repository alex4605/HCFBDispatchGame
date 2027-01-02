// 邊坡崩塌（rd.st 4）與路面坍陷、街道氣爆（rd.st 5）的單一道路畫布：格子對到路肩、車道、對向車道與路外，
// 一整片土石從邊坡沖下蓋住路面、車輛與民宅；坍陷是一個跨車道的坑。倒在路上的路樹與垂落的電線也在這裡畫（tacRsStOver）。
// 全部只影響畫面：形狀由 tacRoadSeed 決定，不抽模擬亂數。
'use strict';

/** 路外那一排（邊坡、店面）畫多高，相對車道寬 */
/** @type {Record<number, number>} */
const TAC_RS_SLOPE = { 4: 2, 5: 1.75, 6: 0.5, 7: 1.5, 8: 1.7 };
/** 下面那一側，相對上面那一側（溪谷比較窄、人孔下方的剖面比較高） @type {Record<number, number>} */
const TAC_RS_LOW = { 4: 0.25, 6: 5.8, 7: 1.2, 8: 0.4 };
/** 倒下的路樹、垂落的電線沿路佔多長（一半，公尺） */
const TAC_RS_FALL = 3.2;
/** 二次崩塌的土石衝下來幾秒 */
const TAC_RS_SLA = 6;

/** 上下翻面之後由上往下的五排 @param {any} B */
function tacRsSlRows(B) {
  const H = B.L.GH,
    rows = tacRsRows(B.L);
  return B.traf.rd.fl ? rows.map((r) => ({ a: H - r.b, b: H - r.a, k: r.k })).reverse() : rows;
}
/** 這一格在第幾排 @param {any} B @param {any} n */
function tacRsSlRow(B, n) {
  const m = n.gy + n.gh / 2,
    y = B.traf.rd.fl ? B.L.GH - m : m;
  return tacRsSlRows(B).findIndex((r) => y < r.b);
}
/** 五排：路外、路肩、本向車道、對向車道、路外 @param {any} B @param {any} R tacRoadGeo */
function tacRsSlBands(B, R) {
  const rows = tacRsSlRows(B),
    h = R.lw * TAC_RS_SLOPE[B.traf.rd.st],
    wk = B.traf.rd.st === 5 ? Math.min(24, R.lw * 0.9) : 0, // 店面前的人行道
    at = (/** @type {number} */ l) => [R.ly(l) - R.lw / 2, R.ly(l) + R.lw / 2];
  return [[R.top - wk - h, R.top - wk], at(-1), at(0), at(1), [R.bot + wk, R.bot + wk + h * (wk ? 1 : 0.5)]].map(
    (y, i) => ({ ...rows[i], y0: y[0], y1: y[1] }),
  );
}
/** 土石或坑洞沿路的範圍（公尺，a < b）與中央 @param {any} B */
function tacRsSlSpan(B) {
  const c = B.L.N.filter((/** @type {any} */ n) => n.vid !== undefined && n.ty === 'room').map((/** @type {any} */ n) =>
      tacRdWreckBase(B, { c: n.c, l: 0 }),
    ),
    a = Math.min(...c.map((/** @type {any} */ o) => o.x - o.h)),
    b = Math.max(...c.map((/** @type {any} */ o) => o.x + o.h));
  return { a, b, m: (a + b) / 2, h: (b - a) / 2 };
}
/** 我方車輛不能停上去的範圍：土石與坑洞把整條路切斷 @param {any} B */
function tacRsSlObst(B) {
  const p = tacRsSlSpan(B);
  return [-1, 0, 1].map((ln) => ({ x: p.m, h: p.h * (B.traf.rd.st === 4 ? 1.35 : 1), ln }));
}

// ===== 靜態的一層：跟路面一起存圖 =====
/**
 * 土石流的外形：由上而下兩側的邊，最下面收成圓圓的前緣；回傳畫面座標的點
 * @param {any} B @param {any} G tacRoadGeo @param {number} k 放大（外圈的泥水 1.1，中間的厚土 0.7） @param {number} v1 前緣（車道寬，路面上緣為 0）
 */
function tacRsSlShape(B, G, k, v1) {
  const p = tacRsSlSpan(B),
    sd = tacRoadSeed(B),
    v0 = tacRsSlCrown(G),
    L = [],
    R = [],
    n = 22;
  for (let i = 0; i <= n; i++) {
    const f = i / n,
      v = v0 + (v1 - v0) * f,
      // 崩塌口窄，坡腳散開，前緣收圓
      w =
        (0.72 + 0.68 * Math.min(1, f * 1.5)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, f - 0.72) / 0.28, 2.6))),
      c = p.m + (1 - Math.min(1, f * 1.6)) * (hsh(sd, 7) - 0.5) * p.h,
      j = (/** @type {number} */ q) => 1 + 0.16 * (hsh(sd + i * 13 + q, 29) - 0.5);
    L.push([G.sx(c + p.h * w * k * j(1)), G.top + v * G.lw]);
    R.push([G.sx(c - p.h * w * k * j(2)), G.top + v * G.lw]);
  }
  return L.concat(R.reverse());
}
/** 崩塌口的高度（車道寬，路面上緣為 0）：盡量留在按鈕下方看得到的地方 @param {any} G */
const tacRsSlCrown = (G) => -Math.max(1.9, Math.min(5, (G.top - (TAC.rdBt || 96) - 16) / G.lw));
/** 沿著點畫成平滑的封閉曲線 @param {any} g @param {number[][]} p */
function tacRsSlPath(g, p) {
  const n = p.length;
  g.beginPath();
  g.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const c = p[i],
      d = p[(i + 1) % n];
    g.quadraticCurveTo(c[0], c[1], (c[0] + d[0]) / 2, (c[1] + d[1]) / 2);
  }
  g.closePath();
}
/** 一顆石頭：影子、暗面、受光面 @param {any} g @param {number} x @param {number} y @param {number} q 半徑 @param {() => number} rnd */
function tacRsRock(g, x, y, q, rnd) {
  const c = [
    ['#57514a', '#8d867a'],
    ['#4d4841', '#7c756a'],
    ['#64584a', '#9a8b76'],
  ][Math.floor(rnd() * 3)];
  g.fillStyle = 'rgba(0,0,0,.38)';
  ydBlob(g, x + q * 0.3, y + q * 0.4, q, q * 0.85, rnd, 7);
  g.fill();
  g.fillStyle = c[0];
  ydBlob(g, x, y, q, q * 0.85, rnd, 7);
  g.fill();
  g.fillStyle = c[1];
  ydBlob(g, x - q * 0.2, y - q * 0.24, q * 0.58, q * 0.46, rnd, 6);
  g.fill();
}
/** 被沖下來的樹：樹幹、根與殘餘枝葉 @param {any} g @param {number} x @param {number} y @param {number} a @param {number} L 長 @param {() => number} rnd */
function tacRsLog(g, x, y, a, L, rnd) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.lineCap = 'round';
  for (const [o, w, c] of [
    [L * 0.03, L * 0.1, 'rgba(0,0,0,.35)'],
    [0, L * 0.085, '#4a3320'],
    [-L * 0.015, L * 0.035, '#7a5a3a'],
  ]) {
    g.strokeStyle = String(c);
    g.lineWidth = Math.max(1, Number(w));
    g.beginPath();
    g.moveTo(-L / 2, Number(o));
    g.lineTo(L * 0.3, Number(o));
    g.stroke();
  }
  g.strokeStyle = '#4a3320';
  g.lineWidth = Math.max(1, L * 0.035);
  for (const k of [-1, -0.4, 0.5, 1]) {
    g.beginPath();
    g.moveTo(-L / 2, 0);
    g.lineTo(-L * 0.62, k * L * 0.12);
    g.stroke();
  }
  ydTree(g, L * 0.32, 0, L * 0.17, rnd, Math.floor(rnd() * 3));
  g.restore();
  g.lineCap = 'butt';
}

/** 崩塌的土石或坍陷的坑 @param {any} g @param {any} G tacRoadGeo @param {any} B @param {any} S0 tacRsGeo */
function tacRsSlGround(g, G, B, S0) {
  g.save();
  if (B.traf.rd.st > 5) return tacRsYdGround(g, G, B, S0);
  if (B.traf.rd.st === 4) tacRsSlideSoil(g, G, B);
  else tacRsSinkPit(g, G, B, S0);
  g.restore();
}
/** 邊坡崩塌：裸露的崩塌面、沖下來的土石、前緣散在路上的泥與石頭 @param {any} g @param {any} G @param {any} B */
function tacRsSlideSoil(g, G, B) {
  const rnd = ydRnd(tacRoadSeed(B) % 9973),
    p = tacRsSlSpan(B),
    s = Math.max(3, G.v.s),
    lw = G.lw,
    v0 = tacRsSlCrown(G),
    X = (/** @type {number} */ m) => G.sx(m),
    Y = (/** @type {number} */ v) => G.top + v * lw,
    vE = (G.bot - G.top) / lw,
    U = -G.sg; // 螢幕方向：只影響左右散佈，兩邊對稱
  // 泥水滲開的外圈
  g.fillStyle = 'rgba(78,58,38,.55)';
  tacRsSlPath(g, tacRsSlShape(B, G, 1.17, vE + 0.5));
  g.fill();
  // 本體
  const body = tacRsSlShape(B, G, 1, vE + 0.12),
    q = g.createLinearGradient(0, Y(v0), 0, Y(vE));
  q.addColorStop(0, '#9a7448');
  q.addColorStop(0.35, '#7d5c3a');
  q.addColorStop(0.62, '#6b4f33');
  q.addColorStop(1, '#59432d');
  g.save();
  g.translate(s * 0.25, s * 0.35);
  g.fillStyle = 'rgba(0,0,0,.35)';
  tacRsSlPath(g, body);
  g.fill();
  g.restore();
  g.fillStyle = q;
  tacRsSlPath(g, body);
  g.fill();
  g.save();
  tacRsSlPath(g, body);
  g.clip();
  // 沖下來的紋路：順著坡往下，越往下越散開
  const n = 90;
  for (let i = 0; i < n; i++) {
    const f = rnd() * 2 - 1,
      a = v0 + (vE - v0) * rnd() * 0.75,
      b = a + 0.35 + 0.8 * rnd(),
      w = (/** @type {number} */ v) => X(p.m + U * f * p.h * (0.72 + 0.68 * Math.min(1, ((v - v0) / (vE - v0)) * 1.5)));
    g.strokeStyle = ['rgba(52,36,22,.2)', 'rgba(184,144,98,.16)', 'rgba(40,28,18,.16)'][i % 3];
    g.lineWidth = lw * (0.02 + 0.07 * rnd());
    g.beginPath();
    g.moveTo(w(a), Y(a));
    g.quadraticCurveTo(w(a) + (rnd() - 0.5) * lw * 0.3, Y((a + b) / 2), w(b), Y(b));
    g.stroke();
  }
  // 土堆的起伏：暗的坑、亮的隆起
  for (let i = 0; i < 90; i++) {
    const v = v0 * 0.9 + (vE - v0 * 0.9) * rnd(),
      x = X(p.m + (rnd() * 2 - 1) * p.h * 1.3),
      k = lw * (0.16 + 0.3 * rnd());
    g.fillStyle = 'rgba(38,26,16,.3)';
    ydBlob(g, x + k * 0.2, Y(v) + k * 0.28, k, k * 0.6, rnd, 9);
    g.fill();
    g.fillStyle = ['rgba(146,110,72,.5)', 'rgba(120,90,58,.55)', 'rgba(104,80,54,.5)'][i % 3];
    ydBlob(g, x, Y(v), k, k * 0.55, rnd, 9);
    g.fill();
  }
  g.restore();
  // 崩塌口：新露出的土層與上緣的陡坎
  const top = body.filter((o) => o[1] <= Y(v0) + 1).map((o) => o[0]),
    xa = Math.min(...top),
    xb = Math.max(...top);
  for (const [o, c, w] of [
    [0, '#2a1d12', 0.16],
    [0.14, '#b98f5c', 0.08],
    [0.28, '#85623c', 0.06],
  ]) {
    g.strokeStyle = String(c);
    g.lineWidth = lw * Number(w);
    g.beginPath();
    g.moveTo(xa, Y(v0 + Number(o) + 0.3));
    g.quadraticCurveTo((xa + xb) / 2, Y(v0 + Number(o) - 0.35), xb, Y(v0 + Number(o) + 0.3));
    g.stroke();
  }
  // 沖倒的樹與大小石頭：坡腳和路面最多，前緣外也滾出幾顆
  for (let i = 0; i < 5; i++)
    tacRsLog(
      g,
      X(p.m + (rnd() * 1.9 - 0.95) * p.h),
      Y([-1.5, -0.55, 0.35, 1.9, vE - 0.1][i]),
      Math.PI / 2 + (rnd() - 0.5) * 2,
      s * (3 + 2.4 * rnd()),
      rnd,
    );
  for (let i = 0; i < 90; i++) {
    const v = v0 * 0.7 + (vE + 0.3 - v0 * 0.7) * Math.pow(rnd(), 0.72);
    tacRsRock(g, X(p.m + (rnd() * 2 - 1) * p.h * (v < -1 ? 0.85 : 1.3)), Y(v), s * (i % 9 ? 0.16 + 0.34 * rnd() : 0.65 + 0.5 * rnd()), rnd); // prettier-ignore
  }
  for (let i = 0; i < 16; i++)
    tacRsRock(g, X(p.m + (i % 2 ? 1 : -1) * p.h * (1.4 + 0.3 * rnd())), Y(vE * rnd()), s * (0.1 + 0.2 * rnd()), rnd);
}
/** 路面坍陷：裂開的柏油、斷面的土層、黑的坑底與斷掉的管線 @param {any} g @param {any} G @param {any} B @param {any} S0 */
function tacRsSinkPit(g, G, B, S0) {
  const n = B.L.N.find((/** @type {any} */ o) => o.kind === 'sink');
  if (!n || !S0) return;
  const rnd = ydRnd(tacRoadSeed(B) % 9973),
    p = tacRsSlSpan(B),
    s = Math.max(3, G.v.s),
    lw = G.lw,
    x = S0.ctr(n.c)[0],
    y = G.ly(0) + lw * 0.05,
    a = Math.max(lw * 0.9, p.h * G.v.s * 0.92),
    b = lw * 1.05;
  // 放射狀的裂縫延伸到旁邊的車道
  g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * TAU + rnd() * 0.3;
    let u = x + Math.cos(t) * a,
      v = y + Math.sin(t) * b;
    g.strokeStyle = 'rgba(10,9,8,.85)';
    g.lineWidth = Math.max(1, s * 0.13);
    g.beginPath();
    g.moveTo(u, v);
    for (let j = 0; j < 4; j++) {
      u += Math.cos(t + (rnd() - 0.5) * 1.3) * a * 0.16;
      v += Math.sin(t + (rnd() - 0.5) * 1.3) * b * 0.2;
      g.lineTo(u, v);
    }
    g.stroke();
  }
  g.lineCap = 'butt';
  const ring = (/** @type {number} */ k, /** @type {string} */ c, /** @type {number} */ dy) => {
    const r = ydRnd((tacRoadSeed(B) + 77) % 9973); // 每一圈同一個外形
    g.fillStyle = c;
    ydBlob(g, x, y + dy * lw, a * 1.1 * k, b * 1.1 * k, r, 15);
    g.fill();
  };
  ring(1.14, '#3a3c3f', 0); // 塌邊的柏油板塊
  ring(1, '#8b8578', 0); // 級配
  ring(0.95, '#7a5c3c', 0.03); // 土層
  ring(0.87, '#553e28', 0.06);
  ring(0.78, '#35271a', 0.09);
  ring(0.68, '#120e0a', 0.12);
  // 斷掉的管線：兩端從坑壁伸出來
  for (const [k, c, w] of [
    [-0.42, '#3f6f8f', 0.5],
    [0.34, '#9a8a3a', 0.28],
  ])
    for (const e of [-1, 1]) {
      const yy = y + Number(k) * b,
        x0 = x + e * a * 0.94 * Math.sqrt(1 - Number(k) ** 2),
        x1 = x0 - e * a * (0.16 + 0.1 * rnd()),
        h = Math.max(2, Number(w) * s);
      g.fillStyle = String(c);
      g.fillRect(Math.min(x0, x1), yy - h / 2, Math.abs(x1 - x0), h);
      g.fillStyle = 'rgba(255,255,255,.22)';
      g.fillRect(Math.min(x0, x1), yy - h / 2, Math.abs(x1 - x0), h * 0.3);
      g.fillStyle = '#0c0a08';
      g.beginPath();
      g.ellipse(x1, yy, h * 0.22, h / 2, 0, 0, TAU);
      g.fill();
    }
  // 翹起、掉落的柏油塊
  for (let i = 0; i < 26; i++) {
    const t = rnd() * TAU,
      k = i < 16 ? 0.98 + 0.16 * rnd() : 0.4 + 0.45 * rnd(),
      q = s * (0.25 + 0.5 * rnd());
    g.save();
    g.translate(x + Math.cos(t) * a * k, y + Math.sin(t) * b * k);
    g.rotate(rnd() * 3);
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.fillRect(-q / 2 + 2, -q / 3 + 2, q, q * 0.66);
    g.fillStyle = i < 16 ? '#4a4d51' : '#2b2c2e';
    g.fillRect(-q / 2, -q / 3, q, q * 0.66);
    g.restore();
  }
}

// ===== 每一格與最上面的一層 =====
/** 崩塌、坍陷的格子：不畫方塊，只畫被埋的車與民宅 @param {any} g @param {any} G @param {any} B @param {any} n @param {any} x @param {number[]} r */
function tacRsSlCell(g, G, B, n, x, r) {
  const st = G.rd.st;
  if (!(st > 3)) return false;
  if (n.ty !== 'hall' && !/^(slope|verge|sink|edge|home)$/.test(n.kind)) return false; // 店面照舊
  if (x.pool) tacYardPool(g, r);
  if (n.kind === 'home' || (n.kind === 'slope' && n.vid !== undefined) || n.kind === 'sink')
    tacSprite(
      g,
      'rsl' + n.c,
      [r, G.rs.lw, G.rs.v.s, TAC.vs].join(),
      [r[0] - 4, r[1] - r[3] * 0.3, r[0] + r[2] + 4, r[1] + r[3] * 1.9],
      (q) => tacRsBuried(q, G, B, n, r),
      true,
    );
  tacScPostDraw(g, B, x, r);
  return true;
}
/** 被土石埋住一半的車與民宅、掉進坑裡的車 @param {any} g @param {any} G @param {any} B @param {any} n @param {number[]} r */
function tacRsBuried(g, G, B, n, r) {
  const rnd = ydRnd((tacRoadSeed(B) + n.c * 71) % 9973),
    s = Math.max(3, G.rs.v.s),
    [cx, cy] = [r[0] + r[2] / 2, r[1] + r[3] / 2],
    col = TAC_RD_CIVCOL[Math.floor(rnd() * TAC_RD_CIVCOL.length)],
    len = Math.max(15, 4.6 * s),
    /** 蓋上去的一堆土 */
    heap = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ a, /** @type {number} */ b) => {
      g.fillStyle = 'rgba(0,0,0,.3)';
      ydBlob(g, x + a * 0.06, y + b * 0.16, a, b, rnd, 11);
      g.fill();
      g.fillStyle = '#6d5135';
      ydBlob(g, x, y, a, b, rnd, 11);
      g.fill();
      for (let i = 0; i < 9; i++) {
        g.fillStyle = ['#8a6844', '#59422b', '#7a5b3b'][i % 3];
        ydBlob(g, x + (rnd() - 0.5) * a * 1.4, y + (rnd() - 0.5) * b * 1.2, a * (0.12 + 0.16 * rnd()), b * (0.1 + 0.16 * rnd()), rnd, 7); // prettier-ignore
        g.fill();
      }
      for (let i = 0; i < 6; i++)
        tacRsRock(g, x + (rnd() - 0.5) * a * 1.6, y + (rnd() - 0.5) * b * 1.4, s * (0.14 + 0.3 * rnd()), rnd);
    };
  if (n.kind === 'sink') {
    // 車頭朝下卡在坑裡：往坑底的那一頭陷在暗處
    const a = (rnd() < 0.5 ? 1 : -1) * (0.35 + 0.3 * rnd());
    tacCivStill(g, cx, cy - G.rs.lw * 0.04, a, len * 0.92, len * 0.38, { col });
    const q = g.createLinearGradient(cx - len / 2, 0, cx + len / 2, 0);
    q.addColorStop(0, 'rgba(10,8,6,0)');
    q.addColorStop(1, 'rgba(10,8,6,.85)');
    g.fillStyle = q;
    ydBlob(g, cx + len * 0.14, cy, len * 0.46, G.rs.lw * 0.4, rnd, 10);
    g.fill();
    return;
  }
  if (n.kind === 'home') {
    // 靠山的那一面被土石衝破，屋頂垮了一角
    tacNbCell(g, G.L, n, r, 3);
    const w = r[2] * 0.56,
      x = cx + (rnd() - 0.5) * r[2] * 0.12;
    g.fillStyle = '#1a1511';
    ydBlob(g, x, r[1] + r[3] * 0.34, w, r[3] * 0.34, rnd, 9);
    g.fill();
    heap(x, r[1] + r[3] * 0.18, w * 1.02, r[3] * 0.38);
    heap(r[0] + r[2] * (rnd() < 0.5 ? 0.06 : 0.94), r[1] + r[3] * 0.62, r[2] * 0.2, r[3] * 0.36);
    // 斷掉的屋架與瓦片
    for (let i = 0; i < 7; i++) {
      g.save();
      g.translate(x + (rnd() - 0.5) * w * 1.5, r[1] + r[3] * (0.42 + 0.2 * rnd()));
      g.rotate(rnd() * 3);
      g.fillStyle = i % 2 ? '#8a5040' : '#a98d68';
      g.fillRect(-s * 0.7, -s * 0.12, s * 1.4, s * (i % 2 ? 0.5 : 0.22));
      g.restore();
    }
    return;
  }
  // 車被推斜，朝山的那一半埋在土裡，另一半露在外面
  const a = Math.PI / 2 + (rnd() - 0.5) * 0.9,
    y = cy + G.rs.lw * 0.42,
    dx = Math.cos(a) * len,
    dy = Math.sin(a) * len;
  tacCivStill(g, cx, y, a + (rnd() < 0.5 ? Math.PI : 0), len, Math.min(G.rs.lw * 0.46, len * 0.42), { col });
  heap(cx - dx * 0.42, y - dy * 0.42, len * 0.42, G.rs.lw * 0.3);
}

/** 畫在格子上面、車輛下面：滾落的碎石、倒在路上的樹、垂到路面的電線 @param {any} g @param {any} B @param {any} G tacRsGeo @param {number} T */
function tacRsStOver(g, B, G, T) {
  const rd = G.rd;
  if (rd.st === 4) return tacRsSlFall(g, G.rs, B, T);
  if (!rd.st || rd.st > 4 || B.oc === undefined) return;
  const n = B.L.N[B.oc],
    r = n && G.r(n.c);
  if (!n || tacRsFar()) return;
  if (n.kind === 'ftree' && !B.treeClr)
    tacSprite(
      g,
      'rstree',
      [r, G.rs.lw].join(),
      [r[0] - G.rs.lw * 2, r[1] - G.rs.lw, r[0] + r[2] + G.rs.lw * 2, r[1] + G.rs.lw * 3.4],
      (q) => tacRsTreeFall(q, G, B, r),
      true,
    );
  else if (n.kind === 'wire') tacRsWireFall(g, G, B, r, T);
}
/** 碎石不斷從崩塌面滾下來；二次崩塌時一大片塵土與石頭衝下來 @param {any} g @param {any} G tacRoadGeo @param {any} B @param {number} T */
function tacRsSlFall(g, G, B, T) {
  const p = tacRsSlSpan(B),
    sd = tacRoadSeed(B),
    v0 = tacRsSlCrown(G),
    s = Math.max(3, G.v.s),
    k = B.slA ? 1 - Math.min(1, Math.max(0, (S.t - B.slA) / TAC_RS_SLA)) : 0,
    n = k > 0 ? 46 : 7;
  for (let i = 0; i < n; i++) {
    const ph = T * (0.16 + 0.1 * hsh(sd + i, 3)) * (k > 0 ? 3 : 1) + hsh(sd + i, 5),
      f = ph % 1,
      j = Math.floor(ph) * 31 + i,
      // 越滾越快，到路邊停下來
      v = v0 + 0.3 + (1.2 + (k > 0 ? 1.8 : 0) - v0) * f * f,
      w = (hsh(sd + j, 11) * 2 - 1) * p.h * (0.4 + 0.45 * f),
      q = s * (0.14 + 0.2 * hsh(j, 13)) * (k > 0 ? 1.5 : 1),
      x = G.sx(p.m + w),
      y = G.top + v * G.lw;
    g.globalAlpha = f > 0.86 ? (1 - f) / 0.14 : 1;
    g.fillStyle = 'rgba(190,160,120,.22)';
    g.beginPath();
    g.ellipse(x, y - q * 2.2, q * 0.9, q * 2.4, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#3c342b';
    g.beginPath();
    g.arc(x + q * 0.25, y + q * 0.3, q, 0, TAU);
    g.fill();
    g.fillStyle = '#9b8d78';
    g.beginPath();
    g.arc(x, y, q * 0.9, 0, TAU);
    g.fill();
  }
  g.globalAlpha = 1;
  if (!(k > 0)) return;
  for (let i = 0; i < 16; i++) {
    const f = (T * 0.5 + hsh(sd + i, 17)) % 1,
      x = G.sx(p.m + (hsh(sd + i, 19) * 2 - 1) * p.h * 1.1),
      y = G.top + (v0 * 0.6 + (2.2 - v0 * 0.6) * f) * G.lw;
    g.fillStyle = 'rgba(168,142,108,' + (0.34 * k * (1 - f * 0.6)).toFixed(3) + ')';
    g.beginPath();
    g.arc(x, y, G.lw * (0.35 + 0.5 * f), 0, TAU);
    g.fill();
  }
}
/** 連根倒下的路樹：樹穴在人行道，樹幹跨過停車格，樹冠壓在車道上 @param {any} g @param {any} G @param {any} B @param {number[]} r */
function tacRsTreeFall(g, G, B, r) {
  const rnd = ydRnd((tacRoadSeed(B) + 5) % 9973),
    R = G.rs,
    lw = R.lw,
    x = r[0] + r[2] / 2,
    y0 = R.top - lw * 0.16,
    y1 = R.ly(0) + lw * 0.42,
    dx = (rnd() - 0.5) * lw * 0.9,
    w = Math.max(3, lw * 0.13);
  // 掀起的樹穴與根
  g.fillStyle = '#3a2a1c';
  ydBlob(g, x, y0, lw * 0.34, lw * 0.24, rnd, 10);
  g.fill();
  g.strokeStyle = '#6a4c31';
  g.lineWidth = Math.max(1, w * 0.32);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i / 8) * Math.PI;
    g.beginPath();
    g.moveTo(x, y0);
    g.lineTo(x + Math.cos(a) * lw * 0.3, y0 + Math.sin(a) * lw * 0.22);
    g.stroke();
  }
  const end = [x + dx, y1];
  for (const [o, k, c] of [
    [w * 0.5, 1.15, 'rgba(0,0,0,.35)'],
    [0, 1, '#57402a'],
    [-w * 0.22, 0.4, '#86663f'],
  ]) {
    g.strokeStyle = String(c);
    g.lineWidth = w * Number(k);
    g.beginPath();
    g.moveTo(x + Number(o), y0);
    g.lineTo(end[0] + Number(o), end[1]);
    g.stroke();
  }
  // 枝條與樹冠
  for (let i = 0; i < 9; i++) {
    const f = 0.5 + 0.5 * rnd(),
      e = (i % 2 ? 1 : -1) * lw * (0.25 + 0.6 * rnd()),
      a = [x + dx * f, y0 + (y1 - y0) * f],
      b = [a[0] + e, a[1] + lw * (0.1 + 0.3 * rnd())];
    g.strokeStyle = '#57402a';
    g.lineWidth = Math.max(1, w * 0.36);
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.lineTo(b[0], b[1]);
    g.stroke();
    ydTree(g, b[0], b[1], lw * (0.2 + 0.13 * rnd()), rnd, 1);
  }
  ydTree(g, end[0], end[1], lw * 0.34, rnd, 1);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = i % 2 ? '#5d7f3c' : '#86764a';
    g.fillRect(end[0] + (rnd() - 0.5) * lw * 2.4, y0 + lw * 0.4 + rnd() * (y1 - y0), 2.2, 1.4);
  }
}
/** 斷桿與垂到路面的電線：桿子在人行道，線掛下來落在車道上，帶電時冒火花 @param {any} g @param {any} G @param {any} B @param {number[]} r @param {number} T */
function tacRsWireFall(g, G, B, r, T) {
  const R = G.rs,
    lw = R.lw,
    sd = tacRoadSeed(B),
    x = r[0] + r[2] / 2,
    y0 = R.top - lw * 0.2,
    y1 = R.ly(0) + lw * 0.2,
    ps = [-1, 1].map((e) => x + e * lw * 1.9);
  // 兩根電桿：一根歪了
  ps.forEach((px, i) => {
    const q = Math.max(3, lw * 0.07);
    g.strokeStyle = '#8f8d86';
    g.lineWidth = q;
    g.beginPath();
    g.moveTo(px, y0);
    g.lineTo(px + (i ? 0 : lw * 0.42), y0 + (i ? 0 : lw * 0.3));
    g.stroke();
    g.fillStyle = '#b4b1a8';
    g.beginPath();
    g.arc(px, y0, q, 0, TAU);
    g.fill();
  });
  const a = [ps[0] + lw * 0.42, y0 + lw * 0.3],
    tip = [x + lw * (0.5 + 0.3 * hsh(sd, 3)), y1];
  for (const [o, c, w] of [
    [2, 'rgba(0,0,0,.45)', 3],
    [0, '#16171a', 3],
    [-0.6, '#7d8086', 1],
  ]) {
    g.strokeStyle = String(c);
    g.lineWidth = Number(w);
    g.beginPath();
    g.moveTo(a[0], a[1] + Number(o));
    g.bezierCurveTo(
      x - lw * 0.6,
      y1 + lw * 0.3 + Number(o),
      x,
      r[1] + r[3] * 0.4 + Number(o),
      tip[0],
      tip[1] + Number(o),
    );
    g.stroke();
    // 另一段還掛在對面那根桿子上
    g.beginPath();
    g.moveTo(ps[1], y0 + Number(o));
    g.quadraticCurveTo(ps[1] - lw * 0.1, y0 + lw * 0.6, ps[1] - lw * 0.4, y0 + lw * 0.9 + Number(o));
    g.stroke();
  }
  if (!B.pwOn) return;
  const f = Math.floor(T * 11);
  if (hsh(f, 7) < 0.35) return;
  g.strokeStyle = '#ffe27a';
  g.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const t = hsh(f * 7 + i, 19) * TAU,
      q = lw * (0.1 + 0.16 * hsh(f * 7 + i, 23));
    g.beginPath();
    g.moveTo(tip[0], tip[1]);
    g.lineTo(tip[0] + Math.cos(t) * q, tip[1] + Math.sin(t) * q);
    g.stroke();
  }
}
