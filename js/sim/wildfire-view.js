// 山林大火視圖與互動：大地圖火場疊加、戰術作戰圖繪製、右欄指揮面板與點擊操作
'use strict';
// ===== 繪製：大地圖疊加 =====
function wfDrawMap(ctx, c) {
  for (const inc of S.inc) {
    const W = wfEnsure(inc.wf, inc);
    if (!W) continue;
    ctx.fillStyle = 'rgba(10,8,6,.55)';
    for (const k of W.B) {
      const x = (k / N) | 0,
        y = k % N;
      ctx.fillRect(x * c, y * c, c + 0.6, c + 0.6);
    }
    ctx.fillStyle = 'rgba(160,120,70,.55)';
    if (W.BK)
      for (const k of W.BK) {
        const x = (k / N) | 0,
          y = k % N;
        ctx.fillRect(x * c + c * 0.2, y * c + c * 0.2, c * 0.6, c * 0.6);
      }
    if (W.F)
      for (const [fk, f] of W.F.entries()) {
        const fx = Number.isFinite(f.x) ? f.x : (fk / N) | 0,
          fy = Number.isFinite(f.y) ? f.y : fk % N;
        ctx.fillStyle = 'rgba(255,' + ((140 - f.h * 90) | 0) + ',40,' + (0.35 + 0.5 * f.h).toFixed(2) + ')';
        ctx.fillRect(fx * c, fy * c, c + 0.6, c + 0.6);
      }
    // 派到各分區的資源：在分區火線重心標示水線車數、防火線組數、直升機
    if (c >= 8 && W.E && W.E.length)
      for (const k of WF_SECK) {
        const L = W.E.filter((e) => e.sec === k);
        if (!L.length) continue;
        let nw = 0,
          nb = 0;
        const as = W.as || {};
        for (const u of onScene(inc)) {
          const a = as[u.id];
          if (a && a.sec === k && u.st === 'work') {
            if (a.task === 'water') nw++;
            else nb++;
          }
        }
        if (W.crew && W.crew.st === 2 && W.crew.sec === k) nb += W.crew.n;
        const hl = !!(W.heli && W.heli.st === 2 && W.heli.sec === k);
        if (!nw && !nb && !hl) continue;
        const x = (L.reduce((a, e) => a + e.x, 0) / L.length + 0.5) * c,
          y = (L.reduce((a, e) => a + e.y, 0) / L.length + 0.5) * c;
        const lb = (nw ? '水' + nw : '') + (nb ? ' 線' + nb : '') + (hl ? ' 機' : '');
        ctx.font = '600 ' + Math.max(9, c * 0.32) + 'px ' + FONT;
        const tw = ctx.measureText(lb).width + 8;
        ctx.fillStyle = 'rgba(12,12,11,.85)';
        rr(x - tw / 2, y - c * 0.3, tw, c * 0.6, 3);
        ctx.fill();
        ctx.strokeStyle = WF_SCOL[k];
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#eceae3';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lb.trim(), x, y);
      }
  }
}
// ===== 繪製：現場畫面改為山火作戰圖 =====
let _wfGlow = null;
function wfScene(inc, g) {
  const W = wfEnsure(inc.wf, inc);
  if (!W) {
    g.fillStyle = '#0b0b0a';
    g.fillRect(0, 0, scW, scH);
    return;
  }
  if (!_wfGlow) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const c2 = cv.getContext('2d');
    const gr = c2.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,230,120,.95)');
    gr.addColorStop(1, 'rgba(255,80,20,0)');
    c2.fillStyle = gr;
    c2.fillRect(0, 0, 64, 64);
    _wfGlow = cv;
  }
  const o = W.o || [inc.x, inc.y];
  let x0 = o[0],
    x1 = o[0],
    y0 = o[1],
    y1 = o[1];
  if (W.F)
    for (const k of W.F.keys()) {
      const x = (k / N) | 0,
        y = k % N;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  if (W.B)
    for (const k of W.B) {
      const x = (k / N) | 0,
        y = k % N;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  x0 -= 4;
  x1 += 4;
  y0 -= 4;
  y1 += 4;
  // 指揮站（報案地點）離火場不遠才一起框進來
  const near = Math.hypot(inc.x - o[0], inc.y - o[1]) < 10;
  if (near) {
    x0 = Math.min(x0, inc.x - 2);
    x1 = Math.max(x1, inc.x + 2);
    y0 = Math.min(y0, inc.y - 2);
    y1 = Math.max(y1, inc.y + 2);
  }
  // 至少 18×12 格，維持比例
  while (x1 - x0 < 17) {
    x0--;
    x1++;
  }
  while (y1 - y0 < 11) {
    y0--;
    y1++;
  }
  const c = Math.max(8, Math.min((scW - 20) / (x1 - x0 + 1), (scH - 60) / (y1 - y0 + 1))),
    ox = (scW - c * (x1 - x0 + 1)) / 2,
    oy = 40 + (scH - 40 - c * (y1 - y0 + 1)) / 2;
  const X = (v) => ox + (v - x0) * c,
    Y = (v) => oy + (v - y0) * c,
    T = S.t;
  g.fillStyle = '#0b0b0a';
  g.fillRect(0, 0, scW, scH);
  for (let x = Math.max(0, x0); x <= Math.min(N - 1, x1); x++)
    for (let y = Math.max(0, y0); y <= Math.min(N - 1, y1); y++) {
      const k = K(x, y),
        t = TR[k],
        r = RD[k],
        sh = SH[k];
      g.fillStyle =
        t === 1
          ? '#0e2436'
          : t === 2
            ? sh < 0.5
              ? '#18291d'
              : '#1d3322'
            : t === 3
              ? '#202836'
              : t === 5
                ? '#1e2618'
                : t === 6
                  ? '#142c33'
                  : sh < 0.5
                    ? '#1c1c1a'
                    : '#21211e';
      g.fillRect(X(x), Y(y), c + 0.6, c + 0.6);
      if (t === 2 && c > 14) {
        g.fillStyle = '#24402a';
        g.beginPath();
        g.arc(X(x) + c * 0.5, Y(y) + c * 0.5, c * 0.18, 0, TAU);
        g.fill();
      }
      // 等高（以地形起伏著色的細線）
      if (t === 2 && sh > 0.6) {
        g.strokeStyle = 'rgba(120,160,110,.12)';
        g.lineWidth = 1;
        g.strokeRect(X(x) + 2, Y(y) + 2, c - 4, c - 4);
      }
      if (wfUrban(x, y) && c > 12) {
        g.fillStyle = '#3a3a40';
        g.fillRect(X(x) + c * 0.25, Y(y) + c * 0.25, c * 0.5, c * 0.4);
      }
      if (r) {
        g.fillStyle = RCOL[r];
        g.fillRect(X(x), Y(y), c + 0.6, c + 0.6);
      }
    }
  if (W.B)
    for (const k of W.B) {
      const x = (k / N) | 0,
        y = k % N;
      g.fillStyle = 'rgba(8,6,5,.75)';
      g.fillRect(X(x), Y(y), c + 0.6, c + 0.6);
    }
  if (W.bp)
    for (const kk in W.bp) {
      const k = +kk,
        x = (k / N) | 0,
        y = k % N;
      g.fillStyle = 'rgba(200,160,90,' + (0.15 + 0.4 * W.bp[k]).toFixed(2) + ')';
      g.fillRect(X(x) + c * 0.15, Y(y) + c * 0.15, c * 0.7 * W.bp[k], c * 0.7);
    }
  if (W.BK)
    for (const k of W.BK) {
      const x = (k / N) | 0,
        y = k % N;
      g.fillStyle = '#5a4530';
      g.fillRect(X(x) + 1, Y(y) + 1, c - 2, c - 2);
      g.strokeStyle = '#c9a060';
      g.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        g.beginPath();
        g.moveTo(X(x) + (c * i) / 4, Y(y) + 2);
        g.lineTo(X(x) + (c * i) / 4, Y(y) + c - 2);
        g.stroke();
      }
    }
  if (W.F)
    for (const [fk, f] of W.F.entries()) {
      const cx = Number.isFinite(f.x) ? f.x : (fk / N) | 0,
        cy = Number.isFinite(f.y) ? f.y : fk % N;
      const px = X(cx),
        py = Y(cy);
      g.fillStyle = 'rgba(255,' + ((120 - f.h * 70) | 0) + ',30,' + (0.3 + 0.4 * f.h).toFixed(2) + ')';
      g.fillRect(px, py, c + 0.6, c + 0.6);
      for (let i = 0; i < Math.ceil(f.h * 3); i++) {
        const fx = px + c * (0.2 + 0.6 * (((cx * 7 + i * 13) % 11) / 11)),
          fy = py + c * (0.2 + 0.6 * (((cy * 5 + i * 7) % 9) / 9)),
          fr = c * (0.12 + 0.18 * f.h) * (0.8 + 0.3 * Math.sin(T * 8 + i + cx));
        g.drawImage(_wfGlow, fx - fr, fy - fr, fr * 2, fr * 2);
      }
      if (f.wet > 0) {
        g.fillStyle = 'rgba(125,179,232,.25)';
        g.fillRect(px, py, c + 0.6, c + 0.6);
      }
    }
  // 煙流
  if (W.F && W.wind)
    for (const [fk, f] of W.F.entries()) {
      const cx = Number.isFinite(f.x) ? f.x : (fk / N) | 0,
        cy = Number.isFinite(f.y) ? f.y : fk % N;
      if (f.h < 0.5 || (cx + cy) & 1) continue;
      for (let i = 0; i < 3; i++) {
        const ph = (T * 0.2 + i / 3 + cx * 0.1) % 1,
          d = ph * c * 3;
        g.fillStyle = 'rgba(80,80,84,' + ((1 - ph) * 0.35).toFixed(2) + ')';
        g.beginPath();
        g.arc(X(cx) + c / 2 + W.wind.d[0] * d, Y(cy) + c / 2 + W.wind.d[1] * d, c * (0.3 + ph * 0.6), 0, TAU);
        g.fill();
      }
    }
  // 火線分區
  for (const e of W.E || []) {
    g.strokeStyle = WF_SCOL[e.sec];
    g.lineWidth = 2.5;
    g.strokeRect(X(e.x) + 1.5, Y(e.y) + 1.5, c - 3, c - 3);
  }
  // 民宅威脅
  if (W.thr)
    for (const k of W.thr) {
      const x = (k / N) | 0,
        y = k % N;
      g.strokeStyle = W.hit && W.hit.has(k) ? '#ff4a3a' : '#e9a13b';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(X(x) + c / 2, Y(y) + 3);
      g.lineTo(X(x) + c - 3, Y(y) + c - 3);
      g.lineTo(X(x) + 3, Y(y) + c - 3);
      g.closePath();
      g.stroke();
    }
  const as = W.as || {};
  const heli = W.heli || { st: 0, t: 0, n: 0, sec: 'head', cd: 0, fx: [] };
  const crew = W.crew || { st: 0, t: 0, n: 0, sec: 'head' };
  // 現場資源：水線車停在火線外側未燃格並朝火線射水；防火線班組沿火線外側開挖；國軍／林務地面班
  {
    const fcx0 = W.E && W.E.length ? W.E.reduce((a, e) => a + e.x, 0) / W.E.length : o[0],
      fcy0 = W.E && W.E.length ? W.E.reduce((a, e) => a + e.y, 0) / W.E.length : o[1];
    /** @type {Record<number, number>} */
    const busy = {};
    const cellOf = (sec, j) => {
      const L = (W.E || []).filter((e) => e.sec === sec);
      if (!L.length) return null;
      const e = L[(j * 3) % L.length];
      let best = null,
        bd = -1e9;
      for (const v of WF_D8) {
        const nx = e.x + v[0],
          ny = e.y + v[1],
          kk = K(nx, ny);
        if (nx < 0 || ny < 0 || nx >= N || ny >= N || (W.F && W.F.has(kk)) || (W.B && W.B.has(kk))) continue;
        const sc = Math.hypot(nx - fcx0, ny - fcy0) + (RD[kk] ? 0.8 : 0) - (busy[kk] || 0) * 2;
        if (sc > bd) {
          bd = sc;
          best = [nx, ny];
        }
      }
      if (!best) return null;
      const bk = K(best[0], best[1]);
      busy[bk] = (busy[bk] || 0) + 1;
      return { p: best, e, n: busy[bk] - 1 };
    };
    /** @type {Record<string, number>} */
    const cnt = {};
    for (const u of onScene(inc)) {
      const a = as[u.id];
      if (!a || u.st !== 'work') continue;
      const j = (cnt[a.sec] = (cnt[a.sec] || 0) + 1) - 1;
      const at = cellOf(a.sec, j);
      if (!at) continue;
      const jo = (at.n % 3) - 1,
        vx = X(at.p[0]) + c / 2 + jo * c * 0.22,
        vy = Y(at.p[1]) + c / 2 + jo * c * 0.22,
        tx = X(at.e.x) + c / 2,
        ty = Y(at.e.y) + c / 2,
        ang = Math.atan2(ty - vy, tx - vx);
      if (a.task === 'water') {
        const ph = (T * 2 + u.id * 0.3) % 1;
        g.strokeStyle = 'rgba(125,179,232,.85)';
        g.lineWidth = Math.max(1.2, c * 0.06);
        g.beginPath();
        g.moveTo(vx, vy);
        g.quadraticCurveTo((vx + tx) / 2, (vy + ty) / 2 - c * 0.35, tx, ty);
        g.stroke();
        g.fillStyle = 'rgba(191,219,254,' + (0.6 - ph * 0.5).toFixed(2) + ')';
        g.beginPath();
        g.arc(tx, ty, c * (0.15 + ph * 0.25), 0, TAU);
        g.fill();
        // 消防車俯視：紅色車身、白色駕駛室頂、警示燈，車頭朝火線
        const L = Math.max(9, c * 0.62),
          Wd = Math.max(4.5, c * 0.28);
        g.save();
        g.translate(vx, vy);
        g.rotate(ang);
        g.fillStyle = 'rgba(0,0,0,.35)';
        g.fillRect(-L / 2 + 1, -Wd / 2 + 1, L, Wd);
        g.fillStyle = '#c8332c';
        g.fillRect(-L / 2, -Wd / 2, L, Wd);
        g.fillStyle = '#f1f5f9';
        g.fillRect(L / 2 - L * 0.26, -Wd / 2 + 0.6, L * 0.22, Wd - 1.2);
        g.fillStyle = (T * 3 + u.id) % 1 < 0.5 ? '#ef4444' : '#3b82f6';
        g.fillRect(L / 2 - L * 0.3, -Wd / 2, L * 0.05, Wd);
        g.restore();
      } else {
        // 防火線班組：3 名隊員沿火線外側一字排開，揮動鋤頭
        for (let i = 0; i < 3; i++) {
          const off = (i - 1) * c * 0.28,
            px = vx - Math.sin(ang) * off,
            py = vy + Math.cos(ang) * off,
            sw = Math.sin(T * 6 + i * 1.7 + u.id) * 0.5;
          g.strokeStyle = '#a16207';
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(px, py);
          g.lineTo(px + Math.cos(ang + sw) * c * 0.22, py + Math.sin(ang + sw) * c * 0.22);
          g.stroke();
          g.fillStyle = '#f3c43b';
          g.beginPath();
          g.arc(px, py, Math.max(1.8, c * 0.08), 0, TAU);
          g.fill();
        }
      }
    }
    if (crew.st === 2) {
      const at = cellOf(crew.sec, 7);
      if (at)
        for (let i = 0; i < Math.min(6, crew.n * 2); i++) {
          const px = X(at.p[0]) + c * (0.2 + (i % 3) * 0.3),
            py = Y(at.p[1]) + c * (0.3 + Math.floor(i / 3) * 0.4);
          g.fillStyle = '#4d7c0f';
          g.beginPath();
          g.arc(px, py, Math.max(1.8, c * 0.08), 0, TAU);
          g.fill();
        }
    }
  }
  // 分區標籤與派遣資源
  const res = {};
  for (const k of WF_SECK) res[k] = [];
  for (const u of onScene(inc)) {
    const a = as[u.id];
    if (a && u.st === 'work') res[a.sec].push(u.cs + (a.task === 'water' ? '💧' : '⛏'));
  }
  if (crew.st === 2) res[crew.sec].push('地面班×' + crew.n + '⛏');
  if (heli.st === 2) res[heli.sec].push('直升機×' + heli.n + (wfNight() ? '（夜停）' : ''));
  const fcx = W.E && W.E.length ? W.E.reduce((a, e) => a + e.x, 0) / W.E.length : o[0];
  const fcy = W.E && W.E.length ? W.E.reduce((a, e) => a + e.y, 0) / W.E.length : o[1];
  /** @type {number[][]} */
  const lbR = [[X(o[0]) + c / 2 - 22, Y(o[1]) - 16, 44, 18]]; // 預留「起火點」標籤位置
  g.font = '600 10.5px ' + FONT;
  for (const k of WF_SECK) {
    const L = (W.E || []).filter((e) => e.sec === k);
    if (!L.length) continue;
    const ax = L.reduce((a, e) => a + e.x, 0) / L.length,
      ay = L.reduce((a, e) => a + e.y, 0) / L.length;
    // 沿分區外法線微微外推，避免四個分區標籤在起火初期彼此重疊遮擋起火點
    let dx = ax - fcx,
      dy = ay - fcy;
    const dl = Math.hypot(dx, dy);
    if (dl > 0.05) {
      dx /= dl;
      dy /= dl;
    } else {
      const wd = W.wind.d;
      dx = k === 'head' ? wd[0] : k === 'tail' ? -wd[0] : k === 'left' ? -wd[1] : wd[1];
      dy = k === 'head' ? wd[1] : k === 'tail' ? -wd[1] : k === 'left' ? wd[0] : -wd[0];
    }
    const push = Math.max(16, c * 1.4);
    // 單行精簡標籤：分區 格數 · 💧水線車數 ⛏防火線組數（含地面班）🚁直升機；各車呼號見右側面板
    const nw = res[k].filter((t) => t.endsWith('💧')).length,
      nb = res[k].filter((t) => t.endsWith('⛏')).length,
      nh = res[k].some((t) => t.startsWith('直升機'));
    const lines = [
        WF_SEC[k] + ' ' + L.length + '格' + (nw ? ' 💧' + nw : '') + (nb ? ' ⛏' + nb : '') + (nh ? ' 🚁' : ''),
      ],
      bw = Math.max(...lines.map((s) => g.measureText(s).width)) + 14,
      bh = lines.length * 13 + 6;
    const px = Math.max(bw / 2 + 4, Math.min(scW - bw / 2 - 4, X(ax) + c / 2 + dx * push));
    let py = Math.max(46, Math.min(scH - bh - 6, Y(ay) + c / 2 + dy * push - bh / 2));
    // 與先畫的分區標籤重疊時，往遠離火場中心的方向錯開
    for (let it = 0; it < 6; it++) {
      const hit = lbR.find(
        (r) => px - bw / 2 < r[0] + r[2] && px + bw / 2 > r[0] && py < r[1] + r[3] && py + bh > r[1],
      );
      if (!hit) break;
      py = dy >= 0 ? hit[1] + hit[3] + 3 : hit[1] - bh - 3;
      py = Math.max(46, Math.min(scH - bh - 6, py));
    }
    lbR.push([px - bw / 2, py, bw, bh]);
    g.fillStyle = 'rgba(12,12,11,.8)';
    g.fillRect(px - bw / 2, py, bw, bh);
    g.strokeStyle = WF_SCOL[k];
    g.lineWidth = 1.5;
    g.strokeRect(px - bw / 2, py, bw, bh);
    g.font = '600 10.5px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    lines.forEach((s, i) => {
      g.fillStyle = i ? '#eceae3' : WF_SCOL[k];
      g.fillText(s, px, py + 3 + i * 13);
    });
  }
  // 直升機灑水動畫
  heli.fx = (heli.fx || []).filter((f) => T - f.t < 4);
  for (const f of heli.fx) {
    const k = (T - f.t) / 4;
    g.fillStyle = 'rgba(125,179,232,' + (0.5 * (1 - k)).toFixed(2) + ')';
    g.beginPath();
    g.arc(X(f.x) + c / 2, Y(f.y) + c / 2, c * (0.6 + k * 1.2), 0, TAU);
    g.fill();
  }
  if (heli.st === 2 && !wfNight())
    for (let i = 0; i < heli.n; i++) {
      const a = T * 0.6 + i * Math.PI,
        hx = X(o[0]) + Math.cos(a) * c * 3,
        hy = Y(o[1]) + Math.sin(a) * c * 2;
      g.save();
      g.translate(hx, hy);
      g.rotate(a + Math.PI / 2);
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.beginPath();
      g.ellipse(4, 6, 8, 3.5, 0, 0, TAU);
      g.fill();
      // 吊桶
      g.strokeStyle = 'rgba(203,213,225,.7)';
      g.lineWidth = 0.6;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, 9);
      g.stroke();
      g.fillStyle = '#ea580c';
      g.beginPath();
      g.arc(0, 10, 2.2, 0, TAU);
      g.fill();
      // 機身＋尾桁＋座艙
      g.fillStyle = '#e5e7eb';
      g.beginPath();
      g.ellipse(0, 0, 6.5, 3.6, 0, 0, TAU);
      g.fill();
      g.fillRect(-13, -0.8, 8, 1.6);
      g.fillStyle = '#1e3a8a';
      g.fillRect(3, -2.2, 2.6, 4.4);
      // 主旋翼
      g.strokeStyle = 'rgba(226,232,240,.5)';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(0, 0, 10, 0, TAU);
      g.stroke();
      const rb = T * 30;
      g.strokeStyle = 'rgba(241,245,249,.85)';
      g.beginPath();
      g.moveTo(Math.cos(rb) * 10, Math.sin(rb) * 10);
      g.lineTo(-Math.cos(rb) * 10, -Math.sin(rb) * 10);
      g.stroke();
      g.restore();
    }
  // 起火點、案件位置
  g.font = '600 11px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'bottom';
  g.fillStyle = 'rgba(12,12,11,.78)';
  g.fillRect(X(o[0]) + c / 2 - 20, Y(o[1]) - 14, 40, 14);
  g.fillStyle = '#ff8a6a';
  g.fillText('起火點', X(o[0]) + c / 2, Y(o[1]));
  if (near) {
    g.fillStyle = '#e9a13b';
    g.beginPath();
    g.arc(X(inc.x) + c / 2, Y(inc.y) + c / 2, 5, 0, TAU);
    g.fill();
    g.textBaseline = 'top';
    g.fillText('指揮站', X(inc.x) + c / 2, Y(inc.y) + c / 2 + 7);
  }
  // 兩行緊湊標題列：避免窄欄右側截斷，清晰顯示面積、控制率、風向、陣風與晝夜／鋒面降雨
  const fN = W.F ? W.F.size : 0,
    bN = W.B ? W.B.size : 0,
    pk = W.peak || 1;
  const ctl = Math.round(Math.max(0, 1 - (W.E ? W.E.length : 0) / pk) * 100);
  g.fillStyle = 'rgba(12,12,11,.88)';
  g.fillRect(0, 0, scW, 40);
  g.fillStyle = '#eceae3';
  g.font = '600 11.5px ' + FONT;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText('山火作戰圖 · 燃燒 ' + fN + 'ha · 燒毀 ' + bN + 'ha · 控制 ' + ctl + '%', 8, 12);
  g.fillStyle = W.rain ? '#7dd3fc' : '#cbd5e1';
  g.font = '500 10.5px ' + FONT;
  g.fillText(
    (W.wind ? W.wind.nm : '') +
      (W.gust && W.gust.on && W.gust.g > 1.15
        ? '・陣風' + Math.round(((W.wind && W.wind.ms) || 3) * W.gust.g) + 'm/s'
        : '') +
      '（火頭往' +
      wfDirN(W.gd || (W.wind ? W.wind.d : [0, 1])) +
      '） · ' +
      (W.rain ? '🌧 鋒面降雨趨緩' : wfNight() ? '🌙 夜間停飛' : '☀ 白天'),
    8,
    29,
  );
  // 風向標
  const wx = scW - 24,
    wy = 62,
    d = W.wind ? W.wind.d : [0, 1];
  g.fillStyle = 'rgba(12,12,11,.8)';
  g.beginPath();
  g.arc(wx, wy, 16, 0, TAU);
  g.fill();
  g.strokeStyle = '#7db3e8';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(wx - d[0] * 10, wy - d[1] * 10);
  g.lineTo(wx + d[0] * 10, wy + d[1] * 10);
  g.stroke();
  g.fillStyle = '#7db3e8';
  g.beginPath();
  g.arc(wx + d[0] * 10, wy + d[1] * 10, 3.5, 0, TAU);
  g.fill();
}
// ===== 案件詳情面板：分區派遣、外部支援 =====
function wfPanel(inc) {
  const W = wfEnsure(inc.wf, inc);
  if (!W) return '';
  const fN = W.F ? W.F.size : 0,
    bN = W.B ? W.B.size : 0,
    bkN = W.BK ? W.BK.size : 0,
    thrN = W.thr ? W.thr.size : 0,
    pk = W.peak || 1;
  const ctl = Math.round(Math.max(0, 1 - (W.E ? W.E.length : 0) / pk) * 100);
  const preps = [];
  if (inc.wfHeliFast) preps.push('🚁 空勤預駐');
  if (inc.wfCrewFast) preps.push('⛏ 林務國軍預編');
  if (inc.wfWater) preps.push('💧 山區水囊中繼');
  if (W.rain) preps.push('🌧 鋒面降雨趨緩');
  let h =
    '<div class="hd mt">山火作戰圖' +
    (preps.length ? ' <span class="sub" style="font-weight:400">' + preps.join(' · ') + '</span>' : '') +
    '</div><div class="kv"><div><b>燃燒中</b>' +
    fN +
    ' 公頃</div><div><b>已燒毀</b>' +
    bN +
    ' 公頃</div><div><b>控制</b>' +
    ctl +
    '%</div><div><b>風</b>' +
    (W.wind ? W.wind.nm : '—') +
    '</div><div><b>防火線</b>' +
    bkN +
    ' 格</div><div><b>民宅</b>' +
    (W.lost
      ? '<span style="color:var(--red)">延燒 ' + W.lost + ' 處</span>'
      : thrN
        ? '<span style="color:var(--amb)">受威脅 ' + thrN + ' 處</span>'
        : '安全') +
    '</div></div>';
  const td = wfWuiTodo(W);
  if (td.length || inc.tac || W.wd) {
    h +=
      '<div class="note" style="display:block">' +
      (inc.tac
        ? '建物防護戰術進行中（' + ((inc.tac.wk / N) | 0) + ',' + (inc.tac.wk % N) + '），完成後依序轉往下一處。'
        : td.length
          ? '火線逼近民宅 ' + td.length + ' 處：點上方「⚔ 建物防護戰術」依序親自指揮。'
          : '受威脅民宅都已處置。') +
      (W.wd ? '　已防護 ' + W.wd.size + ' 處，保住 ' + (W.svH || 0) + ' 棟、燒毀 ' + (W.lsH || 0) + ' 棟。' : '') +
      '</div>';
    if (td.length)
      h +=
        '<div class="row" style="flex-wrap:wrap;gap:4px"><span class="sub">處理順序</span>' +
        td
          .slice(0, 6)
          .map(
            (k, i) =>
              '<button data-wfpri="' +
              k +
              '" style="padding:1px 6px' +
              (i === 0 ? ';background:var(--amb);color:#111' : '') +
              '" title="設為下一處">' +
              (i + 1) +
              '.（' +
              ((k / N) | 0) +
              ',' +
              (k % N) +
              '）火勢 ' +
              Math.round(wfHeatAt(W, k) * 100) +
              '%</button>',
          )
          .join('') +
        '</div>';
  }
  if (W.trainWave) return h;
  const E = W.E || [];
  const as = W.as || {};
  const heli = W.heli || { st: 0, t: 0, n: 0, sec: 'head', cd: 0, fx: [] };
  const crew = W.crew || { st: 0, t: 0, n: 0, sec: 'head' };
  h +=
    '<div class="row" style="flex-wrap:wrap;gap:4px">' +
    WF_SECK.map(
      (k) =>
        '<span class="tag" style="background:' +
        WF_SCOL[k] +
        ';color:#111">' +
        WF_SEC[k] +
        ' ' +
        E.filter((e) => e.sec === k).length +
        '</span>',
    ).join('') +
    '<button data-wfauto="1"' +
    (W.auto ? ' class="on"' : '') +
    ' title="新到車輛自動分派到分區">自動分派' +
    (W.auto ? '：開' : '：關') +
    '</button></div>';
  h +=
    '<div class="sub" style="margin:2px 0 4px">點分區把該車派過去；點任務切換地面水線（幫浦車，需道路 2 格內）與防火線。</div>';
  for (const u of onScene(inc)) {
    if (u.st !== 'work' || u.code === '91' || u.code === '41' || u.code === '61') continue;
    const a = as[u.id] || {};
    h +=
      '<div class="row" style="gap:4px"><span class="mono" style="min-width:56px">' +
      u.cs +
      '</span><span>' +
      WF_SECK.map(
        (k) =>
          '<button data-wfu="' +
          u.id +
          '" data-wfs="' +
          k +
          '" style="padding:1px 6px' +
          (a.sec === k ? ';background:' + WF_SCOL[k] + ';color:#111' : '') +
          '">' +
          WF_SEC[k] +
          '</button>',
      ).join('') +
      '<button data-wfu="' +
      u.id +
      '" data-wft="1" style="padding:1px 6px"' +
      (wfPump(u) ? '' : ' disabled') +
      '>' +
      (a.task ? WF_TASK[a.task] : '未派') +
      '</button></span></div>';
  }
  const st = (o, a, b, c) => (o.st === 0 ? a : o.st === 1 ? b : c);
  h +=
    '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px"><span>空勤直升機</span>' +
    st(
      heli,
      '<button data-wfheli="1">申請</button>',
      '<span class="tag" style="background:var(--amb)">前來中 ' + fmt(heli.t) + '</span>',
      WF_SECK.map(
        (k) =>
          '<button data-wfhs="' +
          k +
          '" style="padding:1px 6px' +
          (heli.sec === k ? ';background:' + WF_SCOL[k] + ';color:#111' : '') +
          '">' +
          WF_SEC[k] +
          '</button>',
      ).join('') + (wfNight() ? '<span class="sub">夜間停飛</span>' : ''),
    ) +
    '</div>';
  h +=
    '<div class="row" style="gap:6px;flex-wrap:wrap"><span>林務署／國軍地面班</span>' +
    st(
      crew,
      '<button data-wfcrew="1">請求</button>',
      '<span class="tag" style="background:var(--amb)">集結中 ' + fmt(crew.t) + '</span>',
      WF_SECK.map(
        (k) =>
          '<button data-wfcs="' +
          k +
          '" style="padding:1px 6px' +
          (crew.sec === k ? ';background:' + WF_SCOL[k] + ';color:#111' : '') +
          '">' +
          WF_SEC[k] +
          '</button>',
      ).join(''),
    ) +
    '</div>';
  return h;
}
// 面板按鈕
function wfClick(inc, D) {
  const W = wfEnsure(inc.wf, inc);
  if (!W) return false;
  if (D.wfauto) {
    W.auto = W.auto ? 0 : 1;
    return true;
  }
  if (D.wfpri) {
    W.pri = +D.wfpri;
    return true;
  }
  if (D.wfheli) {
    wfHeli(inc);
    return true;
  }
  if (D.wfcrew) {
    wfCrew(inc);
    return true;
  }
  if (D.wfhs) {
    W.heli.sec = D.wfhs;
    W.heli.man = 1;
    return true;
  }
  if (D.wfcs) {
    W.crew.sec = D.wfcs;
    W.crew.man = 1;
    return true;
  }
  if (D.wfu) {
    const id = +D.wfu,
      a = W.as[id] || (W.as[id] = { sec: 'head', task: 'brk' });
    a.man = 1;
    const u = S.units.find((x) => x.id === id);
    if (D.wfs) a.sec = D.wfs;
    if (D.wft && u && wfPump(u)) a.task = a.task === 'water' ? 'brk' : 'water';
    if (!a.task) a.task = u && wfPump(u) ? 'water' : 'brk';
    return true;
  }
  return false;
}
// 建物防護場景的林地方向：從受威脅的民宅格看，附近燃燒中的火格（越猛、越近權重越大）在哪一側
function wfFireDir(inc) {
  const W = wfEnsure(inc.wf, inc);
  if (!W) return null;
  const k = wfWuiTodo(W)[0];
  if (k === undefined) return null;
  const hx = (k / N) | 0,
    hy = k % N;
  let sx = 0,
    sy = 0,
    sw = 0;
  if (W.F) {
    for (const [fk, c] of W.F.entries()) {
      const cx = Number.isFinite(c.x) ? c.x : (fk / N) | 0,
        cy = Number.isFinite(c.y) ? c.y : fk % N;
      const d = Math.hypot(cx - hx, cy - hy);
      if (d > 5 || d < 0.5) continue;
      const w = (c.h + 0.1) / d;
      sx += (cx - hx) * w;
      sy += (cy - hy) * w;
      sw += w;
    }
    if (!sw) {
      for (const [fk, c] of W.F.entries()) {
        const cx = Number.isFinite(c.x) ? c.x : (fk / N) | 0,
          cy = Number.isFinite(c.y) ? c.y : fk % N;
        sx += cx - hx;
        sy += cy - hy;
        sw++;
      }
    }
  }
  if (!sw) {
    const o = W.o || [inc.x, inc.y];
    sx = o[0] - hx;
    sy = o[1] - hy;
  }
  return tacDirOf(sx, sy);
}
