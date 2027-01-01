// 泡沫的俯視圖（怎麼發泡見 tacFoamGen）：一般瞄子打的泡沫氣泡大小不一、較稀、會露出地面；CAFS 又細又勻。
// 一般 CAFS（A 類）是白而細緻、平整鋪開並薄薄附在牆腳的一層；高倍率 CAFS 較乾，會一坨坨堆在牆邊與家具上；B 類是攤平在地上的乳白泡沫毯，AFFF 較薄、邊緣有一圈虹彩水膜，無氟的較厚較白
// 沾到煤灰變灰、受熱變黃褐，析水後塌掉露出地面。只讀模擬狀態（js/tac/fire/tac-foam-mark.js），不用 rng()、不改遊戲狀態
'use strict';

/** 兩色混合 @param {number[]} a @param {number[]} b @param {number} k @param {number} al */
const tacFoamCol = (a, b, k, al) =>
  'rgba(' + a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',') + ',' + al.toFixed(3) + ')';
const TAC_FOAM_C = {
  A: [250, 252, 250],
  B: [248, 242, 222],
  F3: [254, 252, 244],
  soot: [128, 122, 114],
  heat: [186, 142, 88],
};

/** 一批圓一次填色 @param {any} g @param {number[][]} bs [x, y, r] @param {string} col @param {number} dx @param {number} dy @param {number} k */
function tacFoamPass(g, bs, col, dx, dy, k) {
  g.fillStyle = col;
  g.beginPath();
  for (const [x, y, r] of bs) {
    g.moveTo(x + dx * r + r * k, y + dy * r);
    g.arc(x + dx * r, y + dy * r, r * k, 0, TAU);
  }
  g.fill();
}
/** 射流粗細倍率：機場消防車的大流量砲塔較粗 @param {any} q */
const tacFoamJetK = (q) => (foamUnit(q).code === '機' ? 1.8 : 1);
/** 目前的泡沫底色：煤灰與熱會染色 @param {number[]} c @param {any} x @param {number} al */
function tacFoamTint(c, x, al) {
  const soot = Math.min(0.6, Math.max(x.char || 0, x.soot || 0) * 0.55 * (S.t - (x.fmT || 0) < 2 ? 0.35 : 1));
  const d = c.map((v, i) => v + (TAC_FOAM_C.soot[i] - v) * soot);
  return tacFoamCol(d, TAC_FOAM_C.heat, Math.min(0.75, x.h * 1.6), al);
}

/** 一個空間裡留下的泡沫（畫在地板、家具之後，文字與人員之前） @param {any} g @param {number[]} r @param {any} x @param {number} seed @param {number} t */
function tacFoamCell(g, r, x, seed, t) {
  // 油池防護與化災覆蓋（x.foam）也畫出來，用 A 類蓋的照 CAFS 畫
  const cov = x.foam === 1 || x.foam > S.t ? 0.8 : 0,
    a = Math.max(x.fmA || 0, x.foamA ? cov : 0),
    b = Math.max(x.fmB || 0, x.foamA ? 0 : cov);
  if (a < 0.03 && b < 0.03) return;
  const [rx, ry, rw, rh] = r;
  g.save();
  g.beginPath();
  g.rect(rx, ry, rw, rh);
  g.clip();
  if (b >= 0.03) tacFoamBlanket(g, r, x, seed, t, b, x.foamA || cov > b - 0.01 ? b : tacFoamLv(x.fmBq, b));
  if (a >= 0.03)
    (x.fmAg === 1 ? tacFoamCling : x.fmAg === 2 ? tacFoamLoose : tacFoamFilm)(
      g,
      r,
      x,
      seed,
      t,
      a,
      cov ? a : tacFoamLv(x.fmAq, a),
    );
  g.restore();
}
/** 泡沫的中心：剛開始在落點，鋪開後移到空間中央 @param {number[]} r @param {any} x @param {number} lv */
function tacFoamMid(r, x, lv) {
  const cx = r[0] + r[2] / 2,
    cy = r[1] + r[3] * 0.54;
  if (x.c === undefined) return [cx, cy];
  const o = tacFlamePt(x.c, r, 0),
    e = Math.min(1, lv * 1.3);
  return [o[0] + (cx - o[0]) * e, o[1] + (cy - o[1]) * e];
}
/** 圓滑的封閉輪廓（只建路徑） @param {any} g @param {number} N @param {(i: number) => number[]} pt 第 i 個控制點，超過 N 會繞回來 @param {boolean} [add] 接在目前的路徑後面 */
function tacFoamBlob(g, N, pt, add) {
  if (!add) g.beginPath();
  for (let i = 0; i <= N; i++) {
    const p = pt(i),
      n = pt(i + 1),
      mx = (p[0] + n[0]) / 2,
      my = (p[1] + n[1]) / 2;
    if (i) g.quadraticCurveTo(p[0], p[1], mx, my);
    else g.moveTo(mx, my);
  }
  g.closePath();
}
/** 一般 CAFS：細緻平整的白色一層，從中央往外鋪到牆腳，底下的家具隱約看得到 */
function tacFoamFilm(g, r, x, seed, t, a, lv) {
  const [rx, ry, rw, rh] = r,
    [cx, cy] = tacFoamMid(r, x, lv),
    k = 0.16 + 1.04 * Math.min(1, lv * 1.15),
    N = 22,
    pt = (/** @type {number} */ i, /** @type {number} */ m) => {
      const j = (i + N) % N,
        an = (j / N) * TAU,
        w = m * k * (0.84 + 0.3 * hsh(j + seed, 101)),
        c = Math.cos(an),
        s = Math.sin(an),
        // 偏方的輪廓，鋪滿時貼著牆
        q = 1 / Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(s), 4), 0.25);
      return [cx + c * q * rw * 0.5 * w, cy + s * q * rh * 0.47 * w];
    };
  const sheet = (/** @type {number} */ m) => tacFoamBlob(g, N, (i) => pt(i, m));
  // 析出的水、泡沫邊緣的陰影、泡沫本體、中間較厚的一層
  sheet(1.07);
  g.fillStyle = 'rgba(52,76,100,' + (0.3 * a).toFixed(3) + ')';
  g.fill();
  sheet(1);
  g.fillStyle = tacFoamTint(TAC_FOAM_C.A, x, 0.5 + 0.28 * a);
  g.fill();
  g.strokeStyle = 'rgba(118,134,152,.45)';
  g.lineWidth = Math.max(0.8, t * 0.012);
  g.stroke();
  sheet(0.8);
  g.fillStyle = tacFoamTint(TAC_FOAM_C.A, x, 0.35 * a);
  g.fill();
  // 牆腳薄薄附著的一條：泡沫越多越連續
  const per = 2 * (rw + rh),
    nW = Math.min(60, Math.round(per / (t * 0.1)));
  g.strokeStyle = tacFoamTint(TAC_FOAM_C.A, x, 0.85);
  g.lineWidth = t * 0.055;
  g.lineCap = 'round';
  g.beginPath();
  for (let i = 0; i < nW; i++) {
    if (hsh(i + seed, 102) > (lv - 0.35) * 1.7) continue;
    let d = (i / nW) * per;
    const e = per / nW,
      z = t * 0.02;
    if (d < rw) (g.moveTo(rx + d, ry + rh - z), g.lineTo(rx + Math.min(rw, d + e), ry + rh - z));
    else if ((d -= rw) < rh) (g.moveTo(rx + z, ry + d), g.lineTo(rx + z, ry + Math.min(rh, d + e)));
    else if ((d -= rh) < rh) (g.moveTo(rx + rw - z, ry + d), g.lineTo(rx + rw - z, ry + Math.min(rh, d + e)));
    else ((d -= rh), g.moveTo(rx + d, ry + z), g.lineTo(rx + Math.min(rw, d + e), ry + z));
  }
  g.stroke();
  g.lineCap = 'butt';
  // 細小均勻的氣泡紋理
  const dots = [];
  for (let i = 0; i < 150; i++) {
    const an = hsh(i + seed, 103) * TAU,
      d = Math.sqrt(hsh(i + seed, 104)) * 0.44 * k;
    dots.push([cx + Math.cos(an) * rw * d, cy + Math.sin(an) * rh * d, t * (0.005 + 0.005 * hsh(i + seed, 105))]);
  }
  tacFoamPass(g, dots, 'rgba(110,120,134,.3)', 0.3, 0.45, 1);
  tacFoamPass(g, dots, tacFoamTint(TAC_FOAM_C.A, x, 0.7), 0, 0, 0.9);
}
/** 一般瞄子打的 A 類：稀而不均勻，一灘灘大小氣泡，很快析水、中間露出地面，不會附在牆上 */
function tacFoamLoose(g, r, x, seed, t, a, lv) {
  const [, , rw, rh] = r,
    [mx, my] = tacFoamMid(r, x, lv),
    e = Math.min(1, 0.25 + lv),
    n = Math.round(2 + 9 * lv),
    big = [],
    small = [];
  for (let i = 0; i < n; i++) {
    const cx = mx + rw * 0.76 * e * (hsh(i + seed, 111) - 0.5),
      cy = my + rh * 0.68 * e * (hsh(i + seed, 112) - 0.5),
      s = Math.min(rw, rh) * (0.1 + 0.12 * hsh(i + seed, 113)) * (0.5 + 0.9 * lv),
      pt = (/** @type {number} */ m) => (/** @type {number} */ j) => {
        const an = ((j % 11) / 11) * TAU,
          d = s * m * (0.72 + 0.5 * hsh((j % 11) + i * 13 + seed, 114));
        return [cx + Math.cos(an) * d * 1.25, cy + Math.sin(an) * d];
      };
    // 外圈是析出的水，裡面才是薄泡沫
    tacFoamBlob(g, 11, pt(1.3));
    g.fillStyle = 'rgba(70,104,138,.3)';
    g.fill();
    tacFoamBlob(g, 11, pt(1));
    g.fillStyle = tacFoamTint(TAC_FOAM_C.A, x, 0.3 + 0.2 * a);
    g.fill();
    for (let j = 0; j < 17; j++) {
      const an = hsh(j + i * 17 + seed, 115) * TAU,
        d = Math.sqrt(hsh(j + i * 17 + seed, 116)) * s * 0.95,
        k = hsh(j + i * 17 + seed, 117);
      (k > 0.6 ? big : small).push([cx + Math.cos(an) * d * 1.25, cy + Math.sin(an) * d, t * (0.008 + 0.026 * k * k)]);
    }
  }
  tacFoamPass(g, small, tacFoamTint(TAC_FOAM_C.A, x, 0.85), 0, 0, 1);
  // 大氣泡是透明的：只有一圈膜和反光點
  tacFoamPass(g, big, tacFoamTint(TAC_FOAM_C.A, x, 0.4), 0, 0, 1);
  g.strokeStyle = tacFoamTint(TAC_FOAM_C.A, x, 0.95);
  g.lineWidth = Math.max(0.6, Math.min(1.4, t * 0.006));
  g.beginPath();
  for (const [bx, by, br] of big) {
    g.moveTo(bx + br, by);
    g.arc(bx, by, br, 0, TAU);
  }
  g.stroke();
  tacFoamPass(g, big, 'rgba(255,255,255,.95)', -0.35, -0.35, 0.22);
}
/** 高倍率 CAFS 的乾泡沫：沿牆與家具堆成一坨坨，有厚度與陰影 */
function tacFoamCling(g, r, x, seed, t, _a, lv) {
  const [rx, ry, rw, rh] = r,
    per = 2 * (rw + rh),
    nW = Math.min(46, Math.round(per / (t * 0.13))),
    nF = Math.min(26, Math.round((rw * rh) / (t * t * 0.06))),
    bs = [];
  // 牆腳一圈（上緣留給房號）
  for (let i = 0; i < nW; i++) {
    if (hsh(i + seed, 81) > (lv - 0.12) * 1.35) continue;
    let d = ((i + hsh(i + seed, 82) * 0.8) / nW) * per;
    const in0 = t * 0.05 * hsh(i + seed, 83),
      s = t * (0.045 + 0.055 * hsh(i + seed, 84)) * (0.5 + 0.7 * lv);
    let px, py;
    if (d < rw) [px, py] = [rx + d, ry + rh - in0];
    else if ((d -= rw) < rh) [px, py] = [rx + in0, ry + d];
    else if ((d -= rh) < rh) [px, py] = [rx + rw - in0, ry + d];
    else [px, py] = [rx + d - rh, ry + in0 * 0.5];
    bs.push([px, py, s]);
  }
  // 地面與家具上的團塊：三兩成堆
  for (let i = 0; i < nF; i++) {
    if (hsh(i + seed, 85) > lv * 1.05) continue;
    const px = rx + rw * (0.1 + 0.8 * hsh(i + seed, 86)),
      py = ry + rh * (0.24 + 0.68 * hsh(i + seed, 87)),
      s = t * (0.035 + 0.05 * hsh(i + seed, 88)) * (0.5 + 0.7 * lv);
    for (let j = 0; j < 3; j++)
      bs.push([px + Math.cos(j * 2.1 + i) * s * 0.8, py + Math.sin(j * 2.1 + i) * s * 0.6, s * (1 - j * 0.18)]);
  }
  // 析出的水在底下暈開一圈
  tacFoamPass(g, bs, 'rgba(38,58,78,.2)', 0.1, 0.25, 1.3);
  tacFoamPass(g, bs, 'rgba(120,132,146,.75)', 0.08, 0.16, 1);
  tacFoamPass(g, bs, tacFoamTint(TAC_FOAM_C.A, x, 0.93), 0, 0, 0.92);
  tacFoamPass(
    g,
    bs,
    'rgba(255,255,255,' + (0.75 * (1 - Math.min(0.8, x.char || 0) * 0.6)).toFixed(3) + ')',
    -0.24,
    -0.26,
    0.42,
  );
}
/** B 類：從落點往外攤開的一整片，會塌出破洞；AFFF 有水膜虹彩，無氟的較厚較白 */
function tacFoamBlanket(g, r, x, seed, t, b, lv) {
  const [rx, ry, rw, rh] = r,
    [cx, cy] = tacFoamMid(r, x, lv),
    k = 0.15 + 1.0 * Math.min(1, lv * 1.15),
    N = 18,
    f3 = !!x.fmF3,
    fine = x.fmBg === 0 || x.fmBg === 1; // CAFS 打的 B 類：細緻均勻、蓋得密
  const pt = (/** @type {number} */ i, /** @type {number} */ m) => {
    const j = i % N,
      an = (j / N) * TAU,
      w = m * k * (0.86 + 0.24 * hsh(j + seed, 91));
    return [cx + Math.cos(an) * rw * 0.52 * w, cy + Math.sin(an) * rh * 0.5 * w];
  };
  // 塌掉的破洞：泡沫越少越多，形狀不規則，直接露出底下的地面
  const holes = [];
  for (let i = 0; i < 9; i++)
    if (hsh(i + seed, 95) > b * (fine ? 1.3 : 0.85)) {
      const hx = cx + (hsh(i + seed, 96) - 0.5) * rw * 0.62 * k,
        hy = cy + (hsh(i + seed, 97) - 0.5) * rh * 0.62 * k,
        s = Math.min(t * 0.09, rh * 0.12, rw * 0.12) * (0.5 + 0.5 * hsh(i + seed, 98));
      holes.push((/** @type {number} */ j) => {
        const an = (-(j % 9) / 9) * TAU,
          d = s * (0.6 + 0.6 * hsh((j % 9) + i * 11 + seed, 99));
        return [hx + Math.cos(an) * d * 1.5, hy + Math.sin(an) * d];
      });
    }
  const sheet = (/** @type {number} */ m) => {
    tacFoamBlob(g, N, (i) => pt(i, m));
    for (const h of holes) tacFoamBlob(g, 9, h, true);
  };
  g.lineJoin = 'round';
  if (!f3) {
    // 水膜：油面上的虹彩薄邊
    sheet(1.1);
    const gr = g.createLinearGradient(rx, ry, rx + rw, ry + rh);
    for (const [p, c] of /** @type {[number, string][]} */ ([
      [0, '120,200,235'],
      [0.3, '190,150,230'],
      [0.55, '245,190,140'],
      [0.8, '150,225,185'],
      [1, '120,180,240'],
    ]))
      gr.addColorStop(p, 'rgba(' + c + ',' + (0.34 * b).toFixed(3) + ')');
    g.fillStyle = gr;
    g.fill('evenodd');
  }
  sheet(1);
  // 無氟的泡沫層較厚：陰影較深、較不透明
  const th = f3 ? 2 : 1;
  g.fillStyle = 'rgba(92,84,64,' + ((f3 ? 0.6 : 0.35) * b).toFixed(3) + ')';
  g.save();
  g.translate(1.5 * th, 2.5 * th);
  g.fill('evenodd');
  g.restore();
  g.fillStyle = tacFoamTint(
    f3 ? TAC_FOAM_C.F3 : TAC_FOAM_C.B,
    x,
    Math.min(0.96, (f3 ? 0.55 + 0.36 * b : 0.36 + 0.3 * b) + (fine ? 0.14 : 0)),
  );
  g.fill('evenodd');
  // 表面的泡：一般瞄子大小不一，CAFS 又細又勻
  const bub = [];
  for (let i = 0; i < (fine ? 120 : 46); i++) {
    const an = hsh(i + seed, 92) * TAU,
      d = Math.sqrt(hsh(i + seed, 93)) * 0.46 * k,
      z = hsh(i + seed, 94);
    bub.push([
      cx + Math.cos(an) * rw * d,
      cy + Math.sin(an) * rh * d,
      t * (fine ? 0.006 + 0.005 * z : 0.014 + (f3 ? 0.055 : 0.042) * z * z),
    ]);
  }
  tacFoamPass(g, bub, 'rgba(150,132,96,.3)', 0.12, 0.2, 1);
  tacFoamPass(g, bub, 'rgba(255,253,244,.62)', 0, 0, 0.86);
}

/**
 * 泡沫射流：CAFS 是又直又密的泡沫柱，落點噴濺成塊；一般瞄子較寬、中段散成泡沫片後輕輕落下。A 類白、B 類乳白
 * @param {any} g @param {'A'|'B'} k @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 落點
 * @param {number} w 粗細 @param {number} arc 拋物線高度 @param {number} T @param {number} seed
 * @param {number} [gen] 怎麼發泡，見 tacFoamGen
 */
function tacFoamJet(g, k, x0, y0, x1, y1, w, arc, T, seed, gen = k === 'A' ? 0 : 2) {
  const L = Math.hypot(x1 - x0, y1 - y0) || 1,
    nx = -(y1 - y0) / L,
    ny = (x1 - x0) / L,
    A = k === 'A',
    D = gen !== 2,
    at = (/** @type {number} */ p, /** @type {number} */ s) => [
      x0 + (x1 - x0) * p + nx * s,
      y0 + (y1 - y0) * p + ny * s - Math.sin(p * Math.PI) * arc,
    ];
  // 主幹：由細到粗分段畫，顏色較實
  g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const p0 = at(i / 6, 0),
      p1 = at((i + 1) / 6, 0),
      wd = w * (D ? 0.9 + i * 0.14 : 0.8 + i * 0.42);
    g.lineWidth = wd + 1.6;
    const al = D ? 0.92 : 0.88 - i * 0.09;
    g.strokeStyle = (A ? 'rgba(128,142,158,' : 'rgba(150,126,78,') + (D ? 0.4 : 0.32 - i * 0.03).toFixed(2) + ')';
    g.beginPath();
    g.moveTo(p0[0], p0[1]);
    g.lineTo(p1[0], p1[1]);
    g.stroke();
    g.lineWidth = wd;
    g.strokeStyle = (A ? 'rgba(248,251,253,' : 'rgba(250,244,226,') + al.toFixed(2) + ')';
    g.stroke();
  }
  // 往前滾動的團塊
  const n = D ? 9 : 14,
    bs = [];
  for (let i = 0; i < n; i++) {
    const p = (T * (D ? 2 : 1.25) + i / n) % 1,
      s = (hsh(i + seed, 71) - 0.5) * w * (D ? 1 + p * 1.6 : 1 + p * 5),
      q = at(p, s);
    bs.push([q[0], q[1], w * (D ? 0.42 + 0.3 * p : 0.3 + 0.55 * p * hsh(i + seed, 72))]);
  }
  tacFoamPass(g, bs, A ? 'rgba(150,164,180,.5)' : 'rgba(170,146,98,.4)', 0.15, 0.25, 1.05);
  tacFoamPass(g, bs, A ? 'rgba(255,255,255,.95)' : 'rgba(254,250,236,.9)', 0, 0, 0.9);
  g.lineCap = 'butt';
  // 落點
  const im = [],
    m = D ? 10 : 14;
  for (let i = 0; i < m; i++) {
    const ph = (T * (D ? 1.5 : 0.7) + hsh(i + seed, 73)) % 1,
      an = hsh(i + seed, 74) * TAU,
      d = w * (D ? 1.2 + ph * 3.4 : 1 + ph * 5.5);
    im.push([x1 + Math.cos(an) * d, y1 + Math.sin(an) * d * 0.7, w * (D ? 0.75 : 0.95) * (1 - ph * 0.75)]);
  }
  im.push([x1, y1, w * (D ? 1.7 : 2.2)]);
  tacFoamPass(g, im, A ? 'rgba(130,144,160,.5)' : 'rgba(160,136,88,.38)', 0.08, 0.18, 1.05);
  tacFoamPass(g, im, A ? 'rgba(252,254,255,.94)' : 'rgba(252,246,228,.86)', 0, 0, 0.92);
}
/** 樓層裡泡沫混進逕流的比例 0～1：流出門口與樓梯的水變乳白 @param {any} B @param {number} vf */
function tacFoamRunoff(B, vf) {
  if (!B.fmOn) return 0;
  let f = 0,
    w = 0;
  for (const x of B.cells)
    if (x.f >= vf) {
      f += Math.max(x.fmA || 0, x.fmB || 0);
      w += x.wmark || 0;
    }
  return w ? Math.min(1, f / w) : 0;
}
