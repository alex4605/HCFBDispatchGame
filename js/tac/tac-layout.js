// 戰術指揮：建物版面產生（房間、走廊、樓梯、門窗、開放式與走道型、單元式）
'use strict';
function tacPickV(kind) {
  const w = TAC_CVW[kind] || { end: 1 };
  let r = rng() * Object.values(w).reduce((a, b) => a + b, 0);
  for (const k in w) {
    r -= w[k];
    if (r <= 0) return k;
  }
  return 'end';
}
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
const TAC_FACOFF = { fact: 0.4, chemfire: 0.38, warehouse: 0.28, farmfire: 0.3, evfire: 0.35 };
function tacLayout(T, K, kind, two) {
  const R = rng,
    N = [],
    L = { N, door: {}, ent: {} },
    SW = 0.6,
    unit = (T.unit || TAC_UNIT[kind]) && T.lay === 'corridor';
  let nu = 0;
  const add = (o) => {
    o.c = N.length;
    o.nb = [];
    o.wl = [];
    N.push(o);
    return o;
  };
  const kinds = T.kinds || TAC_KINDS[kind] || ['bed'];
  const room = (gx, gy, gw, gh, k) => {
    const small = Math.min(gw, gh) < 0.75 || gw * gh < 0.55;
    return add({
      ty: 'room',
      gx,
      gy,
      gw,
      gh,
      kind:
        k ||
        (small
          ? T.lay === 'open'
            ? R() < 0.5
              ? 'office'
              : 'store'
            : R() < 0.5
              ? 'bath'
              : 'store'
          : kinds[Math.floor(R() * kinds.length)]),
      small,
    });
  };
  // 把 [a,b] 隨機切成寬 lo~hi 的段落，尾段太短就併入前一段
  const cuts = (a, b, lo, hi) => {
    const r = [a];
    let x = a;
    while (b - x > hi) {
      const w = lo + R() * (hi - lo);
      if (b - x - w < lo) break;
      x += w;
      r.push(x);
    }
    r.push(b);
    return r;
  };
  // 樓梯核：樓梯間只佔一小塊，同一條邊的其餘空間是門廳走廊
  // （先加樓梯間：第一座樓梯一定是節點 0，其他程式以此當主樓梯）
  const core = (x, ya, yb, sy, sh) => {
    add({ ty: 'stair', gx: x, gy: sy, gw: SW, gh: sh });
    if (sy - ya > 0.2) add({ ty: 'hall', gx: x, gy: ya, gw: SW, gh: sy - ya });
    if (yb - sy - sh > 0.2) add({ ty: 'hall', gx: x, gy: sy + sh, gw: SW, gh: yb - sy - sh });
  };
  // 走廊式的樓梯核：樓梯間在門廳一側（北或南），入口進門廳直通走廊，樓梯不擋在門口
  const coreL = (x, y0, y1, top) => {
    if (top) {
      add({ ty: 'stair', gx: x, gy: 0, gw: SW, gh: y0 });
      add({ ty: 'hall', gx: x, gy: y0, gw: SW, gh: L.GH - y0, lob: 1 });
    } else {
      add({ ty: 'stair', gx: x, gy: y1, gw: SW, gh: L.GH - y1 });
      add({ ty: 'hall', gx: x, gy: 0, gw: SW, gh: y1, lob: 1 });
    }
  };
  // 一戶住宅（客廳玄關＋臥室廚房衛浴）；用於一般走廊、回字型、十字型與 L 型
  const mkUnit = (g, ya, yb, nearTop) => {
    const u = nu++;
    if (yb - ya > 1.55) {
      const fd = 0.85 + R() * 0.25,
        fy = nearTop ? ya : yb - fd,
        by0 = nearTop ? ya + fd : ya,
        by1 = nearTop ? yb : yb - fd,
        x0 = g[0][0],
        x1 = g[g.length - 1][0] + g[g.length - 1][1];
      const lv = room(x0, fy, x1 - x0, fd, 'living');
      lv.u = u;
      lv.uent = 1;
      let kit = 0;
      g.forEach((x) => {
        const k = x[1] < 0.62 ? 'bath' : !kit && R() < 0.5 ? ((kit = 1), 'kitchen') : 'bed';
        const n = room(x[0], by0, x[1], by1 - by0, k);
        n.u = u;
      });
      return;
    }
    const wi = g.reduce((a, x, j) => (x[1] > g[a][1] ? j : a), 0);
    let kit = 0;
    g.forEach((x, j) => {
      let k;
      if (j === wi) k = 'living';
      else if (x[1] < 0.62) k = 'bath';
      else if (!kit && R() < 0.6) {
        k = 'kitchen';
        kit = 1;
      } else k = 'bed';
      const n = room(x[0], ya, x[1], yb - ya, k);
      n.u = u;
      if (j === wi) n.uent = 1;
    });
  };
  const fillBand = (x0, x1, ya, yb, nearTop, allowUnit, allowCt) => {
    if (x1 - x0 < 0.35 || yb - ya < 0.3) return;
    if (!allowUnit) {
      const cs = cuts(x0, x1, 0.6, 1.35);
      for (let i = 0; i < cs.length - 1; i++) {
        const w = cs[i + 1] - cs[i];
        if (yb - ya > 1.6 && R() < 0.5) {
          const fd = (yb - ya) * (0.45 + R() * 0.15);
          if (nearTop) {
            room(cs[i], ya, w, fd);
            room(cs[i], ya + fd, w, yb - ya - fd);
          } else {
            room(cs[i], yb - fd, w, fd);
            room(cs[i], ya, w, yb - ya - fd);
          }
        } else if (allowCt && L.wc && !L.ct && i > 0 && i < cs.length - 2 && w >= 0.8) {
          L.ct = 1;
          room(cs[i], ya, w, yb - ya, 'court').court = 1;
        } else room(cs[i], ya, w, yb - ya);
      }
      return;
    }
    const cs = cuts(x0, x1, 0.5, 1.05),
      rs = [];
    for (let i = 0; i < cs.length - 1; i++) rs.push([cs[i], cs[i + 1] - cs[i]]);
    const gs = [];
    for (let i = 0; i < rs.length;) {
      let k = rs.length - i <= 3 ? rs.length - i : R() < 0.5 ? 2 : 3;
      if (rs.length - i - k === 1) k--;
      gs.push(rs.slice(i, i + k));
      i += k;
    }
    for (const g of gs) mkUnit(g, ya, yb, nearTop);
  };
  if (T.lay === 'yard') tacYardLay(T, K, L, add, room, cuts, R);
  else if (T.lay === 'house') {
    const hv = R();
    if (hv < 0.26) {
      // 長條街屋：前廳／1F 店面臨街、中段樓梯與走道、後段廚房浴室、最後是後間
      L.GW = SW + 1.25;
      L.GH = 4.2;
      L.hv = 'deep';
      L.nm = '長條街屋';
      L.canShop = 1;
      add({ ty: 'stair', gx: 0, gy: 1.3, gw: SW, gh: 0.95 });
      add({ ty: 'hall', gx: SW, gy: 1.3, gw: L.GW - SW, gh: 0.95 });
      room(0, 0, L.GW, 1.3, 'living');
      const kw = L.GW * (0.5 + R() * 0.1);
      room(0, 2.25, kw, 0.9, 'kitchen');
      room(kw, 2.25, L.GW - kw, 0.9, 'bath');
      room(0, 3.15, L.GW, L.GH - 3.15, 'bed');
    } else if (hv < 0.52) {
      // 雙拼大透天（寬面騎樓店住合一常見）：前排雙廳／店面、中段樓梯廚衛、後排雙房
      L.GW = SW + 2.35;
      L.GH = 3.2;
      L.hv = 'wide';
      L.nm = '寬面透天';
      L.canShop = 1;
      const y0 = 0.95 + R() * 0.18,
        y1 = y0 + 0.95,
        hw = 0.48;
      add({ ty: 'stair', gx: 0, gy: y0, gw: SW, gh: y1 - y0 });
      add({ ty: 'hall', gx: SW, gy: y0, gw: hw, gh: y1 - y0 });
      const m1 = SW + 0.85 + R() * 0.25;
      room(0, 0, m1, y0, 'bed');
      room(m1, 0, L.GW - m1, y0, 'bed');
      const kw = 0.78 + R() * 0.2,
        r1 = L.GW - SW - hw - kw;
      room(SW + hw, y0, kw, y1 - y0, 'kitchen');
      room(SW + hw + kw, y0, r1, y1 - y0, 'bath');
      const fsplit = L.GW * (0.48 + R() * 0.1);
      room(0, y1, fsplit, L.GH - y1, 'living');
      room(fsplit, y1, L.GW - fsplit, L.GH - y1, 'living');
    } else if (hv < 0.72) {
      // 透天隔間套房（頂加／分租雅房常見）：窄長折角走道＋高密度輕隔間套房
      L.GW = SW + 2.1;
      L.GH = 3.4;
      L.hv = 'studio_house';
      L.nm = '透天分租套房';
      L.thinW = 1;
      L.canShop = 1;
      const ch = 0.42,
        y0 = 0.82,
        y1 = y0 + ch,
        y2 = 2.38,
        mid = SW + 0.95;
      add({ ty: 'stair', gx: 0, gy: y0, gw: SW, gh: 1.05 });
      add({ ty: 'hall', gx: 0, gy: y0 + 1.05, gw: SW, gh: y2 - (y0 + 1.05) });
      add({ ty: 'hall', gx: SW, gy: y0, gw: L.GW - SW, gh: ch });
      add({ ty: 'hall', gx: mid, gy: y1, gw: ch, gh: y2 - y1 });
      room(0, 0, SW, y0, 'bath');
      const nt = cuts(SW, L.GW, 0.62, 0.88);
      for (let i = 0; i < nt.length - 1; i++) room(nt[i], 0, nt[i + 1] - nt[i], y0, 'bed');
      room(SW, y1, mid - SW, (y2 - y1) * 0.52, 'bed').darkRm = 1;
      room(SW, y1 + (y2 - y1) * 0.52, mid - SW, (y2 - y1) * 0.48, 'bed').darkRm = 1;
      const ew = L.GW - (mid + ch);
      room(mid + ch, y1, ew, (y2 - y1) * 0.5, 'bed');
      room(mid + ch, y1 + (y2 - y1) * 0.5, ew, (y2 - y1) * 0.5, 'bed');
      const fw = L.GW * (0.52 + R() * 0.1);
      room(0, y2, fw, L.GH - y2, 'living');
      room(fw, y2, L.GW - fw, L.GH - y2, 'kitchen');
    } else {
      // 獨棟透天：一側樓梯，中段小走道串起前廳、後間、廚房、浴室
      L.GW = SW + 1.8;
      L.GH = 3;
      L.hv = 'std';
      L.nm = '獨棟透天';
      L.canShop = 1;
      const hw = 0.45,
        y0 = 0.9 + R() * 0.25,
        y1 = y0 + 0.95;
      add({ ty: 'stair', gx: 0, gy: y0, gw: SW, gh: y1 - y0 });
      add({ ty: 'hall', gx: SW, gy: y0, gw: hw, gh: y1 - y0 });
      room(0, 0, SW, y0, R() < 0.5 ? 'store' : 'bath');
      const bk = R() < 0.5 ? [SW, L.GW] : [SW, SW + 0.75 + R() * 0.35, L.GW];
      for (let i = 0; i < bk.length - 1; i++) room(bk[i], 0, bk[i + 1] - bk[i], y0, 'bed');
      const kw = 0.7 + R() * 0.25,
        rest = L.GW - SW - hw - kw,
        mid = /** @type {Array<[string,number]>} */ (
          R() < 0.5
            ? [
                ['kitchen', kw],
                ['bath', rest],
              ]
            : [
                ['bath', rest],
                ['kitchen', kw],
              ]
        );
      let x = SW + hw;
      for (const m of mid) {
        room(x, y0, m[1], y1 - y0, m[0]);
        x += m[1];
      }
      if (R() < 0.4) {
        const w = 0.5 + R() * 0.2;
        room(0, y1, L.GW - w, 3 - y1, 'living');
        room(L.GW - w, y1, w, 3 - y1, 'store');
      } else room(0, y1, L.GW, 3 - y1, 'living');
    }
  } else if (
    T.lay === 'open' &&
    T.st !== 2 &&
    ((kind === 'market' && R() < 0.55) || (kind === 'tinfire' && R() < 0.25))
  ) {
    // 十字巷弄市場：十字主次通道劃分四象限密集開放攤位島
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
    const hl = cuts(SW, cx0, 0.8, 1.3);
    for (let i = 0; i < hl.length - 1; i++) add({ ty: 'hall', gx: hl[i], gy: cy0, gw: hl[i + 1] - hl[i], gh: aw });
    add({ ty: 'hall', gx: cx0, gy: cy0, gw: aw, gh: aw, hub: 1 });
    const hr = cuts(cx1, we, 0.8, 1.3);
    for (let i = 0; i < hr.length - 1; i++) add({ ty: 'hall', gx: hr[i], gy: cy0, gw: hr[i + 1] - hr[i], gh: aw });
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
  } else if (T.lay === 'open' && T.st !== 2 && R() < (TAC_FACOFF[kind] || 0)) {
    // 複合式廠辦：一側有隔間辦公室／機房／原料庫，另一側高挑開放生產廠區與裝卸碼頭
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
    room(x0 + dk, ym, bw - dk, L.GH - ym, kind === 'chemfire' ? 'store' : kinds[Math.floor(R() * kinds.length)]).big =
      1;
  } else if (T.lay === 'open' && (kind === 'warehouse' || kind === 'cargo') && R() < 0.6) {
    // 倉儲：一個大倉儲空間（太寬時分成兩區、中間不設門），一角隔出辦公室、廁所與裝卸區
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
  } else if (T.lay === 'open' && T.st !== 2 && R() < (TAC_AISLE[kind] || 0)) {
    // 走道型：一到兩條貫穿的走道，兩側一排排攤位、貨架或機台
    L.GH = 2.4 + R() * 0.4;
    const we = SW + K * 1.2,
      na = R() < 0.5 ? 1 : 2,
      aw = 0.36,
      rh = (L.GH - na * aw) / (na + 1),
      sy = Math.max(0.3, Math.min(L.GH - 1.1, L.GH / 2 - 0.4));
    L.cv = 'aisle';
    L.nm = '走道式廠區';
    core(0, 0, L.GH, sy, 0.8);
    let y = 0;
    for (let b = 0; b <= na; b++) {
      const xs = cuts(SW, we, 0.55, 1.1);
      for (let i = 0; i < xs.length - 1; i++)
        room(xs[i], y, xs[i + 1] - xs[i], rh, kinds[Math.floor(R() * kinds.length)]);
      y += rh;
      if (b < na) {
        const hs = cuts(SW, we, 0.9, 1.4);
        for (let i = 0; i < hs.length - 1; i++) add({ ty: 'hall', gx: hs[i], gy: y, gw: hs[i + 1] - hs[i], gh: aw });
        y += aw;
      }
    }
    L.GW = we;
  } else if (T.lay === 'open') {
    // 賣場／廠區：寬窄不一的兩排相通區塊，偶有隔出的小房間；百貨東側另有樓梯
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
        room(xs[i], ym, w, L.GH - ym, 'court').court = 1;
      } else room(xs[i], ym, w, L.GH - ym);
    }
    L.GW = we;
    if (T.st === 2) {
      core(we, 0, L.GH, sy, 0.8);
      L.GW += SW;
    }
  } else {
    // 走廊式：端部梯、中央梯廳、單邊外廊、分租套房（曲折窄廊＋暗房）、回字中庭、十字／T 型、L 型
    const cv = T.cv || tacPickV(kind);
    L.cv = cv;
    if (cv === 'studio') {
      // 台灣分租套房／隔間雅房：Z 型狗腿窄廊＋輕隔間小套房＋無窗暗房
      const H = 3.15 + R() * 0.35;
      L.GH = H;
      const ch = 0.44,
        yA = 0.84 + R() * 0.1,
        yB = H - 0.86 - ch - R() * 0.08;
      L.GW = SW + Math.max(2.7, K * 0.95);
      const midX = SW + (L.GW - SW) * (0.46 + R() * 0.08),
        mw = 0.44;
      L.thinW = 1;
      L.nm = '分租隔間套房';
      coreL(0, yA, yA + ch, R() < 0.5);
      const h1 = cuts(SW, midX, 0.85, 1.25);
      for (let i = 0; i < h1.length - 1; i++) add({ ty: 'hall', gx: h1[i], gy: yA, gw: h1[i + 1] - h1[i], gh: ch });
      add({ ty: 'hall', gx: midX, gy: yA, gw: mw, gh: yB + ch - yA });
      const h2 = cuts(midX + mw, L.GW, 0.85, 1.25);
      for (let i = 0; i < h2.length - 1; i++) add({ ty: 'hall', gx: h2[i], gy: yB, gw: h2[i + 1] - h2[i], gh: ch });
      const stRm = (x0, y0, w, h, dk) => {
        const r2 = room(x0, y0, w, h, Math.min(w, h) < 0.55 && R() < 0.3 ? 'bath' : 'bed');
        if (dk) r2.darkRm = 1;
        return r2;
      };
      const nw = cuts(SW, midX + mw, 0.58, 0.86);
      for (let i = 0; i < nw.length - 1; i++) stRm(nw[i], 0, nw[i + 1] - nw[i], yA, 0);
      const dkw = 0.68;
      if (midX - SW > dkw + 0.55) {
        const sw = cuts(SW, midX - dkw, 0.58, 0.9);
        for (let i = 0; i < sw.length - 1; i++) stRm(sw[i], yA + ch, sw[i + 1] - sw[i], H - (yA + ch), 0);
        stRm(midX - dkw, yA + ch, dkw, yB - (yA + ch), 1);
        stRm(midX - dkw, yB, dkw, H - yB, 0);
      } else {
        const sw = cuts(SW, midX, 0.58, 0.9);
        for (let i = 0; i < sw.length - 1; i++) stRm(sw[i], yA + ch, sw[i + 1] - sw[i], H - (yA + ch), 0);
      }
      if (L.GW - (midX + mw) > dkw + 0.55) {
        stRm(midX + mw, 0, dkw, yA + ch, 0);
        stRm(midX + mw, yA + ch, dkw, yB - (yA + ch), 1);
        const ne = cuts(midX + mw + dkw, L.GW, 0.58, 0.9);
        for (let i = 0; i < ne.length - 1; i++) stRm(ne[i], 0, ne[i + 1] - ne[i], yB, 0);
      } else {
        const ne = cuts(midX + mw, L.GW, 0.58, 0.9);
        for (let i = 0; i < ne.length - 1; i++) stRm(ne[i], 0, ne[i + 1] - ne[i], yB, 0);
      }
      const se = cuts(midX, L.GW, 0.58, 0.86);
      for (let i = 0; i < se.length - 1; i++) stRm(se[i], yB + ch, se[i + 1] - se[i], H - (yB + ch), 0);
      if (two) {
        coreL(L.GW, yB, yB + ch, R() < 0.5);
        L.GW += SW;
      }
    } else if (cv === 'ring') {
      // 回字型／中庭環繞格局：中央天井或挑空中庭＋四面環繞走廊＋外圈隔間
      const H = 3.45 + R() * 0.35;
      L.GH = H;
      const rd = 0.82 + R() * 0.1,
        ch = 0.46,
        y1 = rd,
        y2 = rd + ch,
        y3 = H - rd - ch,
        y4 = H - rd;
      const rw = Math.max(2.9, K * 1.02),
        xEnd = SW + rw,
        useAtr = kind === 'skyscraper' || kind === 'deptfire' || (kind === 'hifire' && R() < 0.35);
      L.nm = useAtr ? '中庭挑空回字型' : '回字型天井格局';
      L.ct = 1;
      add({ ty: 'stair', gx: 0, gy: y2, gw: SW, gh: y3 - y2 });
      add({ ty: 'hall', gx: 0, gy: y1, gw: SW, gh: ch, lob: 1 });
      add({ ty: 'hall', gx: 0, gy: y3, gw: SW, gh: ch, lob: 1 });
      const nh = cuts(SW, xEnd, 0.95, 1.45);
      for (let i = 0; i < nh.length - 1; i++) add({ ty: 'hall', gx: nh[i], gy: y1, gw: nh[i + 1] - nh[i], gh: ch });
      const sh2 = cuts(SW, xEnd, 0.95, 1.45);
      for (let i = 0; i < sh2.length - 1; i++) add({ ty: 'hall', gx: sh2[i], gy: y3, gw: sh2[i + 1] - sh2[i], gh: ch });
      add({ ty: 'hall', gx: SW, gy: y2, gw: ch, gh: y3 - y2 });
      add({ ty: 'hall', gx: xEnd - ch, gy: y2, gw: ch, gh: y3 - y2 });
      if (useAtr) add({ ty: 'hall', gx: SW + ch, gy: y2, gw: rw - 2 * ch, gh: y3 - y2, atr: 1 });
      else room(SW + ch, y2, rw - 2 * ch, y3 - y2, 'court').court = 1;
      fillBand(0, xEnd, 0, y1, false, unit, false);
      fillBand(0, xEnd, y4, H, true, unit, false);
      if (two) {
        add({ ty: 'stair', gx: xEnd, gy: y2, gw: SW, gh: y3 - y2 });
        add({ ty: 'hall', gx: xEnd, gy: y1, gw: SW, gh: ch, lob: 1 });
        add({ ty: 'hall', gx: xEnd, gy: y3, gw: SW, gh: ch, lob: 1 });
        room(xEnd, 0, SW, y1);
        room(xEnd, y4, SW, H - y4);
        L.GW = xEnd + SW;
      } else {
        const ew = 0.82,
          ys = cuts(0, H, 0.72, 1.15);
        for (let i = 0; i < ys.length - 1; i++) room(xEnd, ys[i], ew, ys[i + 1] - ys[i]);
        L.GW = xEnd + ew;
      }
    } else if (cv === 'cross') {
      // 十字型／T 型走廊（醫院護理站放射、大型商辦、養護機構）
      const H = 3.4 + R() * 0.35;
      L.GH = H;
      const ch = 0.54,
        y0 = (H - ch) / 2,
        y1 = y0 + ch,
        isT = R() < 0.3;
      L.GW = SW + Math.max(3.0, K * 1.05);
      const cx = SW + (L.GW - SW) * (0.45 + R() * 0.1) - ch / 2,
        cx1 = cx + ch;
      L.nm = isT ? 'T 型走廊' : '十字型走廊';
      coreL(0, y0, y1, R() < 0.5);
      const hw1 = cuts(SW, cx, 0.85, 1.3);
      for (let i = 0; i < hw1.length - 1; i++) add({ ty: 'hall', gx: hw1[i], gy: y0, gw: hw1[i + 1] - hw1[i], gh: ch });
      add({ ty: 'hall', gx: cx, gy: y0, gw: ch, gh: ch, hub: 1 });
      const hw2 = cuts(cx1, L.GW, 0.85, 1.3);
      for (let i = 0; i < hw2.length - 1; i++) add({ ty: 'hall', gx: hw2[i], gy: y0, gw: hw2[i + 1] - hw2[i], gh: ch });
      add({ ty: 'hall', gx: cx, gy: 0, gw: ch, gh: y0 });
      if (!isT) add({ ty: 'hall', gx: cx, gy: y1, gw: ch, gh: H - y1 });
      fillBand(SW, cx, 0, y0, false, unit, false);
      fillBand(cx1, L.GW, 0, y0, false, unit, false);
      if (isT) fillBand(SW, L.GW, y1, H, true, unit, true);
      else {
        fillBand(SW, cx, y1, H, true, unit, false);
        fillBand(cx1, L.GW, y1, H, true, unit, false);
      }
      if (two) {
        coreL(L.GW, y0, y1, R() < 0.5);
        L.GW += SW;
      }
    } else if (cv === 'lshape') {
      // L 型轉角走廊：主走廊遇轉角折向翼區
      const H = 3.25 + R() * 0.35;
      L.GH = H;
      const ch = 0.54,
        y0 = 0.86 + R() * 0.18,
        y1 = y0 + ch;
      L.GW = SW + Math.max(2.9, K * 1.02);
      const er = 0.84,
        vx0 = L.GW - er - ch,
        vx1 = vx0 + ch;
      L.nm = 'L 型走廊';
      coreL(0, y0, y1, true);
      const hh = cuts(SW, vx0, 0.85, 1.3);
      for (let i = 0; i < hh.length - 1; i++) add({ ty: 'hall', gx: hh[i], gy: y0, gw: hh[i + 1] - hh[i], gh: ch });
      add({ ty: 'hall', gx: vx0, gy: y0, gw: ch, gh: ch, hub: 1 });
      const vEnd = two ? H - SW : H;
      const vh = cuts(y1, vEnd, 0.85, 1.35);
      for (let i = 0; i < vh.length - 1; i++) add({ ty: 'hall', gx: vx0, gy: vh[i], gw: ch, gh: vh[i + 1] - vh[i] });
      if (two) add({ ty: 'stair', gx: vx0, gy: vEnd, gw: ch, gh: SW });
      fillBand(SW, L.GW, 0, y0, false, unit, false);
      const eys = cuts(y0, H, 0.65, 1.1);
      for (let i = 0; i < eys.length - 1; i++) room(vx1, eys[i], er, eys[i + 1] - eys[i]);
      const iw = 0.85;
      if (vx0 - SW > iw + 0.7) {
        fillBand(SW, vx0 - iw, y1, H, true, unit, true);
        const iys = cuts(y1, H, 0.7, 1.15);
        for (let i = 0; i < iys.length - 1; i++) room(vx0 - iw, iys[i], iw, iys[i + 1] - iys[i]);
      } else fillBand(SW, vx0, y1, H, true, unit, false);
    } else {
      // 既有三種基礎走廊：端部梯、中央梯廳、單邊外廊
      const H = 2.7 + R() * 0.6;
      L.GH = H;
      const ch = 0.62;
      L.wc = !unit && R() < 0.35;
      L.nm = cv === 'center' ? '中央梯廳走廊' : cv === 'single' ? '單邊外廊' : '端部梯走廊';
      let y0, y1, top;
      if (cv === 'single') {
        const n = R() < 0.5;
        y0 = n ? 0 : H - ch;
        y1 = y0 + ch;
        top = !n;
      } else {
        y0 = (H - ch) / 2 - 0.3 + R() * 0.6;
        y1 = y0 + ch;
        top = R() < 0.5;
      }
      L.GW = SW + K;
      let segX;
      if (cv === 'center') {
        const cx = 0.9 + R() * (K - 1.8);
        coreL(cx, y0, y1, top);
        segX = [
          [0, cx],
          [cx + SW, L.GW],
        ];
      } else {
        coreL(0, y0, y1, top);
        segX = [[SW, L.GW]];
      }
      let br = null;
      if (cv === 'end' && R() < 0.55 && K >= 3) {
        br = { x: SW + 1 + R() * (K - 2.3), w: 0.5, north: R() < 0.5 };
      }
      for (const sg of segX) {
        const hc = cuts(sg[0], sg[1], 0.9, 1.4);
        for (let i = 0; i < hc.length - 1; i++) add({ ty: 'hall', gx: hc[i], gy: y0, gw: hc[i + 1] - hc[i], gh: ch });
      }
      if (br) add({ ty: 'hall', gx: br.x, gy: br.north ? 0 : y1, gw: br.w, gh: br.north ? y0 : H - y1 });
      const strip = (ya, yb, isN) => {
        if (yb - ya < 0.3) return;
        const nearTop = !isN;
        for (const s0 of segX) {
          const segs =
            br && br.north === isN && br.x >= s0[0] && br.x < s0[1]
              ? [
                  [s0[0], br.x],
                  [br.x + br.w, s0[1]],
                ]
              : [s0];
          for (const sg of segs) fillBand(sg[0], sg[1], ya, yb, nearTop, unit, true);
        }
      };
      strip(0, y0, true);
      strip(y1, H, false);
      if (two) {
        coreL(L.GW, y0, y1, cv === 'single' ? top : !top);
        L.GW += SW;
      }
    }
  }
  // 隨機鏡射：同一種格局也會左右、上下顛倒（樓梯、入口、房間朝向都會不同）
  // 建物防護：格局以林地在北建立，再依火的來向轉向（東西向時轉置），另一軸仍隨機鏡射
  const fd = T.yard === 'wui' ? T.fdir || 'n' : null;
  if (fd === 'e' || fd === 'w') {
    for (const n of N) {
      [n.gx, n.gy] = [n.gy, n.gx];
      [n.gw, n.gh] = [n.gh, n.gw];
    }
    [L.GW, L.GH] = [L.GH, L.GW];
  }
  const mx = fd ? fd === 'e' || ((fd === 'n' || fd === 's') && R() < 0.5) : R() < 0.5,
    my = fd ? fd === 's' || ((fd === 'e' || fd === 'w') && R() < 0.5) : R() < 0.5;
  if (mx) {
    for (const n of N) n.gx = L.GW - n.gx - n.gw;
    if (L.canopy) L.canopy[0] = L.GW - L.canopy[0] - L.canopy[2];
  }
  if (my) {
    for (const n of N) n.gy = L.GH - n.gy - n.gh;
    if (L.canopy) L.canopy[1] = L.GH - L.canopy[1] - L.canopy[3];
  }
  // 鄰接：共用邊長度超過 0.25 才算相鄰
  const E = 1e-6,
    ov = (a, b) => {
      if (Math.abs(a.gx + a.gw - b.gx) < E || Math.abs(b.gx + b.gw - a.gx) < E)
        return Math.min(a.gy + a.gh, b.gy + b.gh) - Math.max(a.gy, b.gy);
      if (Math.abs(a.gy + a.gh - b.gy) < E || Math.abs(b.gy + b.gh - a.gy) < E)
        return Math.min(a.gx + a.gw, b.gx + b.gw) - Math.max(a.gx, b.gx);
      return 0;
    };
  L.op = new Set(); // 沒有門的開口（相通區塊之間）：永遠關不起來
  const P = [];
  for (let i = 0; i < N.length; i++)
    for (let j = i + 1; j < N.length; j++) {
      const o = ov(N[i], N[j]);
      if (o > 0.25) P.push([N[i], N[j], o]);
    }
  const door = (a, b) => {
    a.wl = a.wl.filter((x) => x !== b.c);
    b.wl = b.wl.filter((x) => x !== a.c);
    if (!a.nb.includes(b.c)) {
      a.nb.push(b.c);
      b.nb.push(a.c);
    }
  };
  const wall = (a, b) => {
    a.wl.push(b.c);
    b.wl.push(a.c);
  };
  const open = T.lay === 'open' || T.lay === 'yard';
  for (const [a, b] of P) {
    if (tacScAdj(a, b, door, wall, L)) continue;
    if (a.ty !== 'room' && b.ty !== 'room') door(a, b);
    else if (a.u !== undefined && a.u === b.u) door(a, b);
    else if (a.walled || b.walled) wall(a, b);
    else if (a.ofc || b.ofc) {
      const o = a.ofc ? a : b,
        q = o === a ? b : a; // 倉儲／廠辦辦公室：一扇門通大廠區，其餘隔牆
      if (q.big && !o.sd && o.kind === 'office') {
        o.sd = 1;
        door(a, b);
      } else if (q.ofc && (q.kind === 'office' || o.kind === 'office')) door(a, b);
      else wall(a, b);
    }
    // 露天場區：車道與任何物件（含車頭、加油島等窄小物件）之間都是開放的，從路面可直接走到
    else if (open && ((!a.small && !b.small) || (T.lay === 'yard' && (a.ty === 'hall' || b.ty === 'hall')))) {
      door(a, b);
      L.op.add(Math.min(a.c, b.c) * 1000 + Math.max(a.c, b.c));
    } else wall(a, b);
  }
  // 每間房開一扇門到接觸最長的走廊
  for (const r of N) {
    if (r.ty !== 'room' || r.court || (r.nb.length && !r.uent)) continue;
    const hs = P.filter((p) => (p[0] === r && p[1].ty === 'hall') || (p[1] === r && p[0].ty === 'hall')).sort(
      (x, y) => y[2] - x[2],
    );
    if (hs.length) door(r, hs[0][0] === r ? hs[0][1] : hs[0][0]);
  }
  // 客廳與廚房常常相通
  for (const [a, b] of P)
    if (
      a.ty === 'room' &&
      b.ty === 'room' &&
      ((a.kind === 'living' && b.kind === 'kitchen') || (b.kind === 'living' && a.kind === 'kitchen')) &&
      R() < 0.6
    )
      door(a, b);
  // 連通：從樓梯出發還走不到的房間，開門到相鄰已走得到的空間
  for (let it = 0; it < 24; it++) {
    const seen = new Set([0]),
      qu = [0];
    let qi = 0;
    while (qi < qu.length) {
      const c = qu[qi++];
      for (const d of N[c].nb)
        if (!seen.has(d)) {
          seen.add(d);
          qu.push(d);
        }
    }
    if (seen.size === N.filter((n) => !n.court).length) break;
    for (const [a, b] of P) {
      if (!a.court && !b.court && seen.has(a.c) !== seen.has(b.c)) {
        door(a, b);
        break;
      }
    }
  }
  // 外牆方向、對外窗
  for (const n of N) {
    n.edge = [];
    if (n.gy < 0.01) n.edge.push('n');
    if (n.gy + n.gh > L.GH - 0.01) n.edge.push('s');
    if (n.gx < 0.01) n.edge.push('w');
    if (n.gx + n.gw > L.GW - 0.01) n.edge.push('e');
    // 房間與臨外牆的走廊都有對外窗（走廊端窗、臨路側走廊的窗：雲梯車可靠窗救援、射水、排煙）；
    // 走廊窗只給建築物：室外與地下場景（人孔、管道、坑洞，lay === 'yard' 或 out）的通道沒有窗
    const hallWin = n.ty === 'hall' && T.lay !== 'yard' && !T.out;
    if ((n.ty === 'room' || hallWin) && n.edge.length && !n.darkRm) {
      n.wins = n.edge.slice();
      n.win = n.wins[0];
    }
  }

  // 各側入口：優先走廊，其次樓梯間，再其次客廳或其他房間
  const pri =
    T.lay === 'house'
      ? (n) => (n.kind === 'living' ? 0 : n.ty === 'hall' ? 1 : n.ty === 'stair' ? 2 : 3 + (n.small ? 1 : 0))
      : (n) =>
          n.lob ? 0 : n.ty === 'hall' ? 0.5 : n.ty === 'stair' ? 1 : n.kind === 'living' ? 1.5 : 2 + (n.small ? 1 : 0);
  for (const sd of ['n', 'e', 's', 'w']) {
    const cand = N.filter((n) => n.edge.includes(sd) && !n.court).sort(
      (a, b) => pri(a) + (a.kind === 'bath' ? 5 : 0) - pri(b) - (b.kind === 'bath' ? 5 : 0),
    );
    const n = cand[0];
    if (!n) continue;
    L.ent[sd] = n.c;
    const cy = n.cy !== undefined ? n.cy : n.gy + n.gh / 2;
    L.door[sd] =
      sd === 'n' ? [n.gx + n.gw / 2, 0] : sd === 's' ? [n.gx + n.gw / 2, L.GH] : sd === 'w' ? [0, cy] : [L.GW, cy];
  }
  // 房號：由北往南、由西往東；分戶住宅同一戶共用門牌
  let no = 0;
  const um = {};
  N.filter((n) => n.ty === 'room')
    .sort((a, b) => a.gy - b.gy || a.gx - b.gx)
    .forEach((n) => {
      if (n.u === undefined) n.no = ++no;
      else n.no = um[n.u] || (um[n.u] = ++no);
    });
  N.filter((n) => n.ty === 'room')
    .sort((a, b) => a.gy - b.gy || a.gx - b.gx)
    .forEach((n, i) => (n.bi = i + 1)); // 地下室不分戶，逐區編號
  L.nu = nu;
  L.nr = N.filter((n) => n.ty === 'room').length;
  return L;
}
