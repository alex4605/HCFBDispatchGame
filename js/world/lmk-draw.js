// 地標俯視圖：一格大小的地標（百貨、量販、學校、超高層、海水浴場、農地工廠）與名稱標籤；佔多格的在 lmk-sights.js
'use strict';
// 放大後的地標俯視圖（一格）
function lmkDetail(L, px, py, c) {
  const m = L.m,
    i = L.i,
    j = L.j,
    hz = m.w >= m.h,
    first = hz ? i === 0 : j === 0;
  ctx.fillStyle = '#3a3833';
  ctx.fillRect(px, py, c + 0.6, c + 0.6);
  const own = m.base
    ? baseDraw
    : { polhq: polHqDraw, city: cityHallDraw, council: councilDraw }[/** @type {'city'} */ (m.k)] ||
      (sightArt(m) && sightDraw);
  if (own) {
    own(m, i, j, px, py, c);
    return;
  }
  if (m.k === 't85' || m.k === 't50') {
    // 超高層：塔樓量體（投影陰影）、屋頂停機坪
    const big = m.k === 't85';
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.fillRect(px + c * 0.3, py + c * 0.3, c * 0.66, c * 0.66);
    ctx.fillStyle = big ? '#8a8f98' : '#6f747c';
    ctx.fillRect(px + c * 0.18, py + c * 0.12, c * 0.6, c * 0.66);
    if (big) {
      ctx.fillStyle = '#a8adb5';
      ctx.fillRect(px + c * 0.3, py + c * 0.04, c * 0.36, c * 0.3);
      ctx.fillStyle = '#c8a050';
      ctx.fillRect(px + c * 0.44, py, c * 0.08, c * 0.12);
    }
    ctx.strokeStyle = '#e8c040';
    ctx.lineWidth = Math.max(1, c * 0.02);
    ctx.beginPath();
    ctx.arc(px + c * 0.48, py + c * 0.5, c * 0.12, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#e8c040';
    ctx.font = '700 ' + Math.max(8, c * 0.14) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H', px + c * 0.48, py + c * 0.5);
  } else if (m.k === 'farm') {
    // 農地工廠：鐵皮廠房、堆料、貨車
    ctx.fillStyle = '#4d5a55';
    ctx.fillRect(px + c * 0.06, py + c * 0.1, c * 0.7, c * 0.56);
    ctx.strokeStyle = 'rgba(255,255,255,.12)';
    ctx.lineWidth = 1;
    for (let q = 1; q < 7; q++) {
      ctx.beginPath();
      ctx.moveTo(px + c * 0.06 + q * c * 0.1, py + c * 0.1);
      ctx.lineTo(px + c * 0.06 + q * c * 0.1, py + c * 0.66);
      ctx.stroke();
    }
    ctx.fillStyle = '#6a5a3a';
    ctx.fillRect(px + c * 0.1, py + c * 0.72, c * 0.3, c * 0.18);
    ctx.fillStyle = '#d8d6cc';
    ctx.fillRect(px + c * 0.6, py + c * 0.74, c * 0.3, c * 0.12);
  } else if (m.k === 'beach') {
    // 海水浴場：沙灘、陽傘、救生台，臨海側有浪花
    ctx.fillStyle = '#c8b280';
    ctx.fillRect(px, py, c + 0.6, c + 0.6);
    const cols = ['#e05a3a', '#3a8ae0', '#e8c040'];
    for (let q = 0; q < 3; q++) {
      const ux = px + c * (0.25 + 0.25 * q),
        uy = py + c * (0.3 + 0.2 * ((q + j) % 2));
      ctx.fillStyle = cols[(q + j) % 3];
      ctx.beginPath();
      ctx.arc(ux, uy, c * 0.08, 0, TAU);
      ctx.fill();
    }
    if (j === 1 || m.w * m.h === 1) {
      ctx.fillStyle = '#d8d6cc';
      ctx.fillRect(px + c * 0.7, py + c * 0.62, c * 0.1, c * 0.14);
      ctx.fillStyle = '#c8332c';
      ctx.fillRect(px + c * 0.68, py + c * 0.58, c * 0.14, c * 0.05);
    }
    for (let d = 0; d < 4; d++) {
      const nx = m.x0 + i + DIR[d][0],
        ny = m.y0 + j + DIR[d][1];
      if (nx < 0 || ny < 0 || nx >= N || ny >= N || TR[K(nx, ny)] !== 1) continue;
      ctx.strokeStyle = 'rgba(240,245,250,.7)';
      ctx.lineWidth = Math.max(1, c * 0.04);
      ctx.beginPath();
      if (DIR[d][0]) {
        const ex = px + (DIR[d][0] > 0 ? c : 0);
        ctx.moveTo(ex, py);
        ctx.lineTo(ex, py + c);
      } else {
        const ey = py + (DIR[d][1] > 0 ? c : 0);
        ctx.moveTo(px, ey);
        ctx.lineTo(px + c, ey);
      }
      ctx.stroke();
    }
  } else if (m.k === 'dept') {
    // 百貨公司：大量體、屋頂設備、招牌
    ctx.fillStyle = '#5a4a56';
    ctx.fillRect(px + c * 0.04, py + c * 0.06, c * 0.92, c * 0.88);
    ctx.fillStyle = '#7a6a76';
    ctx.fillRect(px + c * 0.12, py + c * 0.14, c * 0.76, c * 0.6);
    ctx.fillStyle = '#4a4a4e';
    for (let q = 0; q < 3; q++) ctx.fillRect(px + c * (0.2 + q * 0.22), py + c * 0.24, c * 0.12, c * 0.12);
    ctx.fillStyle = '#d8b050';
    ctx.fillRect(px + c * 0.12, py + c * 0.8, c * 0.76, c * 0.06);
  } else if (m.k === 'mart') {
    // 量販店：大屋頂、屋頂停車場、賣場招牌
    ctx.fillStyle = '#4a5a54';
    ctx.fillRect(px + c * 0.04, py + c * 0.06, c * 0.92, c * 0.6);
    ctx.fillStyle = '#e05a3a';
    ctx.fillRect(px + c * 0.04, py + c * 0.06, c * 0.92, c * 0.06);
    ctx.fillStyle = '#2c2b27';
    ctx.fillRect(px + c * 0.04, py + c * 0.7, c * 0.92, c * 0.26);
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    for (let q = 0; q < 6; q++) ctx.fillRect(px + c * (0.08 + q * 0.15), py + c * 0.72, Math.max(1, c * 0.01), c * 0.1);
  } else if (m.k === 'edu') {
    // 學校：ㄇ字形校舍＋操場跑道
    if (first || m.w * m.h === 1) {
      ctx.fillStyle = '#6a5a4a';
      ctx.fillRect(px + c * 0.08, py + c * 0.08, c * 0.84, c * 0.2);
      ctx.fillRect(px + c * 0.08, py + c * 0.08, c * 0.2, c * 0.7);
      ctx.fillRect(px + c * 0.72, py + c * 0.08, c * 0.2, c * 0.7);
      ctx.fillStyle = '#4a5a3a';
      ctx.fillRect(px + c * 0.32, py + c * 0.34, c * 0.36, c * 0.56);
      if (m.w * m.h === 1) {
        ctx.strokeStyle = '#a85a42';
        ctx.lineWidth = Math.max(1, c * 0.03);
        ctx.strokeRect(px + c * 0.36, py + c * 0.42, c * 0.28, c * 0.42);
      }
    } else {
      ctx.fillStyle = '#3d5a32';
      ctx.fillRect(px + c * 0.04, py + c * 0.04, c * 0.92, c * 0.92);
      ctx.strokeStyle = '#a85a42';
      ctx.lineWidth = Math.max(2, c * 0.06);
      ctx.beginPath();
      ctx.ellipse(px + c * 0.5, py + c * 0.5, c * 0.36, c * 0.28, 0, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.fillRect(px + c * 0.49, py + c * 0.3, Math.max(1, c * 0.02), c * 0.4);
    }
  }
}
// 放大後的地標名稱（另一個繪製階段，避免被相鄰格蓋住）
function lmkLabels(c, x0, x1, y0, y1) {
  ctx.font = '600 11px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const m of LMK) {
    if (m.hid || m.x0 > x1 + 1 || m.x0 + m.w < x0 - 1 || m.y0 > y1 + 1 || m.y0 + m.h < y0 - 1) continue;
    const lb = m.n + (m.sub ? '（' + m.sub + '）' : ''),
      tw = ctx.measureText(lb).width + 10,
      lx = (m.x0 + m.w / 2) * c,
      ly = m.y0 * c + 6;
    ctx.fillStyle = 'rgba(10,10,9,.78)';
    rr(lx - tw / 2, ly - 8, tw, 16, 3);
    ctx.fill();
    ctx.fillStyle = '#eceae3';
    ctx.fillText(lb, lx, ly + 0.5);
  }
}
