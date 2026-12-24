// 大設施的遠景：不用一個圖示代表，照用途分成幾塊顏色，縮小時一眼認得出輪廓
// 跑道與停機坪灰、海水藍、碼頭淺灰、營區軍綠、草地綠、航廈與醫院灰白
'use strict';
const FAR_COL = {
  grass: '#33502f',
  camp: '#4a5a34',
  yard: '#5c6a42',
  dirt: '#7a6e52',
  runway: '#7c828a',
  apron: '#555c65',
  sea: '#1b4f78',
  quay: '#99968a',
  hall: '#aebdca',
  hosp: '#dde4e8',
  school: '#a79a7c',
};
/** [x, y, 寬, 高, 顏色]，單位是格，從園區左上角起算 @type {Record<string, (W: number, H: number) => [number, number, number, number, keyof typeof FAR_COL][]>} */
const SITE_FAR = {
  navy: (W, H) => [
    [0, 0, 6, H, 'sea'],
    [6, 0, W - 6, H, 'camp'],
    // 防波堤、突堤與岸壁
    [0.1, 0, 5.9, 0.35, 'quay'],
    [0.1, 0, 0.35, 4.2, 'quay'],
    [0.1, 6.9, 0.35, H - 6.9, 'quay'],
    [0.1, H - 0.35, 5.9, 0.35, 'quay'],
    [1, 2.1, 5, 0.5, 'quay'],
    [2.3, 5.25, 3.7, 0.5, 'quay'],
    [1, 8.35, 5, 0.5, 'quay'],
    [6, 0, 0.7, H, 'quay'],
    [7, 0.4, 5.6, 4.6, 'yard'],
    [14.9, 0.1, 3, 4, 'hosp'],
    [7, 5.8, 3.4, 1.8, 'dirt'],
    [7, 8, 5.4, 2.6, 'yard'],
    [13.2, 6.8, 4, 2.4, 'grass'],
  ],
  afb: (W, H) => [
    [0, 0, W, H, 'grass'],
    [0.4, AFB.ry, W - 0.8, 1, 'runway'],
    [AFB.links[0], AFB.ty, AFB.links[3] - AFB.links[0] + 0.9, 0.6, 'apron'],
    [0.6, 3.6, 12.6, 1.5, 'apron'],
    [0.6, 5.3, 12.6, H - 5.6, 'camp'],
    [AFB_ACAD, 3.6, 5, 2.6, 'apron'],
    [AFB_ACAD + 0.2, 6.4, 4.6, H - 6.8, 'yard'],
    [AFB_ACAD + 5.6, 3.7, W - AFB_ACAD - 6, H - 4.1, 'school'],
  ],
  army: (W, H) => [
    [0, 0, W, H, 'camp'],
    [0, ARMY_ROAD.y - 0.15, W, 0.3, 'apron'],
    [0.4, 0.1, 3.2, 0.5, 'school'],
    [0.25, 0.8, 3.5, 1.95, 'dirt'],
    [4.3, 0.15, 3.4, 0.75, 'school'],
    [4.3, 1.2, 2.5, 1.5, 'grass'],
    [0.3, 3.4, 3.4, 1.7, 'school'],
    [4.3, 3.3, 2.1, 1.9, 'apron'],
    [6.6, 3.3, 1.3, 2.5, 'dirt'],
  ],
  airport: (W, H) => {
    const ry = AL.runways[0],
      ty = AL.twys[0];
    return [
      [0, 0, W, H, 'grass'],
      [AL.rx[0] - 1.3, ry, AL.rx[1] - AL.rx[0] + 3.6, 1, 'runway'],
      [AL.rx[0], ty + 0.1, AL.rx[1] - AL.rx[0] + 1, 0.8, 'apron'],
      [4, 1.6, 16.6, ty - 1.5, 'apron'],
      [22, 1.6, W - 22.2, ty - 1.5, 'apron'],
      [6, 2, 12, 1.1, 'hall'],
      [AL.cargo[0], 2, AL.cargo[1] - AL.cargo[0] + 1, 1, 'hall'],
      [AL.hangar[0], 2, 2.6, 1, 'hall'],
    ];
  },
};
const FAR_SOFT = { grass: 1, camp: 1, yard: 1, dirt: 1 };
/** 分區裡的輪廓：營舍、樹、飛機、軍艦、標線；座標與大小用格，由 siteFar 換算 @type {Record<string, (s: { R: (x: number, y: number, w: number, h: number, col: string) => void, O: (x: number, y: number, r: number, col: string) => void, J: (x: number, y: number, k: number) => void }, x: number, y: number, w: number, h: number, sd: number) => void>} */
const FAR_ART = {
  runway(s, x, y, w, h) {
    for (let a = 1.2; a < w - 1.2; a += 0.9) s.R(x + a, y + h / 2 - 0.03, 0.5, 0.06, 'rgba(240,240,235,.6)');
    for (const a of [0.25, w - 0.75]) for (let b = 0.14; b < h - 0.1; b += 0.18) s.R(x + a, y + b, 0.5, 0.08, 'rgba(240,240,235,.55)'); // prettier-ignore
  },
  apron(s, x, y, w, h, sd) {
    if (h < 1) return s.R(x, y + h / 2 - 0.02, w, 0.04, 'rgba(216,184,74,.5)');
    s.R(x, y + h * 0.82, w, 0.04, 'rgba(216,184,74,.4)');
    if (w < 4) return; // 營區的集合場沒有飛機
    for (let a = 0.9, i = 0; a < w - 0.7; a += 1.25, i++) if (hsh(sd, i + 3) > 0.3) s.J(x + a, y + h * 0.6, 0.42);
  },
  hall(s, x, y, w, h) {
    s.R(x, y + h * 0.42, w, 0.06, 'rgba(255,255,255,.5)');
    s.R(x, y + h - 0.12, w, 0.12, 'rgba(40,70,95,.55)');
    for (let a = 0.6; a < w - 0.2; a += 1.25) s.R(x + a, y + h, 0.09, 0.34, '#8d979f');
  },
  hosp(s, x, y, w, h) {
    s.R(x + w * 0.16, y + h * 0.5, w * 0.66, h * 0.16, 'rgba(60,80,95,.25)');
    s.R(x + w * 0.4, y + h * 0.7, w * 0.2, h * 0.2, '#56764f');
  },
  school(s, x, y, w, h, sd) {
    for (let b = 0.12, i = 0; b < h - 0.2; b += 0.75, i++)
      for (let a = 0.12; a < w - 0.4; a += 1.5) {
        if (hsh(sd, i * 7 + a) < 0.15) s.O(x + a + 0.4, y + b + 0.25, 0.2, '#48603a');
        else s.R(x + a, y + b, Math.min(1.2, w - a - 0.12), Math.min(0.42, h - b - 0.1), '#6d5d48');
      }
  },
  yard(s, x, y, w, h, sd) {
    farHuts(s, x, y, w, h, sd, '#6b6650');
  },
  camp(s, x, y, w, h, sd) {
    if (w * h < 60) farHuts(s, x, y, w, h, sd, '#5f5b49');
    else
      for (let i = 0; i < w * 3; i++)
        s.O(x + w * hsh(sd, i + 20), y + h * hsh(sd, i + 90), 0.12 + 0.1 * hsh(sd, i), '#35482a');
  },
  dirt(s, x, y, w, h, sd) {
    for (let i = 0; i < 3; i++)
      s.R(x + 0.2, y + h * (0.22 + i * 0.26), w * (0.5 + 0.35 * hsh(sd, i)), 0.07, 'rgba(50,40,28,.4)');
  },
  grass(s, x, y, w, h, sd) {
    for (let i = 0; i < Math.min(90, w * 2.5); i++) s.O(x + w * hsh(sd, i + 20), y + h * hsh(sd, i + 140), 0.08 + 0.1 * hsh(sd, i), 'rgba(28,48,26,.7)'); // prettier-ignore
  },
  sea(s, x, y, w, h, sd) {
    // 靠在突堤兩側的軍艦
    for (const [a, b, l] of [
      [1.6, 1.86, 2.4],
      [1.4, 2.82, 3],
      [2.8, 5.03, 2.1],
      [1.7, 8.12, 2.7],
      [2.1, 9.06, 2.2],
    ]) {
      // prettier-ignore
      if (hsh(sd, a * 10) < 0.15) continue;
      s.R(x + a, y + b - 0.12, l, 0.24, '#8b959c');
      s.R(x + a + l * 0.32, y + b - 0.07, l * 0.34, 0.14, '#5d676e');
      s.O(x + a + l, y + b, 0.12, '#8b959c');
    }
  },
};
/** 成排的營舍，間或種樹 */
function farHuts(s, x, y, w, h, sd, col) {
  for (let b = 0.3, i = 0; b < h - 0.4; b += 0.85, i++)
    for (let a = 0.3, j = 0; a < w - 0.9; a += 1.35, j++) {
      const v = hsh(sd, i * 11 + j);
      if (v < 0.25) s.O(x + a + 0.4, y + b + 0.2, 0.22, '#35482a');
      else {
        s.R(x + a + 0.06, y + b + 0.06, 0.95, 0.34, 'rgba(0,0,0,.3)');
        s.R(x + a, y + b, 0.95, 0.34, v < 0.45 ? '#7a5a48' : col);
        s.R(x + a, y + b + 0.15, 0.95, 0.04, 'rgba(255,255,255,.18)');
      }
    }
}
/** @param {string} key SITE_FAR 的鍵 @param {{ x0: number, y0: number, w: number, h: number }} m @param {number} c */
function siteFar(key, m, c) {
  const s = {
    R: (x, y, w, h, col) => ((ctx.fillStyle = col), ctx.fillRect(x * c, y * c, w * c, h * c)),
    O: (x, y, r, col) => ((ctx.fillStyle = col), ctx.beginPath(), ctx.arc(x * c, y * c, r * c, 0, TAU), ctx.fill()),
    // 停機坪上的飛機：機身、主翼、尾翼
    J: (x, y, k) => {
      s.R(x - k * 0.1, y - k, k * 0.2, k * 1.9, '#d9dee2');
      s.R(x - k, y - k * 0.25, k * 2, k * 0.32, '#c3cad0');
      s.R(x - k * 0.4, y + k * 0.65, k * 0.8, k * 0.2, '#c3cad0');
    },
  };
  SITE_FAR[key](m.w, m.h).forEach(([x, y, w, h, col], i) => {
    const px = (m.x0 + x) * c,
      py = (m.y0 + y) * c,
      pw = Math.max(1, w * c),
      ph = Math.max(1, h * c);
    ctx.fillStyle = FAR_COL[col];
    if (col in FAR_SOFT && i) {
      rr(px, py, pw, ph, Math.min(pw, ph) * 0.18);
      ctx.fill();
    } else ctx.fillRect(px, py, pw, ph);
    if (c >= 7 && FAR_ART[col]) FAR_ART[col](s, m.x0 + x, m.y0 + y, w, h, i * 131 + key.length);
  });
}
/** 湖岸輪廓：不規則的圓滑曲線（園區座標的點） */
function lakeRim(W, H, e, grow) {
  const p = [],
    n = Math.max(28, (W + H) * 5);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      ca = Math.cos(a),
      sa = Math.sin(a),
      sq = Math.pow(Math.pow(Math.abs(ca), 3) + Math.pow(Math.abs(sa), 3), -1 / 3), // 介於圓與方之間
      k = sq * (1 - e + 0.06 * Math.sin(a * 3 + W) + 0.035 * Math.sin(a * 7 + H)) + grow;
    p.push([W / 2 + (ca * k * W) / 2, H / 2 + (sa * k * H) / 2]);
  }
  return p;
}
/** 低倍率地圖上的湖面（取代方塊圖示） */
function lakeFar(m, c) {
  ctx.save();
  ctx.translate(m.x0 * c, m.y0 * c);
  ctx.scale(c, c);
  const s = sightPen(ctx);
  s.R(0, 0, m.w, m.h, '#1c2f20');
  s.P(lakeRim(m.w, m.h, 0.12, 0), '#17405a');
  ctx.restore();
}
