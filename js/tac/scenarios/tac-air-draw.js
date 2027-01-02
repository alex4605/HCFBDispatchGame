// 機場場景的繪製：鋪面與標線、等比例的客機（剖開機身看得到座位與旅客）、螺旋槳小飛機、起落架、滑梯、接駁梯與巴士、空橋
// 飛機座標：原點在機身中心、機頭朝 +x，單位是機身長；位置由版面的駕駛艙與機尾決定。只負責畫面，不改模擬狀態
'use strict';

/** 這個場區是不是停著一架飛機 @param {any} B */
const airYard = (B) => !!B.out && !!B.T && (B.T.yard === 'ramp' || B.T.yard === 'apron');
const AIR_CUT = 0.0455, // 客艙剖面的半寬
  AIR_ROW = [0.335, -0.315, 0.0222], // 座位：最前排、最後排、排距
  AIR_COL = [0.0125, 0.0245, 0.0365], // 走道一側三個座位的位置
  AIR_DOOR = [0.4, -0.345]; // 前、後艙門
/** 場上那架飛機的位置：L 機身長、d 機頭方向（1 朝右）、big 客機還是小飛機 @param {any} G @param {any} B */
function airGeo(G, B) {
  const a = B.L.N.find((/** @type {any} */ n) => n.kind === 'nose'),
    z = B.L.N.find((/** @type {any} */ n) => n.kind === 'tail');
  if (!a || !z) return null;
  const p = G.r(a.c),
    q = G.r(z.c),
    x0 = Math.min(p[0], q[0]),
    x1 = Math.max(p[0] + p[2], q[0] + q[2]);
  return { x: (x0 + x1) / 2, y: p[1] + p[3] / 2, L: x1 - x0, d: p[0] > q[0] ? 1 : -1, big: B.L.var !== 'small' };
}
/** 這一格在畫面上塗色的範圍：機身各段縮到客艙寬度，其餘是露天，回傳 null @param {any} G @param {any} B @param {any} n @param {number[]} r */
function airCellRect(G, B, n, r) {
  const A = n.walled ? airGeo(G, B) : null;
  return A && [r[0], A.y - A.L * 0.046, r[2], A.L * 0.092];
}
/** 下機的那一側（飛機座標的正負號）：避開冒煙的起落架；空橋在航廈那一側（北） @param {any} B @param {{ y: number, d: number }} A @param {any} G */
function airSide(B, A, G) {
  let up = B.T.yard === 'ramp';
  if (B.gear) {
    const r = G.r(B.gear.c);
    up = r[1] > A.y;
  }
  return (up ? -1 : 1) * A.d;
}

// ===== 地面 =====
/** 鋪面以外的草坪，邊緣補到道路旁 @param {any} g @param {any} G @param {any} B */
function airTurf(g, G, B) {
  const rnd = ydRnd(fnSite(B) % 9973);
  g.fillStyle = YD_WILD.grass;
  g.fillRect(G.bx - 9, G.by - 9, G.bw + 18, G.bh + 18);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = i % 2 ? 'rgba(120,140,74,.3)' : 'rgba(12,18,8,.3)';
    g.fillRect(G.bx - 9 + (G.bw + 18) * rnd(), i % 4 < 2 ? G.by - 9 + 8 * rnd() : G.by + G.bh + 8 * rnd(), 1.4, 2.4);
  }
  ydWild(g, G, B, tacPR(G.t) * 2.7);
}
/** 鋪面：機坪與跑道是混凝土版塊，迫降的飛機停在草地上 @param {CanvasRenderingContext2D} g @param {any} G @param {any} B */
function airGround(g, G, B) {
  const inc = S.inc.find((i) => i.tac === B),
    turf = B.T.yard === 'apron' && !!(inc && inc.ldg),
    y0 = Math.min(
      ...B.L.N.filter((/** @type {any} */ n) => n.ty === 'hall').map((/** @type {any} */ n) => G.r(n.c)[1]),
    );
  tacSprite(
    g,
    'airg',
    [G.bx, G.by, G.t, turf].join(),
    [G.bx - 9, G.by - 9, G.bx + G.bw + 9, G.by + G.bh + 9],
    (q) => airTurf(q, G, B),
    true,
  );
  for (const n of B.L.N) {
    const x = tacCel(B, 0, n.c),
      r = G.r(n.c),
      seed = n.c * 11 + 3;
    if (/^(grass|reed)$/.test(n.kind || '')) {
      tacYardCell(g, G, B, n, x, r);
      continue;
    }
    const soft = turf && r[1] > y0 + 1; // 最上面一條是跑道邊
    g.fillStyle = soft ? '#333d2a' : '#3e4143';
    g.fillRect(r[0], r[1], r[2] + 0.5, r[3] + 0.5);
    if (soft)
      for (let i = 0; i < (r[2] * r[3]) / 420; i++) {
        const u = r[0] + r[2] * hsh(seed + i, 41),
          v = r[1] + r[3] * hsh(seed + i, 42);
        g.fillStyle = i % 3 ? 'rgba(96,118,66,.5)' : 'rgba(28,34,22,.5)';
        g.fillRect(u, v, 1.2, 3.4);
      }
    tacCharFloor(g, r, n, x, seed);
    tacWaterFloor(g, r, x, seed + 2);
  }
  const sl = G.t * 0.5;
  g.save();
  g.beginPath();
  for (const n of B.L.N) if (!/^(grass|reed)$/.test(n.kind || '') && !(turf && G.r(n.c)[1] > y0 + 1)) ((r) => g.rect(r[0], r[1], r[2], r[3]))(G.r(n.c)); // prettier-ignore
  g.clip();
  // 混凝土版塊：每一塊新舊不同，接縫、油漬、輪胎痕
  for (let i = 0, y = G.by; y < G.by + G.bh; y += sl)
    for (let x = G.bx; x < G.bx + G.bw; x += sl, i++) {
      const q = hsh(i, 49);
      g.fillStyle = q > 0.5 ? `rgba(226,226,214,${(q - 0.5) * 0.1})` : `rgba(0,0,0,${(0.5 - q) * 0.2})`;
      g.fillRect(x, y, sl, sl);
    }
  g.strokeStyle = 'rgba(12,12,14,.2)';
  g.lineWidth = Math.max(1.5, G.t * 0.035);
  for (let i = 0; i < 5; i++) {
    const x = G.bx + G.bw * hsh(i, 50),
      y = G.by + G.bh * (0.1 + 0.8 * hsh(i, 51)),
      a = G.t * (1.2 + 1.6 * hsh(i, 52)),
      c = G.t * (hsh(i, 53) - 0.5);
    g.beginPath();
    for (const d of [0, G.t * 0.13]) (g.moveTo(x, y + d), g.quadraticCurveTo(x + a * 0.6, y + d, x + a, y + d + c));
    g.stroke();
  }
  g.strokeStyle = 'rgba(0,0,0,.24)';
  g.lineWidth = 1;
  g.beginPath();
  for (let x = G.bx + sl; x < G.bx + G.bw; x += sl) (g.moveTo(x, G.by), g.lineTo(x, G.by + G.bh));
  for (let y = G.by + sl; y < G.by + G.bh; y += sl) (g.moveTo(G.bx, y), g.lineTo(G.bx + G.bw, y));
  g.stroke();
  for (let i = 0; i < 9; i++) {
    g.fillStyle = 'rgba(0,0,0,.1)';
    g.beginPath();
    g.ellipse(
      G.bx + G.bw * hsh(i, 44),
      G.by + G.bh * hsh(i, 45),
      G.t * (0.1 + 0.16 * hsh(i, 46)),
      G.t * 0.07,
      0,
      0,
      TAU,
    );
    g.fill();
  }
  g.restore();
  airMarks(g, G, B, turf);
  // 外洩的油：連成一片、邊緣反光
  const ps = B.cells.filter((/** @type {any} */ x) => x.pool && x.ty === 'hall');
  g.save();
  g.beginPath();
  g.rect(G.bx, G.by, G.bw, G.bh);
  g.clip();
  for (const [c, k] of /** @type {Array<[string, number]>} */ ([
    ['rgba(128,104,176,.28)', 1.07],
    ['rgba(70,120,150,.22)', 1.03],
    ['rgba(16,16,24,.55)', 0.97],
  ])) {
    // prettier-ignore
    g.fillStyle = c;
    g.beginPath();
    for (const x of ps) {
      const r = G.r(x.c),
        m = Math.min(r[3], G.t * 0.95),
        z = Math.max(2, Math.ceil(r[2] / (m * 0.55)));
      for (let i = 0; i < z; i++) {
        const q = x.c * 7 + i,
          a = m * (0.34 + 0.16 * hsh(q, 47)) * k,
          px = r[0] + (r[2] * (i + 0.5)) / z,
          py = r[1] + r[3] / 2 + (hsh(q, 48) - 0.5) * Math.max(0, r[3] - m);
        g.moveTo(px + a * 1.25, py);
        g.ellipse(px, py, a * 1.25, a, 0, 0, TAU);
      }
    }
    g.fill();
  }
  g.restore();
}
/** 標線：跑道中心線、滑行道中心線或停機位置線；迫降的是草地上的犁痕 @param {CanvasRenderingContext2D} g @param {any} G @param {any} B @param {boolean} turf */
function airMarks(g, G, B, turf) {
  const A = airGeo(G, B);
  if (!A) return;
  const x0 = G.bx,
    x1 = G.bx + G.bw;
  if (turf) {
    // 機腹與發動機犁出來的土溝，從機尾那一側一路拖過來
    const e = A.d > 0 ? x0 : x1;
    for (const [s, w] of [
      [0, 0.07],
      [-0.155, 0.035],
      [0.155, 0.035],
    ]) {
      // prettier-ignore
      g.strokeStyle = 'rgba(58,42,28,.8)';
      g.lineWidth = A.L * w;
      g.beginPath();
      g.moveTo(e, A.y + A.L * s * 1.2 - A.L * 0.05);
      g.quadraticCurveTo(A.x - A.d * A.L * 0.45, A.y + A.L * s, A.x, A.y + A.L * s);
      g.stroke();
      g.strokeStyle = 'rgba(112,86,58,.55)';
      g.lineWidth = A.L * w * 0.35;
      g.stroke();
    }
    return;
  }
  const rw = B.T.sc === 'cabin' || B.T.sc === 'hijack';
  if (rw) {
    g.fillStyle = 'rgba(236,236,228,.75)';
    const w = A.L * 0.28;
    for (let x = x0; x < x1; x += w * 1.7) g.fillRect(x, A.y - A.L * 0.01, Math.min(w, x1 - x), A.L * 0.02);
    // 輪胎留下的胎痕
    g.strokeStyle = 'rgba(12,12,12,.28)';
    g.lineWidth = A.L * 0.014;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(x0, A.y + s * A.L * 0.085);
      g.lineTo(x1, A.y + s * A.L * 0.085);
      g.stroke();
    }
    return;
  }
  const gate = !!B.T.njet;
  g.fillStyle = '#0f1112';
  g.fillRect(x0, A.y - A.L * 0.008, x1 - x0, A.L * 0.016);
  g.fillStyle = '#d8b02e';
  g.fillRect(x0, A.y - A.L * 0.0042, x1 - x0, A.L * 0.0084);
  if (!gate) return;
  // 停機位：停止線與機翼外側的紅色安全線
  g.fillRect(A.x + A.d * A.L * 0.36 - 1.5, A.y - A.L * 0.09, 3, A.L * 0.18);
  g.strokeStyle = 'rgba(200,51,44,.75)';
  g.lineWidth = 2;
  g.setLineDash([9, 6]);
  g.beginPath();
  for (const y of [G.by + 7, G.by + G.bh - 7]) {
    g.moveTo(A.x - A.L * 0.52, y);
    g.lineTo(A.x + A.L * 0.52, y);
  }
  g.stroke();
  g.setLineDash([]);
}

// ===== 飛機 =====
const AIR_WING = [[0.125, 0.05], [-0.13, 0.435], [-0.152, 0.452], [-0.2, 0.452], [-0.118, 0.16], [-0.108, 0.05]]; // prettier-ignore
const AIR_TAILP = [[-0.375, 0.02], [-0.455, 0.165], [-0.505, 0.165], [-0.478, 0.012]]; // prettier-ignore
/** 沿中心線對稱的一對翼面 @param {CanvasRenderingContext2D} g @param {number[][]} P @param {number} L @param {number} s */
function airPoly(g, P, L, s) {
  g.beginPath();
  P.forEach((p, i) => (i ? g.lineTo(p[0] * L, p[1] * s * L) : g.moveTo(p[0] * L, p[1] * s * L)));
  g.closePath();
}
/** 機身外形：機頭圓、機尾收尖 @param {CanvasRenderingContext2D} g @param {number} L @param {number} k 縮小倍率（剖面用） */
function airHull(g, L, k) {
  const w = 0.0565 * L * k,
    a = 0.5 * L - (1 - k) * L * 0.09,
    z = -0.5 * L + (1 - k) * L * 0.5;
  g.beginPath();
  g.moveTo(a, 0);
  g.bezierCurveTo(a, -w * 0.62, 0.45 * L, -w, 0.395 * L, -w);
  g.lineTo(-0.27 * L, -w);
  g.quadraticCurveTo(-0.4 * L, -w * 0.86, z, -w * 0.16);
  g.lineTo(z, w * 0.16);
  g.quadraticCurveTo(-0.4 * L, w * 0.86, -0.27 * L, w);
  g.lineTo(0.395 * L, w);
  g.bezierCurveTo(0.45 * L, w, a, w * 0.62, a, 0);
  g.closePath();
}
/**
 * 客機：機翼、襟翼、發動機、水平尾翼與剖開的機身
 * @param {CanvasRenderingContext2D} g @param {number} L
 * @param {{ col: string, seat: (x: number, k: number) => number, aisle?: number, dir?: number, lost?: number, sock?: number[] }} o seat 回傳這個座位的狀態（0 空、1 有人、2 座椅歪倒）、aisle 走道上排隊的人數、dir 排隊往前（1）或往後（-1）、lost 掉了發動機的那一側
 */
function airLiner(g, L, o) {
  const bar = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {string} */ c) => ((g.fillStyle = c), g.fillRect(x * L, y * L, w * L, h * L)); // prettier-ignore
  // 影子
  g.save();
  const m = g.getTransform && g.getTransform(),
    a0 = m ? Math.atan2(m.b, m.a) : 0;
  g.translate(L * 0.022 * Math.cos(0.8 - a0), L * 0.022 * Math.sin(0.8 - a0));
  g.fillStyle = 'rgba(0,0,0,.34)';
  for (const s of [-1, 1]) (airPoly(g, AIR_WING, L, s), g.fill(), airPoly(g, AIR_TAILP, L, s), g.fill());
  airHull(g, L, 1);
  g.fill();
  g.restore();
  for (const s of [-1, 1]) {
    // 發動機：進氣口、整流罩、尾椎
    if (o.lost !== s) {
      const y = s * 0.158 * L;
      g.fillStyle = '#4b535b';
      g.beginPath();
      g.moveTo(0.06 * L, y - 0.016 * L);
      g.lineTo(0.0 * L, y);
      g.lineTo(0.06 * L, y + 0.016 * L);
      g.fill();
      g.fillStyle = '#c3cad1';
      scRR(g, 0.045 * L, y - 0.028 * L, 0.105 * L, 0.056 * L, 0.02 * L);
      g.fill();
      bar(0.132, s * 0.158 - 0.025, 0.014, 0.05, '#8e979f');
      bar(0.144, s * 0.158 - 0.021, 0.006, 0.042, '#1d2226');
      bar(0.062, s * 0.158 - 0.028, 0.05, 0.01, o.col);
    }
    airPoly(g, AIR_WING, L, s);
    g.fillStyle = '#b9c1c9';
    g.fill();
    g.strokeStyle = 'rgba(52,60,68,.7)';
    g.lineWidth = Math.max(0.7, L * 0.002);
    g.stroke();
    // 前緣縫翼、襟翼、擾流板
    g.strokeStyle = 'rgba(70,80,90,.6)';
    g.lineWidth = Math.max(0.6, L * 0.0018);
    g.beginPath();
    g.moveTo(0.104 * L, s * 0.06 * L);
    g.lineTo(-0.142 * L, s * 0.432 * L);
    g.moveTo(-0.072 * L, s * 0.06 * L);
    g.lineTo(-0.084 * L, s * 0.17 * L);
    g.lineTo(-0.182 * L, s * 0.44 * L);
    for (const f of [0.17, 0.27, 0.36]) {
      g.moveTo((-0.084 - (f - 0.17) * 0.363) * L, s * f * L);
      g.lineTo((-0.118 - (f - 0.16) * 0.281) * L, s * f * L);
    }
    g.stroke();
    // 翼尖小翼與航行燈
    g.fillStyle = o.col;
    airPoly(g, [[-0.136, 0.442], [-0.152, 0.456], [-0.204, 0.456], [-0.196, 0.442]], L, s); // prettier-ignore
    g.fill();
    bar(-0.15, s * 0.45 - 0.004, 0.01, 0.008, s > 0 ? '#3fdc7a' : '#ff5148');
    airPoly(g, AIR_TAILP, L, s);
    g.fillStyle = '#b9c1c9';
    g.fill();
    g.stroke();
  }
  airHull(g, L, 1);
  g.fillStyle = '#eef1f4';
  g.fill();
  g.strokeStyle = 'rgba(60,70,80,.8)';
  g.lineWidth = Math.max(0.8, L * 0.0025);
  g.stroke();
  // 駕駛艙風擋
  g.fillStyle = '#22303c';
  g.beginPath();
  g.moveTo(0.452 * L, -0.037 * L);
  g.quadraticCurveTo(0.478 * L, 0, 0.452 * L, 0.037 * L);
  g.lineTo(0.441 * L, 0.034 * L);
  g.quadraticCurveTo(0.462 * L, 0, 0.441 * L, -0.034 * L);
  g.fill();
  airCabin(g, L, o);
  // 垂直尾翼：從正上方看是一條窄線
  g.fillStyle = 'rgba(0,0,0,.25)';
  scRR(g, -0.505 * L, -0.008 * L, 0.16 * L, 0.022 * L, 0.008 * L);
  g.fill();
  g.fillStyle = o.col;
  scRR(g, -0.505 * L, -0.0095 * L, 0.165 * L, 0.019 * L, 0.009 * L);
  g.fill();
}
/** 剖開的客艙：座位、走道、廚房與廁所，坐著的與排隊的旅客 @param {CanvasRenderingContext2D} g @param {number} L @param {any} o 見 airLiner */
function airCabin(g, L, o) {
  const [fx, ax, dx] = AIR_ROW,
    c = AIR_CUT,
    r = 0.0064 * L;
  g.fillStyle = '#4d5661';
  scRR(g, -0.385 * L, -c * L, 0.815 * L, c * 2 * L, 0.02 * L);
  g.fill();
  g.fillStyle = '#6a7480';
  g.fillRect(-0.37 * L, -0.0062 * L, 0.785 * L, 0.0124 * L); // 走道
  // 前後廚房、廁所，中間留出艙門通道
  for (const [x, w] of [
    [0.413, 0.014],
    [0.352, 0.026],
    [-0.333, 0.01],
    [-0.382, 0.022],
  ])
    // prettier-ignore
    for (const s of [-1, 1]) {
      g.fillStyle = '#c4ccd4';
      g.fillRect(x * L, (s > 0 ? 0.01 : -c + 0.002) * L, w * L, (c - 0.012) * L);
      g.fillStyle = 'rgba(60,70,82,.55)';
      g.fillRect((x + w * 0.3) * L, (s > 0 ? 0.018 : -c + 0.01) * L, w * 0.4 * L, (c - 0.028) * L);
    }
  let k = 0;
  const men = [];
  for (let x = fx; x > ax; x -= dx)
    for (const s of [-1, 1])
      for (const y of AIR_COL) {
        const st = o.seat(x, k++),
          px = x * L,
          py = s * y * L;
        g.save();
        g.translate(px, py);
        if (st === 2) g.rotate((hsh(k, 51) - 0.5) * 1.3);
        g.fillStyle = k % 29 === 7 ? '#3d5a80' : '#33507a';
        g.fillRect(-0.0062 * L, -0.0053 * L, 0.0125 * L, 0.0106 * L);
        g.fillStyle = '#1f3557'; // 椅背與頭枕
        g.fillRect(-0.0082 * L, -0.0053 * L, 0.0036 * L, 0.0106 * L);
        g.restore();
        if (st === 1) men.push([k, px, py]);
      }
  for (const [i, px, py] of men) airMan(g, i, px, py, 0, r, hsh(i, 52) < 0.25 ? 'phone' : 'sit');
  for (let i = 0; i < (o.aisle || 0); i++) {
    // 排隊往最近的艙門走：前半往前、後半往後
    const fr = i % 2 === 0 || o.dir === 1,
      q = o.dir === 1 ? i : i >> 1,
      st = 0.0165,
      u = (S.t * 0.35) % 1,
      x = (fr ? 0.385 : -0.33) + (fr ? -1 : 1) * st * (q + 1 - u);
    airMan(g, 90 + i, x * L, 0, fr ? 0 : Math.PI, r, airStep(S.t * 0.7 + i * 0.3));
  }
}
/** 雙螺旋槳小飛機：高單翼、固定尾翼，客艙兩側各一個座位 @param {CanvasRenderingContext2D} g @param {number} L @param {{ col: string, lost?: number }} o */
function airProp(g, L, o) {
  const hull = () => {
    g.beginPath();
    g.moveTo(0.5 * L, 0);
    g.quadraticCurveTo(0.49 * L, -0.03 * L, 0.34 * L, -0.055 * L);
    g.lineTo(-0.2 * L, -0.055 * L);
    g.lineTo(-0.5 * L, -0.014 * L);
    g.lineTo(-0.5 * L, 0.014 * L);
    g.lineTo(-0.2 * L, 0.055 * L);
    g.lineTo(0.34 * L, 0.055 * L);
    g.quadraticCurveTo(0.49 * L, 0.03 * L, 0.5 * L, 0);
    g.closePath();
  };
  const wing = [[0.13, 0], [0.13, 0.3], [0.1, 0.5], [0.0, 0.5], [-0.03, 0.3], [-0.03, 0]], // prettier-ignore
    tp = [[-0.4, 0], [-0.43, 0.2], [-0.5, 0.2], [-0.5, 0]]; // prettier-ignore
  const edge = () => ((g.strokeStyle = 'rgba(52,60,68,.75)'), (g.lineWidth = Math.max(0.8, L * 0.004)), g.stroke());
  g.save();
  g.translate(L * 0.025, L * 0.025);
  g.fillStyle = 'rgba(0,0,0,.34)';
  hull();
  g.fill();
  for (const s of [-1, 1]) (airPoly(g, wing, L, s), g.fill(), airPoly(g, tp, L, s), g.fill());
  g.restore();
  for (const s of [-1, 1]) {
    airPoly(g, tp, L, s);
    g.fillStyle = '#c4ccd3';
    g.fill();
    edge();
  }
  hull();
  g.fillStyle = '#eef1f4';
  g.fill();
  edge();
  g.fillStyle = o.col;
  g.fillRect(-0.44 * L, -0.052 * L * 0.3, 0.1 * L, 0.031 * L);
  g.fillStyle = '#22303c';
  g.beginPath();
  g.moveTo(0.37 * L, -0.046 * L);
  g.quadraticCurveTo(0.425 * L, 0, 0.37 * L, 0.046 * L);
  g.lineTo(0.335 * L, 0.046 * L);
  g.quadraticCurveTo(0.37 * L, 0, 0.335 * L, -0.046 * L);
  g.fill();
  // 客艙剖面
  g.fillStyle = '#4d5661';
  scRR(g, -0.24 * L, -0.043 * L, 0.54 * L, 0.086 * L, 0.018 * L);
  g.fill();
  for (let i = 0; i < 9; i++)
    for (const s of [-1, 1]) {
      const x = 0.255 - i * 0.056;
      g.save();
      g.translate(x * L, s * 0.025 * L);
      g.rotate((hsh(i * 2 + s, 53) - 0.5) * 0.7);
      g.fillStyle = '#7a4b3a';
      g.fillRect(-0.013 * L, -0.014 * L, 0.028 * L, 0.028 * L);
      g.fillStyle = '#4f2f25';
      g.fillRect(-0.017 * L, -0.014 * L, 0.008 * L, 0.028 * L);
      g.restore();
    }
  // 高單翼在機身上方：靠機身的一段畫淡，看得到客艙
  for (const s of [-1, 1]) {
    g.fillStyle = '#c4ccd3';
    airPoly(g, wing.map((p) => [p[0], Math.max(p[1], 0.055)]), L, s); // prettier-ignore
    g.fill();
    edge();
    g.strokeStyle = 'rgba(70,80,90,.55)';
    g.beginPath();
    g.moveTo(0.0 * L, s * 0.06 * L);
    g.lineTo(0.0 * L, s * 0.3 * L);
    g.lineTo(0.025 * L, s * 0.49 * L);
    g.stroke();
    g.fillStyle = o.col;
    g.fillRect(0.0 * L, (s * 0.485 - 0.015) * L, 0.1 * L, 0.03 * L);
    if (o.lost === s) continue;
    g.fillStyle = '#dfe4e8';
    scRR(g, 0.0 * L, (s * 0.17 - 0.032) * L, 0.22 * L, 0.064 * L, 0.025 * L);
    g.fill();
    edge();
    g.fillStyle = '#22272c';
    g.beginPath();
    g.arc(0.222 * L, s * 0.17 * L, 0.014 * L, 0, TAU);
    g.fill();
    // 停住的槳葉；著地時打彎了
    g.strokeStyle = '#1b1f23';
    g.lineWidth = L * 0.011;
    g.beginPath();
    g.moveTo(0.205 * L, (s * 0.17 - 0.095) * L);
    g.quadraticCurveTo(0.24 * L, s * 0.17 * L, 0.2 * L, (s * 0.17 + 0.095) * L);
    g.stroke();
  }
  g.fillStyle = 'rgba(196,204,211,.35)';
  g.fillRect(-0.03 * L, -0.055 * L, 0.16 * L, 0.11 * L);
}
/** 鄰近機位的公務機：機翼在中段、兩具發動機在機尾、T 字尾翼 @param {CanvasRenderingContext2D} g @param {number} L @param {string} col */
function airBiz(g, L, col) {
  const B = /** @type {Array<[number, number]>} */ ([
    [0.5, 0], [0.47, 0.028], [0.38, 0.05], [0.06, 0.054], [-0.13, 0.4], [-0.2, 0.41], [-0.13, 0.054], [-0.3, 0.05], [-0.5, 0.012],
  ]); // prettier-ignore
  craftShadow(g, B, L, L * 0.035);
  g.fillStyle = '#aab3bb';
  for (const s of [-1, 1]) (scRR(g, -0.34 * L, (s * 0.085 - 0.032) * L, 0.17 * L, 0.064 * L, 0.025 * L), g.fill());
  craftHull(g, B, L, '#eef1f4', 'rgba(60,70,80,.75)');
  for (const s of [-1, 1]) {
    airPoly(g, [[-0.42, 0], [-0.46, 0.17], [-0.53, 0.17], [-0.52, 0]], L, s); // prettier-ignore
    g.fillStyle = '#c4ccd3';
    g.fill();
    g.fillStyle = 'rgba(40,54,68,.8)';
    for (let i = 0; i < 6; i++) g.fillRect((0.27 - i * 0.055) * L, (s * 0.045 - 0.006) * L, 0.028 * L, 0.012 * L);
  }
  g.fillStyle = col;
  g.fillRect(-0.53 * L, -0.012 * L, 0.24 * L, 0.024 * L);
  g.fillRect(-0.28 * L, -0.03 * L, 0.5 * L, 0.006 * L);
  g.fillStyle = '#22303c';
  scRR(g, 0.385 * L, -0.032 * L, 0.035 * L, 0.064 * L, 0.01 * L);
  g.fill();
}

// ===== 起落架、地勤車輛 =====
/** 四個輪子一組的主起落架，越燙越紅 @param {CanvasRenderingContext2D} g @param {any} B @param {any} n @param {number[]} p 中心 @param {number} u 輪組大小 @param {boolean} dark */
function airGearDraw(g, B, n, p, u, dark) {
  const on = B.gear && B.gear.c === n.c,
    t = on ? Math.max(0, Math.min(1, (B.gear.t - 0.3) / 0.6)) : 0,
    [cx, cy] = p;
  if (t > 0.05) {
    const w = g.createRadialGradient(cx, cy, u * 0.1, cx, cy, u * 1.5);
    w.addColorStop(0, 'rgba(255,110,50,' + (0.6 * t).toFixed(3) + ')');
    w.addColorStop(1, 'rgba(255,110,50,0)');
    g.fillStyle = w;
    g.fillRect(cx - u * 1.5, cy - u * 1.5, u * 3, u * 3);
  }
  g.fillStyle = '#7a8088';
  g.fillRect(cx - u * 0.55, cy - u * 0.06, u * 1.1, u * 0.12); // 輪架
  g.fillRect(cx - u * 0.07, cy - u * 0.5, u * 0.14, u);
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const wx = cx + i * u * 0.42,
        wy = cy + j * u * 0.3,
        flat = on && B.gear.burst > (i + 1) / 2 + (j + 1);
      g.fillStyle = dark ? '#141210' : '#17191c';
      scRR(g, wx - u * 0.27, wy - u * 0.14, u * 0.54, u * 0.28, u * 0.1);
      g.fill();
      if (flat) {
        // 爆胎：碎片散在旁邊
        g.fillStyle = '#4a4038';
        for (let q = 0; q < 4; q++) g.fillRect(wx + (hsh(q + i, 55) - 0.5) * u, wy + j * u * 0.5 * hsh(q + j, 56), u * 0.12, u * 0.06); // prettier-ignore
      }
      g.strokeStyle = 'rgba(150,155,160,.5)';
      g.lineWidth = Math.max(0.6, u * 0.025);
      g.beginPath();
      for (const y of [-0.05, 0.05]) (g.moveTo(wx - u * 0.24, wy + y * u), g.lineTo(wx + u * 0.24, wy + y * u));
      g.stroke();
      // 輪子內側的煞車盤
      g.fillStyle = flat
        ? '#4a4038'
        : 'rgb(' + Math.round(110 + 145 * t) + ',' + Math.round(116 - 40 * t) + ',' + Math.round(124 - 90 * t) + ')';
      g.fillRect(wx - u * 0.12, wy - j * u * 0.14 - u * 0.045, u * 0.24, u * 0.09);
    }
  if (t <= 0.05) return;
  for (let i = 0; i < 9; i++) {
    const ph = (S.t * 0.25 + i / 9) % 1;
    g.fillStyle = 'rgba(200,198,192,' + (0.34 * t * (1 - ph)).toFixed(3) + ')';
    g.beginPath();
    g.arc(cx + (hsh(i, 3) - 0.3) * u * 1.8 * ph, cy - u * 1.3 * ph, u * (0.16 + 0.42 * ph), 0, TAU);
    g.fill();
  }
}
/** 加油車：車頭朝 +x，L 是車長 @param {CanvasRenderingContext2D} g @param {number} L @param {boolean} dark */
function airBowser(g, L, dark) {
  const W = L * 0.27;
  g.fillStyle = 'rgba(0,0,0,.3)';
  scRR(g, -L / 2 + 2, -W / 2 + 2, L, W, W * 0.2);
  g.fill();
  g.fillStyle = dark ? '#141210' : '#e7eaee';
  scRR(g, L * 0.3, -W / 2, L * 0.2, W, W * 0.2);
  g.fill();
  g.fillStyle = 'rgba(30,42,55,.85)';
  g.fillRect(L * 0.415, -W * 0.42, L * 0.045, W * 0.84);
  g.fillStyle = dark ? '#1a1816' : '#d5dae0';
  scRR(g, -L / 2, -W / 2, L * 0.77, W, W * 0.42);
  g.fill();
  if (dark) return;
  g.strokeStyle = 'rgba(70,80,92,.6)';
  g.lineWidth = Math.max(0.7, L * 0.008);
  g.beginPath();
  for (const x of [-0.3, -0.1, 0.1]) (g.moveTo(x * L, -W * 0.46), g.lineTo(x * L, W * 0.46));
  g.stroke();
  g.fillStyle = '#c8332c';
  g.fillRect(-L * 0.46, -W * 0.06, L * 0.7, W * 0.12);
  g.fillStyle = '#59636e';
  for (const x of [-0.2, 0, 0.17]) (g.beginPath(), g.arc(x * L, 0, W * 0.14, 0, TAU), g.fill());
  g.fillStyle = (S.t * 2) % 1 < 0.5 ? '#ffb02e' : '#8a5f1c';
  g.fillRect(L * 0.345, -W * 0.14, L * 0.03, W * 0.28);
}
/** 拖車頭與行李板車 @param {CanvasRenderingContext2D} g @param {number} L 整串長度 @param {number} n 幾台板車 @param {boolean} dark */
function airTug(g, L, n, dark) {
  const s = L / (n + 1),
    w = s * 0.52;
  for (let i = 0; i <= n; i++) {
    const x = L / 2 - s * (i + 0.5);
    g.fillStyle = '#3a3f45';
    if (i) g.fillRect(x + s * 0.3, -1, s * 0.4, 2);
    g.fillStyle = dark ? '#141210' : i ? '#5d666f' : '#d9a92c';
    scRR(g, x - s * 0.38, -w / 2, s * 0.76, w, w * 0.16);
    g.fill();
    if (dark) continue;
    if (!i) {
      g.fillStyle = '#23282d';
      g.fillRect(x - s * 0.2, -w * 0.32, s * 0.24, w * 0.64);
      continue;
    }
    for (let q = 0; q < 6; q++) {
      g.fillStyle = ['#a5473f', '#3f6da5', '#2b2f36', '#5c8a4a', '#b08a3a', '#6b5a8a'][(q + i * 2) % 6];
      g.fillRect(x + (-0.32 + (q % 3) * 0.22) * s, (q < 3 ? -0.4 : 0.04) * w, s * 0.18, w * 0.34);
    }
  }
}

// ===== 整個場面 =====
/** 鋪面、飛機、起落架、滑梯或接駁梯；在火光、受困者與標籤之前畫 @param {CanvasRenderingContext2D} g @param {any} G @param {any} B */
function airSceneDraw(g, G, B) {
  airGround(g, G, B);
  const A = airGeo(G, B);
  if (!A) return;
  const inc = S.inc.find((i) => i.tac === B),
    { L, d } = A,
    vs = G.vs || 8,
    crash = B.T.yard === 'apron',
    id = (inc && inc.id) || 0,
    col = AIR_LIV[id % AIR_LIV.length],
    P = airPaxOf(B),
    burnt = (/** @type {any} */ n) => {
      const x = tacCel(B, 0, n.c);
      return x.fu < 0.05 || (x.char || 0) >= 0.5;
    };
  if (B.T.njet) airBridge(g, G, B, A, P);
  g.save();
  g.translate(A.x, A.y);
  if (d < 0) g.rotate(Math.PI);
  if (!A.big) airProp(g, L, { col, lost: id % 2 ? 1 : -1 });
  else if (crash) airCrash(g, L, id, col);
  else {
    const f = P ? (P.n / P.n0) * Math.min(1, P.n0 / 170) : B.T.sc === 'aprhit' ? 0.8 : 0,
      go = P && P.way && P.way !== 'stay' && P.n > 0;
    airLiner(g, L, {
      col,
      seat: (_x, k) => (hsh(k, 57) < f ? 1 : 0),
      aisle: go ? Math.min(P.way === 'slide' ? 24 : 16, P.n) : 0,
      dir: P && P.way === 'slide' ? 0 : 1,
    });
  }
  // 燒過的地方：燻黑
  for (const n of B.L.N) {
    if (!/^(wing|nose|fuse|tail)$/.test(n.kind || '') || !burnt(n)) continue;
    const r = G.r(n.c),
      a = ((r[0] - A.x) * d) / L,
      b = ((r[0] + r[2] - A.x) * d) / L,
      wy = (r[1] + r[3] / 2 - A.y) * d;
    g.save();
    g.beginPath();
    g.rect(Math.min(a, b) * L, -L, Math.abs(b - a) * L, L * 2);
    g.clip();
    g.fillStyle = 'rgba(16,13,11,.8)';
    if (n.kind === 'wing') airPoly(g, AIR_WING, L, Math.sign(wy));
    else airHull(g, L, 1);
    g.fill();
    g.restore();
  }
  g.restore();
  for (const n of B.L.N) {
    const r = G.r(n.c);
    if (n.kind === 'gear') {
      // 主起落架在機翼根部後緣，靠機身那一側
      const dn = r[1] > A.y ? 1 : -1;
      airGearDraw(g, B, n, [r[0] + r[2] / 2, A.y + dn * L * 0.115], L * 0.068, burnt(n));
    } else if (n.kind === 'bowser') {
      const bl = Math.min(r[2] * 1.05, 9.5 * vs),
        by = r[1] + r[3] * 0.66,
        bx = r[0] + r[2] / 2;
      if (!burnt(n)) {
        // 加油管接到機翼下方
        g.strokeStyle = '#14171a';
        g.lineWidth = Math.max(1.5, L * 0.005);
        g.beginPath();
        g.moveTo(bx + d * bl * 0.1, by - bl * 0.12);
        g.quadraticCurveTo(
          bx + d * bl * 0.3,
          r[1] + r[3] * 0.1,
          A.x - d * L * 0.07,
          A.y + Math.sign(by - A.y) * L * 0.2,
        );
        g.stroke();
      }
      g.save();
      g.translate(bx, by);
      if (d < 0) g.rotate(Math.PI);
      airBowser(g, bl, burnt(n));
      g.restore();
    } else if (n.kind === 'gsep') airCrashCart(g, B, n, r, vs);
    else if (n.kind === 'njet') airNjet(g, B, r, vs, id, burnt(n));
    else if (n.kind === 'gse') {
      g.save();
      g.translate(r[0] + r[2] / 2, r[1] + r[3] / 2);
      airTug(g, Math.min(r[2] * 0.86, 13 * vs), 3, burnt(n));
      g.restore();
    }
  }
  if (P) airExits(g, G, B, A, P);
}
/** 迫降的客機：機身在機翼後方斷裂、一具發動機脫落、座椅歪倒、逃生滑梯已經放下 @param {CanvasRenderingContext2D} g @param {number} L @param {number} id @param {string} col */
function airCrash(g, L, id, col) {
  const lost = id % 2 ? 1 : -1,
    cut = -0.235,
    o = { col, lost, seat: (/** @type {number} */ x, /** @type {number} */ k) => (hsh(k, 58) < (Math.abs(x - cut) < 0.12 ? 0.6 : 0.14) ? 2 : 0) }; // prettier-ignore
  for (const s of [-1, 1]) for (const x of AIR_DOOR) airSlide(g, L, x, s, 1);
  const zig = (/** @type {number} */ far) => {
    g.beginPath();
    g.moveTo(far * L, -L);
    g.lineTo(cut * L, -L);
    for (let i = 0; i <= 8; i++) g.lineTo((cut + (i % 2 ? 0.012 : -0.008)) * L, (-0.06 + i * 0.015) * L);
    g.lineTo(cut * L, L);
    g.lineTo(far * L, L);
    g.closePath();
    g.clip();
  };
  g.save();
  g.translate(-0.022 * L, 0.012 * L * lost);
  g.translate(cut * L, 0);
  g.rotate(0.075 * lost);
  g.translate(-cut * L, 0);
  g.save();
  zig(-1);
  airLiner(g, L, o);
  g.restore();
  g.restore();
  g.save();
  zig(1);
  airLiner(g, L, o);
  g.restore();
  // 斷口掉出來的碎片與行李
  for (let i = 0; i < 22; i++) {
    const s = hsh(i, 59) < 0.5 ? -1 : 1;
    g.fillStyle = ['#c3cad1', '#8e979f', '#a5473f', '#33507a', '#2b2f36'][i % 5];
    g.save();
    g.translate((cut - 0.06 + 0.14 * hsh(i, 60)) * L, s * (0.065 + 0.11 * hsh(i, 61) * hsh(i, 62)) * L);
    g.rotate(hsh(i, 63) * 3);
    g.fillRect(-0.006 * L, -0.003 * L, 0.012 * L * (0.5 + hsh(i, 64)), 0.006 * L);
    g.restore();
  }
  // 脫落的發動機
  g.save();
  g.translate(0.3 * L, lost * 0.25 * L);
  g.rotate(0.7 * lost);
  g.fillStyle = 'rgba(0,0,0,.35)';
  scRR(g, -0.05 * L, -0.022 * L, 0.11 * L, 0.06 * L, 0.02 * L);
  g.fill();
  g.fillStyle = '#9aa3ab';
  scRR(g, -0.055 * L, -0.028 * L, 0.105 * L, 0.056 * L, 0.02 * L);
  g.fill();
  g.fillStyle = '#1d2226';
  g.fillRect(0.042 * L, -0.021 * L, 0.007 * L, 0.042 * L);
  g.fillStyle = 'rgba(30,24,20,.55)';
  g.fillRect(-0.04 * L, -0.02 * L, 0.05 * L, 0.03 * L);
  g.restore();
}
/** 撞在一起的行李拖車與輸送帶車，熄火後放上輪擋 @param {CanvasRenderingContext2D} g @param {any} B @param {any} _n @param {number[]} r @param {number} vs */
function airCrashCart(g, B, _n, r, vs) {
  const L = Math.min(r[2] * 0.9, 9 * vs),
    cy = r[1] + r[3] * 0.62,
    cx = r[0] + r[2] / 2,
    st = B.pact ? B.pact.chock.st : 2;
  g.save();
  g.translate(cx - L * 0.2, cy + L * 0.1);
  airTug(g, L * 0.95, 2, false);
  g.restore();
  // 輸送帶車：斜停在拖車前面
  g.save();
  g.translate(cx + L * 0.28, cy - L * 0.22);
  g.rotate(-1.05);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(-L * 0.38, -L * 0.07, L * 0.8, L * 0.18);
  g.fillStyle = '#d7dbe0';
  scRR(g, -L * 0.4, -L * 0.09, L * 0.8, L * 0.18, L * 0.03);
  g.fill();
  g.fillStyle = '#23282d';
  g.fillRect(-L * 0.38, -L * 0.045, L * 0.76, L * 0.09);
  g.strokeStyle = 'rgba(220,220,220,.35)';
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 1; i < 9; i++)
    (g.moveTo((-0.38 + i * 0.084) * L, -L * 0.045), g.lineTo((-0.38 + i * 0.084) * L, L * 0.045));
  g.stroke();
  g.restore();
  if (st === 2) {
    g.fillStyle = '#f2c230';
    for (const x of [0.2, 0.06]) g.fillRect(cx + (x - 0.2) * L, cy + L * 0.19, L * 0.035, L * 0.035);
  } else {
    // 還在發動：排氣
    for (let i = 0; i < 4; i++) {
      const p = (S.t * 0.6 + i / 4) % 1;
      g.fillStyle = 'rgba(150,150,150,' + (0.35 * (1 - p)).toFixed(3) + ')';
      g.beginPath();
      g.arc(cx + L * (0.1 - p * 0.12), cy + L * (0.02 - p * 0.14), L * (0.02 + p * 0.05), 0, TAU);
      g.fill();
    }
  }
}
/** 鄰機：拖離時由拖車頭拉著往外走 @param {CanvasRenderingContext2D} g @param {any} B @param {number[]} r @param {number} vs @param {number} id @param {boolean} dark */
function airNjet(g, B, r, vs, id, dark) {
  const [X, Y, W, H] = r,
    G = B.spill,
    cx = X + W / 2;
  g.fillStyle = '#d8b02e';
  g.fillRect(cx - 1, Y + 4, 2, H - 8);
  g.fillRect(cx - W * 0.1, Y + H * 0.12, W * 0.2, 2);
  if (G && G.tow === 2) return;
  const L = Math.min(H * 0.9, W * 1.12, 19 * vs),
    k = G && G.tow === 1 ? Math.min(1, G.tt / TAC_SPILL_T.tow) : 0;
  g.save();
  g.beginPath();
  g.rect(X - W * 0.1, Y - H * 0.25, W * 1.2, H * 1.25);
  g.clip();
  g.translate(cx, Y + H / 2 - k * H * 1.25);
  g.rotate(-Math.PI / 2);
  if (k) {
    g.fillStyle = '#c9ced3';
    g.fillRect(L * 0.42, -1, L * 0.16, 2);
    g.save();
    g.translate(L * 0.66, 0);
    airTug(g, L * 0.2, 0, false);
    g.restore();
  }
  airBiz(g, L, AIR_LIV[(id + 2) % AIR_LIV.length]);
  if (dark) {
    g.fillStyle = 'rgba(16,13,11,.75)';
    g.fillRect(-L / 2, -L * 0.07, L, L * 0.14);
  }
  g.restore();
}
/** 空橋：從前艙門接回航廈，旅客走在裡面 @param {CanvasRenderingContext2D} g @param {any} G @param {any} B @param {any} A @param {any} P */
function airBridge(g, G, B, A, P) {
  const s = airSide(B, A, G) * A.d, // 畫面上的方向
    x = A.x + A.d * A.L * AIR_DOOR[0],
    y = A.y + s * A.L * 0.055,
    e = s < 0 ? G.by : G.by + G.bh,
    w = A.L * 0.07,
    x2 = x + A.d * A.L * 0.05;
  const pts = [[x, y], [x, y + s * w * 1.1], [x2, y + s * w * 2.2], [x2, e]]; // prettier-ignore
  for (const [c, k] of [
    ['rgba(0,0,0,.35)', 1.25],
    ['#aeb7bf', 1.08],
    ['#5a646e', 0.82],
  ]) {
    // prettier-ignore
    g.strokeStyle = String(c);
    g.lineWidth = w * Number(k);
    g.lineJoin = 'round';
    g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.stroke();
  }
  // 伸縮段的接縫與旋轉平台
  g.strokeStyle = 'rgba(220,226,232,.4)';
  g.lineWidth = 1;
  g.beginPath();
  for (let q = y + s * w * 2.6; (e - q) * s > 0; q += s * w * 0.9)
    (g.moveTo(x2 - w * 0.4, q), g.lineTo(x2 + w * 0.4, q));
  g.stroke();
  if (P && P.way === 'gate' && P.n > 0 && P.t + P.out > 0)
    airFile(g, pts, Math.min(9, P.n), A.L * 0.0115, 1.6, { id: 40, off: 0.5 });
}
/** 逃生滑梯：從艙門往外，越往地面越寬 @param {CanvasRenderingContext2D} g @param {number} L @param {number} x 艙門（飛機座標） @param {number} s 哪一側 @param {number} k 充氣程度 0～1 */
function airSlide(g, L, x, s, k) {
  const a = 0.052 * L,
    len = 0.15 * L * k,
    w = 0.021 * L;
  g.save();
  g.translate(x * L, 0);
  g.scale(1, s);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(-w + L * 0.006, a, w * 2, len + L * 0.006);
  g.fillStyle = '#e3b62c';
  scRR(g, -w, a - L * 0.004, w * 2, len + L * 0.004, w * 0.4);
  g.fill();
  g.fillStyle = '#b98d17';
  g.fillRect(-w * 0.68, a, w * 1.36, len * 0.94);
  g.strokeStyle = 'rgba(255,236,170,.5)';
  g.lineWidth = Math.max(0.6, L * 0.002);
  g.beginPath();
  for (let i = 1; i < 7; i++) (g.moveTo(-w * 0.68, a + (len * i) / 7), g.lineTo(w * 0.68, a + (len * i) / 7));
  g.moveTo(0, a);
  g.lineTo(0, a + len * 0.94);
  g.stroke();
  g.restore();
}
/** 接駁梯車：踏階與扶手，車頭在外側 @param {CanvasRenderingContext2D} g @param {number} L @param {number} x @param {number} s @param {number} len */
function airStairs(g, L, x, s, len) {
  const w = 0.019 * L,
    a = 0.054 * L;
  g.save();
  g.translate(x * L, 0);
  g.scale(1, s);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(-w * 1.2 + 2, a, w * 2.4, len + 3);
  g.fillStyle = '#e7eaee';
  g.fillRect(-w * 1.2, a, w * 2.4, len);
  g.fillStyle = '#767f89';
  g.fillRect(-w, a, w * 2, len);
  g.strokeStyle = 'rgba(235,240,245,.55)';
  g.lineWidth = Math.max(0.6, L * 0.0018);
  g.beginPath();
  for (let i = 1; i < 15; i++) (g.moveTo(-w, a + (len * i) / 15), g.lineTo(w, a + (len * i) / 15));
  g.stroke();
  g.fillStyle = '#e0a92c'; // 車頭停在梯子旁
  scRR(g, w * 1.35, a + len * 0.45, w * 1.5, len * 0.4, w * 0.3);
  g.fill();
  g.fillStyle = '#22303c';
  g.fillRect(w * 1.5, a + len * 0.72, w * 1.2, len * 0.07);
  g.restore();
}
/** 機坪接駁巴士：車頂、冷氣機與車門；車頭朝 +x @param {CanvasRenderingContext2D} g @param {number} L */
function airBus(g, L) {
  const W = L * 0.215;
  g.fillStyle = 'rgba(0,0,0,.32)';
  scRR(g, -L / 2 + 2.5, -W / 2 + 2.5, L, W, W * 0.16);
  g.fill();
  g.fillStyle = '#2b3a4a';
  scRR(g, -L / 2, -W / 2, L, W, W * 0.16);
  g.fill();
  g.fillStyle = '#eceff2';
  scRR(g, -L * 0.475, -W * 0.42, L * 0.93, W * 0.84, W * 0.12);
  g.fill();
  g.fillStyle = '#2f7fb8';
  g.fillRect(-L * 0.475, -W * 0.05, L * 0.93, W * 0.1);
  g.fillStyle = '#b4bdc6';
  for (const x of [-0.32, 0.12]) (scRR(g, x * L, -W * 0.27, L * 0.19, W * 0.54, W * 0.06), g.fill());
  g.strokeStyle = 'rgba(80,92,104,.6)';
  g.lineWidth = 0.8;
  g.beginPath();
  for (const x of [-0.29, -0.25, -0.21, 0.15, 0.19, 0.23]) (g.moveTo(x * L, -W * 0.22), g.lineTo(x * L, W * 0.22));
  g.stroke();
}
/** 旅客怎麼離開：滑梯滑下後走到集合點；接駁梯下來後上巴士 @param {CanvasRenderingContext2D} g @param {any} G @param {any} B @param {any} A @param {any} P */
function airExits(g, G, B, A, P) {
  if (!/^(slide|stairs)$/.test(P.way)) return;
  const L = A.L,
    s0 = airSide(B, A, G),
    r = tacPR(G.t) * 0.86,
    done = P.n <= 0,
    sl = P.way === 'slide',
    len = L * 0.15;
  g.save();
  g.translate(A.x, A.y);
  if (A.d < 0) g.rotate(Math.PI);
  // 集合點在機翼前方、發動機外側的空地
  const half = (G.bh / 2 / L) * 0.94,
    my = Math.min(0.37, half - 0.04);
  if (sl) {
    const k = done ? 1 : Math.min(1, (P.t + P.out) / 2.4),
      sides = B.gear ? [s0] : [s0, -s0];
    for (const s of sides)
      for (const x of AIR_DOOR) {
        airSlide(g, L, x, s, k);
        if (done || k < 1) continue;
        airFile(g, [[x * L, s * 0.055 * L], [x * L, s * 0.055 * L + s * len]], 3, r * 0.8, 11, { id: 60, pose: 'slide' }); // prettier-ignore
        const to = x > 0 ? [0.34, my * 0.75] : [-0.47, my];
        airFile(g, [[x * L, s * 0.21 * L], [to[0] * L, s * to[1] * L]], 4, r, 4.5, { id: 110, off: 0.7 }); // prettier-ignore
      }
    for (const s of sides) {
      const n = Math.round((Math.min(44, P.out) / sides.length) * 0.75),
        y = s * (my - 0.03) * L;
      airGroup(g, [0.17 * L, y - 0.07 * L, 0.29 * L, 0.14 * L], n, r, (s * -Math.PI) / 2, s > 0 ? 200 : 229);
      airGroup(
        g,
        [-0.5 * L, y - 0.05 * L, 0.15 * L, 0.1 * L],
        Math.round(n * 0.3),
        r,
        (s * -Math.PI) / 2,
        s > 0 ? 215 : 240,
      );
      if (n > 0) airUsher(g, 0.155 * L, y - s * 0.03 * L, 0, r);
    }
  } else {
    const on = done || P.out > 0 || P.t > 6,
      bx = 0.27 * L,
      by = s0 * my * L,
      bl = Math.min(0.31 * L, 14 * (G.vs || 8)),
      dr = by - s0 * bl * 0.115,
      x = AIR_DOOR[0];
    airStairs(g, L, x, s0, len);
    if (on) {
      g.save();
      g.translate(bx, by);
      airBus(g, bl);
      g.restore();
    }
    if (!done && P.out > 0) {
      airFile(g, [[x * L, s0 * 0.055 * L], [x * L, s0 * 0.06 * L + s0 * len]], 4, r * 0.85, 1.5, { id: 60 }); // prettier-ignore
      airFile(g, [[x * L, s0 * 0.06 * L + s0 * len], [bx + bl * 0.2, dr - s0 * r]], 5, r, 2.6, { id: 110, off: 0.5 }); // prettier-ignore
      airFile(g, [[(x - 0.02) * L, s0 * 0.07 * L + s0 * len], [bx - bl * 0.22, dr - s0 * r]], 5, r, 2.6, { id: 140, off: 0.5 }); // prettier-ignore
    }
    airUsher(g, (x + 0.035) * L, s0 * 0.25 * L, Math.PI, r);
  }
  g.restore();
}
/** 地勤引導員：反光背心、舉手指方向 @param {CanvasRenderingContext2D} g @param {number} x @param {number} y @param {number} a @param {number} r */
function airUsher(g, x, y, a, r) {
  civAt(g, x, y, a, r, { seed: 77, old: 0, teen: 0, fem: 0, coat: '#d6e03a', pant: '#26313f', cut: 'shirt', hs: 'short', arms: 'point', T: S.t }); // prettier-ignore
}
