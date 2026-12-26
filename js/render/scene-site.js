// 現場畫面：建物窗光、災點建物與景物、火焰與濃煙
// 由 drawScene() 依序呼叫；參數皆為 drawScene 內算好的區域變數
'use strict';
function scWindowLights(g, nf, x0, x1, y0, y1, c, X, Y) {
  // 建物窗光隨晝夜變化，另外疊畫（量少）
  if (c > 16)
    for (let x = Math.max(0, x0); x <= Math.min(N - 1, x1); x++)
      for (let y = Math.max(0, y0); y <= Math.min(N - 1, y1); y++) {
        const k = K(x, y);
        if (RD[k] || TR[k] || SH[k] <= 0.5) continue;
        g.fillStyle = 'rgba(255,220,150,' + (0.1 + nf * 0.25).toFixed(2) + ')';
        g.fillRect(X(x) + c * 0.18, Y(y) + c * 0.2, c * 0.16, c * 0.16);
        g.fillRect(X(x) + c * 0.5, Y(y) + c * 0.45, c * 0.16, c * 0.16);
      }
}
function scSite(inc, g, d, nf, c, X, Y, cx, cy) {
  // 災點建物與景物
  (function () {
    const bx = X(inc.x),
      by = Y(inc.y),
      k0 = K(inc.x, inc.y),
      t0 = TR[k0];
    if (inc.k === 'ship') scShip(inc, g, c, cx, cy);
    else if (!RD[k0] && t0 !== 1 && !inc.ldg) {
      const fire = scBurns(inc),
        burnt = fire ? Math.min(1, inc.work / inc.dur) : 0;
      g.fillStyle = fire ? (burnt > 0.75 ? '#191512' : '#2a221e') : '#24241f';
      g.fillRect(bx + c * 0.04, by + c * 0.04, c * 0.92, c * 0.92);
      if (burnt > 0.75) {
        g.fillStyle = 'rgba(10,8,7,' + ((burnt - 0.75) * 1.6).toFixed(2) + ')';
        g.fillRect(bx + c * 0.04, by + c * 0.04, c * 0.92, c * 0.92);
      }
      g.fillStyle = 'rgba(0,0,0,.45)';
      g.fillRect(bx + c * 0.72, by + c * 0.04, c * 0.24, c * 0.92);
      g.strokeStyle = 'rgba(255,255,255,.12)';
      g.lineWidth = 1;
      g.strokeRect(bx + c * 0.04, by + c * 0.04, c * 0.92, c * 0.92);
      if (c >= 16) {
        const lit = fire ? Math.max(0.2, 1 - inc.work / inc.dur) : 0;
        for (let wx = 0; wx < 3; wx++)
          for (let wy = 0; wy < 3; wy++) {
            const fl = fire ? (Math.sin(S.t * 7 + wx * 2 + wy * 3) * 0.5 + 0.5) * lit : 0;
            g.fillStyle = fire
              ? 'rgba(255,' + ((140 + fl * 80) | 0) + ',60,' + (0.25 + fl * 0.6).toFixed(2) + ')'
              : 'rgba(220,214,170,' + (0.12 + nf * 0.35).toFixed(2) + ')';
            g.fillRect(bx + c * (0.16 + wx * 0.26), by + c * (0.16 + wy * 0.26), c * 0.16, c * 0.16);
          }
      }
    }
    const K2 = inc.k;
    if (KIND[K2] && KIND[K2].road) {
      const ra = RD[K(inc.x + 1, inc.y)] || RD[K(inc.x - 1, inc.y)] ? 0 : Math.PI / 2;
      g.strokeStyle = 'rgba(20,20,20,.55)';
      g.lineWidth = Math.max(1.5, c * 0.07);
      for (let i8 = -1; i8 <= 1; i8 += 2) {
        g.beginPath();
        g.moveTo(
          cx - Math.cos(ra) * c * 1.3 + Math.sin(ra) * i8 * c * 0.14,
          cy - Math.sin(ra) * c * 1.3 - Math.cos(ra) * i8 * c * 0.14,
        );
        g.lineTo(
          cx - Math.cos(ra) * c * 0.25 + Math.sin(ra) * i8 * c * 0.12,
          cy - Math.sin(ra) * c * 0.25 - Math.cos(ra) * i8 * c * 0.12,
        );
        g.stroke();
      }
      g.fillStyle = '#e9a13b';
      for (let i8 = 0; i8 < 4; i8++) {
        const px = cx - Math.cos(ra) * c * (1.5 + i8 * 0.45),
          py = cy - Math.sin(ra) * c * (1.5 + i8 * 0.45);
        const off = (i8 + 1) * c * 0.08;
        g.beginPath();
        g.moveTo(px + Math.sin(ra) * off, py - Math.cos(ra) * off - c * 0.1);
        g.lineTo(px + Math.sin(ra) * off + c * 0.08, py - Math.cos(ra) * off + c * 0.08);
        g.lineTo(px + Math.sin(ra) * off - c * 0.08, py - Math.cos(ra) * off + c * 0.08);
        g.closePath();
        g.fill();
      }
      if (inc.pol === POL_ST.here) {
        g.strokeStyle = 'rgba(233,161,59,.75)';
        g.lineWidth = Math.max(1.4, c * 0.06);
        g.setLineDash([c * 0.18, c * 0.12]);
        g.beginPath();
        g.moveTo(
          cx + Math.cos(ra) * c * 1.1 + Math.sin(ra) * c * 0.7,
          cy + Math.sin(ra) * c * 1.1 - Math.cos(ra) * c * 0.7,
        );
        g.lineTo(
          cx + Math.cos(ra) * c * 1.1 - Math.sin(ra) * c * 0.7,
          cy + Math.sin(ra) * c * 1.1 + Math.cos(ra) * c * 0.7,
        );
        g.stroke();
        g.setLineDash([]);
      }
    }
    if (
      K2 === 'rtc' ||
      K2 === 'hiway' ||
      K2 === 'polrtc' ||
      K2 === 'truckfire' ||
      K2 === 'garbtruck' ||
      K2 === 'busfire' ||
      K2 === 'carfire'
    ) {
      for (let i = 0; i < 2; i++) {
        const a = i ? 0.6 : -0.9;
        g.save();
        g.translate(cx + (i ? c * 0.3 : -c * 0.28), cy + (i ? c * 0.22 : -c * 0.18));
        g.rotate(a);
        g.fillStyle = i ? '#5b5f66' : '#6d5a52';
        scRR(g, -c * 0.22, -c * 0.13, c * 0.44, c * 0.26, c * 0.05);
        g.fill();
        g.fillStyle = 'rgba(20,20,20,.5)';
        g.fillRect(-c * 0.04, -c * 0.13, c * 0.08, c * 0.26);
        g.restore();
      }
      g.fillStyle = 'rgba(180,180,180,.5)';
      for (let i = 0; i < 6; i++)
        g.fillRect(cx + Math.sin(i * 2.3) * c * 0.5, cy + Math.cos(i * 1.7) * c * 0.4, c * 0.05, c * 0.05);
    }
    if (K2 === 'collapse' || K2 === 'slide' || K2 === 'crane') {
      g.fillStyle = '#4a453f';
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9,
          rr = c * (0.2 + (i % 3) * 0.18);
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr - c * 0.06);
        g.lineTo(cx + Math.cos(a) * rr + c * 0.16, cy + Math.sin(a) * rr + c * 0.1);
        g.lineTo(cx + Math.cos(a) * rr - c * 0.14, cy + Math.sin(a) * rr + c * 0.12);
        g.closePath();
        g.fill();
      }
    }
    if (K2 === 'drown' || K2 === 'flood') {
      g.strokeStyle = 'rgba(125,179,232,.5)';
      g.lineWidth = Math.max(1, c * 0.05);
      for (let i = 0; i < 3; i++) {
        const rr = c * (0.3 + i * 0.28) + ((S.t * 0.4) % 0.3) * c;
        g.beginPath();
        g.arc(cx, cy, rr, 0, TAU);
        g.stroke();
      }
    }
    if (K2 === 'tree') {
      g.strokeStyle = '#5a4a33';
      g.lineWidth = Math.max(2, c * 0.12);
      g.beginPath();
      g.moveTo(cx - c * 0.5, cy + c * 0.2);
      g.lineTo(cx + c * 0.45, cy - c * 0.1);
      g.stroke();
      g.fillStyle = 'rgba(90,130,70,.7)';
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.arc(cx + c * (0.1 + i * 0.12), cy - c * (0.05 + (i % 2) * 0.12), c * 0.13, 0, TAU);
        g.fill();
      }
    }
    if (K2 === 'elec') {
      g.fillStyle = '#4b4740';
      scRR(g, cx - c * 0.16, cy - c * 0.2, c * 0.32, c * 0.4, c * 0.04);
      g.fill();
      if (((S.t * 8) | 0) % 2) {
        g.strokeStyle = '#bfe3ff';
        g.lineWidth = Math.max(1, c * 0.04);
        g.beginPath();
        g.moveTo(cx - c * 0.1, cy - c * 0.1);
        g.lineTo(cx + c * 0.05, cy);
        g.lineTo(cx - c * 0.03, cy + c * 0.06);
        g.lineTo(cx + c * 0.12, cy + c * 0.16);
        g.stroke();
      }
    }
    if (K2 === 'aircraft' && !inc.ldg) {
      g.fillStyle = '#8e939b';
      g.save();
      g.translate(cx, cy);
      g.rotate(0.6);
      scRR(g, -c * 0.7, -c * 0.09, c * 1.4, c * 0.18, c * 0.06);
      g.fill();
      scRR(g, -c * 0.12, -c * 0.5, c * 0.2, c * 1.0, c * 0.05);
      g.fill();
      g.restore();
    }
    if (K2 === 'lift') {
      g.strokeStyle = 'rgba(200,200,200,.5)';
      g.lineWidth = Math.max(1, c * 0.05);
      g.strokeRect(cx - c * 0.18, cy - c * 0.3, c * 0.36, c * 0.6);
      g.fillStyle = 'rgba(143,184,208,.6)';
      g.fillRect(cx - c * 0.14, cy - c * 0.05 + Math.sin(S.t) * c * 0.04, c * 0.28, c * 0.22);
    }
  })();
}
function scFireSmoke(inc, g, d, c, cx, cy, sev, prog, wx, wy) {
  // 災點：火焰與濃煙
  if (scBurns(inc)) {
    const heat = Math.max(0.2, 1 - prog * 0.9);
    const dark = inc.pm.load === '極高' || inc.pm.load === '高' ? 1 : 0;
    g.fillStyle = 'rgba(30,16,10,' + (0.22 * sev * heat).toFixed(3) + ')';
    g.beginPath();
    g.arc(cx, cy, c * 1.15 * sev, 0, TAU);
    g.fill();
    for (let i = 0; i < 12; i++) {
      const ph = (S.t * 0.42 + i * 0.083) % 1;
      const sp = c * (2.6 * sev);
      const px = cx + wx * sp * ph + Math.sin(i * 1.9 + S.t * 0.7) * c * 0.25 * ph;
      const py = cy + wy * sp * ph - c * 0.5 * ph * sev;
      const rr2 = c * (0.2 + ph * 1.0) * sev;
      const al = (dark ? 0.34 : 0.26) * (1 - ph) * heat;
      g.fillStyle = (dark ? 'rgba(46,44,42,' : 'rgba(140,138,134,') + al.toFixed(3) + ')';
      g.beginPath();
      g.arc(px, py, rr2, 0, TAU);
      g.fill();
    }
    for (let i = 0; i < 6; i++) {
      const f = Math.sin(S.t * 8.5 + i * 1.7) * 0.5 + 0.5;
      const hgt = c * (0.16 + f * 0.3) * sev * heat;
      g.fillStyle = 'rgba(226,86,79,' + (0.55 * heat).toFixed(2) + ')';
      g.beginPath();
      g.moveTo(cx + (i - 2.5) * c * 0.15 * sev - c * 0.09 * sev, cy + c * 0.1 * sev);
      g.lineTo(cx + (i - 2.5) * c * 0.15 * sev, cy - hgt);
      g.lineTo(cx + (i - 2.5) * c * 0.15 * sev + c * 0.09 * sev, cy + c * 0.1 * sev);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(243,178,58,' + (0.75 * heat).toFixed(2) + ')';
      g.beginPath();
      g.arc(cx + (i - 2.5) * c * 0.15 * sev, cy - hgt * 0.35, c * 0.07 * sev * (0.6 + f * 0.5), 0, TAU);
      g.fill();
    }
    spark(g, cx, cy, c * sev, 'rgba(255,190,90,A)', 7, S.t * 1.4, c * 0.5);
  } else {
    const pl = 0.5 + 0.5 * Math.sin(S.t * 4.5);
    g.fillStyle = d.col;
    g.globalAlpha = 0.16 + 0.14 * pl;
    g.beginPath();
    g.arc(cx, cy, c * 0.9, 0, TAU);
    g.fill();
    g.globalAlpha = 1;
  }
  g.fillStyle = d.col;
  g.beginPath();
  g.arc(cx, cy, Math.max(5, c * 0.32), 0, TAU);
  g.fill();
  g.fillStyle = '#111110';
  g.font = '600 ' + Math.max(8, c * 0.36) + 'px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(inc.rev ? d.ch : '？', cx, cy);
}
