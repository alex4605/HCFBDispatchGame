// 開放式樓層版面：十字市場、複合廠辦、大跨距倉儲、走道式廠區、賣場
'use strict';

// 開放式採走道型／十字市場／複合廠辦的機率
const TAC_AISLE = {
  market: 0.35,
  warehouse: 0.45,
  fact: 0.25,
  farmfire: 0.3,
  chemfire: 0.25,
  tinfire: 0.2,
  solarfire: 0.4,
  evfire: 0.25,
};
/** L 型廠房（露天卸貨場）的機率 @type {Record<string, number>} */
const TAC_LPLANT = { fact: 0.2, chemfire: 0.22, warehouse: 0.2, farmfire: 0.15, evfire: 0.2 };
const TAC_FACOFF = { fact: 0.4, chemfire: 0.38, warehouse: 0.28, farmfire: 0.3, evfire: 0.35 };

/** 十字巷弄市場：十字主次通道劃分四象限密集開放攤位島 @param {any} D 見 tacLayBlocks */
function tacLayMarket(D) {
  const { K, R, L, SW, kinds, add, room, cuts, core, hallRow } = D;
  L.GH = 3.0 + R() * 0.3;
  const we = SW + K * 1.15,
    aw = 0.42,
    cy0 = (L.GH - aw) / 2,
    cy1 = cy0 + aw,
    cx0 = SW + (we - SW) * (0.44 + R() * 0.12) - aw / 2,
    cx1 = cx0 + aw;
  L.cv = 'mktcross';
  L.nm = '十字巷弄市場';
  L.GW = we;
  core(0, 0, L.GH, Math.max(0.3, cy0 - 0.15), 0.8);
  hallRow(SW, cx0, 0.8, 1.3, cy0, aw);
  add({ ty: 'hall', gx: cx0, gy: cy0, gw: aw, gh: aw });
  hallRow(cx1, we, 0.8, 1.3, cy0, aw);
  add({ ty: 'hall', gx: cx0, gy: 0, gw: aw, gh: cy0 });
  add({ ty: 'hall', gx: cx0, gy: cy1, gw: aw, gh: L.GH - cy1 });
  const quads = [
    [SW, cx0, 0, cy0],
    [cx1, we, 0, cy0],
    [SW, cx0, cy1, L.GH],
    [cx1, we, cy1, L.GH],
  ];
  quads.forEach(([x0, x1, y0, y1], qi) => {
    const xs = cuts(x0, x1, 0.58, 1.0);
    for (let i = 0; i < xs.length - 1; i++) {
      const k =
        qi === 3 && i === xs.length - 2
          ? 'food'
          : qi === 0 && i === 0 && R() < 0.5
            ? 'store'
            : kinds[Math.floor(R() * kinds.length)];
      room(xs[i], y0, xs[i + 1] - xs[i], y1 - y0, k);
    }
  });
}

/** 複合式廠辦：一側有隔間辦公室／機房／原料庫，另一側高挑開放生產廠區與裝卸碼頭 @param {any} D 見 tacLayBlocks */
function tacLayFacOff(D) {
  const { K, kind, R, L, SW, kinds, room, cuts, core } = D;
  L.GH = 2.8 + R() * 0.35;
  const we = SW + K * 1.25,
    sy = Math.max(0.3, L.GH / 2 - 0.4),
    ow = 1.0 + R() * 0.25,
    h1 = L.GH * 0.4,
    h2 = L.GH * 0.28;
  L.cv = 'facoff';
  L.nm = '複合式廠辦';
  L.GW = we;
  core(0, 0, L.GH, sy, 0.8);
  room(SW, 0, ow, h1, 'office').ofc = 1;
  room(SW, h1, ow * 0.5, h2, 'bath').ofc = 1;
  room(SW + ow * 0.5, h1, ow * 0.5, h2, 'mech').ofc = 1;
  room(SW, h1 + h2, ow, L.GH - h1 - h2, 'office').ofc = 1;
  const x0 = SW + ow,
    bw = we - x0,
    ym = L.GH * 0.64;
  const bs = cuts(x0, we, 1.0, 1.6);
  for (let i = 0; i < bs.length - 1; i++)
    room(bs[i], 0, bs[i + 1] - bs[i], ym, kind === 'warehouse' ? 'rack' : 'machine').big = 1;
  const dk = bw * (0.42 + R() * 0.12);
  room(x0, ym, dk, L.GH - ym, 'dock').big = 1;
  room(x0 + dk, ym, bw - dk, L.GH - ym, kind === 'chemfire' ? 'store' : kinds[Math.floor(R() * kinds.length)]).big = 1;
}

/** 倉儲：一個大倉儲空間（太寬時分成兩區、中間不設門），一角隔出辦公室、廁所與裝卸區 @param {any} D 見 tacLayBlocks */
function tacLayWare(D) {
  const { K, R, L, SW, room, core } = D;
  L.GH = 2.4;
  const we = SW + K * 1.2,
    sy = Math.max(0.3, L.GH / 2 - 0.4),
    ow = 0.9 + R() * 0.3,
    oh = 0.95 + R() * 0.2;
  L.cv = 'grid';
  L.nm = '大跨距倉儲';
  core(0, 0, L.GH, sy, 0.8);
  const of = room(SW, 0, ow, oh, 'office');
  of.ofc = 1;
  const wc = room(SW, oh, ow * 0.5, 0.5, 'bath');
  wc.ofc = 1;
  room(SW + ow * 0.5, oh, ow * 0.5, 0.5, 'office').ofc = 1;
  room(SW, oh + 0.5, ow, L.GH - oh - 0.5, 'dock');
  const x0 = SW + ow,
    bw = we - x0;
  if (bw > 3.2) {
    const m = x0 + bw * (0.45 + R() * 0.1);
    room(x0, 0, m - x0, L.GH, 'ware').big = 1;
    room(m, 0, we - m, L.GH, 'ware').big = 1;
  } else room(x0, 0, bw, L.GH, 'ware').big = 1;
  L.GW = we;
  L.ware = 1;
}

/** 走道型：一到兩條貫穿的走道，兩側一排排攤位、貨架或機台 @param {any} D 見 tacLayBlocks */
function tacLayAisle(D) {
  const { K, R, L, SW, kinds, room, cuts, core, hallRow } = D;
  L.GH = 2.4 + R() * 0.4;
  const we = SW + K * 1.2,
    na = R() < 0.5 ? 1 : 2,
    aw = 0.36,
    rh = (L.GH - na * aw) / (na + 1),
    sy = Math.max(0.3, Math.min(L.GH - 1.1, L.GH / 2 - 0.4));
  L.cv = 'aisle';
  L.nm = '走道式廠區';
  core(0, 0, L.GH, sy, 0.8);
  // 分租小廠房：每一格都有自己的隔牆與門
  const cell = (D.kind === 'fact' || D.kind === 'warehouse' || D.kind === 'chemfire') && R() < 0.5;
  if (cell) L.nm = '分租隔間廠房';
  let y = 0;
  for (let b = 0; b <= na; b++) {
    const xs = cuts(SW, we, 0.55, 1.1);
    for (let i = 0; i < xs.length - 1; i++)
      room(xs[i], y, xs[i + 1] - xs[i], rh, kinds[Math.floor(R() * kinds.length)]).walled = cell ? 1 : 0;
    y += rh;
    if (b < na) {
      hallRow(SW, we, 0.9, 1.4, y, aw);
      y += aw;
    }
  }
  L.GW = we;
}

/** 賣場／廠區：寬窄不一的兩排相通區塊，偶有隔出的小房間；百貨東側另有樓梯 @param {any} D 見 tacLayBlocks */
function tacLayGrid(D) {
  const { T, K, R, L, SW, add, room, cuts, core } = D;
  L.GH = 2.4;
  const we = SW + K * 1.2,
    ym = 0.85 + R() * 0.7,
    sy = Math.max(0.3, Math.min(L.GH - 1.1, ym - 0.4));
  L.cv = 'grid';
  L.nm = T.st === 2 ? '百貨挑空賣場' : '開放式廠區';
  core(0, 0, L.GH, sy, 0.8);
  const xs = cuts(SW, we, 0.85, 1.5);
  for (let i = 0; i < xs.length - 1; i++) {
    const w = xs[i + 1] - xs[i];
    if (R() < 0.22 && w > 1) {
      const sy2 = R() < 0.5;
      room(xs[i], 0, w / 2, ym, sy2 ? 'store' : 'office');
      room(xs[i] + w / 2, 0, w / 2, ym, 'store');
    } else room(xs[i], 0, w, ym);
    if (T.st === 2 && i === Math.floor((xs.length - 1) / 2) && xs.length > 3)
      add({ ty: 'hall', gx: xs[i], gy: ym, gw: w, gh: L.GH - ym, atr: 1 });
    else if (!L.ct && T.st !== 2 && i > 0 && i < xs.length - 2 && R() < 0.22) {
      L.ct = 1;
      // 廠房、倉庫的露天處是停貨車的卸貨場，不是種樹的天井
      room(xs[i], ym, w, L.GH - ym, TAC_WALLK[D.kind] === 'plant' ? 'yard' : 'court').court = 1;
    } else room(xs[i], ym, w, L.GH - ym);
  }
  L.GW = we;
  if (T.st === 2) {
    core(we, 0, L.GH, sy, 0.8);
    L.GW += SW;
  }
}

/** 開放式：依用途與機率挑一種 @param {any} D 見 tacLayBlocks */
function tacLayOpen(D) {
  const { T, R, kind } = D;
  const pub = kind === 'lonewolf' || kind === 'terror'; // 車站、百貨、市集：多一點環形與十字動線
  if (pub && R() < 0.35) return tacLayMall(D);
  if (pub && R() < 0.3) return tacLayMarket(D);
  if (T.st !== 2 && ((kind === 'market' && R() < 0.55) || (kind === 'tinfire' && R() < 0.25))) tacLayMarket(D);
  else if (T.st === 2 && R() < 0.5) tacLayMall(D);
  else if (T.st !== 2 && R() < (TAC_LPLANT[kind] || 0)) tacLayLPlant(D);
  else if (T.st !== 2 && R() < (TAC_FACOFF[kind] || 0)) tacLayFacOff(D);
  else if ((kind === 'warehouse' || kind === 'cargo') && R() < 0.6) tacLayWare(D);
  else if (T.st !== 2 && R() < (TAC_AISLE[kind] || 0)) tacLayAisle(D);
  else tacLayGrid(D);
}
