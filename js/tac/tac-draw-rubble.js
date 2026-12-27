// 倒塌的俯視圖：瓦礫堆、斜壓的樓板、外露的鋼筋、塌出去的外牆，以及鐵皮屋頂塌下來的浪板與鋼樑
// 圖案由雜湊決定，不用 rng()；同一層只畫一次存成圖，瓦礫、支撐或坍塌有變才重畫
'use strict';

/** @type {{ k: string, c: any, B: any }} */
const TAC_RUB = { k: '', c: null, B: null };
/** 圖檔比畫面大幾倍，放大看時不糊；四周多留幾點給散到牆外的碎塊 */
const TAC_RUB_X = 2,
  TAC_RUB_M = 34;

/** 多邊形 @param {any} g @param {number[][]} p @param {string} f */
function tacRubPoly(g, p, f) {
  g.fillStyle = f;
  g.beginPath();
  p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
  g.closePath();
  g.fill();
}
/** 折線 @param {any} g @param {number[][]} p @param {string} c @param {number} w */
function tacRubLine(g, p, c, w) {
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
  g.stroke();
}
/** 這一室哪幾側是外牆 @param {any} G @param {number[]} r */
const tacRubOuter = (G, r) => ({
  w: r[0] - G.bx < 2,
  n: r[1] - G.by < 2,
  e: G.bx + G.bw - r[0] - r[2] < 2,
  s: G.by + G.bh - r[1] - r[3] < 2,
});

/** 一塊斷掉的樓板：影子、板面、斷面、裂縫，一端露出鋼筋 @param {any} g @param {number} s 種子 */
function tacRubSlab(g, x, y, w, h, a, s) {
  const H = (/** @type {number} */ i) => hsh(s, i),
    // 四角各缺一點，斷口不整齊
    p = [
      [-w / 2 + w * 0.12 * H(1), -h / 2],
      [w * 0.1, -h / 2 + h * 0.08 * H(2)],
      [w / 2, -h / 2 + h * 0.2 * H(3)],
      [w / 2 - w * 0.1 * H(4), h * 0.05],
      [w / 2 - w * 0.02, h / 2],
      [-w * 0.15, h / 2 - h * 0.12 * H(5)],
      [-w / 2, h / 2 - h * 0.1 * H(6)],
    ];
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.lineCap = 'round';
  // 鋼筋從斷口伸出來、彎掉
  for (let i = 0; i < 5; i++) {
    const yy = -h * 0.4 + (h * 0.8 * i) / 4,
      l = w * (0.1 + 0.14 * H(20 + i));
    g.strokeStyle = i % 2 ? '#8a4b2c' : '#6d3b24';
    g.lineWidth = 1.3;
    g.beginPath();
    g.moveTo(w * 0.4, yy);
    g.quadraticCurveTo(w / 2 + l * 0.7, yy, w / 2 + l, yy + (H(30 + i) - 0.5) * h * 0.35);
    g.stroke();
  }
  g.save();
  g.translate(3, 4);
  tacRubPoly(g, p, 'rgba(0,0,0,.42)');
  g.restore();
  tacRubPoly(g, p, ['#9b958a', '#8c867c', '#a7a196'][Math.floor(H(7) * 3)]);
  // 斜壓：低的那一側較暗
  g.save();
  g.beginPath();
  p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
  g.clip();
  const sh = g.createLinearGradient(-w / 2, 0, w / 2, 0);
  sh.addColorStop(0, 'rgba(20,16,12,.5)');
  sh.addColorStop(0.55, 'rgba(20,16,12,.06)');
  sh.addColorStop(1, 'rgba(255,250,235,.14)');
  g.fillStyle = sh;
  g.fillRect(-w, -h, w * 2, h * 2);
  // 裂縫與殘留的地磚格線
  if (H(8) < 0.5)
    for (let i = 1; i < 6; i++) tacRubLine(g, [[-w / 2 + (w * i) / 6, -h], [-w / 2 + (w * i) / 6, h]], 'rgba(60,54,46,.22)', 0.8); // prettier-ignore
  const cx = (H(9) - 0.5) * w * 0.5;
  tacRubLine(
    g,
    [
      [cx, -h / 2],
      [cx + w * 0.08, -h * 0.15],
      [cx - w * 0.05, h * 0.1],
      [cx + w * 0.06, h / 2],
    ],
    'rgba(35,30,25,.8)',
    1.4,
  );
  g.restore();
  tacRubLine(g, [p[0], p[1], p[2]], 'rgba(235,230,218,.55)', 1.2);
  g.restore();
}

/** 一室的瓦礫 @param {any} g @param {any} G @param {number[]} r @param {number} s 種子 @param {boolean} out 外牆要不要塌出去 @param {boolean} [bare] 只畫碎塊，樑與樓板另外畫 */
function tacRubRoom(g, G, r, s, out, bare) {
  const H = (/** @type {number} */ i) => hsh(s, i),
    o = tacRubOuter(G, r),
    ex = (/** @type {boolean} */ k) => (out && k ? 11 : -2),
    [x, y, w, h] = r,
    m = Math.min(w, h),
    x0 = x - ex(o.w),
    x1 = x + w + ex(o.e),
    y0 = y - ex(o.n),
    y1 = y + h + ex(o.s);
  // 瓦礫底：邊緣參差，兩端各留一小截牆
  const edge = [],
    N = 9,
    J = (/** @type {number} */ i) => (H(i) - 0.5) * 9,
    // 牆角附近不往外推，留下殘牆
    keep = (/** @type {number} */ i, /** @type {number} */ a, /** @type {number} */ b) => (i < 2 || i > N - 2 ? b : a);
  for (let i = 0; i <= N; i++) edge.push([x + (w * i) / N, keep(i, y0, y + 4) + J(i)]);
  for (let i = 1; i <= N; i++) edge.push([keep(i, x1, x + w - 4) + J(20 + i), y + (h * i) / N]);
  for (let i = 1; i <= N; i++) edge.push([x + w - (w * i) / N, keep(i, y1, y + h - 4) + J(40 + i)]);
  for (let i = 1; i < N; i++) edge.push([keep(i, x0, x + 4) + J(60 + i), y + h - (h * i) / N]);
  tacRubPoly(g, edge, '#4b443b');
  // 碎塊：混凝土、紅磚、灰，越外面越小
  const n = Math.round(Math.min(230, (w * h) / 95));
  for (let i = 0; i < n; i++) {
    const far = i % 6 === 0 && out,
      px = x0 + (x1 - x0) * H(100 + i) + (far && (o.w || o.e) ? (o.w ? -1 : 1) * 12 * H(700 + i) : 0),
      py = y0 + (y1 - y0) * H(400 + i) + (far && (o.n || o.s) ? (o.n ? -1 : 1) * 12 * H(900 + i) : 0),
      z = far ? 2 + 3 * H(1100 + i) : 3 + 8 * H(1100 + i) * H(1300 + i);
    g.save();
    g.translate(px, py);
    g.rotate(H(1500 + i) * TAU);
    g.fillStyle = 'rgba(0,0,0,.3)';
    g.fillRect(-z / 2 + 1, -z / 3 + 1.4, z, z * 0.7);
    g.fillStyle = ['#7d766b', '#938c80', '#665f55', '#8f5140', '#a19a8d', '#7a4436', '#585148'][i % 7];
    g.fillRect(-z / 2, -z / 3, z, z * 0.7);
    g.restore();
  }
  if (bare) return;
  // 斷樑
  for (let i = 0; i < 2; i++) {
    g.save();
    g.translate(x + w * (0.25 + 0.5 * H(80 + i)), y + h * (0.2 + 0.6 * H(82 + i)));
    g.rotate(H(84 + i) * Math.PI);
    const l = m * (0.5 + 0.3 * H(86 + i));
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.fillRect(-l / 2 + 2, -3, l, 9);
    g.fillStyle = '#857e72';
    g.fillRect(-l / 2, -5, l, 9);
    g.fillStyle = 'rgba(240,235,220,.25)';
    g.fillRect(-l / 2, -5, l, 2);
    g.restore();
  }
  // 斜壓的樓板：沿長邊排，互相疊著
  const k = Math.max(2, Math.min(5, Math.round((w * h) / (m * m) + 1)));
  for (let i = 0; i < k; i++) {
    const u = (i + 0.5) / k,
      long = w > h;
    tacRubSlab(
      g,
      x + w * (long ? u : 0.36 + 0.28 * H(90 + i)),
      y + h * (long ? 0.36 + 0.28 * H(90 + i) : u),
      m * (0.5 + 0.2 * H(94 + i)),
      m * (0.34 + 0.16 * H(98 + i)),
      (H(60 + i * 3) - 0.5) * 1.5 + (i % 2 ? Math.PI : 0),
      s * 7 + i,
    );
  }
}

/** 沒塌的房間：地面與牆角的裂縫 @param {any} g @param {number[]} r @param {number} s */
function tacRubCrack(g, r, s) {
  const [x, y, w, h] = r;
  for (let i = 0; i < 2; i++) {
    let px = x + (i ? w : 0),
      py = y + h * hsh(s, i);
    const p = [[px, py]];
    for (let j = 0; j < 5; j++) {
      px += (i ? -1 : 1) * w * (0.06 + 0.08 * hsh(s, 10 + i * 9 + j));
      py += (hsh(s, 40 + i * 9 + j) - 0.5) * h * 0.22;
      p.push([px, Math.max(y + 3, Math.min(y + h - 3, py))]);
    }
    tacRubLine(g, p, 'rgba(8,7,6,.75)', 1.8);
  }
}

/** 塌下來的鐵皮屋頂：扭曲的浪板與垂下來的鋼桁架，縫隙看得到底下的火 @param {any} g @param {any} G @param {number} s @param {number} kd 0 散落、1 中間下陷、2 一側還撐著 */
function tacRubSteel(g, G, s, kd) {
  const H = (/** @type {number} */ i) => hsh(s, i),
    { bx, by, bw, bh, t } = G,
    nx = Math.max(3, Math.round(bw / (t * 0.8))),
    ny = Math.max(3, Math.round(bh / (t * 0.8))),
    cw = bw / nx,
    ch = bh / ny;
  g.save();
  g.beginPath();
  g.rect(bx - 6, by - 6, bw + 12, bh + 12);
  g.clip();
  // 桁架：上下弦加斜撐，中間往下垂而彎掉
  const nt = Math.max(2, Math.round(bw / (t * 1.6)));
  for (let i = 0; i < nt; i++) {
    const x = bx + (bw * (i + 0.5)) / nt,
      bend = kd === 1 ? (nt / 2 - i - 0.5) * t * 0.5 : (H(i) - 0.5) * t * 1.1,
      at = (/** @type {number} */ u) => x + bend * Math.sin(u * Math.PI),
      a = [],
      b = [],
      z = [];
    for (let j = 0; j <= 14; j++) {
      const u = j / 14,
        y = by + bh * u;
      a.push([at(u) - 5, y]);
      b.push([at(u) + 5, y]);
      z.push([at(u) + (j % 2 ? 5 : -5), y]);
    }
    tacRubLine(g, z, '#4a3a30', 1.4);
    tacRubLine(g, a, '#6b5446', 2.4);
    tacRubLine(g, b, '#5a463a', 2.4);
  }
  for (let i = 0; i < nx * ny; i++) {
    const u = ((i % nx) + 0.5) / nx,
      // 一側還撐著：那一半的浪板大致完整，另一半掉光
      hold = kd === 2 && (H(3) < 0.5 ? u < 0.5 : u > 0.5),
      turn = kd === 1 ? 0.4 : kd === 2 ? (hold ? 0.12 : 1.5) : 0.9;
    // 沒有板子的位置露出底下
    if (H(100 + i) < (hold ? 0.06 : kd === 2 ? 0.42 : 0.26)) continue;
    const w = cw * (0.85 + 0.45 * H(200 + i)),
      h = ch * (0.75 + 0.4 * H(300 + i));
    g.save();
    g.translate(
      bx + cw * ((i % nx) + 0.5 + (H(400 + i) - 0.5) * 0.5),
      by + ch * (Math.floor(i / nx) + 0.5 + (H(500 + i) - 0.5) * 0.5),
    );
    g.rotate((H(600 + i) - 0.5) * turn);
    g.transform(1, (H(700 + i) - 0.5) * 0.3, (H(800 + i) - 0.5) * 0.4, 1, 0, 0);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fillRect(-w / 2 + 3, -h / 2 + 4, w, h);
    g.fillStyle = ['#4d6272', '#5b6b74', '#46545c', '#6a5648', '#57473d'][Math.floor(H(900 + i) * 5)];
    g.fillRect(-w / 2, -h / 2, w, h);
    // 浪板的條紋
    for (let q = 0; q * 6 < w; q++) {
      g.fillStyle = q % 2 ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.2)';
      g.fillRect(-w / 2 + q * 6, -h / 2, 2, h);
    }
    // 燒黑與鏽
    g.fillStyle = 'rgba(16,12,10,' + (0.2 + 0.4 * H(1000 + i)).toFixed(2) + ')';
    g.fillRect(-w / 2, -h / 2, w * (0.3 + 0.5 * H(1100 + i)), h);
    g.restore();
  }
  if (kd === 1) {
    // 中間沉下去，越低越暗
    const sh = g.createLinearGradient(bx, 0, bx + bw, 0);
    sh.addColorStop(0, 'rgba(255,250,235,.1)');
    sh.addColorStop(0.5, 'rgba(0,0,0,.6)');
    sh.addColorStop(1, 'rgba(255,250,235,.1)');
    g.fillStyle = sh;
    g.fillRect(bx, by, bw, bh);
  }
  g.restore();
}

/** 木支撐：井字疊木與兩根斜撐 @param {any} g @param {number[]} r */
function tacRubShore(g, r) {
  const z = Math.min(26, Math.min(r[2], r[3]) * 0.3);
  g.save();
  g.translate(r[0] + r[2] * 0.5, r[1] + r[3] * 0.5);
  g.rotate(0.2);
  for (let i = 0; i < 4; i++) {
    const v = i > 1,
      d = (i % 2 ? 1 : -1) * z * 0.3;
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.fillRect(v ? d - 2 : -z / 2 + 2, v ? -z / 2 + 2 : d - 1, v ? 6 : z, v ? z : 6);
    g.fillStyle = v ? '#d3a566' : '#b98a4c';
    g.fillRect(v ? d - 3 : -z / 2, v ? -z / 2 : d - 3, v ? 6 : z, v ? z : 6);
  }
  g.restore();
}

/** 這一室的外牆塌了：建物倒塌的瓦礫室與它上面的缺口，或整層坍塌 @param {any} B @param {number} vf @param {any} x */
const tacWallGone = (B, vf, x) =>
  !!(tacGone(B, vf, x.c) || (x.rub && B.sc && B.sc.k === 'collapse') || (B.cz && B.cz.has(vf)));

/** 畫這一層的瓦礫；在人員與水線之下、牆之上 @param {any} g @param {any} B @param {any} G @param {any} L @param {number} vf */
function tacMarkRubble(g, B, G, L, vf) {
  if (vf > B.F || (vf === B.F && !B.gone) || B.out) return;
  const cz = !!(B.cz && B.cz.has(vf)),
    rub = vf < B.F ? L.N.filter((/** @type {any} */ n) => tacCel(B, vf, n.c).rub) : [],
    down = !!B.sc && B.sc.k === 'collapse';
  const gone = down && B.gone ? L.N.filter((/** @type {any} */ n) => tacGone(B, vf, n.c)) : [];
  if (!cz && !rub.length && !gone.length) return;
  const sd = tacRubSeed(L);
  const k = [vf, cz, gone.length, G.t.toFixed(2), G.bw.toFixed(0), G.bh.toFixed(0), rub.map((/** @type {any} */ n) => n.c + (tacCel(B, vf, n.c).shore ? 's' : '')).join()].join('|'); // prettier-ignore
  if (TAC_RUB.B !== B || TAC_RUB.k !== k) {
    const c = document.createElement('canvas'),
      M = TAC_RUB_M;
    c.width = Math.ceil((G.bw + M * 2) * TAC_RUB_X);
    c.height = Math.ceil((G.bh + M * 2) * TAC_RUB_X);
    const q = c.getContext('2d');
    if (!q) return;
    q.scale(TAC_RUB_X, TAC_RUB_X);
    q.translate(M - G.bx, M - G.by);
    if (cz && B.steel) tacRubSteel(q, G, sd + vf, tacRubSteelKind(sd));
    for (const n of L.N) {
      const x = tacCel(B, vf, n.c) || /** @type {any} */ ({}),
        r = G.r(n.c);
      if (gone.includes(n)) continue;
      if (x.rub || (cz && !B.steel && n.ty !== 'stair'))
        tacRubKindDraw(q, G, r, sd + n.c * 13 + vf * 5, down, tacRubKind(B, n.c), down ? tacRubHigh(B, G, n.c) : 'w');
      else if (down && vf < B.F) tacRubCrack(q, r, n.c * 11 + 5);
    }
    for (const n of rub) if (tacCel(B, vf, n.c).shore) tacRubShore(q, G.r(n.c));
    if (gone.length) tacRubVoid(q, B, G, vf, sd, gone);
    Object.assign(TAC_RUB, { B, k, c });
  }
  g.drawImage(TAC_RUB.c, G.bx - TAC_RUB_M, G.by - TAC_RUB_M, G.bw + TAC_RUB_M * 2, G.bh + TAC_RUB_M * 2);
  if (gone.length) tacRubVoidLabel(g, B, G, vf, gone);
  for (const n of rub) {
    const r = G.r(n.c),
      x = tacCel(B, vf, n.c),
      nm = '瓦礫・' + TAC_RUB_NM[tacRubKind(B, n.c)],
      // 下緣有「民眾指稱有人」時往上讓一行
      up = x.rep && x.srch < 1 ? 14 * tacCardK() + 6 : 4;
    tacRubLabel(g, nm.length * 10 * tacCardK() > r[2] ? '瓦礫' : nm, r[0] + r[2] / 2, r[1] + r[3] - up, '#f0b04e');
  }
}
