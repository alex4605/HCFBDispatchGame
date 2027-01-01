// 鄰接房屋的俯視圖：四周與對街的房子畫成一棟一棟的屋頂，房子之間與屋後有防火巷
// 排法：與現場同一排的鄰房沿街連棟；屋後隔防火巷背對背，再過去是巷道，依序往外排。用雜湊決定，不用 rng()
'use strict';

/** 畫成屋頂的鄰側 */
const TAC_NB_HOUSE = new Set(['鄰棟', '民宅', '騎樓店面', '廠區']);
/** 沒有路的其他鄰側（農田、樹林…）決定對街是什麼；都沒有就是民宅 @param {any} B */
const tacNbOver = (B) => {
  if (B.ship) return '廠區'; // 碼頭後面是倉庫
  const d = TAC_SIDES.map((s) => B.sd[s]).find((x) => !x.road && !TAC_BAND_HARD.has(x.nm));
  return d ? d.nm : B.out ? '' : '民宅';
};

/**
 * 各側建物外面的淨空：gap 外牆到鄰房的距離；off 人走的位置；wall 緊貼鄰棟走不進去
 * @param {any} B @param {number} vs 每公尺像素 @param {boolean} mob @param {number} pad
 */
function tacNbGaps(B, vs, mob, pad) {
  /** @type {Record<string, { gap: number, off: number, alley: boolean, wall: boolean }>} */
  const r = {};
  for (const s of TAC_SIDES) {
    const alley = tacAlley(B, s),
      wall = tacWalled(B, s),
      gap = alley ? Math.max(mob ? 16 : 24, Math.min(32, 1.9 * vs)) : wall ? 3 : pad;
    r[s] = { gap, off: alley ? gap / 2 : 22, alley, wall };
  }
  return r;
}

/** 一排房子。q.hz：沿街方向是水平；由 q.from 那一頭排起 @param {any} P @param {any} q */
function tacNbRow(P, q) {
  const { M, hz, rural, tall } = P,
    yard = q.nm === '廠區',
    L = q.a1 - q.a0,
    H = (/** @type {number} */ i, /** @type {number} */ k) => hsh(P.seed + q.seed * 613 + i, k);
  let u = 0;
  for (let i = 0; u < L - 2 && i < 400; i++) {
    const v = H(i, 1),
      shed = yard || (P.steel && H(i, 6) < 0.6), // 鐵皮廠房旁邊多半也是鐵皮廠房
      pa = q.nm === '鄰棟' ? (tall ? 0.3 : 0.55) : 0.72,
      kind = shed ? 'shed' : v < pa ? 'house' : v < pa + (tall ? 0.45 : 0.36) ? 'apt' : 'tower',
      wm = { shed: 18 + H(i, 2) * 16, house: 4.6 + H(i, 2) * 2, apt: 11 + H(i, 2) * 7, tower: 19 + H(i, 2) * 7 }[kind];
    let w = wm * M;
    if (L - u - w < (shed ? 9 : 4) * M) w = L - u;
    const d = (q.l1 - q.l0) * (q.flush ? 1 : 0.86 + 0.14 * H(i, 3)),
      lo = q.face < 0 ? q.l0 : q.l1 - d,
      a = q.from < 0 ? q.a0 + u : q.a1 - u - w,
      // 連棟之間只留一道縫；廠房各自獨立
      s = shed ? 1.2 * M : kind === 'house' ? 0.6 : 0.3 * M;
    P.lots.push({
      r: hz ? [a + s / 2, lo, w - s, d] : [lo, a + s / 2, d, w - s],
      face: hz ? (q.face < 0 ? 'n' : 's') : q.face < 0 ? 'w' : 'e',
      kind: rural && !shed && !q.solid && H(i, 4) < 0.28 ? 'yard' : kind,
      shop: q.nm === '騎樓店面',
      seed: P.seed * 3 + q.seed * 977 + i * 31,
    });
    u += w;
    // 同一排中間偶爾也有側邊的防火巷
    if (!shed && H(i, 5) < 0.14) u += 1.6 * M;
  }
}
/** 一條防火巷或巷道 @param {any} P */
const tacNbLane = (P, a0, a1, l0, l1, alley, near = false) =>
  a1 > a0 && P.lanes.push({ r: P.hz ? [a0, l0, a1 - a0, l1 - l0] : [l0, a0, l1 - l0, a1 - a0], hz: P.hz, alley, near });

/** 由 l 往 dir 方向一排一排排到畫面外；toward：第一排面向起點（道路或場區），否則背對 @param {any} P */
function tacNbStack(P, a0, a1, l, dir, nm, toward, seed) {
  const { M } = P,
    end = dir < 0 ? P.L0 : P.L1;
  for (let i = 0; i < 40 && (end - l) * dir > 0; i++) {
    const d = (nm === '廠區' ? 22 : 12 + 4 * hsh(P.seed + seed, i + 40)) * M,
      m = l + dir * d,
      tw = i % 2 ? !toward : toward;
    tacNbRow(P, { a0, a1, l0: Math.min(l, m), l1: Math.max(l, m), face: tw ? -dir : dir, nm, seed: seed + i * 17, from: -1, flush: !i, solid: !i && !toward }); // prettier-ignore
    const g = (tw ? 2 : 6) * M;
    tacNbLane(P, a0, a1, Math.min(m, m + dir * g), Math.max(m, m + dir * g), tw);
    l = m + dir * g;
  }
}
/** 與現場同一排、進深固定的一段：淺的一排，深的前後兩排、中間隔防火巷 @param {any} P */
function tacNbStrip(P, a0, a1, l0, l1, nm, face, from, seed) {
  if (a1 - a0 < 3) return;
  const D = (l1 - l0) / P.M,
    row = (/** @type {number} */ x0, /** @type {number} */ x1, /** @type {number} */ f, /** @type {number} */ k) =>
      tacNbRow(P, { a0, a1, l0: x0, l1: x1, face: f, nm, seed: seed + k, from, flush: true, solid: seed >= 300 });
  if (D < 24 || nm === '廠區') return row(l0, l1, face, 0);
  const d = Math.min(17, (D - 2) / 2) * P.M;
  tacNbLane(P, a0, a1, l0 + d, l1 - d, D < 38);
  row(l0, l0 + d, -1, 1);
  row(l1 - d, l1, 1, 2);
}

/** 排好四周的房子 @param {any} G @param {any} B */
function tacNbPlan(G, B) {
  const inc = findInc(TAC.id),
    house = (/** @type {string} */ s) => !B.sd[s].road && TAC_NB_HOUSE.has(B.sd[s].nm),
    hz = B.out ? house('n') || house('s') || !(house('w') || house('e')) : B.arr === 'n' || B.arr === 's',
    f = Object.values(G.far),
    X0 = Math.min(...f.map((b) => b[0])) - 420,
    X1 = Math.max(...f.map((b) => b[0] + b[2])) + 420,
    Y0 = Math.min(...f.map((b) => b[1])) - 420,
    Y1 = Math.max(...f.map((b) => b[1] + b[3])) + 420,
    cut = tacRoadCut(G, B),
    over = tacNbOver(B),
    oh = TAC_NB_HOUSE.has(over),
    /** @type {any} */
    P = {
      M: Math.max(5, G.vs),
      hz,
      seed: inc ? (K(inc.x, inc.y) % 9973) + 11 : 11,
      rural: !!inc && !inCity(inc.x, inc.y),
      steel: !!B.steel,
      tall: B.F - B.bf >= 7,
      L0: hz ? Y0 : X0,
      L1: hz ? Y1 : X1,
      lots: [],
      lanes: [],
    },
    A = hz ? ['w', 'e'] : ['n', 's'],
    L = hz ? ['n', 's'] : ['w', 'e'],
    A0 = hz ? X0 : Y0,
    A1 = hz ? X1 : Y1,
    ba = hz ? [G.bx, G.bx + G.bw] : [G.by, G.by + G.bh],
    bl = hz ? [G.by, G.by + G.bh] : [G.bx, G.bx + G.bw],
    // 道路帶靠現場的一緣與對街的一緣
    edge = (/** @type {string} */ s, /** @type {boolean} */ out) => {
      const b = G.band[s],
        up = s === 'n' || s === 'w',
        i = s === 'n' || s === 's' ? 1 : 0;
      return (up ? !out : out) ? b[i] + b[i + 2] + (out ? cut[s].wf + 2 : 0) : b[i] - (out ? cut[s].wf + 2 : 0);
    },
    road = (/** @type {string} */ s) => !!B.sd[s].road,
    mid = [road(A[0]) ? edge(A[0], false) : A0, road(A[1]) ? edge(A[1], false) : A1],
    zones = [[mid[0], mid[1], 0]];
  if (road(A[0])) zones.push([A0, edge(A[0], true), 1]);
  if (road(A[1])) zones.push([edge(A[1], true), A1, 2]);
  const face = B.arr === L[1] ? 1 : -1;
  zones.forEach(([a0, a1, z]) => {
    for (const i of [0, 1]) {
      const s = L[i],
        dir = i ? 1 : -1,
        sd = 100 + z * 20 + i * 7;
      if (road(s)) {
        if (oh) tacNbStack(P, a0, a1, edge(s, true), dir, over, true, sd);
      } else if (house(s)) {
        const g = G.nb[s].gap;
        if (!z && G.nb[s].alley)
          tacNbLane(P, a0, a1, bl[i] + (dir < 0 ? -g : 0), bl[i] + (dir < 0 ? 0 : g), true, true);
        tacNbStack(P, a0, a1, bl[i] + dir * g, dir, B.sd[s].nm, !!B.out, sd);
      }
    }
    if (z) {
      if (oh) tacNbStrip(P, a0, a1, bl[0], bl[1], over, face, z === 1 ? 1 : -1, 200 + z);
      return;
    }
    for (const i of [0, 1]) {
      const s = A[i];
      if (!house(s)) continue;
      const g = G.nb[s].gap,
        w = ba[i] + (i ? g : -g);
      if (i) tacNbStrip(P, w, a1, bl[0], bl[1], B.sd[s].nm, face, -1, 300);
      else tacNbStrip(P, a0, w, bl[0], bl[1], B.sd[s].nm, face, 1, 301);
      if (!G.nb[s].alley) continue;
      const r = hz ? [Math.min(w, ba[i]), bl[0], g, G.bh] : [bl[0], Math.min(w, ba[i]), G.bw, g];
      P.lanes.push({ r, hz: !hz, alley: true, near: true });
    }
  });
  // 影子朝東南：由西北往東南畫
  P.lots.sort((/** @type {any} */ a, /** @type {any} */ b) => a.r[0] + a.r[1] - b.r[0] - b.r[1]);
  return P;
}

/** 防火巷：水泥地、排水溝，靠鄰房一側放冷氣室外機、盆栽、垃圾桶 @param {any} g @param {any} q @param {number} M */
function tacNbAlleyDraw(g, q, M, seed) {
  const [x, y, w, h] = q.r,
    len = q.hz ? w : h,
    wd = q.hz ? h : w,
    R = (/** @type {number} */ a, /** @type {number} */ l, /** @type {number} */ da, /** @type {number} */ dl) =>
      q.hz ? g.fillRect(x + a, y + l, da, dl) : g.fillRect(x + l, y + a, dl, da);
  g.fillStyle = q.near ? '#504e47' : q.alley ? '#3b3a36' : '#2b2c2d';
  g.fillRect(x, y, w, h);
  if (!q.alley) return;
  g.fillStyle = 'rgba(12,12,11,.55)';
  R(0, wd * 0.5 - 1, len, 2);
  for (let a = 4; a < len; a += Math.max(14, 2.6 * M)) {
    const i = Math.round(a),
      v = hsh(seed + i, 3),
      e = hsh(seed + i, 4) < 0.5 ? 1 : wd - 1 - 0.45 * M;
    g.fillStyle = 'rgba(0,0,0,.16)';
    R(a, 0, 1, wd);
    if (v > 0.5) continue;
    g.fillStyle = v < 0.24 ? '#8b9197' : v < 0.38 ? '#3f6b42' : '#4c5b6b';
    R(a + 3, e, 0.9 * M, 0.42 * M);
    g.fillStyle = 'rgba(0,0,0,.35)';
    if (v < 0.24) R(a + 3 + 0.25 * M, e + 0.1 * M, 0.35 * M, 0.22 * M);
  }
}
/** 廠房：鐵皮浪板雙斜屋頂、屋脊與通風球 @param {any} g */
function tacNbShed(g, x, y, w, h, M, seed) {
  const col = ['#4a5a66', '#52585c', '#3f5a52', '#5d4a44', '#3d566e'][Math.floor(hsh(seed, 1) * 5)],
    hz = w > h;
  g.fillStyle = 'rgba(0,0,0,.4)';
  g.fillRect(x + 0.9 * M, y + 0.9 * M, w, h);
  g.fillStyle = col;
  g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(0,0,0,.18)';
  if (hz) g.fillRect(x, y + h / 2, w, h / 2);
  else g.fillRect(x + w / 2, y, w / 2, h);
  g.strokeStyle = 'rgba(255,255,255,.1)';
  g.lineWidth = 1;
  g.beginPath();
  for (let a = M; a < (hz ? w : h); a += M)
    if (hz) {
      g.moveTo(x + a, y);
      g.lineTo(x + a, y + h);
    } else {
      g.moveTo(x, y + a);
      g.lineTo(x + w, y + a);
    }
  g.stroke();
  g.fillStyle = 'rgba(230,235,240,.35)';
  if (hz) g.fillRect(x, y + h / 2 - 1, w, 2);
  else g.fillRect(x + w / 2 - 1, y, 2, h);
  for (let a = 4 * M; a < (hz ? w : h) - 2 * M; a += 6 * M) {
    g.fillStyle = '#aab2b8';
    g.beginPath();
    g.arc(hz ? x + a : x + w / 2, hz ? y + h / 2 : y + a, 0.5 * M, 0, TAU);
    g.fill();
  }
}
/** 鄉下的空地：菜園與樹 @param {any} g */
function tacNbYard(g, x, y, w, h, M, seed) {
  g.fillStyle = '#2c3524';
  g.fillRect(x, y, w, h);
  for (let i = 0; i < 3; i++)
    tacHistDrawTree2D(g, x + w * (0.2 + 0.6 * hsh(seed, i)), y + h * (0.15 + 0.3 * i), Math.min(w * 0.3, 1.6 * M), seed + i); // prettier-ignore
}

/** 排好的結果，版面沒變就沿用 @type {{ k: string, P: any }} */
const TAC_NB_MEMO = { k: '', P: null };
/** 四周的屋頂整層 @param {any} g @param {any} G @param {any} B */
function tacNbDraw(g, G, B) {
  if (!TAC_SIDES.some((s) => !B.sd[s].road && TAC_NB_HOUSE.has(B.sd[s].nm)) && !TAC_NB_HOUSE.has(tacNbOver(B))) return;
  const k = tacNbKey(G, B),
    v = TAC.vr,
    seen = (/** @type {number[]} */ r, /** @type {number} */ m) =>
      r[0] - m < v.x + v.w && r[0] + r[2] + m > v.x && r[1] - m < v.y + v.h && r[1] + r[3] + m > v.y;
  if (TAC_NB_MEMO.k !== k) Object.assign(TAC_NB_MEMO, { k, P: tacNbPlan(G, B) });
  const { lots, lanes, M } = TAC_NB_MEMO.P;
  g.save();
  g.fillStyle = '#262522';
  g.fillRect(v.x, v.y, v.w, v.h);
  lanes.forEach(
    (/** @type {any} */ q, /** @type {number} */ i) => !q.near && seen(q.r, 0) && tacNbAlleyDraw(g, q, M, i * 53),
  );
  for (const o of lots) {
    if (!seen(o.r, 8 * M)) continue;
    const [x, y, w, h] = o.r;
    if (o.kind === 'shed') tacNbShed(g, x, y, w, h, M, o.seed);
    else if (o.kind === 'yard') tacNbYard(g, x, y, w, h, M, o.seed);
    else tacHistDrawRoofBuilding(g, x, y, w, h, o.seed, { ppm: M, face: o.face, kind: o.kind, shops: o.shop, awningSide: o.shop ? o.face : null }); // prettier-ignore
  }
  // 比現場暗一階，視線留在現場
  g.fillStyle = 'rgba(10,11,14,.3)';
  g.fillRect(v.x, v.y, v.w, v.h);
  // 緊鄰現場的防火巷人會走進去：畫在影子上面，看得清楚
  lanes.forEach((/** @type {any} */ q, /** @type {number} */ i) => q.near && tacNbAlleyDraw(g, q, M, i * 53));
  g.restore();
}
/** 版面識別：現場、位置、四側 @param {any} G @param {any} B */
const tacNbKey = (G, B) =>
  [TAC.id, G.bx, G.by, G.bw, G.bh, G.vs, B.arr]
    .concat(TAC_SIDES.map((s) => B.sd[s].road + B.sd[s].nm + (B.sd[s].alley || '') + G.band[s].join()))
    .join('|');

/** 鄰棟受熱：靠現場的那一排屋頂由近而遠變紅，延燒後持續閃動 @param {any} g @param {any} G @param {any} B @param {string} s @param {number} T */
function tacNbHeat(g, G, B, s, T) {
  const ex = B.exp[s];
  if (!(ex > 0.02)) return;
  const r = tacNbFront(G, s),
    v = TAC_SDV[/** @type {'n' | 'e' | 's' | 'w'} */ (s)],
    a = B.expL[s] ? 0.6 + 0.2 * Math.sin(T * 6) : ex * 0.6,
    x = v[0] < 0 ? r[0] + r[2] : r[0],
    y = v[1] < 0 ? r[1] + r[3] : r[1],
    q = g.createLinearGradient(x, y, x + v[0] * r[2], y + v[1] * r[3]);
  q.addColorStop(0, 'rgba(255,' + (B.expL[s] ? 90 : 110) + ',35,' + a.toFixed(2) + ')');
  q.addColorStop(1, 'rgba(255,90,30,0)');
  g.fillStyle = q;
  g.fillRect(r[0], r[1], r[2], r[3]);
}
/** 正對現場的那一段鄰房 @param {any} G @param {string} s @returns {number[]} */
function tacNbFront(G, s) {
  const g = G.nb[s].gap,
    d = Math.max(44, 9 * G.vs);
  return s === 'n'
    ? [G.bx, G.by - g - d, G.bw, d]
    : s === 's'
      ? [G.bx, G.by + G.bh + g, G.bw, d]
      : s === 'w'
        ? [G.bx - g - d, G.by, d, G.bh]
        : [G.bx + G.bw + g, G.by, d, G.bh];
}
/** 鄰房那一側的名稱與受熱：墊底色，屋頂上看得清楚 @param {any} g @param {any} G @param {string} s @param {string} lb @param {boolean} hot */
function tacNbLabel(g, G, s, lb, hot) {
  const v = TAC_SDV[/** @type {'n' | 'e' | 's' | 'w'} */ (s)],
    o = G.nb[s].gap + 13,
    hz = s === 'n' || s === 's';
  g.save();
  g.translate(
    hz ? G.bx + 4 : v[0] < 0 ? G.bx - o : G.bx + G.bw + o,
    hz ? (v[1] < 0 ? G.by - o : G.by + G.bh + o) : G.by + G.bh - 4,
  );
  if (!hz) g.rotate(-Math.PI / 2);
  g.fillStyle = 'rgba(12,13,16,.72)';
  g.fillRect(-4, -9, g.measureText(lb).width + 8, 18);
  g.fillStyle = hot ? '#ff8a6a' : '#c9c4b8';
  g.textAlign = 'left';
  g.fillText(lb, 0, 0);
  g.restore();
}
/** 露天現場裡的民宅、騎樓店面：同樣畫成屋頂，門口朝場區中間 @param {any} g @param {any} L @param {any} n @param {number[]} r @param {number} m 四周留幾點 */
function tacNbCell(g, L, n, r, m) {
  // 淺的格子把屋頂設備一起縮小，不會凸出去
  const M = Math.min(Math.max(5, TAC.vs || 8), (r[3] - m * 2) / 11),
    shop = n.kind === 'shopf',
    face = n.gy + n.gh / 2 < L.GH / 2 ? 's' : 'n',
    w = r[2] - m * 2,
    k = Math.max(1, Math.round(w / (9 * M)));
  for (let i = 0; i < k; i++)
    tacHistDrawRoofBuilding(g, r[0] + m + (w * i) / k, r[1] + m, w / k - (i < k - 1 ? 1.5 : 0), r[3] - m * 2, n.c * 37 + i * 7 + 5, {
      ppm: M, face, kind: w / k > 7.5 * M ? 'apt' : 'house', shops: shop, awningSide: shop ? face : null, flat: 1,
    }); // prettier-ignore
}
/** 防火巷的後門 @param {any} g @param {number[]} d 門口 @param {any} e @param {number} t */
function tacBackDoorDraw(g, d, e, t) {
  const hz = e.side === 'n' || e.side === 's',
    w = Math.max(12, t * 0.22),
    v = TAC_SDV[/** @type {'n' | 'e' | 's' | 'w'} */ (e.side)];
  g.fillStyle = e.lock && e.known ? '#8a2f2a' : '#8d9a72';
  if (hz) g.fillRect(d[0] - w / 2, d[1] - 3, w, 6);
  else g.fillRect(d[0] - 3, d[1] - w / 2, 6, w);
  g.fillStyle = '#d5e0b8';
  g.font = '600 10px ' + FONT;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('後門', d[0] - v[0] * 18, d[1] - v[1] * 12 + (v[0] ? (e.lock && e.known ? 14 : 0) : 0));
}
