// 道路的老舊樣子：管線回填的補丁、裂縫、冷料填補的坑洞；人行道下陷、缺磚、水泥補平與磚縫的雜草
// 疊在標線與磚面畫好之後（重鋪的補丁會蓋掉標線，這是常見的樣子）；w 為 0 到 1，越大越舊。只負責畫面，隨機用 hsh()
'use strict';

/** 路面 @param {RdaAx} X @param {number} a0 @param {number} a1 @param {number} l0 @param {number} l1 @param {number} seed @param {number} w */
function rdaRoadWear(X, a0, a1, l0, l1, seed, w) {
  const { g, M } = X,
    W = l1 - l0,
    st = 9 * M;
  if (M < 3 || W < 2 * M || w <= 0) return;
  for (let i = Math.floor(a0 / st); i * st < a1; i++) {
    const h = (/** @type {number} */ k) => hsh(seed + i * 47, k + 20),
      at = (i + 0.1 + h(1) * 0.5) * st,
      l = l0 + W * (0.08 + h(2) * 0.55),
      v = h(3),
      P = (/** @type {number} */ p, /** @type {number} */ q, /** @type {number} */ r, /** @type {number} */ s, /** @type {string} */ c) => { const u = Math.max(a0, p), z = Math.min(a1, q); if (z > u) X.rect(u, z, r, Math.min(l1, s), c); }; // prettier-ignore
    if (v < 0.4 * w) {
      // 挖管線後重鋪：切邊整齊，收邊的瀝青膠顏色較深
      const cross = h(4) < 0.35, // 橫越整條路的管溝
        b = at + (cross ? 1.1 : 2.5 + h(5) * 5) * M,
        r0 = cross ? l0 + 0.45 * M : l,
        r1 = cross ? l1 - 0.45 * M : Math.min(l1 - 0.45 * M, l + (1 + h(6) * 1.5) * M),
        e = Math.max(0.8, 0.07 * M);
      P(at - e, b + e, r0 - e, r1 + e, 'rgba(16,16,17,.6)');
      P(at, b, r0, r1, h(7) < 0.55 ? 'rgba(37,38,39,.9)' : 'rgba(56,56,54,.9)');
    } else if (v < 0.62 * w) {
      // 坑洞用冷料填補：不規則的一團，邊緣鬆散
      for (let j = 0; j < 1 + Math.floor(h(8) * 3); j++) {
        const a = at + (j * 1.4 + h(9 + j)) * M,
          r = (0.3 + h(12 + j) * 0.35) * M,
          [x, y] = X.pt(a, Math.min(l1 - M, l + h(15 + j) * M));
        if (a - r * 1.5 < a0 || a + r * 1.5 > a1) continue;
        rdaBlob(g, x, y, r * 1.25, seed + i * 7 + j, 'rgba(120,116,106,.3)');
        rdaBlob(g, x, y, r, seed + i * 7 + j, '#191a1b');
      }
    }
    // 裂縫：沿路彎彎曲曲，舊的用瀝青膠灌過，顏色深
    if (h(18) < 0.6 * w) {
      const n = 7,
        L = (3 + h(19) * 5) * M,
        lc = l0 + W * (0.15 + h(20) * 0.7);
      g.strokeStyle = 'rgba(10,10,11,.7)';
      g.lineWidth = Math.max(0.8, 0.07 * M);
      g.beginPath();
      for (let j = 0; j <= n; j++) {
        const a = Math.max(a0, Math.min(a1, at + (L * j) / n)),
          p = X.pt(a, lc + (h(21 + j) - 0.5) * 0.7 * M);
        if (j) g.lineTo(...p);
        else g.moveTo(...p);
      }
      g.stroke();
    }
  }
}
/** 不規則的一團 @param {any} g @param {number} x @param {number} y @param {number} r @param {number} seed @param {string} col */
function rdaBlob(g, x, y, r, seed, col) {
  g.fillStyle = col;
  g.beginPath();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU,
      q = r * (0.75 + 0.5 * hsh(seed, i + 60));
    g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath();
  g.fill();
}

/** 不平的人行道；lk 路緣、lo 靠建物那一側 @param {RdaAx} X @param {number} a0 @param {number} a1 @param {number} lk @param {number} lo @param {number} seed @param {number} w */
function rdaWalkWear(X, a0, a1, lk, lo, seed, w) {
  const { g, M } = X,
    W = Math.abs(lo - lk),
    sg = lo > lk ? 1 : -1,
    st = 4.5 * M;
  if (M < 4 || W < 0.8 * M || w <= 0) return;
  for (let i = Math.floor(a0 / st); i * st < a1; i++) {
    const h = (/** @type {number} */ k) => hsh(seed + i * 53, k + 70),
      v = h(1),
      a = Math.max(a0, (i + h(2) * 0.4) * st),
      b = Math.min(a1, a + (1.2 + h(3) * 1.6) * M),
      q0 = lk + sg * W * (0.2 + h(4) * 0.25),
      q1 = lk + sg * W * (0.7 + h(5) * 0.3),
      e = Math.max(1, 0.1 * M);
    if (b - a < 0.5 * M) continue;
    if (v < 0.34 * w) {
      // 一塊下陷：高的一邊落影，低的一邊邊緣反光
      X.rect(a, b, q0, q1, 'rgba(0,0,0,.28)');
      X.rect(a, b, q0, q0 + sg * e, 'rgba(0,0,0,.55)');
      X.rect(a, a + e, q0, q1, 'rgba(0,0,0,.5)');
      X.rect(a, b, q1 - sg * e, q1, 'rgba(225,205,180,.3)');
      X.rect(b - e, b, q0, q1, 'rgba(225,205,180,.3)');
    } else if (v < 0.58 * w) {
      // 缺了幾塊磚，露出底下的砂
      for (let j = 0; j < 5; j++) {
        const u = a + Math.floor(h(8 + j) * 5) * 0.3 * M,
          l = q0 + sg * Math.floor(h(14 + j) * 4) * 0.3 * M;
        if (u + 0.3 * M > a1 || Math.abs(l + sg * 0.3 * M - lk) > W) continue;
        X.rect(u, u + 0.3 * M, l, l + sg * 0.3 * M, j % 3 ? '#8a7a5c' : '#2b231c');
      }
    } else if (v < 0.85 * w) {
      // 水泥隨便補平：連導盲磚一起蓋掉
      X.rect(a, b, q0, q1, '#77756d');
      X.rect(a, b, q1 - sg * e * 0.6, q1, 'rgba(0,0,0,.3)');
    }
    // 磚縫與牆角的雜草
    if (h(20) < 0.8 * w)
      for (let j = 0; j < 4; j++) {
        const [x, y] = X.pt(Math.min(a1, a + h(21 + j) * st * 0.6), lk + sg * W * (j % 2 ? 0.93 : 0.13));
        rdaBlob(g, x, y, (0.1 + h(25 + j) * 0.13) * M, seed + j, j % 2 ? '#3f6138' : '#54703c');
      }
  }
}

/** 水溝蓋：沿鄉間道路的水泥蓋板，有的翹起、有的缺一塊 @param {RdaAx} X @param {number} a0 @param {number} a1 @param {number} l0 @param {number} l1 @param {number} seed @param {number} w */
function rdaDrainLid(X, a0, a1, l0, l1, seed, w) {
  const M = X.M,
    p = 1 * M;
  if (M < 4) return;
  for (let i = Math.ceil(a0 / p); (i + 1) * p <= a1; i++) {
    const h = hsh(seed + i, 90),
      o = h < 0.12 * w ? 0.12 * M : 0;
    if (h > 1 - 0.05 * w) X.rect(i * p, (i + 1) * p - 1, l0, l1, '#10110f');
    else X.rect(i * p + o, (i + 1) * p - 1 + o, l0 + o, l1 + o, o ? '#7a7870' : hsh(seed + i, 91) < 0.5 ? '#5f5e57' : '#67665f'); // prettier-ignore
  }
}
