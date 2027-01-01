// 工業區、加工區與科學園區的俯視圖：先把街廓分成一塊塊大小不同的廠區，再照園區性質挑畫法
// 廠區只影響畫面（不改道路與地形）；林港石化工業區的儲槽與管架仍在 map-land.js
'use strict';

/** 廠區可用的大小（長邊在前，格）；依序嘗試，放不下再試小的 */
const PARK_SIZE = [
  [3, 2],
  [2, 2],
  [3, 1],
  [2, 1],
  [1, 1],
];
/** 各園區的廠區種類，寫越多次越常見；第一格為大廠區（四格以上），第二格為小廠區 */
const PARK_KIND = /** @type {Record<string, [string[], string[]]>} */ ({
  楠林加工區: [
    ['clean', 'ware', 'saw', 'clean', 'office'],
    ['hall', 'clean', 'dorm', 'lot', 'saw', 'office', 'power'],
  ],
  燕坪工業區: [
    ['steel', 'saw', 'ware', 'tank', 'hall', 'water'],
    ['hall', 'scrap', 'saw', 'tank', 'power', 'steel', 'lot', 'hall'],
  ],
  路田科學園區: [
    ['fab', 'lab', 'solar', 'fab', 'pond', 'lab'],
    ['lab', 'gas', 'solar', 'hub', 'carpark', 'power', 'chill', 'solar'],
  ],
});
/** 遠景：[屋頂顏色, 附屬棟顏色, 輪廓]；輪廓 r 廠房、s 鋸齒屋頂、o 圓槽、p 水池、f 空地 */
const PARK_FAR = /** @type {Record<string, [string, string, string]>} */ ({
  clean: ['#69737a', '#4d5f69', 'r'],
  ware: ['#5f6970', '#4a4f53', 'r'],
  saw: ['#5b4a40', '#6b6456', 's'],
  office: ['#6e685a', '#3b4a36', 'r'],
  hall: ['#43565f', '#5f4a40', 's'],
  dorm: ['#71664f', '#3a4a34', 'r'],
  lot: ['#37393b', '#45484a', 'f'],
  power: ['#4a4d4e', '#5b665f', 'f'],
  steel: ['#53392e', '#46423c', 's'],
  tank: ['#4b4943', '#83857d', 'o'],
  water: ['#38503a', '#2f5c64', 'p'],
  scrap: ['#4a4134', '#5d5040', 'f'],
  fab: ['#87909a', '#5d707c', 'r'],
  lab: ['#5a727e', '#3c5638', 'r'],
  solar: ['#2a3c56', '#737c81', 's'],
  pond: ['#35502f', '#2b5b6b', 'p'],
  gas: ['#4f5354', '#97a1a6', 'o'],
  hub: ['#7a7059', '#5b666a', 'r'],
  carpark: ['#55585a', '#45484a', 'f'],
  chill: ['#606e75', '#7f898e', 'o'],
});
let _parks = /** @type {{ of: any, L: { x0: number, y0: number, w: number, h: number, k: string, sd: number }[] }} */ ({
  of: null,
  L: [],
});
/** 全部廠區；換了地圖才重算 */
function parkPlots() {
  if (_parks.of === LMK) return _parks.L;
  const L = /** @type {typeof _parks.L} */ ([]),
    used = new Set(),
    free = (x, y, zi) => {
      const k = K(x, y);
      return (
        x >= 0 && y >= 0 && x < N && y < N && TR[k] === 7 && !RD[k] && !HWL[k] && !HG[k] && !used.has(k) &&
        zoneAt(x - OX, y - OY) === zi && !inFacility(x, y)
      ); // prettier-ignore
    };
  ZONE.forEach((z, zi) => {
    const seq = [0, 0];
    for (let y = OY + Math.floor(z[2] * MF); y < OY + z[4] * MF; y++)
      for (let x = OX + Math.floor(z[1] * MF); x < OX + z[3] * MF; x++) {
        if (!free(x, y, zi)) continue;
        const k = K(x, y),
          from = Math.floor(hsh(k, 81) * 3); // 從第幾種大小開始試，街廓才不會每塊都切得一樣
        for (let i = from; i < PARK_SIZE.length; i++) {
          const flip = hsh(k, 82) < 0.5,
            fit = [flip, !flip]
              .map((f) => (f ? [PARK_SIZE[i][1], PARK_SIZE[i][0]] : PARK_SIZE[i]))
              .find(([w, h]) => {
                for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) if (!free(x + a, y + b, zi)) return false;
                return true;
              });
          if (!fit) continue;
          const [w, h] = fit,
            sm = w * h < 4 ? 1 : 0,
            T = PARK_KIND[z[0]][sm];
          for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) used.add(K(x + a, y + b));
          L.push({ x0: x, y0: y, w, h, k: T[(seq[sm]++ + zi) % T.length], sd: k });
          break;
        }
      }
  });
  _parks = { of: LMK, L };
  return L;
}

const PARK_ROOF = ['#6b7f8e', '#8a5a48', '#5d7a66', '#a39a86', '#4f6f8c', '#8d8f92', '#7c6a8a'];
const pick7 = (sd, i) => PARK_ROOF[(hsh(sd, i) * PARK_ROOF.length) | 0];
/** 廠區鋪面與圍籬邊的樹 */
function parkBase(s, W, H, sd, sci) {
  s.R(0, 0, W + 0.03, H + 0.03, sci ? '#3d5236' : '#3e4037');
  s.R(0.07, 0.07, W - 0.14, H - 0.14, sci ? '#565b5e' : '#4b4b47');
  for (let i = 0; i < W * 5; i++) if (hsh(sd, i + 300) > 0.35) s.T(0.1 + i * 0.2, H - 0.05, 0.05 + 0.02 * hsh(sd, i));
}
/** 靠在碼頭的貨車與貨櫃 */
function parkDocks(s, g, x, y, w, sd) {
  s.R(x, y, w, 0.03, '#23262a');
  for (let i = 0, q = x + 0.12; q < x + w - 0.06; q += 0.24, i++) {
    s.R(q - 0.08, y - 0.03, 0.16, 0.05, '#c9b45a');
    const a = hsh(sd, i + 200);
    if (a < 0.45) artCiv(g, q, y + 0.24, -Math.PI / 2, 'truck', sd + i);
    else if (a < 0.7) s.B(q - 0.06, y + 0.06, 0.12, 0.3, ['#b5482e', '#2f6a9a', '#3f7d52', '#c2882e'][(a * 40) & 3]);
  }
}
/** 煙囪：俯視只看得到筒身圓口與長長的影子 */
function parkStack(s, x, y, r) {
  s.P([[x - r, y], [x + r, y - r], [x + r * 7, y + r * 5], [x + r * 5.4, y + r * 7]], 'rgba(0,0,0,.28)'); // prettier-ignore
  s.O(x, y, r, r, '#d6d0c4');
  s.O(x, y, r, r, '#b3392e', r * 0.35);
  s.O(x, y, r * 0.55, r * 0.55, '#1d1b1a');
}
/** 圓形儲槽 */
function parkTank(s, x, y, r, col) {
  s.O(x + r * 0.25, y + r * 0.3, r, r, 'rgba(0,0,0,.35)');
  s.O(x, y, r, r, col);
  s.O(x, y, r * 0.8, r * 0.8, 'rgba(0,0,0,.16)', r * 0.08);
  s.O(x - r * 0.28, y - r * 0.28, r * 0.35, r * 0.35, 'rgba(255,255,255,.3)');
}
/** 太陽能板陣列 */
function parkPV(s, x, y, w, h) {
  for (let q = y; q < y + h - 0.06; q += 0.1) {
    s.R(x, q, w, 0.075, '#1f3a63');
    s.R(x, q, w, 0.012, '#5d86b8');
  }
  for (let q = x + 0.16; q < x + w; q += 0.16) s.R(q, y, 0.012, h - 0.02, 'rgba(190,210,230,.35)');
}
/** 屋頂上一排排的排氣洗滌塔 */
function parkScrub(s, x, y, w, n) {
  for (let i = 0; i < n; i++) {
    const q = x + (w * (i + 0.5)) / n;
    s.R(q - 0.045, y, 0.09, 0.15, '#9aa6ad');
    s.O(q, y + 0.05, 0.034, 0.034, '#eef2f4');
    s.O(q, y + 0.05, 0.018, 0.018, '#4a555c');
  }
}

/** @type {Record<string, (s: any, W: number, H: number, sd: number, g: any) => void>} */
const PARK_ART = {
  // 電子廠：平屋頂、空調機組、正面辦公棟與員工機車
  clean(s, W, H, sd, g) {
    const h = H - 0.52;
    siteBlock(s, 0.14, 0.12, W * 0.68, h, '#a3aeb4', sd);
    s.R(0.14, 0.12 + h * 0.46, W * 0.68, 0.05, '#4d8a6a');
    parkScrub(s, 0.2, 0.16, W * 0.55, Math.round(W * 4));
    siteBlock(s, W * 0.68 + 0.2, 0.16, W * 0.32 - 0.34, h * 0.7, '#7d98a8', sd + 1);
    for (let i = 0; i < W * 6; i++) if (hsh(sd, i + 40) > 0.25) artCiv(g, 0.2 + i * 0.13, H - 0.24, Math.PI / 2, 'scoot', sd + i); // prettier-ignore
  },
  // 鋸齒屋頂的老廠房
  saw(s, W, H, sd, g) {
    const w = W - 0.3,
      h = H - 0.5,
      n = Math.max(3, Math.round(w / 0.22)),
      col = pick7(sd, 3);
    s.B(0.14, 0.12, w, h, col);
    for (let i = 0; i < n; i++) {
      const x = 0.14 + (w * i) / n;
      s.R(x, 0.12, w / n / 3, h, 'rgba(198,222,232,.55)');
      s.R(x + (w / n) * 0.8, 0.12, (w / n) * 0.2, h, 'rgba(0,0,0,.28)');
    }
    for (let y = 0.12 + h / 3; y < h; y += h / 3) s.R(0.14, y, w, 0.012, 'rgba(0,0,0,.3)');
    parkDocks(s, g, 0.2, H - 0.38, W * 0.5, sd);
    s.B(W - 0.42, H - 0.32, 0.26, 0.16, '#b8ab92');
  },
  // 兩三棟不同顏色的鐵皮廠房並排
  hall(s, W, H, sd, g) {
    const n = Math.max(1, Math.round(W)),
      w = (W - 0.24) / n;
    for (let i = 0; i < n; i++) siteHall(s, 0.12 + i * w, 0.12 + 0.06 * (i & 1), w - 0.07, H - 0.56, pick7(sd, i));
    parkDocks(s, g, 0.16, H - 0.36, W - 0.34, sd);
  },
  // 物流倉庫：兩側都是碼頭，屋頂鋪太陽能板
  ware(s, W, H, sd, g) {
    s.B(0.16, 0.14, W - 0.34, H - 0.62, '#b9bfc2');
    s.R(0.16, 0.14, W - 0.34, 0.05, ['#c2572e', '#2f6a9a', '#3f7d52'][sd % 3]);
    parkPV(s, 0.28, 0.3, W * 0.5, H - 0.95);
    for (let i = 0; i < 4; i++) s.R(W * 0.66 + (i & 1) * 0.2, 0.32 + (i >> 1) * 0.24, 0.12, 0.12, '#e2e8ea');
    parkDocks(s, g, 0.2, H - 0.46, W - 0.42, sd);
  },
  // 鋼鐵、鑄造廠：高煙囪、天車軌道與鋼捲
  steel(s, W, H) {
    siteHall(s, 0.14, 0.14, W * 0.62, H - 0.52, '#6f4a3c');
    s.R(0.2, 0.14 + (H - 0.52) * 0.44, W * 0.62 - 0.12, 0.07, '#3a2a24');
    const x = W * 0.62 + 0.24;
    s.R(x, 0.12, W - x - 0.1, H - 0.24, '#57524a');
    for (let i = 0; i < 12; i++) {
      const q = x + 0.07 + (i % 3) * 0.12,
        y = 0.62 + Math.floor(i / 3) * 0.13;
      if (q > W - 0.16 || y > H - 0.18) continue;
      s.O(q, y, 0.045, 0.045, '#8f969c');
      s.O(q, y, 0.018, 0.018, '#3a3633');
    }
    s.R(x - 0.02, 0.5, W - x - 0.06, 0.05, '#d8a02e'); // 天車
    parkStack(s, x + 0.1, 0.26, 0.055);
    if (W > 1.5) parkStack(s, x + 0.3, 0.3, 0.045);
  },
  // 小型化工、油品：防溢堤裡的儲槽與管架
  tank(s, W, H, sd) {
    s.R(0.12, 0.12, W * 0.62, H - 0.3, '#77705f');
    s.R(0.15, 0.15, W * 0.62 - 0.06, H - 0.36, '#53504a');
    const r = 0.13,
      nx = Math.max(1, Math.floor((W * 0.62 - 0.1) / 0.36)),
      ny = Math.max(1, Math.floor((H - 0.34) / 0.36));
    for (let i = 0; i < nx * ny; i++)
      parkTank(s, 0.34 + (i % nx) * 0.36, 0.33 + Math.floor(i / nx) * 0.36, r * (0.8 + 0.3 * hsh(sd, i)), ['#c9ccc4', '#a9b7bd', '#c8b894'][(hsh(sd, i + 9) * 3) | 0]); // prettier-ignore
    for (const o of [0, 0.05, 0.1])
      s.R(W * 0.62 + 0.16 + o, 0.1, 0.022, H - 0.2, ['#c2a24a', '#8d9aa2', '#a5583e'][o * 20]);
    siteBlock(s, W * 0.62 + 0.32, 0.18, Math.max(0.12, W * 0.38 - 0.46), H * 0.4, '#8f8a78', sd);
  },
  // 污水處理場：圓形沉澱池與長方形曝氣池
  water(s, W, H, sd) {
    s.R(0.07, 0.07, W - 0.14, H - 0.14, '#4a6340');
    const r = Math.min(0.36, H * 0.22);
    for (let i = 0; i < Math.floor((W - 0.2) / (r * 2.3)); i++) {
      const x = 0.16 + r + i * r * 2.3;
      s.O(x, 0.14 + r, r, r, '#b2b0a4');
      s.O(x, 0.14 + r, r * 0.88, r * 0.88, '#3b6a63');
      s.O(x, 0.14 + r, r * 0.16, r * 0.16, '#c9c6ba');
      s.L([[x, 0.14 + r], [x + r * 0.86 * Math.cos(i + 1), 0.14 + r + r * 0.86 * Math.sin(i + 1)]], '#d6d3c6', 0.03); // prettier-ignore
    }
    for (let i = 0; i < 4; i++) {
      const w = (W * 0.62) / 4;
      s.R(0.16 + i * w, H - 0.62, w - 0.04, 0.42, '#b2b0a4');
      s.R(0.19 + i * w, H - 0.59, w - 0.1, 0.36, i & 1 ? '#5d6b48' : '#46727a');
    }
    siteBlock(s, W * 0.7, H - 0.6, W * 0.22, 0.34, '#9a9686', sd);
  },
  // 料場：成堆的廢鐵、棧板與堆高機
  scrap(s, W, H, sd, g) {
    s.R(0.08, 0.08, W - 0.16, H - 0.18, '#6a5f4c');
    for (let i = 0; i < W * H * 9; i++) {
      const x = 0.2 + hsh(sd, i) * (W - 0.42),
        y = 0.3 + hsh(sd, i + 60) * (H - 0.56),
        r = 0.05 + 0.07 * hsh(sd, i + 90);
      s.P([[x - r, y], [x, y - r * 0.8], [x + r, y - r * 0.1], [x + r * 0.5, y + r * 0.8], [x - r * 0.6, y + r * 0.7]], ['#8a5a3c', '#7d8287', '#5b6d5a', '#9a8a62'][i & 3]); // prettier-ignore
    }
    siteHut(s, 0.14, 0.12, 0.36, 0.17, '#4f7288');
    s.R(W * 0.55, 0.16, W * 0.35, 0.03, '#d8a02e');
    s.B(W * 0.7, 0.12, 0.12, 0.11, '#d8a02e');
    artAt(g, W * 0.48, 0.24, 0.5, 0.2, (q, P) => wkForklift(q, P, true));
  },
  // 變電站：變壓器、鐵構架與控制室
  power(s, W, H) {
    s.R(0.08, 0.08, W - 0.16, H - 0.18, '#6d6d68');
    for (let x = 0.2; x < W - 0.3; x += 0.26) {
      s.L([[x, 0.16], [x, H * 0.58]], '#aeb4b8', 0.018); // prettier-ignore
      s.L([[x, H * 0.36], [x + 0.26, H * 0.36]], '#aeb4b8', 0.012); // prettier-ignore
      s.R(x - 0.06, H * 0.6, 0.13, 0.12, '#55705f');
      for (let i = 0; i < 3; i++) s.O(x - 0.03 + i * 0.03, H * 0.62, 0.012, 0.012, '#b06a3e');
    }
    s.B(0.16, H - 0.27, Math.min(0.6, W * 0.5), 0.14, '#b3ab97');
  },
  // 停車場
  lot(s, W, H, sd, g) {
    const n = Math.floor((W - 0.2) / 0.17),
      kinds = /** @type {const} */ (['sedan', 'suv', 'van']),
      put = (x, y, i) => hsh(sd, i + 5) > 0.22 && artCiv(g, x, y, Math.PI / 2, kinds[i % 3], sd + i);
    for (let y = 0.1; y < H - 0.36; y += 0.5)
      siteLot(s, 0.1, y, W - 0.2, 0.28, n, '#393b3e', (x, q, i) => put(x, q, i + Math.round(y * 40)));
  },
  // 廠辦與宿舍
  office(s, W, H, sd, g) {
    s.R(0.07, 0.07, W - 0.14, H - 0.14, '#41603a');
    siteBlock(s, 0.16, 0.14, W * 0.55, 0.3, '#b5a98f', sd);
    if (H > 1.4) siteBlock(s, 0.16, 0.44, 0.32, H * 0.36, '#a89c84', sd + 2);
    if (H > 1.4) siteCourt(s, 0.62, 0.62, 0.62, 0.4, '#8a4a3a');
    siteLot(s, 0.16, H - 0.36, W - 0.32, 0.24, Math.floor(W * 5), '#3c3e41', (x, y, i) => hsh(sd, i) > 0.3 && artCiv(g, x, y, Math.PI / 2, 'sedan', sd + i)); // prettier-ignore
    for (let i = 0; i < 4 * W; i++)
      s.T(W * 0.62 + hsh(sd, i + 70) * (W * 0.32), 0.16 + hsh(sd, i + 80) * (H - 0.68), 0.07);
  },
  dorm(s, W, H, sd) {
    s.R(0.07, 0.07, W - 0.14, H - 0.14, '#3f5a38');
    for (let i = 0; i < 2; i++) {
      siteBlock(s, 0.14, 0.13 + i * H * 0.42, W * 0.6, H * 0.26, i ? '#a58d70' : '#b79c7a', sd + i);
      for (let x = 0.2; x < W * 0.6; x += 0.1) s.R(x, 0.13 + i * H * 0.42 + H * 0.24, 0.05, 0.02, '#e8dcc0');
    }
    siteCourt(s, W * 0.68, 0.2, W * 0.24, H * 0.42, '#3f6a86');
    for (let i = 0; i < 4; i++) s.T(W * 0.7 + i * 0.09, H * 0.78, 0.055);
  },
  // 晶圓廠：整片白屋頂、成排洗滌塔、空橋連到支援棟
  fab(s, W, H, sd) {
    const w = W * 0.66;
    s.B(0.14, 0.13, w, H - 0.36, '#dbe1e4');
    s.R(0.14, 0.13, w, 0.04, '#f7fafb');
    for (let y = 0.3; y < H - 0.5; y += 0.3) {
      parkScrub(s, 0.2, y, w - 0.14, Math.round(w * 5));
      s.R(0.18, y + 0.17, w - 0.1, 0.022, '#b9c4ca');
    }
    s.R(0.14, H - 0.31, w, 0.06, '#3a78a0');
    const x = 0.14 + w;
    s.R(x, H * 0.36, 0.16, 0.08, '#a9c4d2');
    siteBlock(s, x + 0.14, 0.16, W - x - 0.28, H * 0.46, '#93a9b5', sd);
    for (let i = 0; i < 3; i++) parkTank(s, x + 0.22 + i * 0.15, H * 0.72, 0.06, '#f0f3f4');
    s.R(x + 0.14, H * 0.82, W - x - 0.28, 0.02, '#8d9aa2');
  },
  // 研發大樓：玻璃帷幕ㄇ字型圍著中庭
  lab(s, W, H, sd) {
    s.R(0.07, 0.07, W - 0.14, H - 0.14, '#466a3f');
    const x = 0.16,
      y = 0.14,
      w = W - 0.34,
      h = H - 0.36,
      t = Math.min(0.3, h * 0.36);
    for (const [a, b, p, q] of [
      [x, y, w, t],
      [x, y, t, h],
      [x + w - t, y, t, h],
    ]) {
      // prettier-ignore
      s.B(a, b, p, q, '#7ba6ba');
      s.R(a + 0.035, b + 0.035, p - 0.07, q - 0.07, '#aebfc7');
      for (let i = 0.08; i < Math.max(p, q) - 0.05; i += 0.09)
        p > q ? s.R(a + i, b, 0.01, q, 'rgba(30,60,80,.3)') : s.R(a, b + i, p, 0.01, 'rgba(30,60,80,.3)');
    }
    roofKit(s, x + 0.05, y + 0.04, w - 0.1, t - 0.08, sd);
    if (w - t * 2 > 0.2) {
      s.O(x + w / 2, y + t + (h - t) * 0.55, 0.11, 0.09, '#d5cbb0');
      s.O(x + w / 2, y + t + (h - t) * 0.55, 0.06, 0.05, '#4f9ab0');
      for (const f of [-1, 1]) s.T(x + w / 2 + f * 0.17, y + h - 0.06, 0.06);
    }
  },
  // 整片太陽能屋頂的廠房
  solar(s, W, H, sd) {
    s.B(0.13, 0.12, W - 0.28, H - 0.34, '#cfd5d8');
    parkPV(s, 0.2, 0.2, W * 0.62, H - 0.5);
    parkScrub(s, W * 0.62 + 0.28, 0.2, W * 0.38 - 0.46, Math.max(1, Math.round(W * 1.6)));
    s.R(W * 0.62 + 0.26, H * 0.5, W * 0.38 - 0.46, 0.14, '#7fa0b0');
    for (let i = 0; i < W * 3; i++) if (hsh(sd, i) > 0.4) s.T(0.24 + i * 0.32, H - 0.13, 0.05);
  },
  // 特殊氣體供應站：直立與臥式氣槽、蒸發器
  gas(s, W, H, sd) {
    s.R(0.08, 0.08, W - 0.16, H - 0.18, '#7a7d7d');
    for (let i = 0; i < W * 3; i++) parkTank(s, 0.22 + i * 0.29, 0.26, 0.085, i % 3 === 1 ? '#6fa3c4' : '#eef1f2');
    for (let i = 0; i < 3; i++) {
      s.B(0.16, 0.46 + i * 0.12, W * 0.45, 0.075, i === 1 ? '#8fb7cc' : '#e4e8ea');
      for (const o of [0.1, 0.3]) s.R(0.16 + W * o, 0.46 + i * 0.12, 0.015, 0.075, '#59666e');
    }
    for (let i = 0; i < 5; i++) s.R(W * 0.62 + i * 0.05, 0.46, 0.03, 0.28, '#b9c9d1');
    s.R(0.1, 0.4, W - 0.2, 0.016, '#d8b84a');
    if (sd & 1) s.B(W * 0.62, H - 0.22, W * 0.26, 0.09, '#a4937a');
  },
  // 滯洪池公園
  pond(s, W, H, sd) {
    s.R(0, 0, W + 0.03, H + 0.03, '#43663a');
    s.O(W / 2, H / 2, W * 0.42, H * 0.38, '#b7a988');
    s.O(W / 2, H / 2, W * 0.39, H * 0.34, '#4c6d42');
    s.O(W / 2, H / 2, W * 0.34, H * 0.28, '#2f6f86');
    s.O(W * 0.42, H * 0.42, W * 0.12, H * 0.07, 'rgba(200,230,240,.22)');
    s.R(W / 2 - 0.02, H * 0.12, 0.04, H * 0.42, '#c8b48a');
    s.O(W / 2, H * 0.54, 0.09, 0.09, '#8a4a3a');
    for (let i = 0; i < 14 * W; i++) {
      const a = (i / (14 * W)) * TAU;
      s.T(W / 2 + Math.cos(a) * W * 0.46, H / 2 + Math.sin(a) * H * 0.44, 0.045 + 0.03 * hsh(sd, i));
    }
  },
  // 園區服務中心：圓形廣場、餐廳與接駁車
  hub(s, W, H, sd, g) {
    s.R(0.07, 0.07, W - 0.14, H - 0.14, '#8d8674');
    s.O(W * 0.32, H * 0.42, 0.28, 0.28, '#c9bfa6');
    s.O(W * 0.32, H * 0.42, 0.22, 0.22, '#a5b8bf');
    s.O(W * 0.32, H * 0.42, 0.1, 0.1, '#dfe8ea');
    siteBlock(s, W * 0.6, 0.14, W * 0.32, H * 0.42, '#b0835a', sd);
    artCiv(g, W * 0.5, H - 0.22, 0, 'bus', sd);
    for (let i = 0; i < 5; i++) s.T(0.14 + i * 0.1, H - 0.34 + 0.02 * (i & 1), 0.045);
  },
  // 立體停車塔：屋頂也停車，一側是螺旋車道
  carpark(s, W, H, sd, g) {
    s.B(0.13, 0.14, W - 0.5, H - 0.36, '#8b8d8f');
    siteLot(s, 0.17, 0.18, W - 0.58, 0.26, Math.max(3, Math.floor(W * 4)), '#6b6d70', (x, y, i) => hsh(sd, i) > 0.35 && artCiv(g, x, y, Math.PI / 2, 'sedan', sd + i)); // prettier-ignore
    s.O(W - 0.26, H * 0.42, 0.17, 0.17, '#97999b');
    s.O(W - 0.26, H * 0.42, 0.12, 0.12, '#55585b', 0.05);
    s.O(W - 0.26, H * 0.42, 0.05, 0.05, '#3f5a38');
  },
  // 冰水主機與冷卻水塔
  chill(s, W, H, sd) {
    s.B(0.13, 0.13, W - 0.28, H * 0.34, '#93a4ac');
    roofKit(s, 0.16, 0.15, W - 0.34, H * 0.3, sd);
    const n = Math.max(2, Math.floor((W - 0.2) / 0.27));
    for (let i = 0; i < n; i++) {
      const x = 0.15 + i * 0.27;
      s.B(x, H * 0.55, 0.22, 0.22, '#c4ccd0');
      s.O(x + 0.11, H * 0.55 + 0.11, 0.085, 0.085, '#39454c');
      s.L([[x + 0.04, H * 0.55 + 0.11], [x + 0.18, H * 0.55 + 0.11]], '#aebac0', 0.02); // prettier-ignore
    }
    s.R(0.14, H * 0.5, W - 0.3, 0.025, '#4a8ab0');
  },
};

/** 遠景的一塊廠區：鋪面、退縮不等的主棟與附屬棟，圓槽、水池各有輪廓 */
function parkFar(m, c) {
  const [col, col2, sh] = PARK_FAR[m.k],
    x = (m.x0 + 0.08) * c,
    y = (m.y0 + 0.08) * c,
    w = (m.w - 0.2) * c,
    h = (m.h - 0.2) * c,
    wide = w >= h,
    R = (/** @type {string} */ f, a, b, p, q) => (
      (ctx.fillStyle = f),
      ctx.fillRect(x + w * a, y + h * b, w * p, h * q)
    ),
    dot = (a, b, r) => (ctx.moveTo(x + w * a + r, y + h * b), ctx.arc(x + w * a, y + h * b, r, 0, TAU));
  if (c < 5) return R(col, 0, 0, 1, 1); // 整張地圖縮到最遠時一座一塊顏色
  R(sh === 'p' ? col : '#2e2f2d', 0, 0, 1, 1);
  if (sh === 'p') {
    ctx.fillStyle = col2;
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.5, w * 0.34, h * 0.3, hsh(m.sd, 12) - 0.5, 0, TAU);
    ctx.fill();
    return;
  }
  if (sh === 'o') {
    R(col, 0.06, 0.06, 0.88, 0.86);
    const n = Math.max(2, Math.min(5, Math.round((wide ? m.w : m.h) * 1.6))),
      r = Math.min(w, h) * 0.17;
    ctx.fillStyle = col2;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const u = (i + 0.6) / (n + 0.2);
      wide ? dot(u, 0.32, r) : dot(0.32, u, r);
      if (hsh(m.sd, i + 20) > 0.45) wide ? dot(u, 0.7, r * 0.7) : dot(0.7, u, r * 0.7);
    }
    ctx.fill();
    return;
  }
  if (sh === 'f') {
    R(col, 0.05, 0.05, 0.9, 0.88);
    for (let i = 0; i < 3; i++)
      wide ? R(col2, 0.1, 0.16 + i * 0.26, 0.5 + 0.3 * hsh(m.sd, i + 20), 0.1) : R(col2, 0.16 + i * 0.26, 0.1, 0.1, 0.5 + 0.3 * hsh(m.sd, i + 20)); // prettier-ignore
    return;
  }
  // 主棟占長邊六到八成，附屬棟縮進去，剩下是廠內道路
  const a = 0.56 + 0.2 * hsh(m.sd, 11),
    inset = 0.08 + 0.2 * hsh(m.sd, 13),
    flip = hsh(m.sd, 14) < 0.5,
    B = (f, u, v, p, q) => {
      const u2 = flip ? 1 - u - p : u;
      wide ? R(f, u2, v, p, q) : R(f, v, u2, q, p);
    };
  B('rgba(0,0,0,.35)', 0.08, 0.1, a, 0.82);
  B(col, 0.05, 0.06, a, 0.8);
  B(col2, a + 0.1, inset, 0.86 - a, 0.72 - inset);
  if (sh === 's') for (let i = 1; i < 5; i++) B('rgba(0,0,0,.2)', 0.05 + (a * i) / 5, 0.06, a / 14, 0.8);
  else {
    B('rgba(255,255,255,.1)', 0.05, 0.06, a, 0.1);
    B('rgba(0,0,0,.16)', 0.05 + a * 0.2, 0.32, a * 0.5, 0.2);
  }
}
/** 畫面範圍內的廠區；遠景只畫輪廓 */
function parkPass(c, x0, x1, y0, y1) {
  const far = mapLod(c) === 0;
  for (const m of parkPlots()) {
    if (m.x0 > x1 || m.x0 + m.w <= x0 || m.y0 > y1 || m.y0 + m.h <= y0) continue;
    if (far) parkFar(m, c);
    else
      siteFrame(m, c, siteTurn(m) + (hsh(m.sd, 7) < 0.4 ? 2 : 0), (s, W, H, _, g) => {
        parkBase(s, W, H, m.sd, m.k in { fab: 1, lab: 1, solar: 1, gas: 1, hub: 1, carpark: 1, chill: 1 });
        PARK_ART[m.k](s, W, H, m.sd, g);
      });
  }
}
/** 廠區的夜間照明：[x, y, 半徑, 顏色]（格） */
const parkLamps = () =>
  parkPlots().map((m) => {
    const cold = m.k === 'fab' || m.k === 'lab' || m.k === 'gas' || m.k === 'chill',
      p = /** @type {SiteLamp[]} */ ([]);
    for (let i = 0; i < Math.max(1, m.w * m.h - 1); i++)
      p.push([m.x0 + 0.2 + (m.w - 0.4) * hsh(m.sd, i + 50), m.y0 + 0.2 + (m.h - 0.4) * hsh(m.sd, i + 55), 0.45, cold ? '214,232,255' : '255,206,140']); // prettier-ignore
    return { m, p };
  });
