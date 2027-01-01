// 港區事故的畫面：水面、碼頭岸緣、貨輪甲板與貨艙、貨櫃、橋式機、渡輪、落海的車
// 船跨好幾格，所以每一格都用整艘船的座標畫、再裁到自己那一格；只負責畫面，不改模擬狀態
'use strict';

const QUAY_BOX = ['#a5473f', '#2f6f8f', '#3f7f5a', '#c08a2e', '#6a5a8a', '#8a8f96'];
/** 這些用途的格子合起來的範圍 @param {any} G @param {any} B @param {RegExp} re */
function quayUnion(G, B, re) {
  let a = Infinity,
    b = Infinity,
    c = -Infinity,
    d = -Infinity;
  for (const n of B.L.N) {
    if (!re.test(n.kind || '')) continue;
    const r = G.r(n.c);
    a = Math.min(a, r[0]);
    b = Math.min(b, r[1]);
    c = Math.max(c, r[0] + r[2]);
    d = Math.max(d, r[1] + r[3]);
  }
  return [a, b, c - a, d - b];
}
/** 水面：底色與一段一段的浪 @param {any} g @param {number[]} r @param {string} col */
function quaySea(g, r, col) {
  g.fillStyle = col;
  g.fillRect(r[0], r[1], r[2] + 1, r[3] + 1);
  g.strokeStyle = 'rgba(150,200,235,.2)';
  g.lineWidth = 1.2;
  const st = 17;
  for (let j = Math.floor(r[1] / st); j * st < r[1] + r[3]; j++) {
    const o = ((j * 53) % 71) + Math.sin(S.t * 0.6 + j) * 4;
    for (let x = Math.floor((r[0] - o) / 70) * 70 + o; x < r[0] + r[2]; x += 70) {
      g.beginPath();
      for (let u = 0; u <= 26; u += 5) g.lineTo(x + u, j * st + Math.sin((u + S.t * 7) / 6 + j) * 1.6);
      g.stroke();
    }
  }
}
/** 一只貨櫃：車頂的浪板紋與四角 @param {any} g @param {number} x @param {number} y @param {number} w @param {number} h @param {string} col */
function quayBox(g, x, y, w, h, col) {
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(x + 2, y + 2, w, h);
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(0,0,0,.22)';
  g.lineWidth = 1;
  g.beginPath();
  for (let i = x + 4; i < x + w - 2; i += 4) (g.moveTo(i, y + 1), g.lineTo(i, y + h - 1));
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.28)';
  g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}
/** 菱形危險品標誌 @param {any} g @param {number} x @param {number} y @param {number} s */
function quayPlacard(g, x, y, s) {
  g.save();
  g.translate(x, y);
  g.rotate(Math.PI / 4);
  g.fillStyle = '#f4f1e6';
  g.fillRect(-s / 2, -s / 2, s, s);
  g.fillStyle = '#e07b28';
  g.fillRect(-s / 2 + 1.5, -s / 2 + 1.5, s - 3, s - 3);
  g.restore();
}
/** 混凝土碼頭面 @param {any} g @param {number[]} r @param {number} seed */
function quayFloor(g, r, seed) {
  g.fillStyle = '#45484a';
  g.fillRect(r[0], r[1], r[2] + 0.5, r[3] + 0.5);
  g.strokeStyle = 'rgba(0,0,0,.2)';
  g.lineWidth = 1;
  g.beginPath();
  for (let x = Math.ceil(r[0] / 34) * 34; x < r[0] + r[2]; x += 34) (g.moveTo(x, r[1]), g.lineTo(x, r[1] + r[3]));
  g.stroke();
  for (let i = 0; i < 2; i++) {
    g.fillStyle = 'rgba(0,0,0,.12)';
    g.beginPath();
    g.ellipse(r[0] + r[2] * hsh(seed, 71 + i), r[1] + r[3] * hsh(seed, 73 + i), 9, 4, 0, 0, TAU);
    g.fill();
  }
}
/** 岸緣：黃黑警示線、繫船柱與橡膠護舷 @param {any} g @param {number[]} r @param {number} y 岸緣的 y */
function quayEdge(g, r, y) {
  for (let x = Math.floor(r[0] / 16) * 16; x < r[0] + r[2]; x += 16) {
    g.fillStyle = (x / 16) % 2 ? '#22262a' : '#e0b62c';
    g.fillRect(x, y - 5, 16, 4);
  }
  g.fillStyle = '#15181b';
  g.fillRect(r[0], y - 1, r[2], 3);
  for (let x = Math.floor(r[0] / 72) * 72 + 30; x < r[0] + r[2]; x += 72) {
    g.fillStyle = '#c9b27a';
    g.beginPath();
    g.arc(x, y - 12, 4, 0, TAU);
    g.fill();
    g.fillStyle = '#191c1f';
    g.fillRect(x + 20, y - 1, 9, 6);
  }
}
/** 漂在水面的車，快沉時車頭朝下 @param {any} g @param {number} x @param {number} y @param {number} L @param {number} k 沉了多少 0～1 */
function quayCar(g, x, y, L, k) {
  const W = L * 0.44;
  g.save();
  g.translate(x, y + Math.sin(S.t * 1.7) * 1.5);
  g.rotate(0.35 + Math.sin(S.t * 0.7) * 0.05);
  g.fillStyle = 'rgba(190,220,240,.25)';
  g.beginPath();
  g.ellipse(0, 0, L * 0.66, W * 0.9, 0, 0, TAU);
  g.fill();
  g.globalAlpha = 1 - k * 0.45;
  tacCivStill(g, 0, 0, 0, L, W, { col: '#c8ccd2', flat: true });
  g.globalAlpha = 1;
  // 車頭先沉：水蓋過引擎蓋
  g.fillStyle = 'rgba(16,58,88,' + (0.45 + 0.4 * k).toFixed(2) + ')';
  const q = L * (0.16 + 0.5 * k);
  g.fillRect(L / 2 - q, -W * 0.55, q + 1, W * 1.1);
  g.restore();
}

/** @param {any} g @param {any} G @param {any} B @param {any} n @param {any} x @param {number[]} r @param {string | undefined} k */
function tacPortDraw(g, G, B, n, x, r, k) {
  if (!B.pact || !B.T || B.T.yard !== 'quay') return false;
  const v = B.L.var;
  g.save();
  g.beginPath();
  g.rect(r[0], r[1], r[2] + 0.5, r[3] + 0.5);
  g.clip();
  if (!k) quayHall(g, G, B, n, r, v);
  else if (k === 'hbw' || k === 'hbo') quaySea(g, r, k === 'hbw' ? '#184f70' : '#103a57');
  else if (k === 'qedge' || k === 'qramp') {
    quayFloor(g, r, n.c);
    if (k === 'qedge') quayEdge(g, r, r[1] + r[3]);
    else {
      const gr = g.createLinearGradient(0, r[1], 0, r[1] + r[3]);
      gr.addColorStop(0, '#5a5e60');
      gr.addColorStop(1, '#1d4a66');
      g.fillStyle = gr;
      g.fillRect(r[0] + 6, r[1], r[2] - 12, r[3]);
      g.strokeStyle = 'rgba(255,255,255,.16)';
      g.beginPath();
      for (let y = r[1] + 6; y < r[1] + r[3]; y += 6) (g.moveTo(r[0] + 8, y), g.lineTo(r[0] + r[2] - 8, y));
      g.stroke();
    }
  } else if (k === 'cstack' || k === 'cfall' || k === 'dgbox') {
    quayFloor(g, r, n.c);
    quayStack(g, B, n, r, k);
  } else if (k === 'gleg') {
    quayFloor(g, r, n.c);
    quayLeg(g, B, r);
  } else if (/^(sdeck|hatch|hatch2|hold)$/.test(k)) quayHold(g, G, B, n, x, r, k);
  else if (k === 'ship') quayShip(g, G, B);
  else if (k === 'fdeck' || k === 'fcab') quayFerry(g, G, B);
  else if (k === 'fwait') {
    quayFloor(g, r, n.c);
    // 候船室：淺色地磚、三人一組的座椅、購票機與盆栽
    const [x0, y0, w, h] = [r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8];
    g.fillStyle = '#6d7880';
    g.fillRect(x0, y0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.08)';
    g.lineWidth = 1;
    g.beginPath();
    for (let q = 9; q < w; q += 9) (g.moveTo(x0 + q, y0), g.lineTo(x0 + q, y0 + h));
    for (let q = 9; q < h; q += 9) (g.moveTo(x0, y0 + q), g.lineTo(x0 + w, y0 + q));
    g.stroke();
    g.strokeStyle = '#b7bec2';
    g.lineWidth = 2;
    g.strokeRect(x0, y0, w, h);
    for (let i = 0; i < 2; i++)
      for (let q = x0 + 20, j = 0; q < x0 + w - 24; j++, q += j % 3 ? 10 : 18) {
        const y = y0 + h * (0.3 + i * 0.36);
        g.fillStyle = 'rgba(0,0,0,.25)';
        g.fillRect(q + 1, y + 1, 9, 9);
        g.fillStyle = '#3f6f96';
        scRR(g, q, y, 9, 8, 2);
        g.fill();
        g.fillStyle = '#2d5272';
        g.fillRect(q, i ? y + 6 : y, 9, 2);
      }
    for (const q of [x0 + 9, x0 + w - 9]) {
      g.fillStyle = '#4c3a2a';
      g.beginPath();
      g.arc(q, y0 + h - 9, 5, 0, TAU);
      g.fill();
      g.fillStyle = '#3f7a45';
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const c = (i / 6) * TAU;
        g.moveTo(q, y0 + h - 9);
        g.ellipse(q + Math.cos(c) * 3, y0 + h - 9 + Math.sin(c) * 3, 3.6, 1.7, c, 0, TAU);
      }
      g.fill();
    }
    g.fillStyle = '#d5d9da';
    g.fillRect(x0 + w - 26, y0 + 2, 12, 6);
    g.fillStyle = '#2f9e78';
    g.fillRect(x0 + w - 24, y0 + 3, 8, 3);
  } else {
    g.restore();
    return false;
  }
  g.restore();
  return true;
}
/** 碼頭道路、走道與浮動碼頭 @param {any} g @param {any} G @param {any} B @param {any} n @param {number[]} r @param {string} v */
function quayHall(g, G, B, n, r, v) {
  quayFloor(g, r, n.c);
  if (n.qn === '舷邊走道') {
    // 岸緣在走道中間，走道下半是船舷
    const y = r[1] + r[3] * 0.45;
    g.fillStyle = '#6e3a33';
    g.fillRect(r[0], y, r[2], r[1] + r[3] - y + 1);
    quayEdge(g, r, y);
    const u = quayUnion(G, B, /^hatch$/),
      w = 26,
      x = u[0] + u[2] * 1.3;
    g.fillStyle = '#b9c0c6';
    g.fillRect(x, r[1] + 2, w, r[3] - 4);
    g.strokeStyle = 'rgba(40,46,52,.7)';
    g.beginPath();
    for (let q = r[1] + 5; q < r[1] + r[3] - 3; q += 4) (g.moveTo(x + 2, q), g.lineTo(x + w - 2, q));
    g.stroke();
  } else if (n.qn === '浮動碼頭') {
    g.fillStyle = '#59605f';
    g.fillRect(r[0], r[1], r[2] + 1, r[3]);
    quayEdge(g, r, r[1] + r[3]);
  } else if (n.qn === '碼頭邊') quaySea(g, r, '#184f70');
  else if (n.qn === '碼頭岸緣') quayEdge(g, r, r[1] + r[3]);
  else {
    g.fillStyle = 'rgba(232,206,96,.55)';
    for (let x = Math.floor(r[0] / 26) * 26; x < r[0] + r[2]; x += 26) g.fillRect(x, r[1] + r[3] / 2 - 1, 14, 2);
    if (v === 'berth' && n.qn === '拖車車道') {
      // 橋式機的軌道
      g.fillStyle = '#8d9398';
      g.fillRect(r[0], r[1] + r[3] - 5, r[2], 2);
    }
  }
}
/** 貨櫃：整齊堆著、掉下來歪七扭八、或是正在漏的那一只 @param {any} g @param {any} B @param {any} n @param {number[]} r @param {string} k */
function quayStack(g, B, n, r, k) {
  const w = Math.min(r[2] * 0.84, 92),
    h = Math.min(r[3] * 0.24, w * 0.34),
    cx = r[0] + r[2] / 2;
  if (k === 'cstack') {
    const m = Math.max(2, Math.floor((r[3] - 8) / (h + 3)));
    for (let i = 0; i < m; i++)
      quayBox(g, cx - w / 2, r[1] + 5 + i * ((r[3] - 8) / m), w, h, QUAY_BOX[Math.floor(hsh(n.c * 5 + i, 81) * 6)]);
    return;
  }
  if (k === 'cfall') {
    for (let i = 0; i < 3; i++) {
      g.save();
      g.translate(cx + (hsh(n.c, 82 + i) - 0.5) * r[2] * 0.3, r[1] + r[3] * (0.25 + i * 0.25));
      g.rotate((hsh(n.c, 86 + i) - 0.5) * 1.1);
      quayBox(g, -w * 0.42, -h / 2, w * 0.84, h, QUAY_BOX[Math.floor(hsh(n.c * 3 + i, 90) * 6)]);
      g.restore();
    }
    // 散落的貨物
    for (let i = 0; i < 12; i++) {
      g.fillStyle = i % 2 ? '#b89b6a' : '#8d7650';
      g.fillRect(r[0] + r[2] * hsh(n.c + i, 91), r[1] + r[3] * hsh(n.c + i, 92), 5, 4);
    }
    return;
  }
  const y = r[1] + r[3] * 0.34;
  quayBox(g, cx - w / 2, y, w, h * 1.25, '#3f7f5a');
  quayPlacard(g, cx - w * 0.34, y + h * 0.62, Math.max(9, h * 0.55));
  if (B.leak && B.leak.on) {
    g.fillStyle = 'rgba(196,214,92,.4)';
    g.beginPath();
    g.ellipse(cx + w * 0.22, y + h * 1.7, w * 0.3, h * 0.5, 0, 0, TAU);
    g.fill();
    for (let i = 0; i < 6; i++) {
      const p = (S.t * 0.3 + i / 6) % 1;
      g.fillStyle = 'rgba(222,232,190,' + (0.4 * (1 - p)).toFixed(3) + ')';
      g.beginPath();
      g.arc(cx + w * (0.22 + (hsh(i, 93) - 0.5) * 0.3), y + h * (1.5 - p * 2.2), 4 + p * 11, 0, TAU);
      g.fill();
    }
  }
}
/** 橋式機的門腳：斜撐、輪台與夾軌器 @param {any} g @param {any} B @param {number[]} r */
function quayLeg(g, B, r) {
  const [x, y, w, h] = r,
    ok = B.pact.lockc && B.pact.lockc.st === 2;
  g.fillStyle = 'rgba(0,0,0,.35)';
  g.fillRect(x + w * 0.2 + 4, y + 4, w * 0.6, h);
  g.fillStyle = '#c4472f';
  g.fillRect(x + w * 0.2, y, w * 0.16, h);
  g.fillRect(x + w * 0.64, y, w * 0.16, h);
  g.strokeStyle = '#c4472f';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(x + w * 0.28, y);
  g.lineTo(x + w * 0.72, y + h * 0.5);
  g.lineTo(x + w * 0.28, y + h);
  g.stroke();
  g.fillStyle = ok ? '#4fbf7a' : '#2b2f33';
  for (const q of [0.04, 0.86]) g.fillRect(x + w * 0.14, y + h * q, w * 0.72, h * 0.1);
}
/** 貨輪甲板、艙口與剖開的貨艙 @param {any} g @param {any} G @param {any} B @param {any} n @param {any} x @param {number[]} r @param {string} k */
function quayHold(g, G, B, n, x, r, k) {
  const [a, b, w, h] = r;
  if (k !== 'hold') {
    g.fillStyle = '#7a4038';
    g.fillRect(a, b, w + 1, h + 1);
    g.strokeStyle = 'rgba(0,0,0,.18)';
    g.lineWidth = 1;
    g.beginPath();
    for (let y = Math.ceil(b / 12) * 12; y < b + h; y += 12) (g.moveTo(a, y), g.lineTo(a + w, y));
    g.stroke();
    if (k === 'sdeck') {
      g.fillStyle = '#c9ccc8';
      for (let i = 0; i < 2; i++) (g.beginPath(), g.arc(a + w * (0.25 + 0.5 * i), b + h * 0.24, 5, 0, TAU), g.fill());
      return;
    }
    const open = k === 'hatch' || (B.pact.cover && B.pact.cover.st === 2);
    g.fillStyle = '#d8b23a';
    g.fillRect(a + w * 0.08, b + h * 0.1, w * 0.84, h * 0.8);
    g.fillStyle = open ? '#0b0d0f' : '#8b9298';
    g.fillRect(a + w * 0.15, b + h * 0.18, w * 0.7, h * 0.64);
    if (!open) {
      g.strokeStyle = 'rgba(40,46,52,.6)';
      g.beginPath();
      for (let i = 1; i < 5; i++) (g.moveTo(a + w * (0.15 + i * 0.14), b + h * 0.18), g.lineTo(a + w * (0.15 + i * 0.14), b + h * 0.82)); // prettier-ignore
      g.stroke();
    } else if (k === 'hatch') {
      // 直梯
      g.strokeStyle = '#c9ccc8';
      g.lineWidth = 2;
      g.beginPath();
      for (const q of [0.42, 0.58]) (g.moveTo(a + w * q, b + h * 0.2), g.lineTo(a + w * q, b + h * 0.8));
      for (let i = 0; i < 6; i++) (g.moveTo(a + w * 0.42, b + h * (0.25 + i * 0.1)), g.lineTo(a + w * 0.58, b + h * (0.25 + i * 0.1))); // prettier-ignore
      g.stroke();
    }
    return;
  }
  const u = quayUnion(G, B, /^hold$/);
  g.fillStyle = '#191b1d';
  g.fillRect(a, b, w + 1, h + 1);
  // 艙壁的肋骨
  g.fillStyle = '#4a2f2a';
  g.fillRect(u[0], u[1], u[2], 7);
  for (let q = u[0]; q < u[0] + u[2]; q += 30) g.fillRect(q, u[1], 4, u[3]);
  g.fillRect(u[0], u[1] + u[3] - 7, u[2], 7);
  // 散裝的貨：一堆一堆
  for (let i = 0; i < 9; i++) {
    const cx = u[0] + (u[2] * (i + 0.5)) / 9,
      cy = u[1] + u[3] * (0.66 + 0.1 * hsh(i, 95));
    g.fillStyle = i % 2 ? '#8a7247' : '#7a6440';
    g.beginPath();
    g.ellipse(cx, cy, u[2] * 0.085, u[3] * 0.24, 0, 0, TAU);
    g.fill();
  }
  const d = Math.max(0, 21 - (x.o2 || 21)) / 12;
  g.fillStyle = 'rgba(120,60,150,' + Math.min(0.32, d * 0.4).toFixed(3) + ')';
  g.fillRect(a, b, w + 1, h + 1);
}
/** 靠在碼頭外、還在晃的貨輪；拖船頂住後就不動 @param {any} g @param {any} G @param {any} B */
function quayShip(g, G, B) {
  const u = quayUnion(G, B, /^ship$/),
    st = B.pact.tug ? B.pact.tug.st : 2,
    sw = st === 2 ? 0 : Math.sin(S.t * 0.8) * 4;
  quaySea(g, u, '#123f5c');
  const L = u[2] * 0.96,
    W = u[3] * 1.5;
  g.save();
  g.translate(u[0] + u[2] / 2, u[1] + 6 + W / 2 + sw);
  tacShipPath(g, L, W, W * 0.6, W * 0.2, 0);
  g.fillStyle = '#7a2f28';
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = '#4d5450';
  g.fillRect(-L / 2 + 6, -W / 2 + 7, L - 12, W);
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 4; j++)
      quayBox(g, -L * 0.26 + i * L * 0.072, -W * 0.42 + j * W * 0.13, L * 0.066, W * 0.115, QUAY_BOX[Math.floor(hsh(i * 7 + j, 96) * 6)]); // prettier-ignore
  g.fillStyle = '#e4e2d8';
  g.fillRect(-L * 0.44, -W * 0.42, L * 0.13, W);
  g.fillStyle = '#27445a';
  g.fillRect(-L * 0.33, -W * 0.4, L * 0.012, W);
  g.restore();
  g.restore();
}
/** 渡輪的甲板與客艙：防滑鋼板、停車線、船頭跳板、木地板、走道、救生衣箱與艙門 @param {any} g @param {number[]} u 整艘船 @param {number[]} c 客艙 @param {number} y @param {number} h */
function quayFerryDeck(g, u, c, y, h) {
  // 防滑鋼板與接縫
  g.strokeStyle = 'rgba(30,38,44,.2)';
  g.lineWidth = 1;
  g.beginPath();
  for (const [a, b] of [
    [u[0] + 9, c[0]],
    [c[0] + c[2], u[0] + u[2] - 9],
  ]) {
    for (let x = a + 22; x < b; x += 22) (g.moveTo(x, y + 7), g.lineTo(x, y + h - 7));
    for (let v = 24; v < h - 8; v += 24) (g.moveTo(a, y + v), g.lineTo(b, y + v));
  }
  g.stroke();
  // 兩頭上下車的跳板與警示線
  for (const k of [0, 1]) {
    const x = k ? u[0] + u[2] - 15 : u[0] + 5;
    for (let v = h * 0.3, i = 0; v < h * 0.7; v += 7, i++) {
      g.fillStyle = i % 2 ? '#22262a' : '#e0b62c';
      g.fillRect(x + (k ? 0 : 7), y + v, 3, Math.min(7, h * 0.7 - v));
    }
    g.fillStyle = 'rgba(40,48,54,.45)';
    g.fillRect(x + (k ? 3 : 0), y + h * 0.3, 7, h * 0.4);
  }
  // 客艙地板
  g.fillStyle = '#b9a988';
  g.fillRect(c[0], y + 5, c[2], h - 10);
  g.strokeStyle = 'rgba(80,60,34,.2)';
  g.beginPath();
  for (let v = 10; v < h - 6; v += 5) (g.moveTo(c[0], y + v), g.lineTo(c[0] + c[2], y + v));
  g.stroke();
  g.fillStyle = '#6f7f86';
  g.fillRect(c[0], y + h * 0.45, c[2], h * 0.1);
  g.fillStyle = 'rgba(233,200,90,.7)';
  for (const v of [0.45, 0.55]) g.fillRect(c[0], y + h * v - 0.7, c[2], 1.4);
  // 艙壁、兩頭的門、靠壁的救生衣箱
  g.fillStyle = '#eef0ec';
  for (const v of [y + 5, y + h - 9]) g.fillRect(c[0], v, c[2], 4);
  for (const x of [c[0], c[0] + c[2] - 4]) {
    g.fillRect(x, y + 5, 4, h * 0.36);
    g.fillRect(x, y + h * 0.59, 4, h * 0.41 - 9);
  }
  g.fillStyle = '#5f8ba8';
  for (let x = c[0] + 14; x < c[0] + c[2] - 20; x += 30) for (const v of [y + 6, y + h - 8]) g.fillRect(x, v, 18, 2);
  // 舷邊的救生圈
  for (const x of [u[0] + u[2] * 0.08, u[0] + u[2] * 0.92])
    for (const v of [y + 12, y + h - 12]) {
      g.strokeStyle = '#e8612c';
      g.lineWidth = 2.4;
      g.beginPath();
      g.arc(x, v, 4, 0, TAU);
      g.stroke();
    }
}
/** 渡輪：白色船身、兩頭停機車的甲板、中間客艙的座椅 @param {any} g @param {any} G @param {any} B */
function quayFerry(g, G, B) {
  const u = quayUnion(G, B, /^(fdeck|fcab)$/),
    c = quayUnion(G, B, /^fcab$/);
  quaySea(g, u, '#184f70');
  const gap = B.pact.gang && B.pact.gang.st === 2 ? 2 : 8 + Math.sin(S.t) * 2,
    y = u[1] + gap,
    h = u[3] - gap - 5;
  g.fillStyle = '#2a5a8a';
  scRR(g, u[0], y, u[2], h, h * 0.16);
  g.fill();
  g.fillStyle = '#8b9298';
  scRR(g, u[0] + 5, y + 5, u[2] - 10, h - 10, h * 0.12);
  g.fill();
  quayFerryDeck(g, u, c, y, h);
  for (let q = c[0] + 9; q < c[0] + c[2] - 12; q += 13)
    for (const t of [0.12, 0.24, 0.62, 0.74]) {
      g.fillStyle = '#d27a2c';
      scRR(g, q, y + h * t, 9, h * 0.085, 2);
      g.fill();
    }
  // 機車：客艙兩側各一排，靠碼頭那側倒了幾台
  for (const [a, w] of [
    [u[0], c[0] - u[0]],
    [c[0] + c[2], u[0] + u[2] - c[0] - c[2]],
  ])
    for (let i = 0, q = 0; q < w - 36; i++) {
      const f = hsh(i + Math.round(a), 97) < 0.3;
      // 倒下的車側躺，比站著的寬
      g.save();
      g.translate(a + 18 + q + (f ? 4 : 0), y + h * 0.7);
      g.rotate((f ? hsh(i, 98) * 0.3 : 0) - Math.PI / 2);
      q += f ? 23 : 15;
      if (f) motoDown(g, 26, { id: i * 7 + Math.round(a) });
      else motoArt(g, 26, 11, { id: i * 7 + Math.round(a), steer: 0 });
      g.restore();
    }
}
/** 疊在最上面：浮著的車、拖船、放好的跳板 @param {any} g @param {any} G @param {any} B @param {number} vf */
function tacPortOver(g, G, B, vf) {
  if (!B.pact || vf !== 0 || B.T.yard !== 'quay') return;
  if (B.qcar) {
    const p = G.ctr(B.qcar.c),
      r = G.r(B.qcar.c),
      L = Math.min(r[2] * 0.62, G.t * 0.62);
    if (!B.qcar.sunk) quayCar(g, p[0], p[1] + r[3] * 0.16, L, Math.min(1, B.qcar.w / Math.max(1, B.qcar.t)));
    else
      for (let i = 0; i < 5; i++) {
        const q = (S.t * 0.5 + i / 5) % 1;
        g.strokeStyle = 'rgba(210,235,250,' + (0.5 * (1 - q)).toFixed(3) + ')';
        g.lineWidth = 1.2;
        g.beginPath();
        g.arc(
          p[0] + (hsh(i, 98) - 0.5) * L * 0.5,
          p[1] + r[3] * 0.16 + (hsh(i, 99) - 0.5) * L * 0.3,
          2 + q * 7,
          0,
          TAU,
        );
        g.stroke();
      }
  }
  if (B.pact.gang && B.pact.gang.st === 2) {
    const u = quayUnion(G, B, /^fcab$/),
      x = u[0] + u[2] * 0.5 - 17;
    g.fillStyle = '#c9ccc8';
    g.fillRect(x, u[1] - 12, 34, 22);
    g.strokeStyle = 'rgba(40,46,52,.55)';
    g.lineWidth = 1;
    g.beginPath();
    for (let q = u[1] - 9; q < u[1] + 8; q += 4) (g.moveTo(x + 2, q), g.lineTo(x + 32, q));
    g.stroke();
    g.fillStyle = '#e0b62c';
    g.fillRect(x - 2, u[1] - 12, 2, 22);
    g.fillRect(x + 34, u[1] - 12, 2, 22);
  }
  if (B.pact.tug && B.pact.tug.st) {
    // 拖船從外側靠過來頂住
    const u = quayUnion(G, B, /^ship$/),
      k = B.pact.tug.st === 2 ? 1 : Math.min(1, B.pact.tug.t / TAC_PACT.cranehit.tug.t);
    for (const q of [0.3, 0.72]) {
      g.save();
      g.translate(u[0] + u[2] * q, u[1] + u[3] + 16 + (1 - k) * 60);
      g.rotate(-Math.PI / 2);
      tacShipPath(g, 46, 20, 11, 5, 0);
      g.fillStyle = '#1f2428';
      g.fill();
      tacShipPath(g, 40, 15, 9, 4, 0);
      g.fillStyle = '#d9822b';
      g.fill();
      g.fillStyle = '#eef0ec';
      scRR(g, -6, -5, 13, 10, 2);
      g.fill();
      g.restore();
    }
  }
}
