// 水損的俯視圖：畫法比照炭化（tacCharFloor），程度越高範圍越大、特徵越多
// 輕度是落點附近的濕痕，中度一灘灘積水連成片，重度整間淹水、水波反光並有雜物漂著；門口會往外漫。只讀狀態，不用 rng()
'use strict';

/** 不規則的水漬 @param {any} g @param {number} x @param {number} y @param {number} a @param {number} b @param {number} seed */
function tacWetBlob(g, x, y, a, b, seed) {
  tacFoamBlob(g, 13, (i) => {
    const j = i % 13,
      an = (j / 13) * TAU,
      m = 0.74 + 0.42 * hsh(j + seed, 131);
    return [x + Math.cos(an) * a * m, y + Math.sin(an) * b * m];
  });
}
/** 一個空間的水損（畫在家具之後） @param {any} g @param {number[]} r @param {any} x @param {number} seed */
function tacWaterFloor(g, r, x, seed) {
  const k = tacWaterLv(x);
  if (k < 0.04) return;
  const [rx, ry, rw, rh] = r,
    u = Math.min(rw, rh),
    dirty = Math.min(1, (x.char || 0) * 1.1 + (x.soot || 0) * 0.4),
    // 混到灰燼的水偏灰褐
    c = [46, 104, 158].map((v, i) => Math.round(v + ([58, 62, 66][i] - v) * dirty * 0.6)).join(','),
    o = tacFlamePt(x.c, r, 0),
    e = Math.min(1, k * 1.25),
    cx = o[0] + (rx + rw / 2 - o[0]) * e,
    cy = o[1] + (ry + rh / 2 - o[1]) * e;
  g.save();
  g.beginPath();
  g.rect(rx, ry, rw, rh);
  g.clip();
  if (x.wlk) {
    // 樓上滲下來：天花板滴水，地上一圈圈
    const n = 2 + Math.floor(k * 9);
    for (let i = 0; i < n; i++) {
      const px = rx + rw * (0.12 + 0.76 * hsh(i + seed, 132)),
        py = ry + rh * (0.16 + 0.7 * hsh(i + seed, 133)),
        a = u * (0.05 + 0.13 * k);
      tacWetBlob(g, px, py, a * 1.2, a, seed + i * 7);
      g.fillStyle = 'rgba(' + c + ',' + (0.26 + 0.2 * k).toFixed(3) + ')';
      g.fill();
      const ph = (S.t * 0.9 + hsh(i + seed, 134)) % 1;
      g.strokeStyle = 'rgba(196,226,248,' + (0.55 * (1 - ph)).toFixed(3) + ')';
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(px, py, a * ph, a * ph * 0.8, 0, 0, TAU);
      g.stroke();
    }
    g.restore();
    return;
  }
  // 濕痕暈染：從落點往外擴
  const rad = Math.max(rw, rh) * (0.18 + 0.75 * k),
    gr = g.createRadialGradient(cx, cy, rad * 0.1, cx, cy, rad);
  gr.addColorStop(0, 'rgba(' + c + ',' + (0.16 + 0.4 * k).toFixed(3) + ')');
  gr.addColorStop(0.65, 'rgba(' + c + ',' + (0.1 + 0.34 * k).toFixed(3) + ')');
  gr.addColorStop(1, 'rgba(' + c + ',0)');
  g.fillStyle = gr;
  g.fillRect(rx, ry, rw, rh);
  // 積水：中央一灘連同周圍的小灘，程度越高越大
  const np = 1 + Math.floor(k * 8);
  for (let i = 0; i < np; i++) {
    const an = hsh(i + seed, 135) * TAU,
      d = i ? 0.12 + 0.5 * k * hsh(i + seed, 136) : 0,
      s = (i ? 0.07 + 0.13 * hsh(i + seed, 137) : 0.13) + (i ? 0.1 : 0.42) * k;
    tacWetBlob(g, cx + Math.cos(an) * rw * d, cy + Math.sin(an) * rh * d, rw * s, rh * s, seed + i * 5);
    g.fillStyle = 'rgba(' + c + ',' + (0.14 + 0.2 * k).toFixed(3) + ')';
    g.fill();
    g.strokeStyle = 'rgba(176,214,244,' + (0.16 + 0.3 * k).toFixed(3) + ')';
    g.lineWidth = 1;
    g.stroke();
  }
  // 中度以上：水面反光
  if (k >= 0.35) {
    g.strokeStyle = 'rgba(214,236,252,' + Math.min(0.6, (k - 0.2) * 0.8).toFixed(3) + ')';
    g.lineWidth = 1.2;
    g.beginPath();
    for (let i = 0; i < Math.floor(k * 12); i++) {
      const px = cx + (hsh(i + seed, 138) - 0.5) * rw * 0.95 * k + Math.sin(S.t * 0.8 + i) * u * 0.012,
        py = cy + (hsh(i + seed, 139) - 0.5) * rh * 0.95 * k,
        l = u * (0.05 + 0.08 * hsh(i + seed, 140));
      g.moveTo(px - l, py);
      g.quadraticCurveTo(px, py - l * 0.35, px + l, py);
    }
    g.stroke();
  }
  // 重度：整間淹水，牆邊一圈水線，雜物漂著
  if (k >= 0.65) {
    const h = (k - 0.65) / 0.35;
    g.fillStyle = 'rgba(' + c + ',' + (0.12 + 0.2 * h).toFixed(3) + ')';
    g.fillRect(rx, ry, rw, rh);
    g.strokeStyle = 'rgba(196,226,248,' + (0.25 + 0.35 * h).toFixed(3) + ')';
    g.lineWidth = Math.max(1, u * 0.02);
    g.strokeRect(rx + u * 0.03, ry + u * 0.03, rw - u * 0.06, rh - u * 0.06);
    for (let i = 0; i < 4 + Math.floor(h * 8); i++) {
      const px = rx + rw * (0.1 + 0.8 * hsh(i + seed, 141)) + Math.sin(S.t * 0.35 + i * 2) * u * 0.03,
        py = ry + rh * (0.12 + 0.76 * hsh(i + seed, 142)) + Math.cos(S.t * 0.3 + i) * u * 0.02;
      g.save();
      g.translate(px, py);
      g.rotate(i + Math.sin(S.t * 0.2 + i) * 0.4);
      g.fillStyle = i % 3 ? 'rgba(66,54,42,.8)' : 'rgba(196,188,170,.75)';
      g.fillRect(-u * 0.02, -u * 0.009, u * 0.04, u * 0.018);
      g.restore();
    }
  }
  g.restore();
}
/** 門口往外漫的水與泡沫：從積水重的一側往乾的一側攤開 @param {any} g @param {any} G @param {any} B @param {number} vf */
function tacSpillDraw(g, G, B, vf) {
  if (B.out || vf >= B.F) return;
  for (const n of B.L.N) {
    const x = tacCel(B, vf, n.c),
      w = x.wlk ? 0 : tacWaterLv(x),
      fa = (x.fmA || 0) >= 0.1 ? tacFoamLv(x.fmAq, x.fmA) : 0,
      fb = (x.fmB || 0) >= 0.1 ? tacFoamLv(x.fmBq, x.fmB) : 0,
      f = Math.max(fa, fb);
    if (w < 0.4 && f < 0.6) continue;
    for (const o of tacNb(B, vf, n.c)) {
      if (tacShut(B, vf, n.c, o)) continue;
      const y = tacCel(B, vf, o),
        m = tacDoorMid(G, n.c, o),
        rb = G.r(o),
        cb = G.ctr(o),
        l = Math.hypot(cb[0] - m[0], cb[1] - m[1]) || 1,
        dx = (cb[0] - m[0]) / l,
        dy = (cb[1] - m[1]) / l;
      const pool = (/** @type {number} */ k, /** @type {string} */ col, /** @type {string} */ edge) => {
        const R = G.t * (0.1 + 0.42 * k);
        g.save();
        g.beginPath();
        g.rect(rb[0], rb[1], rb[2], rb[3]);
        g.clip();
        tacWetBlob(g, m[0] + dx * R * 0.55, m[1] + dy * R * 0.55, R * (Math.abs(dx) > 0.7 ? 1 : 0.75), R * (Math.abs(dy) > 0.7 ? 1 : 0.75), n.c * 7 + o); // prettier-ignore
        g.fillStyle = col;
        g.fill();
        g.strokeStyle = edge;
        g.lineWidth = 1;
        g.stroke();
        g.restore();
      };
      if (w >= 0.4 && tacWaterLv(y) < w) pool((w - 0.4) / 0.6, 'rgba(48,104,156,.42)', 'rgba(178,216,246,.5)');
      if (f >= 0.6)
        pool((f - 0.6) / 0.4, tacFoamTint(fa >= fb ? TAC_FOAM_C.A : TAC_FOAM_C.B, x, 0.72), 'rgba(118,134,152,.5)');
    }
  }
}
