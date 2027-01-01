// 室內陳設的家具畫法：住家（臥室、客廳、廚房、浴室、神明廳）。公司與店面的接在 tac-room-art-work.js
'use strict';

const FN_WOOD = ['#8a6340', '#9c7549', '#6f4c30', '#a98a5e', '#7d5f45', '#b39a78'];
const FN_CLOTH = ['#5f7896', '#8d5b5b', '#6c8467', '#8a7aa0', '#b0966a', '#56868a', '#a46f4e', '#767c86'];
const FN_SOFA = ['#6d7480', '#8b6a4c', '#4f6a5e', '#7b4f46', '#93897a', '#4d5f7c', '#a08a68'];

/** 一本書、一個罐子那樣的小東西排成一列 @param {FnPen} P @param {number} x0 @param {number} x1 @param {number} y @param {number} h @param {string[]} cols @param {number} [st] 每件寬（公尺） */
function fnRow(P, x0, x1, y, h, cols, st = 0.12) {
  if (P.lo) {
    P.box(x0, y, x1 - x0, h, cols[0], 0, 1);
    return;
  }
  const s = st * P.M;
  for (let x = x0; x < x1 - s * 0.5;) {
    const w = s * (0.7 + P.rnd() * 0.7);
    if (P.rnd() < 0.9) P.box(x, y + h * P.rnd() * 0.2, Math.min(w, x1 - x) * 0.9, h * 0.8, P.pick(cols), 0, 1);
    x += w;
  }
}
/** 椅子：坐墊加椅背，椅背在 -y @param {FnPen} P @param {number} x @param {number} y @param {number} a 轉角 @param {string} col @param {number} [s] */
function fnChair(P, x, y, a, col, s = 0.42) {
  const g = P.g,
    q = s * P.M;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  P.box(-q / 2, -q / 2, q, q, col, 0.07);
  P.box(-q / 2, -q / 2 - q * 0.04, q, q * 0.22, '#3b3632', 0.04, 1);
  g.restore();
}
/** 盆栽 @param {FnPen} P @param {number} q 半徑 @param {number} [x] @param {number} [y] */
function fnPlant(P, q, x = 0, y = 0) {
  const g = P.g;
  P.dot(x, y, q * 0.5, '#8c5a3c');
  if (P.b > 0.6) return;
  const n = P.lo ? 5 : 9,
    c = P.pick(['#3f7a45', '#4f8a3f', '#37694a', '#5f8f4a']);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + P.rnd() * 0.5,
      l = q * (0.75 + P.rnd() * 0.35);
    g.fillStyle = P.c(i % 2 ? c : '#2f5f38');
    g.beginPath();
    g.ellipse(x + Math.cos(a) * l * 0.55, y + Math.sin(a) * l * 0.55, l * 0.5, q * 0.2, a, 0, TAU);
    g.fill();
  }
}
/** 枕頭與棉被 @param {FnPen} P @param {number} w @param {number} d @param {number} n 幾個枕頭 @param {string} col */
function fnBedding(P, w, d, n, col) {
  const M = P.M,
    pw = Math.min(0.6 * M, (w * 0.86) / n);
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * w * 0.92;
    P.box(x - pw / 2, -d * 0.4, pw * 0.94, d * 0.16, '#e4dfd2', 0.1);
  }
  const top = -d * 0.18 + P.rnd() * d * 0.1;
  P.box(-w * 0.47, top, w * 0.94, d * 0.47 - top, col, 0.06);
  if (P.lo) return;
  P.box(-w * 0.47, top, w * 0.94, d * 0.07, '#d9d3c5', 0.04, 1);
  const g = P.g;
  g.strokeStyle = 'rgba(0,0,0,.16)';
  g.lineWidth = 1;
  g.beginPath();
  for (let i = 0; i < 3; i++) {
    const x = (P.rnd() - 0.5) * w * 0.7;
    g.moveTo(x, top + d * 0.12);
    g.quadraticCurveTo(x + w * 0.08, d * 0.2, x - w * 0.05, d * 0.42);
  }
  g.stroke();
}

Object.assign(FN_ART, {
  bed(P, w, d, o) {
    const wood = P.pick(FN_WOOD);
    P.box(-w / 2, -d / 2, w, d, wood, 0.04);
    P.box(-w / 2, -d / 2, w, d * 0.06, '#4d3522', 0.02, 1);
    P.box(-w * 0.47, -d * 0.43, w * 0.94, d * 0.9, '#d6d0c2', 0.06);
    fnBedding(P, w, d, w > 1.25 * P.M ? 2 : 1, o.col || P.pick(FN_CLOTH));
  },
  // 兒童房：彩色被子加玩偶
  kidbed(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#d8cdb8', 0.06);
    fnBedding(P, w, d, 1, P.pick(['#d98fa4', '#6fa7d0', '#e0b65a', '#7fb98a']));
    P.dot(w * 0.25, -d * 0.15, P.M * 0.11, '#a9774b');
  },
  // 上下舖：上舖露出一半，側邊有爬梯
  bunk(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#56626e', 0.03);
    P.box(-w * 0.45, -d * 0.46, w * 0.9, d * 0.92, '#c9c3b5', 0.04);
    fnBedding(P, w * 0.94, d * 0.96, 1, P.pick(FN_CLOTH));
    P.line([-w / 2, -d / 2, -w / 2, d / 2, w / 2, -d / 2, w / 2, d / 2], '#9aa5b0', 2);
    for (let i = 0; i < 3; i++)
      P.line([w / 2 - 1, d * (0.2 + i * 0.1), w / 2 + P.M * 0.14, d * (0.2 + i * 0.1)], '#9aa5b0', 1.5);
  },
  night(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, P.pick(FN_WOOD), 0.03);
    P.dot(0, 0, w * 0.27, '#f0dca0');
    P.dot(0, 0, w * 0.1, '#fff6d8', 1);
  },
  robe(P, w, d) {
    const c = P.pick(FN_WOOD.concat('#d6d1c6'));
    P.box(-w / 2, -d / 2, w, d, c, 0.02);
    const n = Math.max(2, Math.round(w / (0.5 * P.M)));
    for (let i = 1; i < n; i++) P.line([-w / 2 + (w * i) / n, -d / 2, -w / 2 + (w * i) / n, d / 2], '#3a2a1c', 1);
    P.box(-w / 2, d / 2 - d * 0.12, w, d * 0.12, '#4a3626', 0, 1);
    if (!P.lo) P.box(-w * 0.3, -d * 0.3, w * 0.3, d * 0.45, P.pick(['#a58d68', '#7c8894', '#b8a88a']), 0.03); // 櫃頂的收納箱
  },
  vanity(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, P.pick(FN_WOOD), 0.03);
    P.box(-w * 0.35, -d / 2, w * 0.7, d * 0.16, '#a8cbd8', 0, 1);
    fnRow(P, -w * 0.4, w * 0.4, -d * 0.12, d * 0.25, ['#d78ba0', '#e8e0d0', '#9f7fb8', '#e0b060'], 0.09);
    P.dot(0, d * 0.75, P.M * 0.2, '#b9a48c');
  },
  // 書桌：螢幕、鍵盤、檯燈與椅子
  desk(P, w, d, o) {
    P.box(-w / 2, -d / 2, w, d, o.col || P.pick(FN_WOOD), 0.02);
    const M = P.M,
      sw = Math.min(w * 0.5, 0.55 * M);
    P.box(-sw / 2, -d * 0.4, sw, d * 0.13, '#22272e');
    P.box(-sw * 0.44, -d * 0.27, sw * 0.88, d * 0.05, '#6fa8c9', 0, 1);
    if (!P.lo) {
      P.box(-sw * 0.38, d * 0.02, sw * 0.76, d * 0.2, '#c9ccd0', 0.02);
      P.box(sw * 0.62, d * 0.05, w * 0.12, d * 0.3, '#ece7da', 0, 1);
      P.box(-w * 0.45, -d * 0.35, w * 0.12, d * 0.5, P.pick(['#b85c4a', '#5b7fa5', '#d0a94e']), 0, 1);
    }
    fnChair(P, (P.rnd() - 0.5) * w * 0.2, d / 2 + M * 0.2, Math.PI + (P.rnd() - 0.5) * 0.7, '#4a5058');
  },
  book(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, P.pick(FN_WOOD), 0);
    fnRow(
      P,
      -w * 0.47,
      w * 0.47,
      -d * 0.32,
      d * 0.62,
      ['#a8493f', '#3f6b94', '#d8c48c', '#4f7d5a', '#e6e0d2', '#6a5687'],
      0.08,
    );
  },
  sofa(P, w, d, o) {
    const c = o.col || P.pick(FN_SOFA),
      M = P.M,
      n = Math.max(1, Math.round((w - 0.3 * M) / (0.62 * M))),
      a = 0.16 * M,
      b = d * 0.28;
    P.box(-w / 2, -d / 2, w, d, c, 0.1);
    P.box(-w / 2, -d / 2, w, b, c, 0.08);
    for (let i = 0; i < n; i++) {
      const cw = (w - 2 * a) / n;
      P.box(-w / 2 + a + i * cw, -d / 2 + b, cw, d - b - 1, c, 0.07);
    }
    P.box(-w / 2, -d / 2, a, d, c, 0.07);
    P.box(w / 2 - a, -d / 2, a, d, c, 0.07);
    if (P.lo) return;
    P.g.fillStyle = 'rgba(255,255,255,.07)';
    P.g.fillRect(-w / 2 + a, -d / 2 + b, w - 2 * a, d * 0.2);
    for (let i = 0; i < n; i++)
      if (P.rnd() < 0.5) {
        const q = 0.3 * M;
        P.g.save();
        P.g.translate(-w / 2 + a + ((i + 0.5) * (w - 2 * a)) / n, -d * 0.12);
        P.g.rotate((P.rnd() - 0.5) * 0.9);
        P.box(-q / 2, -q / 2, q, q * 0.8, P.pick(['#d9a84e', '#c9564a', '#e6dfcf', '#5e8f8a', '#8d6fa3']), 0.07);
        P.g.restore();
      }
  },
  // 客廳常見的木製椅組：木條椅面與扶手
  woodsofa(P, w, d) {
    const c = P.pick(['#7a4a28', '#5f3820', '#8e5c34']);
    P.box(-w / 2, -d / 2, w, d, c, 0.03);
    P.box(-w * 0.46, -d * 0.2, w * 0.92, d * 0.62, P.pick(['#9a2f2f', '#4f6a4a', '#b08a4a']), 0.05);
    for (let i = 1; i < 9; i++) P.line([-w / 2 + (w * i) / 9, -d / 2, -w / 2 + (w * i) / 9, -d * 0.24], '#2f1c10', 1);
    P.box(-w / 2, -d / 2, w * 0.06, d, '#52301a', 0, 1);
    P.box(w * 0.44, -d / 2, w * 0.06, d, '#52301a', 0, 1);
  },
  coffee(P, w, d) {
    const k = P.rnd();
    if (k < 0.35) {
      // 泡茶桌：茶盤、茶壺與茶杯
      P.box(-w / 2, -d / 2, w, d, '#6a4226', 0.08);
      P.box(-w * 0.28, -d * 0.28, w * 0.5, d * 0.56, '#3a2618', 0.03);
      P.dot(-w * 0.08, 0, d * 0.15, '#a5502e');
      for (let i = 0; i < 4; i++) P.dot(w * (0.06 + (i % 2) * 0.09), d * (i < 2 ? -0.13 : 0.13), d * 0.06, '#e9e4d6');
    } else {
      P.box(-w / 2, -d / 2, w, d, k < 0.7 ? '#9fb4ba' : P.pick(FN_WOOD), 0.06);
      P.box(-w * 0.4, -d * 0.3, w * 0.24, d * 0.45, P.pick(['#d2664f', '#4f7fae', '#e2c35c']), 0, 1);
      P.box(w * 0.1, -d * 0.1, w * 0.07, d * 0.4, '#23262b', 0.02, 1);
      P.dot(w * 0.3, -d * 0.1, d * 0.16, '#d98f3e');
    }
  },
  tv(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, P.pick(FN_WOOD.concat('#3d3a38')), 0.02);
    P.box(-w * 0.36, -d * 0.3, w * 0.72, d * 0.26, '#15181c');
    P.box(-w * 0.34, -d * 0.04, w * 0.68, d * 0.1, '#4f86ad', 0, 1);
    if (!P.lo) P.box(w * 0.38, -d * 0.1, w * 0.07, d * 0.4, '#e6e0d4', 0, 1);
  },
  rug(P, w, d, o) {
    const c = o.col || P.pick(['#7a4a44', '#4d6070', '#80704f', '#5d6a55', '#6f5a73']);
    P.box(-w / 2, -d / 2, w, d, c, 0.05);
    const g = P.g;
    g.strokeStyle = 'rgba(240,225,195,.3)';
    g.lineWidth = 1.2;
    g.strokeRect(-w / 2 + P.M * 0.12, -d / 2 + P.M * 0.12, w - P.M * 0.24, d - P.M * 0.24);
  },
  mat(P, w, d, o) {
    P.box(-w / 2, -d / 2, w, d, o.col || '#6d7f74', 0.05);
  },
  plant(P, w) {
    fnPlant(P, w / 2);
  },
  fan(P, w) {
    P.dot(0, 0, w * 0.3, '#3a4048');
    P.dot(0, w * 0.12, w * 0.42, '#c5d0d6');
    const g = P.g;
    g.fillStyle = P.c('#6f9fb8');
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(
        Math.cos(i * 2.09) * w * 0.17,
        w * 0.12 + Math.sin(i * 2.09) * w * 0.17,
        w * 0.18,
        w * 0.09,
        i * 2.09,
        0,
        TAU,
      );
      g.fill();
    }
  },
  piano(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#1e1a1a', 0.02);
    P.box(-w * 0.46, d * 0.12, w * 0.92, d * 0.28, '#ece8dd', 0, 1);
    const n = P.lo ? 0 : 16;
    for (let i = 1; i < n; i++) if (i % 7 && i % 7 !== 3) P.box(-w * 0.46 + (w * 0.92 * i) / n - w * 0.012, d * 0.12, w * 0.024, d * 0.16, '#17181a', 0, 1); // prettier-ignore
    P.box(-w * 0.24, d * 0.7, w * 0.48, d * 0.45, '#2c2523', 0.03);
  },
  shoe(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, P.pick(FN_WOOD), 0.02);
    fnRow(P, -w * 0.45, w * 0.45, -d * 0.3, d * 0.6, ['#2c2f36', '#b5483f', '#e0dbd0', '#5a6f8f'], 0.14);
  },
  // 神桌：紅桌布、神像、香爐與兩盞紅燈
  altar(P, w, d, o) {
    P.box(-w / 2, -d / 2, w, d, '#7a2e1c', 0.02);
    P.box(-w * 0.48, d * 0.22, w * 0.96, d * 0.28, '#b3352a', 0, 1);
    for (let i = 1; i < 6; i++) P.line([-w / 2 + (w * i) / 6, d * 0.24, -w / 2 + (w * i) / 6, d * 0.48], '#e0b04a', 1);
    const n = o.n || 3;
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * w * 0.55;
      P.box(x - w * 0.045, -d * 0.42, w * 0.09, d * 0.26, '#d8ac45', 0.03);
      P.dot(x, -d * 0.3, w * 0.022, '#3a2018', 1);
    }
    P.dot(0, d * 0.05, Math.min(w * 0.07, d * 0.14), '#b98a35');
    P.dot(0, d * 0.05, Math.min(w * 0.045, d * 0.09), '#cfc8b6', 1);
    for (const e of [-1, 1]) {
      P.dot(e * w * 0.4, -d * 0.18, Math.min(w * 0.045, d * 0.11), '#e2402c');
      P.dot(e * w * 0.4, -d * 0.18, w * 0.018, '#ffd089', 1);
      P.dot(e * w * 0.24, d * 0.06, d * 0.08, e < 0 ? '#e49a35' : '#d3553c', 1);
    }
  },
  offer(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#8a3a24', 0.02);
    P.box(-w * 0.45, -d * 0.4, w * 0.9, d * 0.8, '#a84a30', 0.02, 1);
    const n = Math.max(3, Math.floor(w / (0.3 * P.M)));
    for (let i = 0; i < n; i++) P.dot(((i + 0.5) / n - 0.5) * w * 0.85, (i % 2 ? 0.14 : -0.14) * d, Math.min(d * 0.15, 0.1 * P.M), P.pick(['#e49a35', '#d3553c', '#e8d27a', '#7fa650', '#ece6d6'])); // prettier-ignore
  },
  kneel(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#a8342c', 0.06);
    P.box(-w * 0.4, -d * 0.3, w * 0.8, d * 0.6, '#c65a3a', 0.05, 1);
  },
  // 廚房流理台：台面、水槽、瓦斯爐
  counter(P, w, d, o) {
    const M = P.M;
    P.box(-w / 2, -d / 2, w, d, o.top || '#8f979b', 0.02);
    P.box(-w / 2, -d / 2, w, d * 0.1, '#5d6468', 0, 1);
    const sw = Math.min(0.62 * M, w * 0.3);
    if (o.sink) {
      const x = o.sink * (w / 2 - sw * 0.85);
      P.box(x - sw / 2, -d * 0.26, sw, d * 0.56, '#c6ced2', 0.05);
      P.box(x - sw * 0.4, -d * 0.16, sw * 0.8, d * 0.38, '#79858b', 0.05, 1);
      P.line([x, -d * 0.4, x, -d * 0.02], '#e5eaec', 2);
    }
    if (o.stove) {
      const x = o.stove * (w / 2 - sw * 0.85);
      P.box(x - sw * 0.6, -d * 0.3, sw * 1.2, d * 0.66, '#2b2f33', 0.03);
      for (const e of [-1, 1]) {
        P.dot(x + e * sw * 0.3, -d * 0.02, sw * 0.2, '#6d747a');
        P.dot(x + e * sw * 0.3, -d * 0.02, sw * 0.09, '#1b1d20', 1);
      }
      if (P.rnd() < 0.7) {
        P.dot(x + sw * 0.3, -d * 0.02, sw * 0.26, '#3f4449');
        P.line([x + sw * 0.5, d * 0.05, x + sw * 0.66, d * 0.34], '#7a5636', 2.5);
      }
    }
    if (P.lo) return;
    if (o.pot !== 0) {
      P.dot(-w * 0.04, -d * 0.12, 0.13 * M, '#c8d8cf'); // 電鍋
      P.dot(-w * 0.04, -d * 0.12, 0.04 * M, '#4f7f6a', 1);
    }
    P.box(w * 0.08, -d * 0.05, 0.3 * M, 0.2 * M, '#c49a62', 0.02); // 砧板
  },
  fridge(P, w, d) {
    const c = P.pick(['#c3c9cc', '#8f979c', '#a8b7bd', '#d8d4c8']);
    P.box(-w / 2, -d / 2, w, d, c, 0.05);
    P.box(-w / 2, d * 0.34, w, d * 0.16, '#6c7479', 0.02);
    P.line([0, d * 0.34, 0, d * 0.5], '#2d3135', 1);
    if (!P.lo) P.box(-w * 0.3, -d * 0.3, w * 0.45, d * 0.36, P.pick(['#c98b4a', '#a9b18e', '#8c6a50']), 0.02);
  },
  // 桶裝瓦斯的固定位置（鐵灰鋼瓶）
  cyl(P, w) {
    P.dot(0, 0, w / 2, '#8d9aa2');
    P.dot(0, 0, w * 0.2, '#4b555c');
  },
  // 圓桌或方桌配椅子，桌上有菜
  dine(P, w, d, o) {
    const M = P.M,
      n = o.n || 4,
      rd = o.rd,
      q = w / 2 - 0.34 * M;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + 0.4;
      if (rd)
        fnChair(
          P,
          Math.cos(a) * (q + 0.17 * M),
          Math.sin(a) * (q + 0.17 * M),
          a + Math.PI / 2,
          o.ch || '#7a5a3c',
          0.36,
        );
      else {
        const e = i % 2 ? 1 : -1,
          m = Math.ceil(n / 2),
          x = ((Math.floor(i / 2) + 0.5) / m - 0.5) * w * 0.86;
        fnChair(P, x, e * (d / 2 - 0.17 * M), e > 0 ? Math.PI : 0, o.ch || '#7a5a3c', 0.36);
      }
    }
    const top = o.top || P.pick(['#8a5c38', '#a9835a', '#b9b1a2']);
    if (rd) P.dot(0, 0, q, top);
    else P.box(-w / 2, -d / 2 + 0.3 * M, w, d - 0.6 * M, top, 0.04);
    if (P.lo) return;
    const m = o.dish === undefined ? 4 : o.dish,
      e = rd ? q * 0.55 : 0;
    if (rd && m > 3) P.dot(0, 0, q * 0.3, '#d8c8a8');
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU,
        x = rd ? Math.cos(a) * e : ((i + 0.5) / m - 0.5) * w * 0.7,
        y = rd ? Math.sin(a) * e : (i % 2 ? 1 : -1) * d * 0.06;
      P.dot(x, y, 0.09 * M, '#e8e3d6');
      P.dot(x, y, 0.055 * M, P.pick(['#c4552f', '#6f9a45', '#c9a04a', '#8a4a2c']), 1);
    }
  },
  tub(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#d3dadd', 0.1);
    P.box(-w * 0.45, -d * 0.38, w * 0.9, d * 0.76, '#9fc0cd', 0.16);
    P.dot(w * 0.36, 0, d * 0.05, '#5d6a70', 1);
    P.line([w * 0.47, -d * 0.12, w * 0.47, d * 0.12], '#eef2f3', 2);
  },
  shower(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#8fa5ae', 0.02);
    P.dot(0, 0, w * 0.08, '#46535a', 1);
    P.dot(-w * 0.28, -d * 0.3, w * 0.12, '#dfe6e8');
    P.line([-w / 2, d / 2, w / 2, d / 2, w / 2, -d / 2, w / 2, d / 2], '#c4e0ea', 2);
  },
  toilet(P, w, d) {
    P.box(-w * 0.48, -d / 2, w * 0.96, d * 0.28, '#dfe3e3', 0.05);
    P.dot(0, d * 0.13, w * 0.42, '#e9ecec', 0, d * 0.36);
    P.dot(0, d * 0.15, w * 0.26, '#a9bac0', 1, d * 0.23);
  },
  basin(P, w, d, o) {
    const n = o.n || 1;
    P.box(-w / 2, -d / 2, w, d, n > 1 ? '#9aa29f' : '#cfd6d6', 0.04);
    P.box(-w / 2, -d / 2, w, d * 0.1, '#a7cbd6', 0, 1);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * w,
        q = Math.min((w / n) * 0.36, d * 0.34);
      P.dot(x, d * 0.06, q, '#eef1f0', 0, q * 0.8);
      P.dot(x, d * 0.06, q * 0.2, '#68757a', 1);
    }
  },
  washer(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#d5dadb', 0.05);
    P.dot(0, d * 0.06, w * 0.33, '#aebcc2');
    P.dot(0, d * 0.06, w * 0.22, '#5f7580', 1);
    P.box(-w * 0.4, -d * 0.44, w * 0.8, d * 0.1, '#5a656b', 0, 1);
  },
  // 曬衣架：幾件衣服
  rackcloth(P, w, d) {
    P.line([-w / 2, 0, w / 2, 0], '#b8bec2', 2);
    const n = Math.floor(w / (0.16 * P.M));
    for (let i = 0; i < n; i++) if (P.rnd() < 0.85) P.box(-w / 2 + (w * i) / n, -d * 0.42, (w / n) * 0.7, d * 0.84, P.pick(FN_CLOTH.concat('#e6e2d8', '#3f434b')), 0.03); // prettier-ignore
  },
  toys(P, w, d) {
    P.box(-w / 2, -d / 2, w, d, '#8fb0c0', 0.08);
    for (let i = 0; i < 7; i++)
      P.dot(
        (P.rnd() - 0.5) * w * 0.8,
        (P.rnd() - 0.5) * d * 0.8,
        0.07 * P.M,
        P.pick(['#d9534a', '#e5bd3f', '#4f8fc7', '#62a862']),
        1,
      );
  },
});
