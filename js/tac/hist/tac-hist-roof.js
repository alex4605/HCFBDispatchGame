// @ts-check
// 歷史案件總覽：各類建物的屋頂俯視圖
'use strict';
// 繪製單棟俯視台灣常見民宅／公寓／透天屋頂（含落影、女兒牆、鐵皮加蓋、水塔、樓梯間、冷氣室外機）
// 俯視民房屋頂（以公尺繪製，TAC_HIST_PPM 換算）：
// kind：house 透天（3～5 樓）／apt 公寓（4～7 樓）／tower 大樓（9～15 樓）；face：臨街面（n/s/e/w）
// 依樓高投射東南向陰影；頂樓加蓋鐵皮（藍／綠／鏽紅／銀）、樓梯間、不鏽鋼水塔（Ø1.2 m）、冷氣室外機、
// 太陽能板、曬衣架、頂樓盆栽；大樓另有電梯機房、FRP 方形水箱與冷卻水塔；臨街面直立招牌與遮雨棚
function tacHistDrawRoofBuilding(g, bx, by, bw, bh, seed, opts) {
  const o = opts || {};
  const ppm = o.ppm || TAC_HIST_PPM;
  if (bw < 4 || bh < 4) return;
  const M = (m) => m * ppm;
  const H = (k) => _thHash(seed, k, 7);
  const wm = bw / ppm,
    hm = bh / ppm;
  const face = o.face || o.awningSide || 's';
  const fw = face === 'n' || face === 's' ? wm : hm; // 面寬
  const kind = o.kind || (fw <= 7.5 ? 'house' : fw > 20 ? 'tower' : 'apt');
  const floors =
    kind === 'house' ? 3 + Math.floor(H(1) * 3) : kind === 'apt' ? 4 + Math.floor(H(1) * 4) : 9 + Math.floor(H(1) * 7);
  const fine = ppm >= 2.5; // 比例尺過小時省略細部
  g.save();

  // 1) 依樓高的陰影（太陽在西北，影子朝東南；約樓高 × 0.16）
  const sh = o.flat ? M(0.5) : M(floors * 3.2 * 0.16);
  g.fillStyle = 'rgba(2,6,14,.42)';
  g.beginPath();
  g.moveTo(bx + bw, by);
  g.lineTo(bx + bw + sh, by + sh);
  g.lineTo(bx + bw + sh, by + bh + sh);
  g.lineTo(bx + sh, by + bh + sh);
  g.lineTo(bx, by + bh);
  g.lineTo(bx + bw, by + bh);
  g.closePath();
  g.fill();

  // 2) 屋頂樓板與女兒牆（0.25 m）
  const roofPal =
    kind === 'tower'
      ? ['#3a414c', '#343b45', '#414650']
      : ['#3b4048', '#46423d', '#2f463b', '#44322f', '#3a3f45', '#4a4744'];
  const roofCol = roofPal[Math.floor(H(2) * roofPal.length)];
  g.fillStyle = '#525a66';
  g.fillRect(bx, by, bw, bh);
  const rim = Math.max(0.8, M(0.25));
  g.fillStyle = roofCol;
  g.fillRect(bx + rim, by + rim, bw - rim * 2, bh - rim * 2);
  // 屋頂防水層接縫
  if (fine && bw > M(6)) {
    g.strokeStyle = 'rgba(255,255,255,.035)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = bx + M(3); x < bx + bw - 1; x += M(3)) {
      g.moveTo(x, by + rim);
      g.lineTo(x, by + bh - rim);
    }
    g.stroke();
  }

  // 本地座標：u 沿面寬、v 由臨街面往後（0＝臨街）
  const lw = fw,
    ld = face === 'n' || face === 's' ? hm : wm;
  const P = (u, v) => {
    if (face === 's') return [bx + M(u), by + bh - M(v)];
    if (face === 'n') return [bx + M(u), by + M(v)];
    if (face === 'e') return [bx + bw - M(v), by + M(u)];
    return [bx + M(v), by + M(u)];
  };
  const R = (u, v, du, dv, col, shade) => {
    const [x0, y0] = P(u, v),
      [x1, y1] = P(u + du, v + dv);
    const x = Math.min(x0, x1),
      y = Math.min(y0, y1),
      w = Math.abs(x1 - x0),
      h = Math.abs(y1 - y0);
    if (shade) {
      g.fillStyle = 'rgba(0,0,0,.32)';
      g.fillRect(x + shade, y + shade, w, h);
    }
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
    return [x, y, w, h];
  };
  const tank = (u, v, r) => {
    const [x, y] = P(u, v);
    const rr = Math.max(1.4, M(r));
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.beginPath();
    g.arc(x + rr * 0.5, y + rr * 0.6, rr, 0, TAU);
    g.fill();
    g.fillStyle = '#9aa8b8';
    g.beginPath();
    g.arc(x, y, rr, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(241,245,249,.7)';
    g.lineWidth = Math.max(0.6, rr * 0.22);
    g.beginPath();
    g.arc(x, y, rr * 0.7, Math.PI * 1.05, Math.PI * 1.7);
    g.stroke();
  };

  // 3) 頂樓加蓋鐵皮屋（雙斜浪板，屋脊垂直臨街面）
  const hasAdd = H(3) < (kind === 'house' ? 0.62 : kind === 'apt' ? 0.42 : 0.08);
  let addD = 0;
  if (hasAdd) {
    const sheetPal = ['#2f4f6f', '#2e5a46', '#7a3b2e', '#8a9099', '#355c7d'];
    const col = sheetPal[Math.floor(H(4) * sheetPal.length)];
    const u0 = kind === 'house' ? 0.25 : lw * (0.1 + H(5) * 0.2),
      du = kind === 'house' ? lw - 0.5 : lw * (0.45 + H(6) * 0.3);
    addD = ld * (kind === 'house' ? 0.55 + H(7) * 0.3 : 0.4 + H(7) * 0.2);
    const v0 = ld - addD - 0.25;
    const [x, y, w, h] = R(u0, v0, du, addD, col, Math.max(1, M(0.6)));
    // 浪板壓紋（每 0.8 m）與屋脊、半邊明暗
    const ridgeAlongV = true;
    const horizScreen = face === 'n' || face === 's' ? !ridgeAlongV : ridgeAlongV;
    g.fillStyle = 'rgba(0,0,0,.16)';
    if (horizScreen) g.fillRect(x, y + h / 2, w, h / 2);
    else g.fillRect(x + w / 2, y, w / 2, h);
    if (fine) {
      g.strokeStyle = 'rgba(255,255,255,.12)';
      g.lineWidth = Math.max(0.5, M(0.06));
      g.beginPath();
      if (horizScreen)
        for (let xx = x + M(0.8); xx < x + w; xx += M(0.8)) {
          g.moveTo(xx, y);
          g.lineTo(xx, y + h);
        }
      else
        for (let yy = y + M(0.8); yy < y + h; yy += M(0.8)) {
          g.moveTo(x, yy);
          g.lineTo(x + w, yy);
        }
      g.stroke();
      g.strokeStyle = 'rgba(226,232,240,.3)';
      g.lineWidth = Math.max(0.7, M(0.12));
      g.beginPath();
      if (horizScreen) {
        g.moveTo(x, y + h / 2);
        g.lineTo(x + w, y + h / 2);
      } else {
        g.moveTo(x + w / 2, y);
        g.lineTo(x + w / 2, y + h);
      }
      g.stroke();
    }
  }

  // 4) 樓梯間／電梯機房
  if (kind === 'tower') {
    R(lw * 0.35, ld * 0.35, Math.min(8, lw * 0.3), Math.min(6, ld * 0.3), '#4b5563', Math.max(1, M(1)));
    R(lw * 0.35 + 0.4, ld * 0.35 + 0.4, Math.min(8, lw * 0.3) - 0.8, Math.min(6, ld * 0.3) - 0.8, '#374151');
    // FRP 方形水箱＋圓形冷卻水塔
    R(lw * 0.08, ld * 0.62, 3, 2, '#5b7fa3', Math.max(1, M(0.5)));
    if (fine) {
      const [cx, cy] = P(lw * 0.8, ld * 0.7);
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.beginPath();
      g.arc(cx + M(0.4), cy + M(0.4), M(1.6), 0, TAU);
      g.fill();
      g.fillStyle = '#6b7280';
      g.beginPath();
      g.arc(cx, cy, M(1.6), 0, TAU);
      g.fill();
      g.fillStyle = '#1f2937';
      g.beginPath();
      g.arc(cx, cy, M(1.1), 0, TAU);
      g.fill();
      g.strokeStyle = '#9ca3af';
      g.lineWidth = Math.max(0.6, M(0.15));
      g.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + seed;
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * M(1), cy + Math.sin(a) * M(1));
      }
      g.stroke();
    }
  } else {
    const nSt = kind === 'apt' && lw > 15 ? 2 : 1;
    for (let k = 0; k < nSt; k++) {
      const su = nSt === 1 ? (kind === 'house' ? lw - 2.7 : lw * 0.4) : lw * (k ? 0.68 : 0.18);
      const sv = Math.max(0.4, ld - addD - (kind === 'house' ? 3.4 : 4.5));
      if (kind === 'house' && hasAdd && addD > ld * 0.7) break;
      R(su, sv, kind === 'house' ? 2.4 : 3, kind === 'house' ? 3 : 3.8, '#4b5563', Math.max(1, M(0.5)));
      R(su + 0.25, sv + 0.25, (kind === 'house' ? 2.4 : 3) - 0.5, (kind === 'house' ? 3 : 3.8) - 0.5, '#3f4752');
      // 水塔擺在樓梯間頂
      tank(su + (kind === 'house' ? 1.2 : 0.9), sv + 1.2, 0.6);
      if (kind === 'apt') tank(su + 2.2, sv + 2.6, 0.6);
    }
    if (kind === 'apt' && H(8) < 0.5) tank(lw * 0.85, ld * 0.25, 0.6);
  }

  if (fine) {
    // 5) 冷氣室外機（0.85 × 0.3 m）沿臨街女兒牆
    const nAc = kind === 'house' ? (H(9) < 0.6 ? 1 : 2) : kind === 'apt' ? 3 + Math.floor(H(9) * 3) : 4;
    for (let k = 0; k < nAc; k++) {
      const u = 0.6 + k * Math.max(1.2, (lw - 1.4) / nAc);
      if (u > lw - 1) break;
      R(u, 0.45, kind === 'tower' ? 1.8 : 0.85, kind === 'tower' ? 1 : 0.4, '#8b97a6', Math.max(0.6, M(0.12)));
    }
    // 6) 太陽能板、曬衣架或頂樓盆栽（未加蓋的空地）
    if (!hasAdd && kind !== 'tower') {
      const r = H(10);
      if (r < 0.3 && lw > 6) {
        for (let i = 0; i < Math.floor((lw - 2) / 1.1); i++)
          for (let j = 0; j < 2; j++) {
            const [x, y, w, h] = R(1 + i * 1.1, ld * 0.35 + j * 1.8, 1, 1.7, '#172554');
            g.strokeStyle = 'rgba(96,165,250,.35)';
            g.lineWidth = 0.5;
            g.strokeRect(x, y, w, h);
          }
      } else if (r < 0.65) {
        g.strokeStyle = 'rgba(203,213,225,.4)';
        g.lineWidth = Math.max(0.5, M(0.05));
        for (const uu of [lw * 0.3, lw * 0.3 + 1.2]) {
          const [x0, y0] = P(uu, ld * 0.3),
            [x1, y1] = P(uu, ld * 0.3 + 3);
          g.beginPath();
          g.moveTo(x0, y0);
          g.lineTo(x1, y1);
          g.stroke();
        }
      } else {
        for (let k = 0; k < 6; k++) {
          const [x, y] = P(0.6 + H(20 + k) * (lw - 1.2), 1 + H(30 + k) * (ld * 0.5));
          g.fillStyle = k % 2 ? '#166534' : '#15803d';
          g.beginPath();
          g.arc(x, y, Math.max(1, M(0.35)), 0, TAU);
          g.fill();
        }
      }
    }
    // 7) 臨街直立招牌（凸出 1.2 m）
    if (o.shops !== false && kind !== 'tower' && H(11) < 0.7) {
      const sgPal = ['#dc2626', '#f59e0b', '#2563eb', '#16a34a', '#f8fafc', '#9333ea'];
      const n = kind === 'house' ? 1 : 2;
      for (let k = 0; k < n; k++) {
        const u = kind === 'house' ? lw * 0.5 : lw * (0.3 + k * 0.4);
        const [x0, y0] = P(u - 0.15, 0),
          [x1, y1] = P(u + 0.15, -1.2);
        g.fillStyle = sgPal[Math.floor(H(12 + k) * sgPal.length)];
        g.fillRect(Math.min(x0, x1), Math.min(y0, y1), Math.max(1, Math.abs(x1 - x0)), Math.max(1, Math.abs(y1 - y0)));
      }
    }
  }

  // 8) 臨街遮雨棚（商業／角地建築，深 1 m）
  if (o.awningSide) {
    const awColors = ['#b45309', '#0f766e', '#9a3412', '#1d4ed8', '#a16207'];
    const ac = awColors[Math.floor(H(13) * awColors.length)];
    const [x, y, w, h] = R(0.3, -1, lw - 0.6, 1, ac);
    g.fillStyle = 'rgba(255,255,255,.28)';
    if (w > h) for (let xx = x + M(0.4); xx < x + w; xx += M(1.2)) g.fillRect(xx, y, M(0.5), h);
    else for (let yy = y + M(0.4); yy < y + h; yy += M(1.2)) g.fillRect(x, yy, w, M(0.5));
  }
  g.restore();
}
