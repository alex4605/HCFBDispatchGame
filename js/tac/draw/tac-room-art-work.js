// 室內陳設的家具畫法：辦公、醫療、教室、商店、市場、倉庫、工廠與機房；住家的在 tac-room-art.js
'use strict';

const FN_GOODS = ['#c9503f', '#e0b548', '#4f8fb5', '#6aa35a', '#d9d4c6', '#8c64a0', '#d98648', '#3f5f86'];
const FN_CARTON = ['#b08a5a', '#a37c4e', '#bf9b6c', '#96724a'];

/** 一只紙箱 @param {FnPen} P @param {number} x @param {number} y @param {number} s */
function fnCarton(P, x, y, s) {
  P.box(x - s / 2, y - s / 2, s, s, P.pick(FN_CARTON), 0);
  if (!P.lo) P.box(x - s / 2, y - s * 0.07, s, s * 0.14, '#d8c296', 0, 1);
}

Object.assign(FN_ART, {
  // 辦公隔間：L 型屏風、桌面、螢幕與椅子
  cube(P, w, d, o) {
    const M = P.M;
    P.box(-w / 2, -d / 2, w, d * 0.5, o.top || '#b5a58c', 0.02);
    P.box(-w / 2, -d / 2, w, d * 0.07, o.col || '#5f7f8c', 0, 1);
    P.box(-w / 2, -d / 2, w * 0.05, d * 0.62, o.col || '#5f7f8c', 0, 1);
    P.box(-w * 0.2, -d * 0.4, w * 0.4, d * 0.08, '#1f2429');
    P.box(-w * 0.18, -d * 0.32, w * 0.36, d * 0.04, '#73b0d2', 0, 1);
    if (!P.lo) {
      P.box(-w * 0.15, -d * 0.2, w * 0.3, d * 0.1, '#d5d8da', 0.02, 1);
      if (P.rnd() < 0.7) P.box(w * 0.26, -d * 0.36, w * 0.16, d * 0.22, '#efeadd', 0, 1);
      if (P.rnd() < 0.5) P.dot(-w * 0.33, -d * 0.15, 0.045 * M, '#c9564a', 1);
    }
    if (o.chair !== 0)
      fnChair(P, (P.rnd() - 0.5) * w * 0.25, d * 0.22, Math.PI + (P.rnd() - 0.5) * 0.9, '#3f4750', 0.44);
  },
  file(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, P.pick(['#8c959a', '#a7a89c', '#77848c']), 0);
    const n = Math.max(1, Math.round(w / (0.45 * P.M)));
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w * i) / n;
      P.line([x, -d / 2, x, d / 2], '#4f585d', 1);
      P.box(x + (w / n) * 0.35, d * 0.34, (w / n) * 0.3, d * 0.1, '#3c4448', 0, 1);
    }
    if (!P.lo && P.rnd() < 0.6) P.box(-w * 0.3, -d * 0.3, w * 0.3, d * 0.45, '#e6e0d0', 0, 1);
  },
  copier(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#cfd2d1', 0.03);
    P.box(-w * 0.38, -d * 0.36, w * 0.55, d * 0.5, '#4a5459', 0.02);
    P.box(w * 0.24, -d * 0.3, w * 0.18, d * 0.22, '#6fb0d0', 0, 1);
    P.box(-w * 0.35, d * 0.26, w * 0.7, d * 0.14, '#f0ece0', 0, 1);
  },
  meet(P, w, d) {
    const M = P.M,
      n = Math.max(2, Math.floor(w / (0.7 * M)));
    for (let i = 0; i < n; i++)
      for (const e of [-1, 1]) fnChair(P, ((i + 0.5) / n - 0.5) * w * 0.92, e * (d / 2 - 0.2 * M), e > 0 ? Math.PI : 0, '#454d57', 0.42); // prettier-ignore
    P.box(-w / 2, -d / 2 + 0.34 * M, w, d - 0.68 * M, '#8c6844', 0.2);
    if (P.lo) return;
    for (let i = 0; i < n; i++)
      if (P.rnd() < 0.6) P.box(((i + 0.5) / n - 0.5) * w * 0.9 - 0.1 * M, (i % 2 ? 0.08 : -0.16) * d, 0.2 * M, 0.14 * M, '#ece8dc', 0, 1); // prettier-ignore
  },
  board(P, w, d, o) {
    P.box(-w / 2, -d / 2, w, d, o.col || '#dfe4e4', 0);
  },
  vend(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, P.pick(['#c23f3a', '#2f6fa8', '#d6d9d8']), 0.02);
    fnRow(P, -w * 0.42, w * 0.42, d * 0.2, d * 0.24, FN_GOODS, 0.09);
  },
  water(P, w) {
    P.box(-w / 2, -w / 2, w, w, '#d4dadb', 0.03);
    P.dot(0, -w * 0.05, w * 0.32, '#7fb7d6');
  },
  // 醫院與養護床：白床單、床欄、點滴架與床頭櫃
  hbed(P, w, d, o) {
    const M = P.M;
    P.box(-w / 2, -d / 2, w, d, '#a9b3b8', 0.05);
    P.box(-w / 2, -d / 2, w, d * 0.05, '#6c8a94', 0, 1);
    P.box(-w * 0.44, -d * 0.44, w * 0.88, d * 0.9, '#e3e6e3', 0.05);
    fnBedding(P, w * 0.94, d * 0.96, 1, o.col || P.pick(['#8fb6b4', '#9fb3cf', '#b9c9a8', '#d3c6a8']));
    P.line([-w / 2, -d * 0.25, -w / 2, d * 0.12, w / 2, -d * 0.25, w / 2, d * 0.12], '#dfe5e7', 2);
    if (P.lo || !o.iv) return;
    P.line([w * 0.62, -d * 0.44, w * 0.62, -d * 0.3, w * 0.55, -d * 0.37, w * 0.69, -d * 0.37], '#cfd6d8', 1.5);
    P.dot(w * 0.66, -d * 0.42, 0.06 * M, '#cfe5ec');
    P.box(-w * 0.78, -d * 0.48, 0.22 * M, 0.2 * M, '#26343a', 0.02);
    P.line([-w * 0.76, -d * 0.43, -w * 0.64, -d * 0.43], '#57d08a', 1.2);
  },
  // 床與床之間的拉簾
  curtain(P, w, d) {
    const g = P.g,
      n = Math.max(4, Math.round(w / (0.16 * P.M)));
    g.strokeStyle = P.c('#8fc0bd');
    g.lineWidth = Math.max(1.5, d * 0.6);
    g.beginPath();
    g.moveTo(-w / 2, 0);
    for (let i = 1; i <= n; i++) g.lineTo(-w / 2 + (w * i) / n, (i % 2 ? 0.25 : -0.25) * d);
    g.stroke();
  },
  exam(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#5f8f94', 0.05);
    P.box(-w * 0.3, -d / 2, w * 0.6, d, '#eef0ec', 0, 1);
    P.box(-w * 0.36, -d * 0.46, w * 0.72, d * 0.16, '#dfe5e2', 0.06);
  },
  cart(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#c5ced1', 0.03);
    fnRow(P, -w * 0.4, w * 0.4, -d * 0.3, d * 0.55, ['#d9534a', '#e8e4d8', '#5f9fc2', '#e3c35a'], 0.09);
  },
  wchair(P, w, d) {
    P.line([-w * 0.45, -d * 0.35, -w * 0.45, d * 0.25, w * 0.45, -d * 0.35, w * 0.45, d * 0.25], '#23282c', 2.5);
    P.box(-w * 0.34, -d * 0.4, w * 0.68, d * 0.62, '#37507a', 0.04);
    P.line([-w * 0.2, d * 0.22, -w * 0.2, d * 0.48, w * 0.2, d * 0.22, w * 0.2, d * 0.48], '#aeb6ba', 2);
  },
  // 護理站、服務台、櫃檯：長桌面上有螢幕
  front(P, w, d, o) {
    const M = P.M,
      n = o.n || Math.max(1, Math.floor(w / (1.3 * M)));
    P.box(-w / 2, -d / 2, w, d, o.col || '#8a6a48', 0.05);
    P.box(-w / 2, d * 0.18, w, d * 0.32, o.edge || '#d8d2c2', 0.05);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * w * 0.88;
      P.box(x - 0.2 * M, -d * 0.12, 0.4 * M, 0.08 * M, '#1f2429');
      P.box(x - 0.18 * M, -d * 0.12 - 0.05 * M, 0.36 * M, 0.05 * M, '#73b0d2', 0, 1);
      if (!P.lo) fnChair(P, x, -d / 2 - 0.16 * M, 0, '#454d57', 0.38);
    }
  },
  // 候診椅、等候區的連排椅
  seats(P, w, d, o) {
    const n = Math.max(2, Math.round(w / (0.5 * P.M))),
      c = o.col || '#4f7f9c';
    P.line([-w / 2, 0, w / 2, 0], '#8f989d', 2);
    for (let i = 0; i < n; i++) {
      P.box(-w / 2 + (w * i) / n + 1, -d * 0.4, w / n - 2, d * 0.8, c, 0.07);
      P.box(-w / 2 + (w * i) / n + 1, -d * 0.45, w / n - 2, d * 0.2, '#2f4f63', 0.05, 1);
    }
  },
  // 課桌椅
  school(P, w, d) {
    P.box(-w / 2, -d / 2, w, d * 0.5, '#b08a5c', 0.02);
    if (!P.lo && P.rnd() < 0.5)
      P.box(-w * 0.2, -d * 0.42, w * 0.3, d * 0.26, P.pick(['#e8e3d4', '#6fa0c4', '#d98a6a']), 0, 1);
    fnChair(P, 0, d * 0.24, Math.PI, P.pick(['#4f7f9c', '#4f7f9c', '#5c8f78']), 0.34);
  },
  lecture(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#8a6238', 0.03);
    P.box(-w * 0.2, -d * 0.25, w * 0.4, d * 0.5, '#e9e4d6', 0, 1);
  },
  // 賣場貨架：兩面都是商品
  gondola(P, w, d, o) {
    const c = o.cols || FN_GOODS;
    P.box(-w / 2, -d / 2, w, d, '#9aa0a0', 0);
    fnRow(P, -w * 0.49, w * 0.49, -d * 0.45, d * 0.4, c, 0.17);
    fnRow(P, -w * 0.49, w * 0.49, d * 0.07, d * 0.4, c, 0.17);
    P.box(-w / 2, -d * 0.05, w, d * 0.1, '#e2e2da', 0, 1);
  },
  // 靠牆的單面貨架
  shelf(P, w, d, o) {
    P.box(-w / 2, -d / 2, w, d, o.fr || '#7d8588', 0);
    fnRow(P, -w * 0.48, w * 0.48, -d * 0.38, d * 0.76, o.cols || FN_GOODS, o.st || 0.18);
  },
  chiller(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#d3dde0', 0.02);
    P.box(-w * 0.48, -d * 0.2, w * 0.96, d * 0.6, '#8fc4d6', 0, 1);
    fnRow(P, -w * 0.47, w * 0.47, -d * 0.12, d * 0.42, ['#e9eef0', '#6fb5d0', '#e8c65a', '#d9665a', '#7fb36a'], 0.11);
    for (let x = -w / 2 + 0.7 * P.M; x < w / 2 - 0.3 * P.M; x += 0.7 * P.M)
      P.line([x, -d * 0.2, x, d * 0.4], '#eef4f5', 1.5);
  },
  cashier(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#6f7b82', 0.03);
    P.box(-w * 0.05, -d * 0.32, w * 0.5, d * 0.62, '#23282c', 0, 1);
    P.box(-w * 0.42, -d * 0.35, w * 0.26, d * 0.5, '#d8dcdc', 0.02);
    P.box(-w * 0.38, -d * 0.28, w * 0.18, d * 0.16, '#6fb0d0', 0, 1);
  },
  // 市場攤位：vt 蔬果、ft 水果、fs 魚、mt 肉、cl 衣服、ck 熟食
  stall(P, w, d, o) {
    const M = P.M,
      k = o.v || P.pick(['vt', 'ft', 'fs', 'mt', 'cl', 'ck']);
    P.box(-w / 2, -d / 2, w, d, k === 'fs' ? '#b9c7cc' : k === 'mt' ? '#c9b9ae' : '#8a6a46', 0.02);
    const cols = {
      vt: ['#5d8f3f', '#7fa84a', '#3f7038', '#d9733a', '#e6e2c8'],
      ft: ['#d9483a', '#e8a33a', '#e6d04a', '#8a4a86', '#7fb04a'],
      fs: ['#9fb2bc', '#7d93a0', '#c9d4d8', '#d98a7a'],
      mt: ['#b8453f', '#d0756a', '#e3c9b8', '#9c3430'],
      cl: FN_CLOTH,
      ck: ['#b8692f', '#d9a34a', '#8a4526', '#e0c99a', '#6f8f45'],
    }[/** @type {'vt'} */ (k)];
    const nx = Math.max(2, Math.round(w / (0.42 * M))),
      ny = k === 'cl' ? 1 : 2,
      cw = (w * 0.94) / nx,
      cd = (d * 0.84) / ny;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const x = -w * 0.47 + i * cw,
          y = -d * 0.42 + j * cd,
          c = P.pick(cols);
        P.box(x + 1, y + 1, cw - 2, cd - 2, c, 0.03, k === 'fs' || k === 'mt');
        if (P.lo) continue;
        const q = cw * 0.13,
          lt = k === 'fs' ? '#e3ebee' : k === 'mt' ? '#e8b0a4' : '#ffffff';
        P.g.fillStyle = P.c(lt);
        P.g.globalAlpha *= 0.28;
        for (let m = 0; m < 4; m++) {
          P.g.beginPath();
          P.g.ellipse(
            x + cw * (0.25 + (m % 2) * 0.5),
            y + cd * (m < 2 ? 0.3 : 0.7),
            q * (k === 'fs' ? 1.9 : 1),
            q,
            0.3,
            0,
            TAU,
          );
          P.g.fill();
        }
        P.g.globalAlpha /= 0.28;
      }
    // 遮陽棚的前緣
    const n = Math.round(w / (0.22 * M)),
      s = P.pick(['#c9473d', '#3f7fa8', '#4f8f56', '#d09a35']);
    for (let i = 0; i < n; i++) P.box(-w / 2 + (w * i) / n, d * 0.43, w / n, d * 0.1, i % 2 ? '#e8e4d8' : s, 0, 1);
  },
  rackcl(P, w, d) {
    FN_ART.rackcloth(P, w, d, {});
  },
  carton(P, w, d) {
    const n = Math.max(1, Math.round((w * d) / (0.2 * P.M * P.M)));
    fnCarton(P, 0, 0, Math.min(w, d));
    for (let i = 1; i < Math.min(n, 4); i++) fnCarton(P, (P.rnd() - 0.5) * w * 0.6, (P.rnd() - 0.5) * d * 0.6, Math.min(w, d) * (0.45 + P.rnd() * 0.2)); // prettier-ignore
  },
  // 棧板上堆貨，有的包了收縮膜
  pallet(P, w, d, o) {
    for (let i = 0; i < 5; i++) P.box(-w / 2, -d / 2 + (d * i) / 5, w, d * 0.13, '#a07a4c', 0, 1);
    const k = o.v || P.pick(['box', 'box', 'sack', 'wrap', 'empty']);
    if (k === 'empty') return;
    if (k === 'drum') {
      for (let i = 0; i < 4; i++)
        P.dot(
          (i % 2 ? 0.23 : -0.23) * w,
          (i < 2 ? -0.23 : 0.23) * d,
          w * 0.22,
          P.pick(['#3f6b9c', '#a8452f', '#c9a02e']),
        );
      return;
    }
    if (k === 'joss') {
      // 一疊疊金紙
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) P.box(-w * 0.46 + i * w * 0.23, -d * 0.46 + j * d * 0.31, w * 0.22, d * 0.3, P.pick(['#d9a63a', '#e3c46a', '#c9402f']), 0); // prettier-ignore
      return;
    }
    if (k === 'sack') {
      const c = P.pick(['#d9d2bd', '#b9a98a', '#c9cdd0']);
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 3; j++)
          P.box(-w * 0.45 + i * w * 0.46, -d * 0.45 + j * d * 0.3, w * 0.44, d * 0.29, c, 0.08);
      return;
    }
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++)
        P.box(-w * 0.44 + i * w * 0.295, -d * 0.44 + j * d * 0.44, w * 0.29, d * 0.43, P.pick(FN_CARTON), 0);
    if (k === 'wrap') {
      P.g.fillStyle = 'rgba(200,225,235,.28)';
      P.g.fillRect(-w * 0.46, -d * 0.46, w * 0.92, d * 0.92);
      P.line([-w * 0.4, d * 0.3, w * 0.1, -d * 0.4, 0, d * 0.4, w * 0.4, -d * 0.2], '#e6f0f3', 1);
    }
  },
  // 重型料架：藍柱橘樑，架上是棧板貨
  rack(P, w, d) {
    const M = P.M,
      n = Math.max(1, Math.round(w / (1.1 * M)));
    P.box(-w / 2, -d / 2, w, d, '#4d4f50', 0, 1);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w * i) / n;
      if (P.rnd() < 0.86) {
        const a = P.rnd();
        for (let j = 0; j < 2; j++) P.box(x + (w / n) * (0.07 + j * 0.44), -d * 0.4, (w / n) * 0.42, d * 0.8, a < 0.6 ? P.pick(FN_CARTON) : P.pick(['#6f8fa3', '#d2cdbc', '#7f9a72']), 0.02); // prettier-ignore
      }
    }
    P.line([-w / 2, -d / 2, w / 2, -d / 2, -w / 2, d / 2, w / 2, d / 2], '#d9772e', 2.5);
    for (let i = 0; i <= n; i++) P.box(-w / 2 + (w * i) / n - 1.5, -d / 2 - 1, 3, d + 2, '#2f5f9c', 0, 1);
  },
  fork(P, w, d) {
    P.box(-w * 0.38, -d * 0.08, w * 0.76, d * 0.56, '#e0a62e', 0.06);
    P.box(-w * 0.28, d * 0.02, w * 0.56, d * 0.26, '#2b2f33', 0.03);
    P.box(-w * 0.4, -d * 0.14, w * 0.8, d * 0.07, '#3a3f44', 0, 1);
    P.line([-w * 0.2, -d * 0.14, -w * 0.2, -d * 0.5, w * 0.2, -d * 0.14, w * 0.2, -d * 0.5], '#9aa2a7', 3);
  },
  // 工具機：機身、加工區玻璃、控制面板
  cnc(P, w, d) {
    const c = P.pick(['#c6cdc9', '#8fa9a0', '#9aaab5']);
    P.box(-w / 2, -d / 2, w, d, c, 0.04);
    P.box(-w * 0.34, -d * 0.1, w * 0.5, d * 0.44, '#39464d', 0.03);
    P.box(-w * 0.28, 0, w * 0.38, d * 0.22, '#7fa9ba', 0, 1);
    P.box(w * 0.24, d * 0.05, w * 0.18, d * 0.3, '#2a3036', 0.02);
    P.box(w * 0.27, d * 0.1, w * 0.12, d * 0.1, '#6fc08a', 0, 1);
    P.box(-w * 0.42, -d * 0.42, w * 0.5, d * 0.18, '#727d82', 0.02);
    P.dot(w * 0.4, -d * 0.36, 0.06 * P.M, '#e0a62e', 1);
  },
  lathe(P, w, d) {
    P.box(-w / 2, -d * 0.35, w, d * 0.7, '#4f7568', 0.03);
    P.box(-w / 2, -d / 2, w * 0.3, d, '#5f8a7a', 0.03);
    P.dot(-w * 0.15, 0, d * 0.22, '#b9c2c4');
    P.line([-w * 0.1, 0, w * 0.4, 0], '#d5dbdc', 3);
    P.box(w * 0.28, -d * 0.3, w * 0.14, d * 0.6, '#5f8a7a', 0.02);
  },
  press(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#4a6a86', 0.03);
    P.box(-w * 0.3, -d * 0.2, w * 0.6, d * 0.5, '#2c343b', 0.02);
    P.dot(0, -d * 0.3, w * 0.16, '#9fb0bb');
    for (let i = 0; i < 5; i++)
      P.box(-w / 2 + (w * i) / 5, d * 0.4, w / 5, d * 0.1, i % 2 ? '#22262a' : '#e0b32e', 0, 1);
  },
  // 輸送帶：滾筒與成品
  conv(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#8d979c', 0.02);
    P.box(-w / 2, -d * 0.34, w, d * 0.68, '#2f3438', 0, 1);
    const s = 0.16 * P.M;
    if (!P.lo) for (let x = -w / 2 + s; x < w / 2; x += s) P.line([x, -d * 0.34, x, d * 0.34], '#4b5359', 1);
    for (let x = -w * 0.44; x < w * 0.44; x += 0.55 * P.M)
      if (P.rnd() < 0.75) P.box(x, -d * 0.22, 0.3 * P.M, d * 0.44, P.pick(FN_CARTON.concat('#6fa0bf')), 0.02);
  },
  bench(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#7f6a4c', 0.02);
    P.box(-w / 2, -d / 2, w, d * 0.14, '#3e464c', 0, 1);
    P.box(-w * 0.4, -d * 0.15, w * 0.16, d * 0.4, '#3f6f9a', 0.03); // 虎鉗
    fnRow(P, -w * 0.15, w * 0.45, -d * 0.2, d * 0.5, ['#c9473d', '#9aa4a8', '#e0b32e', '#4a5258'], 0.14);
  },
  toolbox(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#b83c34', 0.03);
    P.box(-w * 0.44, -d * 0.36, w * 0.88, d * 0.5, '#8c2c28', 0.02, 1);
    P.line([-w * 0.3, d * 0.3, w * 0.3, d * 0.3], '#d9dde0', 2);
  },
  drum(P, w, d, o) {
    const c = o.col || P.pick(['#3f6b9c', '#3f6b9c', '#a8452f', '#5a6b4a', '#c9a02e']);
    P.dot(0, 0, w / 2, c);
    P.dot(0, 0, w * 0.4, c);
    P.dot(w * 0.17, -w * 0.12, w * 0.07, '#22262a', 1);
  },
  tank(P, w, d, o) {
    P.dot(0, 0, w / 2, o.col || '#a9b4b8', 0, d / 2);
    P.dot(-w * 0.08, -d * 0.08, w * 0.3, '#c7d0d3', 1, d * 0.3);
    P.dot(0, 0, Math.min(w, d) * 0.11, '#5c676c');
  },
  // 配電盤
  panel(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#a3aba6', 0);
    const n = Math.max(1, Math.round(w / (0.6 * P.M)));
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w * (i + 0.5)) / n;
      P.line([x - w / n / 2, -d / 2, x - w / n / 2, d / 2], '#525b58', 1);
      if (P.lo) continue;
      P.dot(x - 0.1 * P.M, d * 0.3, 0.04 * P.M, '#d9453a', 1);
      P.dot(x, d * 0.3, 0.04 * P.M, '#57b872', 1);
      P.box(x - 0.14 * P.M, -d * 0.3, 0.28 * P.M, d * 0.35, '#e3c23e', 0, 1);
    }
  },
  gen(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#d0a23a', 0.03);
    P.box(-w * 0.44, -d * 0.36, w * 0.5, d * 0.72, '#5b6469', 0.03);
    for (let i = 0; i < 5; i++)
      P.line([-w * 0.4 + i * w * 0.1, -d * 0.3, -w * 0.4 + i * w * 0.1, d * 0.3], '#2e3438', 1.5);
    P.box(w * 0.14, -d * 0.3, w * 0.28, d * 0.6, '#8a9297', 0.02);
    P.dot(w * 0.28, 0, d * 0.16, '#33393d');
  },
  pump(P, w, d) {
    P.box(-w / 2, -d * 0.35, w, d * 0.7, '#4a5157', 0.02);
    P.dot(-w * 0.24, 0, d * 0.34, '#c03f36');
    P.box(-w * 0.05, -d * 0.24, w * 0.48, d * 0.48, '#3f6fa0', 0.05);
    P.line([-w * 0.24, -d * 0.34, -w * 0.24, -d / 2], '#c03f36', 4);
  },
  pipe(P, w, d, o) {
    P.box(-w / 2, -d * 0.3, w, d * 0.6, o.col || '#b8473c', 0, 1);
    P.g.fillStyle = 'rgba(255,255,255,.18)';
    P.g.fillRect(-w / 2, -d * 0.2, w, d * 0.12);
    for (let x = -w / 2; x < w / 2; x += 1.2 * P.M) P.box(x, -d / 2, 0.1 * P.M, d, '#6d7579', 0, 1);
  },
  // 機櫃：正面一排燈號
  srv(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#23282e', 0.01);
    const n = Math.max(1, Math.round(w / (0.6 * P.M)));
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (w * i) / n;
      P.line([x, -d / 2, x, d / 2], '#47525c', 1);
      for (let j = 0; j < (P.lo ? 1 : 4); j++) P.box(x + (w / n) * (0.16 + j * 0.18), d * 0.33, (w / n) * 0.09, d * 0.1, P.pick(['#4fd08a', '#4fd08a', '#4fa8e0', '#e0a63a']), 0, 1); // prettier-ignore
    }
  },
  line(P, w, d, o) {
    P.box(-w / 2, -d / 2, w, d, o.col || '#c9a63a', 0, 1);
  },
  bike(P, w, d) {
    const g = P.g;
    g.strokeStyle = P.c('#2b2f33');
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -d / 2);
    g.lineTo(0, -d * 0.12);
    g.moveTo(0, d * 0.12);
    g.lineTo(0, d / 2);
    g.stroke();
    P.line([0, -d * 0.3, 0, d * 0.28], P.pick(['#c9473d', '#3f7fa8', '#5f9f5a']), 2);
    P.line([-w * 0.45, -d * 0.24, w * 0.45, -d * 0.24], '#c5cbce', 1.5);
    P.dot(0, d * 0.16, w * 0.14, '#3a3330', 1, d * 0.07);
  },
  mailbox(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#9aa3a6', 0);
    const n = Math.max(3, Math.round(w / (0.22 * P.M)));
    for (let i = 1; i < n; i++) P.line([-w / 2 + (w * i) / n, -d / 2, -w / 2 + (w * i) / n, d / 2], '#4c5558', 1);
  },
  stage(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#7a5334', 0.03);
    for (let i = 1; i < 6; i++) P.line([-w / 2, -d / 2 + (d * i) / 6, w / 2, -d / 2 + (d * i) / 6], '#5a3c24', 1);
  },
  lockers(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#6f8a92', 0);
    for (let x = -w / 2; x < w / 2; x += 0.35 * P.M) P.box(x, d * 0.2, 0.3 * P.M, d * 0.3, '#8fa9b0', 0);
  },
});
