// 後來加的樓層版面：雙拼與四戶梯廳、核心筒、U 型中庭；天井街屋、中央梯透天；環形賣場、L 型廠房
'use strict';

/**
 * 一戶住宅，放在梯廳旁邊：客廳靠梯廳（也是玄關），其餘依深度排廚房、浴室與臥室
 * @param {any} D 見 tacLayBlocks @param {number} x0 @param {number} w 戶寬 @param {number} y0 @param {number} h 戶深
 * @param {boolean} low 客廳在座標較大的那一端 @param {number} ld 客廳深度 @param {boolean} rt 梯廳在這一戶的左邊
 */
function tacLayFlat(D, x0, w, y0, h, low, ld, rt) {
  const { L, R, room } = D,
    u = L.nu++,
    rest = h - ld;
  const put = (
    /** @type {number} */ x,
    /** @type {number} */ d,
    /** @type {number} */ rw,
    /** @type {number} */ rh,
    /** @type {string} */ k,
  ) => {
    // d 從客廳那一端往裡算
    const n = room(x, low ? y0 + h - d - rh : y0 + d, rw, rh, k);
    n.u = u;
    return n;
  };
  put(x0, 0, w, ld, 'living').uent = 1;
  const wet = (/** @type {number} */ d, /** @type {number} */ rh) => {
    const bw = Math.max(0.5, w * (0.34 + R() * 0.08));
    // 浴室靠梯廳（沒有窗），廚房靠外牆
    put(rt ? x0 : x0 + w - bw, d, bw, rh, 'bath');
    put(rt ? x0 + bw : x0, d, w - bw, rh, 'kitchen');
  };
  if (rest > 1.35) {
    const wd = 0.6 + R() * 0.1;
    wet(ld, wd);
    const bd = rest - wd;
    if (w > 1.45) {
      const bw = w * (0.44 + R() * 0.12);
      put(x0, ld + wd, bw, bd, 'bed');
      put(x0 + bw, ld + wd, w - bw, bd, 'bed');
    } else put(x0, ld + wd, w, bd, 'bed');
    return;
  }
  // 淺的戶型：臥室與衛浴並排
  const bw = Math.max(0.5, w * 0.34);
  put(rt ? x0 : x0 + w - bw, ld, bw, rest, 'bath');
  put(rt ? x0 + bw : x0, ld, w - bw, rest, 'bed');
}

/** 梯廳式公寓：樓梯與電梯在中間，左右各一戶（雙拼）或前後左右四戶 @param {any} D @param {boolean} four */
function tacLayPoint(D, four) {
  const { K, two, R, L, SW, add, room, ev } = D;
  const cw = SW + TAC_EV_W * Math.max(1, ev) + 0.03,
    sd = 0.95,
    wl = Math.min(2.1, 1.25 + K * 0.16 + R() * 0.25),
    wr = Math.min(2.1, 1.25 + K * 0.16 + R() * 0.25),
    H = four ? 3.5 + R() * 0.4 : 2.75 + R() * 0.35,
    x1 = wl + cw;
  L.GH = H;
  L.GW = x1 + wr;
  L.nm = four ? '一層四戶梯廳' : '雙拼梯廳公寓';
  add({ ty: 'stair', gx: wl, gy: 0, gw: SW, gh: sd });
  if (ev) {
    tacLayShaft(D, wl + SW, sd - TAC_EV_D, cw - SW, TAC_EV_D, ev);
    room(wl + SW, 0, cw - SW, sd - TAC_EV_D, 'mech');
  } else room(wl + SW, 0, cw - SW, sd, 'store');
  if (two) {
    const hy = H - sd;
    add({ ty: 'hall', gx: wl, gy: sd, gw: cw, gh: hy - sd });
    add({ ty: 'stair', gx: wl, gy: hy, gw: SW, gh: sd });
    add({ ty: 'hall', gx: wl + SW, gy: hy, gw: cw - SW, gh: sd, lob: 1 });
  } else add({ ty: 'hall', gx: wl, gy: sd, gw: cw, gh: H - sd, lob: 1 });
  if (four) {
    const m = H / 2,
      ld = m - sd + 0.02; // 客廳貼著梯廳
    for (const [x, w, rt] of /** @type {Array<[number, number, boolean]>} */ ([
      [0, wl, false],
      [x1, wr, true],
    ])) {
      tacLayFlat(D, x, w, 0, m, true, Math.max(0.78, ld), rt);
      tacLayFlat(D, x, w, m, H - m, false, Math.max(0.78, ld), rt);
    }
    return;
  }
  // 雙拼：客廳朝巷子，雙梯時往裡面讓到碰得到梯廳
  const ld = two ? Math.max(1, sd + 0.32) : 0.95 + R() * 0.2;
  tacLayFlat(D, 0, wl, 0, H, true, ld, false);
  tacLayFlat(D, x1, wr, 0, H, true, ld, true);
}

/** 核心筒：樓梯、電梯、廁所與機房集中在中央，環狀走廊外圍是辦公室或住戶 @param {any} D */
function tacLayCoreTower(D) {
  const { two, R, L, SW, unit, add, room, fillBand, cuts, hallRow, ev } = D;
  const rd = 0.82 + R() * 0.12,
    ch = 0.44,
    cH = 0.98,
    n = Math.max(1, ev),
    ew = TAC_EV_W * n,
    wc = 0.55 + R() * 0.1,
    H = 2 * (rd + ch) + cH,
    x0 = rd + ch,
    y0 = rd + ch,
    cW = SW * 2 + ew + wc,
    W = 2 * (rd + ch) + cW;
  L.GH = H;
  L.GW = W;
  L.nm = '中央核心筒';
  add({ ty: 'stair', gx: x0, gy: y0, gw: SW, gh: cH });
  const xe = x0 + SW;
  if (ev) {
    tacLayShaft(D, xe, y0, ew, TAC_EV_D, ev);
    room(xe, y0 + TAC_EV_D, ew, cH - TAC_EV_D, 'mech');
  } else room(xe, y0, ew, cH, 'store');
  room(xe + ew, y0, wc, cH, 'bath');
  if (two) add({ ty: 'stair', gx: xe + ew + wc, gy: y0, gw: SW, gh: cH });
  else room(xe + ew + wc, y0, SW, cH, 'store');
  // 環狀走廊
  hallRow(rd, W - rd, 0.95, 1.45, rd, ch);
  hallRow(rd, W - rd, 0.95, 1.45, H - rd - ch, ch);
  add({ ty: 'hall', gx: rd, gy: y0, gw: ch, gh: cH });
  add({ ty: 'hall', gx: W - rd - ch, gy: y0, gw: ch, gh: cH });
  // 大門：一條短廊從環狀走廊通到外牆
  const lx = rd + (W - 2 * rd) * (0.35 + R() * 0.2),
    lw = 0.56;
  add({ ty: 'hall', gx: lx, gy: H - rd, gw: lw, gh: rd, lob: 1 });
  fillBand(rd, W - rd, 0, rd, false, unit, false);
  fillBand(rd, lx, H - rd, H, true, unit, false);
  fillBand(lx + lw, W - rd, H - rd, H, true, unit, false);
  for (const x of [0, W - rd]) {
    const ys = cuts(0, H, 0.75, 1.2);
    for (let i = 0; i < ys.length - 1; i++) room(x, ys[i], rd, ys[i + 1] - ys[i], unit ? 'bed' : undefined);
  }
}

/** U 型：一條主廊兩個翼區圍著中庭，樓梯在翼區盡頭（宿舍、學校、醫院常見） @param {any} D */
function tacLayU(D) {
  const { K, two, R, L, SW, unit, add, room, cuts, fillBand, hallRow } = D;
  const rd = 0.84 + R() * 0.1,
    ch = 0.5,
    y1 = rd + ch,
    H = 3.3 + R() * 0.4,
    W = 2 * (rd + ch) + Math.max(1.1, K * 0.5 + R() * 0.3),
    xr = W - rd - ch;
  L.GH = H;
  L.GW = W;
  L.nm = 'U 型中庭格局';
  L.ct = 1;
  add({ ty: 'stair', gx: rd - 0.1, gy: H - SW, gw: ch + 0.1, gh: SW });
  if (two) add({ ty: 'stair', gx: xr, gy: H - SW, gw: ch + 0.1, gh: SW });
  hallRow(0, W, 0.95, 1.45, rd, ch);
  add({ ty: 'hall', gx: rd, gy: y1, gw: ch, gh: H - SW - y1 });
  add({ ty: 'hall', gx: xr, gy: y1, gw: ch, gh: (two ? H - SW : H) - y1, lob: two ? 0 : 1 });
  Object.assign(room(rd + ch, y1, xr - rd - ch, H - y1, 'court'), { court: 1, darkRm: 1 });
  fillBand(0, W, 0, rd, false, unit, false);
  // 翼區外側的房間；樓梯比走廊寬一點，旁邊那間跟著縮
  for (const e of [0, 1]) {
    const ys = cuts(y1, H - SW, 0.7, 1.15);
    for (let i = 0; i < ys.length - 1; i++) room(e ? W - rd : 0, ys[i], rd, ys[i + 1] - ys[i]);
    if (!e) room(0, H - SW, rd - 0.1, SW, 'store');
    else if (two) room(W - rd + 0.1, H - SW, rd - 0.1, SW, 'store');
    else room(W - rd, H - SW, rd, SW, 'store');
  }
}

/** 天井街屋：前店後宅，中段樓梯後面有一座採光天井，過水廊通到後面的廚房與臥室 @param {any} D */
function tacLayHouseWell(D) {
  const { R, L, SW, add, room } = D;
  L.GW = SW + 1.35;
  L.GH = 4.75;
  L.hv = 'well';
  L.nm = '天井街屋';
  const y0 = 1.2 + R() * 0.1,
    y1 = y0 + 0.95,
    y2 = y1 + 0.75,
    y3 = y2 + 0.8,
    wx = L.GW - 0.5;
  add({ ty: 'stair', gx: 0, gy: y0, gw: SW, gh: y1 - y0 });
  add({ ty: 'hall', gx: SW, gy: y0, gw: L.GW - SW, gh: y1 - y0 });
  room(0, 0, L.GW, y0, 'living');
  room(0, y1, wx, y2 - y1, 'court').court = 1;
  add({ ty: 'hall', gx: wx, gy: y1, gw: 0.5, gh: y2 - y1 });
  const bw = 0.62 + R() * 0.1;
  room(0, y2, bw, y3 - y2, 'bath');
  room(bw, y2, L.GW - bw, y3 - y2, 'kitchen');
  room(0, y3, L.GW, L.GH - y3, 'bed');
}

/** 中央梯透天：樓梯在正中間，前後左右都是房間（邊間、雙併別墅常見） @param {any} D */
function tacLayHouseMid(D) {
  const { R, L, SW, add, room } = D;
  const wl = 1.05 + R() * 0.2,
    wr = 1.0 + R() * 0.2,
    x1 = wl + SW,
    ym = 1.3 + R() * 0.15;
  L.GW = x1 + wr;
  L.GH = 2.95;
  L.hv = 'mid';
  L.nm = '中央梯透天';
  add({ ty: 'stair', gx: wl, gy: 1.12, gw: SW, gh: 0.95 });
  room(wl, 0, SW, 0.62, 'bath');
  add({ ty: 'hall', gx: wl, gy: 0.62, gw: SW, gh: 0.5 });
  add({ ty: 'hall', gx: wl, gy: 2.07, gw: SW, gh: L.GH - 2.07 });
  room(0, 0, wl, ym, 'bed');
  room(0, ym, wl, L.GH - ym, 'living');
  room(x1, 0, wr, ym, R() < 0.5 ? 'kitchen' : 'bed');
  room(x1, ym, wr, L.GH - ym, R() < 0.5 ? 'kitchen' : 'living');
}

/** 環形賣場：中央挑空，走道繞一圈，外圈是專櫃；兩端各一座樓梯 @param {any} D */
function tacLayMall(D) {
  const { K, R, L, SW, add, room, cuts, core, hallRow } = D;
  const rd = 0.82 + R() * 0.1,
    aw = 0.42,
    H = 3.2 + R() * 0.25,
    we = SW + Math.max(3.3, K * 1.15),
    y1 = rd + aw,
    y2 = H - rd - aw,
    sy = H / 2 - 0.4;
  L.GH = H;
  L.cv = 'mall';
  L.nm = '環形挑空賣場';
  core(0, 0, H, sy, 0.8);
  hallRow(SW, we, 0.95, 1.5, rd, aw);
  hallRow(SW, we, 0.95, 1.5, y2, aw);
  add({ ty: 'hall', gx: SW, gy: y1, gw: aw, gh: y2 - y1 });
  add({ ty: 'hall', gx: we - aw, gy: y1, gw: aw, gh: y2 - y1 });
  // 中央：挑空兩側各留一座島櫃
  const iw = 0.6,
    a0 = SW + aw,
    a1 = we - aw;
  room(a0, y1, iw, y2 - y1);
  add({ ty: 'hall', gx: a0 + iw, gy: y1, gw: a1 - a0 - 2 * iw, gh: y2 - y1, atr: 1 });
  room(a1 - iw, y1, iw, y2 - y1);
  for (const y of [0, H - rd]) {
    const xs = cuts(SW, we, 0.8, 1.35);
    for (let i = 0; i < xs.length - 1; i++) room(xs[i], y, xs[i + 1] - xs[i], rd);
  }
  L.GW = we;
  core(we, 0, H, sy, 0.8);
  L.GW += SW;
}

/** L 型廠房：兩翼生產區包著露天卸貨場，轉角是辦公室 @param {any} D */
function tacLayLPlant(D) {
  const { K, kind, R, L, SW, kinds, room, cuts, core } = D;
  const H = 3.3 + R() * 0.3,
    we = SW + K * 1.2,
    d = 1.35 + R() * 0.2,
    wing = 1.35 + R() * 0.25,
    sy = Math.max(0.3, d / 2 - 0.1);
  L.GH = H;
  L.GW = we;
  L.cv = 'lplant';
  L.nm = 'L 型廠房';
  L.ct = 1;
  core(0, 0, H, sy, 0.8);
  const big = kind === 'warehouse' ? 'rack' : 'machine';
  const xs = cuts(SW + wing, we, 0.95, 1.5);
  const of = room(SW, 0, wing, 0.72, 'office');
  of.ofc = 1;
  room(SW, 0.72, wing, d - 0.72, big).big = 1;
  for (let i = 0; i < xs.length - 1; i++)
    room(xs[i], 0, xs[i + 1] - xs[i], d, i ? kinds[Math.floor(R() * kinds.length)] : big).big = 1;
  const m = d + (H - d) * (0.45 + R() * 0.12);
  room(SW, d, wing, m - d, kinds[Math.floor(R() * kinds.length)]).big = 1;
  room(SW, m, wing, H - m, 'dock').big = 1;
  Object.assign(room(SW + wing, d, we - SW - wing, H - d, 'court'), { court: 1, darkRm: 1 });
}
