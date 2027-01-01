// 露天現場的東西長什麼樣子：回收物、鋼瓶籠、工地材料、鷹架、瓦礫、攤位、舞台、貨櫃、加油島；畫法同 tac-room-art*.js
'use strict';

/** 一堆散料：三層不規則的堆，越上面越亮，再撒碎片 @param {FnPen} P @param {number} w @param {number} d @param {string[]} base 由下往上的底色 @param {string[]} bits 碎片顏色 @param {number} n 每平方公尺幾片 @param {number} [s] 碎片大小（公尺） */
function ydHeap(P, w, d, base, bits, n, s = 0.3) {
  const g = P.g,
    M = P.M,
    rnd = () => P.rnd();
  g.fillStyle = 'rgba(0,0,0,.3)';
  ydBlob(g, M * 0.12, M * 0.16, w * 0.5, d * 0.5, rnd, 13);
  g.fill();
  const N = Math.min(150, Math.round((n * w * d) / (M * M)));
  for (let j = 0; j < 3; j++) {
    const q = 0.5 - j * 0.13;
    g.fillStyle = P.c(base[Math.min(j, base.length - 1)]);
    ydBlob(g, -M * 0.08 * j, -M * 0.1 * j, w * q, d * q, rnd, 13);
    g.fill();
    for (let i = 0; i < (P.lo ? N / 9 : N / 3); i++) {
      const a = rnd() * TAU,
        u = Math.sqrt(rnd()) * q * 0.9,
        x = Math.cos(a) * w * u - M * 0.08 * j,
        y = Math.sin(a) * d * u - M * 0.1 * j,
        l = s * M * (0.5 + 0.9 * rnd()),
        m = l * (0.3 + 0.5 * rnd());
      g.save();
      g.translate(x, y);
      g.rotate(rnd() * 3);
      g.fillStyle = 'rgba(0,0,0,.28)';
      g.fillRect(-l / 2 + 1, -m / 2 + 1, l, m);
      g.fillStyle = P.c(P.pick(bits));
      g.fillRect(-l / 2, -m / 2, l, m);
      g.restore();
    }
  }
}

Object.assign(FN_ART, {
  heap(P, w, d, o) {
    ydHeap(P, w, d, o.base, o.bits, o.n || 9, o.s);
  },
  // 沙石堆：一圈圈往上
  sand(P, w, d, o) {
    const c = o.v === 'stone' ? ['#6b6a66', '#7d7b76', '#918f89'] : ['#8a7448', '#a68d5a', '#bfa670'];
    ydHeap(P, w, d, c, c.concat(o.v === 'stone' ? '#55544f' : '#9a8150'), o.v === 'stone' ? 14 : 5, 0.12);
  },
  mud(P, w, d) {
    const g = P.g,
      M = P.M,
      rnd = () => P.rnd(),
      n = Math.round((w * d) / (M * M));
    g.fillStyle = P.c('#63503a');
    g.fillRect(-w / 2, -d / 2, w, d);
    for (let i = 0; i < Math.min(40, n * 0.9); i++) {
      g.fillStyle = P.c(P.pick(['#57452f', '#705b41', '#7d684c', '#4b3b29']));
      const q = M * (0.5 + 1.1 * rnd());
      ydBlob(g, (rnd() - 0.5) * w, (rnd() - 0.5) * d, q, q * 0.6, rnd, 9);
      g.fill();
    }
    for (let i = 0; i < Math.min(5, n / 7); i++) {
      // 連根拔起的樹幹
      const x = (rnd() - 0.5) * w * 0.8,
        y = (rnd() - 0.5) * d * 0.7,
        a = rnd() * 3,
        l = M * (0.8 + rnd());
      g.lineCap = 'round';
      P.line([x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l], '#3b2a1c', M * 0.26);
      P.line([x, y, x + Math.cos(a + 0.7) * l * 0.7, y + Math.sin(a + 0.7) * l * 0.7], '#3b2a1c', M * 0.12);
      g.lineCap = 'butt';
      for (let j = 0; j < 3; j++) P.dot(x + Math.cos(a) * l + (rnd() - 0.5) * M * 0.7, y + Math.sin(a) * l + (rnd() - 0.5) * M * 0.7, M * 0.28, P.pick(['#3f5a2c', '#4f6b36']), 1); // prettier-ignore
    }
    for (let i = 0; i < Math.min(34, n * 0.7); i++)
      ydRock(g, (rnd() - 0.5) * w * 0.96, (rnd() - 0.5) * d * 0.94, M * (0.14 + 0.5 * rnd() * rnd()), rnd, P.c(P.pick(['#8c8474', '#776f61', '#9a9180']))); // prettier-ignore
  },
  // 掩埋場的垃圾面：滿格的一層，o.v cov 已覆土、green 長草的舊區、soil 備用土
  waste(P, w, d, o) {
    const g = P.g,
      M = P.M,
      rnd = () => P.rnd(),
      n = (w * d) / (M * M),
      v = o.v || 'mix',
      c = { mix: ['#5f5a4b', '#6e6754', '#504c40'], cov: ['#775e3e', '#846a47', '#6b5437'], green: ['#5f5a38', '#57613a', '#6b6540'] }[/** @type {'mix'} */ (v)]; // prettier-ignore
    g.fillStyle = P.c(c[0]);
    g.fillRect(-w / 2, -d / 2, w, d);
    for (let i = 0; i < Math.min(60, n * 0.8); i++) {
      g.fillStyle = P.c(P.pick(c));
      const q = M * (0.5 + rnd());
      ydBlob(g, (rnd() - 0.5) * w, (rnd() - 0.5) * d, q, q * 0.7, rnd, 9);
      g.fill();
    }
    if (v === 'green') return ydTufts(g, [-w / 2, -d / 2, w, d], n * 2.4, 0.34 * M, ['#6f7d42', '#869050', '#57683a'].map((q) => P.c(q)), rnd); // prettier-ignore
    if (v === 'cov') {
      // 壓實的履帶痕
      for (let i = 0; i < 4; i++) {
        const y = (rnd() - 0.5) * d * 0.8;
        g.fillStyle = 'rgba(30,20,10,.25)';
        for (let x = -w / 2; x < w / 2; x += M * 0.34) g.fillRect(x, y, M * 0.17, M * 0.5);
      }
      return;
    }
    const bits = ['#7d8fa8', '#c9c3b2', '#6f8763', '#94705f', '#e3e0d6', '#3f4a58', '#c05a48', '#d0b04a', '#4f8fa8'];
    for (let i = 0; i < Math.min(300, n * (P.lo ? 2 : 6)); i++) {
      const s = M * (0.1 + 0.26 * rnd());
      g.save();
      g.translate((rnd() - 0.5) * w, (rnd() - 0.5) * d);
      g.rotate(rnd() * 3);
      g.fillStyle = P.c(P.pick(bits));
      if (i % 6) g.fillRect(-s / 2, -s / 4, s, s * 0.5);
      else {
        // 垃圾袋
        g.beginPath();
        g.ellipse(0, 0, s, s * 0.8, 0, 0, TAU);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,.16)';
        g.fillRect(-s * 0.4, -s * 0.4, s * 0.4, s * 0.25);
      }
      g.restore();
    }
  },
  // 壓縮好的一捆捆
  bale(P, w, d, o) {
    const g = P.g;
    P.box(-w / 2, -d / 2, w, d, P.pick(o.cols), 0.04);
    if (P.lo) return;
    for (let i = 0; i < 26; i++) {
      g.fillStyle = P.c(P.pick(o.bits || o.cols));
      g.fillRect(-w * 0.48 + P.rnd() * w * 0.86, -d * 0.46 + P.rnd() * d * 0.82, w * 0.1, d * 0.08);
    }
    P.line([-w * 0.2, -d / 2, -w * 0.2, d / 2, w * 0.2, -d / 2, w * 0.2, d / 2], '#2b2b28', 1.2);
  },
  // 擋料的水泥塊牆
  block(P, w, d) {
    const n = Math.max(2, Math.round(w / (0.95 * P.M)));
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w * i) / n;
      P.box(x, -d / 2, w / n, d, P.pick(['#9b988f', '#8d8a81', '#a5a299']), 0.02);
      if (!P.lo) for (const e of [0.3, 0.7]) P.dot(x + (w / n) * e, 0, d * 0.2, '#b3b0a6');
    }
  },
  // 壓扁的報廢車
  crush(P, w, d) {
    const c = P.pick(['#8a3f36', '#4a6a86', '#b5b8b5', '#5f6b4c', '#3c4248']);
    P.box(-w / 2, -d / 2, w, d, c, 0.16);
    P.box(-w * 0.2, -d * 0.4, w * 0.36, d * 0.8, '#22272b', 0.08, 1);
    P.box(-w * 0.12, -d * 0.34, w * 0.2, d * 0.68, c, 0.05, 1);
    P.line([-w * 0.42, -d * 0.3, -w * 0.24, d * 0.2, w * 0.24, -d * 0.35, w * 0.4, d * 0.3, w * 0.2, d * 0.1, w * 0.45, -d * 0.1], '#1d2022', 1); // prettier-ignore
  },
  // 長條鋼材：rebar 鋼筋、beam 型鋼、tube 鋼管、ply 模板
  steel(P, w, d, o) {
    const v = o.v || 'rebar',
      n = v === 'rebar' ? 9 : v === 'ply' ? 1 : 5,
      c = { rebar: ['#7a4a34', '#8d5a3e', '#67402e'], beam: ['#8c4a36', '#7a4130'], tube: ['#9aa3a8', '#858e93', '#b0b8bb'], ply: ['#c09a62'] }[/** @type {'rebar'} */ (v)]; // prettier-ignore
    for (const e of [-0.32, 0.32]) P.box(w * e - 0.06 * P.M, -d * 0.58, 0.12 * P.M, d * 1.16, '#8a6a42', 0, 1);
    for (let i = 0; i < n; i++) {
      const y = -d / 2 + (d * i) / n,
        j = v === 'ply' ? 0 : (P.rnd() - 0.5) * w * 0.05;
      P.box(-w / 2 + j, y, w * 0.97, (d / n) * 0.86, P.pick(c), 0, v === 'rebar');
      if (v === 'beam' && !P.lo)
        P.line([-w / 2 + j, y + (d / n) * 0.43, w * 0.47 + j, y + (d / n) * 0.43], '#4f2a1f', 1);
      if (v === 'tube' && !P.lo)
        P.line([-w / 2 + j, y + (d / n) * 0.25, w * 0.47 + j, y + (d / n) * 0.25], '#dfe5e6', 1);
    }
    if (v === 'ply') for (let i = 1; i < 4; i++) P.line([-w / 2, -d / 2 + (d * i) / 4, w * 0.47, -d / 2 + (d * i) / 4], '#8a6a3e', 1); // prettier-ignore
    if (v === 'rebar') P.line([-w * 0.25, -d / 2, -w * 0.25, d / 2, w * 0.25, -d / 2, w * 0.25, d / 2], '#c9ccc8', 1.2);
  },
  // IBC 噸桶：白色桶身外罩鐵籠
  ibc(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#d3d8d6', 0.05);
    P.line([-w * 0.25, -d / 2, -w * 0.25, d / 2, 0, -d / 2, 0, d / 2, w * 0.25, -d / 2, w * 0.25, d / 2, -w / 2, -d * 0.2, w / 2, -d * 0.2, -w / 2, d * 0.2, w / 2, d * 0.2], '#848d90', 1); // prettier-ignore
    P.dot(0, 0, w * 0.14, '#3f6b9c');
  },
  // 鋼瓶籠：一瓶瓶直立靠在一起
  cage(P, w, d, o) {
    P.box(-w / 2, -d / 2, w, d, '#5d6263', 0, 1);
    const s = 0.3 * P.M,
      nx = Math.max(1, Math.floor((w - 2) / s)),
      ny = Math.max(1, Math.floor((d - 2) / s)),
      c = o.cols || ['#b9bfc2', '#9aa3a7', '#7f9a78'];
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        if (P.rnd() < 0.08) continue;
        const x = -w / 2 + (w * (i + 0.5)) / nx,
          y = -d / 2 + (d * (j + 0.5)) / ny;
        P.dot(x, y, s * 0.45, P.pick(c));
        if (!P.lo) P.dot(x, y, s * 0.15, '#3c4043', 1);
      }
    P.g.strokeStyle = P.c('#d0a63a');
    P.g.lineWidth = 1.6;
    P.g.strokeRect(-w / 2, -d / 2, w, d);
  },
  // 舊家電：螢幕、主機、洗衣機
  ewst(P, w, d) {
    const k = P.rnd();
    P.box(-w / 2, -d / 2, w, d, k < 0.4 ? '#2e3338' : k < 0.7 ? '#c7cbc8' : '#9aa0a0', 0.04);
    if (k < 0.4) P.box(-w * 0.38, -d * 0.36, w * 0.76, d * 0.62, '#4f6f80', 0.02, 1);
    else if (k < 0.7) P.dot(0, 0, Math.min(w, d) * 0.3, '#3d474d');
    else
      for (let i = 0; i < 4; i++) P.line([-w * 0.3, d * (-0.3 + i * 0.2), w * 0.3, d * (-0.3 + i * 0.2)], '#4b5253', 1);
  },
  // 車站的圓柱
  dot(P, w) {
    P.dot(0, 0, w / 2, '#b9bcb8');
    P.dot(-w * 0.06, -w * 0.06, w * 0.34, '#d6d8d3', 1);
  },
  cone(P, w) {
    P.box(-w / 2, -w / 2, w, w, '#c9562e', 0.03, 1);
    P.dot(0, 0, w * 0.34, '#e8703a', 1);
    P.dot(0, 0, w * 0.22, '#eee8dc', 1);
    P.dot(0, 0, w * 0.1, '#e8703a', 1);
  },
  // 紐澤西護欄／活動圍籬
  barr(P, w, d, o) {
    const n = Math.max(2, Math.round(w / (0.4 * P.M)));
    for (let i = 0; i < n; i++)
      P.box(-w / 2 + (w * i) / n, -d / 2, w / n, d, i % 2 ? '#e4ddcc' : o.col || '#d8702f', 0, 1);
  },
  // 垃圾子車／鐵斗
  skip(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#4a6f58', 0.04);
    P.box(-w * 0.44, -d * 0.4, w * 0.88, d * 0.8, '#2c3a33', 0, 1);
    for (let i = 0; i < 14; i++) P.box(-w * 0.4 + P.rnd() * w * 0.66, -d * 0.36 + P.rnd() * d * 0.5, w * 0.13, d * 0.16, P.pick(['#8a7a5e', '#9a958a', '#6f4a3a', '#b0a890']), 0, 1); // prettier-ignore
  },
  mixer(P, w, d) {
    P.box(-w / 2, -d * 0.16, w, d * 0.32, '#3d4246', 0.03);
    P.dot(0, 0, w * 0.34, '#d0802e', 0, d * 0.4);
    P.dot(0, 0, w * 0.18, '#57534a', 1, d * 0.2);
  },
  porta(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#3f7f9a', 0.05);
    P.box(-w * 0.36, -d * 0.36, w * 0.72, d * 0.72, '#dfe6e6', 0.06);
    P.dot(0, -d * 0.1, w * 0.1, '#7f8a8c', 1);
  },
  // 鷹架：靠牆的樓板、踏板、立柱、斜撐與防塵網
  scaffold(P, w, d) {
    const M = P.M,
      n = Math.max(2, Math.round(w / (1.7 * M)));
    P.box(-w / 2, -d / 2, w, d * 0.42, '#77746c', 0); // 興建中的樓板
    const s = 0.55 * M;
    if (!P.lo) for (let x = -w / 2 + s; x < w / 2; x += s) P.line([x, -d / 2, x, -d * 0.1], '#6a5040', 1);
    for (let i = 0; i <= n; i++) P.box(-w / 2 + (w * i) / n - 0.2 * M, -d * 0.16, 0.4 * M, 0.4 * M, '#918d83', 0);
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + (w * i) / n;
        for (let p = 0; p < 2; p++) P.box(x + 1, d * (0.06 + j * 0.2) + p * 0.3 * M, w / n - 2, 0.27 * M, P.pick(['#b08f5c', '#9a7c4f', '#c0a06c']), 0); // prettier-ignore
      }
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w * i) / n;
      P.line([x, d * 0.02, x + w / n, d * 0.44], '#c9b23c', 1.4);
    }
    P.line([-w / 2, d * 0.02, w / 2, d * 0.02, -w / 2, d * 0.23, w / 2, d * 0.23, -w / 2, d * 0.44, w / 2, d * 0.44], '#b9c0c2', 2); // prettier-ignore
    for (let i = 0; i <= n; i++)
      for (const e of [0.02, 0.23, 0.44]) P.dot(-w / 2 + (w * i) / n, d * e, 0.1 * M, '#dfe4e4');
    P.g.fillStyle = 'rgba(70,130,85,.5)';
    P.g.fillRect(-w / 2, d * 0.46, w, d * 0.05);
  },
  // 一塊塊樓板與外露的鋼筋
  slab(P, w, d) {
    const g = P.g,
      a = (P.rnd() - 0.5) * 1.1;
    g.rotate(a);
    P.line([w * 0.42, -d * 0.3, w * 0.62, -d * 0.36, w * 0.42, 0, w * 0.64, d * 0.05, w * 0.4, d * 0.28, w * 0.6, d * 0.34], '#7d4c36', 1.3); // prettier-ignore
    g.beginPath();
    g.moveTo(-w * 0.5, -d * (0.3 + 0.2 * P.rnd()));
    g.lineTo(-w * 0.1, -d * 0.5);
    g.lineTo(w * 0.45, -d * (0.3 + 0.2 * P.rnd()));
    g.lineTo(w * (0.38 + 0.1 * P.rnd()), d * 0.4);
    g.lineTo(0, d * 0.5);
    g.lineTo(-w * 0.45, d * (0.2 + 0.25 * P.rnd()));
    g.closePath();
    g.fillStyle = P.c(P.pick(['#8f8a80', '#7f7b72', '#9a958a', '#87766a']));
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.45)';
    g.lineWidth = 1;
    g.stroke();
    P.line([-w * 0.3, -d * 0.2, 0, d * 0.05, 0, d * 0.05, w * 0.1, d * 0.4], '#55514a', 1);
  },
  // 倒下的吊臂：桁架與吊鉤
  boom(P, w, d) {
    const n = Math.max(6, Math.round(w / (0.8 * P.M)));
    P.line([-w / 2, -d / 2, w / 2, -d * 0.28, -w / 2, d / 2, w / 2, d * 0.28], '#e0a52e', 2.4);
    /** @type {number[]} */
    const z = [];
    for (let i = 0; i < n; i++) {
      const a = i / n,
        b = (i + 1) / n,
        q = (/** @type {number} */ u) => d * (0.5 - 0.22 * u);
      z.push(-w / 2 + w * a, (i % 2 ? 1 : -1) * q(a), -w / 2 + w * b, (i % 2 ? -1 : 1) * q(b));
    }
    P.line(z, '#c9912a', 1.4);
    P.line([w / 2, 0, w * 0.56, d * 0.5], '#c5cbcc', 1.2);
    P.dot(w * 0.56, d * 0.6, 0.16 * P.M, '#d8453a');
  },
  // 夜市攤：後面是貨與瓦斯，前面是檯面，上面半截遮陽棚
  mkstall(P, w, d, o) {
    const M = P.M,
      s = P.pick(['#c9473d', '#2f74a8', '#4f8f56', '#d0902f', '#8a4a86']),
      n = Math.max(4, Math.round(w / (0.3 * M)));
    P.box(-w / 2, -d * 0.1, w, d * 0.46, '#8b9193', 0.02);
    if (o.hot) {
      P.box(-w * 0.44, -d * 0.04, w * 0.42, d * 0.34, '#2e3134', 0.02);
      for (const e of [-0.34, -0.14]) {
        P.dot(w * e, d * 0.13, d * 0.14, '#4a4038');
        P.dot(w * e, d * 0.13, d * 0.1, P.pick(['#c07a2e', '#a8502a', '#d9b25a']), 1);
      }
      for (let i = 0; i < 4; i++) P.dot(w * (0.08 + i * 0.1), d * 0.12, d * 0.07, P.pick(['#e6e0d0', '#c9473d', '#7f9a4a']), 0); // prettier-ignore
    } else fnRow(P, -w * 0.46, w * 0.46, -d * 0.05, d * 0.36, FN_GOODS, 0.26);
    for (let i = 0; i < n; i++) P.box(-w / 2 + (w * i) / n, -d / 2, w / n + 0.5, d * 0.42, i % 2 ? '#e6e0d2' : s, 0, 1);
    P.g.fillStyle = 'rgba(0,0,0,.2)';
    P.g.fillRect(-w / 2, -d * 0.12, w, d * 0.05);
    if (!P.lo) for (let i = 0; i < 4; i++) P.dot(w * (-0.38 + i * 0.25), -d * 0.05, 0.07 * M, '#f0cf6a', 1); // 燈泡
  },
  // 路邊折疊桌與塑膠凳
  fold(P, w) {
    for (let i = 0; i < 4; i++) P.dot(Math.cos((i * TAU) / 4 + 0.5) * w * 0.62, Math.sin((i * TAU) / 4 + 0.5) * w * 0.62, w * 0.15, P.pick(['#c9473d', '#3f6fa8'])); // prettier-ignore
    P.box(-w * 0.38, -w * 0.38, w * 0.76, w * 0.76, '#c9c6bb', 0.03);
    if (!P.lo) for (let i = 0; i < 3; i++) P.dot((P.rnd() - 0.5) * w * 0.5, (P.rnd() - 0.5) * w * 0.5, w * 0.08, P.pick(['#eee8da', '#c07a3a'])); // prettier-ignore
  },
  // 活動舞台：木平台、桁架、喇叭、樂器
  bigstage(P, w, d) {
    const M = P.M;
    P.box(-w / 2, -d / 2, w, d, '#3a3540', 0);
    const s = 0.9 * M;
    for (let x = -w / 2 + s; x < w / 2; x += s) P.line([x, -d / 2, x, d / 2], '#2a2630', 1);
    P.box(-w * 0.4, -d * 0.48, w * 0.8, d * 0.07, '#7f4fa8', 0); // 背板
    for (const y of [-0.38, 0.4]) {
      P.line([-w / 2, d * y, w / 2, d * y, -w / 2, d * y + 0.25 * M, w / 2, d * y + 0.25 * M], '#aab2b6', 1.3);
      const n = Math.round(w / (0.4 * M));
      for (let i = 0; i < n; i++) P.line([-w / 2 + (w * i) / n, d * y, -w / 2 + (w * (i + 1)) / n, d * y + 0.25 * M], '#8a9296', 1); // prettier-ignore
    }
    for (let i = 0; i < 5; i++)
      P.dot(w * (-0.36 + i * 0.18), d * 0.44, 0.13 * M, ['#f0cf6a', '#e06a8a', '#6ab0e0'][i % 3]);
    for (const e of [-0.42, 0.42]) P.box(w * e - 0.3 * M, d * 0.18, 0.6 * M, 0.7 * M, '#15171a', 0.03);
    P.dot(-0.1 * M, -d * 0.12, 0.32 * M, '#b8453a');
    P.dot(0.3 * M, -d * 0.18, 0.2 * M, '#d9b25a');
    P.dot(-0.5 * M, -d * 0.18, 0.2 * M, '#d9b25a');
    P.box(w * 0.2, -d * 0.16, 0.9 * M, 0.32 * M, '#1d1f22', 0.02);
    P.box(w * 0.2, -d * 0.16 + 0.18 * M, 0.9 * M, 0.1 * M, '#e8e6de', 0, 1);
  },
  // 貨櫃頂：波浪鋼板、角件；o.v bess 儲能櫃
  cbox(P, w, d, o) {
    const M = P.M;
    P.box(-w / 2, -d / 2, w, d, o.col, 0);
    const s = Math.max(2.5, 0.3 * M);
    for (let x = -w / 2 + s; x < w / 2 - 2; x += s) {
      P.line([x, -d * 0.45, x, d * 0.45], '#16181a', 0.8);
      P.g.strokeStyle = 'rgba(255,255,255,.13)';
      P.g.beginPath();
      P.g.moveTo(x + 1.2, -d * 0.45);
      P.g.lineTo(x + 1.2, d * 0.45);
      P.g.stroke();
    }
    if (o.v === 'bess') {
      // 儲能櫃：頂上空調與洩壓口、側面櫃門
      for (const y of [-0.28, 0.24]) {
        P.box(-w * 0.28, d * y - w * 0.2, w * 0.56, w * 0.42, '#9aa5aa', 0.04);
        P.dot(0, d * y, w * 0.15, '#2f383d');
        P.line([-w * 0.12, d * y, w * 0.12, d * y, 0, d * y - w * 0.12, 0, d * y + w * 0.12], '#7f8a8f', 1);
      }
      P.box(-w * 0.2, -d * 0.03, w * 0.4, d * 0.06, '#d9b43a', 0);
    } else if (P.rnd() < 0.5) P.box(-w * 0.3, -d * 0.12, w * 0.6, d * 0.1, '#e6e2d6', 0, 1);
    for (const a of [-1, 1]) for (const b of [-1, 1]) P.box(a * (w / 2 - 0.12 * M) - 0.12 * M, b * (d / 2 - 0.12 * M) - 0.12 * M, 0.24 * M, 0.24 * M, '#2b2e30', 0, 1); // prettier-ignore
  },
  // 加油島：水泥島、兩台加油機、油槍與防撞柱
  isle(P, w, d) {
    const M = P.M;
    P.box(-w / 2, -d / 2, w, d, '#a9a69c', 0.25);
    const n = Math.round(d / (0.4 * M));
    for (let i = 0; i < n; i++) if (i % 2) for (const e of [0, 1]) P.box(e ? w * 0.43 : -w / 2, -d / 2 + (d * i) / n, w * 0.07, d / n, '#d9b43a', 0, 1); // prettier-ignore
    for (const y of [-0.24, 0.24]) {
      P.box(-w * 0.3, d * y - 0.4 * M, w * 0.6, 0.8 * M, '#c93a32', 0.05);
      P.box(-w * 0.2, d * y - 0.28 * M, w * 0.4, 0.56 * M, '#ece8de', 0.03);
      P.box(-w * 0.12, d * y - 0.14 * M, w * 0.24, 0.28 * M, '#33424a', 0, 1);
      for (const e of [-1, 1]) {
        P.g.strokeStyle = P.c('#1c1d1f');
        P.g.lineWidth = 1.6;
        P.g.beginPath();
        P.g.moveTo(e * w * 0.3, d * y - 0.2 * M);
        P.g.quadraticCurveTo(e * w * 0.56, d * y, e * w * 0.32, d * y + 0.25 * M);
        P.g.stroke();
      }
    }
    for (const y of [-0.45, 0.45]) P.dot(0, d * y, 0.13 * M, '#e0b32e');
    P.box(-0.35 * M, -0.2 * M, 0.7 * M, 0.4 * M, '#8d979b', 0.03); // 雨棚柱
  },
  // 地下油槽的注油口：黃框、蓋子
  cap(P, w, d, o) {
    P.box(-w / 2, -d / 2, w, d, '#57554e', 0.03);
    P.dot(0, 0, w * 0.36, '#2f3234');
    P.dot(0, 0, w * 0.28, o.col || '#c9473d');
    P.box(-w * 0.16, -w * 0.05, w * 0.32, w * 0.1, '#e6e2d6', 0, 1);
  },
  hatchbox(P, w, d) {
    const g = P.g;
    g.strokeStyle = P.c('#d9b43a');
    g.lineWidth = Math.max(1.2, 0.12 * P.M);
    g.strokeRect(-w / 2, -d / 2, w, d);
    g.save();
    g.beginPath();
    g.rect(-w / 2, -d / 2, w, d);
    g.clip();
    g.globalAlpha *= 0.35;
    g.beginPath();
    for (let k = -d; k < w; k += 0.7 * P.M) {
      g.moveTo(-w / 2 + k, d / 2);
      g.lineTo(-w / 2 + k + d, -d / 2);
    }
    g.stroke();
    g.restore();
  },
  // 停車格線
  bays(P, w, d, o) {
    /** @type {number[]} */
    const p = [];
    for (let i = 0; i <= o.n; i++) p.push(-w / 2 + (w * i) / o.n, -d / 2, -w / 2 + (w * i) / o.n, d / 2);
    P.line(p.concat([-w / 2, -d / 2, w / 2, -d / 2]), '#b9b6aa', 1.4);
  },
  // 圓頂帳與天幕
  tent(P, w, d, o) {
    const g = P.g,
      c = P.c(o.col),
      q = w / 2,
      e = d / 2;
    P.box(-q * 1.12, -e * 1.1, q * 2.24, e * 2.2, '#3a4046', 0.05, 1); // 地布
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(-q, -e);
    g.quadraticCurveTo(0, -e * 0.8, q, -e);
    g.quadraticCurveTo(q * 0.84, 0, q, e);
    g.quadraticCurveTo(0, e * 0.8, -q, e);
    g.quadraticCurveTo(-q * 0.84, 0, -q, -e);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.2)';
    g.beginPath();
    g.moveTo(-q, -e);
    g.quadraticCurveTo(0, -e * 0.8, q, -e);
    g.lineTo(0, 0);
    g.fill();
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.beginPath();
    g.moveTo(q, e);
    g.quadraticCurveTo(0, e * 0.8, -q, e);
    g.lineTo(0, 0);
    g.fill();
    P.line([-q, -e, q, e, q, -e, -q, e], '#e9e6dc', 1.2);
    P.box(-q * 0.24, e * 0.52, q * 0.48, e * 0.38, '#23282c', 0.05, 1);
    P.line([-q, -e, -q * 1.3, -e * 1.3, q, -e, q * 1.3, -e * 1.3, -q, e, -q * 1.3, e * 1.3, q, e, q * 1.3, e * 1.3], '#c9c4b4', 0.8); // prettier-ignore
  },
  tarp(P, w, d, o) {
    P.box(-w / 2, -d / 2, w, d, o.col || '#b7a37a', 0.05);
    P.line([-w / 2, -d / 2, w / 2, d / 2, w / 2, -d / 2, -w / 2, d / 2], '#8a7a58', 1);
    for (const a of [-1, 1]) for (const b of [-1, 1]) P.dot((a * w) / 2, (b * d) / 2, 0.07 * P.M, '#dcdcd6', 1);
  },
  camp(P, w) {
    // 營火圈與折疊椅
    for (let i = 0; i < 8; i++)
      P.dot(Math.cos(i * 0.785) * w * 0.28, Math.sin(i * 0.785) * w * 0.28, w * 0.09, '#77736a');
    P.dot(0, 0, w * 0.2, '#1e1a17', 1);
    P.line([-w * 0.14, -w * 0.05, w * 0.14, w * 0.06, -w * 0.08, w * 0.12, w * 0.07, -w * 0.13], '#6a4a30', 2.4);
  },
  // 大型滾輪機（絞夾現場的機台）
  roller(P, w, d) {
    const M = P.M;
    P.box(-w / 2, -d / 2, w, d, '#4f6f7a', 0.04);
    P.box(-w * 0.45, -d * 0.36, w * 0.74, d * 0.72, '#23292d', 0.02);
    const n = 4;
    for (let i = 0; i < n; i++) {
      const y = -d * 0.34 + (d * 0.68 * i) / n;
      P.box(-w * 0.43, y + 1, w * 0.7, (d * 0.68) / n - 2, '#a5afb3', 0.08);
      P.g.fillStyle = 'rgba(255,255,255,.22)';
      P.g.fillRect(-w * 0.42, y + (d * 0.68 * 0.25) / n, w * 0.68, (d * 0.68 * 0.16) / n);
    }
    P.box(w * 0.33, -d * 0.4, w * 0.14, d * 0.5, '#c9cdca', 0.02);
    P.dot(w * 0.4, -d * 0.28, 0.1 * M, '#5fc07a', 1);
    P.dot(w * 0.4, -d * 0.1, 0.14 * M, '#d9453a');
    for (let i = 0; i < 8; i++)
      P.box(-w / 2 + (w * i) / 8, d * 0.43, w / 8, d * 0.07, i % 2 ? '#22262a' : '#e0b32e', 0, 1);
  },
});
