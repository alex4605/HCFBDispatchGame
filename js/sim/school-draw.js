// 消防學校（楠林）、警察局訓練中心與田埔山域訓練場：地圖園區細節（放大時）與現場動態動畫（由 school.js 拆出）
'use strict';
// CROP 代碼：
// 13 訓練塔、14 教室宿舍、15 操場、16 報廢消防車停車場、17 火災模擬屋
// 18 警訓主大樓／室內靶場、19 警訓戰術模擬場／警車區
// 20 山域防火線演練區、21 山坡建物防護模擬屋、22 山域大傷集結與停機坪、23 山域演訓整備車道
function schoolDetail(k, cp, px, py, c) {
  if (cp === 16) {
    // 報廢消防車：褪色、鏽斑，兩排停放
    ctx.fillStyle = '#3a3936';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    ctx.strokeStyle = 'rgba(230,220,180,.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(px + (c * i) / 3, py + c * 0.04);
      ctx.lineTo(px + (c * i) / 3, py + c * 0.96);
      ctx.stroke();
    }
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 2; j++) {
        if (hsh(k, i * 2 + j) < 0.15) continue;
        const x = px + c * (i / 3 + 0.04),
          y = py + c * (0.06 + j * 0.5),
          w = c * 0.25,
          h = c * 0.4;
        ctx.fillStyle = ['#8a3f37', '#7a4038', '#954a3c', '#6e3a34'][(hsh(k, i + j * 3 + 9) * 4) | 0];
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = 'rgba(60,50,40,.5)';
        ctx.fillRect(x + w * 0.1, y + h * (0.3 + 0.4 * hsh(k, i + j + 20)), w * 0.5, h * 0.15);
        ctx.fillStyle = 'rgba(20,30,40,.6)';
        ctx.fillRect(x + w * 0.12, y + h * 0.04, w * 0.76, h * 0.16);
      }
    return;
  }
  if (cp === 17) {
    // 火災模擬屋：水泥屋、燻黑窗口
    ctx.fillStyle = '#55504a';
    ctx.fillRect(px + c * 0.1, py + c * 0.1, c * 0.8, c * 0.8);
    ctx.fillStyle = '#2a2522';
    for (const [a, b] of [
      [0.2, 0.2],
      [0.6, 0.2],
      [0.2, 0.6],
      [0.6, 0.6],
    ])
      ctx.fillRect(px + c * a, py + c * b, c * 0.2, c * 0.16);
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(px + c * 0.18, py + c * 0.12, c * 0.25, c * 0.08);
    return;
  }
  if (cp === 13) {
    // 訓練塔：多層水泥塔、外掛梯
    ctx.fillStyle = '#6a6660';
    ctx.fillRect(px + c * 0.18, py + c * 0.18, c * 0.64, c * 0.64);
    ctx.fillStyle = '#4a4742';
    ctx.fillRect(px + c * 0.28, py + c * 0.28, c * 0.44, c * 0.44);
    ctx.strokeStyle = '#c8c0a8';
    ctx.lineWidth = Math.max(1, c * 0.02);
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(px + c * 0.84, py + c * (0.2 + i * 0.15));
      ctx.lineTo(px + c * 0.94, py + c * (0.2 + i * 0.15));
      ctx.stroke();
    }
    return;
  }
  if (cp === 14) {
    // 教室與宿舍：長條建物
    ctx.fillStyle = '#3f4a58';
    ctx.fillRect(px + c * 0.04, py + c * 0.15, c * 0.92, c * 0.7);
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    ctx.fillRect(px + c * 0.04, py + c * 0.15, c * 0.92, c * 0.08);
    ctx.fillStyle = 'rgba(180,200,230,.25)';
    for (let i = 0; i < 5; i++) ctx.fillRect(px + c * (0.1 + i * 0.17), py + c * 0.4, c * 0.08, c * 0.1);
    return;
  }
  if (cp === 15) {
    // 操場：柏油、白線、消防栓
    ctx.fillStyle = '#34343a';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    ctx.strokeStyle = 'rgba(235,235,230,.35)';
    ctx.lineWidth = Math.max(1, c * 0.02);
    ctx.strokeRect(px + c * 0.08, py + c * 0.08, c * 0.84, c * 0.84);
    ctx.beginPath();
    ctx.moveTo(px + c * 0.5, py + c * 0.08);
    ctx.lineTo(px + c * 0.5, py + c * 0.92);
    ctx.stroke();
    if (hsh(k, 4) > 0.5) {
      ctx.fillStyle = '#c8332c';
      ctx.beginPath();
      ctx.arc(px + c * 0.15, py + c * 0.15, c * 0.05, 0, TAU);
      ctx.fill();
    }
    return;
  }
  if (cp === 18) {
    // 警察局訓練中心主大樓／室內靶場：深警藍屋頂與白色警徽標記
    ctx.fillStyle = '#2a303a';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    ctx.fillStyle = '#243b61';
    ctx.fillRect(px + c * 0.08, py + c * 0.1, c * 0.84, c * 0.8);
    ctx.fillStyle = '#335080';
    ctx.fillRect(px + c * 0.12, py + c * 0.14, c * 0.76, c * 0.14);
    ctx.strokeStyle = 'rgba(191,219,254,.45)';
    ctx.lineWidth = Math.max(1, c * 0.02);
    ctx.strokeRect(px + c * 0.08, py + c * 0.1, c * 0.84, c * 0.8);
    ctx.fillStyle = 'rgba(224,242,254,.8)';
    ctx.font = '700 ' + Math.max(9, c * 0.24) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('警', px + c * 0.5, py + c * 0.55);
    return;
  }
  if (cp === 19) {
    // 警察戰術模擬屋（CQB）與警車演訓區
    ctx.fillStyle = '#2f333b';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(px + c * 0.08, py + c * 0.1, c * 0.44, c * 0.78);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = Math.max(1, c * 0.025);
    ctx.beginPath();
    ctx.moveTo(px + c * 0.08, py + c * 0.48);
    ctx.lineTo(px + c * 0.42, py + c * 0.48);
    ctx.moveTo(px + c * 0.3, py + c * 0.1);
    ctx.lineTo(px + c * 0.3, py + c * 0.7);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(191,219,254,.3)';
    ctx.lineWidth = 1;
    for (let j = 0; j < 2; j++) {
      const cx0 = px + c * 0.6,
        cy0 = py + c * (0.15 + j * 0.42),
        cw0 = c * 0.3,
        ch0 = c * 0.28;
      ctx.strokeRect(cx0 - c * 0.03, cy0 - c * 0.03, cw0 + c * 0.06, ch0 + c * 0.06);
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(cx0, cy0, cw0, ch0);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cx0 + cw0 * 0.22, cy0, cw0 * 0.56, ch0);
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(cx0 + cw0 * 0.38, cy0 + ch0 * 0.2, cw0 * 0.12, ch0 * 0.6);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(cx0 + cw0 * 0.5, cy0 + ch0 * 0.2, cw0 * 0.12, ch0 * 0.6);
    }
    return;
  }
  if (cp === 20) {
    // 田埔山域訓練場：山林防火線演練區（林木＋泥土防火帶）
    ctx.fillStyle = '#2d462e';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    ctx.fillStyle = '#6b533b';
    ctx.fillRect(px + c * 0.08, py + c * 0.44, c * 0.84, c * 0.18);
    ctx.fillStyle = '#1f3622';
    for (const [tx, ty] of [
      [0.2, 0.22],
      [0.5, 0.18],
      [0.8, 0.24],
      [0.25, 0.8],
      [0.72, 0.78],
    ]) {
      ctx.beginPath();
      ctx.arc(px + c * tx, py + c * ty, c * 0.12, 0, TAU);
      ctx.fill();
    }
    return;
  }
  if (cp === 21) {
    // 田埔山域訓練場：山坡建物防護模擬屋（WUI 示範聚落）
    ctx.fillStyle = '#354a34';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    ctx.fillStyle = '#5c4b3b';
    ctx.fillRect(px + c * 0.12, py + c * 0.14, c * 0.76, c * 0.72);
    ctx.fillStyle = '#8b4a36';
    ctx.fillRect(px + c * 0.18, py + c * 0.2, c * 0.64, c * 0.6);
    ctx.strokeStyle = 'rgba(125,211,252,.65)';
    ctx.lineWidth = Math.max(1, c * 0.025);
    ctx.strokeRect(px + c * 0.14, py + c * 0.16, c * 0.72, c * 0.68);
    return;
  }
  if (cp === 22) {
    // 田埔山域訓練場：山域大傷集結場與直升機停機坪
    ctx.fillStyle = '#343b38';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    ctx.strokeStyle = 'rgba(250,204,21,.75)';
    ctx.lineWidth = Math.max(1, c * 0.03);
    ctx.beginPath();
    ctx.arc(px + c * 0.5, py + c * 0.5, c * 0.34, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.font = '700 ' + Math.max(9, c * 0.28) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H', px + c * 0.5, py + c * 0.52);
    return;
  }
  if (cp === 23) {
    // 田埔山域訓練場：演訓整備車道與大傷醫療帳區
    ctx.fillStyle = '#373a3c';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(px + c * 0.1, py + c * 0.12, c * 0.36, c * 0.28);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(px + c * 0.24, py + c * 0.18, c * 0.08, c * 0.16);
    ctx.fillRect(px + c * 0.2, py + c * 0.22, c * 0.16, c * 0.08);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(px + c * 0.56, py + c * 0.16, c * 0.32, c * 0.22);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(px + c * 0.56, py + c * 0.54, c * 0.32, c * 0.22);
  }
}

// 地圖現場模式：學員操演、訓練塔冒煙、警訓 CQB 與田埔山域訓練場演練動畫
function schoolLive(c) {
  if (c < 34) return;
  const T = S.t,
    r = Math.max(2.5, c * 0.05);
  if (SCHOOL) {
    const yard = SCHOOL.cells.filter((q) => CROP[K(q[0], q[1])] === 15);
    if (yard.length) {
      const xs = yard.map((q) => q[0]),
        ys = yard.map((q) => q[1]),
        x0 = Math.min(...xs) * c + c * 0.15,
        y0 = Math.min(...ys) * c + c * 0.15,
        x1 = (Math.max(...xs) + 1) * c - c * 0.15,
        y1 = (Math.max(...ys) + 1) * c - c * 0.15;
      const per = 2 * (x1 - x0 + (y1 - y0));
      for (let i = 0; i < 10; i++) {
        let d = (((T * c * 0.25 + (i * per) / 10) % per) + per) % per,
          x,
          y;
        if (d < x1 - x0) {
          x = x0 + d;
          y = y0;
        } else if ((d -= x1 - x0) < y1 - y0) {
          x = x1;
          y = y0 + d;
        } else if ((d -= y1 - y0) < x1 - x0) {
          x = x1 - d;
          y = y1;
        } else {
          d -= x1 - x0;
          x = x0;
          y = y1 - d;
        }
        ctx.fillStyle = '#1e2c52';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#f3c43b';
        ctx.beginPath();
        ctx.arc(x, y, r * 0.6, 0, TAU);
        ctx.fill();
      }
      const q = yard[Math.min(1, yard.length - 1)],
        hx = q[0] * c + c * 0.2,
        hy = q[1] * c + c * 0.6,
        ph = (T * 0.4) % 1;
      ctx.strokeStyle = 'rgba(125,179,232,.85)';
      ctx.lineWidth = Math.max(1.5, c * 0.03);
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + c * 0.5 * Math.min(1, ph * 2), hy);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = '#f3c43b';
        ctx.beginPath();
        ctx.arc(hx + c * (0.15 + i * 0.15) * Math.min(1, ph * 2), hy - c * 0.06, r * 0.8, 0, TAU);
        ctx.fill();
      }
      if (ph > 0.5) {
        ctx.fillStyle = 'rgba(200,225,250,.5)';
        for (let i = 0; i < 6; i++) {
          const p2 = (T * 2 + i / 6) % 1;
          ctx.beginPath();
          ctx.arc(hx + c * 0.55 + p2 * c * 0.35, hy - p2 * c * 0.2, r * (0.5 + p2), 0, TAU);
          ctx.fill();
        }
      }
    }
    const tw = SCHOOL.cells.find((q) => CROP[K(q[0], q[1])] === 13);
    if (tw && Math.sin(T * 0.3) > 0.3) {
      for (let i = 0; i < 4; i++) {
        const p2 = (T * 0.5 + i / 4) % 1;
        ctx.fillStyle = 'rgba(150,150,155,' + (0.4 * (1 - p2)).toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(tw[0] * c + c * 0.5 + p2 * c * 0.3, tw[1] * c + c * 0.3 - p2 * c * 0.6, c * (0.08 + p2 * 0.15), 0, TAU);
        ctx.fill();
      }
    }
  }
  if (POL_TC) {
    const cq = POL_TC.cells.find((q) => CROP[K(q[0], q[1])] === 19);
    if (cq) {
      const ph = (T * 0.35) % 1;
      for (let i = 0; i < 4; i++) {
        const ox = cq[0] * c + c * (0.14 + 0.07 * i + ph * 0.14),
          oy = cq[1] * c + c * (0.25 + (i % 2) * 0.14);
        ctx.fillStyle = '#1d4ed8';
        ctx.beginPath();
        ctx.arc(ox, oy, r * 0.78, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#bfdbfe';
        ctx.beginPath();
        ctx.arc(ox, oy, r * 0.35, 0, TAU);
        ctx.fill();
      }
    }
  }
  if (typeof MTN_TC !== 'undefined' && MTN_TC) {
    const wu = MTN_TC.cells.find((q) => CROP[K(q[0], q[1])] === 21);
    if (wu) {
      // 建物防護水霧演練動畫
      ctx.fillStyle = 'rgba(186,230,253,.45)';
      for (let i = 0; i < 5; i++) {
        const p2 = (T * 1.6 + i / 5) % 1;
        ctx.beginPath();
        ctx.arc(wu[0] * c + c * (0.2 + p2 * 0.6), wu[1] * c + c * 0.16, r * (0.45 + p2 * 0.7), 0, TAU);
        ctx.fill();
      }
    }
  }
}
