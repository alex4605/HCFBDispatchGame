// 救助現場的物件：人孔與救援三腳架、倒塌的路樹與招牌、掉落的電線、現場人群、可疑包裹、翻倒的移動式起重機
// 尺寸以公尺乘上 M（tacPR * 2.7）；只負責畫面，位置由編號算出，不用模擬亂數
'use strict';

/** 圓點 @param {any} g @param {number} x @param {number} y @param {number} q @param {string} col */
function raDot(g, x, y, q, col) {
  g.fillStyle = col;
  g.beginPath();
  g.arc(x, y, q, 0, TAU);
  g.fill();
}
/** 一段線 @param {any} g @param {number[]} p @param {string} col @param {number} lw */
function raLine(g, p, col, lw) {
  g.strokeStyle = col;
  g.lineWidth = lw;
  g.beginPath();
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.stroke();
}
/** 人孔：水泥井圈、往下的爬梯、移開的鑄鐵蓋；上面架救援三腳架與捲揚器，送風時接黃色風管 @param {any} g @param {number[]} r @param {number} M @param {boolean} ppv */
function raManhole(g, r, M, ppv) {
  const cx = r[0] + r[2] / 2,
    cy = r[1] + r[3] * 0.47,
    R = Math.min(M * 0.95, Math.min(r[2], r[3]) * 0.25),
    f = ydRnd(91);
  // 開挖過的地面
  g.fillStyle = 'rgba(20,18,15,.3)';
  ydBlob(g, cx, cy, R * 2, R * 1.8, f, 13);
  g.fill();
  // 移開的蓋子靠在旁邊
  const lx = cx + Math.min(R * 2, r[2] / 2 - R * 0.9),
    ly = cy + R * 1.05;
  raDot(g, lx + R * 0.08, ly + R * 0.1, R * 0.82, 'rgba(0,0,0,.4)');
  raDot(g, lx, ly, R * 0.8, '#5b5d5e');
  raDot(g, lx, ly, R * 0.68, '#484a4b');
  g.fillStyle = '#6d6f70';
  for (let i = -3; i <= 3; i++)
    for (let j = -3; j <= 3; j++)
      if (Math.hypot(i, j) < 3.4)
        g.fillRect(lx + i * R * 0.17 - R * 0.05, ly + j * R * 0.17 - R * 0.025, R * 0.1, R * 0.05);
  // 井圈
  raDot(g, cx + R * 0.08, cy + R * 0.1, R * 1.3, 'rgba(0,0,0,.35)');
  raDot(g, cx, cy, R * 1.28, '#8f8b80');
  raDot(g, cx, cy, R * 1.12, '#6f6c64');
  raDot(g, cx, cy, R, '#1a1917');
  const gr = g.createRadialGradient(cx - R * 0.15, cy - R * 0.2, R * 0.1, cx, cy, R);
  gr.addColorStop(0, '#040404');
  gr.addColorStop(0.7, '#12110f');
  gr.addColorStop(1, '#3a372f');
  raDot(g, cx, cy, R * 0.97, '#000');
  g.fillStyle = gr;
  g.fill();
  // 爬梯：越往下越暗
  for (let i = 0; i < 4; i++) {
    const q = 1 - i * 0.2;
    g.strokeStyle = 'rgba(190,186,172,' + (0.85 - i * 0.2).toFixed(2) + ')';
    g.lineWidth = Math.max(0.8, R * 0.075 * q);
    g.strokeRect(cx + R * (0.84 - i * 0.2) - R * 0.12, cy - R * 0.24 * q, R * 0.1, R * 0.48 * q);
  }
  if (ppv) {
    // 送風管：一節一節的黃色伸縮風管
    const p = [r[0] + r[2] * 0.04, r[1] + r[3] * 0.9, cx - R * 1.9, cy + R * 1.5, cx - R * 0.5, cy + R * 0.35];
    g.lineCap = 'round';
    for (const [col, w] of /** @type {[string, number][]} */ ([['rgba(0,0,0,.35)', 0.5], ['#d9a11e', 0.42], ['#f3c64a', 0.2]])) {
      g.strokeStyle = col;
      g.lineWidth = R * w;
      g.beginPath();
      g.moveTo(p[0], p[1]);
      g.quadraticCurveTo(p[2], p[3], p[4], p[5]);
      g.stroke();
    } // prettier-ignore
    g.lineCap = 'butt';
  }
  // 三腳架：三支伸縮腿、防滑腳座、腿間的繫帶
  const H = [cx, cy - R * 0.06],
    ft = [0.5, 2.62, 4.72].map((a) => [cx + Math.cos(a) * R * 1.72, cy + Math.sin(a) * R * 1.72]);
  raLine(g, [...ft[0], ...ft[1], ...ft[2], ...ft[0]], 'rgba(196,58,44,.75)', Math.max(0.8, R * 0.05));
  for (const p of ft) {
    raLine(g, [p[0] + R * 0.1, p[1] + R * 0.12, H[0] + R * 0.1, H[1] + R * 0.12], 'rgba(0,0,0,.35)', R * 0.14);
    raLine(g, [...p, ...H], '#c3c9ce', R * 0.14);
    raLine(g, [...p, p[0] + (H[0] - p[0]) * 0.5, p[1] + (H[1] - p[1]) * 0.5], '#8b939a', R * 0.1);
    raDot(g, p[0], p[1], R * 0.13, '#22262a');
  }
  const w = [ft[1][0] + (H[0] - ft[1][0]) * 0.4, ft[1][1] + (H[1] - ft[1][1]) * 0.4];
  wkBox(g, w[0] - R * 0.2, w[1] - R * 0.16, R * 0.4, R * 0.32, R * 0.06, '#c43a2c', 0.8);
  raDot(g, w[0], w[1], R * 0.09, '#dfe3e6');
  raLine(g, [...w, ...H], '#f0f2f3', Math.max(0.7, R * 0.035));
  raDot(g, H[0], H[1], R * 0.24, '#e0b32e');
  raDot(g, H[0], H[1], R * 0.14, '#33383d');
  raDot(g, H[0], H[1], R * 0.06, '#dfe3e6');
}

/** 倒下的路樹：翻起的根球、分枝、壓扁的樹冠與一地落葉 @param {any} g @param {number[]} r @param {number} M @param {number} seed */
function raTree(g, r, M, seed) {
  const f = ydRnd(seed * 29 + 11),
    L = Math.min(r[2] * 0.92, M * 7.5),
    x0 = -L / 2;
  g.save();
  g.translate(r[0] + r[2] / 2, r[1] + r[3] / 2);
  g.rotate(-0.14);
  for (let i = 0; i < 34; i++) {
    g.fillStyle = ['#4f7a35', '#6a8f3f', '#3c5f2a', '#8a8a3a'][i % 4];
    const q = M * (0.05 + 0.06 * f());
    g.fillRect(L * (f() - 0.3) * 0.9, r[3] * (f() - 0.5) * 0.9, q * 1.6, q);
  }
  // 根球：帶著土與斷根
  g.fillStyle = 'rgba(0,0,0,.35)';
  ydBlob(g, x0 + M * 0.5, M * 0.14, M * 0.75, M * 0.85, f, 10);
  g.fill();
  for (let i = 0; i < 11; i++) {
    const a = 1.6 + (i / 10) * 3.1;
    raLine(g, [x0 + M * 0.5, 0, x0 + M * 0.5 + Math.cos(a) * M * (0.8 + 0.4 * f()), Math.sin(a) * M * (0.8 + 0.4 * f())], '#4a3423', M * 0.08);
  } // prettier-ignore
  g.fillStyle = '#5b4028';
  ydBlob(g, x0 + M * 0.5, 0, M * 0.62, M * 0.72, f, 11);
  g.fill();
  for (let i = 0; i < 8; i++)
    raDot(g, x0 + M * (0.2 + 0.6 * f()), M * (f() - 0.5), M * 0.07, i % 2 ? '#7a5a3a' : '#3f2c1c');
  // 樹幹與分枝
  const tk = x0 + L * 0.56;
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(x0 + M * 0.5, M * 0.02, tk - x0, M * 0.5);
  g.beginPath();
  g.moveTo(x0 + M * 0.5, -M * 0.32);
  g.lineTo(tk + M * 0.5, -M * 0.16);
  g.lineTo(tk + M * 0.5, M * 0.16);
  g.lineTo(x0 + M * 0.5, M * 0.32);
  g.closePath();
  g.fillStyle = '#6a4a2f';
  g.fill();
  g.fillStyle = 'rgba(255,230,190,.16)';
  g.fillRect(x0 + M * 0.6, -M * 0.2, tk - x0 - M * 0.4, M * 0.1);
  for (let i = 0; i < 9; i++) {
    const u = x0 + M * 0.7 + (tk - x0 - M) * f();
    raLine(
      g,
      [u, M * (f() - 0.5) * 0.4, u + M * 0.5, M * (f() - 0.5) * 0.4],
      'rgba(40,26,15,.6)',
      Math.max(0.6, M * 0.04),
    );
  }
  const cr = Math.min(r[3] * 0.24, L * 0.15);
  for (const [a, l] of [[-0.75, 1.9], [0.6, 2], [-0.3, 2.4], [0.22, 2.6], [1.1, 1.4]]) raLine(g, [tk, 0, tk + Math.cos(a) * l * cr, Math.sin(a) * l * cr * 0.9], '#5a3e27', M * 0.17); // prettier-ignore
  // 樹冠：幾團葉子，縫裡看得到樹枝
  for (const [dx, dy, q] of [[1.1, -1.1, 0.95], [1.3, 1.05, 0.9], [2.5, -0.5, 1], [2.4, 0.85, 0.8], [0.3, 0.05, 0.62], [3.3, 0.25, 0.7]]) ydTree(g, tk + dx * cr * 0.82, dy * cr * 0.86, cr * q, f, 1); // prettier-ignore
  for (const a of [-0.5, 0.35]) raLine(g, [tk + cr * 0.6, 0, tk + cr * 0.6 + Math.cos(a) * cr * 1.6, Math.sin(a) * cr * 1.5], 'rgba(90,62,39,.75)', M * 0.09); // prettier-ignore
  g.restore();
}
/** 鋸成一段一段的原木，年輪朝上疊在路側 @param {any} g @param {number[]} r @param {number} M */
function raLogs(g, r, M) {
  const x = r[0] + r[2] * 0.12,
    y = r[1] + r[3] * 0.16,
    l = Math.min(r[2] * 0.3, M * 1.7);
  for (let i = 0; i < 4; i++) {
    const a = y + i * M * 0.42,
      b = x + (i % 2) * M * 0.15;
    wkBox(g, b + 1.5, a + 1.5, l, M * 0.38, M * 0.1, 'rgba(0,0,0,.35)');
    wkBox(g, b, a, l, M * 0.38, M * 0.1, i % 2 ? '#6b4c32' : '#765539', 0.8);
    g.fillStyle = '#c9a574';
    g.beginPath();
    g.ellipse(b + l, a + M * 0.19, M * 0.08, M * 0.19, 0, 0, TAU);
    g.fill();
    raLine(
      g,
      [b + M * 0.2, a + M * 0.12, b + l - M * 0.2, a + M * 0.13],
      'rgba(40,26,15,.5)',
      Math.max(0.6, M * 0.035),
    );
  }
  const f = ydRnd(7);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = i % 3 ? '#d8bd8c' : '#4f7a35';
    g.fillRect(x + l + M * (0.2 + 1.3 * f()), y + M * 1.7 * f(), M * 0.07, M * 0.05);
  }
}
/** 倒塌的店家招牌：彎掉的鐵架、破洞的燈箱面板與碎片；ok 為已切斷移除 @param {any} g @param {number[]} r @param {number} M @param {boolean} ok */
function raSign(g, r, M, ok) {
  const w = Math.min(r[2] * 0.72, M * 5) * (ok ? 0.55 : 1),
    h = Math.min(r[3] * 0.38, M * 1.7) * (ok ? 0.8 : 1),
    f = ydRnd(57);
  g.save();
  if (ok) g.translate(r[0] + r[2] * 0.12 + w / 2, r[1] + r[3] * 0.14 + h / 2);
  else {
    g.translate(r[0] + r[2] / 2, r[1] + r[3] / 2);
    g.rotate(0.18);
    for (let i = 0; i < 22; i++) {
      g.fillStyle = i % 2 ? '#d9dfe2' : '#3f6f96';
      g.fillRect(w * (f() - 0.5) * 1.15, h * (f() - 0.5) * 1.9, M * 0.12, M * 0.07);
    }
    // 從牆上扯下來的支架
    for (const k of [-0.32, 0.3])
      raLine(g, [w * k, -h * 0.5, w * k + M * 0.1, -h * 0.85, w * k + M * 0.55, -h * 1.02], '#8d959b', M * 0.11);
  }
  wkBox(g, -w / 2 + M * 0.1, -h / 2 + M * 0.14, w, h, 2, 'rgba(0,0,0,.4)');
  wkBox(g, -w / 2, -h / 2, w, h, 2, '#aeb6bb', 1);
  wkBox(g, -w / 2 + M * 0.1, -h / 2 + M * 0.1, w - M * 0.2, h - M * 0.2, 1, '#1f5a86', 0.6);
  g.fillStyle = '#f5b32e';
  g.fillRect(-w / 2 + M * 0.1, h / 2 - M * 0.34, w - M * 0.2, M * 0.24);
  g.fillStyle = '#f7f4ea';
  g.font = '700 ' + Math.max(5, h * 0.44).toFixed(1) + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(ok ? '小吃' : '港都小吃', 0, -h * 0.06);
  if (!ok) {
    // 破洞露出裡面的燈管
    g.fillStyle = '#15181b';
    ydBlob(g, w * 0.34, -h * 0.02, w * 0.1, h * 0.3, f, 8);
    g.fill();
    for (const k of [-0.1, 0.06]) raLine(g, [w * 0.27, h * k, w * 0.41, h * k], '#dfe8ec', Math.max(0.8, M * 0.06));
    raLine(g, [-w * 0.46, -h * 0.4, -w * 0.28, 0, -w * 0.36, h * 0.44], 'rgba(255,255,255,.4)', 0.9);
  }
  g.restore();
}
/** 掉在地上的電線：黑色外皮、受光的一線、斷掉的銅芯與一起掉下來的礙子 @param {any} g @param {number[]} r @param {number} M @param {boolean} on 帶電 @param {number} c */
function raWire(g, r, M, on, c) {
  const P = (/** @type {number} */ u, /** @type {number} */ k) => [
      r[0] + r[2] * u,
      r[1] + r[3] * (0.3 + 0.4 * u + k) + Math.sin(u * 9 + k * 20) * r[3] * 0.06,
    ],
    path = (/** @type {number} */ k, /** @type {number} */ e) => {
      g.beginPath();
      for (let i = 0; i <= 24; i++) {
        const p = P((i / 24) * e, k);
        i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]);
      }
      g.stroke();
    };
  g.lineJoin = 'round';
  for (const [k, e] of [[0, 0.62], [-0.16, 1]])
    for (const [col, w, o] of /** @type {[string, number, number][]} */ ([['rgba(0,0,0,.35)', 0.16, 0.08], ['#17191b', 0.13, 0], ['#6b7278', 0.035, -0.02]])) {
      g.save();
      g.translate(0, o * M);
      g.strokeStyle = col;
      g.lineWidth = Math.max(0.7, w * M);
      path(k, e);
      g.restore();
    } // prettier-ignore
  const [x, y] = P(0.62, 0);
  for (const a of [-0.5, 0, 0.45]) raLine(g, [x, y, x + Math.cos(a) * M * 0.22, y + Math.sin(a) * M * 0.22], '#d98a4a', Math.max(0.7, M * 0.035)); // prettier-ignore
  const q = P(0.3, -0.16);
  for (let i = 0; i < 3; i++) raDot(g, q[0] + i * M * 0.13, q[1], M * 0.13, i % 2 ? '#a9a193' : '#d8d2c4');
  if (!on || Math.sin(S.t * 13 + c) <= 0.3) return;
  const k = Math.floor(S.t * 20);
  for (let i = 0; i < 6; i++) {
    const a = hsh(k + i * 7, 311) * TAU,
      l = M * (0.25 + 0.4 * hsh(k + i * 5, 313));
    raLine(g, [x, y, x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.4, x + Math.cos(a + 0.3) * l, y + Math.sin(a + 0.3) * l], '#ffe27a', Math.max(0.9, M * 0.05)); // prettier-ignore
  }
  raDot(g, x, y, M * 0.3, 'rgba(255,240,170,.35)');
}

const RA_CROWD = ['', '', 'phone', 'hands', 'film', 'up', 'cross', ''];
/**
 * 一格裡的人群：和其他民眾同一種小人，越擠站得越密。格子小時站不下那麼多，人數以站得下的為限
 * @param {any} g @param {any} G @param {any} B @param {any} n @param {number[]} r @param {number} d 擁擠程度
 */
function raCrowd(g, G, B, n, r, d) {
  const R = tacPR(G.t) * 0.94,
    w = r[2] - R * 2,
    h = r[3] - R * 2,
    N = Math.round(6 + d * 40),
    // 一個人大約佔多大：擠的時候肩碰肩
    cw = R * (2.9 - Math.min(0.6, d * 0.7)),
    cols = Math.max(1, Math.floor(w / cw)),
    rows = Math.max(1, Math.floor(h / (cw * 0.86))),
    nn = Math.min(N, cols * rows);
  tacSprite(
    g,
    'cw' + n.c,
    [r, nn].join(),
    [r[0] - R, r[1] - R, r[0] + r[2] + R, r[1] + r[3] + R],
    (q) => {
      // 哪個位置先有人由雜湊排序，人散掉時其他人不會跳位置
      const at = [];
      for (let i = 0; i < cols * rows; i++) at.push([hsh(n.c * 97 + i, 321), i]);
      at.sort((a, b) => a[0] - b[0]);
      // 出口在哪裡就往哪裡擠
      let e = null,
        best = 1e9;
      if (n.kind === 'crowd')
        for (const m of B.L.N) {
          if (m.kind !== 'gate') continue;
          const p = G.ctr(m.c),
            l = Math.hypot(p[0] - r[0] - r[2] / 2, p[1] - r[1] - r[3] / 2);
          if (l < best) ((best = l), (e = p));
        }
      const on = at.slice(0, nn).map((a) => a[1]);
      on.sort((a, b) => a - b);
      for (const i of on) {
        const c = i % cols,
          v = Math.floor(i / cols),
          j = n.c * 131 + i,
          x = r[0] + R + (w * (c + 0.5 + (v % 2 ? 0.2 : -0.2) + (hsh(j, 322) - 0.5) * 0.36)) / cols,
          y = r[1] + R + (h * (v + 0.5 + (hsh(j, 323) - 0.5) * 0.4)) / rows,
          a = e ? Math.atan2(e[1] - y, e[0] - x) + (hsh(j, 324) - 0.5) * 0.9 : hsh(j, 324) * TAU,
          s = Math.floor(hsh(j, 325) * 40),
          arm = RA_CROWD[s % 8];
        civStamp(q, 'cwd' + s, x, y, a, R, () => ({ seed: s * 13 + 401, arms: arm, prop: arm === 'film' ? 'film' : undefined, carry: s % 3 ? '' : undefined })); // prettier-ignore
      }
    },
    true,
  );
}
/** 可疑包裹：沒人領的後背包與紙箱，袋口露出電線；拆解完攤開在地上 @param {any} g @param {number} x @param {number} y @param {number} M @param {boolean} ok */
function raParcel(g, x, y, M, ok) {
  const s = M * 0.62;
  g.save();
  g.translate(x, y);
  wkBox(g, -s * 1.15 + 2, -s * 0.62 + 2, s * 1.15, s * 1.3, 2, 'rgba(0,0,0,.35)');
  // 紙箱：封箱膠帶、託運單
  wkBox(g, -s * 1.15, -s * 0.62, s * 1.15, s * 1.25, 1, '#a87c4a', 0.8);
  g.fillStyle = '#c9a26c';
  g.fillRect(-s * 0.68, -s * 0.62, s * 0.2, s * 1.25);
  g.fillStyle = '#eef0ea';
  g.fillRect(-s * 0.42, s * 0.16, s * 0.34, s * 0.3);
  // 後背包
  g.rotate(0.3);
  wkBox(g, s * 0.16, -s * 0.66, s * 1.02, s * 1.3, s * 0.34, '#26313d', 0.9);
  wkBox(g, s * 0.3, s * 0.02, s * 0.74, s * 0.5, s * 0.14, '#33414f', 0.7);
  for (const k of [0.34, 0.86]) raLine(g, [s * k, -s * 0.62, s * (k + 0.04), -s * 0.06], '#151c24', s * 0.11);
  raLine(g, [s * 0.38, s * 0.1, s * 0.96, s * 0.1], '#c3ccd4', Math.max(0.7, s * 0.05));
  if (ok)
    for (let i = 0; i < 4; i++) {
      wkBox(g, s * (-0.9 + i * 0.5), s * 1, s * 0.32, s * 0.22, 1, ['#3f7f5a', '#c9ced2', '#22262a', '#c43a2c'][i], 0.6);
    }
  else {
    for (const [c, o] of /** @type {[string, number][]} */ ([['#d8342a', 0], ['#e8b62c', 0.12], ['#3b7dd9', 0.24]])) {
      g.strokeStyle = c;
      g.lineWidth = Math.max(0.8, s * 0.06);
      g.beginPath();
      g.moveTo(s * (0.5 + o), -s * 0.3);
      g.quadraticCurveTo(s * (0.1 + o), -s * 0.95, -s * (0.35 - o), -s * 0.4);
      g.stroke();
    }
  } // prettier-ignore
  g.restore();
}
/** 翻倒的移動式起重機車身：沿著吊臂根部側躺，看得到駕駛室、輪胎與伸出的支腳；原點是吊臂根部、吊臂朝 +x @param {FnPen} P @param {number} k 能用的長度 */
function raCraneBody(P, k) {
  const g = P.g,
    M = P.M,
    L = Math.min(k, M * 6.4),
    W = Math.min(M * 2.3, L * 0.42),
    box = (
      /** @type {number} */ x,
      /** @type {number} */ y,
      /** @type {number} */ w,
      /** @type {number} */ h,
      /** @type {string} */ c,
      r = 0.08,
    ) => P.box(x, y, w, h, c, r);
  // 支腳：一側壓斷、一側翹著
  for (const x of [-L * 0.36, L * 0.26]) {
    box(x - M * 0.14, -W * 1.02, M * 0.28, W * 2.02, '#c9912a', 0.02);
    for (const y of [-W * 1.02, W]) P.dot(x, y, M * 0.28, '#3b4045');
  }
  // 側躺露出底盤與輪胎
  box(-L / 2, -W * 0.5, L, W, '#d9a02a', 0.12);
  box(-L / 2, W * 0.14, L, W * 0.36, '#43484d', 0.04);
  for (const u of [-0.38, -0.26, 0.2, 0.32]) {
    P.dot(L * u, W * 0.42, M * 0.46, '#17181a');
    P.dot(L * u, W * 0.42, M * 0.2, '#8d959b');
  }
  P.line([-L * 0.46, W * 0.3, L * 0.46, W * 0.3], '#22262a', M * 0.12);
  // 走道板、捲揚機、配重
  box(-L * 0.47, -W * 0.44, L * 0.16, W * 0.5, '#3b4045', 0.05);
  box(-L * 0.24, -W * 0.38, L * 0.16, W * 0.38, '#5d646a', 0.04);
  for (let i = 0; i < 6; i++)
    P.line([-L * 0.23 + i * L * 0.026, -W * 0.36, -L * 0.23 + i * L * 0.026, -W * 0.02], '#a9afb4', 1);
  // 駕駛室：玻璃碎成蜘蛛網
  box(L * 0.26, -W * 0.46, L * 0.2, W * 0.56, '#e6e2d6', 0.1);
  box(L * 0.33, -W * 0.39, L * 0.1, W * 0.42, '#25384a', 0.04);
  const c = [L * 0.38, -W * 0.18];
  for (let i = 0; i < 6; i++)
    P.line([c[0], c[1], c[0] + Math.cos(i * 1.05) * W * 0.17, c[1] + Math.sin(i * 1.05) * W * 0.17], '#b9cbd6', 0.8);
  for (let i = 0; i < 7; i++) box(-L * 0.06 + i * L * 0.04, -W * 0.5, L * 0.02, W * 0.1, '#22262a', 0);
  g.fillStyle = 'rgba(20,16,12,.45)';
  ydBlob(g, -L * 0.1, W * 0.86, M * 1.1, M * 0.42, () => P.rnd(), 9); // 漏出來的液壓油
  g.fill();
}
