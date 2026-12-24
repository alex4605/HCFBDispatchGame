// 大地圖放大後的地景細節：公園、工業區、灌溉水圳與堤防、農作、高壓電塔
'use strict';
// 石化工業區：儲槽（圓頂、浮頂）、管架、廠房、燃燒塔
function industryDetail(k, px, py, c) {
  const a = hsh(k, 1);
  if (a < 0.45) {
    const n = a < 0.2 ? 1 : 4,
      r = n === 1 ? c * 0.38 : c * 0.18;
    for (let i = 0; i < n; i++) {
      const cx = px + (n === 1 ? c / 2 : c * (0.27 + (i % 2) * 0.46)),
        cy = py + (n === 1 ? c / 2 : c * (0.27 + (i >> 1) * 0.46));
      ctx.fillStyle = '#5f646b';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(230,230,225,.35)';
      ctx.lineWidth = Math.max(1, c * 0.02);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.beginPath();
      ctx.arc(cx - r * 0.25, cy - r * 0.25, r * 0.35, 0, TAU);
      ctx.fill();
    }
  } else if (a < 0.7) {
    ctx.fillStyle = '#454a52';
    ctx.fillRect(px + c * 0.08, py + c * 0.12, c * 0.84, c * 0.7);
    ctx.strokeStyle = 'rgba(255,255,255,.1)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(px + c * 0.08 + i * c * 0.14, py + c * 0.12);
      ctx.lineTo(px + c * 0.08 + i * c * 0.14, py + c * 0.82);
      ctx.stroke();
    }
  } else if (a < 0.92) {
    ctx.strokeStyle = '#8a8470';
    ctx.lineWidth = Math.max(1.5, c * 0.05);
    for (const o of [0.35, 0.5, 0.65]) {
      ctx.beginPath();
      ctx.moveTo(px, py + c * o);
      ctx.lineTo(px + c, py + c * o);
      ctx.stroke();
    }
    ctx.fillStyle = '#5a564a';
    for (let i = 0; i < 3; i++) ctx.fillRect(px + c * (0.15 + i * 0.33), py + c * 0.28, c * 0.05, c * 0.44);
  } else {
    ctx.fillStyle = '#6a6e74';
    ctx.fillRect(px + c * 0.45, py + c * 0.2, c * 0.1, c * 0.6);
    // 燃燒塔的火焰會跳動，由 mapFlareDraw 每幀另外畫
  }
}
// 灌溉水圳：沿相鄰水圳格連線，遇道路畫成涵洞（短暗格）
function drawCanal(x, y, px, py, c, r) {
  const w = Math.max(1, c * 0.09),
    cx = px + c / 2,
    cy = py + c / 2;
  ctx.strokeStyle = r ? 'rgba(20,40,52,.9)' : 'rgba(70,130,160,.75)';
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  let any = false;
  for (let i = 0; i < 4; i++) {
    const a = x + DIR[i][0],
      b = y + DIR[i][1];
    if (a < 0 || b < 0 || a >= N || b >= N) continue;
    const kk = K(a, b);
    if (CANAL[kk] || TR[kk] === 1) {
      any = true;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + (DIR[i][0] * c) / 2, cy + (DIR[i][1] * c) / 2);
      ctx.stroke();
    }
  }
  if (!any) {
    ctx.beginPath();
    ctx.moveTo(px + c * 0.2, cy);
    ctx.lineTo(px + c * 0.8, cy);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}
// 堤防：鄰接港屏溪的田邊畫一道堤
function levee(x, y, px, py, c) {
  for (let i = 0; i < 4; i++) {
    const a = x + DIR[i][0],
      b = y + DIR[i][1];
    if (a < 0 || b < 0 || a >= N || b >= N || TR[K(a, b)] !== 1 || inCity(a, b)) continue;
    ctx.fillStyle = '#4a4638';
    const w = c * 0.16;
    if (DIR[i][0]) ctx.fillRect(DIR[i][0] > 0 ? px + c - w : px, py, w, c + 0.6);
    else ctx.fillRect(px, DIR[i][1] > 0 ? py + c - w : py, c + 0.6, w);
    ctx.fillStyle = 'rgba(200,190,150,.25)';
    if (DIR[i][0]) ctx.fillRect(DIR[i][0] > 0 ? px + c - w * 0.55 : px + w * 0.35, py, Math.max(1, w * 0.2), c + 0.6);
    else ctx.fillRect(px, DIR[i][1] > 0 ? py + c - w * 0.55 : py + w * 0.35, c + 0.6, Math.max(1, w * 0.2));
  }
}
// 作物細節（放大時）：香蕉園、檳榔園、溫室、果園、旱作
function cropDetail(k, cp, px, py, c) {
  if (cp === 2) {
    // 香蕉：大葉叢，成行
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        const ox = px + c * (0.2 + i * 0.3) + (j % 2) * c * 0.06,
          oy = py + c * (0.2 + j * 0.3);
        ctx.fillStyle = 'rgba(90,150,60,.55)';
        ctx.beginPath();
        for (let a = 0; a < 5; a++) {
          const an = a * 1.257 + hsh(k, i * 3 + j);
          ctx.ellipse(ox + Math.cos(an) * c * 0.05, oy + Math.sin(an) * c * 0.05, c * 0.075, c * 0.03, an, 0, TAU);
        }
        ctx.fill();
      }
  } else if (cp === 3) {
    // 檳榔：細高樹幹的小樹冠，稀疏成排
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        if (hsh(k, i * 4 + j) < 0.25) continue;
        const ox = px + c * (0.14 + i * 0.24),
          oy = py + c * (0.14 + j * 0.24);
        ctx.fillStyle = 'rgba(0,0,0,.25)';
        ctx.fillRect(ox + c * 0.02, oy + c * 0.03, c * 0.05, c * 0.02);
        ctx.fillStyle = 'rgba(110,160,80,.7)';
        ctx.beginPath();
        ctx.arc(ox, oy, c * 0.045, 0, TAU);
        ctx.fill();
      }
  } else if (cp === 4) {
    // 溫室：三棟拱棚，長短不一，偶爾空著一棟
    for (let i = 0; i < 3; i++) {
      const v = hsh(k, i + 60);
      if (v < 0.18) continue;
      const x = px + c * (0.07 + i * 0.3),
        y = py + c * (0.06 + 0.12 * hsh(k, i + 64)),
        w = c * 0.25,
        h = c * (0.68 + 0.14 * v);
      ctx.fillStyle = v > 0.6 ? 'rgba(150,162,150,.42)' : 'rgba(128,146,136,.36)';
      rr(x, y, w, h, c * 0.04);
      ctx.fill();
      ctx.fillStyle = 'rgba(235,240,230,.16)';
      ctx.fillRect(x + w * 0.3, y, w * 0.2, h);
      ctx.strokeStyle = 'rgba(40,46,40,.3)';
      ctx.lineWidth = Math.max(1, c * 0.012);
      ctx.beginPath();
      for (let j = 1; j < 5; j++) {
        ctx.moveTo(x, y + (h * j) / 5);
        ctx.lineTo(x + w, y + (h * j) / 5);
      }
      ctx.stroke();
    }
  } else if (cp === 5) {
    // 果園：圓樹冠格狀種植
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        ctx.fillStyle = hsh(k, i + j * 3) > 0.5 ? 'rgba(80,130,60,.7)' : 'rgba(70,115,55,.7)';
        ctx.beginPath();
        ctx.arc(px + c * (0.2 + i * 0.3), py + c * (0.2 + j * 0.3), c * 0.1, 0, TAU);
        ctx.fill();
      }
  } else if (cp === 6) {
    // 旱作：土色畦溝
    ctx.strokeStyle = 'rgba(120,100,70,.4)';
    ctx.lineWidth = Math.max(1, c * 0.04);
    for (let i = 1; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(px + (c * i) / 7, py + c * 0.08);
      ctx.lineTo(px + (c * i) / 7, py + c * 0.92);
      ctx.stroke();
    }
  }
}
// 高壓電塔與電線
function drawPylons(c, x0, x1, y0, y1) {
  ctx.strokeStyle = 'rgba(190,190,180,.35)';
  ctx.lineWidth = 1;
  for (const o of [-0.12, 0.12]) {
    ctx.beginPath();
    PYLON.forEach((p, i) => {
      const x = p[0] * c,
        y = (p[1] + o) * c;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();
  }
  for (const p of PYLON) {
    if (p[0] < x0 - 1 || p[0] > x1 + 2 || p[1] < y0 - 1 || p[1] > y1 + 2) continue;
    const x = p[0] * c,
      y = p[1] * c,
      s = Math.max(3, c * 0.18);
    ctx.strokeStyle = 'rgba(210,210,200,.7)';
    ctx.lineWidth = Math.max(1, c * 0.03);
    ctx.beginPath();
    ctx.moveTo(x - s, y - s);
    ctx.lineTo(x + s, y + s);
    ctx.moveTo(x + s, y - s);
    ctx.lineTo(x - s, y + s);
    ctx.stroke();
    ctx.strokeRect(x - s, y - s, s * 2, s * 2);
  }
}
// 稻田：田埂分格，部分有作物行
function paddyDetail(k, px, py, c) {
  const v = hsh(k, 7);
  ctx.strokeStyle = 'rgba(150,150,90,.16)';
  ctx.lineWidth = Math.max(1, c * 0.03);
  ctx.strokeRect(px + c * 0.04, py + c * 0.04, c * 0.92, c * 0.92);
  if (v < 0.5) {
    ctx.beginPath();
    ctx.moveTo(px + c * 0.5, py + c * 0.04);
    ctx.lineTo(px + c * 0.5, py + c * 0.96);
    ctx.stroke();
  }
  if (v > 0.35) {
    ctx.strokeStyle = v > 0.7 ? 'rgba(120,160,70,.22)' : 'rgba(170,160,80,.18)';
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(px + c * 0.1, py + (c * i) / 6);
      ctx.lineTo(px + c * 0.9, py + (c * i) / 6);
      ctx.stroke();
    }
  }
  if (hsh(k, 8) > 0.93) {
    ctx.fillStyle = '#3a3226';
    ctx.fillRect(px + c * 0.62, py + c * 0.6, c * 0.22, c * 0.2);
    ctx.fillStyle = '#57493a';
    ctx.fillRect(px + c * 0.62, py + c * 0.6, c * 0.22, c * 0.05);
  }
}
// 魚塭：堤岸、水面、打氣水車；部分為漁電共生（水面上的光電板）
function pondDetail(k, px, py, c) {
  ctx.fillStyle = '#2b2c22';
  ctx.fillRect(px, py, c + 0.6, c + 0.6);
  ctx.fillStyle = '#163a46';
  ctx.fillRect(px + c * 0.1, py + c * 0.1, c * 0.8, c * 0.8);
  if (CROP[k] === 7) {
    ctx.fillStyle = '#24344a';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + c * 0.14, py + c * (0.14 + i * 0.19), c * 0.72, c * 0.13);
    ctx.fillStyle = 'rgba(160,190,230,.18)';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + c * 0.14, py + c * (0.14 + i * 0.19), c * 0.72, c * 0.025);
    return;
  }
  if (hsh(k, 3) > 0.45) {
    const ax = px + c * (0.3 + 0.4 * hsh(k, 4)),
      ay = py + c * (0.3 + 0.4 * hsh(k, 5));
    ctx.strokeStyle = 'rgba(220,235,240,.55)';
    ctx.lineWidth = Math.max(1, c * 0.03);
    ctx.beginPath();
    ctx.arc(ax, ay, c * 0.09, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(220,235,240,.25)';
    ctx.beginPath();
    ctx.arc(ax, ay, c * 0.16, 0, TAU);
    ctx.fill();
  }
}
// 漁港：碼頭、港池與漁船
function fishDockDetail(k, px, py, c) {
  ctx.fillStyle = '#1a3446';
  ctx.fillRect(px + c * 0.1, py + c * 0.1, c * 0.8, c * 0.8);
  ctx.fillStyle = '#6a6a62';
  ctx.fillRect(px, py, c + 0.6, c * 0.12);
  ctx.fillRect(px, py, c * 0.12, c + 0.6);
  const bc = ['#c8c4b8', '#4a7ab0', '#c86a3a'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = bc[i];
    ctx.save();
    ctx.translate(px + c * (0.32 + i * 0.2), py + c * (0.4 + 0.15 * (i % 2)));
    ctx.beginPath();
    ctx.moveTo(0, -c * 0.14);
    ctx.lineTo(c * 0.05, c * 0.1);
    ctx.lineTo(-c * 0.05, c * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}
// 貨櫃場
function containerDetail(k, px, py, c) {
  const cols = ['#6b3b2a', '#2f4f6b', '#5a5a3a', '#3d5a48'];
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 2; i++) {
      if (hsh(k, i * 4 + j) < 0.3) continue;
      ctx.fillStyle = cols[(hsh(k, i * 4 + j + 50) * 4) | 0];
      ctx.fillRect(px + c * (0.1 + i * 0.42), py + c * (0.1 + j * 0.21), c * 0.36, c * 0.16);
    }
}
