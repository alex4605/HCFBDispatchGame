// 臺灣道路畫法的共用工具：柏油、標線、標字、人行道磚與街道設施；尺寸以公尺給、M 為每公尺幾像素
// 顏色與尺寸依《道路交通標誌標線號誌設置規則》：分向線黃、車道線與停止線白、線段 4 公尺間距 6 公尺、
// 速限與「禁行機車」標字黃色、標線型人行道綠色。只負責畫面，隨機用 hsh()
'use strict';

const RDA = {
  asph: '#2c2d2e',
  white: 'rgba(238,236,228,.72)',
  yel: 'rgba(234,188,58,.85)',
  red: 'rgba(206,48,42,.9)',
  green: '#2d6449',
};

/** 人行道鋪面的色調：brick 紅磚、grey 高壓混凝土磚、plain 廠區水泥 @type {Record<string, string[]>} */
const RDA_WALK = {
  brick: ['#6b4a40', '#7c574a', 'rgba(28,16,12,.34)'],
  grey: ['#5c5a55', '#69665f', 'rgba(20,20,18,.3)'],
  plain: ['#54534e', '#54534e', 'rgba(20,20,18,.22)'],
};

/**
 * 沿路座標：a 沿路、l 橫向。水平路 x=a、y=l；垂直路 x=l、y=a
 * @param {any} g @param {boolean} hz @param {number} M
 */
function rdaAx(g, hz, M) {
  return {
    g,
    hz,
    M,
    /** @param {number} a0 @param {number} a1 @param {number} l0 @param {number} l1 @param {string} [col] */
    rect(a0, a1, l0, l1, col) {
      if (col) g.fillStyle = col;
      const a = Math.min(a0, a1),
        l = Math.min(l0, l1),
        w = Math.abs(a1 - a0),
        h = Math.abs(l1 - l0);
      if (w <= 0 || h <= 0) return;
      if (hz) g.fillRect(a, l, w, h);
      else g.fillRect(l, a, h, w);
    },
    /** @param {number} a @param {number} l @returns {[number, number]} */
    pt: (a, l) => (hz ? [a, l] : [l, a]),
    /** 行進方向的角度：d 1 往座標大的方向 @param {number} d */
    ang: (d) => (hz ? (d > 0 ? 0 : Math.PI) : d > 0 ? Math.PI / 2 : -Math.PI / 2),
    /** 靠右行駛：往 d 方向走的車在中線的哪一邊（1 為 l 較大的一邊） @param {number} d */
    right: (d) => (hz ? d : -d),
  };
}
/** @typedef {ReturnType<typeof rdaAx>} RdaAx */

/** 線寬（像素），太細時至少 min @param {number} M @param {number} m @param {number} [min] */
const rdaLw = (M, m, min = 1) => Math.max(min, m * M);

/** 沿路的實線 @param {RdaAx} X @param {number} a0 @param {number} a1 @param {number} l @param {string} col @param {number} [m] */
function rdaLine(X, a0, a1, l, col, m = 0.12) {
  const w = rdaLw(X.M, m);
  X.rect(a0, a1, l - w / 2, l + w / 2, col);
}
/** 沿路的虛線（線段 4 公尺、間距 6 公尺），相位固定在座標原點，分段畫也接得起來 @param {RdaAx} X @param {number} a0 @param {number} a1 @param {number} l @param {string} col @param {number} [on] @param {number} [off] @param {number} [m] */
function rdaDash(X, a0, a1, l, col, on = 4, off = 6, m = 0.12) {
  const p = (on + off) * X.M,
    w = rdaLw(X.M, m);
  if (!(p > 1)) return;
  for (let t = Math.floor(a0 / p) * p; t < a1; t += p) {
    const u = Math.max(a0, t),
      v = Math.min(a1, t + on * X.M);
    if (v > u) X.rect(u, v, l - w / 2, l + w / 2, col);
  }
}
/** 雙黃實線（分向限制線） @param {RdaAx} X @param {number} a0 @param {number} a1 @param {number} l */
function rdaDouble(X, a0, a1, l) {
  const o = Math.max(1.4, 0.13 * X.M);
  for (const d of [-o, o]) rdaLine(X, a0, a1, l + d, RDA.yel);
}

/** 柏油路面：底色、管線回填的補丁、人孔蓋 @param {RdaAx} X @param {number} a0 @param {number} a1 @param {number} l0 @param {number} l1 @param {number} seed @param {string} [col] */
function rdaAsphalt(X, a0, a1, l0, l1, seed, col = RDA.asph) {
  const { g, M } = X,
    W = l1 - l0;
  X.rect(a0, a1, l0, l1, col);
  if (M < 3 || W < 2.5 * M) return;
  const st = 17 * M;
  for (let i = Math.floor(a0 / st); i * st < a1; i++) {
    const h = (/** @type {number} */ k) => hsh(seed + i * 31, k);
    // 補丁：挖管線後回填的長方形，顏色略有深淺
    const p0 = Math.max(a0, (i + h(1) * 0.5) * st),
      p1 = Math.min(a1, p0 + (3 + h(2) * 8) * M),
      pl = l0 + W * (0.08 + h(3) * 0.6);
    if (h(4) < 0.62 && p1 > p0)
      X.rect(p0, p1, pl, Math.min(l1, pl + (0.8 + h(5) * 1.2) * M), h(6) < 0.5 ? 'rgba(0,0,0,.17)' : 'rgba(255,255,255,.035)'); // prettier-ignore
    // 人孔蓋：圓形污水人孔或方形電信人孔
    const ma = (i + 0.2 + h(7) * 0.6) * st,
      ml = l0 + W * (0.25 + h(8) * 0.5),
      r = 0.38 * M;
    if (h(9) > 0.66 || ma - r < a0 || ma + r > a1) continue;
    const [x, y] = X.pt(ma, ml);
    g.fillStyle = '#1e1f20';
    g.strokeStyle = 'rgba(165,165,158,.34)';
    g.lineWidth = Math.max(0.7, 0.06 * M);
    g.beginPath();
    if (h(10) < 0.65) g.arc(x, y, r, 0, TAU);
    else g.rect(x - r, y - r, r * 2, r * 2);
    g.fill();
    g.stroke();
  }
}

/** 路面標字：變體字沿行車方向拉長，第一個字在最前方；ang 為行進方向 @param {any} g @param {string} s @param {number} x @param {number} y @param {number} ang @param {number} M @param {string} col @param {number} [w] 字寬（公尺） */
function rdaText(g, s, x, y, ang, M, col, w = 1.2) {
  const px = w * M;
  if (px < 5) return;
  g.save();
  g.translate(x, y);
  g.rotate(ang + Math.PI / 2);
  g.scale(1, 1.75);
  g.fillStyle = col;
  g.font = '700 ' + px.toFixed(1) + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // 數字（速限）並排寫，中文字一個一個往後排
  if (/^\d+$/.test(s)) g.fillText(s, 0, 0);
  else for (let i = 0; i < s.length; i++) g.fillText(s[i], 0, (i - (s.length - 1) / 2) * px * 1.22);
  g.restore();
}
/** 指向線：s 直行、r 右轉、l 左轉，可合寫 @param {any} g @param {number} x @param {number} y @param {number} ang @param {number} M @param {string} k */
function rdaArrow(g, x, y, ang, M, k) {
  const u = M;
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.fillStyle = RDA.white;
  const w = 0.17 * u;
  g.fillRect(-2.4 * u, -w / 2, (k.includes('s') ? 3.6 : 2.6) * u, w);
  if (k.includes('s')) rdaTri(g, 1.1 * u, 0, 1.5 * u, 0.42 * u, 0);
  for (const d of [-1, 1]) {
    if (!k.includes(d < 0 ? 'l' : 'r')) continue;
    g.fillRect(0.2 * u - w, d < 0 ? -0.75 * u : 0, w, 0.75 * u);
    rdaTri(g, 0.2 * u - w / 2, d * 0.62 * u, 0.7 * u, 0.5 * u, (d * Math.PI) / 2);
  }
  g.restore();
}
/** 箭頭尖：底邊中點在 (x,y) @param {any} g @param {number} x @param {number} y @param {number} len @param {number} half @param {number} a */
function rdaTri(g, x, y, len, half, a) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(len, 0);
  g.lineTo(0, -half);
  g.lineTo(0, half);
  g.closePath();
  g.fill();
  g.restore();
}

/** 機車圖案（機慢車停等區、機車優先道）：車頭朝行進方向 @param {any} g @param {number} x @param {number} y @param {number} ang @param {number} M @param {number} [k] */
function rdaMoto(g, x, y, ang, M, k = 1) {
  const u = M * k;
  if (u < 5) return;
  g.save();
  g.translate(x, y);
  g.rotate(ang + Math.PI / 2);
  // 圖案是側面的機車，沿行車方向拉長
  g.scale(1, 1.5);
  g.strokeStyle = g.fillStyle = RDA.white;
  g.lineWidth = Math.max(0.9, 0.11 * u);
  g.beginPath();
  for (const d of [-1, 1]) {
    g.moveTo(d * 0.48 * u + 0.24 * u, 0.3 * u);
    g.arc(d * 0.48 * u, 0.3 * u, 0.24 * u, 0, TAU);
  }
  g.moveTo(-0.48 * u, 0.24 * u);
  g.lineTo(-0.3 * u, -0.08 * u);
  g.lineTo(0.12 * u, -0.06 * u);
  g.lineTo(0.2 * u, 0.16 * u);
  g.lineTo(0.34 * u, 0.14 * u);
  g.moveTo(0.5 * u, 0.28 * u);
  g.lineTo(0.32 * u, -0.42 * u);
  g.lineTo(0.16 * u, -0.42 * u);
  g.stroke();
  g.restore();
}

/** 枕木紋行人穿越道：線寬 40 公分、間隔 40 到 80 公分 @param {RdaAx} X @param {number} a0 @param {number} a1 @param {number} l0 @param {number} l1 */
function rdaZebra(X, a0, a1, l0, l1) {
  const M = X.M,
    w = Math.max(1.6, 0.4 * M),
    n = Math.max(2, Math.floor((l1 - l0 - w) / Math.max(3.4, 0.95 * M))),
    st = (l1 - l0 - w) / n;
  for (let i = 0; i <= n; i++) X.rect(a0, a1, l0 + i * st, l0 + i * st + w, RDA.white);
}
/** 網狀線：無號誌路口與車道出入口前，黃色外框與 45 度斜線 @param {RdaAx} X @param {number} a0 @param {number} a1 @param {number} l0 @param {number} l1 */
function rdaNet(X, a0, a1, l0, l1) {
  const { g, M } = X,
    [x0, y0] = X.pt(a0, l0),
    [x1, y1] = X.pt(a1, l1),
    w = x1 - x0,
    h = y1 - y0,
    st = Math.max(6, 1.5 * M);
  if (w < 4 || h < 4) return;
  g.save();
  g.beginPath();
  g.rect(x0, y0, w, h);
  g.clip();
  g.strokeStyle = RDA.yel;
  g.lineWidth = rdaLw(M, 0.1);
  g.beginPath();
  for (let k = -h; k < w + h; k += st) {
    g.moveTo(x0 + k, y0);
    g.lineTo(x0 + k + h, y0 + h);
    g.moveTo(x0 + k, y0);
    g.lineTo(x0 + k - h, y0 + h);
  }
  g.stroke();
  g.lineWidth = rdaLw(M, 0.2) * 2;
  g.strokeRect(x0, y0, w, h);
  g.restore();
}

/**
 * 駛向路口的車道：停止線、機慢車停等區；回傳車道線要從離路口多遠（像素）的地方開始
 * @param {RdaAx} X @param {number} e 路口邊緣 @param {number} dir 從路口往外的方向 @param {number} l0 @param {number} l1 @param {number} at 停止線離路口（公尺） @param {boolean} box 有沒有停等區
 */
function rdaStop(X, e, dir, l0, l1, at, box) {
  const { g, M } = X,
    s = e + dir * at * M,
    w = rdaLw(M, 0.35, 1.5);
  X.rect(s, s + dir * w, l0, l1, RDA.white);
  if (!box) return at * M + w;
  const d = 3.6 * M,
    lw = rdaLw(M, 0.15),
    hw = Math.abs(l1 - l0),
    la = Math.min(l0, l1),
    n = Math.max(1, Math.min(4, Math.floor(hw / (1.9 * M))));
  X.rect(s + dir * d, s + dir * (d + rdaLw(M, 0.2, 1.3)), l0, l1, RDA.white);
  X.rect(s, s + dir * d, la, la + lw, RDA.white);
  X.rect(s, s + dir * d, la + hw - lw, la + hw, RDA.white);
  for (let i = 0; i < n; i++) {
    const [x, y] = X.pt(s + dir * d * 0.55, la + (hw * (i + 0.5)) / n);
    rdaMoto(g, x, y, X.ang(-dir), M, 0.95);
  }
  return at * M + d + w;
}

/**
 * 人行道：磚面、路緣石、導盲磚。lk 為路緣（靠車道），lo 為靠建物那一側
 * @param {RdaAx} X @param {number} a0 @param {number} a1 @param {number} lk @param {number} lo @param {string} tone @param {boolean} [guide] 要不要導盲磚
 */
function rdaWalk(X, a0, a1, lk, lo, tone, guide = true) {
  const { g, M } = X,
    W = Math.abs(lo - lk),
    sg = lo > lk ? 1 : -1,
    T = RDA_WALK[tone] || RDA_WALK.grey;
  if (a1 - a0 < 1 || W < 1) return;
  X.rect(a0, a1, lk, lo, T[0]);
  // 磚縫：沿路的長縫加上交錯的短縫；每隔一段換色，像分次翻修過
  const row = Math.max(3, (tone === 'plain' ? 1.5 : 0.3) * M),
    len = Math.max(6, (tone === 'plain' ? 1.5 : 0.6) * M);
  if (T[1] !== T[0])
    for (let i = Math.floor(a0 / (len * 12)); i * len * 12 < a1; i++)
      if (hsh(i, 91) < 0.42) X.rect(Math.max(a0, i * len * 12), Math.min(a1, (i + 1) * len * 12), lk, lo, T[1]);
  if (M >= 5) {
    g.strokeStyle = T[2];
    g.lineWidth = 0.8;
    g.beginPath();
    for (let l = 0, j = 0; l < W; l += row, j++) {
      const p = lk + sg * l,
        q = lk + sg * Math.min(W, l + row);
      g.moveTo(...X.pt(a0, p));
      g.lineTo(...X.pt(a1, p));
      for (let a = Math.ceil(a0 / len) * len + (j % 2 && tone !== 'plain' ? len / 2 : 0); a < a1; a += len) {
        g.moveTo(...X.pt(a, p));
        g.lineTo(...X.pt(a, q));
      }
    }
    g.stroke();
  }
  // 路緣石：淺灰混凝土，一公尺一塊
  const cw = Math.min(W * 0.3, rdaLw(M, 0.18, 1.5));
  X.rect(a0, a1, lk, lk + sg * cw, '#96938a');
  if (M >= 5)
    for (let a = Math.ceil(a0 / M) * M; a < a1; a += M) X.rect(a, a + 0.8, lk, lk + sg * cw, 'rgba(30,28,25,.45)');
  // 導盲磚：黃色引導磚
  if (guide && W >= 1.3 * M && tone !== 'plain') {
    const gl = lk + sg * W * 0.56,
      gw = Math.max(1.6, 0.3 * M);
    X.rect(a0, a1, gl, gl + sg * gw, 'rgba(206,164,52,.72)');
    if (M >= 7)
      for (let a = Math.ceil(a0 / (0.3 * M)) * 0.3 * M; a < a1; a += 0.3 * M)
        X.rect(a, a + 0.7, gl, gl + sg * gw, 'rgba(70,48,10,.4)');
  }
}
/** 路緣上的禁停標線：紅線（禁止臨時停車）或黃線（禁止停車） @param {RdaAx} X @param {number} a0 @param {number} a1 @param {number} lk @param {string} col */
function rdaCurb(X, a0, a1, lk, col) {
  if (a1 > a0) rdaLine(X, a0, a1, lk, col, 0.2);
}
/** 側溝與溝蓋格柵：沿路緣的水泥帶，約每 8 公尺一座格柵；sg 往車道的方向 @param {RdaAx} X @param {number} a0 @param {number} a1 @param {number} lk @param {number} sg */
function rdaGutter(X, a0, a1, lk, sg) {
  const M = X.M,
    w = Math.max(1.5, 0.4 * M);
  X.rect(a0, a1, lk, lk + sg * w, 'rgba(150,148,140,.2)');
  if (M < 4) return;
  const p = 8 * M;
  for (let a = Math.ceil(a0 / p) * p + 2 * M; a + M < a1; a += p) {
    X.rect(a, a + 0.9 * M, lk + sg * 0.5, lk + sg * w, '#141515');
    for (let i = 1; i < 5; i++) X.rect(a + i * 0.18 * M, a + i * 0.18 * M + 0.6, lk + sg * 0.5, lk + sg * w, 'rgba(160,160,152,.5)'); // prettier-ignore
  }
}
/** 標線型人行道：綠色鋪面、白色邊線與行人圖案 @param {RdaAx} X @param {number} a0 @param {number} a1 @param {number} l0 @param {number} l1 */
function rdaGreenWalk(X, a0, a1, l0, l1) {
  const { g, M } = X,
    lw = rdaLw(M, 0.15),
    mid = (l0 + l1) / 2,
    u = Math.min(M, Math.abs(l1 - l0) * 0.75);
  X.rect(a0, a1, l0, l1, RDA.green);
  X.rect(a0, a1, l0, l0 + lw, RDA.white);
  X.rect(a0, a1, l1 - lw, l1, RDA.white);
  if (u < 5) return;
  const p = 13 * M;
  for (let a = Math.ceil((a0 + 2 * M) / p) * p; a < a1 - M; a += p) {
    const [x, y] = X.pt(a, mid);
    g.save();
    g.translate(x, y);
    g.rotate(X.ang(1) + Math.PI / 2);
    g.strokeStyle = g.fillStyle = RDA.white;
    g.lineWidth = Math.max(1, 0.13 * u);
    g.beginPath();
    g.arc(0, -0.78 * u, 0.15 * u, 0, TAU);
    g.fill();
    g.beginPath();
    g.moveTo(0, -0.56 * u);
    g.lineTo(0, 0);
    g.lineTo(-0.24 * u, 0.56 * u);
    g.moveTo(0, 0);
    g.lineTo(0.22 * u, 0.56 * u);
    g.moveTo(-0.26 * u, -0.12 * u);
    g.lineTo(0, -0.44 * u);
    g.lineTo(0.26 * u, -0.16 * u);
    g.stroke();
    g.restore();
  }
}
/** 停車格：白框，n 格平均分 @param {RdaAx} X @param {number} a0 @param {number} a1 @param {number} l0 @param {number} l1 @param {number} [n] */
function rdaBays(X, a0, a1, l0, l1, n = 1) {
  const w = rdaLw(X.M, 0.1);
  X.rect(a0, a1, l0, l0 + w, RDA.white);
  X.rect(a0, a1, l1 - w, l1, RDA.white);
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0 - w) * i) / n;
    X.rect(a, a + w, l0, l1, RDA.white);
  }
}

/** 人行道上的設施：t 行道樹（含樹穴）、p 電線桿（黃黑斜紋護套）、b 電力公司變電箱 @param {RdaAx} X @param {string} k @param {number} a @param {number} l @param {number} h */
function rdaProp(X, k, a, l, h) {
  const { g, M } = X,
    [x, y] = X.pt(a, l);
  if (k === 't') {
    const q = 0.5 * M,
      r = (1 + h * 0.5) * M;
    g.fillStyle = '#2a211a';
    g.fillRect(x - q, y - q, q * 2, q * 2);
    for (const [dx, dy, rr, c] of /** @type {Array<[number, number, number, string]>} */ ([
      [0.2, 0.25, 1, 'rgba(0,0,0,.28)'],
      [0, 0, 1, '#2c5532'],
      [-0.25, -0.25, 0.6, '#3a6a3c'],
      [0.3, -0.05, 0.42, '#336038'],
    ])) {
      g.fillStyle = c;
      g.beginPath();
      g.arc(x + dx * r, y + dy * r, rr * r, 0, TAU);
      g.fill();
    }
  } else if (k === 'p') {
    const r = Math.max(1.6, 0.2 * M);
    for (const [rr, c] of /** @type {Array<[number, string]>} */ ([
      [1.5, '#15140f'],
      [1.25, '#d8ac2c'],
      [0.85, '#a5a29a'],
    ])) {
      g.fillStyle = c;
      g.beginPath();
      g.arc(x, y, r * rr, 0, TAU);
      g.fill();
    }
  } else {
    const w = 1.3 * M,
      d = 0.65 * M;
    X.rect(a - w / 2, a + w / 2, l - d / 2, l + d / 2, '#4f6f5c');
    X.rect(a - w / 2, a + w / 2, l - 0.5, l + 0.5, 'rgba(15,25,20,.6)');
    X.rect(a - 0.5, a + 0.5, l - d / 2, l + d / 2, 'rgba(15,25,20,.6)');
  }
}
