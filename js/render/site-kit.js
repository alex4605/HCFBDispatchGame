// 園區俯視圖共用工具：把整座園區當成一張圖畫一次（不再逐格重畫），並讓現成的車輛、人員素材以「格」為單位擺放
// 園區座標：左上角為原點，一格＝1（20 公尺）；x 為長邊。turn 為整張圖順時針轉幾個 90 度
'use strict';

/** 長邊朝哪裡：直向的地就把圖轉 90 度（用旋轉而不是鏡射，字才不會反） @param {any} m */
const siteTurn = (m) => (m.h > m.w ? 1 : 0);

/** 這次只重畫地圖的哪一塊（格，[x0, y0, x1, y1]）；null 為全部。map-cache.js 分塊畫底圖時設定 @type {number[] | null} */
let SITE_CLIP = null;
/** 目前園區裡需要畫的範圍（園區座標）：範圍外的素材直接略過，不然每一小塊都要把整座基地的飛機車輛畫一遍 @type {number[] | null} */
let siteCull = null;
/** 以 (x, y) 為中心、半徑 r 的東西是不是在要畫的範圍外 */
const siteOff = (x, y, r) =>
  !!siteCull && (x + r < siteCull[0] || y + r < siteCull[1] || x - r > siteCull[2] || y - r > siteCull[3]);
/** 把要畫的範圍換成園區座標 @param {any} m @param {number} turn */
function siteCullSet(m, turn) {
  siteCull = null;
  if (!SITE_CLIP) return;
  const [a, b, c, d] = SITE_CLIP.map((v, i) => v - (i & 1 ? m.y0 : m.x0));
  siteCull =
    turn === 1
      ? [b, m.w - c, d, m.w - a]
      : turn === 2
        ? [m.w - c, m.h - d, m.w - a, m.h - b]
        : turn === 3
          ? [m.h - d, a, m.h - b, c]
          : [a, b, c, d];
}

/** 在園區座標裡畫 @param {(s: any, W: number, H: number, m: any, g: any) => void} fn */
function siteFrame(m, c, turn, fn) {
  const g = ctx,
    odd = turn & 1;
  g.save();
  g.translate(m.x0 * c, m.y0 * c);
  g.beginPath();
  g.rect(0, 0, m.w * c + 0.6, m.h * c + 0.6);
  g.clip();
  g.scale(c, c);
  if (turn === 1) g.transform(0, 1, -1, 0, m.w, 0);
  else if (turn === 2) g.transform(-1, 0, 0, -1, m.w, m.h);
  else if (turn === 3) g.transform(0, -1, 1, 0, 0, m.h);
  g.lineCap = 'butt';
  g.lineJoin = 'round';
  siteCullSet(m, turn);
  fn(sightPen(g), odd ? m.h : m.w, odd ? m.w : m.h, m, g);
  siteCull = null;
  g.restore();
}
/** 園區座標換成地圖像素（會動的人車用）；回傳 [x, y, 圖面轉角] */
function sitePt(m, c, turn, x, y) {
  const p = turn === 1 ? [m.w - y, x] : turn === 2 ? [m.w - x, m.h - y] : turn === 3 ? [y, m.h - x] : [x, y];
  return [(m.x0 + p[0]) * c, (m.y0 + p[1]) * c, (turn * Math.PI) / 2];
}

/** 停著的車不亮警示燈（tac-pol-*.js 與 tacSideLights 會看這個旗標） */
let PARKED = false;
/** 把以像素為單位的素材縮到園區座標：a 朝向、len 長度（格）；fn 收到畫筆與標準長度 64 */
function artAt(g, x, y, a, len, fn) {
  if (siteOff(x, y, len)) return;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.scale(len / 64, len / 64);
  PARKED = true;
  try {
    fn(g, 64);
  } finally {
    PARKED = false;
    g.restore();
  }
}
/** 軍用越野車 @param {'open'|'hardtop'|'turret'} v */
const artHmv = (g, x, y, a, id, v) =>
  artAt(g, x, y, a, 0.25, (q, L) => tacRtfCar(q, 'infantry', L, L * 0.47, 0, 0, id, 0, v));
/** 警車 @param {'patrol'|'swat'|'npasog'} k @param {string} [v] 差分 */
const artPol = (g, x, y, a, k, id, v) =>
  artAt(g, x, y, a, k === 'patrol' ? 0.24 : 0.3, (q, L) => tacRtfCar(q, k, L, L * 0.43, 0, 0, id, 0, v));
const artMoto = (g, x, y, a, id) => artAt(g, x, y, a, 0.1, (q, L) => tacRtfMoto(q, L, L * 0.42, 0, id));
/** 民車 @param {'sedan'|'suv'|'van'|'bus'|'truck'|'scoot'} k */
const artCiv = (g, x, y, a, k, id) => {
  const L = k === 'bus' ? 0.55 : k === 'truck' ? 0.38 : k === 'scoot' ? 0.1 : 0.22,
    col = ['#c9ced6', '#8a2f2a', '#2f4f7a', '#e6e4dc', '#3c4148', '#6a7a5a'][(hsh(id | 0, 17) * 6) | 0];
  artAt(g, x, y, a, L, (q, P) => {
    if (k !== 'scoot') {
      q.fillStyle = 'rgba(0,0,0,.3)';
      q.fillRect(-P / 2 + 2, -P * 0.18 + 3, P, P * 0.38);
    }
    tacRdCivCar(q, k, P, k === 'bus' ? P * 0.23 : k === 'truck' ? P * 0.32 : P * 0.42, col, {
      T: 0,
      h: hsh(id | 0, 18),
      park: true,
    });
  });
};
/** 軍警人員 @param {string} tier 見 TAC_POL_LOOK */
const artMan = (g, x, y, a, tier, o) => artAt(g, x, y, a, 0.2, (q) => tacRtfOfficer(q, tier, 8, o || {}));

/** 園區座標裡寫字；h 為字高（格）。字級小於 1 時瀏覽器排版會跑掉，所以用 40px 再縮小 */
function siteText(g, x, y, a, txt, h, col) {
  if (siteOff(x, y, h * txt.length)) return;
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.scale(h / 40, h / 40);
  g.fillStyle = col || 'rgba(242,240,230,.85)';
  g.font = '700 40px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(txt, 0, 0);
  g.restore();
}

/** 屋頂設備：冷氣機、不鏽鋼水塔、通風球，依 seed 散布 */
function roofKit(s, x, y, w, h, seed) {
  if (siteOff(x + w / 2, y + h / 2, (w + h) / 2)) return;
  const n = Math.min(9, Math.max(2, Math.round(w * h * 14)));
  for (let i = 0; i < n; i++) {
    const a = hsh(seed, i * 3 + 1),
      px = x + 0.05 + a * Math.max(0.01, w - 0.16),
      py = y + 0.06 + hsh(seed, i * 3 + 2) * Math.max(0.01, h - 0.15);
    if (i % 3 === 0) {
      s.O(px + 0.045, py + 0.05, 0.034, 0.034, 'rgba(0,0,0,.3)');
      s.O(px + 0.035, py + 0.035, 0.034, 0.034, '#c3ccd2');
      s.O(px + 0.028, py + 0.028, 0.014, 0.014, '#eef3f5');
    } else {
      s.R(px + 0.008, py + 0.01, 0.075, 0.05, 'rgba(0,0,0,.28)');
      s.R(px, py, 0.075, 0.05, '#8c949a');
      s.O(px + 0.025, py + 0.025, 0.017, 0.017, '#474e54');
    }
  }
}
/** 平屋頂大樓：女兒牆與屋頂設備 */
function siteBlock(s, x, y, w, h, col, seed) {
  s.B(x, y, w, h, col);
  s.L(
    [
      [x + 0.02, y + 0.02],
      [x + w - 0.02, y + 0.02],
      [x + w - 0.02, y + h - 0.02],
      [x + 0.02, y + h - 0.02],
      [x + 0.02, y + 0.02],
    ],
    'rgba(255,255,255,.2)',
    0.012,
  );
  roofKit(s, x, y, w, h, seed);
}
/** 浪板屋頂的棚廠、倉庫；中間是屋脊，隔幾道有採光板 */
function siteHall(s, x, y, w, h, col) {
  s.B(x, y, w, h, col);
  s.R(x, y + h / 2, w, h / 2, 'rgba(0,0,0,.16)');
  const n = Math.max(4, Math.round(w / 0.07));
  for (let i = 1; i < n; i++)
    s.R(x + (w * i) / n, y, i % 5 ? 0.006 : 0.03, h, i % 5 ? 'rgba(255,255,255,.12)' : 'rgba(200,225,235,.28)');
  s.R(x, y + h / 2 - 0.008, w, 0.016, 'rgba(255,255,255,.3)');
}
/** 斜屋頂營舍 */
function siteHut(s, x, y, w, h, col) {
  s.B(x, y, w, h, col);
  s.R(x, y + h / 2, w, h / 2, 'rgba(0,0,0,.2)');
  s.R(x, y + h / 2 - 0.007, w, 0.014, 'rgba(255,255,255,.28)');
  for (let q = x + 0.1; q < x + w - 0.05; q += 0.16) s.R(q, y + h - 0.012, 0.06, 0.012, 'rgba(255,214,140,.35)');
}
/** 停車場：n 格車位，車頭朝 a；fn(x, y, i) 畫第 i 格的車 */
function siteLot(s, x, y, w, h, n, col, fn) {
  s.R(x, y, w, h, col);
  for (let i = 0; i <= n; i++) s.R(x + (w * i) / n - 0.004, y + 0.02, 0.008, h - 0.04, 'rgba(235,232,215,.4)');
  for (let i = 0; i < n; i++) fn(x + (w * (i + 0.5)) / n, y + h / 2, i);
}
/** 直升機坪 */
function siteHelipad(s, x, y, r) {
  s.O(x, y, r, r, '#4c5053');
  s.O(x, y, r * 0.86, r * 0.86, '#e8c65a', r * 0.07);
  const t = r * 0.13;
  s.R(x - r * 0.36, y - r * 0.44, t, r * 0.88, '#f1efe6');
  s.R(x + r * 0.36 - t, y - r * 0.44, t, r * 0.88, '#f1efe6');
  s.R(x - r * 0.36, y - t / 2, r * 0.72, t, '#f1efe6');
}
/** 操場：紅土或 PU 跑道、分道線與草地 */
function siteTrack(s, x, y, rx, ry, col) {
  s.O(x, y, rx, ry, col || '#a4553f');
  for (const k of [0.94, 0.88, 0.82]) s.O(x, y, rx * k, ry * k, 'rgba(255,255,255,.35)', 0.007);
  s.O(x, y, rx * 0.75, ry * 0.75, '#4b7a3d');
  for (let i = -2; i < 3; i += 2) s.R(x + i * rx * 0.2 - rx * 0.1, y - ry * 0.5, rx * 0.2, ry, 'rgba(255,255,255,.05)');
  s.R(x + rx * 0.2, y + ry * 0.76, 0.012, ry * 0.22, '#f4f2ea'); // 終點線
}
/** 籃球場 */
function siteCourt(s, x, y, w, h, col) {
  s.R(x, y, w, h, col);
  const l = 'rgba(255,255,255,.65)';
  s.L(
    [
      [x + 0.015, y + 0.015],
      [x + w - 0.015, y + 0.015],
      [x + w - 0.015, y + h - 0.015],
      [x + 0.015, y + h - 0.015],
      [x + 0.015, y + 0.015],
    ],
    l,
    0.007,
  );
  s.R(x + w / 2 - 0.004, y + 0.015, 0.008, h - 0.03, l);
  s.O(x + w / 2, y + h / 2, h * 0.15, h * 0.15, l, 0.007);
  for (const q of [x + 0.015, x + w - 0.015 - w * 0.17])
    s.R(q, y + h * 0.33, w * 0.17, h * 0.34, 'rgba(255,255,255,.22)');
}
/** 大門：崗亭、紅白柵欄 @param {number} a 出口方向 */
function siteGate(s, g, x, y, a) {
  if (siteOff(x, y, 0.4)) return;
  const cull = siteCull;
  siteCull = null; // 以下座標以大門為原點
  g.save();
  g.translate(x, y);
  g.rotate(a);
  s.B(-0.05, -0.26, 0.12, 0.12, '#d8dce0');
  s.R(-0.03, -0.24, 0.08, 0.08, '#33465a');
  for (let i = 0; i < 6; i++) s.R(0.02, -0.14 + i * 0.05, 0.018, 0.05, i % 2 ? '#f1f1ec' : '#c8332c');
  g.restore();
  siteCull = cull;
}
/** 圍牆；skip 為不圍的邊（'l' 'r' 't' 'b'） */
function siteFence(s, W, H, skip, x0) {
  const a = x0 || 0.035,
    p = { t: [a, 0.035, W - a - 0.035, 0.016], b: [a, H - 0.05, W - a - 0.035, 0.016] };
  for (const k of ['t', 'b']) if (!skip.includes(k)) s.R(p[k][0], p[k][1], p[k][2], p[k][3], '#a9a698');
  if (!skip.includes('l')) s.R(a, 0.035, 0.016, H - 0.07, '#a9a698');
  if (!skip.includes('r')) s.R(W - 0.05, 0.035, 0.016, H - 0.07, '#a9a698');
}

/**
 * 會記住哪裡已經蓋了東西的畫筆：矩形與圓形都記下佔地，最後用 plant 在空地上種樹
 * @param {any} s
 */
function sitePlan(s) {
  /** @type {number[][]} [x, y, 寬, 高] */
  const used = [];
  return Object.assign({}, s, {
    used,
    R: (x, y, w, h, col) => {
      used.push([x, y, w, h]);
      s.R(x, y, w, h, col);
    },
    B: (x, y, w, h, col) => {
      used.push([x, y, w, h]);
      s.B(x, y, w, h, col);
    },
    O: (x, y, rx, ry, col, lw) => {
      used.push([x - rx, y - ry, rx * 2, ry * 2]);
      s.O(x, y, rx, ry, col, lw);
    },
    /** 在 x、y、w、h 範圍內每隔 step 種一棵，避開已經蓋了東西的地方；r 為樹冠半徑 */
    plant: (x, y, w, h, step, r) => {
      for (let a = 0; a * step < w; a++)
        for (let b = 0; b * step < h; b++) {
          const q = hsh(a * 97 + b, 31),
            k = r * (0.7 + 0.6 * q),
            tx = x + (a + 0.5 + (q - 0.5) * 0.6) * step,
            ty = y + (b + 0.5 + (hsh(a * 97 + b, 32) - 0.5) * 0.6) * step;
          if (tx + k > x + w || ty + k > y + h) continue;
          if (!used.some((u) => tx > u[0] - k && tx < u[0] + u[2] + k && ty > u[1] - k && ty < u[1] + u[3] + k))
            s.T(tx, ty, k);
        }
    },
  });
}

// ===== 哪些園區畫成整張圖 =====
/** 回傳這個地標的整張畫法；一格大小的地標（百貨、量販、沙灘等）回傳 null，仍由 lmkDetail 畫 @param {any} m */
function siteArtOf(m) {
  if (m.base) return SITE_BASE[m.base];
  if (m.k === 'edu') return schoolArt(m);
  return (
    { polhq: polHqArt, city: cityHallArt, council: councilArt, doh: dohArt }[/** @type {'city'} */ (m.k)] ||
    SIGHT_ART[m.k] ||
    null
  );
}
/** 佔地特別大的基地（海軍、空軍、陸軍官校）：遠景照分區畫成大色塊（site-far.js），不用一個圖示代表 @param {any} m */
const siteBig = (m) => !!m.at && !!m.base;
/** 地形之後呼叫：畫面範圍內的園區各畫一次 */
function sitePass(c, x0, x1, y0, y1) {
  const far = mapLod(c) === 0,
    hit = (m) => m.x0 <= x1 && m.x0 + m.w > x0 && m.y0 <= y1 && m.y0 + m.h > y0,
    hill = { x0: OX + HOLD.fghill[0], y0: OY + HOLD.fghill[1], w: HOLD.fghill[2], h: HOLD.fghill[3] },
    air = AP && { x0: AP.x0, y0: AP.y0, w: AP.x1 - AP.x0 + 1, h: AP.y1 - AP.y0 + 1 };
  if (hit(hill)) hillPass(c);
  if (far) {
    parkPass(c, x0, x1, y0, y1);
    if (air && hit(air)) siteFar('airport', air, c);
    for (const m of LMK) if (siteBig(m) && hit(m)) siteFar(m.base, m, c);
    return;
  }
  lodArt(c, () => {
    parkPass(c, x0, x1, y0, y1);
    if (air && hit(air)) airportPass(c);
    for (const m of LMK) {
      const art = siteArtOf(m);
      if (!art || !hit(m)) continue;
      // 舊圖的直向版本是鏡射（渡輪站自己處理方向），沒有文字，維持原樣
      if (art === SIGHT_ART[m.k]) sightDraw(m, c, art);
      else siteFrame(m, c, siteTurn(m), art);
    }
  });
}
