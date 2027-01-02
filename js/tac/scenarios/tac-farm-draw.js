// 車輛跌落農田、魚塭的畫面：產業道路、水溝、稻田與旱作、塭岸、水車、陷在泥裡或泡在水裡的車
// 地面不會動的部分存成圖（tacSprite），水紋、水車與車子每一格畫；只負責畫面，不改模擬狀態
'use strict';

/** 從路面衝進田裡壓出來的那一道：兩條輪痕與壓倒的作物 @param {any} g @param {any} G @param {any} B */
function farmTrail(g, G, B) {
  const M = TAC.vs || 8,
    [cx, cy] = G.ctr(B.fcar.c),
    y0 = G.by,
    dirt = B.L.var === 'pond' ? 'rgba(66,54,34,.75)' : 'rgba(58,44,28,.85)';
  const path = (/** @type {number} */ d) => {
    g.beginPath();
    g.moveTo(cx - 9 * M, y0 + 0.9 * M + d);
    g.quadraticCurveTo(cx - 2.4 * M, y0 + 1.1 * M + d, cx + d * 0.6, cy - d * 0.2);
    g.stroke();
  };
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(12,12,14,.42)';
  g.lineWidth = 0.24 * M;
  for (const d of [-0.75, 0.75]) path(d * M);
  // 離開路面以後才有泥
  g.save();
  g.beginPath();
  const top = Math.min(
    ...B.L.N.filter((/** @type {any} */ n) => n.qn !== '產業道路').map((/** @type {any} */ n) => G.r(n.c)[1]),
  );
  g.rect(G.bx, top, G.bw, G.bh);
  g.clip();
  g.strokeStyle = dirt;
  g.lineWidth = 2.5 * M;
  path(0);
  g.strokeStyle = 'rgba(24,17,10,.6)';
  g.lineWidth = 0.34 * M;
  for (const d of [-0.75, 0.75]) path(d * M);
  g.restore();
  g.lineCap = 'butt';
}
/** 產業道路：窄窄的柏油、兩側白線、補丁與路邊的草 @param {any} g @param {number[]} r @param {number} M @param {number} seed */
function farmRoad(g, r, M, seed) {
  const [x, y, w, h] = r,
    rnd = ydRnd(seed * 17 + 5);
  g.fillStyle = '#3c3e40';
  g.fillRect(x, y, w + 1, h + 1);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,250,235,.045)' : 'rgba(0,0,0,.12)';
    ydBlob(g, x + w * rnd(), y + h * rnd(), M * (0.3 + 0.5 * rnd()), M * 0.25, rnd, 8);
    g.fill();
  }
  g.fillStyle = 'rgba(226,226,218,.6)';
  g.fillRect(x, y + h - 0.5 * M, w + 1, Math.max(1, 0.12 * M));
  g.fillStyle = '#4a4c44';
  g.fillRect(x, y + h - 0.3 * M, w + 1, 0.3 * M);
  ydTufts(g, [x, y + h - 0.3 * M, w, 0.3 * M], Math.round(w / 4), 0.3 * M, ['#5d7040', '#7a8450'], rnd);
}
/** 路邊的草坡與水泥溝 @param {any} g @param {number[]} r @param {number} M @param {number} seed */
function farmDitch(g, r, M, seed) {
  const [x, y, w, h] = r,
    rnd = ydRnd(seed * 23 + 7);
  g.fillStyle = '#4c5a31';
  g.fillRect(x, y, w + 1, h + 1);
  ydTufts(g, r, Math.round((w * h) / (M * M * 0.12)), 0.34 * M, ['#64783c', '#7c8a48', '#43542b'], rnd);
  const d = Math.min(0.9 * M, h * 0.42),
    y0 = y + h * 0.36;
  g.fillStyle = '#8d8c82';
  g.fillRect(x, y0, w + 1, d);
  g.fillStyle = '#2d4a4c';
  g.fillRect(x, y0 + d * 0.22, w + 1, d * 0.56);
  g.fillStyle = 'rgba(190,220,215,.22)';
  for (let i = 0; i < 5; i++) g.fillRect(x + w * rnd(), y0 + d * (0.3 + 0.4 * rnd()), M * (0.5 + rnd()), 1);
}
/** 一塊田：稻子一叢一叢排成行，旱作是一畦一畦的菜 @param {any} g @param {number[]} r @param {number} M @param {number} seed @param {number} dry */
function farmPaddy(g, r, M, seed, dry) {
  const [x, y, w, h] = r,
    rnd = ydRnd(seed * 31 + 11),
    st = dry ? 1.1 * M : 0.52 * M;
  g.fillStyle = dry ? '#5b472f' : '#3f4a33';
  g.fillRect(x, y, w + 1, h + 1);
  for (let i = 0; i < 12; i++) {
    g.fillStyle = i % 2 ? (dry ? 'rgba(20,12,6,.18)' : 'rgba(150,185,190,.13)') : 'rgba(10,14,6,.16)';
    ydBlob(g, x + w * rnd(), y + h * rnd(), M * (0.8 + rnd()), M * 0.5, rnd, 9);
    g.fill();
  }
  // 行列對齊整片田，跨過格線也連得起來
  for (let b = Math.ceil(y / st) * st; b < y + h; b += st) {
    if (dry) {
      g.fillStyle = 'rgba(24,15,8,.35)';
      g.fillRect(x, b + st * 0.32, w + 1, st * 0.24);
    }
    for (let a = Math.ceil(x / (0.6 * M)) * 0.6 * M; a < x + w; a += 0.6 * M) {
      const u = a + (rnd() - 0.5) * 0.14 * M,
        v = b + (rnd() - 0.5) * 0.12 * M,
        q = M * (dry ? 0.25 : 0.19) * (0.8 + 0.4 * rnd());
      g.fillStyle = dry ? (rnd() < 0.5 ? '#6f9a4a' : '#5a8340') : rnd() < 0.5 ? '#86a24a' : '#6f8f3f';
      g.beginPath();
      if (dry) g.arc(u, v, q, 0, TAU);
      else
        for (let i = 0; i < 3; i++) {
          const t = (i / 3) * Math.PI + rnd();
          g.moveTo(u, v);
          g.ellipse(u, v, q * 1.25, q * 0.34, t, 0, TAU);
        }
      g.fill();
    }
  }
}
/** 田埂與塭岸：踩實的土、邊緣的草；塭岸靠水的那一側鋪黑色防水布 @param {any} g @param {number[]} r @param {number} M @param {number} seed @param {number} pond */
function farmDike(g, r, M, seed, pond) {
  const [x, y, w, h] = r,
    rnd = ydRnd(seed * 41 + 3);
  g.fillStyle = pond ? '#6b5c40' : '#6a5737';
  g.fillRect(x, y, w + 1, h + 1);
  for (let i = 0; i < 14; i++) {
    g.fillStyle = i % 2 ? 'rgba(235,210,165,.1)' : 'rgba(25,16,8,.16)';
    ydBlob(g, x + w * rnd(), y + h * rnd(), M * (0.3 + 0.6 * rnd()), M * 0.25, rnd, 8);
    g.fill();
  }
  ydTufts(g, [x, y, w, h * 0.3], Math.round(w / 3), 0.32 * M, ['#64783c', '#7c8a48'], rnd);
  if (pond) {
    g.fillStyle = '#1d2122';
    g.fillRect(x, y + h - 0.45 * M, w + 1, 0.46 * M);
    g.fillStyle = 'rgba(255,255,255,.1)';
    g.fillRect(x, y + h - 0.45 * M, w + 1, 1);
  } else ydTufts(g, [x, y + h * 0.7, w, h * 0.3], Math.round(w / 3), 0.32 * M, ['#64783c', '#7c8a48'], rnd);
}
/** 魚塭水面：綠褐色的水與慢慢晃的波紋；放水以後露出池底的泥 @param {any} g @param {any} B @param {any} n @param {number[]} r @param {number} M */
function farmWater(g, B, n, r, M) {
  const [x, y, w, h] = r,
    low = B.fcar.low;
  g.fillStyle = low ? '#57503a' : n.kind === 'pdeep' ? '#27483f' : '#315649';
  g.fillRect(x, y, w + 1, h + 1);
  if (low) {
    const rnd = ydRnd(n.c * 53 + 1);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = i % 2 ? 'rgba(62,96,84,.75)' : 'rgba(34,27,16,.3)';
      ydBlob(g, x + w * rnd(), y + h * rnd(), M * (0.9 + 1.4 * rnd()), M * (0.4 + 0.5 * rnd()), rnd, 10);
      g.fill();
    }
    return;
  }
  g.strokeStyle = 'rgba(200,225,205,.2)';
  g.lineWidth = Math.max(1, M * 0.08);
  g.beginPath();
  for (let i = 0; i < 12; i++) {
    const l = M * (0.6 + hsh(n.c, 31 + i)),
      a = x + hsh(n.c, 7 + i) * w + Math.sin(S.t * 0.5 + i) * M * 0.3,
      b = y + hsh(n.c, 83 + i) * h;
    g.moveTo(a, b);
    g.quadraticCurveTo(a + l / 2, b - M * 0.16 * Math.sin(S.t * 1.1 + i), a + l, b);
  }
  g.stroke();
}
/** 打氧的水車：四個葉輪裝在浮筒上，通電時轉動並打出白沫 @param {any} g @param {number} x @param {number} y @param {number} M @param {boolean} on */
function farmAerator(g, x, y, M, on) {
  if (on) {
    for (let i = 0; i < 9; i++) {
      const p = (S.t * 0.7 + i / 9) % 1;
      g.fillStyle = 'rgba(232,242,236,' + (0.5 * (1 - p)).toFixed(3) + ')';
      g.beginPath();
      g.arc(x + (hsh(i, 41) - 0.5) * 2.6 * M, y + (0.3 + p * 1.6) * M, M * (0.14 + 0.3 * p), 0, TAU);
      g.fill();
    }
  }
  g.fillStyle = '#2f6fa8';
  for (const d of [-0.45, 0.45]) {
    scRR(g, x - 1.2 * M, y + d * M - 0.14 * M, 2.4 * M, 0.28 * M, 0.12 * M);
    g.fill();
  }
  g.fillStyle = '#c9ccc4';
  g.fillRect(x - 1.25 * M, y - 0.05 * M, 2.5 * M, 0.1 * M);
  const a = on ? S.t * 7 : 0.4;
  for (const d of [-1.05, -0.55, 0.55, 1.05]) {
    g.fillStyle = '#e8e6dc';
    for (let i = 0; i < 3; i++) {
      const q = Math.sin(a + (i * TAU) / 3) * 0.34 * M;
      g.fillRect(x + d * M - 0.14 * M, y + q - 0.05 * M, 0.28 * M, 0.1 * M);
    }
  }
  g.fillStyle = '#c8452f';
  scRR(g, x - 0.28 * M, y - 0.26 * M, 0.56 * M, 0.52 * M, 0.1 * M);
  g.fill();
}
/** @param {any} g @param {any} G @param {any} B @param {any} n @param {any} _x @param {number[]} r @param {string | undefined} k */
function tacFarmDraw(g, G, B, n, _x, r, k) {
  if (!B.fcar || (k && !/^(paddy|fcar|pdike|pramp|pcar|pwat|pdeep)$/.test(k))) return false;
  const M = TAC.vs || 8,
    box = [r[0], r[1], r[0] + r[2] + 1, r[1] + r[3] + 1],
    clip = (/** @type {any} */ q) => {
      q.beginPath();
      q.rect(r[0], r[1], r[2] + 0.5, r[3] + 0.5);
      q.clip();
    };
  if (n.water) {
    g.save();
    clip(g);
    farmWater(g, B, n, r, M);
    if (k === 'pdeep' && n.c % 2) farmAerator(g, r[0] + r[2] / 2, r[1] + r[3] * 0.5, M, B.pact.aer.st < 2);
    g.restore();
    return true;
  }
  tacSprite(g, 'fm' + n.c, [r, M].join(), box, (q) => {
    clip(q);
    if (n.qn === '產業道路') farmRoad(q, r, M, n.c);
    else if (n.qn === '路邊水溝') farmDitch(q, r, M, n.c);
    else if (n.qn === '田埂') farmDike(q, r, M, n.c, 0);
    else if (k === 'pdike' || k === 'pramp') farmDike(q, r, M, n.c, 1);
    else farmPaddy(q, r, M, n.c, B.fcar.dry);
    if (k === 'pramp') {
      // 塭岸缺口：水泥斜坡
      q.fillStyle = '#8b8a80';
      q.fillRect(r[0] + r[2] * 0.22, r[1], r[2] * 0.56, r[3]);
      q.fillStyle = 'rgba(0,0,0,.2)';
      for (let b = r[1] + 0.4 * M; b < r[1] + r[3]; b += 0.4 * M) q.fillRect(r[0] + r[2] * 0.24, b, r[2] * 0.52, 1);
    }
    if (n.gy < 1) farmTrail(q, G, B);
  }); // prettier-ignore
  return true;
}
/** 陷住的車：車身傾斜、輪邊的泥或水；水淹到車門時車頭沒在水裡 @param {any} g @param {any} B @param {number} M */
function farmCar(g, B, M) {
  const len = 4.6 * M,
    wid = 1.85 * M,
    pond = B.L.var === 'pond',
    low = B.fcar.low,
    still = !pond || low;
  g.fillStyle = pond && !low ? 'rgba(205,228,214,.2)' : 'rgba(44,32,19,.85)';
  g.beginPath();
  g.ellipse(0.2 * M, 0.1 * M, len * 0.6, wid * 0.82, 0, 0, TAU);
  g.fill();
  tacCivStill(g, 0, still ? 0 : Math.sin(S.t * 1.3) * 0.05 * M, 0, len, wid, {
    k: 'suv',
    col: '#c9ced3',
    flat: !still,
  });
  if (still) {
    // 濺上車身的泥
    for (let i = 0; i < 12; i++) {
      g.fillStyle = 'rgba(70,52,32,.75)';
      g.beginPath();
      const a = hsh(i, 61) * TAU;
      g.arc(Math.cos(a) * len * 0.46, Math.sin(a) * wid * 0.46, M * (0.08 + 0.14 * hsh(i, 62)), 0, TAU);
      g.fill();
    }
    return;
  }
  g.fillStyle = 'rgba(39,72,62,.72)';
  scRR(g, len * 0.2, -wid * 0.56, len * 0.34, wid * 1.12, wid * 0.2);
  g.fill();
}
/** 疊在地面上的：車子、便道、固定繩、塭岸的電箱 @param {any} g @param {any} G @param {any} B @param {number} vf */
function tacFarmOver(g, G, B, vf) {
  if (!B.fcar || vf !== 0) return;
  const M = TAC.vs || 8,
    F = B.fcar,
    r = G.r(F.c),
    [cx] = G.ctr(F.c),
    cy = r[1] + r[3] * 0.34,
    // 路面靠田的那一側
    road = Math.max(
      ...B.L.N.filter((/** @type {any} */ n) => n.qn === '產業道路').map(
        (/** @type {any} */ n) => G.r(n.c)[1] + G.r(n.c)[3],
      ),
    ),
    P = B.pact;
  g.save();
  g.translate(cx, cy);
  g.rotate(0.42);
  farmCar(g, B, M);
  g.restore();
  if (P.plank && P.plank.st) {
    // 木板一片一片往車門鋪
    const k = P.plank.st === 2 ? 1 : P.plank.t / TAC_PACT.fieldcar.plank.t,
      x = cx + 1.9 * M,
      y1 = cy + 0.4 * M,
      n = Math.ceil(((y1 - road) / (0.5 * M)) * k);
    for (let i = 0; i < n; i++) {
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(x + 2, road + i * 0.5 * M + 2, 1.5 * M, 0.42 * M);
      g.fillStyle = i % 2 ? '#b98a52' : '#a87a45';
      g.fillRect(x + (i % 3) * 0.06 * M, road + i * 0.5 * M, 1.5 * M, 0.42 * M);
    }
  }
  if (P.hold && P.hold.st) {
    g.strokeStyle = '#f0c93a';
    g.lineWidth = Math.max(1.2, 0.12 * M);
    g.beginPath();
    for (const d of [-1, 1]) {
      g.moveTo(cx - 2 * M, cy - 0.9 * M);
      g.lineTo(cx - 2 * M + d * 1.2 * M, road - 0.6 * M);
    }
    g.stroke();
    g.fillStyle = '#d8dcdf';
    for (const d of [-1, 1])
      (g.beginPath(), g.arc(cx - 2 * M + d * 1.2 * M, road - 0.6 * M, 0.16 * M, 0, TAU), g.fill());
  }
  if (P.aer) {
    // 水車的總開關箱
    const b = B.L.N.find((/** @type {any} */ n) => n.kind === 'pdike');
    if (!b) return;
    const q = G.r(b.c);
    g.fillStyle = '#9aa1a3';
    g.fillRect(q[0] + 0.5 * M, q[1] + 0.3 * M, 0.9 * M, 0.6 * M);
    g.fillStyle = P.aer.st === 2 ? '#4fbf7a' : '#e2564f';
    g.beginPath();
    g.arc(q[0] + 0.95 * M, q[1] + 0.6 * M, 0.15 * M, 0, TAU);
    g.fill();
  }
}
