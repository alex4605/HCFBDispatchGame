// 露天現場的地面：整個場區一次畫完（水泥、柏油、泥土、地磚、草地、山林），再由 tacYardCell 疊上各區的東西
// 草地、灌木、樹林、步道、溪溝與岩壁也在這裡畫，會越過格線一點點，才不會像棋盤。只負責畫面，不用模擬的亂數
'use strict';

/** 地面種類：c 底色、l 接縫 @type {Record<string, { c: string, l?: string, m?: number, sp: string[] }>} */
const YD_GND = {
  conc: { c: '#46453f', l: 'rgba(0,0,0,.24)', m: 4, sp: ['rgba(255,250,235,.05)', 'rgba(0,0,0,.14)'] },
  asph: { c: '#323336', sp: ['rgba(235,235,240,.075)', 'rgba(0,0,0,.2)'] },
  dirt: { c: '#4b3f30', sp: ['rgba(235,210,165,.13)', 'rgba(25,16,8,.25)', 'rgba(150,140,125,.3)'] },
  pave: { c: '#4b4842', l: 'rgba(18,16,12,.26)', m: 0.9, sp: ['rgba(255,245,225,.045)', 'rgba(0,0,0,.1)'] },
  ballast: { c: '#3f3d39', sp: ['rgba(190,185,175,.22)', 'rgba(15,14,12,.35)', 'rgba(140,120,100,.25)'] },
  grass: { c: '#35432a', sp: ['rgba(140,165,85,.2)', 'rgba(15,25,8,.25)'] },
  water: { c: '#323336', sp: ['rgba(235,235,240,.06)', 'rgba(0,0,0,.2)'] },
  wild: { c: '#2b3a28', sp: ['rgba(120,145,80,.17)', 'rgba(10,18,8,.3)'] },
};
/** 長草或長樹的用途與底色（地面那一層畫好，格子本身只畫燒過的樣子） @type {Record<string, string>} */
const YD_WILD = {
  grass: '#3d4c2a',
  reed: '#56532f',
  shrub: '#33452a',
  forest: '#22341f',
  tent: '#3d4c2a',
  woods: '#24361f',
  trail: '#2e3d26',
  ravine: '#2f3b2c',
  cliff: '#4b463d',
  hut: '#34402a',
  ridge: '#465036',
  verge: '#37442b',
};
/** @type {WeakMap<any, string>} */
const YD_GND_OF = new WeakMap();
/** 這個場區是什麼地面 @param {any} B */
function ydGndOf(B) {
  let v = YD_GND_OF.get(B.L);
  if (v) return v;
  const ks = new Set(B.L.N.map((/** @type {any} */ n) => n.kind || '')),
    has = (/** @type {string} */ s) => s.split(' ').some((k) => ks.has(k));
  v = has('deep rapid sea surf')
    ? 'water'
    : has('woods trail ridge')
      ? 'wild'
      : has('grass reed shrub forest tent')
        ? 'grass'
        : has('rcar loco')
          ? 'ballast'
          : has('proc mach cont cfs bess plastic paper metal island')
            ? 'conc'
            : has('gmix gcov slope scaf debris crane')
              ? 'dirt'
              : has('crowd stage venue gate')
                ? 'pave'
                : 'asph';
  YD_GND_OF.set(B.L, v);
  return v;
}
/** @param {number} seed */
function ydRnd(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}
/** 一團邊緣不規則的形狀 @param {any} g @param {number} x @param {number} y @param {number} a @param {number} b 半徑 @param {() => number} rnd @param {number} [n] */
function ydBlob(g, x, y, a, b, rnd, n = 11) {
  /** @type {number[][]} */
  const p = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * TAU,
      q = 0.78 + 0.3 * rnd();
    p.push([x + Math.cos(t) * a * q, y + Math.sin(t) * b * q]);
  }
  g.beginPath();
  g.moveTo((p[n - 1][0] + p[0][0]) / 2, (p[n - 1][1] + p[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const c = p[i],
      d = p[(i + 1) % n];
    g.quadraticCurveTo(c[0], c[1], (c[0] + d[0]) / 2, (c[1] + d[1]) / 2);
  }
  g.closePath();
}
/** 樹冠：影子、幾團葉子與受光的那一側 @param {any} g @param {number} x @param {number} y @param {number} q 半徑 @param {() => number} rnd @param {number} [v] 樹種 */
function ydTree(g, x, y, q, rnd, v = 0) {
  const c = [
    ['#1d3119', '#2c4a25', '#3c6131', '#50793f'],
    ['#22361c', '#375427', '#4b6c32', '#678645'],
    ['#16291d', '#21402c', '#2d5539', '#40704c'],
  ][v % 3];
  g.fillStyle = 'rgba(0,0,0,.3)';
  ydBlob(g, x + q * 0.2, y + q * 0.26, q, q, rnd, 9);
  g.fill();
  g.fillStyle = c[0];
  ydBlob(g, x, y, q, q, rnd, 9);
  g.fill();
  const n = v === 2 ? 7 : 6,
    a0 = rnd() * 6;
  for (let i = 0; i < n; i++) {
    const a = a0 + (i / n) * TAU;
    g.fillStyle = c[1 + (i % 2)];
    g.beginPath();
    g.arc(x + Math.cos(a) * q * 0.5, y + Math.sin(a) * q * 0.5, q * (0.3 + 0.12 * rnd()), 0, TAU);
    g.fill();
  }
  g.fillStyle = c[3];
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc(x - q * (0.05 + 0.5 * rnd()), y - q * (0.02 + 0.5 * rnd()), q * (0.1 + 0.1 * rnd()), 0, TAU);
    g.fill();
  }
}
/** 石頭 @param {any} g @param {number} x @param {number} y @param {number} q @param {() => number} rnd @param {string} [col] */
function ydRock(g, x, y, q, rnd, col = '#6d6b64') {
  g.fillStyle = 'rgba(0,0,0,.28)';
  ydBlob(g, x + q * 0.18, y + q * 0.22, q, q * 0.8, rnd, 7);
  g.fill();
  g.fillStyle = col;
  ydBlob(g, x, y, q, q * 0.8, rnd, 7);
  g.fill();
  g.fillStyle = 'rgba(255,255,245,.16)';
  ydBlob(g, x - q * 0.2, y - q * 0.2, q * 0.55, q * 0.4, rnd, 6);
  g.fill();
}
/** 一叢叢草：同色的一次描完 @param {any} g @param {number[]} r @param {number} n @param {number} len @param {string[]} cols @param {() => number} rnd */
function ydTufts(g, r, n, len, cols, rnd) {
  g.lineWidth = Math.max(0.8, len * 0.16);
  for (const c of cols) {
    g.strokeStyle = c;
    g.beginPath();
    for (let i = 0; i < n / cols.length; i++) {
      const x = r[0] + r[2] * rnd(),
        y = r[1] + r[3] * rnd(),
        q = len * (0.6 + 0.7 * rnd());
      for (const k of [-0.45, 0.05, 0.5]) {
        g.moveTo(x, y);
        g.lineTo(x + k * q, y - q * (1 - Math.abs(k) * 0.5));
      }
    }
    g.stroke();
  }
}
/** 接到隔壁同類格子的帶狀物（步道、溪流）：從格子中央畫到共用邊的中點，有一點彎 @param {any} g @param {any} G @param {any} L @param {RegExp} re @param {number} w @param {string} col */
function ydBand(g, G, L, re, w, col) {
  const ok = (/** @type {any} */ n) => re.test(n.ty === 'hall' ? 'hall' : n.kind || '');
  g.strokeStyle = col;
  g.lineWidth = w;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  for (const n of L.N) {
    if (!ok(n)) continue;
    const c = G.ctr(n.c),
      j = ydRnd(n.c * 7 + 3),
      cx = c[0] + (j() - 0.5) * G.t * 0.3,
      cy = c[1] + (j() - 0.5) * G.t * 0.16;
    for (const m of L.N) {
      if (m === n || !ok(m) || !n.nb.includes(m.c)) continue;
      const d = tacDoorMid(G, n.c, m.c);
      g.moveTo(cx, cy);
      g.quadraticCurveTo((cx + d[0]) / 2 + (d[1] - cy) * 0.14, (cy + d[1]) / 2 - (d[0] - cx) * 0.1, d[0], d[1]);
    }
    // 橫向的步道一直通到場區邊緣
    const r = G.r(n.c);
    for (const e of n.ty === 'hall' ? [r[0], r[0] + r[2]] : [])
      if (e < G.bx + 2 || e > G.bx + G.bw - 2) {
        g.moveTo(cx, cy);
        g.lineTo(e < G.bx + 2 ? e - 9 : e + 9, cy);
      }
    g.moveTo(cx, cy);
    g.lineTo(cx + 0.1, cy);
  }
  g.stroke();
  g.lineCap = 'butt';
}
/** 草地與山林 @param {any} g @param {any} G @param {any} B @param {number} M */
function ydWild(g, G, B, M) {
  const L = B.L,
    wild = L.N.filter((/** @type {any} */ n) => YD_WILD[n.kind]);
  // 各區底色與越過格線的邊緣
  for (const n of wild) {
    const r = G.r(n.c);
    g.fillStyle = YD_WILD[n.kind];
    g.fillRect(r[0], r[1], r[2] + 1, r[3] + 1);
  }
  for (const n of wild) {
    const r = G.r(n.c),
      rnd = ydRnd(n.c * 31 + 7);
    g.fillStyle = YD_WILD[n.kind];
    for (let i = 0; i < 12; i++) {
      const a = rnd(),
        s = i % 4,
        x = s < 2 ? r[0] + r[2] * a : r[0] + (s === 2 ? 0 : r[2]),
        y = s < 2 ? r[1] + (s ? r[3] : 0) : r[1] + r[3] * a,
        q = M * (0.35 + 0.5 * rnd());
      ydBlob(g, x, y, q, q * 0.8, rnd, 8);
      g.fill();
    }
    for (let i = 0; i < 7; i++) {
      g.fillStyle = i % 2 ? 'rgba(165,170,90,.07)' : 'rgba(10,20,5,.13)';
      const q = M * (0.5 + rnd());
      ydBlob(g, r[0] + r[2] * rnd(), r[1] + r[3] * rnd(), q, q * 0.7, rnd, 8);
      g.fill();
    }
  }
  // 溪溝與步道
  if (wild.some((/** @type {any} */ n) => n.kind === 'ravine')) {
    ydBand(g, G, L, /^ravine$/, 3.3 * M, '#55544c');
    ydBand(g, G, L, /^ravine$/, 2.5 * M, '#243f4c');
    ydBand(g, G, L, /^ravine$/, 1.5 * M, '#2d5263');
  }
  if (wild.some((/** @type {any} */ n) => n.kind === 'trail')) {
    ydBand(g, G, L, /^(trail|hall)$/, 1.9 * M, '#4f4534');
    ydBand(g, G, L, /^(trail|hall)$/, 1.3 * M, '#75664c');
  }
  for (const n of wild) {
    const r = G.r(n.c),
      k = n.kind,
      rnd = ydRnd(n.c * 53 + 11),
      px = () => r[0] + r[2] * rnd(),
      py = () => r[1] + r[3] * rnd(),
      area = (r[2] * r[3]) / (M * M),
      many = (/** @type {number} */ q) => Math.round(area * q);
    if (k === 'grass' || k === 'tent' || k === 'hut' || k === 'verge')
      ydTufts(g, r, many(5), 0.34 * M, ['#55683a', '#66783f', '#78864a', '#45582f'], rnd);
    else if (k === 'reed') ydTufts(g, r, many(8), 0.75 * M, ['#8d8750', '#a59c62', '#6f6c3c', '#b8ad78'], rnd);
    else if (k === 'ridge') {
      // 稜線：箭竹草坡與裸岩
      ydTufts(g, r, many(6), 0.4 * M, ['#6d7748', '#828a58', '#56623a'], rnd);
      for (let i = 0; i < many(0.22); i++) ydRock(g, px(), py(), M * (0.2 + 0.4 * rnd()), rnd, '#7b786f');
    } else ydTufts(g, r, many(2.4), 0.32 * M, ['#4a5f33', '#3c5029'], rnd);
    if (k === 'grass' && rnd() < 0.5) ydRock(g, px(), py(), 0.25 * M, rnd);
    if (k === 'shrub')
      for (let i = 0; i < many(0.5); i++) {
        const q = M * (0.32 + 0.4 * rnd());
        ydTree(g, px(), py(), q, rnd, 1);
      }
    if (k === 'cliff') {
      // 岩壁：一階階的岩層與落石
      for (let i = 0; i < 5; i++) {
        const y = r[1] + r[3] * (0.12 + i * 0.19);
        g.beginPath();
        g.moveTo(r[0], y);
        for (let j = 1; j <= 8; j++) g.lineTo(r[0] + (r[2] * j) / 8, y + (rnd() - 0.5) * r[3] * 0.1);
        g.lineTo(r[0] + r[2], r[1] + r[3]);
        g.lineTo(r[0], r[1] + r[3]);
        g.closePath();
        g.fillStyle = ['#6e675a', '#5f594d', '#504b41', '#433f37', '#37342e'][i];
        g.fill();
        g.strokeStyle = 'rgba(225,215,190,.2)';
        g.lineWidth = 1;
        g.stroke();
      }
      for (let i = 0; i < 9; i++) ydRock(g, px(), py(), M * (0.14 + 0.25 * rnd()), rnd, '#77705f');
    }
    if (k === 'ravine') {
      const c = G.ctr(n.c);
      for (let i = 0; i < 10; i++) {
        const e = i % 2 ? 1 : -1;
        ydRock(g, px(), c[1] + e * M * (1 + 0.8 * rnd()), M * (0.18 + 0.32 * rnd()), rnd, '#77776f');
      }
      g.strokeStyle = 'rgba(200,230,240,.4)';
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i < 7; i++) {
        const x = px(),
          y = c[1] + (rnd() - 0.5) * M * 1.3;
        g.moveTo(x, y);
        g.quadraticCurveTo(x + M * 0.4, y - M * 0.16, x + M * 0.8, y + M * 0.04);
      }
      g.stroke();
    }
    if (k === 'trail') {
      const c = G.ctr(n.c);
      for (let i = 0; i < 9; i++)
        ydRock(g, c[0] + (rnd() - 0.5) * M * 2, py(), M * (0.08 + 0.1 * rnd()), rnd, '#8c8370');
      for (const e of [0, 1]) ydTree(g, r[0] + r[2] * (e ? 0.9 : 0.1), py(), M * (0.5 + 0.4 * rnd()), rnd, 2);
    }
  }
  // 樹最後畫，樹冠會蓋到隔壁
  for (const n of wild) {
    if (n.kind !== 'woods' && n.kind !== 'forest') continue;
    const r = G.r(n.c),
      rnd = ydRnd(n.c * 71 + 5),
      s = 1.75 * M,
      nx = Math.max(2, Math.round(r[2] / s)),
      ny = Math.max(2, Math.round(r[3] / s));
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        if (rnd() < 0.16) continue;
        const q = M * (0.62 + 0.5 * rnd());
        ydTree(g, r[0] + (r[2] * (i + 0.5 + (rnd() - 0.5) * 0.5)) / nx, r[1] + (r[3] * (j + 0.5 + (rnd() - 0.5) * 0.5)) / ny, q, rnd, Math.floor(rnd() * 3)); // prettier-ignore
      }
  }
}
/** 整個場區的地面 @param {any} g @param {any} G @param {any} B */
function ydGround(g, G, B) {
  const k = ydGndOf(B),
    F = YD_GND[k],
    M = tacPR(G.t) * 2.7,
    [x, y, w, h] = [G.bx - 5, G.by - 5, G.bw + 10, G.bh + 10],
    rnd = ydRnd(fnSite(B) % 9973),
    area = (w * h) / (M * M),
    nat = k === 'grass' || k === 'wild';
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = F.c;
  g.fillRect(x, y, w, h);
  // 深淺不一的大塊
  for (let i = 0; i < Math.min(70, area / 9); i++) {
    g.fillStyle = i % 2 ? 'rgba(0,0,0,.09)' : 'rgba(255,245,220,.03)';
    const q = M * (0.9 + 2 * rnd());
    ydBlob(g, x + w * rnd(), y + h * rnd(), q, q * (0.5 + 0.4 * rnd()), rnd, 9);
    g.fill();
  }
  // 顆粒
  const den = k === 'ballast' ? 7 : k === 'dirt' ? 2.6 : nat ? 1.5 : 1.6,
    n = Math.min(3200, Math.round(area * den)),
    s = k === 'ballast' ? 0.16 * M : k === 'dirt' ? 0.11 * M : 1.2;
  F.sp.forEach((c) => {
    g.fillStyle = c;
    for (let i = 0; i < n / F.sp.length; i++) {
      const q = s * (0.6 + 0.9 * rnd());
      g.fillRect(x + w * rnd(), y + h * rnd(), q, q * 0.8);
    }
  });
  if (F.l && F.m) {
    const m = F.m * M;
    g.strokeStyle = F.l;
    g.lineWidth = 1;
    g.beginPath();
    if (k === 'pave')
      // 廣場地磚：交錯的長方磚
      for (let b = 0, j = 0; b < h; b += m * 0.5, j++) {
        g.moveTo(x, y + b);
        g.lineTo(x + w, y + b);
        for (let a = (j % 2) * m * 0.5; a < w; a += m) {
          g.moveTo(x + a, y + b);
          g.lineTo(x + a, y + b + m * 0.5);
        }
      }
    else {
      for (let a = m * 0.5; a < w; a += m) {
        g.moveTo(x + a, y);
        g.lineTo(x + a, y + h);
      }
      for (let b = m * 0.5; b < h; b += m) {
        g.moveTo(x, y + b);
        g.lineTo(x + w, y + b);
      }
    }
    g.stroke();
  }
  if (k === 'conc' || k === 'asph') {
    // 油漬、補丁與裂縫
    for (let i = 0; i < area / 26; i++) {
      const q = M * (0.18 + 0.35 * rnd());
      g.fillStyle = 'rgba(12,12,14,.24)';
      ydBlob(g, x + w * rnd(), y + h * rnd(), q, q * 0.7, rnd, 8);
      g.fill();
    }
    g.strokeStyle = 'rgba(0,0,0,.26)';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 0; i < area / 60; i++) {
      let a = x + w * rnd(),
        b = y + h * rnd();
      g.moveTo(a, b);
      for (let j = 0; j < 4; j++) g.lineTo((a += (rnd() - 0.4) * M), (b += (rnd() - 0.5) * M));
    }
    g.stroke();
  }
  if (nat || k === 'ballast') ydWild(g, G, B, M);
  if (k === 'ballast') ydRail(g, G, B, M);
  if (k === 'water') ydWaterBase(g, G, B, M);
  for (const c of B.L.N) if (c.ty === 'hall' && !c.trk && !c.plat && k !== 'wild') ydLane(g, G, c, k, M);
  g.restore();
}
/** 軌道：枕木、鋼軌與月台地磚 @param {any} g @param {any} G @param {any} B @param {number} M */
function ydRail(g, G, B, M) {
  for (const n of B.L.N) {
    const [x, y, w, h] = G.r(n.c);
    if (n.kind === 'lobby' || n.plat) {
      g.fillStyle = '#56585a';
      g.fillRect(x, y, w + 1, h);
      fnFloorPat(g, [x, y, w, h], { c: '', p: 'tile', l: 'rgba(15,18,20,.35)', m: 0.6 }, M, n.c + 3);
      if (!n.plat) continue;
      // 月台邊的導盲磚與白線
      g.fillStyle = '#c9a22e';
      g.fillRect(x, y + M * 0.5, w + 1, M * 0.4);
      g.fillStyle = 'rgba(40,30,5,.35)';
      for (let a = 0; a < w; a += M * 0.2) g.fillRect(x + a, y + M * 0.64, M * 0.08, M * 0.1);
      g.fillStyle = '#d9d6cc';
      g.fillRect(x, y, w + 1, M * 0.16);
    }
    if (!n.trk) continue;
    const gap = M * 0.62,
      y0 = y + h * 0.35,
      y1 = y + h * 0.65,
      e = M * 0.55;
    // 枕木對齊整個場區，隔壁格才接得起來
    for (let a = Math.ceil((x - G.bx) / gap) * gap + G.bx; a < x + w; a += gap) {
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(a + 1, y0 - e + 2, gap * 0.45, y1 - y0 + e * 2);
      g.fillStyle = Math.round((a - G.bx) / gap) % 3 ? '#6a6258' : '#7a7166';
      g.fillRect(a, y0 - e, gap * 0.45, y1 - y0 + e * 2);
    }
    for (const q of [y0, y1]) {
      g.fillStyle = '#2b2724';
      g.fillRect(x, q - M * 0.14, w + 1, M * 0.3);
      g.fillStyle = '#a9aaa8';
      g.fillRect(x, q - M * 0.06, w + 1, M * 0.13);
    }
  }
}
/** 場內車道：胎痕、車轍與淡掉的中線 @param {any} g @param {any} G @param {any} n @param {string} k @param {number} M */
function ydLane(g, G, n, k, M) {
  const r = G.r(n.c),
    hz = r[2] >= r[3],
    L = hz ? r[2] : r[3],
    D = hz ? r[3] : r[2],
    rnd = ydRnd(n.c * 17 + 3);
  if (k === 'pave') return;
  g.save();
  g.beginPath();
  g.rect(r[0], r[1], r[2] + 1, r[3] + 1);
  g.clip();
  g.translate(r[0], r[1]);
  if (!hz) g.transform(0, 1, 1, 0, 0, 0);
  const dirt = k === 'dirt' || k === 'grass';
  g.fillStyle = k === 'grass' ? '#554a35' : dirt ? 'rgba(30,22,12,.2)' : 'rgba(0,0,0,.16)';
  g.fillRect(0, 0, L + 1, D);
  for (const e of [0.27, 0.73])
    for (const q of [-0.85, 0.85]) {
      // 每一條輪跡略有起伏
      const y = D * e + q * M;
      if (y < 0 || y > D) continue;
      g.strokeStyle = dirt ? 'rgba(24,16,8,.32)' : 'rgba(10,10,12,.24)';
      g.lineWidth = M * (dirt ? 0.42 : 0.3);
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(L * 0.3, y + (rnd() - 0.5) * M * 0.4, L * 0.7, y + (rnd() - 0.5) * M * 0.4, L + 1, y);
      g.stroke();
    }
  if (!dirt) {
    g.strokeStyle = 'rgba(225,190,90,.34)';
    g.lineWidth = Math.max(1.2, M * 0.14);
    g.setLineDash([M * 1.5, M * 1.2]);
    g.beginPath();
    g.moveTo(0, D / 2);
    g.lineTo(L, D / 2);
    g.stroke();
    g.setLineDash([]);
  }
  g.restore();
}
