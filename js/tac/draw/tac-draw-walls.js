// 戰術地面繪製：牆體、標記、整層繪製與火場鑑識
// 由 tac-draw-floor.js 拆出（同一個全域範圍）
'use strict';

function tacDrawFloorWalls(g, B, G, L, vf, t, burnt) {
  // 牆與門（含 1F 騎樓店面打通無隔牆與門窗煙燻暈染）
  tacSootPlumes(g, G, B, vf);
  tacSpillDraw(g, G, B, vf);
  g.strokeStyle = '#8a857a';
  g.lineWidth = 3;
  const opn = vf < B.bf; // 地下停車場：開放空間，只畫柱列與停車區標線
  for (const n of L.N) {
    const r = G.r(n.c);
    if (B.out) continue;
    if (opn && n.nbO) {
      g.save();
      g.strokeStyle = 'rgba(233,200,90,.18)';
      g.lineWidth = 1;
      g.setLineDash([6, 5]);
      g.strokeRect(r[0] + 2, r[1] + 2, r[2] - 4, r[3] - 4);
      g.restore();
      g.fillStyle = '#8a857a';
      for (const p of [
        [r[0], r[1]],
        [r[0] + r[2], r[1]],
        [r[0], r[1] + r[3]],
        [r[0] + r[2], r[1] + r[3]],
      ])
        g.fillRect(p[0] - 4, p[1] - 4, 8, 8);
    } else g.strokeRect(r[0], r[1], r[2], r[3]);
  }
  if (opn && B.ramp && B.ramp.f === vf) {
    const r = G.r(B.ramp.c),
      s2 = B.ramp.side;
    g.save();
    g.fillStyle = 'rgba(233,200,90,.12)';
    const rw =
      s2 === 'n' || s2 === 's'
        ? [r[0] + r[2] * 0.3, s2 === 'n' ? r[1] : r[1] + r[3] * 0.55, r[2] * 0.4, r[3] * 0.45]
        : [s2 === 'w' ? r[0] : r[0] + r[2] * 0.55, r[1] + r[3] * 0.3, r[2] * 0.45, r[3] * 0.4];
    g.fillRect(rw[0], rw[1], rw[2], rw[3]);
    g.strokeStyle = 'rgba(233,200,90,.4)';
    g.lineWidth = 1;
    for (let k = 1; k < 6; k++) {
      g.beginPath();
      if (s2 === 'n' || s2 === 's') {
        const yy = rw[1] + (rw[3] * k) / 6;
        g.moveTo(rw[0], yy);
        g.lineTo(rw[0] + rw[2], yy);
      } else {
        const xx = rw[0] + (rw[2] * k) / 6;
        g.moveTo(xx, rw[1]);
        g.lineTo(xx, rw[1] + rw[3]);
      }
      g.stroke();
    }
    g.fillStyle = '#e9c85a';
    g.font = '600 10px ' + FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('車道坡道', rw[0] + rw[2] / 2, rw[1] + rw[3] / 2);
    g.restore();
  }
  // 分戶：每戶外圍以較粗的分戶牆框起（1F 店面打通層不畫分戶牆）
  if (L.nu && vf > B.bf) {
    g.strokeStyle = '#a69f90';
    g.lineWidth = 5;
    for (let u = 0; u < L.nu; u++) {
      const rs = L.N.filter((n) => n.u === u).map((n) => G.r(n.c));
      if (!rs.length) continue;
      const x0 = Math.min(...rs.map((r) => r[0])),
        y0 = Math.min(...rs.map((r) => r[1])),
        x1 = Math.max(...rs.map((r) => r[0] + r[2])),
        y1 = Math.max(...rs.map((r) => r[1] + r[3]));
      g.strokeRect(x0, y0, x1 - x0, y1 - y0);
    }
  }
  if (!B.out) {
    g.strokeStyle = '#bdb6a8';
    g.lineWidth = 7;
    g.strokeRect(G.bx - 1, G.by - 1, G.bw + 2, G.bh + 2);
    g.strokeStyle = '#5c574f';
    g.lineWidth = 1.5;
    g.strokeRect(G.bx + 2.5, G.by + 2.5, G.bw - 5, G.bh - 5);
  }
  const flr = (c) => {
    const x = tacCel(B, vf, c),
      n = L.N[c];
    return burnt(x)
      ? '#13110f'
      : (x.char || 0) > 0.4
        ? '#1d1916'
        : n.ty === 'room'
          ? '#2b2722'
          : n.ty === 'hall'
            ? '#38352f'
            : '#23262c';
  };
  // 飛機的艙門、斷口由 tac-air-draw.js 畫
  if (airYard(B)) return;
  for (const a of L.N)
    for (const bc of tacNb(B, vf, a.c)) {
      if (bc < a.c || (opn && a.nbO && L.N[bc].nbO) || (B.out && !a.walled && !L.N[bc].walled)) continue;
      const ra = G.r(a.c),
        rb = G.r(bc);
      let s;
      const opg1 = vf === B.bf && L.op1 && L.op1.has(Math.min(a.c, bc) * 1000 + Math.max(a.c, bc));
      if (Math.abs(ra[1] + ra[3] - rb[1]) < 1 || Math.abs(rb[1] + rb[3] - ra[1]) < 1) {
        const y = Math.abs(ra[1] + ra[3] - rb[1]) < 1 ? rb[1] : ra[1];
        const x0 = Math.max(ra[0], rb[0]),
          x1 = Math.min(ra[0] + ra[2], rb[0] + rb[2]);
        s = opg1 ? [x0 + 5, y - 3, Math.max(4, x1 - x0 - 10), 6] : [(x0 + x1) / 2 - t * 0.14, y - 3, t * 0.28, 6];
      } else {
        const x = Math.abs(ra[0] + ra[2] - rb[0]) < 1 ? rb[0] : ra[0];
        const y0 = Math.max(ra[1], rb[1]),
          y1 = Math.min(ra[1] + ra[3], rb[1] + rb[3]);
        s = opg1 ? [x - 3, y0 + 5, 6, Math.max(4, y1 - y0 - 10)] : [x - 3, (y0 + y1) / 2 - t * 0.14, 6, t * 0.28];
      }
      const opg = tacOpn(B, a.c, bc, vf);
      if (opg && !opg1) {
        if (s[2] > s[3]) {
          s[0] -= t * 0.16;
          s[2] += t * 0.32;
        } else {
          s[1] -= t * 0.16;
          s[3] += t * 0.32;
        }
      } // 沒有門的開口：畫成較寬的缺口
      g.fillStyle = flr(a.ty === 'room' ? bc : a.c);
      g.fillRect(s[0], s[1], s[2], s[3]);
      if (opg1) {
        // 1F 店面打通：畫虛線分區與結構柱頭
        g.save();
        g.strokeStyle = 'rgba(233,200,90,.28)';
        g.lineWidth = 1;
        g.setLineDash([4, 4]);
        g.beginPath();
        if (s[2] > s[3]) {
          g.moveTo(s[0], s[1] + 3);
          g.lineTo(s[0] + s[2], s[1] + 3);
        } else {
          g.moveTo(s[0] + 3, s[1]);
          g.lineTo(s[0] + 3, s[1] + s[3]);
        }
        g.stroke();
        g.restore();
      }
      if (!opg && !(vf < B.F && tacShut(B, vf, a.c, bc))) {
        const rm = a.ty === 'room' ? a : L.N[bc],
          rr = G.r(rm.c),
          dw = t * 0.17;
        g.strokeStyle = 'rgba(200,190,170,.55)';
        g.lineWidth = 1;
        g.beginPath();
        if (s[2] > s[3]) {
          const hx = s[0],
            hy = s[1] + 3,
            dir = rr[1] > hy - 3 ? 1 : -1;
          g.moveTo(hx, hy);
          g.lineTo(hx, hy + dir * dw);
          g.arc(hx, hy, dw, dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0, dir < 0);
        } else {
          const hx = s[0] + 3,
            hy = s[1],
            dir = rr[0] > hx - 3 ? 1 : -1;
          g.moveTo(hx, hy);
          g.lineTo(hx + dir * dw, hy);
          g.arc(hx, hy, dw, dir > 0 ? 0 : Math.PI, Math.PI / 2, dir < 0);
        }
        g.stroke();
      }
      if (vf < B.F && tacShut(B, vf, a.c, bc)) {
        g.fillStyle = '#b5853f';
        if (s[2] > s[3]) g.fillRect(s[0], s[1] + 1.5, s[2], 3);
        else g.fillRect(s[0] + 1.5, s[1], 3, s[3]);
      } else if (vf < B.F && tacLeakC(B, vf, a.c, bc)) {
        g.fillStyle = '#8a7860';
        const nn = 4;
        for (let k = 0; k < nn; k++) {
          if (s[2] > s[3]) g.fillRect(s[0] + (s[2] * k) / nn, s[1] + 1.5, s[2] / nn - 1.5, 3);
          else g.fillRect(s[0] + 1.5, s[1] + (s[3] * k) / nn, 3, s[3] / nn - 1.5);
        }
      }
    }
}

function tacDrawFloorMarks(g, B, G, L, vf, t, T) {
  // 化學品危害區、除污站、場區遮雨棚與風向
  tacWallDraw(g, G, B, vf);
  tacHazDraw(g, G, B, vf);
  tacZoneDraw(g, G, B, vf);
  tacDeconDraw(g, G, B, vf, T);
  if (B.out) tacYardTop(g, G, B, T);
  tacSysDraw(g, G, B, vf);
  tacDPulseDraw(g, G, B, vf, T);
  tacVeisDraw(g, G, B, vf);
  tacScOverlay(g, G, B, vf, T);
  tacSmokeArrows(g, G, B, vf, T);
  tacOutSmokeDraw(g, G, B, T);
  tacTgtDraw(
    g,
    G,
    B,
    vf,
    T,
    B.sq.filter((q) => TAC.ms.indexOf(q.u) >= 0 || q.u === TAC.sq),
  );
  tacMarkSpk(g, B, G, L, vf, T);
  tacMarkGas(g, B, G, L, vf);
  tacMarkRubble(g, B, G, L, vf);
  tacMarkExtFire(g, B, G, vf, t, T);
  tacMarkFireDoor(g, B, G, vf);
  tacMarkHoseDoor(g, B, G, vf);
  tacMarkDoors(g, B, G, L, vf, T);
  tacMarkWins(g, B, G, L, vf, T);
  tacMarkCivs(g, B, G, L, vf, t, T);
  tacMarkLadders(g, B, G, vf, t);
}

function tacDrawFloor(g, inc, B, G, L, vf, t, T) {
  const burnt = (x) => x.ty !== 'stair' && (x.fu < 0.05 || (x.char || 0) >= 0.82);
  tacDrawFloorCells(g, inc, B, G, L, vf, t, T, burnt);
  tacDrawFloorWalls(g, B, G, L, vf, t, burnt);
  tacDrawFloorMarks(g, B, G, L, vf, t, T);
  tacDrawStations(g, inc, B, G, T);
}
// 鑑識人員俯視：白色連身防護衣＋藍色口罩，蹲姿面向遺體，相機閃光燈間歇閃爍
function tacForensic(g, x, y, r, t) {
  g.save();
  g.translate(x, y);
  g.rotate(Math.PI / 2);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.beginPath();
  g.ellipse(0.8, 1.2, r * 0.95, r * 0.8, 0, 0, TAU);
  g.fill();
  g.fillStyle = '#f8fafc';
  g.beginPath();
  g.ellipse(0, 0, r * 0.85, r * 0.95, 0, 0, TAU);
  g.fill();
  g.strokeStyle = '#94a3b8';
  g.lineWidth = 0.7;
  g.stroke();
  g.fillStyle = '#e2e8f0';
  g.beginPath();
  g.arc(r * 0.15, 0, r * 0.5, 0, TAU);
  g.fill();
  g.fillStyle = '#7dd3fc';
  g.fillRect(r * 0.45, -r * 0.22, r * 0.18, r * 0.44);
  g.fillStyle = '#111827';
  g.fillRect(r * 0.75, -r * 0.2, r * 0.32, r * 0.4);
  if (t % 3.4 < 0.12) {
    const gl = g.createRadialGradient(r * 1.1, 0, 0, r * 1.1, 0, r * 3);
    gl.addColorStop(0, 'rgba(255,255,255,.75)');
    gl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gl;
    g.beginPath();
    g.arc(r * 1.1, 0, r * 3, 0, TAU);
    g.fill();
  }
  g.restore();
}
