// 倒塌的六種樣子與樓板缺口：碎塊堆、斜靠、V 形、層疊、磚瓦堆、懸吊
// 同一棟以一種為主、少數房間不同；由格局的雜湊決定，不用 rng()，也不影響勝負
'use strict';

const TAC_RUB_NM = ['碎塊堆', '斜靠', 'V 形', '層疊', '磚瓦堆', '懸吊'];
/** 游標提示：這種倒法哪裡可能留下空隙 */
const TAC_RUB_TIP = [
  '樓板碎成小塊，幾乎沒有空隙',
  '樓板一端還靠著牆，牆邊底下可能有空隙',
  '樓板從中間斷開往下折，兩側牆邊可能有空隙',
  '樓板一層壓一層，空隙很小',
  '磚牆與屋瓦散落，木樑底下可能有空隙',
  '一塊樓板靠鋼筋吊著，隨時會掉',
];

/** 這棟格局的種子：房間大小是隨機切的，每件案件都不同 @param {any} L */
const tacRubSeed = (L) =>
  Math.floor(L.N.reduce((/** @type {number} */ a, /** @type {any} */ n) => a + (n.gx + 2 * n.gy + 3 * n.gw) * 977 * (n.c + 1), 0)) % 99991; // prettier-ignore

/** 這一間倒成哪一種 @param {any} B @param {number} c @returns {number} */
function tacRubKind(B, c) {
  const s = tacRubSeed(B.L);
  // 氣爆、塵爆與吊車砸落的瓦礫不是樓板倒塌
  if (!(B.sc && B.sc.k === 'collapse') && !B.cz) return 0;
  const n = B.F - B.bf,
    // 平房是磚牆木樑；兩層樓以上才會一層壓一層
    ks = n < 2 ? [4, 4, 1] : n < 3 ? [1, 2, 0, 5, 4, 3] : [3, 1, 2, 5, 0, 3],
    main = ks[Math.floor(hsh(s, 1) * ks.length)];
  return hsh(s, 50 + c) < 0.62 ? main : ks[Math.floor(hsh(s, 150 + c) * ks.length)];
}
/** 塌下來的鐵皮屋頂：0 散落、1 中間下陷、2 一側還撐著 @param {number} sd */
const tacRubSteelKind = (sd) => Math.floor(hsh(sd, 7) * 3);

/** 兩室共用的那一段牆 @param {number[]} r @param {number[]} o @param {string} s 哪一側 @returns {number[] | null} */
function tacRubSeg(r, o, s) {
  const hz = s === 'n' || s === 's',
    at = s === 'n' ? r[1] : s === 's' ? r[1] + r[3] : s === 'w' ? r[0] : r[0] + r[2],
    ot = s === 'n' ? o[1] + o[3] : s === 's' ? o[1] : s === 'w' ? o[0] + o[2] : o[0],
    i = hz ? 0 : 1,
    a = Math.max(r[i], o[i]),
    b = Math.min(r[i] + r[i + 2], o[i] + o[i + 2]);
  return Math.abs(at - ot) < 1 && b - a > 2 ? [at, a, b] : null;
}
/** 樓板還搭在哪一側的牆上：優先選隔壁沒塌的那一側 @param {any} B @param {any} G @param {number} c */
function tacRubHigh(B, G, c) {
  const r = G.r(c),
    all = ['w', 'n', 'e', 's'],
    ok = all.filter((s) =>
      B.L.N.some((/** @type {any} */ n) => n.c !== c && !(B.rub || []).includes(n.c) && tacRubSeg(r, G.r(n.c), s)),
    ),
    p = ok.length ? ok : all;
  return p[Math.floor(hsh(c * 7 + 3, 5) * p.length)];
}

/** 平放的樓板：有厚度，邊緣露出鋼筋 @param {any} g */
function tacRubPlate(g, x, y, w, h, a, s) {
  const H = (/** @type {number} */ i) => hsh(s, i),
    p = [];
  // 沿四邊取點，斷口參差
  for (const [ax, ay, bx, by] of [
    [-1, -1, 1, -1],
    [1, -1, 1, 1],
    [1, 1, -1, 1],
    [-1, 1, -1, -1],
  ])
    // prettier-ignore
    for (let i = 0; i < 5; i++) {
      const u = i / 5,
        k = 1 - 0.09 * H(p.length + 1);
      p.push([((ax + (bx - ax) * u) * w * k) / 2, ((ay + (by - ay) * u) * h * k) / 2]);
    }
  g.save();
  g.translate(x, y);
  g.rotate(a);
  for (let i = 0; i < 9; i++) {
    const q = p[Math.floor(H(40 + i) * p.length)];
    tacRubLine(g, [q, [q[0] * 1.09 + 2 * (H(50 + i) - 0.5), q[1] * 1.09]], '#7a4329', 1.2);
  }
  for (const [d, f] of /** @type {[number, string][]} */ ([
    [6, 'rgba(0,0,0,.45)'],
    [3, '#5c564c'],
    [0, ['#a39c90', '#948d81', '#b0a99c'][s % 3]],
  ])) {
    // prettier-ignore
    g.save();
    g.translate(d * 0.7, d);
    tacRubPoly(g, p, f);
    g.restore();
  }
  tacRubLine(g, [[-w * 0.4, h * (H(60) - 0.5) * 0.7], [-w * 0.1, h * (H(61) - 0.5) * 0.5], [w * 0.15, h * (H(62) - 0.5) * 0.6], [w * 0.42, h * (H(63) - 0.5) * 0.7]], 'rgba(35,30,25,.7)', 1.3); // prettier-ignore
  g.restore();
}

/** 磚瓦堆：成片的屋瓦、磚塊與木樑 @param {any} g @param {number[]} r @param {number} s */
function tacRubBrick(g, r, s) {
  const H = (/** @type {number} */ i) => hsh(s, i),
    [x, y, w, h] = r,
    m = Math.min(w, h);
  for (let i = 0; i < Math.min(200, (w * h) / 90); i++) {
    g.save();
    g.translate(x + w * (0.02 + 0.96 * H(100 + i)), y + h * (0.02 + 0.96 * H(400 + i)));
    g.rotate(H(700 + i) * Math.PI);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(-3, -1, 8, 4);
    g.fillStyle = ['#a4523a', '#8d4532', '#b5634a', '#7a3c2c', '#9a8f80'][i % 5];
    g.fillRect(-4, -2, 8, 4);
    g.restore();
  }
  // 木樑
  for (let i = 0; i < 5; i++) {
    const l = m * (0.6 + 0.5 * H(20 + i));
    g.save();
    g.translate(x + w * (0.2 + 0.6 * H(30 + i)), y + h * (0.2 + 0.6 * H(40 + i)));
    g.rotate((H(50 + i) - 0.5) * 1.1 + (i % 2 ? Math.PI / 2 : 0));
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fillRect(-l / 2 + 2, 0, l, 6);
    g.fillStyle = i % 2 ? '#7b5836' : '#66472b';
    g.fillRect(-l / 2, -3, l, 6);
    g.fillStyle = 'rgba(255,225,180,.2)';
    g.fillRect(-l / 2, -3, l, 1.4);
    g.restore();
  }
  // 還連在一起的幾片屋瓦
  for (let i = 0; i < 3; i++) {
    const a = m * (0.3 + 0.16 * H(60 + i)),
      b = a * 0.75;
    g.save();
    g.translate(x + w * (0.22 + 0.28 * i + 0.1 * H(70 + i)), y + h * (0.25 + 0.5 * H(80 + i)));
    g.rotate((H(90 + i) - 0.5) * 1.4);
    g.fillStyle = 'rgba(0,0,0,.4)';
    g.fillRect(-a / 2 + 2, -b / 2 + 3, a, b);
    for (let u = 0; u * 6 < a; u++)
      for (let v = 0; v * 6 < b; v++) {
        if (H(200 + i * 97 + u * 11 + v) < 0.16) continue;
        g.fillStyle = (u + v) % 2 ? '#8c4a38' : '#9c5743';
        g.fillRect(-a / 2 + u * 6, -b / 2 + v * 6, 5.4, 5.4);
        g.fillStyle = 'rgba(0,0,0,.25)';
        g.fillRect(-a / 2 + u * 6, -b / 2 + v * 6 + 4, 5.4, 1.4);
      }
    g.restore();
  }
}

/** 照種類畫一室的瓦礫 @param {any} g @param {any} G @param {number[]} r @param {number} s @param {boolean} out @param {number} k @param {string} hi 樓板還搭著的那一側 */
function tacRubKindDraw(g, G, r, s, out, k, hi) {
  tacRubRoom(g, G, r, s, out, k > 0);
  if (!k) return;
  if (k === 4) return tacRubBrick(g, r, s);
  const [x, y, w, h] = r,
    H = (/** @type {number} */ i) => hsh(s, i),
    hz = hi === 'w' || hi === 'e',
    l = hz ? w : h,
    v = hz ? h : w,
    jit = (/** @type {number} */ i) => (H(i) - 0.5) * 0.16;
  g.save();
  // 轉成「高的那側在左邊」來畫
  g.translate(hi === 'e' || hi === 'n' ? x + w : x, hi === 'e' || hi === 's' ? y + h : y);
  g.rotate({ w: 0, n: Math.PI / 2, e: Math.PI, s: -Math.PI / 2 }[hi] || 0);
  const gap = (/** @type {number[][]} */ p) => tacRubPoly(g, p, 'rgba(6,5,4,.78)');
  if (k === 1) {
    // 斜靠：一大片樓板從牆上斜到地面，兩端看得到底下的三角空隙
    gap([[2, 3], [l * 0.6, v * 0.13], [2, v * 0.16]]); // prettier-ignore
    gap([[2, v - 3], [l * 0.6, v * 0.87], [2, v * 0.84]]); // prettier-ignore
    tacRubSlab(g, l * 0.47, v / 2, l * 0.86, v * 0.76, Math.PI + jit(301), s + 1);
  } else if (k === 2) {
    // V 形：從中間斷開，兩片都往中間沉
    gap([[l * 0.42, 2], [l * 0.58, 2], [l * 0.6, v - 2], [l * 0.4, v - 2]]); // prettier-ignore
    tacRubSlab(g, l * 0.25, v / 2, l * 0.48, v * 0.86, Math.PI + jit(302), s + 1);
    tacRubSlab(g, l * 0.75, v / 2, l * 0.48, v * 0.86, jit(303), s + 2);
    for (let i = 0; i < 12; i++) {
      const z = 4 + 6 * H(320 + i);
      g.fillStyle = ['#6b645a', '#857d71', '#8f5140'][i % 3];
      g.fillRect(l * (0.46 + 0.08 * H(340 + i)) - z / 2, v * (0.06 + 0.88 * H(360 + i)) - z / 2, z, z * 0.7);
    }
  } else if (k === 3) {
    // 層疊：樓板一片壓一片，家具從夾縫露出來
    for (let i = 0; i < 3; i++) {
      const q = 0.94 - i * 0.13;
      tacRubPlate(g, l * (0.5 + jit(304 + i) * 0.5), v * (0.5 + jit(308 + i) * 0.5), l * q, v * q, jit(312 + i), s + i); // prettier-ignore
      if (i < 2)
        for (let j = 0; j < 3; j++) {
          g.fillStyle = ['#b8a48a', '#6f86a0', '#a85d52', '#6d5138'][Math.floor(H(330 + i * 5 + j) * 4)];
          g.fillRect(l * (0.15 + 0.6 * H(350 + i * 5 + j)), v * (j % 2 ? 0.88 - i * 0.07 : 0.07 + i * 0.07), 13, 6);
        }
    }
  } else {
    // 懸吊：一塊樓板靠鋼筋掛在牆邊，其餘碎在地上
    for (let i = 0; i < 2; i++)
      tacRubSlab(g, l * (0.62 + 0.2 * i), v * (0.3 + 0.4 * i), l * 0.36, v * 0.34, H(370 + i) * TAU, s + 5 + i);
    gap([[l * 0.3, v * 0.06], [l * 0.42, v * 0.1], [l * 0.42, v * 0.94], [l * 0.3, v * 0.96]]); // prettier-ignore
    for (let i = 0; i < 9; i++) {
      const yy = v * (0.1 + i * 0.1);
      tacRubLine(g, [[0, yy], [l * 0.05, yy + 3 * jit(380 + i)], [l * 0.12, yy + 2]], '#8a4b2c', 1.5); // prettier-ignore
    }
    tacRubPlate(g, l * 0.21, v / 2, l * 0.24, v * 0.86, jit(390) * 0.5, s + 9);
  }
  g.restore();
}

/** 樓板缺口：往下看到地面層的瓦礫，四周是斷掉的樓板 @param {any} g @param {any} B @param {any} G @param {number} vf @param {number} sd @param {any[]} gone */
function tacRubVoid(g, B, G, vf, sd, gone) {
  const cs = gone.map((n) => n.c);
  // 瓦礫在下面：不能蓋到還在的樓板上，只能往外牆外面散
  g.save();
  g.beginPath();
  for (const n of gone) {
    const r = G.r(n.c),
      o = tacRubOuter(G, r),
      e = (/** @type {boolean} */ k) => (k ? TAC_RUB_M : 0);
    g.rect(r[0] - e(o.w), r[1] - e(o.n), r[2] + e(o.w) + e(o.e), r[3] + e(o.n) + e(o.s));
  }
  g.clip();
  for (const n of gone) {
    const r = G.r(n.c),
      o = tacRubOuter(G, r),
      e = (/** @type {boolean} */ k) => (k ? 7 : 0);
    g.fillStyle = '#26221d';
    g.fillRect(r[0] - e(o.w), r[1] - e(o.n), r[2] + e(o.w) + e(o.e), r[3] + e(o.n) + e(o.s));
    tacRubKindDraw(g, G, r, sd + n.c * 13 + B.bf * 5, true, tacRubKind(B, n.c), tacRubHigh(B, G, n.c));
  }
  // 越高看下去越暗
  g.fillStyle = 'rgba(5,6,10,' + Math.min(0.6, 0.22 + 0.12 * (vf - B.bf)).toFixed(2) + ')';
  for (const n of gone) g.fillRect(...G.r(n.c));
  g.restore();
  for (const n of gone) {
    const r = G.r(n.c);
    for (const s of ['n', 'e', 's', 'w'])
      for (const m of B.L.N) {
        const q = cs.includes(m.c) ? null : tacRubSeg(r, G.r(m.c), s);
        if (q) tacRubLip(g, q, s, sd + n.c * 31 + m.c);
      }
  }
}
/** 還在的樓板斷在哪裡：參差的邊、斷面與彎下去的鋼筋 @param {any} g @param {number[]} q @param {string} side @param {number} s */
function tacRubLip(g, q, side, s) {
  const [at, a, b] = q,
    hz = side === 'n' || side === 's',
    d = side === 'n' || side === 'w' ? 1 : -1,
    P = (/** @type {number} */ u, /** @type {number} */ v) => (hz ? [u, at + d * v] : [at + d * v, u]),
    n = Math.max(3, Math.round((b - a) / 9)),
    e = Array.from({ length: n + 1 }, (_, i) => [a + ((b - a) * i) / n, 4 + 9 * hsh(s, i)]),
    fill = (/** @type {number} */ k, /** @type {string} */ f) =>
      tacRubPoly(g, [P(a, 0), ...e.map((p) => P(p[0], p[1] + k)), P(b, 0)], f);
  fill(9, 'rgba(0,0,0,.4)');
  for (let i = 1; i < n; i++) {
    const l = 5 + 8 * hsh(s, 60 + i);
    tacRubLine(g, [P(e[i][0], e[i][1]), P(e[i][0] + (hsh(s, 90 + i) - 0.5) * 7, e[i][1] + l)], '#a05a35', 1.3);
  }
  fill(3, '#57514790');
  fill(0, '#9a9285');
  tacRubLine(g, [P(a, 0), P(b, 0)], '#8a857a', 3);
}
/** 瓦礫上的字：加深色底才看得清楚 @param {any} g @param {string} tx @param {number} x @param {number} y 底邊 @param {string} col */
function tacRubLabel(g, tx, x, y, col) {
  const k = tacCardK();
  g.font = '600 ' + 10 * k + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  const w = g.measureText(tx).width + 8;
  g.fillStyle = 'rgba(12,12,14,.72)';
  scRR(g, x - w / 2, y - 13 * k, w, 14 * k, 3);
  g.fill();
  g.fillStyle = col;
  g.fillText(tx, x, y - k);
}
/** @param {any} g @param {any} B @param {any} G @param {number} vf @param {any[]} gone */
function tacRubVoidLabel(g, B, G, vf, gone) {
  for (const n of gone) {
    const r = G.r(n.c);
    tacRubLabel(g, vf >= B.F ? '屋頂塌落' : '樓板塌落', r[0] + r[2] / 2, r[1] + r[3] - 14, '#ffb48a');
  }
}
