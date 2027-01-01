// 水域與地下的畫面：河岸、淺灘、急流、深水、碎浪、防波堤、消波塊、下水坡道、污水管與污水池
// 不動的（岸、水底、石頭）跟著場區地面存成圖，水紋每一格另外畫。只負責畫面，不用模擬的亂數
'use strict';

/** 水域各區底色 @type {Record<string, string>} */
const YD_WATER = {
  shallow: '#2f6670',
  rapid: '#285a68',
  deep: '#1a414f',
  eddy: '#15343f',
  surf: '#236377',
  sea: '#123c56',
  reef: '#1a4c5c',
  tetra: '#1d5266',
  bar: '#2f6670',
};
const YD_SHORE = /^(bank|launch|pier)$/;
/** 一顆消波塊：中間一坨、四支腳 @param {any} g @param {number} x @param {number} y @param {number} q @param {number} a */
function ydTetra(g, x, y, q, a) {
  for (const [dx, c] of /** @type {[number, string][]} */ ([
    [0.14, 'rgba(0,0,0,.35)'],
    [0, '#8b9092'],
  ])) {
    g.strokeStyle = c;
    g.lineWidth = q * 0.62;
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < 3; i++) {
      const b = a + (i * TAU) / 3;
      g.moveTo(x + dx * q, y + dx * q);
      g.lineTo(x + dx * q + Math.cos(b) * q * 0.75, y + dx * q + Math.sin(b) * q * 0.75);
    }
    g.stroke();
  }
  g.lineCap = 'butt';
  g.fillStyle = '#a9adad';
  g.beginPath();
  g.arc(x - q * 0.05, y - q * 0.05, q * 0.34, 0, TAU);
  g.fill();
  g.fillStyle = '#c0c3c1';
  g.beginPath();
  g.arc(x - q * 0.1, y - q * 0.1, q * 0.18, 0, TAU);
  g.fill();
}
/** 兩格共用的那一段邊 @param {number[]} a @param {number[]} b @returns {[number, number, number, number, boolean] | null} x, y, 長, 往 b 的方向, 是否橫的 */
function ydEdge(a, b) {
  const ox = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]),
    oy = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]);
  if (ox > oy && ox > 2) return [Math.max(a[0], b[0]), b[1] > a[1] ? b[1] : a[1], ox, b[1] > a[1] ? 1 : -1, true];
  if (oy > 2) return [b[0] > a[0] ? b[0] : a[0], Math.max(a[1], b[1]), oy, b[0] > a[0] ? 1 : -1, false];
  return null;
}
/** 水域不會動的部分 @param {any} g @param {any} G @param {any} B @param {number} M */
function ydWaterBase(g, G, B, M) {
  const N = B.L.N,
    wet = N.filter((/** @type {any} */ n) => YD_WATER[n.kind]),
    dry = N.filter((/** @type {any} */ n) => YD_SHORE.test(n.kind || ''));
  for (const n of wet) {
    const r = G.r(n.c);
    g.fillStyle = YD_WATER[n.kind];
    g.fillRect(r[0], r[1], r[2] + 1, r[3] + 1);
  }
  // 深淺交界不規則，水底有明暗
  for (const n of wet) {
    const r = G.r(n.c),
      rnd = ydRnd(n.c * 37 + 9);
    g.fillStyle = YD_WATER[n.kind];
    for (let i = 0; i < 12; i++) {
      const s = i % 4,
        a = rnd(),
        q = M * (0.5 + 0.9 * rnd());
      ydBlob(g, s < 2 ? r[0] + r[2] * a : r[0] + (s === 2 ? 0 : r[2]), s < 2 ? r[1] + (s ? r[3] : 0) : r[1] + r[3] * a, q * 1.5, q * 0.7, rnd, 9); // prettier-ignore
      g.fill();
    }
    for (let i = 0; i < 9; i++) {
      g.fillStyle = i % 2 ? 'rgba(150,210,215,.05)' : 'rgba(4,16,24,.13)';
      const q = M * (0.7 + 1.5 * rnd());
      ydBlob(g, r[0] + r[2] * rnd(), r[1] + r[3] * rnd(), q * 1.5, q * 0.6, rnd, 9);
      g.fill();
    }
    const many = Math.round((r[2] * r[3]) / (M * M)),
      px = () => r[0] + r[2] * rnd(),
      py = () => r[1] + r[3] * rnd();
    if (/^(shallow|rapid|bar)$/.test(n.kind)) {
      // 水面下看得到的卵石，急流有幾顆露出來
      g.globalAlpha = 0.32;
      for (let i = 0; i < Math.min(26, many * 0.7); i++)
        ydRock(g, px(), py(), M * (0.1 + 0.26 * rnd()), rnd, '#7f8a7c');
      g.globalAlpha = 1;
      if (n.kind === 'rapid')
        for (let i = 0; i < 3; i++) {
          const x = px(),
            y = py(),
            q = M * (0.25 + 0.3 * rnd());
          g.fillStyle = 'rgba(225,240,242,.4)';
          ydBlob(g, x + q * 0.5, y, q * 2, q * 1.1, rnd, 9);
          g.fill();
          ydRock(g, x, y, q, rnd, '#6f7470');
        }
    }
    if (n.kind === 'reef')
      for (let i = 0; i < 16; i++) {
        g.globalAlpha = 0.5;
        ydRock(g, px(), py(), M * (0.2 + 0.5 * rnd()), rnd, ['#5f6f58', '#7a6450', '#4d6a66'][i % 3]);
        g.globalAlpha = 1;
      }
    if (n.kind === 'tetra') {
      const nx = Math.max(2, Math.round(r[2] / (1.5 * M))),
        ny = Math.max(2, Math.round(r[3] / (1.4 * M)));
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++)
          ydTetra(g, r[0] + (r[2] * (i + 0.5 + (rnd() - 0.5) * 0.4)) / nx, r[1] + (r[3] * (j + 0.5 + (rnd() - 0.5) * 0.4)) / ny, M * (0.72 + 0.16 * rnd()), rnd() * 6); // prettier-ignore
    }
  }
  // 岸
  for (const n of dry) {
    const r = G.r(n.c),
      rnd = ydRnd(n.c * 41 + 3),
      k = n.kind,
      many = Math.round((r[2] * r[3]) / (M * M));
    g.fillStyle = k === 'bank' ? '#3f4a30' : '#5b5c58';
    g.fillRect(r[0], r[1], r[2] + 1, r[3] + 1);
    if (k === 'bank') {
      for (let i = 0; i < 6; i++) {
        g.fillStyle = i % 2 ? 'rgba(150,130,85,.14)' : 'rgba(10,18,5,.14)';
        const q = M * (0.6 + rnd());
        ydBlob(g, r[0] + r[2] * rnd(), r[1] + r[3] * rnd(), q * 1.4, q * 0.7, rnd, 9);
        g.fill();
      }
      ydTufts(g, r, many * 4, 0.34 * M, ['#5d6c3e', '#707f48', '#4a5a30'], rnd);
      for (let i = 0; i < 2; i++) ydTree(g, r[0] + r[2] * rnd(), r[1] + r[3] * (0.3 + 0.4 * rnd()), M * (0.35 + 0.25 * rnd()), rnd, 1); // prettier-ignore
    } else {
      // 防波堤與坡道：大塊水泥面
      g.strokeStyle = 'rgba(0,0,0,.25)';
      g.lineWidth = 1;
      g.beginPath();
      for (let x = Math.ceil((r[0] - G.bx) / (2.4 * M)) * 2.4 * M + G.bx; x < r[0] + r[2]; x += 2.4 * M) {
        g.moveTo(x, r[1]);
        g.lineTo(x, r[1] + r[3]);
      }
      g.stroke();
      for (let i = 0; i < 5; i++) {
        g.fillStyle = i % 2 ? 'rgba(0,0,0,.1)' : 'rgba(255,250,235,.045)';
        const q = M * (0.4 + rnd());
        ydBlob(g, r[0] + r[2] * rnd(), r[1] + r[3] * rnd(), q * 1.3, q * 0.7, rnd, 8);
        g.fill();
      }
    }
  }
  for (const n of dry)
    for (const c of n.nb) {
      const m = N[c],
        e = YD_WATER[m.kind] && ydEdge(G.r(n.c), G.r(c));
      if (!e) continue;
      const [x, y, L, d, hz] = e,
        rnd = ydRnd(n.c * 61 + c),
        at = (/** @type {number} */ a, /** @type {number} */ o) => (hz ? [x + a, y + o * d] : [x + o * d, y + a]);
      if (n.kind === 'launch') {
        // 坡道往水裡斜下去，一道道止滑溝
        const r = G.r(n.c);
        for (let i = 0; i < 9; i++) {
          const o = -r[3] * (0.02 + i * 0.1),
            p = at(0, o);
          g.fillStyle = 'rgba(20,24,24,.3)';
          if (hz) g.fillRect(x + M * 0.5, p[1], L - M, Math.max(1, M * 0.1));
          else g.fillRect(p[0], y + M * 0.5, Math.max(1, M * 0.1), L - M);
        }
        const a = at(0, 0),
          b = at(0, M * 2.2),
          gr = g.createLinearGradient(hz ? 0 : a[0], hz ? a[1] : 0, hz ? 0 : b[0], hz ? b[1] : 0);
        gr.addColorStop(0, 'rgba(112,116,108,.95)');
        gr.addColorStop(1, 'rgba(112,116,108,0)');
        g.fillStyle = gr;
        if (hz) g.fillRect(x + M * 0.3, Math.min(a[1], b[1]), L - M * 0.6, M * 2.2);
        else g.fillRect(Math.min(a[0], b[0]), y + M * 0.3, M * 2.2, L - M * 0.6);
        continue;
      }
      if (n.kind === 'pier') {
        // 堤緣：黃線、繫船柱、輪胎護舷
        for (const [o, h, c2] of /** @type {[number, number, string][]} */ ([
          [-0.55, 0.16, '#b8962f'],
          [-0.12, 0.3, '#24272a'],
        ])) {
          g.fillStyle = c2;
          const p = at(0, o * M);
          if (hz) g.fillRect(x, p[1] - (h * M) / 2, L + 1, h * M);
          else g.fillRect(p[0] - (h * M) / 2, y, h * M, L + 1);
        }
        for (let a = M * 1.2; a < L; a += M * 3) {
          const p = at(a, -0.95 * M),
            q = at(a + M * 1.3, 0.14 * M);
          g.fillStyle = '#2a2d2f';
          g.beginPath();
          g.arc(p[0], p[1], M * 0.24, 0, TAU);
          g.fill();
          g.strokeStyle = '#14171a';
          g.lineWidth = M * 0.16;
          g.beginPath();
          g.arc(q[0], q[1], M * 0.24, 0, TAU);
          g.stroke();
        }
        continue;
      }
      // 土岸：泥灘、石頭與芒草
      for (let a = 0; a < L; a += M * 0.8) {
        const p = at(a + M * 0.4, M * (rnd() * 0.5 - 0.1)),
          q = M * (0.5 + 0.35 * rnd());
        g.fillStyle = a % 2 > 1 ? '#5c5740' : '#686146';
        ydBlob(g, p[0], p[1], q, q * 0.7, rnd, 8);
        g.fill();
      }
      for (let a = 0; a < L; a += M * 1.1) {
        const p = at(a + rnd() * M, M * (0.1 + 0.5 * rnd()));
        ydRock(g, p[0], p[1], M * (0.14 + 0.3 * rnd()), rnd, '#77786d');
      }
    }
}
/** 會動的水紋：河水順流、碎浪往岸邊推 @param {any} g @param {any} G @param {any} B @param {any} n @param {number[]} r @param {number} M */
function ydWaterLive(g, G, B, n, r, M) {
  const k = n.kind,
    fast = k === 'rapid',
    dir = B.water.dir || 1,
    T = S.t,
    spd = (B.water.flow || 0.4) * M * (fast ? 3.4 : 1.1),
    cnt = Math.min(fast ? 24 : 13, Math.ceil((r[2] * r[3]) / (M * M * (fast ? 1.6 : 4))));
  g.save();
  g.beginPath();
  g.rect(r[0], r[1], r[2], r[3]);
  g.clip();
  if (k === 'surf') {
    // 一道道白頭浪往岸邊（畫面下方或上方的岸）推
    for (let i = 0; i < 3; i++) {
      const u = (T * 0.09 + i / 3) % 1,
        y =
          r[1] +
          r[3] * (B.L.N.some((/** @type {any} */ m) => YD_SHORE.test(m.kind || '') && G.r(m.c)[1] > r[1]) ? u : 1 - u);
      g.strokeStyle = 'rgba(232,244,246,' + (0.12 + 0.4 * u * (1 - u) * 2).toFixed(2) + ')';
      g.lineWidth = M * (0.16 + 0.26 * u);
      g.beginPath();
      for (let x = Math.floor(r[0] / 6) * 6; x <= r[0] + r[2] + 6; x += 6)
        g.lineTo(x, y + Math.sin(x / (M * 1.7) + i * 2) * M * 0.28 + Math.sin(x / (M * 0.6) + i) * M * 0.1);
      g.stroke();
    }
  }
  g.strokeStyle = fast ? 'rgba(225,240,243,.42)' : 'rgba(170,215,225,.24)';
  g.lineWidth = Math.max(1, M * (fast ? 0.13 : 0.09));
  g.beginPath();
  for (let i = 0; i < cnt; i++) {
    const l = M * (fast ? 1.1 + hsh(n.c, 31 + i) * 1.3 : 0.6 + hsh(n.c, 31 + i) * 0.8),
      w = r[2] + l,
      x = r[0] - l + ((((hsh(n.c, 7 + i) * w + dir * T * spd * (0.7 + 0.6 * hsh(n.c, 57 + i))) % w) + w) % w),
      y = r[1] + r[3] * hsh(n.c, 83 + i);
    g.moveTo(x, y);
    g.quadraticCurveTo(x + l * 0.5, y - M * 0.2 * Math.sin(T * 1.3 + i * 2), x + l, y);
  }
  g.stroke();
  if (k === 'eddy') {
    // 漩渦
    const cx = r[0] + r[2] / 2,
      cy = r[1] + r[3] / 2,
      q = Math.min(r[2], r[3]) * 0.3;
    g.strokeStyle = 'rgba(185,222,232,.34)';
    g.lineWidth = M * 0.13;
    for (let j = 0; j < 3; j++) {
      g.beginPath();
      for (let a = 0; a < 4.4; a += 0.2) {
        const b = a - T * 1.1 + (j * TAU) / 3,
          e = q * (0.16 + a / 5);
        g.lineTo(cx + Math.cos(b) * e * 1.25, cy + Math.sin(b) * e);
      }
      g.stroke();
    }
  }
  g.restore();
}
/** 溪中沙洲：水位漲上來就變小 @param {any} g @param {any} n @param {number[]} r @param {number} M @param {number} rise */
function ydBar(g, n, r, M, rise) {
  const rnd = ydRnd(n.c * 29 + 1),
    a = r[2] * (0.46 - rise * 0.14),
    b = r[3] * (0.42 - rise * 0.12),
    cx = r[0] + r[2] / 2,
    cy = r[1] + r[3] / 2;
  g.fillStyle = 'rgba(215,228,222,.3)';
  ydBlob(g, cx, cy, a + M * 0.25, b + M * 0.25, rnd, 14);
  g.fill();
  const q = ydRnd(n.c * 29 + 1);
  g.fillStyle = rise > 0.7 ? '#5d6c62' : '#82765a';
  ydBlob(g, cx, cy, a, b, q, 14);
  g.fill();
  g.fillStyle = 'rgba(190,175,135,.3)';
  ydBlob(g, cx - M * 0.2, cy - M * 0.2, a * 0.66, b * 0.6, q, 12);
  g.fill();
  for (let i = 0; i < 16; i++) {
    const t = q() * TAU,
      u = Math.sqrt(q()) * 0.8;
    ydRock(g, cx + Math.cos(t) * a * u, cy + Math.sin(t) * b * u, M * (0.1 + 0.2 * q()), q, '#8f8a7a');
  }
}
/** 地下的污水管或污水池（剖開來看） @param {any} g @param {number[]} r @param {number} M @param {boolean} pipe @param {number} seed */
function ydSewer(g, r, M, pipe, seed) {
  const [x, y, w, h] = r,
    rnd = ydRnd(seed * 23 + 7),
    px = () => x + w * rnd();
  // 四周是土
  g.fillStyle = '#33291d';
  g.fillRect(x, y, w, h);
  for (let i = 0; i < 18; i++)
    ydRock(g, px(), y + h * (pipe ? 0.2 * rnd() : 0.06 * rnd()), M * (0.1 + 0.16 * rnd()), rnd, '#574b3a');
  const top = y + h * (pipe ? 0.24 : 0.1),
    bot = y + h * (pipe ? 0.97 : 0.97),
    D = bot - top,
    e = pipe ? 0 : M * 0.35;
  // 水泥管壁與接頭
  g.fillStyle = '#7b7970';
  g.fillRect(x, top, w, D);
  g.fillStyle = '#3a3c37';
  g.fillRect(x + e, top + M * 0.35, w - e * 2, D - M * 0.7);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? 'rgba(0,0,0,.2)' : 'rgba(150,150,120,.1)';
    const q = M * (0.5 + rnd());
    ydBlob(g, px(), top + D * (0.15 + 0.7 * rnd()), q * 1.4, q * 0.5, rnd, 9);
    g.fill();
  }
  // 污水
  const wy = top + D * (pipe ? 0.46 : 0.3);
  g.fillStyle = '#4b5232';
  g.fillRect(x + e, wy, w - e * 2, bot - M * 0.35 - wy);
  g.fillStyle = 'rgba(165,170,105,.16)';
  for (let i = 0; i < 12; i++) {
    const q = M * (0.2 + 0.5 * rnd());
    ydBlob(g, px(), wy + (bot - M * 0.5 - wy) * rnd(), q * 1.8, q * 0.45, rnd, 8);
    g.fill();
  }
  g.strokeStyle = 'rgba(190,196,140,.4)';
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(x + e, wy);
  g.lineTo(x + w - e, wy);
  g.stroke();
  if (pipe) {
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = M * 0.14;
    g.beginPath();
    for (let a = x + M * 1.5; a < x + w; a += M * 2.8) {
      g.moveTo(a, top);
      g.lineTo(a, bot);
    }
    g.stroke();
  }
}
