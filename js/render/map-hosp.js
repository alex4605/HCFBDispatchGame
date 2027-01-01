// 大地圖的醫院：急診車道、雨遮、屋頂、救護車暫停區與進出的車輛，以及中低倍率的交接圖示；不畫室內
// 流程與行車路線在 map-hosp-flow.js；室內在右欄的急診俯視圖（js/ui/hosp-*.js）
'use strict';

/** 畫面專用的急診量能快照（不能共用模擬的快取，否則看不看地圖會影響結果） */
let hospSnap = /** @type {any} */ (null);
let hospSnapT = -1;
let hospSnapS = /** @type {any} */ (null);
function hospLoad(hi) {
  if (!hospSnap || hospSnapS !== S || Math.abs(S.t - hospSnapT) >= 1) {
    hospSnap = emocSnapshot();
    hospSnapT = S.t;
    hospSnapS = S;
  }
  return (
    hospSnap.hospitals[hi] || {
      tier: 'basic',
      resusCap: 1,
      resusUsed: 0,
      edPct: 50,
      edBeds: 12,
      zones: [],
      status: 'normal',
    }
  );
}

/** 院區畫筆：座標與尺寸都用公尺；大地圖與急診俯視圖共用 @param {CanvasRenderingContext2D} g @param {number} ox @param {number} oy 原點（px） @param {number} m 每公尺幾 px */
function hospPen(g, ox, oy, m) {
  const X = (/** @type {number} */ x) => ox + x * m,
    Y = (/** @type {number} */ y) => oy + y * m;
  return {
    g,
    m,
    X,
    Y,
    R(x, y, w, h, col) {
      g.fillStyle = col;
      g.fillRect(X(x), Y(y), w * m, h * m);
    },
    /** 字高 size 公尺；縮到看不清楚就不畫 */
    T(str, x, y, size, col, w = 700) {
      if (size * m < 5.5) return;
      g.fillStyle = col;
      g.font = w + ' ' + size * m + 'px ' + FONT;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(str, X(x), Y(y));
    },
  };
}
/** @typedef {ReturnType<typeof hospPen>} HospPen */
/** @typedef {ReturnType<typeof hospLay>} HospLay */

/** 鋪面、車道標線與右側救護車暫停區 @param {HospPen} G @param {HospLay} L */
function hospGround(G, L, hi) {
  const { W, D, side } = L;
  G.R(0, 0, W, D, '#2b3036');
  G.R(0, 0, W, 0.7, '#24402f');
  // 車道：外側往左離院、內側往右進站
  G.R(0, 0.7, W - 0.6, 7.9, '#1c2025');
  G.R(side, 0.7, W - side - 0.6, D - 1.3, '#1c2025');
  for (let x = 1; x < side; x += 2.4) G.R(x, 4.3, 1.2, 0.14, 'rgba(236,236,228,.5)');
  const arrow = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ d) => {
    ctx.fillStyle = 'rgba(236,236,228,.5)';
    ctx.beginPath();
    ctx.moveTo(G.X(x + d), G.Y(y));
    ctx.lineTo(G.X(x - d * 0.4), G.Y(y - 0.5));
    ctx.lineTo(G.X(x - d * 0.4), G.Y(y + 0.5));
    ctx.fill();
  };
  for (let x = 4; x < side; x += 12) {
    arrow(x, L.laneOut, -1);
    arrow(x + 5, L.laneIn, 1);
  }
  for (const y of L.bays.concat(L.bays[L.bays.length - 1] + 3.2))
    G.R(L.bayX - 3.3, y - 1.66, 6.6, 0.12, 'rgba(250,204,21,.55)');
  G.T('救護車暫停', L.bayX, 8.7, 1.1, 'rgba(250,204,21,.8)', 600);
  // 綠帶的行道樹
  for (let x = 2; x < W - 1; x += 4.6) {
    ctx.fillStyle = '#2f6b45';
    ctx.beginPath();
    ctx.arc(G.X(x), G.Y(0.35), 0.75 * G.m, 0, TAU);
    ctx.fill();
  }
  // 剩的空間停一般車
  const dc = hospDocCar(hi),
    pol = hospPolStall(L, hi);
  for (let y = L.bays[L.bays.length - 1] + 3.6, k = 0; y + 1.2 < D - 0.6; y += 2.8, k++) {
    // 第一格留給 Doctor Car
    if (!k && dc) {
      G.R(L.bayX - 2.8, y - 1.25, 5.6, 0.12, '#be185d');
      G.R(L.bayX - 2.8, y + 1.15, 5.6, 0.12, '#be185d');
      if (dc !== 2) hospDocCarVeh(G, L.bayX, y, hi);
      else G.T('Doctor Car 出勤', L.bayX, y, 0.8, '#f472b6');
      continue;
    }
    // 最後一格留給送人來的警車
    if (y === pol) {
      G.R(L.bayX - 2.8, y - 1.25, 5.6, 0.12, '#3b82f6');
      G.R(L.bayX - 2.8, y + 1.15, 5.6, 0.12, '#3b82f6');
      G.T('警用', L.bayX, y, 0.9, 'rgba(147,197,253,.8)');
      continue;
    }
    artAt(ctx, G.X(L.bayX), G.Y(y), 0, 4.5 * G.m, (q, P) =>
      tacCivStill(q, 0, 0, Math.PI, P, P * 0.41, {
        k: tacCivStillK(hi * 31 + k),
        col: tacCivCol(tacRdHash(hi, k, 7)),
      }),
    );
  }
}

/** 急診與醫療大樓的屋頂：大地圖不畫室內，要看裡面就點醫院 @param {HospPen} G @param {HospLay} L @param {any} E */
function hospRoof(G, L, E) {
  const { x, y, w, h } = L.hall;
  G.R(x + 0.5, y + 0.6, w, h, 'rgba(0,0,0,.35)');
  G.R(x, y, w, h, '#aab4bd');
  G.R(x + 0.5, y + 0.5, w - 1, h - 1, '#c9d1d8');
  // 急診自動門與門口雨庇
  G.R(L.door - 2.4, y - 0.3, 4.8, 1.6, '#8996a2');
  G.R(L.door - 1.6, y - 0.4, 3.2, 0.5, '#7dd3fc');
  // 紅十字、空調機組與電梯機房
  const s = Math.min(6, h * 0.45),
    cx = x + w * 0.2,
    cy = y + h / 2 + 0.4;
  G.R(cx - s / 2, cy - s * 0.17, s, s * 0.34, '#c8332c');
  G.R(cx - s * 0.17, cy - s / 2, s * 0.34, s, '#c8332c');
  for (let i = 0; i < 4; i++) {
    G.R(x + w * 0.4 + i * 2.6, y + 1.8, 1.9, 1.5, '#8996a2');
    G.R(x + w * 0.4 + i * 2.6 + 0.3, y + 2.1, 1.3, 0.9, '#5c6873');
  }
  G.R(x + w * 0.42, y + h - 5, 5, 3.4, '#98a4af');
  G.R(x + w * 0.42 + 0.5, y + h - 4.5, 4, 2.4, '#b4bec7');
  if (h > 16) {
    // 採光罩與太陽能板
    G.R(x + w * 0.4, y + 4.8, 6.5, 1.8, '#6f9fb8');
    for (let i = 0; i < 4; i++) G.R(x + w * 0.4 + 0.15 + i * 1.6, y + 4.95, 1.4, 1.5, '#a5cde0');
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < Math.floor((w * 0.32) / 2.1); i++) G.R(x + 1.2 + i * 2.1, y + h - 3.1 + r * 1.2, 1.9, 1, i % 2 ? '#27496d' : '#2c5380'); // prettier-ignore
  }
  if (E.tier !== 'heavy') return;
  // 重度級醫院才有直升機坪
  const r = Math.min(5.2, h * 0.36, w * 0.155),
    g = G.g,
    hx = G.X(x + w * 0.82),
    hy = G.Y(cy);
  g.fillStyle = '#4a4e54';
  g.beginPath();
  g.arc(hx, hy, r * G.m, 0, TAU);
  g.fill();
  g.strokeStyle = '#f0d060';
  g.lineWidth = Math.max(1, 0.3 * G.m);
  g.beginPath();
  g.arc(hx, hy, r * 0.8 * G.m, 0, TAU);
  g.stroke();
  G.T('H', x + w * 0.82, cy + 0.2, r, '#fff');
}

/** Doctor Car 出動中：派出後過了幾秒；不在整備時間內回傳 -1 @param {number} hi */
function hospDocRun(hi) {
  const id = S.emsDc && S.emsDc.busy ? S.emsDc.busy[hi] : undefined,
    inc = id === undefined ? undefined : S.inc.find((x) => x.id === id),
    el = inc && inc.dc === DOC_ST.going ? emsDcElapsed(inc, hi) : -1;
  return el < EMS_DC_BASE ? el : -1;
}

/** Doctor Car：0 沒有（未核定或非重度級）、1 待命、2 出勤中、3 接到請求正要出動（車還在） @param {number} hi */
function hospDocCar(hi) {
  const P = S.emsProto && S.emsProto.unlocked;
  if (!P || !P.doctor_car || !EMOC_HOSP_META[hi] || EMOC_HOSP_META[hi].tier !== 'heavy') return 0;
  const id = S.emsDc && S.emsDc.busy ? S.emsDc.busy[hi] : undefined;
  if (id === undefined || !S.inc.some((x) => x.id === id)) return 1;
  return hospDocRun(hi) >= 0 ? 3 : 2;
}

/** Doctor Car 停在院區的車位（出勤時空著） @param {any} G @param {number} x @param {number} y @param {number} hi */
function hospDocCarVeh(G, x, y, hi) {
  G.g.save();
  G.g.translate(G.X(x), G.Y(y));
  G.g.scale(-G.m, G.m);
  hospDocCarTop(G.g, HOSP[hi].n, hospDocRun(hi) >= 0, S.t);
  G.g.restore();
}

/** 雨遮：半透明，看得到底下的車 @param {HospPen} G @param {HospLay} L @param {boolean} psy */
function hospCanopy(G, L, psy) {
  const n = Math.min(L.slots.length, L.W > 45 ? 3 : 2),
    x1 = L.slots[0] + 3.6,
    x0 = Math.max(0.8, L.slots[n - 1] - 3.6);
  G.R(x0, 4.5, x1 - x0, 4, 'rgba(226,236,244,.16)');
  G.R(x0, 4.5, x1 - x0, 0.3, '#c8332c');
  for (let x = x0; x <= x1; x += (x1 - x0) / 4) G.R(x - 0.15, 4.5, 0.3, 0.6, '#e5e7eb');
  G.T(psy ? '精神急診' : '急診 EMERGENCY', (x0 + x1) / 2, 1.45, 1.1, '#ff8a80');
}

/** 清消：車尾噴消毒水霧 @param {any} u @param {number} vl @param {number} vw */
function hospSpray(u, vl, vw) {
  for (let k = 0; k < 3; k++) {
    const q = (S.t * 1.6 + k / 3 + u.id * 0.2) % 1;
    ctx.fillStyle = 'rgba(186,230,253,' + (0.55 * (1 - q)).toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(-vl / 2 + q * vl * 0.25, vw * 0.2 - q * vw * 0.15, 1 + q * 2.5, 0, TAU);
    ctx.fill();
  }
}

/** 流程圖示：圓底一個字，外圈是這一步的進度；放大時旁邊寫全名 @param {number} x @param {number} y @param {{ p: number, s: readonly any[] }} st @param {number} r @param {boolean} full */
function hospTag(x, y, st, r, full) {
  const s = st.s;
  ctx.textBaseline = 'middle';
  if (full) {
    ctx.font = '600 10px ' + FONT;
    const w = ctx.measureText(s[2]).width;
    ctx.fillStyle = 'rgba(10,10,9,.8)';
    rr(x - 2, y - r, w + r + 9, r * 2, 4);
    ctx.fill();
    ctx.fillStyle = '#f1f5f9';
    ctx.textAlign = 'left';
    ctx.fillText(s[2], x + r + 3, y + 0.5);
  }
  ctx.fillStyle = s[3];
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, r * 0.22);
  ctx.strokeStyle = 'rgba(255,255,255,.3)';
  ctx.stroke();
  if (s[0] !== 'clean') {
    ctx.strokeStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * st.p);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.font = '700 ' + (r * 1.2).toFixed(1) + 'px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(s[1], x, y + 0.5);
}

/** 中低倍率：醫院方塊上方一排圓圖示，一台車一個，看得出各走到哪一步 @param {number} c */
function hospIcons(c) {
  if (c < 9) return;
  const r = Math.max(5.5, Math.min(8, c * 0.32));
  HOSP.forEach((H, hi) => {
    const L = S.units.filter((u) => HOSP_AT.has(u.id) && HOSP_AT.get(u.id).hi === hi),
      n = Math.min(5, L.length),
      cx = (H.p[0] + (H.w || 1) / 2) * c,
      y = H.p[1] * c - r - 3;
    for (let i = 0; i < n; i++) hospTag(cx + (i - (n - 1) / 2) * (r * 2 + 3), y, hospStage(L[i]), r, false);
    if (L.length > n) {
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '700 10px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText('+' + (L.length - n), cx + (n / 2) * (r * 2 + 3) + 2, y);
    }
  });
}

/** 救護車後門開多大 @param {{ k: string, p: number }} s */
function hospDoor(s) {
  if (s.k === 'off') return Math.min(1, s.p * 5);
  if (s.k === 'tri' || s.k === 'clean') return 1;
  if (s.k === 'doc') return Math.max(0, 1 - s.p * 5);
  return s.k === 'end' && s.p > 0.7 ? 1 : 0;
}

/** 醫院俯視圖 @param {any} H @param {number} c @param {Set<number>} [hospDrawnU] */
function hospSite(H, c, hospDrawnU) {
  hospTick();
  const hi = HOSP.indexOf(H),
    G = hospPen(ctx, H.p[0] * c, H.p[1] * c, c / 20),
    L = hospLay(H),
    E = hospLoad(hi);
  lodArt(c, () => {
    const A = hospPen(ctx, G.X(0), G.Y(0), G.m);
    hospGround(A, L, hi);
    hospRoof(A, L, E);
  });
  const near = mapLod(c) === 2;
  const veh = (/** @type {any} */ u, /** @type {any} */ p, /** @type {number} */ door, road = 0) => {
    if (hospDrawnU) hospDrawnU.add(u.id);
    // 中倍率的路上車輛畫得比實際大：進出院區時大小漸變銜接
    const D = tacVehDim(u.code, G.m, 0, u, true),
      D1 = gateRoadDim(u, c),
      k = Math.max(0, Math.min(1, road)),
      vl = D[0] + (D1[0] - D[0]) * k,
      vw = D[1] + (D1[1] - D[1]) * k;
    ctx.save();
    ctx.translate(G.X(p.x), G.Y(p.y));
    ctx.rotate(p.hd);
    lodVeh(c, u, vl, vw, p.mv ? 0.75 : 0);
    if (door > 0 && near) tacAmbDoors(ctx, u, vl, vw, door, 'all');
    if (u.st === 'clean' && near) hospSpray(u, vl, vw);
    ctx.restore();
  };
  const list = [];
  for (const u of S.units) {
    const a = HOSP_AT.get(u.id);
    if (!a || a.hi !== hi) continue;
    const s = hospStage(u),
      p = hospCar(u, a, L, s);
    if (p) list.push({ u, a, s, p });
  }
  // 到院：組員下車，推病人到急診門口
  const crew = (/** @type {any} */ u, /** @type {any} */ p, /** @type {any} */ s) => {
    const [l, w] = tacVehDim(u.code, G.m, 0, u, true);
    ctx.save();
    ctx.translate(G.X(p.x), G.Y(p.y));
    scAlightCrew(ctx, u, s.p * SC_ALIGHT.end, l, w, G.m, [(L.door - p.x) * G.m, (L.hall.y - p.y) * G.m], !u.hpt || u.hpt.length > 0); // prettier-ignore
    ctx.restore();
  };
  for (const { u, p, s } of list) veh(u, p, hospDoor(s), s.k === 'arr' ? 1 - p.x / 12 : 0);
  for (const [id, o] of HOSP_OUT) {
    const u = o.hi === hi ? findUnit(id) : null;
    if (!u) continue;
    const p = hospCarOut(o, L);
    veh(u, p, 0, p.x < 0 ? 1 : 1 - p.x / 12);
  }
  lodArt(c, () => hospCanopy(hospPen(ctx, G.X(0), G.Y(0), G.m), L, E.tier === 'psych'));
  if (near) for (const { u, p, s } of list) if (s.k === 'off') crew(u, p, s);
  // 車道上的標籤放在車子上方，暫停格的放在車子下方的空隙，不蓋住車
  for (const { p, s } of list) {
    const bay = p.x > L.side + 3,
      full = c >= 110,
      r = c >= 48 ? 7 : 5;
    hospTag(G.X(bay && !full ? p.x - 4 : p.x - 1.5), G.Y(p.y + (bay ? (full ? 1.72 : 0) : -2.9)), s, r, full);
  }

  // 名稱與急診使用率
  const lb = H.n + '　急診 ' + E.edPct + '%';
  const k = mapTagK(c);
  ctx.font = '600 ' + 11 * k + 'px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tw = ctx.measureText(lb).width + 12 * k,
    cx = G.X(L.W / 2);
  ctx.fillStyle = 'rgba(10,10,9,.82)';
  rr(cx - tw / 2, G.Y(0) - 2 - 16 * k, tw, 16 * k, 3);
  ctx.fill();
  ctx.fillStyle = E.status === 'full' ? '#ff9a8a' : E.status === 'busy' ? '#fbbf6a' : '#cfe2f5';
  ctx.fillText(lb, cx, G.Y(0) - 2 - 7.5 * k);
}
