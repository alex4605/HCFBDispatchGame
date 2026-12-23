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
/** @param {string} key SITE_FAR 的鍵 @param {{ x0: number, y0: number, w: number, h: number }} m @param {number} c */
function siteFar(key, m, c) {
  for (const [x, y, w, h, col] of SITE_FAR[key](m.w, m.h)) {
    ctx.fillStyle = FAR_COL[col];
    ctx.fillRect((m.x0 + x) * c, (m.y0 + y) * c, Math.max(1, w * c), Math.max(1, h * c));
  }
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
