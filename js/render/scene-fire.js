// 案件現場的火與煙，從正上方往下看：屋頂燒穿的洞、窗口往外捲的火舌、整片燃燒的火床，煙往上升所以越靠近鏡頭越大，並順風飄走
// 起火位置由 scene-art-*.js 記在 P.fire；射水後火變小、煙轉白。只負責畫，不用 rng()
'use strict';
/** 破洞的形狀：第 i 個頂點離中心的比例 @param {ArtPen} P */
const scHoleR = (P, i) => 0.72 + 0.42 * hsh(P.id + 3, 500 + (i % 12));
/** 火場半徑隨規模變大 @param {ArtPen} P */
const scFireR = (P, F) => F.r * Math.max(0.75, Math.min(1.35, P.sev));
/** 屋頂已經燒穿：鐵皮、加蓋等輕屋頂，或規模大的火 @param {ArtPen} P */
const scFireThru = (P, F) => F.k === 'thin' || P.sev > 1.05;
/** 焦痕與燒穿的洞，畫進示意圖裡 @param {ArtPen} P */
function scFireChar(P) {
  const g = P.g;
  for (const F of P.fire) {
    const r = scFireR(P, F);
    if (F.k === 'ring') {
      saBlob(P, F.x, F.y, r, '#1d1a14', 300);
      saBits(P, F.x, F.y, r * 0.8, 22, ['#3a342a', '#0f0d0a', '#565046'], 310, 0.7);
      continue;
    }
    if (F.k === 'open') {
      saBlob(P, F.x, F.y, r * (1.05 + 0.25 * P.prog), 'rgba(16,12,10,.62)', 300);
      continue;
    }
    // 屋頂燻黑的範圍不超出這棟
    g.save();
    if (F.w && F.h) {
      g.beginPath();
      g.rect((F.cx || 0) - F.w, (F.cy || 0) - F.h, F.w * 2, F.h * 2);
      g.clip();
    }
    saBlob(P, F.x, F.y, r * (1.35 + 0.5 * P.prog), 'rgba(22,16,13,.45)', 320);
    saBlob(P, F.x, F.y, r * (1.0 + 0.3 * P.prog), 'rgba(16,11,9,.6)', 340);
    g.restore();
    if (!scFireThru(P, F)) continue;
    g.fillStyle = '#120a07';
    g.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU,
        q = r * 0.86 * scHoleR(P, i);
      g.lineTo(F.x + Math.cos(a) * q, F.y + Math.sin(a) * q);
    }
    g.closePath();
    g.fill();
    g.strokeStyle = '#5b4334';
    g.lineWidth = 0.35;
    g.stroke();
    // 洞口露出的屋架
    g.save();
    g.clip();
    for (let i = -2; i <= 2; i++) saLine(P, [[F.x + i * r * 0.36, F.y - r], [F.x + i * r * 0.36 + 0.5, F.y + r]], '#4a3527', 0.32); // prettier-ignore
    g.restore();
  }
}
/** 從上面看的一團火：邊緣不停抖動，越往中心越亮，被風往下風側拉長 @param {any} g @param {number} k 火勢 0～1 */
function scFlame(g, x, y, r, k, sd, wx, wy) {
  const T = S.t,
    n = 9,
    al0 = g.globalAlpha;
  for (const [q, col, al] of /** @type {[number, string, number][]} */ ([
    [1, '#d9431c', 0.78],
    [0.72, '#ff8a26', 0.88],
    [0.4, '#ffe08c', 0.95],
  ])) {
    g.fillStyle = col;
    g.globalAlpha = al0 * al * Math.min(1, 0.35 + k);
    g.beginPath();
    // 一圈火舌：尖端各自伸縮，兩根之間凹進去
    for (let i = 0; i <= n; i++) {
      const tip = (i % n) / n,
        pt = (/** @type {number} */ u, /** @type {number} */ f) => {
          const ca = Math.cos(u * TAU),
            sa = Math.sin(u * TAU),
            d = r * q * f * (1 + 0.5 * Math.max(0, ca * wx + sa * wy));
          return [x + ca * d, y + sa * d];
        },
        [ex, ey] = pt(tip, 0.78 + 0.34 * hsh(i % n, sd) + 0.24 * Math.sin(T * 8 + (i % n) * 2.3 + sd) + 0.12 * Math.sin(T * 15 + (i % n) * 5 + sd)), // prettier-ignore
        [vx, vy] = pt(tip - 0.5 / n, 0.56);
      if (i) g.quadraticCurveTo(vx, vy, ex, ey);
      else g.moveTo(ex, ey);
    }
    g.closePath();
    g.fill();
  }
  g.globalAlpha = al0;
}
/** 火光：加亮的光暈 */
function scGlow(g, x, y, r, a) {
  const al = g.globalAlpha;
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = al * Math.min(1, a);
  skyPut(g, skySpr('255,110,36', 0.7), x, y, r);
  g.globalAlpha = al;
  g.globalCompositeOperation = 'source-over';
}
/** 一處起火點的火焰；x、y、r 已換成畫面座標 @param {ArtPen} P */
function scFireSpot(g, P, F, j, heat, wx, wy, at) {
  const m = P.m,
    r = scFireR(P, F) * m,
    [x, y] = at(F.x, F.y),
    fl = 0.86 + 0.14 * Math.sin(S.t * 11 + j * 2);
  if (F.k === 'ring') {
    // 草地從中心往外燒：火線在外圍，下風側最旺
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU,
        down = 0.62 + 0.38 * (Math.cos(a) * wx + Math.sin(a) * wy),
        q = r * (0.9 + 0.16 * hsh(P.id, i + 60)),
        k = heat * down;
      if (k < 0.12) continue;
      scGlow(g, x + Math.cos(a) * q, y + Math.sin(a) * q, m * 3.4, 0.5 * k);
      scFlame(g, x + Math.cos(a) * q, y + Math.sin(a) * q, m * (0.7 + 1.1 * k), k, i * 3, wx, wy);
    }
    return;
  }
  const thru = F.k === 'open' || scFireThru(P, F);
  scGlow(g, x, y, r * (thru ? 2.5 : 1.9), (thru ? 0.5 : 0.36) * (1 + 0.6 * dayNF()) * heat * fl);
  if (thru) {
    const q = r * (F.k === 'open' ? 0.62 : 0.5) * (0.55 + 0.45 * heat);
    scFlame(g, x, y, q, heat, j * 5, wx, wy);
    for (let i = 0; i < 4; i++) {
      const a = hsh(P.id, i + 80) * TAU,
        d = r * 0.52;
      scFlame(g, x + Math.cos(a) * d, y + Math.sin(a) * d, q * (0.34 + 0.24 * hsh(P.id, i + 90)), heat, i * 7 + 2, wx, wy); // prettier-ignore
    }
  }
  if (!F.w || !F.h) return;
  // 窗口的火：從屋簷外側冒出來，往外捲
  const n = P.sev > 1.05 ? 5 : 3;
  for (let i = 0; i < n; i++) {
    const s = F.row ? 2 + (i % 2) : (i + Math.floor(hsh(P.id, 70) * 4)) % 4, // 連棟只有前後有窗
      // 窗口靠近起火的位置
      near = s < 2 ? (F.y - (F.cy || 0)) / F.h : (F.x - (F.cx || 0)) / F.w,
      t = Math.max(-0.85, Math.min(0.85, near + 0.8 * (hsh(P.id, i + 71) - 0.5))),
      ex = s === 0 ? F.w : s === 1 ? -F.w : t * F.w,
      ey = s === 2 ? F.h : s === 3 ? -F.h : t * F.h;
    for (let u = 0; u < 3; u++) {
      const o = (0.2 + u * 0.75) * (0.6 + 0.4 * heat),
        [px, py] = at(
          (F.cx || 0) + ex + (s < 2 ? Math.sign(ex) * o : 0),
          (F.cy || 0) + ey + (s < 2 ? 0 : Math.sign(ey) * o),
        );
      if (!u) scGlow(g, px, py, m * 3, 0.6 * heat);
      scFlame(g, px, py, m * (0.95 - u * 0.24) * (0.5 + 0.6 * heat), heat, i * 9 + u * 4, wx, wy);
    }
  }
}
/** 現場看得到的火焰與濃煙 @param {ArtPen} P */
function scFireSmoke(inc, g, d, c, cx, cy, P, wx, wy) {
  if (!P.hot || !inc.rev || !P.fire.length) return;
  if (_scOnMap) g = ctx; // 這裡不寫字，不必經過限制字級的代理
  const heat = Math.max(0, 1 - P.prog * 1.08), // 快結束時只剩殘火與白煙
    ca = Math.cos(P.a),
    sa = Math.sin(P.a),
    at = (/** @type {number} */ x, /** @type {number} */ y) => [
      cx + (x * ca - y * sa) * P.m,
      cy + (x * sa + y * ca) * P.m,
    ],
    al0 = g.globalAlpha;
  g.save();
  if (heat > 0.04) P.fire.forEach((F, j) => scFireSpot(g, P, F, j, heat, wx, wy, at));
  // 煙柱：燒得旺時濃黑，射水之後轉白
  const F0 = P.fire[0],
    [sx, sy] = at(F0.x, F0.y),
    dark = inc.pm.load === '極高' || inc.pm.load === '高',
    n = 11,
    len = c * 2.5 * Math.min(1.4, P.sev),
    r0 = Math.min(c * 0.34, scFireR(P, F0) * P.m * 0.9),
    body = skySpr(dark ? '38,34,32' : '74,68,64', 0.9),
    lit = skySpr(dark ? '104,96,90' : '150,142,134', 0.7),
    steam = skySpr('214,220,226', 0.75);
  for (let i = 0; i < n; i++) {
    const ph = (S.t * 0.13 + i / n) % 1,
      sway = Math.sin(i * 2.4 + S.t * 0.6) * c * 0.2 * ph,
      px = sx + wx * (len * ph + r0 * 0.3) - wy * sway,
      py = sy + wy * (len * ph + r0 * 0.3) + wx * sway,
      r = r0 * 1.1 + c * (0.12 + 0.85 * ph) * P.sev * 0.8,
      a = al0 * Math.min(1, ph * 10) * Math.pow(1 - ph, 0.8);
    // 濃煙與白煙各佔一部分；很淡的那一種略過，少畫一層
    if (heat > 0.12) {
      g.globalAlpha = a * (0.3 + 0.65 * heat);
      skyPut(g, body, px, py, r);
    }
    // 左上受光的一側；快散掉時看不出來
    if (ph < 0.6) {
      g.globalAlpha = a * 0.5 * (0.3 + 0.5 * heat);
      skyPut(g, lit, px - r * 0.22, py - r * 0.26, r * 0.62);
    }
    if (heat < 0.75) {
      g.globalAlpha = a * (0.1 + 0.62 * (1 - heat));
      skyPut(g, steam, px, py, r * 0.9);
    }
  }
  // 火星順風飄散
  g.fillStyle = '#ffb45a';
  for (let i = 0; i < 9 * heat; i++) {
    const ph = (S.t * 0.35 + hsh(i, 31)) % 1,
      q = (hsh(i, 32) - 0.5) * c * (0.3 + 0.9 * ph) + Math.sin(S.t * 4 + i) * c * 0.04,
      z = Math.max(1, c * 0.018);
    g.globalAlpha = al0 * (1 - ph) * 0.9;
    g.fillRect(sx + wx * len * 0.7 * ph - wy * q, sy + wy * len * 0.7 * ph + wx * q, z, z);
  }
  g.restore();
}
